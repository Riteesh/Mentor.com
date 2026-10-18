const { currentStage, deriveProjectState, canSubmit } = require('../projectState');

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
