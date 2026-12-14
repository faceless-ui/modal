import type { Options } from 'focus-trap';

import React, { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Modal, ModalContainer, ModalProvider, useModal } from '../../src/index.js';

const params = new URLSearchParams(window.location.search);

const styles = `
  body { margin: 1rem; font-family: sans-serif; }
  main, .test-panel { display: grid; gap: 0.5rem; }
  main { inline-size: 20rem; }
  .test__modal-container { pointer-events: none; }
  .with-backdrop .test__modal-container { pointer-events: auto; }
  .test-panel {
    pointer-events: auto;
    position: fixed;
    inset-block-start: 1rem;
    inset-block-end: auto;
    inset-inline-start: auto;
    inset-inline-end: 1rem;
    inline-size: 20rem;
    max-inline-size: calc(100% - 4rem);
    margin: 0;
    padding: 1rem;
    background: white;
  }
`;

function Fixture() {
  const { openModal, closeModal } = useModal();
  const [mounted, setMounted] = useState(!params.has('lazy'));
  const [entered, setEntered] = useState(0);
  const [exited, setExited] = useState(0);
  const secondInput = useRef<HTMLInputElement>(null);
  const returnTarget = useRef<HTMLButtonElement>(null);
  const focusTrapOptions: Options = {
    initialFocus: params.has('customFocus') ? () => secondInput.current || false : undefined,
    setReturnFocus: params.has('customReturn') ? () => returnTarget.current || false : undefined,
  };
  const closeOnBlur = params.has('closeOnBlur');

  return (
    <div className={closeOnBlur ? 'with-backdrop' : undefined}>
      <style>{styles}</style>
      <main>
        <h1>Modal browser tests</h1>
        <button
          onClick={() => {
            setMounted(true);
            openModal('example');
          }}
          type="button"
        >
          Open dialog
        </button>
        <label>
          Page value
          <input />
        </label>
        <button
          ref={returnTarget}
          type="button"
        >
          Return target
        </button>
        <output data-testid="entered-count">{entered}</output>
        <output data-testid="exited-count">{exited}</output>
      </main>
      {mounted && (
        <Modal
          aria-label="Example dialog"
          className="test-panel"
          closeOnBlur={closeOnBlur}
          focusTrapOptions={focusTrapOptions}
          htmlElement={params.has('div') ? 'div' : 'dialog'}
          id={params.has('customID') ? 'custom-example' : undefined}
          lockBodyScroll={params.has('lockBodyScroll')}
          onClick={(event) => event.stopPropagation()}
          onEntered={() => setEntered((count) => count + 1)}
          onExited={() => setExited((count) => count + 1)}
          openOnInit={params.has('openOnInit')}
          slug="example"
          tabIndex={-1}
          trapFocus={params.get('trapFocus') !== 'false'}
        >
          <h2>Example dialog</h2>
          <label>
            First field
            <input />
          </label>
          <label>
            Second field
            <input ref={secondInput} />
          </label>
          <button
            onClick={() => setMounted(false)}
            type="button"
          >
            Unmount dialog
          </button>
          <button
            onClick={() => closeModal('example')}
            type="button"
          >
            Close dialog
          </button>
        </Modal>
      )}
      <ModalContainer />
    </div>
  );
}

const host = document.getElementById('root');

if (!host) {
  throw new Error('The test fixture root is missing');
}

const root = params.has('shadow') ? host.attachShadow({ mode: 'open' }) : host;

createRoot(root).render(
  <ModalProvider
    classPrefix="test"
    transTime={0}
  >
    <Fixture />
  </ModalProvider>,
);
