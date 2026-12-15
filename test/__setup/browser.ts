import { afterEach } from 'vitest';
import { cleanup } from 'vitest-browser-react';

const initialURL = window.location.href;

afterEach(async () => {
  await cleanup();
  window.history.replaceState({}, '', initialURL);
});
