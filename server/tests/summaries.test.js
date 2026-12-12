const request = require('supertest');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db');
const { DEMO_PASSWORD, seed } = require('../src/db/seed');
const { addDays, mondayOf } = require('../src/dates');
const { MOCK_SUMMARIES } = require('../src/ai');
const { AI_DISCLAIMER, AI_LABEL, EMPTY_MESSAGE } = require('../src/routes/summaries');

let db;
let app;
let childId;
const currentMonday = mondayOf(new Date());

async function login(email, targetApp = app) {
  const res = await request(targetApp).post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  return res.body.token;
}

beforeEach(() => {
  process.env.AI_MODE = 'mock';
  db = openDatabase(':memory:');
  seed(db);
  app = createApp(db);
  childId = db.prepare("SELECT id FROM users WHERE email = 'child@demo.test'").get().id;
});

afterEach(() => {
  db.close();
});

describe('M8 Role-based AI Summary API', () => {
  test('generates role-specific summaries in mock mode, stores them, and saves feedback', async () => {
    const parentToken = await login('parent@demo.test');
    const teacherToken = await login('teacher@demo.test');

    // Initially no stored summary.
    const initial = await request(app)
      .get(`/api/children/${childId}/summaries?week=${currentMonday}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(initial.status).toBe(200);
    expect(initial.body.summary).toBeNull();

    // Parent creates summary -> gets parent mock text, label, disclaimer, and source links.
    const parentPost = await request(app)
      .post(`/api/children/${childId}/summaries`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ week: currentMonday });
    expect(parentPost.status).toBe(201);
    expect(parentPost.body.empty).toBe(false);
    expect(parentPost.body.summary).toMatchObject({
      readerRole: 'parent',
      summaryText: MOCK_SUMMARIES.parent,
      label: AI_LABEL,
      disclaimer: AI_DISCLAIMER,
      feedback: null,
    });
    expect(parentPost.body.summary.sources.length).toBeGreaterThan(0);

    // Specialist creates summary -> gets specialist mock text.
    const specPost = await request(app)
      .post(`/api/children/${childId}/summaries`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ week: currentMonday });
    expect(specPost.status).toBe(201);
    expect(specPost.body.summary.readerRole).toBe('specialist');
    expect(specPost.body.summary.summaryText).toBe(MOCK_SUMMARIES.specialist);

    // Parent saves feedback and reads it back on GET.
    const summaryId = parentPost.body.summary.id;
    const fbRes = await request(app)
      .put(`/api/summaries/${summaryId}/feedback`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ value: 'helpful' });
    expect(fbRes.status).toBe(200);
    expect(fbRes.body).toEqual({ summaryId, value: 'helpful' });

    const fetched = await request(app)
      .get(`/api/children/${childId}/summaries?week=${currentMonday}`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(fetched.body.summary.feedback).toBe('helpful');

    // Can update feedback to incorrect.
    const fbRes2 = await request(app)
      .put(`/api/summaries/${summaryId}/feedback`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ value: 'incorrect' });
    expect(fbRes2.status).toBe(200);
    expect(fbRes2.body.value).toBe('incorrect');

    // Invalid feedback value gets 400.
    expect(
      (
        await request(app)
          .put(`/api/summaries/${summaryId}/feedback`)
          .set('Authorization', `Bearer ${parentToken}`)
          .send({ value: 'maybe' })
      ).status
    ).toBe(400);

    // Specialist cannot rate a parent summary (403).
    expect(
      (
        await request(app)
          .put(`/api/summaries/${summaryId}/feedback`)
          .set('Authorization', `Bearer ${teacherToken}`)
          .send({ value: 'helpful' })
      ).status
    ).toBe(403);
  });

  // FR-M8-03, FR-M8-04: only the week's records go to the AI module, and each one comes back as a source with a link.
  test('summarizes every kind of record of the week and no record of another week', async () => {
    const insertDocument = db.prepare(
      "INSERT INTO documents (child_id, original_name, mime_type, size_bytes, stored_path, uploaded_by, uploaded_at) " +
        "SELECT ?, ?, 'application/pdf', 1, 'x', id, datetime(?, 'utc') FROM users WHERE role = 'parent'"
    );
    // Stored in UTC, as the app does, but given here in local time: the first and the last minutes around the week's start.
    insertDocument.run(childId, 'bu-hafta.pdf', `${currentMonday} 00:30:00`);
    insertDocument.run(childId, 'gecen-hafta.pdf', `${addDays(currentMonday, -1)} 23:30:00`);
    const spySummarize = jest.fn(async () => ({ text: 'Özet' }));
    const customApp = createApp(db, { summarize: spySummarize });
    const parentToken = await login('parent@demo.test', customApp);

    const res = await request(customApp)
      .post(`/api/children/${childId}/summaries`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ week: currentMonday });

    const { role, records } = spySummarize.mock.calls[0][0];
    expect(role).toBe('parent');
    expect(records.events).toHaveLength(6);
    expect(records.tasks).toHaveLength(3);
    expect(records.entries).toHaveLength(2);
    expect(records.documents.map((d) => d.originalName)).toEqual(['bu-hafta.pdf']);
    const paths = new Set(res.body.summary.sources.map((s) => s.path));
    expect(res.body.summary.sources).toHaveLength(12);
    expect(paths).toEqual(
      new Set([`schedule?week=${currentMonday}`, 'tasks', 'entries', 'documents'].map((page) => `/children/${childId}/${page}`))
    );
  });

  test('returns empty message without calling AI provider for a week with no records (FR-M8-06)', async () => {
    const spySummarize = jest.fn();
    const customApp = createApp(db, { summarize: spySummarize });
    const parentToken = await login('parent@demo.test', customApp);

    const res = await request(customApp)
      .post(`/api/children/${childId}/summaries`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ week: '2025-01-06' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ empty: true, message: EMPTY_MESSAGE, summary: null });
    expect(spySummarize).not.toHaveBeenCalled();
  });

  test('returns 502 with clear error message when AI provider fails (FR-M8-07)', async () => {
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});
    const failingApp = createApp(db, {
      summarize: async () => {
        throw new Error('Provider timeout');
      },
    });
    const parentToken = await login('parent@demo.test', failingApp);

    const res = await request(failingApp)
      .post(`/api/children/${childId}/summaries`)
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ week: currentMonday });
    expect(res.status).toBe(502);
    expect(res.body.error).toBeTruthy();
    expect(logged).toHaveBeenCalledWith('AI summary failed: Provider timeout');
    logged.mockRestore();
  });

  test('enforces access control for child, unlinked specialist, invalid week, and unauthenticated', async () => {
    const parentToken = await login('parent@demo.test');
    const childToken = await login('child@demo.test');
    const coachToken = await login('coach@demo.test');

    expect((await request(app).get(`/api/children/${childId}/summaries?week=${currentMonday}`)).status).toBe(401);
    expect(
      (await request(app).get(`/api/children/${childId}/summaries?week=2026-12-08`).set('Authorization', `Bearer ${parentToken}`))
        .status
    ).toBe(400);
    expect(
      (
        await request(app)
          .post(`/api/children/${childId}/summaries`)
          .set('Authorization', `Bearer ${parentToken}`)
          .send({ week: '2026-12-08' })
      ).status
    ).toBe(400);

    for (const token of [childToken, coachToken]) {
      expect(
        (await request(app).get(`/api/children/${childId}/summaries?week=${currentMonday}`).set('Authorization', `Bearer ${token}`))
          .status
      ).toBe(403);
      expect(
        (
          await request(app)
            .post(`/api/children/${childId}/summaries`)
            .set('Authorization', `Bearer ${token}`)
            .send({ week: currentMonday })
        ).status
      ).toBe(403);
    }
  });
});
