import { containerBaseClass } from '../ModalContainer/index.js';
import { itemBaseClass } from '../asModal/index.js';

export const generateCSS = ({
  classPrefix,
  zIndex,
}: {
  classPrefix?: string
  zIndex: number | string
}): string => {
  const prefixToUse = classPrefix ? `${classPrefix}__` : '';

  return (`
    .${prefixToUse}${containerBaseClass} {
      inset: 0;
      position: fixed;
      pointer-events: none;
      z-index: ${zIndex};
    }

    .${prefixToUse}${itemBaseClass} {
      position: absolute;
      pointer-events: auto;
    }

    .${prefixToUse}${itemBaseClass}:not([open]) {
      display: none;
    }

    .${prefixToUse}${itemBaseClass}:modal {
      position: fixed;
    }
  `);
};
