import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import { asModal, Modal, ModalToggler, useModal } from '../src/index.js';
import type { IModalContext } from '../src/ModalProvider/context.js';
import { ModalTestProvider } from './__helpers/ModalTestProvider.js';

test('blocks background clicks and focus while a modal is open', async () => {
  let backgroundClicks = 0;

  await render(
    <>
      <button
        data-testid="background"
        style={{
          position: 'fixed',
          top: 0,
          left: 0
        }}
        onClick={() => backgroundClicks++}
      >
        Background
      </button>
      <Modal
        slug="native"
        openOnInit
        closeOnBlur={false}
      >
        <input aria-label="Inside" />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  const dialog = document.getElementById('native') as HTMLDialogElement;
  const background = page.getByTestId('background');

  await expect.element(page.getByRole('textbox')).toHaveFocus();
  expect(dialog.matches(':modal')).toBe(true);
  background.element().focus();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await background.click({ force: true });
  expect(backgroundClicks).toBe(0);
  await expect.element(page.getByRole('dialog')).toBeVisible();
});

test('updates modal state when a dialog form closes and allows reopening', async () => {
  await render(
    <>
      <ModalToggler slug="native">Open</ModalToggler>
      <Modal slug="native">
        {({ modal }) => (
          <>
            <output data-testid="state">{String(modal?.isModalOpen('native'))}</output>
            <form method="dialog">
              <button value="save">Save</button>
            </form>
          </>
        )}
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  const opener = page.getByRole('button', { name: /modal native/ });
  const dialog = document.getElementById('native') as HTMLDialogElement;

  await opener.click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => dialog.open).toBe(false);
  await expect.element(page.getByTestId('state')).toHaveTextContent('false');
  expect(dialog.returnValue).toBe('save');
  await expect.element(opener).toHaveFocus();
  await opener.click();
  await expect.element(page.getByRole('button', { name: 'Save' })).toBeVisible();
});

test('keeps modal state open when a view replaces its dialog', async () => {
  function FilePicker({ onSelect }: { onSelect: () => void }) {
    return (
      <Modal slug="upload">
        <button onClick={onSelect}>Choose files</button>
      </Modal>
    );
  }

  function UploadQueue() {
    return (
      <Modal slug="upload">
        <input
          aria-label="Queued file"
          defaultValue="example.png"
        />
      </Modal>
    );
  }

  function UploadFlow() {
    const [hasFiles, setHasFiles] = useState(false);
    const { isModalOpen } = useModal();

    return (
      <>
        <ModalToggler slug="upload">Open upload</ModalToggler>
        <output data-testid="upload-open">{String(Boolean(isModalOpen('upload')))}</output>
        {hasFiles ? <UploadQueue /> : <FilePicker onSelect={() => setHasFiles(true)} />}
      </>
    );
  }

  await render(<UploadFlow />, { wrapper: ModalTestProvider });
  await page.getByRole('button', { name: 'Open modal upload' }).click();
  await page.getByRole('button', { name: 'Choose files' }).click();
  await expect.element(page.getByTestId('upload-open')).toHaveTextContent('true');
  await expect.element(page.getByRole('textbox', { name: 'Queued file' })).toHaveFocus();
});

test('keeps the modal open when onCancel prevents Escape', async () => {
  await render(
    <Modal
      slug="native"
      openOnInit
      onCancel={(event) => event.preventDefault()}
    >
      <input aria-label="Inside" />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('dialog')).toBeVisible();
});

test('focuses the field with native autofocus when the dialog opens', async () => {
  await render(
    <Modal
      slug="native"
      openOnInit
    >
      <input aria-label="First" />
      <input
        aria-label="Preferred"
        ref={(node) => node?.setAttribute('autofocus', '')}
      />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox', { name: 'Preferred' })).toHaveFocus();
});

test('does not reapply React autoFocus when opening a previously mounted dialog', async () => {
  await render(
    <Modal
      slug="native"
      openOnInit
    >
      <input aria-label="First" />
      <input
        aria-label="React autofocus"
        autoFocus
      />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox', { name: 'First' })).toHaveFocus();
});

test('allows background focus and ignores Escape when modal=false', async () => {
  await render(
    <>
      <ModalToggler slug="native">Open</ModalToggler>
      <Modal
        slug="native"
        modal={false}
        lockBodyScroll={false}
      >
        <input aria-label="Inside" />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  const opener = page.getByRole('button', { name: /modal native/ });
  await opener.click();
  await expect.element(page.getByRole('textbox')).toHaveFocus();

  const dialog = document.getElementById('native') as HTMLDialogElement;
  expect(dialog.matches(':modal')).toBe(false);
  expect(dialog.hasAttribute('aria-modal')).toBe(false);
  opener.element().focus();
  await expect.element(opener).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  expect(dialog.open).toBe(true);
  await opener.click();
  await expect.poll(() => dialog.open).toBe(false);
  await expect.element(opener).toHaveFocus();
});

test('lets onOpen focus a field after the dialog opens', async () => {
  const preferredRef = React.createRef<HTMLInputElement>();

  await render(
    <Modal
      slug="native"
      openOnInit
      onOpen={() => preferredRef.current?.focus()}
    >
      <input aria-label="First" />
      <input
        aria-label="Preferred"
        ref={preferredRef}
      />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox', { name: 'Preferred' })).toHaveFocus();
});

test('lets onClose move focus after the browser restores the opener', async () => {
  const focusHistory: string[] = [];

  await render(
    <>
      <ModalToggler
        slug="native"
        onFocus={() => focusHistory.push('opener')}
      >Open</ModalToggler>
      <button
        id="next-step"
        onFocus={() => focusHistory.push('next')}
      >Next step</button>
      <Modal
        slug="native"
        onClose={() => document.getElementById('next-step')?.focus()}
      >
        <ModalToggler slug="native">Close</ModalToggler>
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  await page.getByRole('button', { name: 'Open modal native' }).click();
  focusHistory.length = 0;
  await page.getByRole('dialog').getByRole('button').click();
  await expect.element(page.getByRole('button', { name: 'Next step' })).toHaveFocus();
  expect(focusHistory).toEqual(['opener', 'next']);
});

test('closes only the top dialog when its backdrop is clicked', async () => {
  await render(
    <>
      <button
        data-testid="backdrop-point"
        style={{
          position: 'fixed',
          top: 0,
          left: 0
        }}
      >Behind</button>
      <Modal
        slug="parent"
        openOnInit
      >
        <ModalToggler slug="child">Open child</ModalToggler>
      </Modal>
      <Modal slug="child">
        <input aria-label="Child" />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  const parentButton = page.getByRole('button', { name: /modal child/ });
  await parentButton.click();
  await page.getByRole('textbox').click();
  await expect.element(page.getByRole('dialog', { name: 'child' })).toBeVisible();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  parentButton.element().focus();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await page.getByTestId('backdrop-point').click({ force: true });
  await expect.poll(() => (document.getElementById('child') as HTMLDialogElement).open).toBe(false);
  await expect.element(parentButton).toHaveFocus();
  expect((document.getElementById('parent') as HTMLDialogElement).matches(':modal')).toBe(true);
  await expect.element(document.body).toHaveStyle({ overflow: 'hidden' });
});

test('blocks popups outside the modal but allows portals inside it', async () => {
  let outsideClicks = 0;
  let insideClicks = 0;

  function Content() {
    const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);

    return (
      <>
        <button>Dialog control</button>
        <div ref={setPortalHost} />
        {createPortal(
          <button
            data-testid="outside-popup"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              zIndex: 2147483647
            }}
            onClick={() => outsideClicks++}
          >
            Outside popup
          </button>,
          document.body,
        )}
        {portalHost && createPortal(<button onClick={() => insideClicks++}>Inside popup</button>, portalHost)}
      </>
    );
  }

  await render(
    <Modal
      slug="native"
      openOnInit
      closeOnBlur={false}
    >
      <Content />
    </Modal>,
    { wrapper: ModalTestProvider },
  );
  await expect.element(page.getByRole('button', { name: 'Dialog control' })).toHaveFocus();
  const outside = page.getByTestId('outside-popup');
  outside.element().focus();
  await expect.element(page.getByRole('button', { name: 'Dialog control' })).toHaveFocus();
  await outside.click({ force: true });
  expect(outsideClicks).toBe(0);
  await page.getByRole('button', { name: 'Inside popup' }).click();
  expect(insideClicks).toBe(1);
});

test('keeps the dialog modal and scrolling locked until the exit transition ends', async () => {
  const events: string[] = [];

  await render(
    <ModalTestProvider
      generateCSS
      transTime={100}
    >
      <Modal
        slug="native"
        openOnInit
        onOpen={() => events.push('open')}
        onEnter={() => events.push('enter')}
        onEntering={() => events.push('entering')}
        onEntered={() => events.push('entered')}
        onExit={() => events.push('exit')}
        onExiting={() => events.push('exiting')}
        onExited={() => events.push('exited')}
        onClose={() => events.push('close')}
      >
        <ModalToggler slug="native">Close</ModalToggler>
      </Modal>
    </ModalTestProvider>,
  );

  await expect.poll(() => events.includes('entered')).toBe(true);
  const dialog = document.getElementById('native') as HTMLDialogElement;
  await page.getByRole('dialog').getByRole('button').click();
  expect(dialog.matches(':modal')).toBe(true);
  await expect.element(document.body).toHaveStyle({ overflow: 'hidden' });
  await expect.poll(() => events.includes('exited') && events.includes('close')).toBe(true);
  expect(dialog.open).toBe(false);
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  expect(events.filter((event) => event === 'open')).toHaveLength(1);
  expect(events.filter((event) => event === 'close')).toHaveLength(1);
  expect(events.filter((event) => event === 'exit')).toHaveLength(1);
});

test('keeps the dialog open when reopened during its exit transition', async () => {
  let controls: IModalContext;
  let entered = 0;
  let closed = 0;

  function Controls() {
    controls = useModal();
    return null;
  }

  await render(
    <ModalTestProvider transTime={100}>
      <Controls />
      <Modal
        slug="native"
        openOnInit
        onEntered={() => entered++}
        onClose={() => closed++}
      >
        <input aria-label="Inside" />
      </Modal>
    </ModalTestProvider>,
  );

  await expect.poll(() => entered).toBe(1);
  controls!.closeModal('native');
  await expect.element(document.getElementById('native')).toHaveClass('modal-item--exitActive');
  controls!.openModal('native');
  await expect.poll(() => entered).toBe(2);
  expect((document.getElementById('native') as HTMLDialogElement).matches(':modal')).toBe(true);
  expect(closed).toBe(0);
});

test('unlocks the page when an open modal unmounts in StrictMode', async () => {
  const screen = await render(
    <React.StrictMode>
      <Modal
        slug="native"
        openOnInit
      ><input aria-label="Inside" /></Modal>
    </React.StrictMode>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox')).toHaveFocus();
  const dialog = document.getElementById('native') as HTMLDialogElement;
  await screen.unmount();
  expect(dialog.matches(':modal')).toBe(false);
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  const button = document.createElement('button');
  document.body.append(button);

  try {
    button.focus();
    expect(document.activeElement).toBe(button);
  } finally {
    button.remove();
  }
});

test('switches between modal and nonmodal when the modal prop changes', async () => {
  const screen = await render(
    <Modal
      slug="native"
      openOnInit
    ><input aria-label="Inside" /></Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox')).toHaveFocus();
  const dialog = document.getElementById('native') as HTMLDialogElement;
  await screen.rerender(
    <Modal
      slug="native"
      openOnInit
      modal={false}
    >
      <input aria-label="Inside" />
    </Modal>,
  );
  expect(dialog.open).toBe(true);
  expect(dialog.matches(':modal')).toBe(false);
  await screen.rerender(
    <Modal
      slug="native"
      openOnInit
    >
      <input aria-label="Inside" />
    </Modal>,
  );
  expect(dialog.matches(':modal')).toBe(true);
});

test('returns focus to the opener when an open modal is removed', async () => {
  function Fixture() {
    const [mounted, setMounted] = useState(true);

    return (
      <>
        <ModalToggler slug="native">Open</ModalToggler>
        {mounted && (
          <Modal slug="native">
            <button onClick={() => setMounted(false)}>Unmount</button>
          </Modal>
        )}
      </>
    );
  }

  await render(<Fixture />, { wrapper: ModalTestProvider });
  const opener = page.getByRole('button', { name: 'Open modal native' }).element();

  await page.getByRole('button', { name: 'Open modal native' }).click();
  await page.getByRole('button', { name: 'Unmount' }).click();
  await expect.element(opener).toHaveFocus();
});

test('returns focus to the editor when nested dialogs are removed together', async () => {
  function Drawer({ slug, children }: { slug: string; children: React.ReactNode }) {
    const { isModalOpen } = useModal();

    if (isModalOpen(slug)) {
      return <Modal slug={slug}>{children}</Modal>;
    }

    return null;
  }

  function Fixture() {
    const { openModal, closeModal } = useModal();

    return (
      <>
        <div
          contentEditable
          aria-label="Editor"
          role="textbox"
          onKeyDown={(event) => {
            if (event.key === '/') {
              event.preventDefault();
              openModal('list');
            }
          }}
        />
        <Drawer slug="list">
          <ModalToggler slug="document">Create document</ModalToggler>
          <Drawer slug="document">
            <button
              onClick={() => {
                closeModal('document');
                closeModal('list');
              }}
            >
              Save document
            </button>
          </Drawer>
        </Drawer>
      </>
    );
  }

  await render(<Fixture />, { wrapper: ModalTestProvider });
  const editor = page.getByRole('textbox', { name: 'Editor' });

  await editor.click();
  await userEvent.keyboard('/');
  await page.getByRole('button', { name: 'Open modal document' }).click();
  await page.getByRole('button', { name: 'Save document' }).click();
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await expect.element(editor).toHaveFocus();
});

test('prevents background scrolling only when lockBodyScroll is enabled', async () => {
  const originalMinHeight = document.body.style.minHeight;
  document.body.style.minHeight = '3000px';

  try {
    const screen = await render(
      <Modal
        slug="native"
        openOnInit
        lockBodyScroll={false}
      ><button>Inside</button></Modal>,
      { wrapper: ModalTestProvider },
    );

    await expect.element(page.getByRole('button', { name: 'Inside' })).toHaveFocus();
    window.scrollTo(0, 0);
    await page.getByRole('dialog').wheel({ delta: { y: 600 } });
    await expect.poll(() => window.scrollY).toBeGreaterThan(0);
    await screen.rerender(
      <Modal
        slug="native"
        openOnInit
        lockBodyScroll
      >
        <button>Inside</button>
      </Modal>,
    );
    window.scrollTo(0, 0);
    await page.getByRole('dialog').wheel({ delta: { y: 600 } });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    expect(window.scrollY).toBe(0);
  } finally {
    document.body.style.minHeight = originalMinHeight;
    window.scrollTo(0, 0);
  }
});


test('passes modal controls to components wrapped with asModal', async () => {
  const Wrapped = asModal(({ isOpen, modal: context }) => (
    <button onClick={() => context?.closeModal('wrapped')}>
      {isOpen ? 'Close wrapped dialog' : 'Closed'}
    </button>
  ));

  await render(
    <Wrapped
      slug="wrapped"
      openOnInit
      modal={false}
    />,
    { wrapper: ModalTestProvider },
  );

  const dialog = document.getElementById('wrapped') as HTMLDialogElement;
  const button = page.getByRole('button', { name: 'Close wrapped dialog' });

  expect(dialog.tagName).toBe('DIALOG');
  expect(dialog.matches(':modal')).toBe(false);
  await expect.element(button).toHaveFocus();
  await button.click();
  await expect.element(dialog).not.toBeVisible();
});

test('opens and closes a custom popup through context without moving focus', async () => {
  let inputFocusEvents = 0;

  function CustomPopup() {
    const { isModalOpen } = useModal();

    return isModalOpen('custom-popup') ? (
      <div
        id="custom-popup"
        data-testid="custom-popup"
      >
        <input
          aria-label="Custom popup input"
          onFocus={() => inputFocusEvents++}
        />
      </div>
    ) : null;
  }

  await render(
    <ModalTestProvider generateCSS>
      <ModalToggler
        slug="custom-popup"
        data-testid="custom-popup-toggler"
      >
        Toggle custom popup
      </ModalToggler>
      <CustomPopup />
    </ModalTestProvider>,
  );

  const toggler = page.getByTestId('custom-popup-toggler');

  await toggler.click();
  await expect.element(page.getByTestId('custom-popup')).toBeVisible();
  await expect.element(toggler).toHaveFocus();
  expect(inputFocusEvents).toBe(0);
  await toggler.click();
  await expect.element(page.getByTestId('custom-popup')).not.toBeInTheDocument();
});
