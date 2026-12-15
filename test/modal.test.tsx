import React, { useEffect, useState } from 'react';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import { Modal, ModalToggler } from '../src/index.js';
import type { ModalProviderProps } from '../src/ModalProvider/index.js';
import { ModalTestProvider } from './__helpers/ModalTestProvider.js';

for (const modal of [true, false]) {
  test(`mounts modal=${modal} content only while open and remounts fresh after closing`, async () => {
    const lifecycle: string[] = [];

    function Editor() {
      useEffect(() => {
        lifecycle.push('mount');

        return () => {
          lifecycle.push('unmount');
        };
      }, []);

      return (
        <>
          <input
            aria-label="Title"
            defaultValue="Untitled"
          />
          <ModalToggler slug="example">Close editor</ModalToggler>
        </>
      );
    }

    await render(
      <>
        <ModalToggler slug="example">Open editor</ModalToggler>
        <Modal
          slug="example"
          modal={modal}
        >
          <Editor />
        </Modal>
      </>,
      { wrapper: ModalTestProvider },
    );

    expect(document.getElementById('example')).toBeNull();
    expect(lifecycle).toEqual([]);
    const opener = page.getByRole('button', { name: 'Open modal example' });

    await opener.click();
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    const firstDialog = document.getElementById('example');
    await page.getByRole('textbox').fill('Unsaved edit');
    await page.getByRole('dialog').getByRole('button').click();
    await expect.poll(() => document.getElementById('example')).toBeNull();
    expect(lifecycle).toEqual(['mount', 'unmount']);
    await expect.element(opener).toHaveFocus();
    await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });

    await opener.click();
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    await expect.element(page.getByRole('textbox')).toHaveValue('Untitled');
    expect(document.getElementById('example')).not.toBe(firstDialog);
    expect(lifecycle).toEqual(['mount', 'unmount', 'mount']);
  });
}

test('opens when openOnInit is true', async () => {
  await render(
    <Modal
      slug="example"
      openOnInit
    >
      <input aria-label="Title" />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('dialog')).toBeVisible();
  await expect.element(page.getByRole('textbox', { name: 'Title' })).toHaveFocus();
});

test('opens and closes with ModalToggler and restores focus to the opener', async () => {
  await render(
    <>
      <ModalToggler slug="example">Open editor</ModalToggler>
      <Modal slug="example">
        <input aria-label="Title" />
        <ModalToggler slug="example">Close editor</ModalToggler>
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );
  const opener = page.getByRole('button', { name: 'Open modal example' });

  await opener.click();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await page.getByRole('dialog').getByRole('button').click();
  await expect.poll(() => document.getElementById('example')).toBeNull();
  await expect.element(opener).toHaveFocus();
});

test('keeps document Tab targets inside the native modal without strict cycling', async () => {
  await render(
    <Modal
      slug="example"
      openOnInit
    >
      <input aria-label="First" />
      <button type="button">Last</button>
    </Modal>,
    { wrapper: ModalTestProvider },
  );
  const first = page.getByRole('textbox');
  const last = page.getByRole('button', { name: 'Last' });

  await expect.element(first).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  await expect.element(last).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  expect(document.activeElement).toBe(document.body);
  await userEvent.keyboard('{Tab}');
  await expect.element(first).toHaveFocus();
});

test('closes on Escape and reopens with ModalToggler', async () => {
  await render(
    <>
      <ModalToggler slug="example">Open editor</ModalToggler>
      <Modal slug="example">
        <input aria-label="Title" />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );
  const opener = page.getByRole('button', { name: 'Open modal example' });

  await opener.click();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.poll(() => document.getElementById('example')).toBeNull();
  await expect.element(opener).toHaveFocus();
  await opener.click();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
});

test('toggles the modal through useModal', async () => {
  await render(
    <Modal
      slug="example"
      openOnInit
    >
      {({ modal }) => (
        <button
          type="button"
          onClick={() => modal?.toggleModal('example')}
        >
          Toggle
        </button>
      )}
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('button', { name: 'Toggle' })).toHaveFocus();
  await page.getByRole('button', { name: 'Toggle' }).click();
  await expect.poll(() => document.getElementById('example')).toBeNull();
});

