const express = require('express');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');
const { validateProject, validateReview } = require('../validation');
const { STAGES, deriveProjectState, canSubmit, canReview, applyReview } = require('../projectState');
const { loadProject, loadProjectList } = require('../projectQueries');
const { findStudentId, findMentorId } = require('../accounts');
const { notify, adminIds } = require('../notify');

const router = express.Router();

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

// Project Repository: completed projects to learn from, filterable by domain and searchable
router.get('/showcase', requireAuth, async (req, res) => {
  const where = ["p.status = 'Project Completed'"];
  const params = [];
  if (req.query.domain) {
    where.push('p.domain = ?');
    params.push(String(req.query.domain));
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    where.push('(p.title LIKE ? OR p.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  try {
    const db = await getPool();
    const [projects] = await db.query(
      `SELECT p.project_id, p.title, p.domain, p.description, su.name AS student_name, s.course,
              mu.name AS mentor_name
         FROM projects p
         JOIN students s ON s.student_id = p.student_id
         JOIN users su ON su.user_id = s.user_id
         LEFT JOIN mentors m ON m.mentor_id = p.mentor_id
         LEFT JOIN users mu ON mu.user_id = m.user_id
        WHERE ${where.join(' AND ')}
        ORDER BY p.project_id DESC`,
      params
    );
    const [domains] = await db.query(
      `SELECT DISTINCT domain FROM projects
        WHERE status = 'Project Completed' AND domain IS NOT NULL ORDER BY domain`
    );
    res.json({ projects, domains: domains.map((d) => d.domain) });
  } catch (err) {
    sendDbError(res, err, 'loading project showcase');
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
    const project = await loadProject(db, projectId);
    await notify(db, await adminIds(db), `New project "${data.title}" by ${project.student_name} is waiting for a mentor.`);
    res.status(201).json({ project });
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
    const updated = await loadProject(db, project.project_id);
    if (project.mentor_user_id) {
      await notify(db, project.mentor_user_id, `${project.student_name} submitted the ${stage} stage of "${project.title}" for review.`);
    } else {
      await notify(db, await adminIds(db), `${project.student_name} submitted the ${stage} stage of "${project.title}", but it has no mentor yet.`);
    }
    res.json({ project: updated });
  } catch (err) {
    sendDbError(res, err, 'submitting stage');
  }
});

// Projects assigned to the logged-in mentor
router.get('/assigned', requireAuth, requireRole('mentor'), async (req, res) => {
  try {
    const db = await getPool();
    const mentorId = await findMentorId(db, req.user.user_id);
    if (!mentorId) return res.json({ projects: [] });
    res.json({ projects: await loadProjectList(db, 'WHERE p.mentor_id = ?', [mentorId]) });
  } catch (err) {
    sendDbError(res, err, 'loading assigned projects');
  }
});

// Every project, for the admin
router.get('/all', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const db = await getPool();
    res.json({ projects: await loadProjectList(db, '', []) });
  } catch (err) {
    sendDbError(res, err, 'loading all projects');
  }
});

// The assigned mentor approves a submitted stage or sends it back with remarks
router.post('/:id/stages/:stage/review', requireAuth, requireRole('mentor'), async (req, res) => {
  const { stage } = req.params;
  if (!STAGES.includes(stage)) return res.status(400).json({ message: 'Unknown stage' });
  const { errors, data } = validateReview(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  let conn;
  try {
    const db = await getPool();
    const mentorId = await findMentorId(db, req.user.user_id);
    const project = await loadProject(db, req.params.id);
    if (!project || !mentorId || project.mentor_id !== mentorId) {
      return res.status(404).json({ message: 'Project not found' });
    }
    if (!canReview(project.stages, stage)) {
      return res.status(400).json({ message: `The ${stage} stage is not waiting for review` });
    }

    const stages = applyReview(project.stages, stage, data.decision, data.remarks);
    const { status, progress_percent } = deriveProjectState(stages);
    conn = await db.getConnection();
    await conn.beginTransaction();
    for (const s of stages) {
      const before = project.stages.find((b) => b.stage === s.stage);
      if (before.status !== s.status || before.remarks !== s.remarks) {
        await conn.query(
          'UPDATE project_progress SET status = ?, remarks = ? WHERE project_id = ? AND stage = ?',
          [s.status, s.remarks, project.project_id, s.stage]
        );
      }
    }
    await conn.query('UPDATE projects SET status = ?, progress_percent = ? WHERE project_id = ?', [
      status,
      progress_percent,
      project.project_id,
    ]);
    await conn.commit();
    const updated = await loadProject(db, project.project_id);
    let message;
    if (data.decision === 'revision') {
      message = `${project.mentor_name} asked for changes to your ${stage} stage: ${data.remarks}`;
    } else if (status === 'Project Completed') {
      message = `Congratulations! Your project "${project.title}" is complete.`;
    } else {
      message = `Your ${stage} stage was approved by ${project.mentor_name}.`;
    }
    await notify(db, project.student_user_id, message);
    res.json({ project: updated });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    sendDbError(res, err, 'reviewing stage');
  } finally {
    if (conn) conn.release();
  }
});

// The admin assigns (or changes) the mentor for a project
router.patch('/:id/mentor', requireAuth, requireRole('admin'), async (req, res) => {
  const mentorId = Number(req.body.mentor_id);
  if (!Number.isInteger(mentorId) || mentorId < 1) {
    return res.status(400).json({ message: 'Choose a mentor' });
  }
  try {
    const db = await getPool();
    const [mentors] = await db.query('SELECT mentor_id FROM mentors WHERE mentor_id = ?', [mentorId]);
    if (!mentors.length) return res.status(400).json({ message: 'Mentor not found' });
    const [result] = await db.query('UPDATE projects SET mentor_id = ? WHERE project_id = ?', [
      mentorId,
      req.params.id,
    ]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Project not found' });
    const project = await loadProject(db, req.params.id);
    await notify(db, project.mentor_user_id, `You are now the mentor for "${project.title}" by ${project.student_name}.`);
    await notify(db, project.student_user_id, `${project.mentor_name} is now your project mentor.`);
    res.json({ project });
  } catch (err) {
    sendDbError(res, err, 'assigning mentor');
  }
});

module.exports = router;
