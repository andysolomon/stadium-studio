import {defineConfig} from '@playwright/test'
import {glArgs} from './scripts/gl.mjs'

export default defineConfig({
 testDir:'./e2e',timeout:90000,expect:{timeout:14000},fullyParallel:false,workers:1,
 use:{
 baseURL:'http://127.0.0.1:4199',viewport:{width:1440,height:940},
 contextOptions:{reducedMotion:'reduce'},colorScheme:'light',acceptDownloads:true,actionTimeout:18000,
 screenshot:'only-on-failure',trace:'retain-on-failure',
 },
 reporter:[['line']],
 projects:[
 {name:'chromium',use:{browserName:'chromium',launchOptions:{args:glArgs}}},
 {name:'webkit',testMatch:/.*(responsive|accessibility).*\.spec\.ts/,use:{browserName:'webkit'}},
 ],
 webServer:{command:'bun run preview --host 127.0.0.1 --port 4199 --strictPort',url:'http://127.0.0.1:4199/',reuseExistingServer:false,timeout:25000},
})
