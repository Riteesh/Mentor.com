process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');

const mockQuery = jest.fn();
jest.mock('../db', () => ({
  getPool: async () => ({ query: mockQuery }),
  closePool: async () => {},
}));

const app = require('../app');
const { signToken } = require('../middleware/auth');

const adminToken = `Bearer ${signToken({ user_id: 1, role: 'admin' })}`;
const mentorToken = `Bearer ${signToken({ user_id: 2, role: 'mentor' })}`;
const studentToken = `Bearer ${signToken({ user_id: 4, role: 'student' })}`;

beforeEach(() => mockQuery.mockReset());

describe('GET /api/users', () => {
  it('lets the admin filter users by role and search', async () => {
    mockQuery.mockResolvedValueOnce([[{ user_id: 3, name: 'Prof. Arjun Mehta', role: 'mentor' }]]);
    const res = await request(app).get('/api/users?role=mentor&search=arjun').set('Authorization', adminToken);
    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[0][1]).toEqual(['mentor', '%arjun%', '%arjun%']);
  });

  it('is admin only', async () => {
    const res = await request(app).get('/api/users').set('Authorization', mentorToken);
    expect(res.status).toBe(403);
  });
});

describe('DELETE /api/users/:id', () => {
  it('removes a student account', async () => {
    mockQuery.mockResolvedValueOnce([[{ user_id: 8, role: 'student' }]]).mockResolvedValueOnce([{}]);
    const res = await request(app).delete('/api/users/8').set('Authorization', adminToken);
    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[1][0]).toMatch(/DELETE FROM users/);
  });

  it('never removes an admin account', async () => {
    mockQuery.mockResolvedValueOnce([[{ user_id: 1, role: 'admin' }]]);
    const res = await request(app).delete('/api/users/1').set('Authorization', adminToken);
    expect(res.status).toBe(400);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });
});

describe('reports', () => {
  it('summary totals are for the admin only', async () => {
    const res = await request(app).get('/api/reports/summary').set('Authorization', mentorToken);
    expect(res.status).toBe(403);
  });

  it('students cannot open reports', async () => {
    const res = await request(app).get('/api/reports/student-progress').set('Authorization', studentToken);
    expect(res.status).toBe(403);
  });

  it("limits the student progress report to the mentor's own students", async () => {
    mockQuery
      .mockResolvedValueOnce([[{ mentor_id: 1 }]]) // find mentor
      .mockResolvedValueOnce([
        [{ project_id: 2, title: 'Hospital Portal', student_name: 'Diya Patel', status: 'Synopsis Submitted', progress_percent: 20 }],
      ])
      .mockResolvedValueOnce([
        [
          { project_id: 2, stage: 'Topic', status: 'Approved', remarks: 'Topic approved.' },
          { project_id: 2, stage: 'Synopsis', status: 'Submitted', remarks: null },
          { project_id: 2, stage: 'Development', status: 'Pending', remarks: null },
          { project_id: 2, stage: 'Report', status: 'Pending', remarks: null },
          { project_id: 2, stage: 'Viva', status: 'Pending', remarks: null },
        ],
      ]);
    const res = await request(app).get('/api/reports/student-progress').set('Authorization', mentorToken);

    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[1][0]).toMatch(/WHERE p\.mentor_id = \?/);
    expect(mockQuery.mock.calls[1][1]).toEqual([1]);
    expect(res.body.rows[0]).toMatchObject({ current_stage: 'Synopsis', latest_remarks: 'Topic approved.' });
  });

  it('counts unresolved questions in the Q&A activity report', async () => {
    mockQuery.mockResolvedValueOnce([
      [
        { question_id: 3, title: 'Face recognition?', answer_count: 0 },
        { question_id: 1, title: 'Express routes?', answer_count: 2 },
      ],
    ]);
    const res = await request(app).get('/api/reports/qa-activity').set('Authorization', adminToken);
    expect(res.body.totals).toEqual({ questions: 2, answered: 1, unresolved: 1 });
  });

  it('turns the mentor review counts into numbers', async () => {
    mockQuery.mockResolvedValueOnce([
      [{ mentor_id: 1, mentor_name: 'Dr. Kavita Rao', assigned_projects: 2, completed_projects: 0, stages_approved: '3', waiting_review: '1', revisions_open: '0' }],
    ]);
    const res = await request(app).get('/api/reports/mentor-review').set('Authorization', adminToken);
    expect(res.body.rows[0]).toMatchObject({ stages_approved: 3, waiting_review: 1, revisions_open: 0 });
  });
});
