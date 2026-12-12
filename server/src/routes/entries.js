const express = require('express');
const { requireRole } = require('../middleware/auth');
const { parseDate } = require('../dates');

const CONTENT_MAX_LENGTH = 5000;
const ID = /^[1-9]\d*$/;

const SELECT_ENTRY =
  'SELECT e.id, e.child_id AS childId, e.author_id AS authorId, u.name AS authorName, ' +
  'u.specialist_type AS specialistType, e.entry_date AS entryDate, e.content, e.edited, ' +
  'e.edited_at AS editedAt, e.created_at AS createdAt ' +
  'FROM entries e JOIN users u ON u.id = e.author_id';

function formatEntry(row) {
  return row ? { ...row, edited: Boolean(row.edited) } : undefined;
}

function validateContent(content) {
  if (typeof content !== 'string' || content.trim() === '') {
    return 'content is required';
  }
  if (content.trim().length > CONTENT_MAX_LENGTH) {
    return `content must be at most ${CONTENT_MAX_LENGTH} characters`;
  }
  return null;
}

function entriesChildRoutes(db, requireAuth, requireChildAccess) {
  const router = express.Router({ mergeParams: true });
  const findEntries = db.prepare(`${SELECT_ENTRY} WHERE e.child_id = ? ORDER BY e.entry_date DESC, e.id DESC`);
  const findEntry = db.prepare(`${SELECT_ENTRY} WHERE e.id = ?`);
  const insertEntry = db.prepare(
    'INSERT INTO entries (child_id, author_id, entry_date, content) VALUES (?, ?, ?, ?)'
  );

  // FR-M5-06: children and unlinked specialists have no access.
  router.use(requireAuth, requireRole('parent', 'specialist'), requireChildAccess);

  // FR-M5-05: parent and linked specialists see all entries newest first.
  router.get('/', (req, res) => {
    res.json(findEntries.all(Number(req.params.childId)).map(formatEntry));
  });

  // FR-M5-01, FR-M5-02: only linked specialists add entries.
  router.post('/', requireRole('specialist'), express.json(), (req, res) => {
    const { entryDate, content } = req.body ?? {};
    if (!parseDate(entryDate)) {
      return res.status(400).json({ error: 'entryDate must be a real date as YYYY-MM-DD' });
    }
    const contentError = validateContent(content);
    if (contentError) {
      return res.status(400).json({ error: contentError });
    }

    const { lastInsertRowid } = insertEntry.run(
      Number(req.params.childId),
      req.user.id,
      entryDate,
      content.trim()
    );
    res.status(201).json(formatEntry(findEntry.get(lastInsertRowid)));
  });

  return router;
}

function entriesItemRoutes(db, requireAuth, canAccessChild) {
  const router = express.Router();
  const findEntryMeta = db.prepare('SELECT id, child_id AS childId, author_id AS authorId FROM entries WHERE id = ?');
  const findEntry = db.prepare(`${SELECT_ENTRY} WHERE e.id = ?`);
  const updateEntry = db.prepare(
    "UPDATE entries SET content = ?, edited = 1, edited_at = datetime('now') WHERE id = ?"
  );

  // FR-M5-03, FR-M5-04: only the author (still linked to the child) may edit their entry.
  router.patch('/:id', requireAuth, requireRole('specialist'), (req, res, next) => {
    const entry = ID.test(req.params.id) ? findEntryMeta.get(Number(req.params.id)) : undefined;
    if (!entry || !canAccessChild(req.user, String(entry.childId)) || entry.authorId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  }, express.json(), (req, res) => {
    const { content } = req.body ?? {};
    const contentError = validateContent(content);
    if (contentError) {
      return res.status(400).json({ error: contentError });
    }

    const id = Number(req.params.id);
    updateEntry.run(content.trim(), id);
    res.json(formatEntry(findEntry.get(id)));
  });

  return router;
}

module.exports = { entriesChildRoutes, entriesItemRoutes };
