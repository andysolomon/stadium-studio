import {defineConfig} from '@playwright/test'
import {glArgs,slow} from './scripts/gl.mjs'

// Set BASE_URL to test a running copy, such as the deployed site, in place of a local preview.
const remote=process.env.BASE_URL

export default defineConfig({
 testDir:'./e2e',timeout:90000*slow,expect:{timeout:14000*slow},fullyParallel:false,workers:1,
 use:{
 baseURL:remote??'http://127.0.0.1:4199',viewport:{width:1440,height:940},
 contextOptions:{reducedMotion:'reduce'},colorScheme:'light',acceptDownloads:true,actionTimeout:18000*slow,
 screenshot:'only-on-failure',trace:'retain-on-failure',
 },
 reporter:[['line']],
 projects:[
 {name:'chromium',use:{browserName:'chromium',launchOptions:{args:glArgs}}},
 // On Linux, WebKit waits for software-rendered frames even on machines with a GPU.
 {name:'webkit',testMatch:/.*(responsive|accessibility).*\.spec\.ts/,use:{
 browserName:'webkit',...(process.platform==='linux'?{actionTimeout:60000}:{}),
 }},
 ],
 webServer:remote?undefined:{command:'bun run preview --host 127.0.0.1 --port 4199 --strictPort',url:'http://127.0.0.1:4199/',reuseExistingServer:false,timeout:25000},
})
