'use client'
import React, { useRef, useEffect, useLayoutEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { CSSTransition } from 'react-transition-group';
import { useModal } from '../useModal/index.js';
import { generateTransitionClasses } from '../ModalProvider/generateTransitionClasses.js';
import type { IModalContext } from '../ModalProvider/context.js';
import type { ModalProps } from '../Modal/index.js';

export const itemBaseClass = 'modal-item';
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export const asModal = <P extends ModalProps>(
  ModalComponent: React.FC<Omit<P, 'modal'> & { modal?: IModalContext; isOpen?: boolean }>,
  slugFromArg?: string,
): React.FC<P> => {
  const ModalContent: React.FC<{
    modalProps: P
    modalRef: React.RefObject<HTMLDialogElement>
    setKeepMounted: React.Dispatch<boolean>
  }> = ({ modalProps: props, modalRef, setKeepMounted }) => {
    const context = useModal();
    const backdropPointerDown = useRef(false);
    const hasExited = useRef(false);
    const [isNativeOpen, setIsNativeOpen] = useState(false);

    const {
      modalState,
      classPrefix: classPrefixFromContext,
      containerRef,
      transTime,
      setBodyScrollLock,
      closeModal,
    } = context;

    const {
      className,
      slug: slugFromProp = '',
      modal = true,
      closeOnBlur = true,
      lockBodyScroll = true,
      classPrefix: classPrefixFromProps,
      onOpen,
      onClose,
      onCancel,
      onClick,
      onPointerDown,
      onEnter,
      onEntering,
      onEntered,
      onExit,
      onExiting,
      onExited,
      openOnInit,
      ...rest
    } = props;

    const classPrefixToUse = classPrefixFromProps || classPrefixFromContext;
    const slug = slugFromArg || slugFromProp;
    const isOpen = Boolean(modalState[slug]?.isOpen);

    useEffect(() => {
      const dialog = modalRef.current;

      if (!dialog) {
        return;
      }

      if (isOpen) {
        hasExited.current = false;

        if (dialog.open && dialog.matches(':modal') !== modal) {
          dialog.close();
        }

        if (!dialog.open) {
          if (modal) {
            dialog.showModal();
          } else {
            dialog.show();
          }

          setIsNativeOpen(true);
          setKeepMounted(true);
          onOpen?.(dialog);
        }
      }
    }, [isOpen, modal, onOpen, modalRef, setKeepMounted]);

    useEffect(() => {
      const dialog = modalRef.current;

      if (!dialog || !isNativeOpen || !lockBodyScroll) {
        return;
      }

      setBodyScrollLock(true, dialog);
      return () => {
        setBodyScrollLock(false, dialog);
      };
    }, [isNativeOpen, lockBodyScroll, setBodyScrollLock, modalRef]);

    if (containerRef.current) {
      const componentProps: Omit<P, 'modal'> = props;
      const baseClass = classPrefixToUse ? `${classPrefixToUse}__${itemBaseClass}` : itemBaseClass;
      const mergedClasses = [
        baseClass,
        `${baseClass}--slug-${slug}`,
        className,
      ].filter(Boolean).join(' ');

      const isBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
        const dialog = event.currentTarget;
        const bounds = dialog.getBoundingClientRect();

        return event.target === dialog && (
          event.clientX < bounds.left || event.clientX > bounds.right
          || event.clientY < bounds.top || event.clientY > bounds.bottom
        );
      };

      return ReactDOM.createPortal(
        <CSSTransition
          nodeRef={modalRef}
          timeout={transTime}
          in={isOpen}
          classNames={generateTransitionClasses(baseClass)}
          appear
          onEnter={onEnter}
          onEntering={onEntering}
          onEntered={onEntered}
          onExit={onExit}
          onExiting={onExiting}
          onExited={() => {
            hasExited.current = true;
            const dialog = modalRef.current;

            if (dialog?.open) {
              dialog.close();
            } else {
              setKeepMounted(false);
            }

            onExited?.();
          }}
        >
          <dialog
            {...rest}
            ref={modalRef}
            id={rest.id || slug}
            className={mergedClasses}
            aria-modal={modal || undefined}
            aria-label={rest['aria-label'] || (!rest['aria-labelledby'] ? slug : undefined)}
            onPointerDown={(event: React.PointerEvent<HTMLDialogElement>) => {
              backdropPointerDown.current = isBackdrop(event);
              onPointerDown?.(event);
            }}
            onClick={(event: React.MouseEvent<HTMLDialogElement>) => {
              onClick?.(event);

              if (!event.defaultPrevented && modal && closeOnBlur
                && backdropPointerDown.current && isBackdrop(event)) {
                closeModal(slug);
              }

              backdropPointerDown.current = false;
            }}
            onCancel={onCancel}
            onClose={(event: React.SyntheticEvent<HTMLDialogElement>) => {
              // A queued close event can arrive after a rapid reopen.
              if (event.currentTarget.open) {
                return;
              }

              setIsNativeOpen(false);

              if (hasExited.current) {
                setKeepMounted(false);
              }

              closeModal(slug);
              onClose?.(event);
            }}
          >
            <ModalComponent
              {...componentProps}
              isOpen={isOpen}
              modal={context}
              openOnInit={openOnInit}
            />
          </dialog>
        </CSSTransition>,
        containerRef.current,
      );
    }

    return null;
  };

  const ModalWrap: React.FC<P> = (props) => {
    const { modalState, openModal, closeModal } = useModal();
    const modalRef = useRef<HTMLDialogElement | null>(null);
    const [hasMounted, setHasMounted] = useState(false);
    const [keepMounted, setKeepMounted] = useState(false);
    const { openOnInit } = props;
    const slug = slugFromArg || props.slug || '';
    const isOpen = Boolean(modalState[slug]?.isOpen);
    const isRendered = hasMounted && (isOpen || keepMounted);

    useEffect(() => {
      setHasMounted(true);
    }, []);

    useClientLayoutEffect(() => {
      const dialog = modalRef.current;

      return () => {
        if (dialog?.open) {
          // Close while connected so the browser can return focus before removal.
          dialog.close();
          closeModal(slug);
        }
      };
    }, [isRendered, closeModal, slug]);

    useEffect(() => {
      if (openOnInit) {
        openModal(slug);
      }
    }, [slug, openOnInit, openModal]);

    if (isRendered) {
      return (
        <ModalContent
          modalProps={props}
          modalRef={modalRef}
          setKeepMounted={setKeepMounted}
        />
      );
    }

    return null;
  };

  return ModalWrap;
};
