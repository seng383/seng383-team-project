const { test, expect } = require('@playwright/test');

const PASSWORD = 'Demo1234';

async function logIn(page, email) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre').fill(PASSWORD);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
}

test('parent uploads a PDF document, an unsupported file is rejected, and a linked specialist downloads it', async ({ page, browser, baseURL, request }) => {
  const filename = `gelişim-çizelgesi-${Date.now()}.pdf`;

  await logIn(page, 'parent@demo.test');
  await page.getByRole('link', { name: 'Haftalık program' }).click();
  await page.getByRole('link', { name: 'Belgeler' }).click();
  await expect(page).toHaveURL(/\/children\/\d+\/documents$/);

  // FR-M6-02: reject unsupported file type.
  await page.getByLabel(/Dosya/i).setInputFiles({
    name: 'gecersiz.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('plain text'),
  });
  await page.getByRole('button', { name: 'Yükle' }).click();
  await expect(page.getByRole('alert')).toContainText('Yalnızca PDF, JPEG veya PNG');

  // FR-M6-01: upload valid PDF.
  await page.getByLabel(/Dosya/i).setInputFiles({
    name: filename,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 e2e test'),
  });
  await page.getByRole('button', { name: 'Yükle' }).click();
  await expect(page.getByRole('status')).toContainText(`Belge yüklendi: ${filename}`);
  await expect(page.getByTestId('document').filter({ hasText: filename })).toBeVisible();

  // FR-M6-03: the linked teacher downloads it with its original name.
  const teacherContext = await browser.newContext({ baseURL });
  const teacherPage = await teacherContext.newPage();
  await logIn(teacherPage, 'teacher@demo.test');
  await teacherPage.getByRole('link', { name: 'Haftalık program' }).click();
  await teacherPage.getByRole('link', { name: 'Belgeler' }).click();
  const row = teacherPage.getByTestId('document').filter({ hasText: filename });
  const downloading = teacherPage.waitForEvent('download');
  await row.getByRole('button', { name: 'İndir' }).click();
  expect((await downloading).suggestedFilename()).toBe(filename);

  // "Görüntüle" opens the file in a new tab.
  const opening = teacherContext.waitForEvent('page');
  await row.getByRole('button', { name: 'Görüntüle' }).click();
  await opening;
  await teacherContext.close();

  // FR-M6-04: the child and the unlinked coach get no list.
  const childId = new URL(page.url()).pathname.split('/')[2];
  for (const email of ['child@demo.test', 'coach@demo.test']) {
    const { token } = await (await request.post('/api/auth/login', { data: { email, password: PASSWORD } })).json();
    const res = await request.get(`/api/children/${childId}/documents`, { headers: { Authorization: `Bearer ${token}` } });
    expect(res.status()).toBe(403);
  }
});
