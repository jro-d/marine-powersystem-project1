// The walk captures the mouse. Chrome may then take hold of the real cursor of the computer, even without a window, and disturb whoever works on it.
// So tests and scripts only pretend to capture it: the page sees the same, and the real request is never made.
import { test as base } from '@playwright/test';
import { pretendMouse } from './pretend-mouse.mjs';

export const test = base.extend({ context: async ({ context }, use) => { await context.addInitScript(pretendMouse); await use(context); } });
export { expect, type Page } from '@playwright/test';
