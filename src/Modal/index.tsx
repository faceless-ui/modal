'use client'
import React, { Fragment } from 'react';
import type { DialogHTMLAttributes } from 'react';
import { asModal } from '../asModal/index.js';
import type { IModalContext } from '../ModalProvider/context.js';

export type ModalPropsWithContext = Omit<ModalProps, 'modal'> & {
  modal?: IModalContext
  isOpen?: boolean
};

export type ChildFunction = (propsWithContext: ModalPropsWithContext) => React.ReactNode; // eslint-disable-line no-unused-vars

export interface ModalProps extends Omit<DialogHTMLAttributes<HTMLDialogElement>, 'children' | 'open'> {
  slug: string
  closeOnBlur?: boolean
  lockBodyScroll?: boolean
  classPrefix?: string
  /** True uses showModal(); false uses show(). Both run native focusing steps. Defaults to true. */
  modal?: boolean
  /** Runs after native opening and initial focus. */
  onOpen?: (dialog: HTMLDialogElement) => void // eslint-disable-line no-unused-vars
  onEnter?: () => void
  onEntered?: () => void
  onEntering?: () => void
  onExit?: () => void
  onExiting?: () => void
  onExited?: () => void
  openOnInit?: boolean
  /** Mounts on opening and unmounts after closing, resetting local component state. */
  children?: React.ReactNode | ChildFunction
}

const _Modal: React.FC<ModalPropsWithContext & {
  children?: React.ReactNode | ChildFunction
}> = (props) => {
  const { children } = props;

  if (children) {
    if (typeof children === 'function') {
      return (
        <Fragment>
          {children(props)}
        </Fragment>
      )
    }

    return (
      <Fragment>
        {children}
      </Fragment>
    )
  }
  return null;
};

export const Modal = asModal(_Modal)
