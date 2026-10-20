// Stage rules for a student project (synopsis Table 7.5 and the state diagram, Figure 5.7)

const STAGES = ['Topic', 'Synopsis', 'Development', 'Report', 'Viva'];

// Project status shown while a stage is the one being worked on
const STATUS_WHILE_ACTIVE = {
  Topic: 'Topic Selection',
  Synopsis: 'Synopsis Submitted',
  Development: 'Project Development',
  Report: 'Report Submitted',
  Viva: 'Viva Preparation',
};

function statusOf(stages, name) {
  const row = stages.find((s) => s.stage === name);
  return row ? row.status : 'Pending';
}

// The stage being worked on: the first one that is not yet approved (null when all are approved)
function currentStage(stages) {
  return STAGES.find((name) => statusOf(stages, name) !== 'Approved') || null;
}

// Works out the project's overall status and progress % from its stage rows
function deriveProjectState(stages) {
  const approved = STAGES.filter((name) => statusOf(stages, name) === 'Approved').length;
  const progress_percent = Math.round((approved / STAGES.length) * 100);
  if (stages.some((s) => s.status === 'Revision')) {
    return { status: 'On Hold / Revision', progress_percent };
  }
  const current = currentStage(stages);
  return { status: current ? STATUS_WHILE_ACTIVE[current] : 'Project Completed', progress_percent };
}

// A student can submit only the current stage, and only while working on it or revising it
function canSubmit(stages, name) {
  return currentStage(stages) === name && ['In Progress', 'Revision'].includes(statusOf(stages, name));
}

// A mentor can review a stage only after the student has submitted it
function canReview(stages, name) {
  return statusOf(stages, name) === 'Submitted';
}

// Returns the new stage rows after a mentor's decision.
// Approving opens the next stage; asking for a revision sends the stage back to the student.
function applyReview(stages, name, decision, remarks) {
  const next = STAGES[STAGES.indexOf(name) + 1];
  return stages.map((s) => {
    if (s.stage === name) {
      return { ...s, status: decision === 'approve' ? 'Approved' : 'Revision', remarks };
    }
    if (decision === 'approve' && s.stage === next) return { ...s, status: 'In Progress' };
    return s;
  });
}

module.exports = { STAGES, currentStage, deriveProjectState, canSubmit, canReview, applyReview };
