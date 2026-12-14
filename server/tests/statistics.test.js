const request = require('supertest');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db');
const { DEMO_PASSWORD, seed } = require('../src/db/seed');
const { completionStats } = require('../src/routes/statistics');

describe('completionStats pure function', () => {
  test('returns empty result when no tasks are due', () => {
    expect(completionStats([])).toEqual({
      total: 0,
      completed: 0,
      rate: null,
      empty: true,
      byArea: [],
    });
  });

  test('computes overall and per-area completion rates', () => {
    const result = completionStats([
      { developmentArea: 'language', status: 'done' },
      { developmentArea: 'language', status: 'not_done' },
      { developmentArea: 'motor_skills', status: 'done' },
    ]);
    expect(result).toEqual({
      total: 3,
      completed: 2,
      rate: 67,
      empty: false,
      byArea: [
        { area: 'language', total: 2, completed: 1, rate: 50 },
        { area: 'motor_skills', total: 1, completed: 1, rate: 100 },
      ],
    });
  });
});

describe('M7 Weekly Statistics API', () => {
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
    // The seed fills the week it runs in; these tests place their own tasks in a fixed week.
    db.exec('DELETE FROM tasks');
    app = createApp(db);
    childId = db.prepare("SELECT id FROM users WHERE email = 'child@demo.test'").get().id;
  });

  afterEach(() => {
    db.close();
  });

  test('returns empty for a week with no tasks, and calculates rates when tasks exist', async () => {
    const parentToken = await login('parent@demo.test');
    const teacherToken = await login('teacher@demo.test');
    const childToken = await login('child@demo.test');

    const emptyRes = await request(app)
      .get(`/api/children/${childId}/statistics?week=2026-12-07`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body).toEqual({
      week: '2026-12-07',
      total: 0,
      completed: 0,
      rate: null,
      empty: true,
      byArea: [],
    });

    // Assign two tasks in week 2026-12-07 and complete one.
    const t1 = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ childId, title: 'Görev 1', developmentArea: 'language', dueDate: '2026-12-08' });
    await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${parentToken}`)
      .send({ childId, title: 'Görev 2', developmentArea: 'cognitive', dueDate: '2026-12-10' });
    await request(app)
      .patch(`/api/tasks/${t1.body.id}`)
      .set('Authorization', `Bearer ${childToken}`)
      .send({ status: 'done' });

    const statsRes = await request(app)
      .get(`/api/children/${childId}/statistics?week=2026-12-07`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toEqual({
      week: '2026-12-07',
      total: 2,
      completed: 1,
      rate: 50,
      empty: false,
      byArea: [
        { area: 'language', total: 1, completed: 1, rate: 100 },
        { area: 'cognitive', total: 1, completed: 0, rate: 0 },
      ],
    });
  });

  test('rejects invalid week, child, unlinked specialist, and unauthenticated requests', async () => {
    const parentToken = await login('parent@demo.test');
    const childToken = await login('child@demo.test');
    const coachToken = await login('coach@demo.test');

    expect((await request(app).get(`/api/children/${childId}/statistics?week=2026-12-07`)).status).toBe(401);
    expect(
      (await request(app).get(`/api/children/${childId}/statistics?week=2026-12-08`).set('Authorization', `Bearer ${parentToken}`))
        .status
    ).toBe(400);
    expect(
      (await request(app).get(`/api/children/${childId}/statistics?week=2026-12-07`).set('Authorization', `Bearer ${childToken}`))
        .status
    ).toBe(403);
    expect(
      (await request(app).get(`/api/children/${childId}/statistics?week=2026-12-07`).set('Authorization', `Bearer ${coachToken}`))
        .status
    ).toBe(403);
  });
});
