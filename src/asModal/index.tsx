'use client'
import React, {
  useRef,
  useEffect,
  useState,
} from 'react';
import ReactDOM from 'react-dom';
import { CSSTransition } from 'react-transition-group';
import { useModal } from '../useModal/index.js';
import { generateTransitionClasses } from '../ModalProvider/generateTransitionClasses.js';
import { ModalProps } from '../Modal/index.js';
import { createFocusTrap, type FocusTrap }from 'focus-trap';

export const itemBaseClass = 'modal-item';

export const asModal = <P extends ModalProps>(
  ModalComponent: React.FC<P>,
  slugFromArg?: string,
): React.FC<P> => {
  const ModalWrap: React.FC<P> = (props) => {
    const modal = useModal();
    const modalRef = useRef(null);
    const [layTrap, setLayTrap] = useState(false);
    const trapHasBeenLayed = useRef(false);
    const [trap, setTrap] = useState<FocusTrap | null>(null);
    const [hasMounted, setHasMounted] = useState(false);

    const {
      modalState,
      classPrefix: classPrefixFromContext,
      containerRef,
      transTime,
      setCloseOnBlur,
      setCloseOnEsc,
      setBodyScrollLock,
      openModal
    } = modal;

    const {
      className,
      htmlElement: Tag = 'dialog',
      slug: slugFromProp = '',
      closeOnBlur = true,
      closeOnEsc = true,
      lockBodyScroll = true,
      // autoFocus: true,
      // trapFocus: true,
      // returnFocus: true,
      classPrefix: classPrefixFromProps,
      onEnter,
      onEntering,
      onEntered,
      onExit,
      onExiting,
      onExited,
      openOnInit,
      trapFocus = true,
      focusTrapOptions = {},
      ...rest
    } = props;

    const classPrefixToUse = classPrefixFromProps || classPrefixFromContext;
    const slug = slugFromArg || slugFromProp;

    const isOpen = modalState[slug] && modalState[slug].isOpen;

    const closeOnEscRef = useRef(closeOnEsc);
    closeOnEscRef.current = closeOnEsc;

    useEffect(() => {
      if (!isOpen) return;

      setCloseOnEsc({
        slug,
        closeOnEsc,
      });

      return () => setCloseOnEsc({
        slug,
        closeOnEsc: true,
      });
    }, [isOpen, slug, closeOnEsc, setCloseOnEsc]);

    useEffect(() => {
      if (trapFocus) {
        const currentModal = modalRef.current;

        if (trapHasBeenLayed.current === false && currentModal) {
          const newTrap = createFocusTrap(currentModal, {
            ...focusTrapOptions,
            escapeDeactivates: (event) => {
              if (!closeOnEscRef.current) return false;

              const { escapeDeactivates = true } = focusTrapOptions;

              return typeof escapeDeactivates === 'function'
                ? escapeDeactivates(event)
                : escapeDeactivates;
            },
            fallbackFocus: focusTrapOptions?.fallbackFocus || currentModal,
            allowOutsideClick: typeof focusTrapOptions.allowOutsideClick !== 'undefined' ? focusTrapOptions.allowOutsideClick : true,
          });
          setTrap(newTrap);
          trapHasBeenLayed.current = true;
        }
      }
    }, [
      trapFocus,
      layTrap,
      focusTrapOptions
    ])

    useEffect(() => {
      setLayTrap(true);
      setHasMounted(true);
    }, [])

    useEffect(() => {
      if (trap) {
        if (isOpen) trap.activate();
        else trap.deactivate();
      }
      return () => {
        if (trap) trap.deactivate();
      }
    }, [
      isOpen,
      trap
    ])

    useEffect(() => {
      if (isOpen) setCloseOnBlur(closeOnBlur);
    }, [
      isOpen,
      closeOnBlur,
      setCloseOnBlur,
    ]);

    useEffect(() => {
      const currentModal = modalRef.current;

      if (currentModal) {
        if (isOpen && lockBodyScroll) {
          setBodyScrollLock(true, currentModal);
        } else {
          setBodyScrollLock(false, currentModal);
        }
      }

      return () => {
        if (currentModal) {
          setBodyScrollLock(false, currentModal);
        }
      }
    }, [
      isOpen,
      lockBodyScroll,
      setBodyScrollLock,
      hasMounted,
    ]);

    const [timedOpen, setTimedOpen] = useState(isOpen);

    useEffect(() => {
      if (!isOpen) setTimeout(() => setTimedOpen(false), transTime);
      else setTimedOpen(isOpen);
    }, [
      isOpen,
      transTime,
    ]);

    useEffect(() => {
      if (openOnInit) {
        openModal(slug);
      }
    }, [
      slug,
      openOnInit,
      openModal
    ]);

    if (hasMounted && containerRef.current) {
      const baseClass = classPrefixToUse ? `${classPrefixToUse}__${itemBaseClass}` : itemBaseClass;

      const mergedClasses = [
        baseClass,
        `${baseClass}--slug-${slug}`,
        className,
      ].filter(Boolean).join(' ');

      const mergedAttributes = {
        role: Tag !== 'dialog' ? 'dialog' : undefined,
        open: Tag === 'dialog' ? timedOpen || isOpen : undefined,
        'aria-modal': true,
        'aria-label': !rest['aria-labelledby'] ? slug : undefined,
        ...rest,
      };

      return ReactDOM.createPortal(
        <CSSTransition
          {...{
            nodeRef: modalRef,
            timeout: transTime,
            in: isOpen,
            classNames: generateTransitionClasses(baseClass),
            appear: true,
            onEnter,
            onEntering,
            onEntered,
            onExit,
            onExiting,
            onExited,
          }}
        >
          <Tag
            {...{
              ref: modalRef,
              id: rest?.id || slug,
              className: mergedClasses,
              ...mergedAttributes,
            }}
          >
            <ModalComponent
              {...{
                ...props,
                isOpen,
                modal,
              }}
            />
          </Tag>
        </CSSTransition>,
        containerRef.current,
      );
    }
    return null;
  };

  return ModalWrap;
};
