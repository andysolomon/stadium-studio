// Replan the saved IA-07 shots at the original stop times. Keep original world poses for fixed replay.
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {solve} from '../src/engine/layout'
import {makePreset} from '../src/model/presets'
import {presetPose} from '../src/render/cameras'
import {tourPose,visitApproach} from '../src/render/tour'
import {planTours} from '../src/render/tours'

const inputs='docs/interior-architecture/tour-views',output='.source/tours/replanned'
for(const group of await readdir(inputs)){
 await mkdir(output+'/'+group,{recursive:true})
 for(const file of await readdir(inputs+'/'+group)){
  const manifest=JSON.parse(await readFile(inputs+'/'+group+'/'+file,'utf8'))
  const p=makePreset(manifest.preset),l=solve(p),aspect=manifest.w/manifest.h
  if(p.seed!==manifest.seed||p.name!==manifest.load.name)throw Error('Changed preset '+file)
  const stops=planTours(p,l).flatMap(t=>t.stops),approach=visitApproach(p,l)
  manifest.shots=manifest.shots.map(({label}:{label:string})=>{
   const [id,t]=label.split(' ')
   const stop=id==='concourse'?approach?.concourse:id==='tunnel'?approach?.tunnel:stops.find(s=>s.id===id)
   if(id!=='Aerial'&&(!stop||!Number.isFinite(Number(t))))throw Error('Missing shot '+file+' '+label)
   const {position,target,fov}=id==='Aerial'?presetPose('Aerial',p,l,aspect):tourPose(stop!,Number(t),aspect)
   return {label,position:position.toArray(),target:target.toArray(),fov}
  })
  await writeFile(output+'/'+group+'/'+file,JSON.stringify(manifest,null,2)+'\n')
 }
}
