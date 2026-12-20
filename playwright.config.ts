import { defineConfig } from '@playwright/test'

const target = process.env.AUDIOTRIM_URL
export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  timeout: 60000,
  expect: { timeout: 15000 },
  use: {
    baseURL: target || 'http://127.0.0.1:4173',
    channel: process.env.BROWSER_CHANNEL,
    acceptDownloads: true,
  },
  webServer: target
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
        url: 'http://127.0.0.1:4173',
      },
})
