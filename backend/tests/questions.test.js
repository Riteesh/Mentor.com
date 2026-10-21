process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');

const mockQuery = jest.fn();
jest.mock('../db', () => ({
  getPool: async () => ({ query: mockQuery }),
  closePool: async () => {},
}));

const app = require('../app');
const { signToken } = require('../middleware/auth');

const studentToken = `Bearer ${signToken({ user_id: 4, role: 'student' })}`;
const mentorToken = `Bearer ${signToken({ user_id: 2, role: 'mentor' })}`;

const question = {
  question_id: 3,
  title: 'Is face recognition too complex?',
  description: 'Worried about training time.',
  asked_by: 'Sneha Iyer',
  asked_by_user_id: 7,
};

beforeEach(() => mockQuery.mockReset());

describe('GET /api/questions', () => {
  it('needs a login', async () => {
    const res = await request(app).get('/api/questions');
    expect(res.status).toBe(401);
  });

  it('searches titles and descriptions and can show only unanswered questions', async () => {
    mockQuery.mockResolvedValueOnce([[{ ...question, answer_count: 0 }]]);
    const res = await request(app)
      .get('/api/questions?search=face&unanswered=1')
      .set('Authorization', mentorToken);

    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(1);
    const [sql, params] = mockQuery.mock.calls[0];
    expect(sql).toMatch(/LIKE \? OR q\.description LIKE \?/);
    expect(sql).toMatch(/HAVING answer_count = 0/);
    expect(params).toEqual(['%face%', '%face%', 50]);
  });
});

describe('POST /api/questions', () => {
  it('lets a student post a question', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ student_id: 4 }]]) // find student
      .mockResolvedValueOnce([{ insertId: 3 }]) // insert
      .mockResolvedValueOnce([[question]]) // load question
      .mockResolvedValueOnce([[]]); // load answers
    const res = await request(app)
      .post('/api/questions')
      .set('Authorization', studentToken)
      .send({ title: 'Is face recognition too complex?', description: 'Worried about training time.' });

    expect(res.status).toBe(201);
    expect(res.body.question.answers).toEqual([]);
    expect(mockQuery.mock.calls[1][1]).toEqual([4, 'Is face recognition too complex?', 'Worried about training time.']);
  });

  it('does not let a mentor post a question', async () => {
    const res = await request(app)
      .post('/api/questions')
      .set('Authorization', mentorToken)
      .send({ title: 'A mentor question', description: 'Mentors answer, they do not ask.' });
    expect(res.status).toBe(403);
  });

  it('rejects a question that is too short', async () => {
    const res = await request(app)
      .post('/api/questions')
      .set('Authorization', studentToken)
      .send({ title: 'Help', description: 'pls' });
    expect(res.status).toBe(400);
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('POST /api/questions/:id/answers', () => {
  it('lets a mentor answer and returns the updated thread', async () => {
    const answer = { answer_id: 9, answer_text: 'Use a pre-trained model.', answered_by: 'Dr. Kavita Rao' };
    // Answer each query by what it reads, so extra queries (like notifications) don't break the test
    mockQuery.mockImplementation(async (sql) => {
      if (/FROM questions q/.test(sql)) return [[question]];
      if (/FROM answers a/.test(sql)) return [[answer]];
      return [{}];
    });

    const res = await request(app)
      .post('/api/questions/3/answers')
      .set('Authorization', mentorToken)
      .send({ answer_text: 'Use a pre-trained model.' });

    expect(res.status).toBe(201);
    expect(res.body.question.answers[0].answer_text).toBe('Use a pre-trained model.');
    const insert = mockQuery.mock.calls.find((c) => /INSERT INTO answers/.test(c[0]));
    expect(insert[1]).toEqual([3, 2, 'Use a pre-trained model.']);
  });

  it('returns 404 for a question that does not exist', async () => {
    mockQuery.mockResolvedValueOnce([[]]);
    const res = await request(app)
      .post('/api/questions/99/answers')
      .set('Authorization', mentorToken)
      .send({ answer_text: 'Hello there' });
    expect(res.status).toBe(404);
  });
});
