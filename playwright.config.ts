import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './scripts/qa',
  testMatch: '*.spec.ts',
  timeout: 90_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:5199',
    channel: 'chrome',
    headless: true, // never a window on the desktop; no-mouse.ts also keeps the walk from capturing the real cursor
    viewport: { width: 1500, height: 860 },
    launchOptions: {
      // Software WebGL (SwiftShader) saturates every CPU core, so only CI, which has no GPU, uses it.
      args: process.env.CI
        ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
        : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
    }
  },
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 5199 --strictPort',
    url: 'http://127.0.0.1:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});
