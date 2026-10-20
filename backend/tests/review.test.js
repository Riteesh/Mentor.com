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

const mentorToken = `Bearer ${signToken({ user_id: 2, role: 'mentor' })}`;
const studentToken = `Bearer ${signToken({ user_id: 4, role: 'student' })}`;
const adminToken = `Bearer ${signToken({ user_id: 1, role: 'admin' })}`;

const project = { project_id: 7, student_id: 1, mentor_id: 1, title: 'Library System', status: 'Topic Selection' };
const stageRows = (topicStatus) => [
  { stage: 'Topic', status: topicStatus, remarks: null },
  { stage: 'Synopsis', status: 'Pending', remarks: null },
  { stage: 'Development', status: 'Pending', remarks: null },
  { stage: 'Report', status: 'Pending', remarks: null },
  { stage: 'Viva', status: 'Pending', remarks: null },
];

function review(stage, body, token = mentorToken) {
  return request(app).post(`/api/projects/7/stages/${stage}/review`).set('Authorization', token).send(body);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery.mockReset();
});

describe('POST /api/projects/:id/stages/:stage/review', () => {
  it('approves a submitted stage, opens the next one and updates the project', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ mentor_id: 1 }]]) // find mentor
      .mockResolvedValueOnce([[project]]) // load project
      .mockResolvedValueOnce([stageRows('Submitted')]) // load stages
      .mockResolvedValueOnce([[project]]) // reload project
      .mockResolvedValueOnce([stageRows('Approved')]); // reload stages

    const res = await review('Topic', { decision: 'approve', remarks: 'Good topic' });

    expect(res.status).toBe(200);
    expect(mockConn.query.mock.calls.map((c) => c[1])).toEqual([
      ['Approved', 'Good topic', 7, 'Topic'],
      ['In Progress', null, 7, 'Synopsis'],
      ['Synopsis Submitted', 20, 7],
    ]);
    expect(mockConn.commit).toHaveBeenCalled();
  });

  it('needs remarks when asking for a revision', async () => {
    const res = await review('Topic', { decision: 'revision' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/what to change/i);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('refuses a stage that has not been submitted', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ mentor_id: 1 }]])
      .mockResolvedValueOnce([[project]])
      .mockResolvedValueOnce([stageRows('In Progress')]);
    const res = await review('Topic', { decision: 'approve' });
    expect(res.status).toBe(400);
    expect(mockConn.query).not.toHaveBeenCalled();
  });

  it("hides a project that belongs to another mentor", async () => {
    mockQuery
      .mockResolvedValueOnce([[{ mentor_id: 2 }]])
      .mockResolvedValueOnce([[project]])
      .mockResolvedValueOnce([stageRows('Submitted')]);
    const res = await review('Topic', { decision: 'approve' });
    expect(res.status).toBe(404);
  });

  it('does not let a student review', async () => {
    const res = await review('Topic', { decision: 'approve' }, studentToken);
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/projects/:id/mentor', () => {
  it('lets the admin assign a mentor', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ mentor_id: 1 }]]) // mentor exists
      .mockResolvedValueOnce([{ affectedRows: 1 }]) // update project
      .mockResolvedValueOnce([[project]]) // load project
      .mockResolvedValueOnce([stageRows('Submitted')]); // load stages
    const res = await request(app)
      .patch('/api/projects/7/mentor')
      .set('Authorization', adminToken)
      .send({ mentor_id: 1 });
    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[1][1]).toEqual([1, '7']);
  });

  it('rejects a mentor that does not exist', async () => {
    mockQuery.mockResolvedValueOnce([[]]);
    const res = await request(app)
      .patch('/api/projects/7/mentor')
      .set('Authorization', adminToken)
      .send({ mentor_id: 99 });
    expect(res.status).toBe(400);
  });

  it('does not let a mentor assign mentors', async () => {
    const res = await request(app)
      .patch('/api/projects/7/mentor')
      .set('Authorization', mentorToken)
      .send({ mentor_id: 1 });
    expect(res.status).toBe(403);
  });
});
