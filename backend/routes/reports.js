const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');
const { findMentorId } = require('../accounts');
const { currentStage } = require('../projectState');
const { loadProjectList } = require('../projectQueries');

// Reports from synopsis section 8.5. Admins see everything; a mentor sees only their own students.
const router = express.Router();
router.use(requireAuth, requireRole('admin', 'mentor'));

// For a mentor, limits a report to their projects; for the admin, no limit
async function mentorScope(db, user) {
  if (user.role !== 'mentor') return { mentorId: null };
  return { mentorId: (await findMentorId(db, user.user_id)) || 0 };
}

// Platform totals for the admin dashboard
router.get('/summary', requireRole('admin'), async (_req, res) => {
  try {
    const db = await getPool();
    const [roles] = await db.query('SELECT role, COUNT(*) AS count FROM users GROUP BY role');
    const [statuses] = await db.query('SELECT status, COUNT(*) AS count FROM projects GROUP BY status');
    const [[questions]] = await db.query(
      `SELECT COUNT(*) AS total, SUM(answer_count = 0) AS unanswered
         FROM (SELECT q.question_id, COUNT(a.answer_id) AS answer_count
                 FROM questions q LEFT JOIN answers a ON a.question_id = q.question_id
                GROUP BY q.question_id) counts`
    );
    const [[resources]] = await db.query('SELECT COUNT(*) AS total FROM resources');
    res.json({
      users: Object.fromEntries(roles.map((r) => [r.role, Number(r.count)])),
      projects: Object.fromEntries(statuses.map((s) => [s.status, Number(s.count)])),
      questions: { total: Number(questions.total), unanswered: Number(questions.unanswered || 0) },
      resources: Number(resources.total),
    });
  } catch (err) {
    sendDbError(res, err, 'loading summary');
  }
});

// Student Progress Report: stage, percentage, current stage and the latest mentor remarks
router.get('/student-progress', async (req, res) => {
  try {
    const db = await getPool();
    const { mentorId } = await mentorScope(db, req.user);
    const projects = mentorId === null
      ? await loadProjectList(db, '', [])
      : await loadProjectList(db, 'WHERE p.mentor_id = ?', [mentorId]);
    const rows = projects.map((p) => {
      const withRemarks = p.stages.filter((s) => s.remarks);
      return {
        project_id: p.project_id,
        student_name: p.student_name,
        roll_no: p.roll_no,
        title: p.title,
        domain: p.domain,
        mentor_name: p.mentor_name,
        status: p.status,
        progress_percent: p.progress_percent,
        current_stage: currentStage(p.stages),
        latest_remarks: withRemarks.length ? withRemarks[withRemarks.length - 1].remarks : null,
      };
    });
    res.json({ rows });
  } catch (err) {
    sendDbError(res, err, 'building student progress report');
  }
});

// Mentor Review Report: how many projects each mentor guides and the state of their reviews
router.get('/mentor-review', async (req, res) => {
  try {
    const db = await getPool();
    const { mentorId } = await mentorScope(db, req.user);
    const [rows] = await db.query(
      `SELECT m.mentor_id, u.name AS mentor_name, m.designation,
              COUNT(DISTINCT p.project_id) AS assigned_projects,
              COUNT(DISTINCT CASE WHEN p.status = 'Project Completed' THEN p.project_id END) AS completed_projects,
              COALESCE(SUM(pp.status = 'Approved'), 0) AS stages_approved,
              COALESCE(SUM(pp.status = 'Submitted'), 0) AS waiting_review,
              COALESCE(SUM(pp.status = 'Revision'), 0) AS revisions_open
         FROM mentors m
         JOIN users u ON u.user_id = m.user_id
         LEFT JOIN projects p ON p.mentor_id = m.mentor_id
         LEFT JOIN project_progress pp ON pp.project_id = p.project_id
        ${mentorId === null ? '' : 'WHERE m.mentor_id = ?'}
        GROUP BY m.mentor_id, u.name, m.designation
        ORDER BY u.name`,
      mentorId === null ? [] : [mentorId]
    );
    const numeric = ['assigned_projects', 'completed_projects', 'stages_approved', 'waiting_review', 'revisions_open'];
    res.json({
      rows: rows.map((r) => ({ ...r, ...Object.fromEntries(numeric.map((k) => [k, Number(r[k])])) })),
    });
  } catch (err) {
    sendDbError(res, err, 'building mentor review report');
  }
});

// Q&A Activity Report: questions posted, answers received and unresolved doubts
router.get('/qa-activity', async (_req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(
      `SELECT q.question_id, q.title, q.created_at, u.name AS asked_by,
              COUNT(a.answer_id) AS answer_count, MAX(a.created_at) AS last_answer_at
         FROM questions q
         JOIN students s ON s.student_id = q.student_id
         JOIN users u ON u.user_id = s.user_id
         LEFT JOIN answers a ON a.question_id = q.question_id
        GROUP BY q.question_id, u.name
        ORDER BY q.created_at DESC, q.question_id DESC`
    );
    const unresolved = rows.filter((r) => Number(r.answer_count) === 0).length;
    res.json({
      rows: rows.map((r) => ({ ...r, answer_count: Number(r.answer_count) })),
      totals: { questions: rows.length, answered: rows.length - unresolved, unresolved },
    });
  } catch (err) {
    sendDbError(res, err, 'building Q&A activity report');
  }
});

// Project Repository Report: completed projects by domain and technology
router.get('/repository', async (_req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query(
      `SELECT p.project_id, p.title, p.domain, su.name AS student_name, mu.name AS mentor_name, p.created_at
         FROM projects p
         JOIN students s ON s.student_id = p.student_id
         JOIN users su ON su.user_id = s.user_id
         LEFT JOIN mentors m ON m.mentor_id = p.mentor_id
         LEFT JOIN users mu ON mu.user_id = m.user_id
        WHERE p.status = 'Project Completed'
        ORDER BY p.domain, p.title`
    );
    const byDomain = {};
    for (const r of rows) byDomain[r.domain || 'Other'] = (byDomain[r.domain || 'Other'] || 0) + 1;
    res.json({ rows, byDomain });
  } catch (err) {
    sendDbError(res, err, 'building repository report');
  }
});

module.exports = router;
