process.env.JWT_SECRET = 'test-secret';

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { validateResource } = require('../validation');

const mockQuery = jest.fn();
jest.mock('../db', () => ({
  getPool: async () => ({ query: mockQuery }),
  closePool: async () => {},
}));

const app = require('../app');
const { UPLOAD_DIR } = require('../routes/resources');
const { signToken } = require('../middleware/auth');

const studentToken = `Bearer ${signToken({ user_id: 4, role: 'student' })}`;
const mentorToken = `Bearer ${signToken({ user_id: 2, role: 'mentor' })}`;
const otherMentorToken = `Bearer ${signToken({ user_id: 3, role: 'mentor' })}`;
const adminToken = `Bearer ${signToken({ user_id: 1, role: 'admin' })}`;

beforeEach(() => mockQuery.mockReset());

describe('validateResource', () => {
  const link = { title: 'React docs', resource_type: 'article', url: 'https://react.dev' };

  it('accepts a link resource', () => {
    expect(validateResource(link).errors).toEqual([]);
  });

  it('needs a link when no file is uploaded', () => {
    expect(validateResource({ ...link, url: '' }).errors).toContain('Add a link or upload a file');
    expect(validateResource({ ...link, url: '' }, true).errors).toEqual([]);
  });

  it('only allows http and https links', () => {
    expect(validateResource({ ...link, url: 'javascript:alert(1)' }).errors).toContain(
      'Link must start with http:// or https://'
    );
  });

  it('checks the type and stage', () => {
    const { errors } = validateResource({ ...link, resource_type: 'podcast', stage: 'Coding' });
    expect(errors).toEqual(['Type must be article, video, document or project', 'Unknown project stage']);
  });
});

describe('GET /api/resources', () => {
  it('filters by stage and type', async () => {
    mockQuery.mockResolvedValueOnce([[{ resource_id: 1, title: 'UML Diagrams Reference' }]]);
    const res = await request(app).get('/api/resources?stage=Synopsis&type=article').set('Authorization', studentToken);
    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[0][1]).toEqual(['Synopsis', 'article']);
  });
});

describe('POST /api/resources', () => {
  it('lets a mentor add a link', async () => {
    mockQuery.mockResolvedValueOnce([{ insertId: 12 }]);
    const res = await request(app)
      .post('/api/resources')
      .set('Authorization', mentorToken)
      .send({ title: 'React docs', resource_type: 'article', stage: 'Development', url: 'https://react.dev' });
    expect(res.status).toBe(201);
    expect(mockQuery.mock.calls[0][1]).toEqual(['React docs', 'article', 'Development', 'https://react.dev', 2]);
  });

  it('does not let a student add resources', async () => {
    const res = await request(app)
      .post('/api/resources')
      .set('Authorization', studentToken)
      .send({ title: 'React docs', resource_type: 'article', url: 'https://react.dev' });
    expect(res.status).toBe(403);
  });

  it('saves an uploaded PDF under a random safe name', async () => {
    mockQuery.mockResolvedValueOnce([{ insertId: 13 }]);
    const res = await request(app)
      .post('/api/resources')
      .set('Authorization', mentorToken)
      .field('title', 'Sample report')
      .field('resource_type', 'document')
      .attach('file', Buffer.from('%PDF-1.4 sample'), '../../evil name.PDF');

    expect(res.status).toBe(201);
    expect(res.body.resource.url).toMatch(/^\/uploads\/\d+-[0-9a-f]{12}\.pdf$/);
    const saved = path.join(UPLOAD_DIR, path.basename(res.body.resource.url));
    expect(fs.existsSync(saved)).toBe(true);
    fs.unlinkSync(saved);
  });

  it('refuses file types that are not allowed', async () => {
    const res = await request(app)
      .post('/api/resources')
      .set('Authorization', mentorToken)
      .field('title', 'Web page')
      .field('resource_type', 'document')
      .attach('file', Buffer.from('<script>alert(1)</script>'), 'page.html');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/allowed file types/i);
    expect(mockQuery).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/resources/:id', () => {
  it("stops a mentor removing another mentor's resource", async () => {
    mockQuery.mockResolvedValueOnce([[{ resource_id: 5, url: 'https://x.org', uploaded_by: 2 }]]);
    const res = await request(app).delete('/api/resources/5').set('Authorization', otherMentorToken);
    expect(res.status).toBe(403);
  });

  it('lets the admin remove any resource', async () => {
    mockQuery.mockResolvedValueOnce([[{ resource_id: 5, url: 'https://x.org', uploaded_by: 2 }]]).mockResolvedValueOnce([{}]);
    const res = await request(app).delete('/api/resources/5').set('Authorization', adminToken);
    expect(res.status).toBe(200);
    expect(mockQuery.mock.calls[1][0]).toMatch(/DELETE FROM resources/);
  });
});

describe('GET /api/projects/showcase', () => {
  it('lists completed projects and the domains to filter by', async () => {
    mockQuery
      .mockResolvedValueOnce([[{ project_id: 3, title: 'Crop Disease Detection using CNN' }]])
      .mockResolvedValueOnce([[{ domain: 'Machine Learning' }, { domain: 'Web Development' }]]);
    const res = await request(app).get('/api/projects/showcase?domain=Machine%20Learning').set('Authorization', studentToken);
    expect(res.status).toBe(200);
    expect(res.body.domains).toEqual(['Machine Learning', 'Web Development']);
    expect(mockQuery.mock.calls[0][0]).toMatch(/Project Completed/);
    expect(mockQuery.mock.calls[0][1]).toEqual(['Machine Learning']);
  });
});
