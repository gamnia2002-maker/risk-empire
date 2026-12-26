import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { environment: 'node', include: ['tests/{unit,integration,simulation}/**/*.test.ts'] },
})
