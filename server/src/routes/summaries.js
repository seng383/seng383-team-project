const express = require('express');
const { requireRole } = require('../middleware/auth');
const { addDays, parseDate } = require('../dates');
const ai = require('../ai');

const ID = /^[1-9]\d*$/;
const AI_LABEL = 'Yapay zekâ tarafından oluşturuldu';
const AI_DISCLAIMER = 'Bu bir yapay zekâ önerisidir; karar size aittir.';
const EMPTY_MESSAGE = 'Bu hafta özetlenecek kayıt bulunmuyor.';
const PROVIDER_ERROR_MESSAGE = 'Yapay zekâ özeti şu anda oluşturulamadı. Lütfen daha sonra tekrar deneyin.';
const FEEDBACK_VALUES = ['helpful', 'incorrect'];

// '2026-12-09' as 09.12.2026, like the dates on the other pages.
function fullDate(isoDate) {
  return isoDate.split('-').reverse().join('.');
}

function formatSummary(row, feedback) {
  if (!row) return null;
  let sources = [];
  try {
    sources = JSON.parse(row.sourceRecordIds);
  } catch {
    sources = [];
  }
  return {
    id: row.id,
    childId: row.childId,
    weekStart: row.weekStart,
    readerRole: row.readerRole,
    summaryText: row.summaryText,
    label: AI_LABEL,
    disclaimer: AI_DISCLAIMER,
    sources,
    feedback: feedback ?? null,
    createdAt: row.createdAt,
  };
}

function summariesChildRoutes(db, requireAuth, requireChildAccess, summarizeFn = ai.summarize) {
  const router = express.Router({ mergeParams: true });

  const findLatestSummary = db.prepare(
    'SELECT id, child_id AS childId, week_start AS weekStart, reader_role AS readerRole, ' +
      'summary_text AS summaryText, source_record_ids AS sourceRecordIds, created_at AS createdAt ' +
      'FROM ai_summaries WHERE child_id = ? AND week_start = ? AND reader_role = ? ORDER BY id DESC LIMIT 1'
  );
  const findFeedback = db.prepare('SELECT value FROM summary_feedback WHERE summary_id = ? AND user_id = ?');
  const insertSummary = db.prepare(
    'INSERT INTO ai_summaries (child_id, week_start, reader_role, summary_text, source_record_ids) VALUES (?, ?, ?, ?, ?)'
  );
  const findSummaryById = db.prepare(
    'SELECT id, child_id AS childId, week_start AS weekStart, reader_role AS readerRole, ' +
      'summary_text AS summaryText, source_record_ids AS sourceRecordIds, created_at AS createdAt ' +
      'FROM ai_summaries WHERE id = ?'
  );

  const findWeekEvents = db.prepare(
    'SELECT id, title, event_date AS eventDate, start_time AS startTime, end_time AS endTime ' +
      'FROM events WHERE child_id = ? AND event_date BETWEEN ? AND ? ORDER BY event_date, start_time, id'
  );
  const findWeekTasks = db.prepare(
    'SELECT id, title, development_area AS developmentArea, due_date AS dueDate, status ' +
      'FROM tasks WHERE child_id = ? AND due_date BETWEEN ? AND ? ORDER BY due_date, id'
  );
  const findWeekEntries = db.prepare(
    'SELECT e.id, e.entry_date AS entryDate, e.content, u.name AS authorName ' +
      'FROM entries e JOIN users u ON u.id = e.author_id ' +
      'WHERE e.child_id = ? AND e.entry_date BETWEEN ? AND ? ORDER BY e.entry_date DESC, e.id DESC'
  );
  // uploaded_at is UTC, but a week runs in local time: in Turkey the first hours of a Monday are still Sunday in UTC.
  const findWeekDocuments = db.prepare(
    "SELECT id, original_name AS originalName, mime_type AS mimeType, date(uploaded_at, 'localtime') AS uploadDate " +
      "FROM documents WHERE child_id = ? AND date(uploaded_at, 'localtime') BETWEEN ? AND ? ORDER BY uploaded_at DESC, id DESC"
  );

  router.use(requireAuth, requireRole('parent', 'specialist'), requireChildAccess);

  // Returns the latest stored summary for the reader's role and week, plus the reader's own feedback.
  router.get('/', (req, res) => {
    const monday = req.query.week;
    if (parseDate(monday)?.getUTCDay() !== 1) {
      return res.status(400).json({ error: 'week must be a Monday as YYYY-MM-DD' });
    }
    const row = findLatestSummary.get(Number(req.params.childId), monday, req.user.role);
    if (!row) {
      return res.json({ summary: null });
    }
    const fb = findFeedback.get(row.id, req.user.id);
    res.json({ summary: formatSummary(row, fb?.value ?? null) });
  });

  // Creates a new summary for the reader's role from the week's records they may see (FR-M8-01…08).
  router.post('/', express.json(), async (req, res) => {
    const monday = req.body?.week;
    if (parseDate(monday)?.getUTCDay() !== 1) {
      return res.status(400).json({ error: 'week must be a Monday as YYYY-MM-DD' });
    }

    const childId = Number(req.params.childId);
    const sunday = addDays(monday, 6);
    const events = findWeekEvents.all(childId, monday, sunday);
    const tasks = findWeekTasks.all(childId, monday, sunday);
    const entries = findWeekEntries.all(childId, monday, sunday);
    const documents = findWeekDocuments.all(childId, monday, sunday);

    const sources = [
      ...events.map((e) => ({
        type: 'event',
        id: e.id,
        label: `Etkinlik: ${e.title} (${fullDate(e.eventDate)})`,
        // The schedule opens on the current week unless the link names the week of the event.
        path: `/children/${childId}/schedule?week=${monday}`,
      })),
      ...tasks.map((t) => ({
        type: 'task',
        id: t.id,
        label: `Görev: ${t.title} (${fullDate(t.dueDate)})`,
        path: `/children/${childId}/tasks`,
      })),
      ...entries.map((en) => ({
        type: 'entry',
        id: en.id,
        label: `Uzman notu: ${en.authorName} (${fullDate(en.entryDate)})`,
        path: `/children/${childId}/entries`,
      })),
      ...documents.map((d) => ({
        type: 'document',
        id: d.id,
        label: `Belge: ${d.originalName} (${fullDate(d.uploadDate)})`,
        path: `/children/${childId}/documents`,
      })),
    ];

    // FR-M8-06: empty week must not call the AI provider.
    if (sources.length === 0) {
      return res.json({ empty: true, message: EMPTY_MESSAGE, summary: null });
    }

    try {
      const result = await summarizeFn({
        role: req.user.role,
        records: { week: monday, events, tasks, entries, documents },
      });
      const { lastInsertRowid } = insertSummary.run(
        childId,
        monday,
        req.user.role,
        result.text,
        JSON.stringify(sources)
      );
      const saved = findSummaryById.get(lastInsertRowid);
      res.status(201).json({ empty: false, summary: formatSummary(saved, null) });
    } catch (err) {
      // FR-M8-07: clear 502 error message when provider fails or times out.
      console.error(`AI summary failed: ${err.message}`);
      res.status(502).json({ error: PROVIDER_ERROR_MESSAGE });
    }
  });

  return router;
}

