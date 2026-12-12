const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { requireRole } = require('../middleware/auth');

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB (FR-M6-01, FR-M6-02)
const ALLOWED_MIME_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};
// The declared type and the file name are easy to fake, so the first bytes must show the same type (FR-M6-02).
const SIGNATURES = {
  'application/pdf': Buffer.from('%PDF-'),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
};
const ID = /^[1-9]\d*$/;

const SELECT_DOCUMENT =
  'SELECT d.id, d.child_id AS childId, d.original_name AS originalName, d.mime_type AS mimeType, ' +
  'd.size_bytes AS sizeBytes, d.uploaded_by AS uploadedBy, u.name AS uploadedByName, d.uploaded_at AS uploadedAt ' +
  'FROM documents d JOIN users u ON u.id = d.uploaded_by';

const SELECT_DOCUMENT_FILE =
  'SELECT id, child_id AS childId, original_name AS originalName, mime_type AS mimeType, stored_path AS storedPath ' +
  'FROM documents WHERE id = ?';

function hasSignature({ buffer, mimetype }) {
  const signature = SIGNATURES[mimetype];
  return buffer.subarray(0, signature.length).equals(signature);
}

function safeFallbackName(name) {
  return name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
}

function documentsChildRoutes(db, requireAuth, requireChildAccess, uploadsDir) {
  const router = express.Router({ mergeParams: true });
  const findDocuments = db.prepare(`${SELECT_DOCUMENT} WHERE d.child_id = ? ORDER BY d.uploaded_at DESC, d.id DESC`);
  const findDocument = db.prepare(`${SELECT_DOCUMENT} WHERE d.id = ?`);
  const insertDocument = db.prepare(
    'INSERT INTO documents (child_id, original_name, mime_type, size_bytes, stored_path, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)'
  );

  // Memory storage so type and size are verified before anything is written to disk (FR-M6-02).
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE },
    // Browsers send the file name as UTF-8; read as latin1 (the default), Turkish letters would be garbled.
    defParamCharset: 'utf8',
  }).single('file');

  // FR-M6-04: children and unlinked specialists cannot access documents.
  router.use(requireAuth, requireRole('parent', 'specialist'), requireChildAccess);

  router.get('/', (req, res) => {
    res.json(findDocuments.all(Number(req.params.childId)));
  });

  router.post('/', (req, res) => {
    upload(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'File must be at most 10 MB' });
        }
        return res.status(400).json({ error: 'Invalid upload request' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'file is required' });
      }
      const ext = ALLOWED_MIME_TYPES[req.file.mimetype];
      if (!ext || !hasSignature(req.file)) {
        return res.status(400).json({ error: 'Only PDF, JPEG, and PNG files are allowed' });
      }

      const originalName = path.basename(req.file.originalname || `document${ext}`);
      fs.mkdirSync(uploadsDir, { recursive: true });
      const storedPath = path.join(uploadsDir, `${crypto.randomUUID()}${ext}`);
      fs.writeFileSync(storedPath, req.file.buffer);

      const { lastInsertRowid } = insertDocument.run(
        Number(req.params.childId),
        originalName,
        req.file.mimetype,
        req.file.size,
        storedPath,
        req.user.id
      );
      res.status(201).json(findDocument.get(lastInsertRowid));
    });
  });

  return router;
}

function documentFileRoutes(db, requireAuth, canAccessChild) {
  const router = express.Router();
  const findFile = db.prepare(SELECT_DOCUMENT_FILE);

  // FR-M6-04: load document first and verify current link to its child.
  router.get('/:id/file', requireAuth, requireRole('parent', 'specialist'), (req, res) => {
    const doc = ID.test(req.params.id) ? findFile.get(Number(req.params.id)) : undefined;
    if (!doc || !canAccessChild(req.user, String(doc.childId))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (!fs.existsSync(doc.storedPath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    const fallback = safeFallbackName(doc.originalName);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`
    );
    res.sendFile(path.resolve(doc.storedPath));
  });

  return router;
}

module.exports = { documentsChildRoutes, documentFileRoutes, MAX_FILE_SIZE, ALLOWED_MIME_TYPES };
