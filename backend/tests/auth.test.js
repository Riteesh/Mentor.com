process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Replace the real database with a fake query function for these unit tests
const mockQuery = jest.fn();
jest.mock('../db', () => ({
  getPool: async () => ({ query: mockQuery }),
  closePool: async () => {},
}));

const app = require('../app');
const { requireRole, signToken } = require('../middleware/auth');

const passwordHash = bcrypt.hashSync('Demo@1234', 4);
const kavita = {
  user_id: 2,
  name: 'Dr. Kavita Rao',
  email: 'kavita.rao@example.com',
  role: 'mentor',
  college_name: 'Sample Institute of Technology',
};

beforeEach(() => mockQuery.mockReset());

describe('POST /api/auth/login', () => {
  it('returns a token and the user for the correct password', async () => {
    mockQuery.mockResolvedValueOnce([[{ ...kavita, password_hash: passwordHash }]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: kavita.email, password: 'Demo@1234' });

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(kavita);
    expect(res.body.user.password_hash).toBeUndefined();
    const payload = jwt.verify(res.body.token, 'test-secret');
    expect(payload).toMatchObject({ user_id: 2, role: 'mentor' });
  });

  it('rejects a wrong password', async () => {
    mockQuery.mockResolvedValueOnce([[{ ...kavita, password_hash: passwordHash }]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: kavita.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });

  it('rejects an email that is not registered', async () => {
    mockQuery.mockResolvedValueOnce([[]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Demo@1234' });
    expect(res.status).toBe(401);
  });

  it('never accepts a password stored as plain text', async () => {
    mockQuery.mockResolvedValueOnce([[{ ...kavita, password_hash: 'Demo@1234' }]]);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: kavita.email, password: 'Demo@1234' });
    expect(res.status).toBe(401);
  });

  it('explains when the database login is wrong', async () => {
    mockQuery.mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'ER_ACCESS_DENIED_ERROR' }));
    jest.spyOn(console, 'error').mockImplementationOnce(() => {});
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: kavita.email, password: 'Demo@1234' });
    expect(res.status).toBe(503);
    expect(res.body.message).toMatch(/cannot connect to the database/i);
  });
});

describe('GET /api/auth/me', () => {
  it('requires a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects a forged token', async () => {
    const forged = jwt.sign({ user_id: 1, role: 'admin' }, 'some-other-secret');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('returns the logged-in user for a valid token', async () => {
    mockQuery.mockResolvedValueOnce([[kavita]]);
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${signToken(kavita)}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual(kavita);
  });
});

describe('requireRole', () => {
  function run(role, ...allowed) {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();
    requireRole(...allowed)({ user: { user_id: 1, role } }, res, next);
    return { res, next };
  }

  it('lets an allowed role through', () => {
    const { next } = run('mentor', 'mentor', 'admin');
    expect(next).toHaveBeenCalled();
  });

  it('blocks other roles with 403', () => {
    const { res, next } = run('student', 'mentor', 'admin');
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});
