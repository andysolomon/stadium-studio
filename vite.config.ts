import { defineConfig } from 'vitest/config'
export default defineConfig({
  base: './',
  build:{target:'es2022'},
  // A few layout tests take seconds, and longer on a loaded machine or a CI runner.
  test:{include:['src/**/*.test.ts'],environment:'node',testTimeout:30000}
})

