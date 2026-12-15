import React, { useState } from 'react';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';

import { Modal, ModalToggler } from '../src/index.js';
import { ModalTestProvider } from './__helpers/ModalTestProvider.js';

test('isolates background interaction and preserves existing background attributes on close', async () => {
  let backgroundClicks = 0;

  await render(
    <>
      <main
        data-testid="background"
        aria-hidden="false"
      >
        <button
          type="button"
          onClick={() => {
            backgroundClicks += 1;
          }}
        >
          Background action
        </button>
      </main>
      <div
        data-testid="already-inert"
        ref={(element) => element?.setAttribute('inert', '')}
      />
      <Modal
        slug="example"
        openOnInit
        closeOnBlur={false}
        focusTrapOptions={{ isolateSubtrees: true }}
      >
        <ModalToggler slug="example">Close editor</ModalToggler>
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );
  const background = page.getByTestId('background');

  await expect.element(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
  await expect.element(background).toHaveAttribute('inert');
  await expect.element(background).toHaveAttribute('aria-hidden', 'false');
  await expect.element(page.getByTestId('already-inert')).toHaveAttribute('inert');
  await expect(background.getByRole('button').click({ timeout: 500 })).rejects.toThrow();
  expect(backgroundClicks).toBe(0);
  await page.getByRole('dialog').getByRole('button').click();
  await expect.element(document.getElementById('example')).not.toBeVisible();
  await expect.element(background).not.toHaveAttribute('inert');
  await expect.element(background).toHaveAttribute('aria-hidden', 'false');
  await expect.element(page.getByTestId('already-inert')).toHaveAttribute('inert');
  await background.getByRole('button').click();
  expect(backgroundClicks).toBe(1);
});

for (const isolateSubtrees of [undefined, false] as const) {
  test(`allows background clicks when isolation is ${isolateSubtrees}`, async () => {
    let backgroundClicks = 0;

    await render(
      <>
        <button
          type="button"
          data-testid="background"
          onClick={() => {
            backgroundClicks += 1;
          }}
        >
          Background action
        </button>
        <Modal
          slug="example"
          openOnInit
          closeOnBlur={false}
          focusTrapOptions={{ isolateSubtrees }}
        >
          <input aria-label="Title" />
        </Modal>
      </>,
      { wrapper: ModalTestProvider },
    );

    await expect.element(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'false');
    await expect.element(page.getByTestId('background')).not.toHaveAttribute('inert');
    await page.getByRole('button', { name: 'Background action' }).click();
    expect(backgroundClicks).toBe(1);
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });
}

test('does not isolate or trap focus when trapFocus is false', async () => {
  await render(
    <>
      <button
        type="button"
        data-testid="background"
      >
        Background action
      </button>
      <Modal
        slug="example"
        openOnInit
        closeOnBlur={false}
        trapFocus={false}
        focusTrapOptions={{ isolateSubtrees: true }}
      >
        <input aria-label="Title" />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'false');
  await expect.element(page.getByTestId('background')).not.toHaveAttribute('inert');
  page.getByRole('textbox').element().focus();
  await page.getByRole('button').click();
  await expect.element(page.getByRole('button')).toHaveFocus();
});

for (const ariaModal of [true, false, 'true', 'false'] as const) {
  test(`preserves explicit aria-modal=${JSON.stringify(ariaModal)}`, async () => {
    await render(
      <Modal
        slug="example"
        openOnInit
        aria-modal={ariaModal}
        focusTrapOptions={{ isolateSubtrees: ![true, 'true'].includes(ariaModal) }}
      >
        <input aria-label="Title" />
      </Modal>,
      { wrapper: ModalTestProvider },
    );

    await expect.element(page.getByRole('dialog')).toHaveAttribute('aria-modal', String(ariaModal));
  });
}

test('restores the parent isolation after a lazily mounted nested dialog closes', async () => {
  function Parent() {
    const [showChild, setShowChild] = useState(false);

    return (
      <>
        <Modal
          slug="parent"
          openOnInit
          closeOnBlur={false}
          focusTrapOptions={{ isolateSubtrees: true }}
        >
          <button
            type="button"
            onClick={() => setShowChild(true)}
          >
            Open child
          </button>
          <ModalToggler slug="parent">Close parent</ModalToggler>
        </Modal>
        {showChild && (
          <Modal
            slug="child"
            openOnInit
            closeOnBlur={false}
            focusTrapOptions={{ isolateSubtrees: true }}
          >
            <input aria-label="Child input" />
            <ModalToggler slug="child">Close child</ModalToggler>
          </Modal>
        )}
      </>
    );
  }

  await render(
    <>
      <button
        type="button"
        data-testid="background"
      >
        Background action
      </button>
      <Parent />
    </>,
    { wrapper: ModalTestProvider },
  );

  await page.getByRole('button', { name: 'Open child' }).click();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await expect.element(document.getElementById('parent')).toHaveAttribute('inert');
  await expect.element(page.getByTestId('background')).toHaveAttribute('inert');
  await page.getByRole('button', { name: 'Close modal child' }).click();
  await expect.element(document.getElementById('child')).not.toBeVisible();
  await expect.element(document.getElementById('parent')).not.toHaveAttribute('inert');
  await expect.element(page.getByRole('button', { name: 'Open child' })).toHaveFocus();
  await expect.element(page.getByTestId('background')).toHaveAttribute('inert');
  await page.getByRole('button', { name: 'Close modal parent' }).click();
  await expect.element(page.getByTestId('background')).not.toHaveAttribute('inert');
});
