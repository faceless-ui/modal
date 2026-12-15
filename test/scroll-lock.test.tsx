import React from 'react';
import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';

import type { IModalContext } from '../src/ModalProvider/context.js';

test('does not relock an iOS body after releasing nested scroll locks together', async () => {
  const platform = Object.getOwnPropertyDescriptor(navigator, 'platform');
  Object.defineProperty(navigator, 'platform', {
 configurable: true,
value: 'iPhone' 
});

  const { ModalProvider, useModal } = await import('../src/index.js');
  let controls: IModalContext;

  function Controls() {
    controls = useModal();
    return null;
  }

  const screen = await render(<ModalProvider><Controls /></ModalProvider>);
  const frames: FrameRequestCallback[] = [];
  const animationFrame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
  const parent = document.createElement('dialog');
  const child = document.createElement('dialog');
  const originalPosition = document.body.style.position;

  const flushFrames = () => {
    while (frames.length) {
      frames.shift()!(performance.now());
    }
  };

  try {
    controls!.setBodyScrollLock(true, parent);
    controls!.setBodyScrollLock(true, child);
    flushFrames();
    expect(document.body.style.position).toBe('fixed');

    controls!.setBodyScrollLock(false, parent);
    controls!.setBodyScrollLock(false, child);
    flushFrames();
    expect(document.body.style.position).toBe(originalPosition);
  } finally {
    controls!.setBodyScrollLock(false, parent);
    controls!.setBodyScrollLock(false, child);
    flushFrames();
    animationFrame.mockRestore();
    await screen.unmount();

    if (platform) {
      Object.defineProperty(navigator, 'platform', platform);
    } else {
      Reflect.deleteProperty(navigator, 'platform');
    }
  }
});
