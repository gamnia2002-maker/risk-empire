import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { environment: 'node', include: ['tests/v12bEngine.test.ts', 'tests/{unit,integration,simulation,engine,persistence}/**/*.test.ts'] },
})