for (const action of ['Escape', 'Close all']) {
  test(
    action === 'Escape'
      ? 'closes only the latest modal on Escape'
      : 'closes all open modals with useModal().closeAllModals()',
    async () => {
      function Parent() {
        const [showChild, setShowChild] = useState(false);

        return (
          <>
            <Modal
              slug="parent"
              openOnInit
              closeOnBlur={false}
            >
              <button
                type="button"
                onClick={() => setShowChild(true)}
              >
                Open child
              </button>
            </Modal>
            {showChild && (
              <Modal
                slug="child"
                openOnInit
                closeOnBlur={false}
              >
                {({ modal }) => (
                  <button
                    type="button"
                    onClick={modal?.closeAllModals}
                  >
                    Close all
                  </button>
                )}
              </Modal>
            )}
          </>
        );
      }

      await render(<Parent />, { wrapper: ModalTestProvider });
      await expect.element(page.getByRole('button', { name: 'Open child' })).toHaveFocus();
      await page.getByRole('button', { name: 'Open child' }).click();
      await expect.element(page.getByRole('button', { name: 'Close all' })).toHaveFocus();

      if (action === 'Escape') {
        await userEvent.keyboard('{Escape}');
      } else {
        await page.getByRole('button', { name: 'Close all' }).click();
      }

      await expect.poll(() => document.getElementById('child')).toBeNull();

      if (action === 'Escape') {
        await expect.element(page.getByRole('dialog', { name: 'parent' })).toBeVisible();
      } else {
        await expect.poll(() => document.getElementById('parent')).toBeNull();
      }
    },
  );
}

test('updates the modal query parameter when handleParamChange is true', async () => {
  // The provider accepts a boolean at runtime but currently types only callbacks.
  const handleParamChange = true as unknown as ModalProviderProps['handleParamChange'];

  await render(
    <ModalTestProvider handleParamChange={handleParamChange}>
      <ModalToggler slug="example">Toggle editor</ModalToggler>
      <Modal slug="example">
        <ModalToggler slug="example">Close editor</ModalToggler>
      </Modal>
    </ModalTestProvider>,
  );

  await page.getByRole('button', { name: 'Open modal example' }).click();
  await expect
    .poll(() => new URL(window.location.href).searchParams.getAll('modal'))
    .toEqual(['example']);
  await page.getByRole('dialog').getByRole('button').click();
  await expect.poll(() => new URL(window.location.href).searchParams.has('modal')).toBe(false);
});

test('opens the modal matching slug in the modal query parameter', async () => {
  window.history.replaceState({}, '', '?modal=example');
  await render(
    <Modal slug="example">
      <input aria-label="Title" />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('dialog')).toBeVisible();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
});

for (const lockBodyScroll of [true, false]) {
  test(`respects lockBodyScroll=${lockBodyScroll} when opening and closing`, async () => {
    await render(
      <Modal
        slug="example"
        openOnInit
        lockBodyScroll={lockBodyScroll}
      >
        <ModalToggler slug="example">Close editor</ModalToggler>
      </Modal>,
      { wrapper: ModalTestProvider },
    );

    await expect.element(page.getByRole('dialog')).toBeVisible();

    if (lockBodyScroll) {
      await expect.element(document.body).toHaveStyle({ overflow: 'hidden' });
    } else {
      await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
    }

    await page.getByRole('dialog').getByRole('button').click();
    await expect.poll(() => document.getElementById('example')).toBeNull();
    await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  });
}

test('updates scroll locking when lockBodyScroll changes while open', async () => {
  const screen = await render(
    <Modal
      slug="example"
      openOnInit
      lockBodyScroll
    >
      <input aria-label="Title" />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(document.body).toHaveStyle({ overflow: 'hidden' });
  await screen.rerender(
    <Modal
      slug="example"
      openOnInit
      lockBodyScroll={false}
    >
      <input aria-label="Title" />
    </Modal>,
  );
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  await expect.element(page.getByRole('dialog')).toBeVisible();
  await screen.rerender(
    <Modal
      slug="example"
      openOnInit
      lockBodyScroll
    >
      <input aria-label="Title" />
    </Modal>,
  );
  await expect.element(document.body).toHaveStyle({ overflow: 'hidden' });
});

test('keeps scrolling unlocked when reopening with lockBodyScroll=false', async () => {
  await render(
    <>
      <ModalToggler slug="example">Open editor</ModalToggler>
      <Modal
        slug="example"
        lockBodyScroll={false}
      >
        <ModalToggler slug="example">Close editor</ModalToggler>
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );
  const opener = page.getByRole('button', { name: 'Open modal example' });

  await opener.click();
  await expect.element(page.getByRole('dialog')).toBeVisible();
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  await page.getByRole('dialog').getByRole('button').click();
  await expect.poll(() => document.getElementById('example')).toBeNull();
  await opener.click();
  await expect.element(page.getByRole('dialog')).toBeVisible();
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
});
