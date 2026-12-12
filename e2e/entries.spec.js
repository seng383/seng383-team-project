const { test, expect } = require('@playwright/test');

const PASSWORD = 'Demo1234';

async function logIn(page, email) {
  await page.goto('/login');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre').fill(PASSWORD);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
}

test('linked specialist adds and edits an observation entry, parent sees it marked edited', async ({ page, browser, baseURL }) => {
  const originalText = `Gözlem notu ${Date.now()}`;
  const editedText = `${originalText} (güncellendi)`;

  await logIn(page, 'teacher@demo.test');
  await page.getByRole('link', { name: 'Haftalık program' }).click();
  await page.getByRole('link', { name: 'Uzman notları' }).click();
  await expect(page).toHaveURL(/\/children\/\d+\/entries$/);

  // FR-M5-01: add entry.
  await page.getByLabel('Gözlem notu').fill(originalText);
  await page.getByRole('button', { name: 'Kaydet' }).click();
  const entryItem = page.getByTestId('entry').filter({ hasText: originalText });
  await expect(entryItem).toBeVisible();

  // FR-M5-03: edit own entry and see "düzenlendi".
  await entryItem.getByRole('button', { name: 'Düzenle' }).click();
  await page.getByLabel('Notu düzenle').fill(editedText);
  await page.getByRole('button', { name: 'Güncelle' }).click();
  const updatedItem = page.getByTestId('entry').filter({ hasText: editedText });
  await expect(updatedItem).toBeVisible();
  await expect(updatedItem.getByTestId('edited-badge')).toHaveText('düzenlendi');

  // FR-M5-05: parent sees the entry without add/edit controls.
  const parentContext = await browser.newContext({ baseURL });
  const parentPage = await parentContext.newPage();
  await logIn(parentPage, 'parent@demo.test');
  await parentPage.getByRole('link', { name: 'Haftalık program' }).click();
  await parentPage.getByRole('link', { name: 'Uzman notları' }).click();
  await expect(parentPage.getByTestId('entry').filter({ hasText: editedText })).toBeVisible();
  await expect(parentPage.getByText('Yeni gözlem notu')).toHaveCount(0);
  await parentContext.close();

  // FR-M5-04: another linked specialist reads the entry but cannot edit it.
  const otherContext = await browser.newContext({ baseURL });
  const otherPage = await otherContext.newPage();
  await logIn(otherPage, 'psychologist@demo.test');
  await otherPage.getByRole('link', { name: 'Haftalık program' }).click();
  await otherPage.getByRole('link', { name: 'Uzman notları' }).click();
  const readOnly = otherPage.getByTestId('entry').filter({ hasText: editedText });
  await expect(readOnly).toBeVisible();
  await expect(readOnly.getByRole('button', { name: 'Düzenle' })).toHaveCount(0);
  await otherContext.close();
});
