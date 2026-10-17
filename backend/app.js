const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { getPool } = require('./db');
const { requireAuth, signToken } = require('./middleware/auth');
const { validateRegistration } = require('./validation');

const BCRYPT_ROUNDS = 10;

const app = express();

app.use(cors());
app.use(express.json());

// Turns database failures into a clear message instead of a bare 500
function sendDbError(res, err, context) {
  console.error(`Error ${context}`, err);
  if (err.code === 'ER_NO_SUCH_TABLE') {
    return res.status(503).json({ message: 'Database not ready. Run schema.sql to create the tables.' });
  }
  if (['ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ECONNREFUSED'].includes(err.code)) {
    return res.status(503).json({
      message: 'Cannot connect to the database. Check the DB settings in backend/.env.',
    });
  }
  res.status(500).json({ message: 'Internal server error' });
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Basic route placeholders
app.get('/api/projects', async (_req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(
      'SELECT project_id, title, domain, description, status, progress_percent FROM projects ORDER BY project_id DESC LIMIT 20'
    );
    res.json(rows);
  } catch (err) {
    sendDbError(res, err, 'fetching projects');
  }
});

// Creates the user and their student/mentor profile together, then logs them in
app.post('/api/auth/register', async (req, res) => {
  const { errors, data } = validateRegistration(req.body);
  if (errors.length) {
    return res.status(400).json({ message: errors[0], errors });
  }
  let conn;
  try {
    const db = await getPool();
    const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO users (name, email, password_hash, role, college_name) VALUES (?, ?, ?, ?, ?)',
      [data.name, data.email, passwordHash, data.role, data.college_name]
    );
    const userId = result.insertId;
    if (data.role === 'student') {
      await conn.query(
        'INSERT INTO students (user_id, course, semester, roll_no) VALUES (?, ?, ?, ?)',
        [userId, data.course, data.semester, data.roll_no]
      );
    } else {
      await conn.query('INSERT INTO mentors (user_id, expertise, designation) VALUES (?, ?, ?)', [
        userId,
        data.expertise,
        data.designation,
      ]);
    }
    await conn.commit();

    const user = {
      user_id: userId,
      name: data.name,
      email: data.email,
      role: data.role,
      college_name: data.college_name,
    };
    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    if (err.code === 'ER_DUP_ENTRY') {
      const message = /roll_no/.test(err.sqlMessage || '')
        ? 'Roll number already registered'
        : 'Email already registered';
      return res.status(409).json({ message });
    }
    sendDbError(res, err, 'registering user');
  } finally {
    if (conn) conn.release();
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  try {
    const db = await getPool();
    const [rows] = await db.query(
      'SELECT user_id, name, email, password_hash, role, college_name FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    const user = rows[0];
    // Only bcrypt hashes are accepted; plain-text passwords are never compared
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    delete user.password_hash;
    res.json({ token: signToken(user), user });
  } catch (err) {
    sendDbError(res, err, 'during login');
  }
});

// Returns the logged-in user, so the frontend can check a saved token is still valid
app.get('/api/auth/me', requireAuth, async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(
      'SELECT user_id, name, email, role, college_name FROM users WHERE user_id = ? LIMIT 1',
      [req.user.user_id]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'Account not found. Please log in again.' });
    }
    res.json({ user: rows[0] });
  } catch (err) {
    sendDbError(res, err, 'loading current user');
  }
});

module.exports = app;
