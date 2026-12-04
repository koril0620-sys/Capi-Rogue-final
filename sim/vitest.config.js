import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['sim/**/*.sim.js'],
    environment: 'node',
    testTimeout: 600000,
  },
})
