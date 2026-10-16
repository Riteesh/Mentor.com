const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { getPool } = require('./db');
const { requireAuth, signToken } = require('./middleware/auth');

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

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role = 'student', college_name } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }
  try {
    const db = await getPool();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password_hash, role, college_name) VALUES (?, ?, ?, ?, ?)',
      [name, email, passwordHash, role, college_name || null]
    );
    res.status(201).json({ userId: result.insertId, name, email, role, college_name });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email already registered' });
    }
    sendDbError(res, err, 'registering user');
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
