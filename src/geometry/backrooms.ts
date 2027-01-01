/** The small rooms behind doors on a concourse: kitchens and stores, first aid, and toilets that are a room each. */
import type {Bay} from '../engine/circulation'
import {room} from './food'
import type {Frame,Pens} from './interiors'
import {cabinsOf,openings,real,type Opening} from './openings'
import {shade,type Tone} from './surface'
import type {Detail} from './types'

const steelTone='#aab1b5',pale='#c9ced1',ink='#22282c',cool='#eaf3f5'
/** A front wall with its doorways left open: `face` finishes each length of it, and a frame goes round every opening. */
export function doorWall(f:Frame,pen:Pens,list:Opening[],h:number,tone:Tone,trim:Tone,face:(a:number,b:number)=>void){
 const w=f.width
 let from=-w/2
 // One length of wall before each doorway, and one after the last.
 for(let i=0;i<=list.length;i++){
  const o=i<list.length?list[i]:undefined
  const to=o?o.at-o.wide/2:w/2
  if(to-from>.01){f.partition(pen,from,to,.1,0,.2,h,tone);face(from,to)}
  if(!o)break
  from=o.at+o.wide/2
  f.partition(pen,to,from,.1,o.high,.2,h-o.high,tone)
  // Its door is shut until someone comes, so the light stays in the room.
  pen.lights?.partition(f.point(to,.1,0),f.point(from,.1,0),o.high)
  for(const side of [-1,1])f.box(pen.s,o.at+side*(o.wide/2+.03),.09,0,.1,.28,o.high+.06,trim)
  f.run(pen.s,o.at-o.wide/2-.08,o.at+o.wide/2+.08,.09,o.high-.02,.28,.08,trim)
 }
}
/** Shelves on a frame, with what is kept on them. */
function shelves(f:Frame,{s,steel}:Pens,u:number,v:number,long:number,deep:number,high:number,tones:Tone[],along:boolean){
 const g=f.rigid(u,v),put=(x:number,out:number,y:number,dx:number,dz:number,dy:number,tone:Tone,on=s)=>along?g.box(on,u+x,v+out,y,dx,dz,dy,tone):g.box(on,u+out,v+x,y,dz,dx,dy,tone)
 for(const x of [-long/2,long/2])put(x,0,.015,.04,deep,high,pale,steel)
 const levels=Math.max(2,Math.floor(high/.55))
 for(let r=0;r<levels;r++){
  const y=.18+r*(high-.2)/levels
  put(0,0,y,long,deep,.03,pale,steel)
  const n=Math.max(1,Math.floor(long/.62))
  for(let i=0;i<n;i++)if((i*7+r*3)%5)put(-long/2+long*(i+.5)/n,0,y+.03,Math.min(.5,long/n-.08),deep-.1,.22+.06*((i+r)%3),tones[(i+2*r)%tones.length])
 }
}
/** Rooms the public is not meant to need, and can look into all the same: a kitchen, a cold room for beer, or a store. */
export function service(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,kitchen=bay.kind==='kitchen',cellar=bay.kind==='cellar',list=openings(f,bay,h,undefined,q),door=list[0],half=door.wide/2
 room(f,pen,d,h,kitchen?'tile':'paint',cellar?'#dfe5e7':kitchen?'#eceae3':'#d9d7d0',kitchen?'#7c8183':'#8a8f91','slab','#e9e8e3')
 doorWall(f,pen,list,h,'#a9aca8','#5d666b',(a,b)=>f.run(s,a,b,-.015,0,.03,1.15,'#8f9391'))
 f.sign(pen,'staff',half+.9,-.035,1.5,.2,w/2-half-.3)
 if(kitchen)for(const side of [-1,1])if(w>door.wide+4)f.run(steel,side>0?half+.6:-w/2+.6,side>0?w/2-.6:-half-.6,-.03,h-.9,.06,.5,'#565d62')
 for(const u of f.along(Math.max(1,Math.round(w/4)))){f.lamp(pen,u,d*.5,h-.35,5,.6,cellar?'#e6f1ff':'#fff6e6');f.box(glow,u,d*.5,h-.18,1.3,.16,.02,'#fbfbf4')}
 if(!q)return
 const side=w/2-.55
 if(kitchen){
  // The range along the back under its hood, and tables to work at with an aisle up the middle.
  f.run(steel,-w/2+.5,w/2-.5,d-.65,.015,.8,.88,steelTone);f.run(steel,-w/2+.5,w/2-.5,d-.65,.895,.84,.04,pale)
  if(h>2.4){f.run(steel,-w/2+.5,w/2-.5,d-.7,h-.72,1,.5,'#b9bfc2');f.run(glow,-w/2+.8,w/2-.8,d-.7,h-.74,.4,.02,'#fff0cf')}
  for(const [i,u] of f.along(Math.max(1,Math.floor((w-1.4)/1.5)),.7).entries()){
   if(i%3===2){f.box(s,u,d-.68,.935,.9,.5,.05,ink);f.box(steel,u-.2,d-.68,.985,.3,.3,.22,pale);f.box(steel,u+.22,d-.68,.985,.26,.26,.16,pale)}
   else{f.box(s,u,d-.68,.935,1,.6,.03,ink);for(const x of [-.25,.25])f.box(glow,u+x,d-.68,.966,.24,.24,.01,'#ff7a35')}
  }
  for(let v=2.5;v<d-2;v+=2)for(const way of [-1,1]){
   const a=way<0?-w/2+1.1:.85,b=way<0?-.85:w/2-1.1
   if(b-a<1)continue
   f.run(steel,a,b,v,.86,.8,.05,pale);f.run(steel,a+.05,b-.05,v,.3,.7,.03,steelTone)
   for(let u=a+.06;u<b+.3;u+=Math.max(1.2,(b-a-.12)/Math.max(1,Math.round((b-a)/1.9))))for(const x of [-.34,.34])f.box(steel,Math.min(u,b-.06),v+x,.015,.05,.05,.85,steelTone)
   if(q>1)for(let u=a+.5,i=0;u<b-.3;u+=.8,i++)f.box(s,u,v,.91,.42,.3,i%3?.05:.14,['#e9e2d0','#c94f3a','#6f9a4b','#e0b15a'][i%4])
  }
 }else{
  if(cellar){
   // Kegs two high along the back wall, and the cooler that keeps them cold.
   const n=Math.min(40,Math.max(2,Math.floor((w-1)/.5)))
   for(const [i,u] of f.along(n,.5).entries())for(let r=0;r<2;r++)if(!r||i%4!==3){const y=.02+r*.62;steel.rod(f.point(u,d-.55,y),f.point(u,d-.55,y+.56),.2,pale,10);f.box(s,u,d-.55,y+.24,.402,.402,.08,['#b3372b','#2b5c8a','#3f7a4a'][i%3])}
   if(h>2.3)for(const u of f.along(Math.max(1,Math.round(w/6)))){f.box(steel,u,d-.5,h-.62,1.6,.55,.42,'#dfe3e4');for(const x of [-.4,.4])f.box(s,u+x,d-.79,h-.56,.3,.02,.3,ink)}
  }else shelves(f,pen,0,d-.5,Math.min(3,w-1.4),.5,Math.min(1.9,h-.4),['#e9e2d0','#c9a06a','#dfe7ea'],true)
  // Racks down the sides, clear of the way in.
  const long=Math.min(3,d-2.4)
  if(long>.9&&w>3.4)for(const way of [-1,1])shelves(f,pen,way*side,1+long/2,long,.5,Math.min(1.9,h-.4),cellar?['#c9a06a','#8a6a45','#3f7a4a']:['#ffffff','#dfe7ea','#c9a06a'],false)
 }
}
/** A lavatory with its cistern on the wall behind it. */
export function pan(f:Frame,{s,steel}:Pens,u:number,back:number){
 const v=back-.36,g=f.rigid(u,v)
 g.box(s,u,v-.02,.015,.24,.4,.36,'#f4f5f3');g.box(s,u,v-.05,.375,.38,.5,.05,'#ffffff');g.box(s,u,v+.26,.42,.42,.18,.4,'#f4f5f3');g.box(steel,u,v+.24,.825,.08,.06,.012,pale)
}
function basin(f:Frame,{s,steel,glow}:Pens,u:number,v:number,side:number,wide=.42){
 // Against a side wall, with its mirror over it.
 const g=f.rigid(u,v)
 g.box(s,u,v,.7,wide,.5,.14,'#ffffff');g.box(s,u+side*(wide/2-.1),v,.015,.16,.16,.69,'#f4f5f3');g.box(steel,u+side*(wide/2-.07),v,.84,.05,.04,.14,pale);g.box(glow,u+side*(wide/2-.01),v,1.15,.02,.5,.7,cool)
}
/** Single rooms that open straight off the concourse: accessible toilets, Changing Places and first aid. */
export function cabins(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,tile:Tone){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,aid=bay.kind==='firstAid',{n}=cabinsOf(bay),changing=bay.kind==='changingPlaces'
 const wall=aid?'#e9ece8':tile,sign=aid?'#1f8552':'#2456a0',id=aid?'aid':'accessible',list=openings(f,bay,h,undefined,q),each=w/n,scale=real(f,d/2)
 room(f,pen,d,h,aid?'paint':'tile',aid?'#eef1ec':'#e3e8e6',aid?'#9fb0aa':'#9aa3a5','slab','#f1f2ee')
 doorWall(f,pen,list,h,wall,aid?'#1f6a45':'#33424f',(a,b)=>{f.run(s,a,b,-.015,0,.03,1.15,shade(sign,1.05));f.run(s,a,b,-.02,1.15,.04,.07,shade(sign,.7))})
 if(!f.sign(pen,id,0,-.012,2.22,Math.min(.34,h-2.3),w-.4))f.run(s,-w/2,w/2,-.02,2.2,.05,.3,sign)
 // A wall between one room and the next, and a lamp in each.
 for(let i=1;i<n;i++){const u=-w/2+each*i,g=f.rigid(u,d/2);g.box(s,u,d/2+.05,0,.1,d-.3,h-.15,wall);pen.lights?.partition(f.point(u,.2,0),f.point(u,d-.2,0),h)}
 for(const [i,o] of list.entries()){
  const u=-w/2+each*(i+.5),left=u-each*scale/2+.1,right=u+each*scale/2-.1,back=d-.24
  f.lamp(pen,u,d*.5,h-.35,3.6,.6,'#fbfbf4');f.box(glow,u,d*.5,h-.18,.6,.3,.02,'#fbfbf4')
  const beside=o.wide/2
  if(!f.sign(pen,'mark:'+id,o.at+beside+.36,-.035,1.38,.44)){
   if(aid){f.box(glow,o.at+beside+.6,-.04,1.5,.6,.05,.2,sign);f.box(glow,o.at+beside+.6,-.04,1.3,.2,.05,.6,sign)}
   else f.box(glow,o.at+beside+.35,-.04,1.45,changing?.6:.32,.05,.32,sign)
  }
  if(!q)continue
  if(aid){
   // Couches with a screen between, a desk, and a cabinet on the wall.
   if(d<3.6){const x=u+(w>4?w/4:0);f.box(s,x,d-.6,.5,Math.min(1.9,w-.6),.7,.12,'#2f7d5c');f.box(s,x+Math.min(.7,w/2-.6),d-.6,.62,.34,.5,.08,'#ffffff');for(const z of [-.7,.7])f.box(steel,x+z*Math.min(1,w/2.6),d-.6,.015,.05,.6,.49,pale)}
   else for(const x of f.along(Math.max(1,Math.min(4,Math.floor(w/2.6))),.3)){
    const g=f.rigid(x,d-1.3);g.box(s,x,d-1.3,.5,.7,1.9,.12,'#2f7d5c');g.box(s,x,d-.55,.62,.5,.34,.08,'#ffffff');for(const z of [-.75,.75])g.box(steel,x,d-1.3+z,.015,.6,.05,.49,pale)
    g.box(s,x+.9,d-1.2,.3,.03,1.7,1.5,'#cfe3da');for(const z of [-.85,.85])g.box(steel,x+.9,d-1.2+z,.015,.04,.04,1.85,pale)
   }
   if(w>4.4){const x=w/2-.6;f.box(s,x,1.7,.72,.7,1.5,.04,'#e9e6df');for(const z of [-.65,.65])f.box(steel,x,1.7+z,.015,.6,.05,.705,steelTone);f.box(s,x+.1,1.7,.76,.06,.5,.34,ink);f.box(s,-w/2+.38,1.8,.015,.36,1.4,1.7,'#f4f6f3');f.box(s,-w/2+.57,1.8,.9,.01,.34,.1,'#1f8552');f.box(s,-w/2+.57,1.8,.78,.01,.1,.34,'#1f8552')}
   continue
  }
  const at=left+.3,r=f.rigid(u,.1)
  pan(r,pen,at,back)
  // Rails either side, and a cord within reach.
  r.box(steel,left+.05,back-.5,.7,.035,.6,.035,ink);if(each*scale>1.55)r.box(steel,at+.34,back-.4,.7,.035,.6,.035,ink)
  // The basin is narrower where the room is, and never in line with the door.
  const bowl=Math.min(.42,right-o.at-.32);if(bowl>.28)basin(r,pen,right-.01-bowl/2,Math.max(.95,Math.min(back-.4,d*.6)),1,bowl)
  if(changing){const x=right-.45;if(each>2.6&&d>3){r.box(s,x,back-1,.5,.75,1.8,.1,'#3d6488');for(const z of [-.7,.7])r.box(steel,x,back-1+z,.015,.5,.05,.49,pale)}f.box(steel,u,d*.5,h-.26,each-.5,.08,.07,pale);f.box(s,u,d*.5,h-.42,.3,.16,.16,ink)}
 }
}
