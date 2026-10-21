// Saves in-app notifications (synopsis Table 7.9).
// A failed notification is logged but never breaks the action that triggered it.

const MAX_LENGTH = 255; // notifications.message is VARCHAR(255)

async function notify(db, userIds, message) {
  const ids = [...new Set([].concat(userIds).filter(Boolean))];
  if (!ids.length) return;
  const text = message.length > MAX_LENGTH ? `${message.slice(0, MAX_LENGTH - 3)}...` : message;
  try {
    await db.query('INSERT INTO notifications (user_id, message) VALUES ?', [ids.map((id) => [id, text])]);
  } catch (err) {
    console.error('Could not save notification', err);
  }
}

async function adminIds(db) {
  try {
    const [rows] = await db.query("SELECT user_id FROM users WHERE role = 'admin'");
    return (rows || []).map((r) => r.user_id);
  } catch (err) {
    console.error('Could not load admins for notification', err);
    return [];
  }
}

async function studentIds(db) {
  try {
    const [rows] = await db.query("SELECT user_id FROM users WHERE role = 'student'");
    return (rows || []).map((r) => r.user_id);
  } catch (err) {
    console.error('Could not load students for notification', err);
    return [];
  }
}

module.exports = { notify, adminIds, studentIds };
