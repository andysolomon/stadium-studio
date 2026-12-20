import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins:[react()],
  base: './',
  build:{target:'es2022'},
  // A few layout tests take seconds, and longer on a loaded machine or a CI runner.
  test:{include:['src/**/*.test.ts'],environment:'node',testTimeout:30000}
})

