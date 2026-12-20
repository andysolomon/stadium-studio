import {defineConfig} from 'vitest/config'
export default defineConfig({root:new URL('../..',import.meta.url).pathname,test:{include:['verification/locks/locks.test.ts'],environment:'node',testTimeout:3_600_000}})
