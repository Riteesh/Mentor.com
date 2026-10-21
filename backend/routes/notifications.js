const express = require('express');
const { getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');

const router = express.Router();

// The logged-in user's latest notifications and how many are unread
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = await getPool();
    const [notifications] = await db.query(
      `SELECT notification_id, message, is_read, created_at FROM notifications
        WHERE user_id = ? ORDER BY created_at DESC, notification_id DESC LIMIT 20`,
      [req.user.user_id]
    );
    const [[{ unread }]] = await db.query(
      'SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = FALSE',
      [req.user.user_id]
    );
    res.json({
      notifications: notifications.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      unread: Number(unread),
    });
  } catch (err) {
    sendDbError(res, err, 'loading notifications');
  }
});

// Marks every notification as read (registered before /:id so "read-all" is not taken as an id)
router.post('/read-all', requireAuth, async (req, res) => {
  try {
    const db = await getPool();
    await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [req.user.user_id]);
    res.json({ unread: 0 });
  } catch (err) {
    sendDbError(res, err, 'marking notifications read');
  }
});

// Marks one notification as read; users can only touch their own
router.post('/:id/read', requireAuth, async (req, res) => {
  try {
    const db = await getPool();
    const [result] = await db.query(
      'UPDATE notifications SET is_read = TRUE WHERE notification_id = ? AND user_id = ?',
      [req.params.id, req.user.user_id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Notification not found' });
    res.json({ read: true });
  } catch (err) {
    sendDbError(res, err, 'marking notification read');
  }
});

module.exports = router;
