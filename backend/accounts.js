// Finds the students/mentors row that belongs to a logged-in user

async function findStudentId(db, userId) {
  const [rows] = await db.query('SELECT student_id FROM students WHERE user_id = ?', [userId]);
  return rows.length ? rows[0].student_id : null;
}

async function findMentorId(db, userId) {
  const [rows] = await db.query('SELECT mentor_id FROM mentors WHERE user_id = ?', [userId]);
  return rows.length ? rows[0].mentor_id : null;
}

module.exports = { findStudentId, findMentorId };
