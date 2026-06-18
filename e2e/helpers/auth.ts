/**
 * e2e/helpers/auth.ts
 * ──────────────────────────────────────────────────
 * Browser-level auth helper.
 * Injects the same localStorage keys that AuthContext.getInitialUser() reads,
 * so the app boots into an authenticated state without driving the login UI.
 */

import { BrowserContext } from '@playwright/test';
import type { TestUser } from './api';

/**
 * Inject auth state into a BrowserContext's localStorage.
 * Must be called BEFORE navigating to the app (or call page.reload() after).
 *
 * How it works:
 *  1. Opens a blank page on the app origin (to bind localStorage to that origin)
 *  2. Sets all the keys AuthContext expects
 *  3. Closes the bootstrap page
 */
export async function injectAuth(context: BrowserContext, user: TestUser): Promise<void> {
  const page = await context.newPage();
  await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded' });

  await page.evaluate((u) => {
    localStorage.setItem('token', u.token);
    localStorage.setItem('userRole', u.role);
    localStorage.setItem('userId', u.userId);
    localStorage.setItem('userName', `${u.firstName} ${u.lastName}`);
    localStorage.setItem('userFirstName', u.firstName);
    localStorage.setItem('userLastName', u.lastName);
  }, user);

  await page.close();
}
