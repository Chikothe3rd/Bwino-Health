import { defineConfig } from '@playwright/test';

/**
 * Playwright Configuration for Bwino Health E2E Tests
 * ────────────────────────────────────────────────────
 * - Uses Chromium with fake media streams (WebRTC without a real camera)
 * - Expects backend on :3000 and frontend on :5173
 * - Tests live in the `e2e/` directory
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,           // Tests share socket state — run sequentially
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,                     // Single worker — two browser contexts coordinate inside each test
  reporter: [['html', { open: 'never' }], ['list']],

  timeout: 60_000,                // 60s per test — socket handshakes need breathing room
  expect: { timeout: 15_000 },    // 15s for assertions (wait for socket broadcasts)

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
  },

  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: {
          args: [
            '--use-fake-device-for-media-stream',   // Fake camera/mic for WebRTC
            '--use-fake-ui-for-media-stream',        // Auto-grant media permissions
            '--disable-web-security',                // Allow cross-origin socket
          ],
        },
        permissions: ['camera', 'microphone'],
      },
    },
  ],
});
