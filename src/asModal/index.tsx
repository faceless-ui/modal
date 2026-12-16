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
  const ModalWrap: React.FC<P> = (props) => {
    const context = useModal();
    const modalRef = useRef<HTMLDialogElement | null>(null);
    const backdropPointerDown = useRef(false);
    const [hasMounted, setHasMounted] = useState(false);
    const [isNativeOpen, setIsNativeOpen] = useState(false);

    const {
      modalState,
      classPrefix: classPrefixFromContext,
      containerRef,
      transTime,
      setBodyScrollLock,
      openModal,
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
      setHasMounted(true);
    }, []);

    useEffect(() => {
      const dialog = modalRef.current;

      if (!dialog || !isNativeOpen || !lockBodyScroll) {
        return;
      }

      setBodyScrollLock(true, dialog);
      return () => {
        setBodyScrollLock(false, dialog);
      };
    }, [isNativeOpen, lockBodyScroll, setBodyScrollLock]);

    useEffect(() => {
      if (openOnInit) {
        openModal(slug);
      }
    }, [slug, openOnInit, openModal]);

    if (hasMounted && containerRef.current) {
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
          onExited={onExited}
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
              closeModal(slug);
              onClose?.(event);
            }}
          >
            <ModalComponent
              {...componentProps}
              isOpen={isOpen}
              modal={context}
            />
            <DialogLifecycle
              dialogRef={modalRef}
              isOpen={isOpen}
              modal={modal}
              onOpen={onOpen}
              setIsNativeOpen={setIsNativeOpen}
              transTime={transTime}
            />
          </dialog>
        </CSSTransition>,
        containerRef.current,
      );
    }

    return null;
  };

  return ModalWrap;
};

// Render after the content so nested dialogs close before their parent is removed.
function DialogLifecycle({
  dialogRef,
  isOpen,
  modal,
  onOpen,
  setIsNativeOpen,
  transTime,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>
  isOpen: boolean
  modal: boolean
  onOpen: ModalProps['onOpen']
  setIsNativeOpen: React.Dispatch<React.SetStateAction<boolean>>
  transTime: number
}) {
  const mountedDialog = useRef<HTMLDialogElement | null>(null);

  useClientLayoutEffect(() => {
    return () => {
      if (mountedDialog.current?.open) {
        mountedDialog.current.close();
      }
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;

    mountedDialog.current = dialog;

    if (!dialog) {
      return;
    }

    if (isOpen) {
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
        onOpen?.(dialog);
      }
    } else if (dialog.open) {
      // Keep native modality and scroll locks through the exit transition.
      const timeout = setTimeout(() => {
        dialog.close();
      }, transTime);

      return () => {
        clearTimeout(timeout);
      };
    }
  }, [dialogRef, isOpen, modal, onOpen, setIsNativeOpen, transTime]);

  return null;
}
