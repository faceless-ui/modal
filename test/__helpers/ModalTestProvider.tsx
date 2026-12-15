import React from 'react';

import { ModalContainer, ModalProvider } from '../../src/index.js';
import type { ModalProviderProps } from '../../src/ModalProvider/index.js';

export function ModalTestProvider({ children, ...props }: ModalProviderProps) {
  return (
    <ModalProvider
      generateCSS={false}
      transTime={0}
      {...props}
    >
      {children}
      <ModalContainer />
    </ModalProvider>
  );
}
