const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');
const { validateProject } = require('../validation');
const { STAGES, deriveProjectState, canSubmit } = require('../projectState');

const router = express.Router();

// Loads one project with its mentor's name and its 5 stage rows (in stage order)
async function loadProject(db, projectId) {
  const [projects] = await db.query(
    `SELECT p.project_id, p.student_id, p.mentor_id, p.title, p.domain, p.description,
            p.status, p.progress_percent, p.created_at, mu.name AS mentor_name
       FROM projects p
       LEFT JOIN mentors m ON m.mentor_id = p.mentor_id
       LEFT JOIN users mu ON mu.user_id = m.user_id
      WHERE p.project_id = ?`,
    [projectId]
  );
  if (!projects.length) return null;
  const [stages] = await db.query(
    `SELECT stage, status, remarks, updated_at FROM project_progress
      WHERE project_id = ? ORDER BY FIELD(stage, ?, ?, ?, ?, ?)`,
    [projectId, ...STAGES]
  );
  return { ...projects[0], stages };
}

async function findStudentId(db, userId) {
  const [rows] = await db.query('SELECT student_id FROM students WHERE user_id = ?', [userId]);
  return rows.length ? rows[0].student_id : null;
}

// Public feed of recent projects (used on the dashboard)
router.get('/', async (_req, res) => {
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

// The logged-in student's own project, or { project: null } if they haven't created one
router.get('/mine', requireAuth, requireRole('student'), async (req, res) => {
  try {
    const db = await getPool();
    const studentId = await findStudentId(db, req.user.user_id);
    if (!studentId) return res.json({ project: null });
    const [rows] = await db.query(
      'SELECT project_id FROM projects WHERE student_id = ? ORDER BY project_id DESC LIMIT 1',
      [studentId]
    );
    res.json({ project: rows.length ? await loadProject(db, rows[0].project_id) : null });
  } catch (err) {
    sendDbError(res, err, 'loading student project');
  }
});

// A student creates their project; it starts at the Topic stage
router.post('/', requireAuth, requireRole('student'), async (req, res) => {
  const { errors, data } = validateProject(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  let conn;
  try {
    const db = await getPool();
    const studentId = await findStudentId(db, req.user.user_id);
    if (!studentId) return res.status(403).json({ message: 'Only students can create a project' });
    const [existing] = await db.query('SELECT project_id FROM projects WHERE student_id = ? LIMIT 1', [studentId]);
    if (existing.length) return res.status(409).json({ message: 'You already have a project' });

    conn = await db.getConnection();
    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO projects (student_id, title, domain, description, status, progress_percent)
       VALUES (?, ?, ?, ?, 'Topic Selection', 0)`,
      [studentId, data.title, data.domain, data.description]
    );
    const projectId = result.insertId;
    for (const stage of STAGES) {
      await conn.query('INSERT INTO project_progress (project_id, stage, status) VALUES (?, ?, ?)', [
        projectId,
        stage,
        stage === 'Topic' ? 'In Progress' : 'Pending',
      ]);
    }
    await conn.commit();
    res.status(201).json({ project: await loadProject(db, projectId) });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    sendDbError(res, err, 'creating project');
  } finally {
    if (conn) conn.release();
  }
});

// A student sends their current stage to the mentor for review
router.post('/:id/stages/:stage/submit', requireAuth, requireRole('student'), async (req, res) => {
  const { stage } = req.params;
  if (!STAGES.includes(stage)) return res.status(400).json({ message: 'Unknown stage' });
  try {
    const db = await getPool();
    const studentId = await findStudentId(db, req.user.user_id);
    const project = await loadProject(db, req.params.id);
    if (!project || project.student_id !== studentId) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (!canSubmit(project.stages, stage)) {
      return res.status(400).json({ message: `The ${stage} stage can't be submitted right now` });
    }

    await db.query(
      "UPDATE project_progress SET status = 'Submitted' WHERE project_id = ? AND stage = ?",
      [project.project_id, stage]
    );
    const stages = project.stages.map((s) => (s.stage === stage ? { ...s, status: 'Submitted' } : s));
    const { status, progress_percent } = deriveProjectState(stages);
    await db.query('UPDATE projects SET status = ?, progress_percent = ? WHERE project_id = ?', [
      status,
      progress_percent,
      project.project_id,
    ]);
    res.json({ project: await loadProject(db, project.project_id) });
  } catch (err) {
    sendDbError(res, err, 'submitting stage');
  }
});

module.exports = router;
