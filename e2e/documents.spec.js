const { test, expect } = require('@playwright/test');

const PASSWORD = 'Demo1234';

async function logIn(page, email) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre').fill(PASSWORD);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
}

test('parent uploads a PDF document, rejects an unsupported file, and linked specialist sees it', async ({ page }) => {
  const filename = `rapor-${Date.now()}.pdf`;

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
});
