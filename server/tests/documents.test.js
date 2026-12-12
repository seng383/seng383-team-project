const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createApp } = require('../src/app');
const { openDatabase } = require('../src/db');
const { DEMO_PASSWORD, seed } = require('../src/db/seed');

let db;
let app;
let uploadsDir;
let childId;

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  return res.body.token;
}

beforeEach(() => {
  uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seng383-docs-'));
  db = openDatabase(':memory:');
  seed(db);
  app = createApp(db, { uploadsDir });
  childId = db.prepare("SELECT id FROM users WHERE email = 'child@demo.test'").get().id;
});

afterEach(() => {
  db.close();
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

describe('M6 Documents API', () => {
  test('parent and linked specialist can upload PDF, JPEG, PNG and list them', async () => {
    const parentToken = await login('parent@demo.test');
    const teacherToken = await login('teacher@demo.test');

    const pdfRes = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .attach('file', Buffer.from('%PDF-1.4 test'), { filename: 'rapor.pdf', contentType: 'application/pdf' });
    expect(pdfRes.status).toBe(201);
    expect(pdfRes.body).toMatchObject({
      childId,
      originalName: 'rapor.pdf',
      mimeType: 'application/pdf',
      uploadedByName: 'Ayşe Demir',
    });

    const pngRes = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${teacherToken}`)
      .attach('file', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), { filename: 'etkinlik.png', contentType: 'image/png' });
    expect(pngRes.status).toBe(201);
    expect(pngRes.body.mimeType).toBe('image/png');

    const listRes = await request(app)
      .get(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);
    expect(listRes.body[0].originalName).toBe('etkinlik.png');
    expect(listRes.body[1].originalName).toBe('rapor.pdf');
  });

  test('rejects unsupported file type, missing file, and > 10 MB file without storing', async () => {
    const parentToken = await login('parent@demo.test');

    const badType = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .attach('file', Buffer.from('hello'), { filename: 'note.txt', contentType: 'text/plain' });
    expect(badType.status).toBe(400);

    // The name and the declared type say PDF, but the first bytes do not.
    const fakePdf = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .attach('file', Buffer.from('MZ program'), { filename: 'rapor.pdf', contentType: 'application/pdf' });
    expect(fakePdf.status).toBe(400);

    const noFile = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(noFile.status).toBe(400);

    const tooLarge = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), { filename: 'big.pdf', contentType: 'application/pdf' });
    expect(tooLarge.status).toBe(400);

    expect(fs.readdirSync(uploadsDir)).toHaveLength(0);
    const listRes = await request(app)
      .get(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(listRes.body).toHaveLength(0);
  });

  test('allows viewing inline and downloading with original filename', async () => {
    const parentToken = await login('parent@demo.test');
    const teacherToken = await login('teacher@demo.test');

    const uploadRes = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .attach('file', Buffer.from('%PDF-1.4 content'), { filename: 'gelisim-raporu.pdf', contentType: 'application/pdf' });
    const docId = uploadRes.body.id;

    const viewRes = await request(app)
      .get(`/api/documents/${docId}/file`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(viewRes.status).toBe(200);
    expect(viewRes.headers['content-type']).toMatch(/application\/pdf/);
    expect(viewRes.headers['content-disposition']).toMatch(/^inline;/);

    const dlRes = await request(app)
      .get(`/api/documents/${docId}/file?download=1`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-disposition']).toMatch(/^attachment;/);
    expect(dlRes.headers['content-disposition']).toContain('gelisim-raporu.pdf');
  });

  // supertest would escape the name, so the body is written here as a browser sends it: with the name in UTF-8.
  test('keeps a Turkish file name as it was uploaded', async () => {
    const parentToken = await login('parent@demo.test');
    const name = 'Gelişim çizelgesi ığüşöç.pdf';
    const body =
      `--b\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\n` +
      'Content-Type: application/pdf\r\n\r\n%PDF-1.4 test\r\n--b--\r\n';

    const uploadRes = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .set('Content-Type', 'multipart/form-data; boundary=b')
      .send(Buffer.from(body));
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.originalName).toBe(name);

    const dlRes = await request(app)
      .get(`/api/documents/${uploadRes.body.id}/file?download=1`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(dlRes.headers['content-disposition']).toContain(`filename*=UTF-8''${encodeURIComponent(name)}`);
  });

  test('denies child, unlinked specialist, and unauthenticated requests', async () => {
    const parentToken = await login('parent@demo.test');
    const childToken = await login('child@demo.test');
    const coachToken = await login('coach@demo.test');

    const uploadRes = await request(app)
      .post(`/api/children/${childId}/documents`)
      .set('Authorization', `Bearer ${parentToken}`)
      .attach('file', Buffer.from('%PDF-1.4 secret'), { filename: 'secret.pdf', contentType: 'application/pdf' });
    const docId = uploadRes.body.id;

    expect((await request(app).get(`/api/children/${childId}/documents`)).status).toBe(401);
    expect((await request(app).get(`/api/documents/${docId}/file`)).status).toBe(401);

    for (const token of [childToken, coachToken]) {
      expect(
        (await request(app).get(`/api/children/${childId}/documents`).set('Authorization', `Bearer ${token}`)).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .post(`/api/children/${childId}/documents`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', Buffer.from('%PDF-1.4 x'), { filename: 'x.pdf', contentType: 'application/pdf' })
        ).status
      ).toBe(403);
      expect(
        (await request(app).get(`/api/documents/${docId}/file`).set('Authorization', `Bearer ${token}`)).status
      ).toBe(403);
    }

    // Non-existent id also returns 403 so nothing leaks.
    expect(
      (await request(app).get('/api/documents/99999/file').set('Authorization', `Bearer ${parentToken}`)).status
    ).toBe(403);
  });
});
