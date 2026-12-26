/* Browser tests (npm run test:browser). Two projects on the same real app, served by scripts/serve.py:
   component: one view or widget rendered on its own from fixed state (tests/browser/component/)
   e2e:       whole user flows through the UI (tests/browser/e2e/)
   The date is frozen (16 Dec 2026, Lisbon time) and every test starts from its own seeded data, see fixtures.js. */
import { defineConfig, devices } from '@playwright/test';

const PORT = 8790;
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

export default defineConfig({
  testDir: 'tests/browser',
  timeout: 60_000,   // the full-practice test takes 20 s and more on a busy computer
  fullyParallel: true,
  workers: process.env.CI ? undefined : 4,   // more browsers at once stall page loads on a laptop
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    timezoneId: 'Europe/Lisbon',
    locale: 'en-GB',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome']
  },
  projects: [
    { name: 'component', testDir: 'tests/browser/component' },
    { name: 'e2e', testDir: 'tests/browser/e2e' }
  ],
  webServer: {
    command: `${python} scripts/serve.py ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    env: { ASGARD_LOCAL_DIR: 'test-results/local' },   // never the real local/progress.json
    stderr: process.env.CI ? 'pipe' : 'ignore'         // the server's request log: only in the pipeline
  }
});
