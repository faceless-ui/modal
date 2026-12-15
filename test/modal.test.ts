import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

async function openModal({ page }: { page: Page }) {
  await page.goto('/');

  const initialDialog = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  await expect(initialDialog).toBeVisible();
  await initialDialog.getByRole('button', { name: 'closeAll()' }).click();
  await expect(initialDialog).toBeHidden();

  const opener = page.getByRole('button', {
    name: /^(Open|Close) modal Modal$/,
    exact: true,
  }).first();

  const historyLengthBeforeOpen = await page.evaluate(() => window.history.length);

  await opener.click();

  const dialog = page.getByRole('dialog', {
    name: 'Modal',
    exact: true,
  });

  await expect(dialog).toBeVisible();

  return {
    dialog,
    historyLengthBeforeOpen,
    opener,
  };
}

test('opens the asModal demo on initialization', async ({ page }) => {
  await page.goto('/');

  const dialog = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button').first()).toBeFocused();
});

test('opens and closes with ModalToggler and restores focus to the opener', async ({ page }) => {
  const { dialog, opener } = await openModal({ page });

  await expect(dialog.getByRole('button').first()).toBeFocused();
  await dialog.getByRole('button', { name: 'Close modal Modal' }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('wraps keyboard focus in both directions', async ({ page }) => {
  const { dialog } = await openModal({ page });
  const first = dialog.getByRole('button').first();
  const last = dialog.getByRole('button', { name: 'Open modal asModal' });

  await expect(first).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
});

test('closes on Escape and allows reopening', async ({ page }) => {
  const { dialog, opener } = await openModal({ page });

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button').first()).toBeFocused();
});

test('should disable and re-enable Escape dismissal while open', async ({ page }) => {
  const { dialog } = await openModal({ page });
  const control = dialog.getByRole('checkbox', { name: 'closeOnEsc:' });
  const first = dialog.getByRole('button').first();
  const last = dialog.getByRole('button', { name: 'Open modal asModal' });

  await expect(control).toBeChecked();
  await control.uncheck();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('checkbox', { name: 'closeOnBlur:' })).toBeFocused();
  await expect(dialog).toBeVisible();

  await first.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  await control.check();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('should leave the stack open when the latest modal disables Escape dismissal', async ({ page }) => {
  const { dialog } = await openModal({ page });

  await dialog.getByRole('button', { name: 'Open modal asModal' }).click();

  const latest = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  const control = latest.getByRole('checkbox', { name: 'closeOnEsc:' });

  await expect(latest).toBeVisible();
  await control.press('Space');
  await expect(control).not.toBeChecked();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  await expect(latest.getByRole('checkbox', { name: 'closeOnBlur:' })).toBeFocused();
  await expect(latest).toBeVisible();
  await expect(dialog).toBeVisible();

  await latest.getByRole('button', { name: 'Close modal asModal' }).press('Enter');
  await expect(latest).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('should dismiss a newer modal when an earlier modal disables Escape dismissal', async ({ page }) => {
  const { dialog } = await openModal({ page });

  await dialog.getByRole('checkbox', { name: 'closeOnEsc:' }).uncheck();
  await dialog.getByRole('button', { name: 'Open modal asModal' }).click();

  const latest = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  await expect(latest).toBeVisible();
  await expect(latest.getByRole('checkbox', { name: 'closeOnEsc:' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(latest).toBeHidden();
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button').first()).toBeFocused();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'closeAll()' }).press('Enter');
  await expect(dialog).toBeHidden();
});

test('toggles the modal through useModal', async ({ page }) => {
  const { dialog } = await openModal({ page });

  await dialog.getByRole('button', { name: 'toggle("Modal")' }).click();
  await expect(dialog).toBeHidden();
});

test('closes the latest modal with Escape while keeping the earlier modal open', async ({ page }) => {
  const { dialog } = await openModal({ page });

  await dialog.getByRole('button', { name: 'Open modal asModal' }).click();

  const latest = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  await expect(latest).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(latest).toBeHidden();
  await expect(dialog).toBeVisible();
});

test('closes all open modals through the keyboard controls', async ({ page }) => {
  const { dialog } = await openModal({ page });

  await dialog.getByRole('button', { name: 'Open modal asModal' }).click();

  const latest = page.getByRole('dialog', {
    name: 'asModal',
    exact: true,
  });

  await expect(latest).toBeVisible();
  await latest.getByRole('button', { name: 'closeAll()' }).press('Enter');
  await expect(latest).toBeHidden();
  await expect(dialog).toBeHidden();
});

test('updates the URL only when open modals change', async ({ page }) => {
  const { dialog, historyLengthBeforeOpen } = await openModal({ page });
  const control = dialog.getByRole('checkbox', { name: 'closeOnEsc:' });

  await expect(dialog.getByRole('button').first()).toBeFocused();
  await expect.poll(() => new URL(page.url()).searchParams.getAll('modal')).toEqual(['Modal']);
  await expect.poll(() => page.evaluate(() => window.history.length)).toBe(historyLengthBeforeOpen + 1);

  await control.uncheck();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('checkbox', { name: 'closeOnBlur:' })).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.history.length)).toBe(historyLengthBeforeOpen + 1);

  await dialog.getByRole('button', { name: 'closeAll()' }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => new URL(page.url()).searchParams.has('modal')).toBe(false);
  await expect.poll(() => page.evaluate(() => window.history.length)).toBe(historyLengthBeforeOpen + 2);
});

test('opens a modal requested in the URL', async ({ page }) => {
  await page.goto('/?modal=Modal');

  await expect(page.getByRole('dialog', {
    name: 'Modal',
    exact: true,
  })).toBeVisible();
});

test('locks body scrolling while open and restores it on closing', async ({ page }) => {
  const { dialog } = await openModal({ page });

  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await dialog.getByRole('button', { name: 'closeAll()' }).click();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});

test('can disable and re-enable scroll locking while open', async ({ page }) => {
  const { dialog } = await openModal({ page });
  const control = dialog.getByRole('checkbox', { name: 'lockBodyScroll:' });

  await expect(control).toHaveAccessibleName('lockBodyScroll:');
  await expect(control).toBeChecked();
  await control.uncheck();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await control.check();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
});

test('keeps scrolling unlocked when reopening with lockBodyScroll disabled', async ({ page }) => {
  const { dialog, opener } = await openModal({ page });
  const control = dialog.getByRole('checkbox', { name: 'lockBodyScroll:' });

  await expect(control).toBeChecked();
  await control.uncheck();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await dialog.getByRole('button', { name: 'closeAll()' }).click();
  await expect(dialog).toBeHidden();
  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(control).not.toBeChecked();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});
