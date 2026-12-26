import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5173/risk-empire/'
const desktop = { width: 1440, height: 900 }

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL },
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --strictPort', url: baseURL },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', viewport: desktop } },
    { name: 'webkit', use: { browserName: 'webkit', viewport: desktop } },
    ...[{ width: 390, height: 844 }, { width: 375, height: 667 }].map(viewport => ({
      name: 'mobile-' + viewport.width,
      use: { browserName: 'webkit' as const, viewport, isMobile: true, hasTouch: true },
    })),
  ],
})
