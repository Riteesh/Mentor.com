const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');

const router = express.Router();

// List of mentors, so the admin can pick one when assigning a project
router.get('/', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(
      `SELECT m.mentor_id, u.name, m.expertise, m.designation
         FROM mentors m JOIN users u ON u.user_id = m.user_id
        ORDER BY u.name`
    );
    res.json({ mentors: rows });
  } catch (err) {
    sendDbError(res, err, 'loading mentors');
  }
});

module.exports = router;
