process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { validateRegistration } = require('../validation');

// Fake database connection that records every query inside the transaction
const mockConn = {
  beginTransaction: jest.fn(),
  query: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn().mockResolvedValue(),
  release: jest.fn(),
};
jest.mock('../db', () => ({
  getPool: async () => ({ getConnection: async () => mockConn }),
  closePool: async () => {},
}));

const app = require('../app');

const student = {
  name: 'Neha Gupta',
  email: 'Neha@Example.com',
  password: 'secret123',
  role: 'student',
  college_name: 'Sample Institute of Technology',
  course: 'MCA',
  semester: '3',
  roll_no: 'MCA2025010',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockConn.query.mockResolvedValueOnce([{ insertId: 42 }]).mockResolvedValueOnce([{}]);
});

describe('validateRegistration', () => {
  it('accepts a valid student and cleans the values', () => {
    const { errors, data } = validateRegistration({ ...student, name: '  Neha Gupta  ' });
    expect(errors).toEqual([]);
    expect(data.name).toBe('Neha Gupta');
    expect(data.email).toBe('neha@example.com');
  });

  it('rejects the admin role', () => {
    const { errors } = validateRegistration({ ...student, role: 'admin' });
    expect(errors).toContain('Role must be student or mentor');
  });

  it('rejects a bad email address', () => {
    const { errors } = validateRegistration({ ...student, email: 'not-an-email' });
    expect(errors).toContain('Enter a valid email address');
  });

  it.each(['short1', 'longpassword', '12345678'])('rejects the weak password "%s"', (password) => {
    const { errors } = validateRegistration({ ...student, password });
    expect(errors.join()).toMatch(/password/i);
  });
});

describe('POST /api/auth/register', () => {
  it('creates a student with their profile and logs them in', async () => {
    const res = await request(app).post('/api/auth/register').send(student);

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ user_id: 42, email: 'neha@example.com', role: 'student' });
    expect(jwt.verify(res.body.token, 'test-secret')).toMatchObject({ user_id: 42, role: 'student' });

    const [usersSql, usersArgs] = mockConn.query.mock.calls[0];
    expect(usersSql).toMatch(/INSERT INTO users/);
    expect(usersArgs[2]).not.toBe('secret123'); // stored as a hash, never plain text
    expect(mockConn.query.mock.calls[1][0]).toMatch(/INSERT INTO students/);
    expect(mockConn.query.mock.calls[1][1]).toEqual([42, 'MCA', '3', 'MCA2025010']);
    expect(mockConn.commit).toHaveBeenCalled();
  });

  it('creates a mentor profile for the mentor role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Dr. Ravi Kumar',
      email: 'ravi@example.com',
      password: 'secret123',
      role: 'mentor',
      expertise: 'Cloud Computing',
      designation: 'Professor',
    });
    expect(res.status).toBe(201);
    expect(mockConn.query.mock.calls[1][0]).toMatch(/INSERT INTO mentors/);
    expect(mockConn.query.mock.calls[1][1]).toEqual([42, 'Cloud Computing', 'Professor']);
  });

  it('refuses to create an admin account', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...student, role: 'admin' });
    expect(res.status).toBe(400);
    expect(mockConn.query).not.toHaveBeenCalled();
  });

  it('reports a duplicate email and undoes the transaction', async () => {
    mockConn.query.mockReset();
    mockConn.query.mockRejectedValueOnce(
      Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY', sqlMessage: "Duplicate entry for key 'users.uq_users_email'" })
    );
    const res = await request(app).post('/api/auth/register').send(student);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Email already registered');
    expect(mockConn.rollback).toHaveBeenCalled();
    expect(mockConn.release).toHaveBeenCalled();
  });

  it('reports a duplicate roll number', async () => {
    mockConn.query.mockReset();
    mockConn.query
      .mockResolvedValueOnce([{ insertId: 42 }])
      .mockRejectedValueOnce(
        Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY', sqlMessage: "Duplicate entry for key 'students.uq_students_roll_no'" })
      );
    const res = await request(app).post('/api/auth/register').send(student);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('Roll number already registered');
    expect(mockConn.rollback).toHaveBeenCalled();
  });
});
