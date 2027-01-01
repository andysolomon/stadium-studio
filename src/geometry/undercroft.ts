/**
 * The event level of an arena: the passages in from the corners of the field, the corridor that runs all the way round
 * under the seats, and the rooms off it, each furnished for what it is. src/engine/undercroft.ts says where they are.
 */
import {planUndercroft,type CroftRoom,type Undercroft} from '../engine/undercroft'
import {paintCanvas} from './canvas'
import {box,furnish,trimOf,where,words,type Hall,type Pens,type Spot} from './room-kit'
import {Cladding,skinSize,type Skin} from './skins'
import {Parts,type Context,type Part} from './types'
import {Lights,Surface,Sweep,V,add,diff,length,mul,up,type Tone,type V as Vec} from './surface'

const pale='#dcdad3',dado='#4a4e55',line='#f0b32a',thick=.09
type Opening={from:number;to:number;/** Where it starts, over the floor, and stops. */foot?:number;top:number}
/** A line on the floor, `n` metres long, with the way its front faces. */
type Line={long:number;at:(u:number)=>{p:Vec;n:Vec}}
/** One face of a wall, `off` in front of its line, two-toned, with its openings left out. */
function face(pen:Pens,w:Line,off:number,back:boolean,h:number,skin:Skin,tones:readonly [Tone,Tone],split:number,openings:Opening[],stripe?:Tone){
 const on=pen.skins.get(skin),size=skinSize[skin],cuts=[0,w.long]
 for(let u=1.5;u<w.long-.4;u+=1.5)cuts.push(u)
 for(const o of openings)cuts.push(o.from,o.to)
 cuts.sort((a,b)=>a-b)
 const at=(u:number)=>{const q=w.at(u);return add(q.p,mul(q.n,back?-off:off))}
 const sheet=(u0:number,u1:number,y0:number,y1:number,tone:Tone)=>{
  if(y1-y0<.005)return
  const a=at(back?u1:u0),b=at(back?u0:u1)
  on.quad(up(a,y0),up(b,y0),up(b,y1),up(a,y1),tone,(back?-u1:u0)/size,y0/size,(back?-u0:u1)/size,y1/size)
 }
 for(let i=1;i<cuts.length;i++){
  const a=Math.max(0,cuts[i-1]),b=Math.min(w.long,cuts[i]),m=(a+b)/2
  if(b-a<.005)continue
  const hole=openings.find(o=>m>o.from&&m<o.to)
  for(const [y0,y1] of hole?[[0,hole.foot??0],[hole.top,h]]:[[0,h]]){
   sheet(a,b,y0,Math.min(y1,split),tones[0]);sheet(a,b,Math.max(y0,split),y1,tones[1])
   if(stripe&&y0<split&&y1>split){const p=at(a),q=at(b);for(const y of [split])pen.plain.quad(...(back?[q,p]:[p,q]).map((x,k)=>up(add(x,mul(w.at(k===(back?1:0)?a:b).n,back?-.006:.006)),y)) as [Vec,Vec],...(back?[p,q]:[q,p]).map((x,k)=>up(add(x,mul(w.at(k===(back?0:1)?a:b).n,back?-.006:.006)),y+.09)) as [Vec,Vec],stripe)}
  }
 }
}
/** The sides, the top and the foot of the openings in a wall, and what blocks light where there are none. */
function jambs(pen:Pens,w:Line,h:number,openings:Opening[],tone:Tone){
 const walls=[...openings].sort((a,b)=>a.from-b.from);let from=0
 const shadow=(a:number,b:number)=>{const n=Math.max(1,Math.ceil((b-a)/4));for(let i=0;i<n;i++)pen.lights.partition(w.at(a+(b-a)*i/n).p,w.at(a+(b-a)*(i+1)/n).p,h)}
 for(const o of walls){
  if(o.from>from)shadow(from,o.from)
  from=o.to
  const foot=o.foot??0
  for(const u of [o.from,o.to]){const q=w.at(u),k=w.at(u+(u===o.from?-.05:.05)).p;const t=diff(k,q.p),l=length(t)||1;pen.plain.prism(up(add(q.p,mul(t,.02/l)),(foot+o.top)/2),mul(t,.09/l),V(0,o.top-foot,0),mul(q.n,2*thick+.06),tone)}
  const a=w.at(o.from),b=w.at(o.to)
  pen.plain.beam(up(a.p,o.top+.02),up(b.p,o.top+.02),2*thick+.06,.09,tone)
  if(foot)pen.plain.beam(up(a.p,foot),up(b.p,foot),2*thick+.14,.07,tone)
 }
 if(from<w.long)shadow(from,w.long)
}
type Ctx={u:Undercroft;pen:Pens}
const cut=(u:Undercroft)=>{
 const at=(s:number,d:number)=>{const q=u.place(s,d);return{p:V(q.x,0,q.z),n:V(q.nx,0,q.nz)}}
 /** Metres at this depth for each metre of the corridor's middle. */
 const scale=(s:number,d:number)=>length(diff(at(s+.25,d).p,at(s-.25,d).p))/.5
 const ring=(d:number,a:number,b:number):Line=>({long:b-a,at:x=>at(a+x,d)})
 const spoke=(s:number,d0:number,d1:number):Line=>({long:d1-d0,at:x=>{const q=at(s,d0+x),t=diff(at(s+.05,d0+x).p,at(s-.05,d0+x).p);return{p:q.p,n:mul(t,1/(length(t)||1))}}})
 return{at,scale,ring,spoke}
}
/** A level sheet over part of the ring, `d0` to `d1` behind the front row. */
function plate({u,pen}:Ctx,skin:Skin,s0:number,s1:number,d0:number,d1:number,y:number,tone:Tone,down=false){
 const {at}=cut(u),n=Math.max(1,Math.ceil((s1-s0)/2)),on=pen.skins.floor(skin)
 for(let i=0;i<n;i++){
  const a=s0+(s1-s0)*i/n,b=s0+(s1-s0)*(i+1)/n,p=[at(a,d0).p,at(b,d0).p,at(b,d1).p,at(a,d1).p].map(x=>up(x,y))
  if(down)on.quad(p[3],p[2],p[1],p[0],tone);else on.quad(p[0],p[1],p[2],p[3],tone)
 }
}
function hallOf(u:Undercroft,r:CroftRoom):Hall{
 const {at,scale}=cut(u),out=r.side==='out',door=out?r.d0:r.d1,deep=r.d1-r.d0,into=out?1:-1,d=(v:number)=>door+into*v
 const facing=(p:Vec,n:Vec):Spot=>({p,n,t:V(n.z,0,-n.x)})
 const wide=(v:number)=>(r.to-r.from)*scale((r.from+r.to)/2,d(v))
 return{room:r,deep,wide,
  spot(f,v,turn=0){const q=at(r.from+(r.to-r.from)*f,d(v)),s=facing(q.p,mul(q.n,-into)),c=Math.cos(turn),k=Math.sin(turn);return turn?{p:s.p,t:V(s.t.x*c+s.n.x*k,0,s.t.z*c+s.n.z*k),n:V(s.n.x*c-s.t.x*k,0,s.n.z*c-s.t.z*k)}:s},
  along(wall,pitch,inset,clear=.4){
   const list:Spot[]=[],edge=thick+.01
   if(wall==='left'||wall==='right'){
    // The side walls follow the spokes, so a place on one is found across from it.
    const left=wall==='left',s=left?r.from:r.to,n=Math.floor((deep-2*clear)/pitch)
    for(let i=0;i<n;i++){
     const v=clear+(deep-2*clear)*(i+.5)/n,q=at(s,d(v)).p,o=at(s+(left?.05:-.05),d(v)).p,t=diff(o,q),k=mul(t,1/(length(t)||1))
     list.push(facing(add(q,mul(k,inset+edge)),k))
    }
    return list
   }
   const v=wall==='back'?deep-inset-edge:inset+edge,w=wide(v),n=Math.floor((w-2*clear)/pitch)
   for(let i=0;i<n;i++){
    const s=r.from+(r.to-r.from)*(clear+(w-2*clear)*(i+.5)/n)/w,q=at(s,d(v))
    if(wall==='front'&&r.doors.some(o=>Math.abs(s-o.at)<(o.width+pitch)/2+.3))continue
    list.push(facing(q.p,mul(q.n,wall==='back'?-into:into)))
   }
   return list
  }}
}
/** The names over the doors, and the picture on every screen, in one sheet. */
function atlas(names:string[]){
 const W=1024,row=64,ids=[...names,'screen'],cells:Record<string,readonly [number,number,number,number,number]>={},rows=Math.ceil(names.length/2)+4,H=rows*row
 for(const [i,id] of names.entries()){const x=i%2*W/2,y=Math.floor(i/2)*row,w=Math.min(W/2-8,24+id.replace('NAME ','').length*34);cells[id]=[(x+4)/W,1-(y+row-4)/H,(x+4+w)/W,1-(y+4)/H,w/(row-8)]}
 const top=H-4*row;cells[ids.at(-1)!]=[0,0,448/W,1-top/H,448/256]
 const map=paintCanvas(W,H,c=>{
  c.fillStyle='#17191d';c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle'
  for(const [i,id] of names.entries()){const q=cells[id],x=q[0]*W,w=(q[2]-q[0])*W,y=Math.floor(i/2)*row;c.fillStyle='#17191d';c.fillRect(x,y+4,w,row-8);c.fillStyle='#f4f1e8';c.font='800 42px Inter, sans-serif';c.fillText(id.replace('NAME ',''),x+w/2,y+row/2+2,w-16)}
  c.fillStyle='#1c3a5c';c.fillRect(0,top,448,256);c.fillStyle='#c68a4c';c.fillRect(40,top+70,368,130);c.strokeStyle='#f4f1e8';c.lineWidth=5;c.strokeRect(60,top+86,328,98);c.beginPath();c.arc(224,top+135,30,0,Math.PI*2);c.stroke();c.fillStyle='#4f2683';c.fillRect(0,top+216,448,40);c.fillStyle='#f0b32a';c.fillRect(0,top+210,448,6);c.fillStyle='#f4f1e8';c.font='800 30px Inter, sans-serif';c.fillText('102   98',224,top+238,300)
 })
 return{map,cells}
}
/** Where a flight leads up from the floor to the first row, one in each of the aisles beside a corner. */
export const floorSteps={rise:.22,going:.3,width:1.1}
function steps(ctx:Context,pen:Pens){
 const {l,p}=ctx,low=l.decks.filter(d=>d.level===0),v=l.plan.venue
 if(!v?.joints||p.sport.kind==='Ice hockey')return
 for(const d of low)if(d.part==='ne'||d.part==='se'||d.part==='sw'||d.part==='nw')for(const t of [0,1]){
  const s=new Sweep(l.plan,d.part),q=s.at(t,d.front),n=V(-q.nx,0,-q.nz),spot:Spot={p:V(q.x,0,q.z),n,t:V(n.z,0,-n.x)},count=Math.max(1,Math.round(q.y/floorSteps.rise)),rise=q.y/count
  for(let i=1;i<count;i++){const k=(count-i)*floorSteps.going;box(pen.plain,spot,0,0,k/2+.05,floorSteps.width,rise*i,k,'#54585f');box(pen.plain,spot,0,rise*i-.03,k+.035,floorSteps.width,.032,.04,line)}
  for(const x of [-1,1]){const a=where(spot,x*(floorSteps.width/2+.03),.95,(count-1)*floorSteps.going),b=where(spot,x*(floorSteps.width/2+.03),q.y+.95,.05);pen.steel.rod(a,b,.022,'#b9bec3',6);pen.steel.rod(V(a.x,0,a.z),a,.022,'#b9bec3',6)}
 }
}
export function undercroft(ctx:Context):Part[]{
 const {p,l,q}=ctx,u=planUndercroft(p,l)
 if(!u||!q)return[]
 const names=[...new Set([...u.rooms.flatMap(r=>r.kind==='lockers'?[r.name,'NAME '+r.name]:[r.name]),...Array.from({length:10},(_,i)=>'DOCK '+(i+1)),'COURT','NAME LAKERS','NAME KINGS'])],{map,cells}=atlas(names)
 const make=()=>{const s=new Sweep(l.plan,'north');s.grain=1.6;return s}
 const pen:Pens={plain:new Surface(),steel:new Surface(),lamps:new Surface(),glass:new Surface(),print:new Surface(),skins:new Cladding(make),lights:new Lights('#5d5d60'),cell:id=>cells[id]},x:Ctx={u,pen}
 const {at,scale,ring,spoke}=cut(u),[c0,c1]=u.corridor,L=u.length,H=u.height,mid=(c0+c1)/2
 // The corridor: a sealed floor with a line down each side, a ceiling of pipes and lamps, and two walls.
 plate(x,'polished',0,L,c0,c1,.012,'#b4b3ae')
 for(const d of [c0+.45,c1-.45])plate(x,'paint',0,L,d-.06,d+.06,.018,line)
 plate(x,'paint',0,L,c0,c1,H,'#3a3d42',true)
 const run=(d:number,y:number,r:number,tone:Tone)=>{const n=Math.round(L/3.2);for(let i=0;i<n;i++)pen.steel.rod(up(at(L*i/n,d).p,y),up(at(L*(i+1)/n,d).p,y),r,tone,8)}
 run(c0+.5,H-.35,.16,'#c7cacc');run(c0+.95,H-.3,.09,'#a8452f');run(c0+1.25,H-.3,.07,'#3d7a58');run(c1-.7,H-.4,.22,'#9aa0a5')
 for(let i=0,n=Math.round(L/4.6);i<n;i++){const s=L*i/n,a=at(s,mid),t:Spot={p:a.p,n:a.n,t:V(a.n.z,0,-a.n.x)};box(pen.lamps,t,0,H-.22,0,1.5,.07,.2,'#fbf8ee');pen.lights.add(up(a.p,H-.5),8.5,.62,'#fff6e6')}
 const doors=(side:'in'|'out'):Opening[]=>u.rooms.filter(r=>r.side===side).flatMap(r=>{
  const c=scale((r.from+r.to)/2,side==='in'?c0:c1),list:Opening[]=r.doors.map(o=>({from:o.at-o.width/2/c,to:o.at+o.width/2/c,top:r.kind==='marshalling'?3.3:2.2}))
  // The suites look out through a window at the way the players go.
  if(r.kind==='suite')list.push({from:r.from+2.2,to:r.to-.5,foot:.95,top:2.45})
  return list.flatMap(o=>[0,L].map(k=>({...o,from:o.from+k,to:o.to+k})).filter(o=>o.to>0&&o.from<L))
 })
 const ways=u.mouths.map(m=>{const k=m.width/2/scale(m.at,c0);return{from:m.at-k,to:m.at+k,top:3}})
 for(const [side,d] of [['in',c0],['out',c1]] as const){
  const w=ring(d,0,L),open=[...doors(side),...side==='in'?ways:[]]
  face(pen,w,thick,side==='out',H,'block',[dado,pale],1.25,open,line);jambs(pen,w,H,open,'#3a3e44')
 }
 // The passages in from the corners of the floor.
 for(const m of u.mouths){
  const o=at(m.at,0),s:Spot={p:o.p,n:o.n,t:V(o.n.z,0,-o.n.x)},half=m.width/2,from=m.start+.9,h=(d:number)=>d<9.4?2.75:3.3,floor=pen.skins.floor('polished')
  for(let d=from;d<c0-.01;d+=1.7){
   const e=Math.min(c0,d+1.7),a=where(s,-half,.012,d),b=where(s,half,.012,d),c=where(s,half,.012,e),g=where(s,-half,.012,e)
   floor.quad(b,a,g,c,'#b4b3ae')
   const t=h((d+e)/2)
   pen.plain.quad(up(a,t),up(b,t),up(c,t),up(g,t),'#3a3d42')
  }
  for(const k of [-1,1]){const w:Line={long:c0-from,at:y=>({p:where(s,k*(half-.02),0,from+y),n:mul(s.t,-k)})};face(pen,w,0,false,3.3,'block',['#4f2683',pale],1.25,[],line);face(pen,w,.14,true,3.3,'block',['#6d7177','#6d7177'],1,[]);jambs(pen,w,3.3,[],dado)}
  for(let d=from+1.5;d<c0;d+=3.4){const c=where(s,0,h(d)-.1,d);box(pen.lamps,{...s,p:where(s,0,0,d)},0,h(d)-.08,0,1.6,.06,.18,'#fbf8ee');pen.lights.add(c,7,.6,'#fff6e6')}
  const inside:Spot={p:where(s,0,0,c0+thick),n:s.n,t:s.t};words(pen,inside,'COURT',0,3.35,.02,.36)
 }
 // The rooms, each closed by its own walls. A wall two rooms share is drawn once, with a face to each.
 const sides=new Map<string,{r?:CroftRoom;l?:CroftRoom}>()
 const key=(side:string,s:number)=>side+Math.round(((s%L)+L)%L*100)
 for(const r of u.rooms){
  const a=key(r.side,r.from),b=key(r.side,r.to)
  sides.set(a,{...sides.get(a),r});sides.set(b,{...sides.get(b),l:r})
 }
 for(const {r,l:left} of sides.values()){
  const any=(r??left)!,s=r?r.from:left!.to,d0=any.d0,d1=Math.max(r?.d1??0,left?.d1??0),w=spoke(s,any.side==='in'?Math.min(r?.d0??99,left?.d0??99):d0,d1),h=Math.max(r?.height??0,left?.height??0)
  for(const [room,back] of [[r,false],[left,true]] as const){const t=room&&trimOf(room);face(pen,w,thick,back,h,t?t.skin:'block',t?[t.dado,t.wall]:['#6d7177','#6d7177'],1.1,[])}
  jambs(pen,w,h,[],dado)
 }
 for(const r of u.rooms){
  const t=trimOf(r),out=r.side==='out',hall=hallOf(u,r),front=ring(out?c1:c0,r.from,r.to),back=ring(out?r.d1:r.d0,r.from,r.to)
  const c=scale((r.from+r.to)/2,out?c1:c0),open:Opening[]=r.doors.map(o=>({from:o.at-r.from-o.width/2/c,to:o.at-r.from+o.width/2/c,top:r.kind==='marshalling'?3.3:2.2}))
  if(r.kind==='suite')open.push({from:2.2,to:r.to-r.from-.5,foot:.95,top:2.45})
  plate(x,t.floor,r.from,r.to,r.d0,r.d1,.014,t.ground);plate(x,r.height>3.5||r.kind==='store'?'paint':'acoustic',r.from,r.to,r.d0,r.d1,r.height,t.ceiling,true)
  face(pen,front,thick,!out,r.height,t.skin,[t.dado,t.wall],1.1,open);face(pen,back,thick,out,r.height,t.skin,[t.dado,t.wall],1.1,[]);jambs(pen,back,r.height,[],dado)
  // The far side of the back wall, which shows in a section.
  face(pen,back,thick,!out,r.height,'block',['#6d7177','#6d7177'],1,[])
  const pitch=r.kind==='marshalling'?6.5:3.6,nv=Math.max(1,Math.round(hall.deep/pitch))
  for(let j=0;j<nv;j++){
   const v=hall.deep*(j+.5)/nv,nu=Math.max(1,Math.round(hall.wide(v)/pitch))
   for(let i=0;i<nu;i++){const s=hall.spot((i+.5)/nu,v);if(r.kind!=='club')box(pen.lamps,s,0,r.height-.035,0,1.15,.04,.3,'#fbf8ee');pen.lights.add(up(s.p,r.height-.35),pitch*1.9,r.kind==='club'||r.kind==='suite'?.5:.56,t.light)}
  }
  // The name of the room over its door. A team's own door has its colours round it.
  for(const o of r.doors){
   const a=at(o.at,out?c1-thick:c0+thick),n=mul(a.n,out?-1:1),s:Spot={p:a.p,n,t:V(n.z,0,-n.x)},team=r.colors&&r.kind==='lockers',top=r.kind==='marshalling'?3.3:2.2
   if(team){for(const k of [-1,1])box(pen.plain,s,k*(o.width/2+.75),0,.03,1.35,3.1,.06,r.colors![0]);box(pen.plain,s,0,top+.08,.03,o.width+.2,3.1-top-.08,.06,r.colors![0]);for(const y of [0,3.05])box(pen.plain,s,0,y?3.1:0,.035,y?o.width+2.85:0,.07,.07,r.colors![1]);words(pen,s,r.name,0,2.72,.075,.5,o.width+1.6)}
   else words(pen,s,r.name,0,top+.3,.03,.24,2.6)
   // Its leaves stand open against the wall inside.
   const leaves=r.kind==='marshalling'||r.kind==='store'?0:o.width>1.5?2:1
   for(let k=0;k<leaves;k++){const f=leaves>1&&k?1:-1,w=leaves>1?o.width/2-.04:o.width-.06;box(pen.plain,s,f*(o.width/2+.01),.02,-thick-.06-w/2,.05,2.14,w,team?r.colors![0]:'#7a7f86');box(pen.steel,s,f*(o.width/2-.03),1,-thick-.06-w+.1,.05,.05,.14,'#c9cdd1')}
  }
  if(r.kind==='suite'){const a=at(r.from+2.2,c0).p,b=at(r.to-.5,c0).p;pen.glass.quad(up(a,.95),up(b,.95),up(b,2.45),up(a,2.45),'#b8ccd2')}
  furnish[r.kind](pen,hall)
 }
 steps(ctx,pen)
 for(const s of [pen.plain,pen.steel,...pen.skins.all.map(y=>y[1])])s.bake(pen.lights)
 const parts=new Parts({layer:'concourse',target:'concourse'},true)
 parts.emit(pen.plain,'Event level rooms','interior',{cast:false})
 for(const [kind,s] of pen.skins.all)parts.emit(s,'Event level '+kind,'interior',{cast:false,map:ctx.skins?.(kind),lent:true})
 parts.emit(pen.steel,'Event level fittings','interior',{cast:false})
 parts.emit(pen.lamps,'Event level lighting','lamp',{cast:false})
 parts.emit(pen.glass,'Event level glass','glass',{cast:false})
 parts.emit(pen.print,'Event level signs','graphic',{cast:false,map})
 return parts.list
}
