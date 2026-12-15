'use client'
import type { Options } from 'focus-trap';
import React, { Fragment, ElementType, HTMLProps } from 'react';
import { asModal } from '../asModal/index.js';
import { IModalContext } from '../ModalProvider/context.js';

export type ModalPropsWithContext = ModalProps & {
  modal?: IModalContext
};

export type ChildFunction = (propsWithContext: ModalPropsWithContext) => React.ReactNode; // eslint-disable-line no-unused-vars

export interface ModalProps extends Omit<HTMLProps<HTMLElement>, 'children'> {
  slug: string
  closeOnBlur?: boolean
  lockBodyScroll?: boolean
  htmlElement?: ElementType
  classPrefix?: string
  onOpen?: () => void
  onClose?: () => void
  onEnter?: () => void
  onEntered?: () => void
  onEntering?: () => void
  onExit?: () => void
  onExiting?: () => void
  onExited?: () => void
  openOnInit?: boolean
  children?: React.ReactNode | ChildFunction
  trapFocus?: boolean
  /**
   * Defaults to `true` when focus trapping and subtree isolation are both enabled.
   */
  'aria-modal'?: React.AriaAttributes['aria-modal']
  /**
   * Options passed to `focus-trap` when `trapFocus` is `true`.
   * Set `isolateSubtrees` to `true` to make content outside the dialog inert.
   * Options are captured when the trap is created.
   */
  focusTrapOptions?: Options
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
