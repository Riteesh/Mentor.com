process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');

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
const { notify } = require('../notify');
const { signToken } = require('../middleware/auth');

const studentToken = `Bearer ${signToken({ user_id: 4, role: 'student' })}`;
const mentorToken = `Bearer ${signToken({ user_id: 2, role: 'mentor' })}`;

// The notifications inserted during a request, as [user_id, message] pairs
function savedNotifications() {
  return mockQuery.mock.calls
    .filter(([sql]) => /INSERT INTO notifications/.test(sql))
    .flatMap(([, params]) => params[0]);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery.mockReset();
});

describe('notify', () => {
  it('saves one row per user, skipping duplicates and empty ids', async () => {
    const db = { query: jest.fn().mockResolvedValue([{}]) };
    await notify(db, [4, 4, null, 7], 'Hello');
    expect(db.query).toHaveBeenCalledWith('INSERT INTO notifications (user_id, message) VALUES ?', [
      [
        [4, 'Hello'],
        [7, 'Hello'],
      ],
    ]);
  });

  it('shortens messages to fit the 255-character column', async () => {
    const db = { query: jest.fn().mockResolvedValue([{}]) };
    await notify(db, 4, 'x'.repeat(300));
    const message = db.query.mock.calls[0][1][0][0][1];
    expect(message).toHaveLength(255);
    expect(message.endsWith('...')).toBe(true);
  });

  it('never throws, so a failed notification cannot break the main action', async () => {
    const db = { query: jest.fn().mockRejectedValue(new Error('db down')) };
    jest.spyOn(console, 'error').mockImplementationOnce(() => {});
    await expect(notify(db, 4, 'Hello')).resolves.toBeUndefined();
  });
});

describe('GET /api/notifications', () => {
  it("returns the user's latest notifications and unread count", async () => {
    mockQuery
      .mockResolvedValueOnce([[{ notification_id: 1, message: 'Hi', is_read: 0 }]])
      .mockResolvedValueOnce([[{ unread: 1 }]]);
    const res = await request(app).get('/api/notifications').set('Authorization', studentToken);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ notifications: [{ notification_id: 1, message: 'Hi', is_read: false }], unread: 1 });
    expect(mockQuery.mock.calls[0][1]).toEqual([4]);
  });
});

describe('POST /api/notifications/:id/read', () => {
  it("cannot mark someone else's notification", async () => {
    mockQuery.mockResolvedValueOnce([{ affectedRows: 0 }]);
    const res = await request(app).post('/api/notifications/99/read').set('Authorization', studentToken);
    expect(res.status).toBe(404);
    expect(mockQuery.mock.calls[0][1]).toEqual(['99', 4]);
  });
});

describe('notifications sent by other actions', () => {
  const project = {
    project_id: 7,
    student_id: 1,
    mentor_id: 1,
    title: 'Library System',
    student_user_id: 4,
    student_name: 'Aarav Sharma',
    mentor_user_id: 2,
    mentor_name: 'Dr. Kavita Rao',
  };
  const stages = (topic) =>
    ['Topic', 'Synopsis', 'Development', 'Report', 'Viva'].map((stage) => ({
      stage,
      status: stage === 'Topic' ? topic : 'Pending',
      remarks: null,
    }));

  // Answers each query by what it reads; inserts and updates just succeed
  function fakeDb(topicStatus) {
    mockQuery.mockImplementation(async (sql) => {
      if (/FROM mentors WHERE user_id/.test(sql)) return [[{ mentor_id: 1 }]];
      if (/FROM students WHERE user_id/.test(sql)) return [[{ student_id: 1 }]];
      if (/FROM projects p/.test(sql)) return [[project]];
      if (/FROM project_progress/.test(sql)) return [stages(topicStatus)];
      return [{}];
    });
  }

  it('tells the student when their stage is approved', async () => {
    fakeDb('Submitted');
    const res = await request(app)
      .post('/api/projects/7/stages/Topic/review')
      .set('Authorization', mentorToken)
      .send({ decision: 'approve' });
    expect(res.status).toBe(200);
    expect(savedNotifications()).toEqual([[4, 'Your Topic stage was approved by Dr. Kavita Rao.']]);
  });

  it("includes the mentor's remarks when changes are requested", async () => {
    fakeDb('Submitted');
    await request(app)
      .post('/api/projects/7/stages/Topic/review')
      .set('Authorization', mentorToken)
      .send({ decision: 'revision', remarks: 'Narrow the scope' });
    expect(savedNotifications()).toEqual([
      [4, 'Dr. Kavita Rao asked for changes to your Topic stage: Narrow the scope'],
    ]);
  });

  it('tells the mentor when a student submits a stage', async () => {
    fakeDb('In Progress');
    const res = await request(app).post('/api/projects/7/stages/Topic/submit').set('Authorization', studentToken);
    expect(res.status).toBe(200);
    expect(savedNotifications()).toEqual([
      [2, 'Aarav Sharma submitted the Topic stage of "Library System" for review.'],
    ]);
  });

  it('tells the student who asked when their question gets an answer', async () => {
    mockQuery.mockImplementation(async (sql) => {
      if (/FROM questions q/.test(sql)) {
        return [[{ question_id: 3, title: 'How do I deploy?', asked_by_user_id: 7 }]];
      }
      if (/FROM answers a/.test(sql)) return [[{ answer_id: 1, answered_by: 'Dr. Kavita Rao' }]];
      return [{}];
    });
    const res = await request(app)
      .post('/api/questions/3/answers')
      .set('Authorization', mentorToken)
      .send({ answer_text: 'Use Render for the backend.' });
    expect(res.status).toBe(201);
    expect(savedNotifications()).toEqual([[7, 'Dr. Kavita Rao answered your question: How do I deploy?']]);
  });
});
