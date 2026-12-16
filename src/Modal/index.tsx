'use client'
import type { Options } from 'focus-trap';
import React, { Fragment, ElementType, HTMLProps } from 'react';
import { asModal } from '../asModal/index.js';
import { IModalContext } from '../ModalProvider/context.js';

export type ModalPropsWithContext = ModalProps & {
  modal?: IModalContext
};

export type ChildFunction = (propsWithContext: ModalPropsWithContext) => React.ReactNode; // eslint-disable-line no-unused-vars

export type InitialFocus = boolean | ((args: { // eslint-disable-line no-unused-vars
  element: HTMLElement
}) => HTMLElement | null | false);

export type ReturnFocus = boolean | ((args: { // eslint-disable-line no-unused-vars
  element: HTMLElement
  previouslyFocusedElement: HTMLElement | null
}) => HTMLElement | null | false);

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
   * True focuses the dialog on opening; false leaves focus unchanged.
   * A resolver receives the dialog element and returns a target, null for the dialog, or false to skip focusing.
   * When trapping, focusTrapOptions.initialFocus takes precedence. Omitted props preserve existing behavior.
   */
  initialFocus?: InitialFocus
  /**
   * True returns focus to the element focused before opening; false leaves focus unchanged.
   * A resolver receives the dialog and previous element and returns a target, null for the previous element, or false to skip returning.
   * Focus already moved outside is preserved, and disconnected targets are ignored.
   * When trapping, focusTrapOptions.setReturnFocus and returnFocusOnDeactivate take precedence.
   * Omitted props preserve existing behavior.
   */
  returnFocus?: ReturnFocus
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
