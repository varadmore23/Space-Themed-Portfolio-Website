import { defineConfig } from '@playwright/test';

/** `npm run build` first, then `npm test`. QA_URL points the suite at a server that is already running. */
const external = process.env.QA_URL;
export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: 45_000,
  expect: { timeout: 6_000 },
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: external ?? 'http://127.0.0.1:4190', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' },
  webServer: external ? undefined : {
    command: 'npx vite preview --port 4190 --strictPort --bypass-lock', url: 'http://127.0.0.1:4190', reuseExistingServer: true, timeout: 20_000,
  },
  projects: [
    { name: 'html', testMatch: /(pages|journeys|playlist|resilience)\.spec\.ts/, fullyParallel: true },
    // One GPU, one worker: parallel scenes would only measure each other.
    {
      name: 'gpu', fullyParallel: true, testMatch: /(cabin|opening)\.spec\.ts/, workers: 1, dependencies: ['html'],
      use: { channel: 'chromium', launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] } },
    },
  ],
});
