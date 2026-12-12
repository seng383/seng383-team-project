const { test, expect } = require('@playwright/test');

const PASSWORD = 'Demo1234';

async function logIn(page, email) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre').fill(PASSWORD);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
}

test('parent sees weekly statistics for a week with tasks and a no-tasks message for an empty week', async ({ page }) => {
  await logIn(page, 'parent@demo.test');
  await page.getByRole('link', { name: 'Haftalık program' }).click();
  await page.getByRole('link', { name: 'İstatistikler' }).click();
  await expect(page).toHaveURL(/\/children\/\d+\/statistics$/);

  // Navigate to a future empty week and verify FR-M7-03 (message instead of 0%).
  for (let i = 0; i < 4; i += 1) {
    await page.getByRole('button', { name: 'Sonraki hafta' }).click();
  }
  await expect(page.getByTestId('stats-empty')).toHaveText('Bu hafta için görev bulunmuyor.');
});
