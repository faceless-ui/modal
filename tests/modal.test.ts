import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

async function openDialog({ page, options = {} }: {
  page: Page
  options?: Record<string, string>
}) {
  await page.goto(`/?${new URLSearchParams(options)}`);

  const opener = page.getByRole('button', {
    name: 'Open dialog',
    exact: true,
  });

  await opener.focus();
  await opener.press('Enter');

  const dialog = page.getByRole('dialog', {
    name: 'Example dialog',
    exact: true,
  });

  await expect(dialog).toBeVisible();

  return {
    dialog,
    opener,
  };
}

for (const shadow of [false, true]) {
  test.describe(shadow ? 'shadow root' : 'document', () => {
    const options: Record<string, string> = shadow ? { shadow: 'true' } : {};

    test('opens and closes through the public modal controls', async ({ page }) => {
      const { dialog } = await openDialog({
        page,
        options,
      });

      await expect(dialog.getByRole('textbox', { name: 'First field' })).toBeFocused();
      await expect(page.getByTestId('entered-count')).toHaveText('1');
      await dialog.getByRole('button', { name: 'Close dialog' }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByTestId('exited-count')).toHaveText('1');
    });

    test('wraps keyboard focus within a trapped dialog', async ({ page }) => {
      const { dialog } = await openDialog({
        page,
        options,
      });
      const first = dialog.getByRole('textbox', { name: 'First field' });
      const last = dialog.getByRole('button', { name: 'Close dialog' });

      await expect(first).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(last).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(first).toBeFocused();
    });

    test('closes the latest dialog on Escape', async ({ page }) => {
      const { dialog } = await openDialog({
        page,
        options,
      });

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    });

    test('leaves focus on the page and allows focus to leave when trapping is disabled', async ({ page }) => {
      const { dialog, opener } = await openDialog({
        page,
        options: {
          ...options,
          trapFocus: 'false',
        },
      });

      await expect(opener).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('textbox', { name: 'Page value' })).toBeFocused();
      await page.getByRole('textbox', { name: 'Page value' }).fill('Edited while open');
      await dialog.getByRole('textbox', { name: 'First field' }).focus();
      await page.keyboard.press('Shift+Tab');
      await expect(page.getByRole('button', { name: 'Return target' })).toBeFocused();
      await expect(dialog).toBeVisible();
    });

    test('honors initial and return targets from focusTrapOptions', async ({ page }) => {
      const { dialog } = await openDialog({
        page,
        options: {
          ...options,
          customFocus: 'true',
          customReturn: 'true',
        },
      });

      await expect(dialog.getByRole('textbox', { name: 'Second field' })).toBeFocused();
      await dialog.getByRole('button', { name: 'Close dialog' }).click();
      await expect(page.getByRole('button', { name: 'Return target' })).toBeFocused();
    });

    test('releases the trap when an open dialog unmounts', async ({ page }) => {
      const { dialog, opener } = await openDialog({
        page,
        options,
      });

      await dialog.getByRole('button', { name: 'Unmount dialog' }).click();
      await expect(dialog).toHaveCount(0);
      await opener.focus();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('textbox', { name: 'Page value' })).toBeFocused();
    });
  });
}

test('returns focus to the opener by default', async ({ page }) => {
  const { dialog, opener } = await openDialog({ page });

  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(opener).toBeFocused();
});

test('supports custom IDs and a custom dialog element', async ({ page }) => {
  const { dialog } = await openDialog({
    page,
    options: {
      customID: 'true',
      div: 'true',
    },
  });

  await expect(dialog).toHaveAttribute('id', 'custom-example');
  await expect(dialog).toHaveJSProperty('tagName', 'DIV');
  await dialog.getByRole('textbox', { name: 'First field' }).fill('Custom dialog');
});

test('opens an initially absent modal', async ({ page }) => {
  const { dialog } = await openDialog({
    page,
    options: { lazy: 'true' },
  });

  await expect(dialog.getByRole('textbox', { name: 'First field' })).toBeFocused();
});

const initialOptions: Record<string, string>[] = [{ modal: 'example' }, { openOnInit: 'true' }];

for (const options of initialOptions) {
  test(`opens from ${'modal' in options ? 'the URL' : 'openOnInit'}`, async ({ page }) => {
    await page.goto(`/?${new URLSearchParams(options)}`);

    const dialog = page.getByRole('dialog', { name: 'Example dialog' });

    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'First field' })).toBeFocused();
  });
}

test('closes on backdrop clicks without closing on content clicks', async ({ page }) => {
  const { dialog } = await openDialog({
    page,
    options: { closeOnBlur: 'true' },
  });

  await dialog.getByRole('textbox', { name: 'First field' }).click();
  await expect(dialog).toBeVisible();
  await page.locator('.test__modal-container').click({
    position: {
      x: 20,
      y: 400,
    },
  });
  await expect(dialog).toBeHidden();
});

test('locks body scrolling only while requested', async ({ page }) => {
  const { dialog } = await openDialog({
    page,
    options: { lockBodyScroll: 'true' },
  });

  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await dialog.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
});
