import React, { Fragment } from 'react';
import { useModal, ModalToggler } from '@faceless-ui/modal';
import type { ModalPropsWithContext } from '../../src/Modal/index.js';
import { useSettings } from '../SettingsProvider/index.js';

const ModalControls: React.FC<ModalPropsWithContext> = (props) => {
  const { settings, dispatchSettings } = useSettings();

  const {
    slug,
    lockBodyScroll = true,
  } = props;

  const {
    closeOnBlur,
    closeAllModals,
    toggleModal,
  } = useModal();

  return (
    <Fragment>
      <ModalToggler slug={slug}>
        {`<ModalToggler slug="${slug}" />`}
      </ModalToggler>
      <br />
      <button
        onClick={() => { toggleModal(slug); }}
        type="button"
      >
        {`toggle("${slug}")`}
      </button>
      <br />
      <button
        onClick={() => { closeAllModals(); }}
        type="button"
      >
        closeAll()
      </button>
      <br />
      <button
        onClick={() => {
          document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 27 }));
        }}
        type="button"
      >
        esc key
      </button>
      <br />
      <br />
      <label htmlFor={`${slug}-closeOnBlur`}>
        <code>closeOnBlur:&nbsp;</code>
        <input
          type="checkbox"
          id={`${slug}-closeOnBlur`}
          onChange={(e) => {
            dispatchSettings({
              payload: {
                closeOnBlur: Boolean(e.target.value === 'true'),
              },
            });
          }}
          value={Boolean(!closeOnBlur).toString() || ''}
          checked={closeOnBlur}
        />
      </label>
      <br />
      <label htmlFor={`${slug}-closeOnEsc`}>
        <code>closeOnEsc:&nbsp;</code>
        <input
          type="checkbox"
          id={`${slug}-closeOnEsc`}
          onChange={(e) => {
            dispatchSettings({
              payload: {
                closeOnEsc: e.target.checked,
              },
            });
          }}
          checked={settings.closeOnEsc !== false}
        />
      </label>
      <br />
      <label htmlFor={`${slug}-lockBodyScroll`}>
        <code>lockBodyScroll:&nbsp;</code>
        <input
          type="checkbox"
          id={`${slug}-lockBodyScroll`}
          onChange={(e) => {
            dispatchSettings({
              payload: {
                lockBodyScroll: Boolean(e.target.value === 'true'),
              },
            });
          }}
          value={Boolean(!lockBodyScroll).toString() || ''}
          checked={lockBodyScroll}
        />
      </label>
    </Fragment>
  );
};

export default ModalControls;
