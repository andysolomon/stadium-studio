/**
 * Stadium Studio on Cloudflare, as an Alchemy stack: one assets-only Worker serving `dist/`.
 * There is no server code. Response headers are in public/_headers.
 *
 *   bun run plan       show what would change
 *   bun run deploy     build, then deploy to https://stadium-studio.<account-subdomain>.workers.dev
 *
 * Account-level setup (profiles, shared state) is in andysolomon/platform.
 */
import * as Cloudflare from '@alchemy.run/cloudflare'
import * as Alchemy from 'alchemy'
import * as Effect from 'effect/Effect'

// andysolomon/platform catalog/accounts.ts. Also hosts the shared Alchemy state store.
const accountId = 'c0457f4f00b91d97692833320c5d21eb'

export default Alchemy.Stack(
 'StadiumStudio',
 {providers:Cloudflare.providers(),state:Cloudflare.state({accountId})},
 Effect.gen(function*(){
 const stage=yield* Alchemy.Stage
 const site=yield* Cloudflare.Website.StaticSite('Site',{
 // Saved projects live in the browser under this origin. Renaming the Worker strands them.
 ...(stage==='prod'?{name:'stadium-studio'}:{}),
 command:'bun run build',
 outdir:'dist',
 compatibility:{date:'2026-10-01'},
 })
 return {url:site.url}
 }),
)
