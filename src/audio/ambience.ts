import type {Visit} from '../render/visit'
import {changeVisit} from '../app/visit'
import {current,editorStore,notify} from '../app/store'

// Bundled locally, fetched and decoded only after a visitor asks for sound.
const beds=[new URL('./ground.mp3',import.meta.url),new URL('./terraces.mp3',import.meta.url)]

export function mix(v:Visit,attendance:number){
 const room=v.place==='club'||v.place==='balcony'&&['door','inside','walking','suite'].includes(v.mode),covered=room||v.place==='tunnel'
 const away=v.place==='overview'||v.place==='gate'
 const people=v.crowd?Math.sqrt(attendance):0
 return {
  air:room?.14:away?.35:.25,
  terraces:people*(room?.078:covered?.19:away?.12:.44),
  frequency:room?530:covered?1550:away?2600:13400,
 }
}

let playing:{close:()=>void}|undefined
export function stopSound(){playing?.close()}
export function toggleSound(){
 const e=current()
 if(!e.visit)return
 if(playing){changeVisit({sound:false});stopSound();return}
 try{
  const ctx=new AudioContext(),cancel=new AbortController()
  const filter=ctx.createBiquadFilter(),volume=beds.map(()=>ctx.createGain())
  filter.type='lowpass';filter.Q.value=.2;filter.connect(ctx.destination)
  for(const gain of volume){gain.gain.value=0;gain.connect(filter)}
  const refresh=()=>{
   const {visit,project}=current()
   if(!visit?.sound){stopSound();return}
   const {air,terraces,frequency}=mix(visit,project.crowd.enabled?project.crowd.attendance:.88)
   for(const [i,level] of [air,terraces].entries())volume[i].gain.setTargetAtTime(level,ctx.currentTime,.31)
   filter.frequency.setTargetAtTime(frequency,ctx.currentTime,.22)
  }
  const off=editorStore.subscribe((s,prev)=>{if(s.visit!==prev.visit)refresh()})
  const close=()=>{
   off();cancel.abort();playing=undefined
   void ctx.close().catch(()=>{})
  }
  playing={close}
  const fail=()=>{
   if(cancel.signal.aborted)return
   close();changeVisit({sound:false});notify('Stadium sound is unavailable. You can keep exploring.')
  }
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)void ctx.suspend().catch(fail)
   else void ctx.resume().catch(fail)
  },{signal:cancel.signal})
  window.addEventListener('pagehide',()=>changeVisit({sound:false}),{signal:cancel.signal})
  changeVisit({sound:true})
  void ctx.resume().catch(fail)
  void Promise.all(beds.map(async(url,i)=>{
   const response=await fetch(url,{signal:cancel.signal})
   if(!response.ok)throw new Error('Missing atmosphere')
   const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
   if(cancel.signal.aborted)return
   const src=ctx.createBufferSource()
   src.buffer=buffer;src.loop=true
   src.connect(volume[i]);src.start()
  })).catch(fail)
 }catch{stopSound();changeVisit({sound:false});notify('Stadium sound needs Web Audio.')}
}
