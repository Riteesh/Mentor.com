const { STAGES } = require('./projectState');

// Loads one project with the student's and mentor's names and its 5 stage rows (in stage order)
async function loadProject(db, projectId) {
  const [projects] = await db.query(
    `SELECT p.project_id, p.student_id, p.mentor_id, p.title, p.domain, p.description,
            p.status, p.progress_percent, p.created_at,
            s.user_id AS student_user_id, su.name AS student_name,
            m.user_id AS mentor_user_id, mu.name AS mentor_name
       FROM projects p
       JOIN students s ON s.student_id = p.student_id
       JOIN users su ON su.user_id = s.user_id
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

// Loads several projects with student and mentor names, plus all of their stages
async function loadProjectList(db, whereSql, params) {
  const [projects] = await db.query(
    `SELECT p.project_id, p.title, p.domain, p.status, p.progress_percent, p.mentor_id,
            su.name AS student_name, s.roll_no, mu.name AS mentor_name
       FROM projects p
       JOIN students s ON s.student_id = p.student_id
       JOIN users su ON su.user_id = s.user_id
       LEFT JOIN mentors m ON m.mentor_id = p.mentor_id
       LEFT JOIN users mu ON mu.user_id = m.user_id
      ${whereSql}
      ORDER BY p.project_id DESC`,
    params
  );
  if (!projects.length) return [];
  const [stages] = await db.query(
    `SELECT project_id, stage, status, remarks, updated_at FROM project_progress
      WHERE project_id IN (?) ORDER BY project_id, FIELD(stage, ?, ?, ?, ?, ?)`,
    [projects.map((p) => p.project_id), ...STAGES]
  );
  return projects.map((p) => ({ ...p, stages: stages.filter((s) => s.project_id === p.project_id) }));
}

module.exports = { loadProject, loadProjectList };
