const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

dotenv.config();

const BCRYPT_ROUNDS = 10;

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Simple pooled MySQL connection helper
let pool;

async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'managopedia',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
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
      'SELECT project_id, title, category, description FROM projects ORDER BY project_id DESC LIMIT 20'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching projects', err);
    if (err.code === 'ER_NO_SUCH_TABLE') {
      return res.status(503).json({
        message: 'Database not ready. Run schema.sql to create the `projects` table.',
      });
    }
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role = 'student', college } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }
  try {
    const db = await getPool();
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role, college) VALUES (?, ?, ?, ?, ?)',
      [name, email, passwordHash, role, college || null]
    );
    res.status(201).json({ userId: result.insertId, name, email, role, college });
  } catch (err) {
    console.error('Error registering user', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email already registered' });
    }
    if (err.code === 'ER_NO_SUCH_TABLE') {
      return res.status(503).json({
        message: 'Database not ready. Run schema.sql to create the `users` table.',
      });
    }
    res.status(500).json({ message: 'Internal server error' });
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
      'SELECT user_id, name, email, password, role, college FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    if (!rows.length) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const user = rows[0];
    const stored = user.password;
    const ok =
      (!stored.startsWith('$2') && stored === password) ||
      (stored.startsWith('$2') && (await bcrypt.compare(password, stored)));
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    delete user.password;
    res.json({ user });
  } catch (err) {
    console.error('Error during login', err);
    if (err.code === 'ER_NO_SUCH_TABLE') {
      return res.status(503).json({
        message: 'Database not ready. Run schema.sql to create the `users` table.',
      });
    }
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});

