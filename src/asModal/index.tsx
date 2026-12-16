'use client'
import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useLayoutEffect,
} from 'react';
import ReactDOM from 'react-dom';
import { CSSTransition } from 'react-transition-group';
import { useModal } from '../useModal/index.js';
import { generateTransitionClasses } from '../ModalProvider/generateTransitionClasses.js';
import { ModalProps } from '../Modal/index.js';
import { createFocusTrap, type FocusTrap }from 'focus-trap';

export const itemBaseClass = 'modal-item';

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const getActiveElement = ({ element }: { element: HTMLElement }): HTMLElement | null => {
  let activeElement = element.ownerDocument.activeElement;

  while (activeElement?.shadowRoot?.activeElement) {
    activeElement = activeElement.shadowRoot.activeElement;
  }

  const ownerWindow = element.ownerDocument.defaultView;
  return ownerWindow && activeElement instanceof ownerWindow.HTMLElement ? activeElement : null;
};

export const asModal = <P extends ModalProps>(
  ModalComponent: React.FC<P>,
  slugFromArg?: string,
): React.FC<P> => {
  const ModalWrap: React.FC<P> = (props) => {
    const modal = useModal();
    const modalRef = useRef<HTMLElement | null>(null);
    const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);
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
      setBodyScrollLock,
      openModal
    } = modal;

    const {
      className,
      htmlElement: Tag = 'dialog',
      slug: slugFromProp = '',
      closeOnBlur = true,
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
      initialFocus,
      returnFocus,
      ...rest
    } = props;

    const classPrefixToUse = classPrefixFromProps || classPrefixFromContext;
    const slug = slugFromArg || slugFromProp;

    const isOpen = modalState[slug] && modalState[slug].isOpen;

    const focusOptionsRef = useRef({
      initialFocus,
      returnFocus,
      focusTrapOptions,
      trapFocus,
      isOpen,
    });
    focusOptionsRef.current = {
      initialFocus,
      returnFocus,
      focusTrapOptions,
      trapFocus,
      isOpen,
    };

    useClientLayoutEffect(() => {
      const captureOpener = () => {
        if (containerRef.current) {
          previouslyFocusedElementRef.current = getActiveElement({ element: containerRef.current });
        }
      };

      if (isOpen && !hasMounted) captureOpener();

      // Capture before portal descendants and enter callbacks can move focus.
      return () => {
        if (focusOptionsRef.current.isOpen && (!isOpen || !hasMounted)) captureOpener();
      };
    }, [containerRef, hasMounted, isOpen]);

    const getInitialFocus = useCallback(() => {
      const element = modalRef.current;
      const option = focusOptionsRef.current.initialFocus;

      if (!element || option === undefined || option === false) {
        return option === false ? false : undefined;
      }

      const target = (typeof option === 'function' ? option({ element }) : element) ?? element;

      if (target === element && !element.hasAttribute('tabindex')) element.tabIndex = -1;

      return target;
    }, []);

    const getReturnFocus = useCallback(({ element }: { element: HTMLElement }) => {
      const option = focusOptionsRef.current.returnFocus;
      const previouslyFocusedElement = previouslyFocusedElementRef.current;
      const root = element.getRootNode() as Document | ShadowRoot;
      const activeElement = root.activeElement ?? element.ownerDocument.activeElement;

      if (
        option === false ||
        (activeElement && activeElement !== element.ownerDocument.body && !element.contains(activeElement))
      ) return false;

      const target = (typeof option === 'function'
        ? option({
          element,
          previouslyFocusedElement,
        })
        : previouslyFocusedElement) ?? previouslyFocusedElement;

      return target && target.isConnected && target !== element.ownerDocument.body ? target : false;
    }, []);

    useEffect(() => {
      const element = modalRef.current;

      if (!isOpen || trapFocus || !element) return;

      const target = getInitialFocus();
      if (target) target.focus({ preventScroll: true });

      return () => {
        if (focusOptionsRef.current.isOpen && element.isConnected) return;
        if (focusOptionsRef.current.returnFocus === undefined) return;

        const returnTarget = getReturnFocus({ element });
        if (returnTarget) returnTarget.focus({ preventScroll: true });
      };
    }, [hasMounted, isOpen, trapFocus, getInitialFocus, getReturnFocus]);

    useEffect(() => {
      if (trapFocus) {
        const currentModal = modalRef.current;

        if (trapHasBeenLayed.current === false && currentModal) {
          const newTrap = createFocusTrap(currentModal, {
            ...focusTrapOptions,
            initialFocus: () => {
              const option = focusOptionsRef.current.focusTrapOptions.initialFocus;
              if (option !== undefined) return typeof option === 'function' ? option() : option;

              return getInitialFocus();
            },
            setReturnFocus: (previouslyFocusedElement) => {
              const option = focusOptionsRef.current.focusTrapOptions.setReturnFocus;

              if (option !== undefined) return typeof option === 'function' ? option(previouslyFocusedElement) : option;

              if (
                focusOptionsRef.current.returnFocus === false &&
                focusOptionsRef.current.focusTrapOptions.returnFocusOnDeactivate === true
              ) return previouslyFocusedElementRef.current ?? previouslyFocusedElement;

              return focusOptionsRef.current.returnFocus === undefined
                ? previouslyFocusedElement
                : getReturnFocus({ element: currentModal });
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
      focusTrapOptions,
      getInitialFocus,
      getReturnFocus,
    ])

    useEffect(() => {
      setLayTrap(true);
      setHasMounted(true);
    }, [])

    useEffect(() => {
      const deactivate = () => {
        const options = focusOptionsRef.current;
        trap?.deactivate({
          returnFocus: (!options.isOpen || options.trapFocus) && (
            options.focusTrapOptions.returnFocusOnDeactivate ?? options.returnFocus !== false
          ),
        });
      };

      if (isOpen && trapFocus) trap?.activate();
      else deactivate();

      return deactivate;
    }, [
      isOpen,
      trap,
      trapFocus,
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
