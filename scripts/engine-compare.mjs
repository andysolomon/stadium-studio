// With the development server on 5189, solve every preset in Chromium and WebKit and compare the concourse rooms and frames.
import {chromium,webkit} from '@playwright/test'
const dump=async kind=>{
 const browser=await kind.launch()
 try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:5189/scripts/walk.html')
  return await page.evaluate(async()=>{
   const {makePreset,templates}=await import('/src/model/presets.ts')
   const {solve}=await import('/src/engine/layout.ts')
   const {frames}=await import('/src/geometry/structure.ts')
   return templates.map((_,i)=>{const p=makePreset(i),l=solve(p);return {name:p.name,main:l.interiors?.main,
    rooms:Object.fromEntries(Object.entries(l.walks).map(([k,w])=>[k,w.bays.map(b=>[b.kind,b.band,b.from,b.to])])),
    frames:Object.fromEntries(l.decks.map(d=>[d.key,frames(l,p,d).at]))}})
  })
 }finally{await browser.close()}
}
const [a,b]=[await dump(chromium),await dump(webkit)]
let presets=0,rooms=0,frames=0,mains=0
const near=(x,y)=>Math.abs(x-y)<1e-6
for(const [i,x] of a.entries()){
 const y=b[i];let bad=false
 if(x.main!==y.main){mains++;bad=true}
 for(const k of Object.keys(x.rooms)){const p=x.rooms[k],q=y.rooms[k];if(p.length!==q.length||p.some((r,j)=>r[0]!==q[j][0]||r[1]!==q[j][1]||!near(r[2],q[j][2])||!near(r[3],q[j][3]))){rooms++;bad=true}}
 for(const k of Object.keys(x.frames)){const p=x.frames[k],q=y.frames[k];if(p.length!==q.length||p.some((v,j)=>!near(v,q[j]))){frames++;bad=true}}
 if(bad){presets++;console.log('differs',i,x.name)}
}
console.log(JSON.stringify({presets,levels:rooms,frameRows:frames,mainStands:mains}))
