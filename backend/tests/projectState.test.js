const { currentStage, deriveProjectState, canSubmit, canReview, applyReview } = require('../projectState');

function stages(...statuses) {
  return ['Topic', 'Synopsis', 'Development', 'Report', 'Viva'].map((stage, i) => ({
    stage,
    status: statuses[i],
  }));
}

describe('deriveProjectState', () => {
  it('starts a new project at Topic Selection with 0%', () => {
    expect(deriveProjectState(stages('In Progress', 'Pending', 'Pending', 'Pending', 'Pending'))).toEqual({
      status: 'Topic Selection',
      progress_percent: 0,
    });
  });

  it('moves to Synopsis Submitted once the topic is approved (20%)', () => {
    expect(deriveProjectState(stages('Approved', 'Submitted', 'Pending', 'Pending', 'Pending'))).toEqual({
      status: 'Synopsis Submitted',
      progress_percent: 20,
    });
  });

  it('shows On Hold / Revision when a stage is sent back', () => {
    expect(deriveProjectState(stages('Approved', 'Approved', 'Revision', 'Pending', 'Pending'))).toEqual({
      status: 'On Hold / Revision',
      progress_percent: 40,
    });
  });

  it('is Project Completed at 100% when every stage is approved', () => {
    expect(deriveProjectState(stages('Approved', 'Approved', 'Approved', 'Approved', 'Approved'))).toEqual({
      status: 'Project Completed',
      progress_percent: 100,
    });
  });
});

describe('currentStage and canSubmit', () => {
  const s = stages('Approved', 'In Progress', 'Pending', 'Pending', 'Pending');

  it('finds the first stage that is not approved', () => {
    expect(currentStage(s)).toBe('Synopsis');
  });

  it('allows submitting only the current stage', () => {
    expect(canSubmit(s, 'Synopsis')).toBe(true);
    expect(canSubmit(s, 'Development')).toBe(false);
    expect(canSubmit(s, 'Topic')).toBe(false);
  });

  it('allows resubmitting a stage after revision but not a stage already submitted', () => {
    expect(canSubmit(stages('Revision', 'Pending', 'Pending', 'Pending', 'Pending'), 'Topic')).toBe(true);
    expect(canSubmit(stages('Submitted', 'Pending', 'Pending', 'Pending', 'Pending'), 'Topic')).toBe(false);
  });
});

describe('canReview and applyReview', () => {
  const submitted = stages('Approved', 'Submitted', 'Pending', 'Pending', 'Pending');

  it('allows reviewing only a submitted stage', () => {
    expect(canReview(submitted, 'Synopsis')).toBe(true);
    expect(canReview(submitted, 'Development')).toBe(false);
  });

  it('approving a stage opens the next one', () => {
    const after = applyReview(submitted, 'Synopsis', 'approve', 'Well written');
    expect(after.map((s) => s.status)).toEqual(['Approved', 'Approved', 'In Progress', 'Pending', 'Pending']);
    expect(after[1].remarks).toBe('Well written');
    expect(deriveProjectState(after)).toEqual({ status: 'Project Development', progress_percent: 40 });
  });

  it('asking for a revision sends the stage back without opening the next one', () => {
    const after = applyReview(submitted, 'Synopsis', 'revision', 'Add the ER diagram');
    expect(after.map((s) => s.status)).toEqual(['Approved', 'Revision', 'Pending', 'Pending', 'Pending']);
    expect(deriveProjectState(after).status).toBe('On Hold / Revision');
  });

  it('approving the Viva completes the project', () => {
    const lastStage = stages('Approved', 'Approved', 'Approved', 'Approved', 'Submitted');
    expect(deriveProjectState(applyReview(lastStage, 'Viva', 'approve', null))).toEqual({
      status: 'Project Completed',
      progress_percent: 100,
    });
  });
});
