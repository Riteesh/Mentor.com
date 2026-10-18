process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');

// Fake database: each test queues the rows its queries should return, in order
const mockQuery = jest.fn();
const mockConn = {
  beginTransaction: jest.fn(),
  query: jest.fn().mockResolvedValue([{}]),
  commit: jest.fn(),
  rollback: jest.fn().mockResolvedValue(),
  release: jest.fn(),
};
jest.mock('../db', () => ({
  getPool: async () => ({ query: mockQuery, getConnection: async () => mockConn }),
  closePool: async () => {},
}));

const app = require('../app');
const { signToken } = require('../middleware/auth');

const studentToken = `Bearer ${signToken({ user_id: 4, role: 'student' })}`;
const mentorToken = `Bearer ${signToken({ user_id: 2, role: 'mentor' })}`;

const project = {
  project_id: 7,
  student_id: 1,
  mentor_id: null,
  title: 'Online Library Management System',
  domain: 'Web Development',
  description: null,
  status: 'Topic Selection',
  progress_percent: 0,
  mentor_name: null,
};
const stageRows = (topicStatus) => [
  { stage: 'Topic', status: topicStatus, remarks: null },
  { stage: 'Synopsis', status: 'Pending', remarks: null },
  { stage: 'Development', status: 'Pending', remarks: null },
  { stage: 'Report', status: 'Pending', remarks: null },
  { stage: 'Viva', status: 'Pending', remarks: null },
];

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery.mockReset();
});

describe('POST /api/projects', () => {
  it('creates the project with all 5 stages, Topic first', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ student_id: 1 }]]) // find student
      .mockResolvedValueOnce([[]]) // no existing project
      .mockResolvedValueOnce([[project]]) // load project
      .mockResolvedValueOnce([stageRows('In Progress')]); // load stages
    mockConn.query.mockResolvedValueOnce([{ insertId: 7 }]);

    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', studentToken)
      .send({ title: 'Online Library Management System', domain: 'Web Development' });

    expect(res.status).toBe(201);
    expect(res.body.project.stages).toHaveLength(5);
    const progressInserts = mockConn.query.mock.calls.slice(1).map((call) => call[1]);
    expect(progressInserts).toEqual([
      [7, 'Topic', 'In Progress'],
      [7, 'Synopsis', 'Pending'],
      [7, 'Development', 'Pending'],
      [7, 'Report', 'Pending'],
      [7, 'Viva', 'Pending'],
    ]);
    expect(mockConn.commit).toHaveBeenCalled();
  });

  it('refuses a second project for the same student', async () => {
    mockQuery.mockResolvedValueOnce([[{ student_id: 1 }]]).mockResolvedValueOnce([[{ project_id: 7 }]]);
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', studentToken)
      .send({ title: 'Another project' });
    expect(res.status).toBe(409);
  });

  it('rejects a title that is too short', async () => {
    const res = await request(app).post('/api/projects').set('Authorization', studentToken).send({ title: 'ab' });
    expect(res.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('does not let a mentor create a project', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', mentorToken)
      .send({ title: 'Mentor project' });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/projects/:id/stages/:stage/submit', () => {
  it('submits the current stage and keeps the project status in step', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ student_id: 1 }]]) // find student
      .mockResolvedValueOnce([[project]]) // load project
      .mockResolvedValueOnce([stageRows('In Progress')]) // load stages
      .mockResolvedValueOnce([{}]) // update stage
      .mockResolvedValueOnce([{}]) // update project
      .mockResolvedValueOnce([[project]]) // reload project
      .mockResolvedValueOnce([stageRows('Submitted')]); // reload stages

    const res = await request(app)
      .post('/api/projects/7/stages/Topic/submit')
      .set('Authorization', studentToken);

    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[3][0]).toMatch(/SET status = 'Submitted'/);
    expect(mockQuery.mock.calls[3][1]).toEqual([7, 'Topic']);
    expect(mockQuery.mock.calls[4][1]).toEqual(['Topic Selection', 0, 7]);
    expect(res.body.project.stages[0].status).toBe('Submitted');
  });

  it('refuses to submit a stage that is not the current one', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ student_id: 1 }]])
      .mockResolvedValueOnce([[project]])
      .mockResolvedValueOnce([stageRows('In Progress')]);
    const res = await request(app)
      .post('/api/projects/7/stages/Synopsis/submit')
      .set('Authorization', studentToken);
    expect(res.status).toBe(400);
  });

  it("hides another student's project", async () => {
    mockQuery
      .mockResolvedValueOnce([[{ student_id: 2 }]])
      .mockResolvedValueOnce([[project]])
      .mockResolvedValueOnce([stageRows('In Progress')]);
    const res = await request(app)
      .post('/api/projects/7/stages/Topic/submit')
      .set('Authorization', studentToken);
    expect(res.status).toBe(404);
  });
});
