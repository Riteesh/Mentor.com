const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { getPool } = require('./db');
const { requireAuth, signToken } = require('./middleware/auth');
const { validateRegistration } = require('./validation');
const { sendDbError } = require('./dbErrors');
const projectsRouter = require('./routes/projects');
const mentorsRouter = require('./routes/mentors');
const questionsRouter = require('./routes/questions');
const { router: resourcesRouter, UPLOAD_DIR } = require('./routes/resources');
const notificationsRouter = require('./routes/notifications');
const usersRouter = require('./routes/users');
const reportsRouter = require('./routes/reports');
const { notify } = require('./notify');

const BCRYPT_ROUNDS = 10;

const app = express();

// Once deployed, only the frontend's address (FRONTEND_URL) may call the API; locally any address can
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Project Management module: project feed, a student's project and its stages
app.use('/api/projects', projectsRouter);
app.use('/api/mentors', mentorsRouter);

// Q&A Forum module
app.use('/api/questions', questionsRouter);

// Learning Resource module, plus the uploaded files themselves
app.use('/api/resources', resourcesRouter);
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  })
);

// Notification module
app.use('/api/notifications', notificationsRouter);

// Admin module and reports
app.use('/api/users', usersRouter);
app.use('/api/reports', reportsRouter);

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
    await notify(
      db,
      userId,
      data.role === 'student'
        ? 'Welcome to mentor.com! Start by adding your project on the dashboard.'
        : 'Welcome to mentor.com! The admin will assign student projects to you.'
    );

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
