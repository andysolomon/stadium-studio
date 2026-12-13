import {Color,type BufferGeometry} from 'three'
import {randomAt,type Project} from '../model/project'
import {occupied,seatSeed,type SeatTable} from '../engine/artwork'
import type {Deck} from '../engine/layout'
import {Surface,V,shade,add} from './surface'
import type {Detail} from './types'

/** The front of every chair is +Z. Keep the pivot on the tread. */
export function chair(style:Project['seating']['style'],q:Detail):BufferGeometry{
 const s=new Surface()
 const club=style==='Club',premium=club||style==='Padded',fold=style==='Folding'
 const bench=style==='Bench',terrace=style==='Terrace'
 const w=bench?.249:premium?.224:.218,h=club?1.04:premium?.96:fold?.87:.84,pan=.445
 const c=0xffffff,shadePan=shade('#ffffff',.79),frame='#84888d'
 if(terrace){
 s.quad(V(-.25,.8,-.23),V(.25,.8,-.23),V(.25,.9,-.23),V(-.25,.9,-.23),c)
 if(q)s.beam(V(0,0,-.23),V(0,.85,-.23),.05,.06,frame)
 return s.finish()
 }
 const front=bench?.13:fold?.157:.208
 if(q===2){
 s.box(V(0,pan-.045,(front-.17)/2),w*2,.09,front+.17,c)
 s.box(V(0,.2,-.11),.07,.4,.08,frame)
 s.box(V(0,.03,-.11),.16,.06,.2,frame)
 if(!bench){
 s.beam(V(0,pan,-.15),V(0,h-.055,-.235),w*2,premium?.11:.06,c)
 s.beam(V(0,h-.05,-.235),V(0,h,-.23),w*1.78,.07,c)
 if(premium||fold)for(const x of [-w,w]){
 s.beam(V(x,.42,-.12),V(x,.65,-.12),.022,.048,frame)
 s.box(V(x,.65,.015),.036,.045,.32,shadePan)
 }
 }
 }else{
 s.quad(V(-w,pan,-.18),V(-w,pan,front),V(w,pan,front),V(w,pan,-.18),shadePan)
 if(q)s.quad(V(-w,pan-.065,front),V(w,pan-.065,front),V(w,pan,front),V(-w,pan,front),c)
 if(!bench){
 s.quad(V(-w,pan-.09,-.14),V(w,pan-.09,-.14),V(w*.92,h,-.225),V(-w*.92,h,-.225),c)
 if(q){
 s.quad(V(-w*.92,h,-.225),V(w*.92,h,-.225),V(w*.95,h-.06,-.267),V(-w*.95,h-.06,-.267),c)
 s.quad(V(-.045,0,-.13),V(.045,0,-.13),V(.045,.42,-.13),V(-.045,.42,-.13),frame)
 }
 }else if(q)s.quad(V(-.06,0,0),V(.06,0,0),V(.06,.44,0),V(-.06,.44,0),frame)
 }
 return s.finish()
}
function spectator(q:Detail,variation:number){
 const s=new Surface(),white='#ffffff',pants='#6f7884'
 const x=variation===1?.04:-.025
 if(q===0){
 s.quad(V(-.19,.43,.04),V(.2,.43,.04),V(.17,1.01,-.035),V(-.18,1.01,-.035),white)
 s.quad(V(-.104+x,1,0),V(.104+x,1,0),V(.085+x,1.24,0),V(-.085+x,1.24,0),white)
 }else{
 const a=V(0,.5,0),b=V(x,.98,.03)
 s.beam(a,b,.342,.22,white)
 const top=V(x*1.5,1.235,.06)
 if(q===2)s.rod(V(x*1.5,1,.06),top,.113,white,6,.098)
 else s.box(V(x,1.1,.05),.183,.234,.19,white)
 for(const side of [-1,1]){
 s.beam(V(.081*side,.505,.02),V(.096*side,.49,.247),.126,.139,pants)
 if(q===2){
 const shoulder=add(b,V(.154*side,-.042,0))
 s.beam(shoulder,add(shoulder,V(.03*side,variation===1?.31:-.22,.14)),.092,.103,white)
 s.beam(V(.096*side,.49,.247),V(.094*side,.05,.27),.106,.117,pants)
 }
 }
 }
 return s.finish()
}
let spectatorCache=new Map<string,BufferGeometry>()
export function spectatorModel(q:Detail,variant:number){
 const k=`${q}.${variant}`
 let g=spectatorCache.get(k)
 if(!g){g=spectator(q,variant);spectatorCache.set(k,g)}
 return g
}
export function releaseSpectators(){spectatorCache.forEach(g=>g.dispose());spectatorCache=new Map()}
export type Instances={matrices:Float32Array;colors:Float32Array}
export function audience(p:Project,d:Deck,table:SeatTable,q:Detail){
 const c=p.crowd,seed=c.seed+seatSeed(d)
 const club=new Color(p.seating.pattern.primary),away=new Color(p.seating.pattern.secondary)
 const color=new Color(),clothes=['#c8cdd4','#364051','#9e6d56','#d3b691','#c2af9a','#f7f8f1','#8a796a','#545c5d','#88737c','#415666']
 const poses=q>0?2:1
 const counts=new Array<number>(poses).fill(0)
 const visible=(i:number)=>q>0||i%2===0
 function pose(i:number){return q&&randomAt(seed+32,i)<.31?1:0}
 for(let i=0;i<table.count;i++)if(visible(i)&&occupied(c,d,i))counts[pose(i)]++
 const buckets:Instances[]=counts.map(n=>({matrices:new Float32Array(n*16),colors:new Float32Array(n*3)}))
 counts.fill(0)
 const accessories=new Surface()
 for(let i=0;i<table.count;i++){
 if(!visible(i)||!occupied(c,d,i))continue
 const m=i*16,v=pose(i),j=counts[v]++,{matrices,colors}=buckets[v]
 matrices.set(table.matrices.subarray(m,m+16),j*16)
 const standing=randomAt(seed+53,i)<c.standing
 matrices[j*16+5]=(standing?1.36:1)+c.variation*.16*(randomAt(seed+58,i)-.5)
 const team=randomAt(seed+56,i)
 color.set(clothes[Math.floor(randomAt(seed+1,i)*clothes.length)])
 if(team<c.home)color.lerp(club,c.intensity)
 else if(team<c.home+c.away)color.lerp(away,c.intensity)
 color.multiplyScalar(1+c.variation*(randomAt(seed+9,i)-.5))
 color.toArray(colors,j*3)
 if(!q)continue
 const r=randomAt(seed+55,i),j16=j*16
 if((c.flags&&r<.0018)||(c.scarves&&v&&r<.028)){
 const a=V(matrices[j16+12],matrices[j16+13]+(standing?1.72:1.36),matrices[j16+14])
 const paint=team<c.home?club:away
 if(c.flags&&r<.0018){
 accessories.beam(add(a,V(0,-.5)),add(a,V(0,1.48)),.026,.026,'#bbb8ae')
 accessories.quad(add(a,V(0,.76)),add(a,V(.95,.87,.28)),add(a,V(.95,1.51,.29)),add(a,V(0,1.48)),paint)
 }else{
 accessories.box(a,.71,.105,.042,paint,Math.atan2(matrices[j16+8],matrices[j16+10]))
 }
 }
 }
 return{buckets,accessories}
}

