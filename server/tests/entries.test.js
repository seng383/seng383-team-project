const request = require('supertest');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db');
const { DEMO_PASSWORD, seed } = require('../src/db/seed');
const { addDays, mondayOf } = require('../src/dates');

let db;
let app;
let childId;

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  return res.body.token;
}

beforeEach(() => {
  db = openDatabase(':memory:');
  seed(db);
  app = createApp(db);
  childId = db.prepare("SELECT id FROM users WHERE email = 'child@demo.test'").get().id;
});

afterEach(() => {
  db.close();
});

describe('M5 Specialist Entries API', () => {
  test('linked specialist adds dated entry; parent and linked specialists see all entries newest first', async () => {
    const teacherToken = await login('teacher@demo.test');
    const parentToken = await login('parent@demo.test');
    const psychToken = await login('psychologist@demo.test');
    const entryDate = addDays(mondayOf(new Date()), 7);

    const createRes = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ entryDate, content: 'Yeni gözlem notu' });
    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      childId,
      authorName: 'Elif Kaya',
      entryDate,
      content: 'Yeni gözlem notu',
      edited: false,
    });

    const parentList = await request(app)
      .get(`/api/children/${childId}/entries`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(parentList.status).toBe(200);
    expect(parentList.body[0].content).toBe('Yeni gözlem notu');

    const psychList = await request(app)
      .get(`/api/children/${childId}/entries`)
      .set('Authorization', `Bearer ${psychToken}`);
    expect(psychList.status).toBe(200);
    expect(psychList.body.length).toBeGreaterThanOrEqual(3);
  });

  test('rejects empty text or invalid date with 400', async () => {
    const teacherToken = await login('teacher@demo.test');

    expect(
      (
        await request(app)
          .post(`/api/children/${childId}/entries`)
          .set('Authorization', `Bearer ${teacherToken}`)
          .send({ entryDate: '2026-12-12', content: '   ' })
      ).status
    ).toBe(400);

    expect(
      (
        await request(app)
          .post(`/api/children/${childId}/entries`)
          .set('Authorization', `Bearer ${teacherToken}`)
          .send({ entryDate: 'bad-date', content: 'Not' })
      ).status
    ).toBe(400);
  });

  test('author can edit own entry (marked edited); another specialist or parent cannot edit', async () => {
    const teacherToken = await login('teacher@demo.test');
    const psychToken = await login('psychologist@demo.test');
    const parentToken = await login('parent@demo.test');

    const created = await request(app)
      .post(`/api/children/${childId}/entries`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ entryDate: '2026-12-12', content: 'İlk metin' });
    const entryId = created.body.id;

    // Another specialist gets 403 (FR-M5-04).
    expect(
      (
        await request(app)
          .patch(`/api/entries/${entryId}`)
          .set('Authorization', `Bearer ${psychToken}`)
          .send({ content: 'Başkasının düzenlemesi' })
      ).status
    ).toBe(403);

    // Parent cannot add or edit entries.
    expect(
      (
        await request(app)
          .post(`/api/children/${childId}/entries`)
          .set('Authorization', `Bearer ${parentToken}`)
          .send({ entryDate: '2026-12-12', content: 'Veli notu' })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/entries/${entryId}`)
          .set('Authorization', `Bearer ${parentToken}`)
          .send({ content: 'Veli düzenlemesi' })
      ).status
    ).toBe(403);

    // Empty edit is 400.
    expect(
      (
        await request(app)
          .patch(`/api/entries/${entryId}`)
          .set('Authorization', `Bearer ${teacherToken}`)
          .send({ content: '' })
      ).status
    ).toBe(400);

    // Author edit succeeds and marks edited = true.
    const edited = await request(app)
      .patch(`/api/entries/${entryId}`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ content: 'Güncellenmiş metin' });
    expect(edited.status).toBe(200);
    expect(edited.body.content).toBe('Güncellenmiş metin');
    expect(edited.body.edited).toBe(true);
    expect(edited.body.editedAt).toBeTruthy();
  });

  test('denies child, unlinked specialist, and unauthenticated requests', async () => {
    const childToken = await login('child@demo.test');
    const coachToken = await login('coach@demo.test');

    expect((await request(app).get(`/api/children/${childId}/entries`)).status).toBe(401);

    for (const token of [childToken, coachToken]) {
      expect(
        (await request(app).get(`/api/children/${childId}/entries`).set('Authorization', `Bearer ${token}`)).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .post(`/api/children/${childId}/entries`)
            .set('Authorization', `Bearer ${token}`)
            .send({ entryDate: '2026-12-12', content: 'Yasak' })
        ).status
      ).toBe(403);
    }
  });
});
