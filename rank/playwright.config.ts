import { defineConfig } from '@playwright/test'
import { analyticsLaunchOptions } from './tests/isolate-analytics'
import { seenVisitNotices } from './tests/visit-notice-state'

const baseURL = (process.env.BROWSE_TEST_BASE || 'http://127.0.0.1:4173/bltbSch_201.github.io/rank/').replace(/\/?$/, '/')

export default defineConfig({
  testDir: './tests/browser', timeout: 60000, workers: 1,
  use: {
    channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', launchOptions: analyticsLaunchOptions,
    headless: true, viewport: { width: 1440, height: 1100 },
    storageState: seenVisitNotices([baseURL, 'http://127.0.0.1:4174/', 'http://127.0.0.1:4175/']),
  },
  webServer: [
    { command: 'node tests/serve-fixture.mjs --empty', url: 'http://127.0.0.1:4175/bltbSch_201.github.io/rank/', reuseExistingServer: !process.env.CI },
    { command: 'node tests/serve-site.mjs', url: baseURL, reuseExistingServer: !process.env.CI, timeout: 180000 },
    { command: 'node tests/serve-fixture.mjs', url: 'http://127.0.0.1:4174/bltbSch_201.github.io/rank/', reuseExistingServer: !process.env.CI },
  ],
})
