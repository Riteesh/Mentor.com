const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');

const router = express.Router();

// Admin Module: every user with their student/mentor details. Optional: ?role=mentor, ?search=name or email
router.get('/', requireAuth, requireRole('admin'), async (req, res) => {
  const where = [];
  const params = [];
  if (['student', 'mentor', 'admin'].includes(req.query.role)) {
    where.push('u.role = ?');
    params.push(req.query.role);
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    where.push('(u.name LIKE ? OR u.email LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  try {
    const db = await getPool();
    const [users] = await db.query(
      `SELECT u.user_id, u.name, u.email, u.role, u.college_name, u.created_at,
              s.course, s.semester, s.roll_no, m.expertise, m.designation
         FROM users u
         LEFT JOIN students s ON s.user_id = u.user_id
         LEFT JOIN mentors m ON m.user_id = u.user_id
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY u.created_at DESC, u.user_id DESC`,
      params
    );
    res.json({ users });
  } catch (err) {
    sendDbError(res, err, 'loading users');
  }
});

// Removes an invalid account and, through ON DELETE CASCADE, its profile, projects, questions and notifications.
// Admin accounts cannot be removed here, so the platform is never left without an admin.
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query('SELECT user_id, role FROM users WHERE user_id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    if (rows[0].role === 'admin') return res.status(400).json({ message: 'Admin accounts cannot be removed' });
    await db.query('DELETE FROM users WHERE user_id = ?', [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    sendDbError(res, err, 'removing user');
  }
});

module.exports = router;
