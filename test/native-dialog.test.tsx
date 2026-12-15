import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { expect, expectTypeOf, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

import { asModal, Modal, ModalToggler, useModal } from '../src/index.js';
import type { ModalProps } from '../src/Modal/index.js';
import type { IModalContext } from '../src/ModalProvider/context.js';
import { ModalTestProvider } from './__helpers/ModalTestProvider.js';

test('blocks background focus and pointer interaction with a native modal', async () => {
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
});

test('synchronizes form method=dialog closing with React state and reopens', async () => {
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
  await opener.click();
  const dialog = document.getElementById('native') as HTMLDialogElement;

  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => dialog.open).toBe(false);
  await expect.element(opener).toHaveAttribute('aria-expanded', 'false');
  expect(dialog.returnValue).toBe('save');
  await expect.element(opener).toHaveFocus();
  await opener.click();
  await expect.element(page.getByRole('button', { name: 'Save' })).toBeVisible();
});

test('respects a prevented native cancel request', async () => {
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

test('preserves the native return value supplied by requestClose', async () => {
  let closedWith: string | undefined;

  await render(
    <Modal
      slug="native"
      openOnInit
      onClose={(event) => {
        closedWith = event.currentTarget.returnValue;
      }}
    >
      <input aria-label="Inside" />
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await expect.element(page.getByRole('textbox')).toHaveFocus();
  const dialog = document.getElementById('native') as HTMLDialogElement & {
    requestClose: (value: string) => void // eslint-disable-line no-unused-vars
  };

  dialog.requestClose('confirmed');
  await expect.poll(() => dialog.open).toBe(false);
  expect(dialog.returnValue).toBe('confirmed');
  await expect.poll(() => closedWith).toBe('confirmed');
});

test('does not dismiss on content clicks', async () => {
  await render(
    <Modal
      slug="native"
      openOnInit
    >
      <button>Content</button>
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await page.getByRole('button', { name: 'Content' }).click();
  await expect.element(page.getByRole('dialog')).toBeVisible();
});

test('honors a native autofocus target and focuses an empty dialog without tabindex', async () => {
  const screen = await render(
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
  await screen.unmount();
  await render(
    <Modal
      slug="empty"
      openOnInit
    >
      Information
    </Modal>,
    { wrapper: ModalTestProvider },
  );
  await expect.element(page.getByRole('dialog')).toHaveFocus();
  expect(page.getByRole('dialog').element().hasAttribute('tabindex')).toBe(false);
});

test('characterizes React autoFocus mounting before native opening even when mounted on open', async () => {
  await render(
    <>
      <ModalToggler slug="native">Open</ModalToggler>
      <Modal slug="native">
        <input aria-label="First" />
        <input
          aria-label="React autofocus"
          autoFocus
        />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  expect(document.getElementById('native')).toBeNull();
  await page.getByRole('button', { name: 'Open modal native' }).click();
  await expect.element(page.getByRole('textbox', { name: 'First' })).toHaveFocus();
  expect((page.getByRole('textbox', { name: 'React autofocus' }).element() as HTMLInputElement).autofocus).toBe(false);
});

test('uses native focus on nonmodal opening but leaves subsequent outside focus alone on close', async () => {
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

test('can restore nonmodal initial focus in onOpen but still emits native focus events', async () => {
  let inputFocusCount = 0;

  await render(
    <>
      <ModalToggler
        slug="native"
        id="opener"
      >Open</ModalToggler>
      <Modal
        slug="native"
        modal={false}
        lockBodyScroll={false}
        onOpen={() => document.getElementById('opener')?.focus()}
      >
        <input
          aria-label="Inside"
          onFocus={() => inputFocusCount++}
        />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  const opener = page.getByRole('button', { name: /modal native/ });
  await opener.click();
  await expect.element(opener).toHaveFocus();
  expect(inputFocusCount).toBe(1);
});

test('supports an explicit focus destination after native return focus', async () => {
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

test('dismisses only the top dialog on a backdrop click and restores its parent', async () => {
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
        <ModalToggler slug="parent">Close parent</ModalToggler>
      </Modal>
      <Modal slug="child">
        <input aria-label="Child" />
      </Modal>
    </>,
    { wrapper: ModalTestProvider },
  );

  const parentButton = page.getByRole('button', { name: /modal child/ });
  await parentButton.click();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  parentButton.element().focus();
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await page.getByTestId('backdrop-point').click({ force: true });
  await expect.poll(() => document.getElementById('child')).toBeNull();
  await expect.element(parentButton).toHaveFocus();
  expect((document.getElementById('parent') as HTMLDialogElement).matches(':modal')).toBe(true);
  await expect.poll(() => document.body.style.overflow).toBe('hidden');
  await page.getByRole('button', { name: 'Close modal parent' }).click();
  await expect.poll(() => document.getElementById('parent')).toBeNull();
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
});

test('blocks a body portal but allows a popup portaled inside the dialog', async () => {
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

test('uses native focus and isolation through an open shadow root', async () => {
  const host = document.createElement('div');
  host.style.cssText = 'width: 1px; height: 1px; overflow: hidden; transform: scale(0.5)';
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });

  try {
    await render(
      <>
        <button data-testid="shadow-background">Background</button>
        {createPortal(
          <ModalTestProvider>
            <Modal
              slug="shadow-dialog"
              openOnInit
              lockBodyScroll={false}
              style={{ width: 240 }}
            >
              <input aria-label="Shadow input" />
            </Modal>
          </ModalTestProvider>,
          shadow,
        )}
      </>,
    );

    await expect.poll(() => shadow.activeElement?.tagName).toBe('INPUT');
    expect(shadow.querySelector('dialog')?.matches(':modal')).toBe(true);
    expect(shadow.querySelector('dialog')!.getBoundingClientRect().width).toBeGreaterThan(240);
    page.getByTestId('shadow-background').element().focus();
    expect(document.activeElement).toBe(host);
    expect(shadow.activeElement?.tagName).toBe('INPUT');
  } finally {
    host.remove();
  }
});

test('isolates only the owning iframe document, leaving the outer editor interactive', async () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  let outerClicks = 0;

  try {
    const frameDocument = frame.contentDocument!;

    await render(
      <>
        <button onClick={() => outerClicks++}>Editor toolbar</button>
        {createPortal(
          <ModalTestProvider>
            <button id="frame-background">Frame background</button>
            <Modal
              slug="embedded"
              openOnInit
              lockBodyScroll={false}
            >
              <input aria-label="Embedded input" />
            </Modal>
          </ModalTestProvider>,
          frameDocument.body,
        )}
      </>,
    );

    await expect.poll(() => frameDocument.querySelector('dialog')?.matches(':modal')).toBe(true);
    frameDocument.getElementById('frame-background')?.focus();
    expect(frameDocument.activeElement?.tagName).toBe('INPUT');
    await page.getByRole('button', { name: 'Editor toolbar' }).click();
    expect(outerClicks).toBe(1);
  } finally {
    frame.remove();
  }
});

test('keeps native modality and scroll locking through exit and calls lifecycle hooks once', async () => {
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
  await expect.poll(() => events).toEqual(expect.arrayContaining(['exited', 'close']));
  expect(dialog.open).toBe(false);
  expect(dialog.isConnected).toBe(false);
  await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  expect(events.filter((event) => event === 'open')).toHaveLength(1);
  expect(events.filter((event) => event === 'close')).toHaveLength(1);
  expect(events.filter((event) => event === 'exit')).toHaveLength(1);
});

for (const action of ['Escape', 'form', 'close']) {
  test(`finishes exit callbacks before unmounting after native ${action}`, async () => {
    const events: string[] = [];

    await render(
      <ModalTestProvider transTime={100}>
        <Modal
          slug="native"
          openOnInit
          onEntered={() => events.push('entered')}
          onExit={() => events.push('exit')}
          onExiting={() => events.push('exiting')}
          onExited={() => events.push('exited')}
        >
          <form method="dialog">
            <button>Save</button>
          </form>
        </Modal>
      </ModalTestProvider>,
    );

    await expect.poll(() => events).toContain('entered');
    const dialog = document.getElementById('native') as HTMLDialogElement;

    if (action === 'Escape') {
      await userEvent.keyboard('{Escape}');
    } else if (action === 'form') {
      await page.getByRole('button', { name: 'Save' }).click();
    } else {
      dialog.close();
    }

    await expect.poll(() => events).toContain('exited');
    expect(events).toEqual(['entered', 'exit', 'exiting', 'exited']);
    await expect.poll(() => document.getElementById('native')).toBeNull();
    await expect.element(document.body).not.toHaveStyle({ overflow: 'hidden' });
  });
}

test('cancels a pending native close when React state reopens during exit', async () => {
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

test('releases native modality and scroll locks on unmount under StrictMode', async () => {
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

test('changes modality by closing and reopening the native dialog', async () => {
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

test('lets a descendant native popover consume Escape before the dialog', async () => {
  await render(
    <Modal
      slug="native"
      openOnInit
    >
      <button onClick={(event) => (event.currentTarget.nextElementSibling as HTMLElement).showPopover()}>Open popup</button>
      <div
        ref={(node) => node?.setAttribute('popover', 'auto')}
        data-testid="popover"
      >
        <button>Popup action</button>
      </div>
    </Modal>,
    { wrapper: ModalTestProvider },
  );

  await page.getByRole('button', { name: 'Open popup' }).click();
  await page.getByRole('button', { name: 'Popup action' }).click();
  await userEvent.keyboard('{Escape}');
  expect(page.getByTestId('popover').element().matches(':popover-open')).toBe(false);
  expect((document.getElementById('native') as HTMLDialogElement).matches(':modal')).toBe(true);
  await userEvent.keyboard('{Escape}');
  await expect.poll(() => document.getElementById('native')).toBeNull();
});

test('returns focus to a surviving opener when the dialog unmounts', async () => {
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
  await page.getByRole('button', { name: 'Open modal native' }).click();
  await page.getByRole('button', { name: 'Unmount' }).click();
  await expect.element(page.getByRole('button', { name: 'Open modal native' })).toHaveFocus();
});

test('needs explicit scroll locking even when the browser makes the background inert', async () => {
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


test('should expose native dialog props and callbacks in both modes', () => {
  expectTypeOf<ModalProps>().not.toHaveProperty('htmlElement');
  expectTypeOf<ModalProps['modal']>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<NonNullable<ModalProps['onOpen']>>().parameter(0).toEqualTypeOf<HTMLDialogElement>();
  expectTypeOf<NonNullable<ModalProps['onClose']>>().parameter(0).toEqualTypeOf<React.SyntheticEvent<HTMLDialogElement>>();
  expectTypeOf<NonNullable<ModalProps['onCancel']>>().parameter(0).toEqualTypeOf<React.SyntheticEvent<HTMLDialogElement>>();
});

for (const modal of [true, false]) {
  test(`should wrap asModal content in a native dialog with modal=${modal}`, async () => {
    const Wrapped = asModal(({ isOpen, modal: context }) => (
      <button onClick={() => context?.closeModal('wrapped')}>
        {isOpen ? 'Close wrapped dialog' : 'Closed'}
      </button>
    ));

    await render(
      <Wrapped
        slug="wrapped"
        openOnInit
        modal={modal}
      />,
      { wrapper: ModalTestProvider },
    );

    const dialog = document.getElementById('wrapped') as HTMLDialogElement;
    const button = page.getByRole('button', { name: 'Close wrapped dialog' });

    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.matches(':modal')).toBe(modal);
    await expect.element(button).toHaveFocus();
    await button.click();
    await expect.element(dialog).not.toBeVisible();
  });
}

test('should let consumers render a custom popup using only shared modal state', async () => {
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