function summaryFeedbackRoutes(db, requireAuth, canAccessChild) {
  const router = express.Router();
  const findSummaryMeta = db.prepare('SELECT id, child_id AS childId, reader_role AS readerRole FROM ai_summaries WHERE id = ?');
  const upsertFeedback = db.prepare(
    'INSERT INTO summary_feedback (summary_id, user_id, value, updated_at) VALUES (?, ?, ?, datetime(\'now\')) ' +
      'ON CONFLICT(summary_id, user_id) DO UPDATE SET value = excluded.value, updated_at = datetime(\'now\')'
  );

  // FR-M8-09: reader marks a summary as helpful or incorrect.
  router.put('/:id/feedback', requireAuth, requireRole('parent', 'specialist'), (req, res, next) => {
    const summary = ID.test(req.params.id) ? findSummaryMeta.get(Number(req.params.id)) : undefined;
    if (!summary || !canAccessChild(req.user, String(summary.childId)) || summary.readerRole !== req.user.role) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  }, express.json(), (req, res) => {
    const { value } = req.body ?? {};
    if (!FEEDBACK_VALUES.includes(value)) {
      return res.status(400).json({ error: 'value must be helpful or incorrect' });
    }
    const summaryId = Number(req.params.id);
    upsertFeedback.run(summaryId, req.user.id, value);
    res.json({ summaryId, value });
  });

  return router;
}

module.exports = {
  summariesChildRoutes,
  summaryFeedbackRoutes,
  AI_LABEL,
  AI_DISCLAIMER,
  EMPTY_MESSAGE,
};
