'use client'
import React, { ElementType, HTMLProps } from 'react';
import { CSSTransition } from 'react-transition-group';
import { useModal } from '../useModal/index.js';
import { generateTransitionClasses } from '../ModalProvider/generateTransitionClasses.js';

export const containerBaseClass = 'modal-container';

export type ModalContainerProps = HTMLProps<HTMLElement> & {
  htmlElement?: ElementType
  children?: React.ReactNode
}

export const ModalContainer: React.FC<ModalContainerProps> = (props) => {
  const {
    oneModalIsOpen,
    classPrefix,
    transTime,
    setContainerRef,
    containerRef,
  } = useModal();

  const {
    className,
    htmlElement: Tag = 'div',
    children,
    ...rest
  } = props;

  const baseClass = classPrefix ? `${classPrefix}__${containerBaseClass}` : containerBaseClass;

  const mergedClasses = [
    baseClass,
    className,
  ].filter(Boolean).join(' ');

  return (
    <CSSTransition
      nodeRef={containerRef}
      in={oneModalIsOpen}
      timeout={transTime}
      classNames={generateTransitionClasses(baseClass)}
      appear
    >
      <Tag
        {...{
          className: mergedClasses,
          ref: setContainerRef,
          ...rest,
        }}
      >
        {children && children}
      </Tag>
    </CSSTransition>
  );
};
