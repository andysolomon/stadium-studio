import {defineConfig} from 'vitest/config'
export default defineConfig({root:new URL('../..',import.meta.url).pathname,test:{include:['verification/saving/replay.test.ts'],environment:'node'}})
