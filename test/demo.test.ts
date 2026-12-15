import { expect, test } from '@playwright/test';

test('opens and closes the asModal demo', async ({ page }) => {
  await page.goto('/');

  const dialog = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'closeAll()' }).click();
  await expect(dialog).toBeHidden();
});
