const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');
const { validateQuestion, validateAnswer } = require('../validation');
const { findStudentId } = require('../accounts');
const { notify } = require('../notify');

const router = express.Router();

// Loads one question with the asker's name and all of its answers (oldest first)
async function loadQuestion(db, questionId) {
  const [questions] = await db.query(
    `SELECT q.question_id, q.title, q.description, q.created_at,
            u.user_id AS asked_by_user_id, u.name AS asked_by
       FROM questions q
       JOIN students s ON s.student_id = q.student_id
       JOIN users u ON u.user_id = s.user_id
      WHERE q.question_id = ?`,
    [questionId]
  );
  if (!questions.length) return null;
  const [answers] = await db.query(
    `SELECT a.answer_id, a.answer_text, a.created_at, u.name AS answered_by, u.role AS answered_by_role
       FROM answers a JOIN users u ON u.user_id = a.user_id
      WHERE a.question_id = ?
      ORDER BY a.created_at, a.answer_id`,
    [questionId]
  );
  return { ...questions[0], answers };
}

// Questions, newest first. Optional: ?search=words, ?mine=1 (my questions), ?unanswered=1, ?limit=n
router.get('/', requireAuth, async (req, res) => {
  const where = [];
  const params = [];
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    where.push('(q.title LIKE ? OR q.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  try {
    const db = await getPool();
    if (req.query.mine === '1') {
      where.push('q.student_id = ?');
      params.push((await findStudentId(db, req.user.user_id)) || 0);
    }
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const [rows] = await db.query(
      `SELECT q.question_id, q.title, q.description, q.created_at, u.name AS asked_by,
              COUNT(a.answer_id) AS answer_count
         FROM questions q
         JOIN students s ON s.student_id = q.student_id
         JOIN users u ON u.user_id = s.user_id
         LEFT JOIN answers a ON a.question_id = q.question_id
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        GROUP BY q.question_id, u.name
        ${req.query.unanswered === '1' ? 'HAVING answer_count = 0' : ''}
        ORDER BY q.created_at DESC, q.question_id DESC
        LIMIT ?`,
      [...params, limit]
    );
    res.json({ questions: rows });
  } catch (err) {
    sendDbError(res, err, 'loading questions');
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const db = await getPool();
    const question = await loadQuestion(db, req.params.id);
    if (!question) return res.status(404).json({ message: 'Question not found' });
    res.json({ question });
  } catch (err) {
    sendDbError(res, err, 'loading question');
  }
});

// Students post questions
router.post('/', requireAuth, requireRole('student'), async (req, res) => {
  const { errors, data } = validateQuestion(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  try {
    const db = await getPool();
    const studentId = await findStudentId(db, req.user.user_id);
    if (!studentId) return res.status(403).json({ message: 'Only students can ask questions' });
    const [result] = await db.query('INSERT INTO questions (student_id, title, description) VALUES (?, ?, ?)', [
      studentId,
      data.title,
      data.description,
    ]);
    res.status(201).json({ question: await loadQuestion(db, result.insertId) });
  } catch (err) {
    sendDbError(res, err, 'posting question');
  }
});

// Anyone logged in (students, mentors, admin) can answer
router.post('/:id/answers', requireAuth, async (req, res) => {
  const { errors, data } = validateAnswer(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  try {
    const db = await getPool();
    const question = await loadQuestion(db, req.params.id);
    if (!question) return res.status(404).json({ message: 'Question not found' });
    await db.query('INSERT INTO answers (question_id, user_id, answer_text) VALUES (?, ?, ?)', [
      question.question_id,
      req.user.user_id,
      data.answer_text,
    ]);
    const updated = await loadQuestion(db, question.question_id);
    // Tell the student who asked, unless they answered their own question
    if (question.asked_by_user_id !== req.user.user_id) {
      const answeredBy = updated.answers[updated.answers.length - 1]?.answered_by || 'Someone';
      await notify(db, question.asked_by_user_id, `${answeredBy} answered your question: ${question.title}`);
    }
    res.status(201).json({ question: updated });
  } catch (err) {
    sendDbError(res, err, 'posting answer');
  }
});

module.exports = router;
