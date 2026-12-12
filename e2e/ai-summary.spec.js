const { test, expect } = require('@playwright/test');

const PASSWORD = 'Demo1234';

async function logIn(page, email) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre').fill(PASSWORD);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
}

test('parent generates an AI weekly summary, sees label, disclaimer, sources, and saves feedback', async ({ page }) => {
  await logIn(page, 'parent@demo.test');
  await page.getByRole('link', { name: 'Haftalık program' }).click();
  await page.getByRole('link', { name: 'YZ Özeti' }).click();
  await expect(page).toHaveURL(/\/children\/\d+\/summary$/);

  const generateBtn = page.getByRole('button', { name: /Haftalık özet oluştur|Özeti yenile/ });
  await generateBtn.click();

  await expect(page.getByTestId('ai-label')).toHaveText('Yapay zekâ tarafından oluşturuldu');
  await expect(page.getByTestId('ai-disclaimer')).toHaveText('Bu bir yapay zekâ önerisidir; karar size aittir.');
  await expect(page.getByTestId('ai-sources').locator('a').first()).toBeVisible();

  await page.getByRole('button', { name: 'Faydalı' }).click();
  await expect(page.getByRole('button', { name: 'Faydalı', pressed: true })).toBeVisible();

  // Reload and verify feedback persisted (FR-M8-09).
  await page.reload();
  await expect(page.getByRole('button', { name: 'Faydalı', pressed: true })).toBeVisible();

  // FR-M8-04: a source link opens the record, also a task that someone else assigned.
  await page.getByTestId('ai-sources').getByRole('link', { name: /20 dakika kitap oku/ }).click();
  await expect(page.getByTestId('other-task').filter({ hasText: '20 dakika kitap oku' })).toBeVisible();
});

// FR-M8-02: the specialist gets a text of their own.
test('a linked specialist gets a different summary than the parent', async ({ page }) => {
  await logIn(page, 'teacher@demo.test');
  await page.getByRole('link', { name: 'Haftalık program' }).click();
  await page.getByRole('link', { name: 'YZ Özeti' }).click();
  await page.getByRole('button', { name: /Haftalık özet oluştur|Özeti yenile/ }).click();

  await expect(page.getByTestId('ai-text')).toContainText('dil alanında');
});
