import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './scripts/qa',
  testMatch: '*.spec.ts',
  timeout: 90_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:5199',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1500, height: 860 },
    launchOptions: {
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist'
      ]
    }
  },
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 5199 --strictPort',
    url: 'http://127.0.0.1:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});
