const request = require('supertest');
const app = require('../app');
const { closePool } = require('../db');

afterAll(closePool);

describe('GET /api/health', () => {
  it('reports the API is up', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('POST /api/auth/login', () => {
  it('rejects a request without a password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'aarav@example.com' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/required/i);
  });

  it('rejects an empty body', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/register', () => {
  it('rejects a request without a name', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'new@example.com', password: 'secret123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/required/i);
  });
});
