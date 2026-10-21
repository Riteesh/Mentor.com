const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { getPool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { sendDbError } = require('../dbErrors');
const { validateResource } = require('../validation');
const { notify, studentIds } = require('../notify');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.zip', '.txt'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// File upload security (synopsis 9.2): allowed types only, a size limit, and a random safe
// file name so a user can never choose where the file is written or overwrite another file.
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_EXTENSIONS.includes(path.extname(file.originalname).toLowerCase())) {
      req.fileTypeRejected = true;
      return cb(null, false);
    }
    cb(null, true);
  },
});

// Accepts an optional file in the "file" field and turns upload problems into clear 400 messages
function receiveFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'File must be 10 MB or smaller' : 'Could not read the uploaded file';
      return res.status(400).json({ message });
    }
    if (req.fileTypeRejected) {
      return res.status(400).json({ message: `Allowed file types: ${ALLOWED_EXTENSIONS.join(', ')}` });
    }
    next();
  });
}

function removeUploadedFile(url) {
  if (url && url.startsWith('/uploads/')) {
    fs.unlink(path.join(UPLOAD_DIR, path.basename(url)), () => {});
  }
}

// Resources, newest first. Optional: ?stage=Synopsis, ?type=video, ?search=words
router.get('/', requireAuth, async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.stage) {
    where.push('r.stage = ?');
    params.push(String(req.query.stage));
  }
  if (req.query.type) {
    where.push('r.resource_type = ?');
    params.push(String(req.query.type));
  }
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    where.push('r.title LIKE ?');
    params.push(`%${search}%`);
  }
  try {
    const db = await getPool();
    const [rows] = await db.query(
      `SELECT r.resource_id, r.title, r.resource_type, r.stage, r.url, r.uploaded_by, r.created_at,
              u.name AS uploaded_by_name
         FROM resources r LEFT JOIN users u ON u.user_id = r.uploaded_by
        ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY r.created_at DESC, r.resource_id DESC`,
      params
    );
    res.json({ resources: rows });
  } catch (err) {
    sendDbError(res, err, 'loading resources');
  }
});

// Mentors and the admin add a resource: a link, or an uploaded file
router.post('/', requireAuth, requireRole('mentor', 'admin'), receiveFile, async (req, res) => {
  const { errors, data } = validateResource(req.body, Boolean(req.file));
  const url = req.file ? `/uploads/${req.file.filename}` : data.url;
  if (errors.length) {
    removeUploadedFile(req.file && url);
    return res.status(400).json({ message: errors[0], errors });
  }
  try {
    const db = await getPool();
    const [result] = await db.query(
      'INSERT INTO resources (title, resource_type, stage, url, uploaded_by) VALUES (?, ?, ?, ?, ?)',
      [data.title, data.resource_type, data.stage, url, req.user.user_id]
    );
    const resource = {
      resource_id: result.insertId,
      title: data.title,
      resource_type: data.resource_type,
      stage: data.stage,
      url,
      uploaded_by: req.user.user_id,
    };
    const forStage = data.stage ? ` for the ${data.stage} stage` : '';
    await notify(db, await studentIds(db), `New ${data.resource_type}${forStage}: ${data.title}`);
    res.status(201).json({ resource });
  } catch (err) {
    removeUploadedFile(req.file && url);
    sendDbError(res, err, 'adding resource');
  }
});

// The admin can remove any resource; a mentor only the ones they added
router.delete('/:id', requireAuth, requireRole('mentor', 'admin'), async (req, res) => {
  try {
    const db = await getPool();
    const [rows] = await db.query('SELECT resource_id, url, uploaded_by FROM resources WHERE resource_id = ?', [
      req.params.id,
    ]);
    if (!rows.length) return res.status(404).json({ message: 'Resource not found' });
    if (req.user.role === 'mentor' && rows[0].uploaded_by !== req.user.user_id) {
      return res.status(403).json({ message: 'You can only remove resources you added' });
    }
    await db.query('DELETE FROM resources WHERE resource_id = ?', [req.params.id]);
    removeUploadedFile(rows[0].url);
    res.json({ deleted: true });
  } catch (err) {
    sendDbError(res, err, 'removing resource');
  }
});

module.exports = { router, UPLOAD_DIR };
