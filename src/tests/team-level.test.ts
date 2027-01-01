import {BufferGeometry,DoubleSide,Float32BufferAttribute,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {describe,expect,it} from 'vitest'
import {makePreset,templates} from '../model/presets'
import {solve} from '../engine/layout'
import {bowl} from '../geometry/bowl'
import {doorsOf,leafOf,pushed,swing,widest} from '../geometry/doors'
import {frame} from '../geometry/structure'
import {teamPoint,teamsOf} from '../geometry/team-level'
import {walkout,walkoutOf} from '../geometry/walkout'
import {Hung} from '../render/doors'

const built=templates.map((t,i)=>{const p=makePreset(i),l=solve(p);return{name:t.name,p,l,below:Object.values(l.walks).some(w=>w.below)}}),low=built.filter(b=>b.below)
/** The doors of the teams' own rooms. Those on the concourses are walked through in doors-1 to doors-4. */
const theirs=(p:typeof built[number]['p'],l:typeof built[number]['l'])=>{const t=teamsOf(p,l)!;return doorsOf(p,l).filter(d=>d.deck===t.deck&&t.rooms.some(r=>r.kind===d.room))}
const v=(a:{x:number;y:number;z:number})=>new Vector3(a.x,a.y,a.z)
/** Everything drawn round the teams' level: its rooms and tunnel, the seats over it and the frame that carries them. */
function solids(p:typeof built[number]['p'],l:typeof built[number]['l'],own=false,eye?:number){
 const ctx={p,l,q:1 as const,image:()=>undefined},mat=new MeshBasicMaterial({side:DoubleSide}),t=teamsOf(p,l)!,d=l.decks.find(d=>d.key===t.deck)!,z=l.zones.find(z=>z.decks.includes(d))!
 // Only the triangles about the level itself are kept, so a ray has thousands to try and not millions.
 const ends=[...t.rooms,t.corridor].flatMap(r=>[teamPoint(t,r.u0-2,r.v0-2),teamPoint(t,r.u1+2,r.v1+2),teamPoint(t,r.u0-2,r.v1+2),teamPoint(t,r.u1+2,r.v0-2)])
 const x0=Math.min(...ends.map(e=>e.x)),x1=Math.max(...ends.map(e=>e.x)),z0=Math.min(...ends.map(e=>e.z)),z1=Math.max(...ends.map(e=>e.z))
 return[...walkout(ctx,d),...own?[]:[...bowl(ctx,d),...frame(ctx,z)]].filter(x=>x.finish!=='lamp'&&x.finish!=='graphic').flatMap(x=>{
  const g=x.geometry,at=g.getAttribute('position').array,index=g.index?.array,n=index?.length??at.length/3,kept:number[]=[]
  for(let i=0;i<n;i+=3){
   const [a,b,c]=[0,1,2].map(k=>(index?index[i+k]:i+k)*3),out=(k:number,lo:number,hi:number)=>at[a+k]<lo&&at[b+k]<lo&&at[c+k]<lo||at[a+k]>hi&&at[b+k]>hi&&at[c+k]>hi
   if(!out(0,x0,x1)&&(eye===undefined?!out(1,-1,5):!out(1,eye,eye))&&!out(2,z0,z1))for(const k of [a,b,c])kept.push(at[k],at[k+1],at[k+2])
  }
  if(!kept.length)return[]
  const near=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(kept,3)),m=new Mesh(near,mat);m.name=x.name;return[m]
 })
}
const meets=(on:Mesh[],a:Vector3,b:Vector3)=>{const way=b.clone().sub(a),far=way.length(),hit=new Raycaster(a,way.normalize(),0,far).intersectObjects(on)[0];return hit&&hit.object.name+' '+hit.distance.toFixed(2)+' m along'}

describe('the teams\u2019 level',()=>{
 it('takes the teams off the public floor wherever there is a storey under it',()=>{
  // Grounds too small to have one, and the arenas and the fort whose stands begin below the street.
  expect(built.filter(b=>!b.below).map(b=>b.name)).toEqual(['Cedar Green','Alton Field','The Foundry','Glacier Arena','Ridge High','Willow Track','Crypto.com Arena'])
  expect(low).toHaveLength(18)
 })
 it.each(low)('$name: has both teams, the officials, the doctor and the press, all off one corridor',({p,l})=>{
  const t=teamsOf(p,l)!,kinds=t.rooms.map(r=>r.kind)
  expect(kinds).toEqual(expect.arrayContaining(['home','away','officials','medical','press','treatment']))
  expect(new Set(kinds).size).toBe(kinds.length)
  for(const [i,a] of t.rooms.entries()){
   expect(a.band==='field'?a.v1:a.v0).toBeCloseTo(a.band==='field'?t.corridor.v0:t.corridor.v1,6)
   expect(a.door.u-a.door.wide/2).toBeGreaterThan(a.u0+.2);expect(a.door.u+a.door.wide/2).toBeLessThan(a.u1-.2)
   for(const b of t.rooms.slice(i+1))expect(a.u0<b.u1-1e-6&&b.u0<a.u1-1e-6&&a.v0<b.v1-1e-6&&b.v0<a.v1-1e-6,a.kind+' and '+b.kind).toBe(false)
  }
  const size=(kind:string)=>{const r=t.rooms.find(r=>r.kind===kind)!;return(r.u1-r.u0)*(r.v1-r.v0)}
  expect(size('home')).toBeGreaterThan(40);expect(size('home')).toBeGreaterThanOrEqual(size('away')-3)
  // Nothing of theirs is left on a concourse, and the way out is flat.
  for(const w of Object.values(l.walks))for(const b of w.bays)expect(b.place===undefined||b.kind!=='shop'||b.place>=0).toBe(true)
  expect(walkoutOf(p,l,l.decks.find(d=>d.key===t.deck)!)).toMatchObject({drop:0,flights:[]})
 })
 it.each(low)('$name: every door can be walked through, from the corridor into its room',({p,l})=>{
  const on=solids(p,l),doors=theirs(p,l),t=teamsOf(p,l)!
  expect(doors).toHaveLength(t.rooms.filter(r=>r.kind!=='interviews').length)
  for(const d of doors)for(const y of [.4,1.1,1.75])for(const across of [-.28,0,.28]){
   const at=(far:number)=>new Vector3(d.x+d.nx*far-d.nz*across,d.y+y,d.z+d.nz*far+d.nx*across)
   expect(meets(on,at(-1.3),at(1.5)),'door at '+d.x.toFixed(1)+','+d.z.toFixed(1)+' at '+y+' m').toBeUndefined()
  }
 })
 it.each(low)('$name: a leaf swings clear both ways',({p,l})=>{
  const on=solids(p,l)
  for(const d of theirs(p,l))for(let i=0;i<d.leaves;i++)for(const way of [-1,1])for(const share of [.3,.65,1]){
   const f=leafOf(d,i),a=way*widest(d)*share,tip=(k:number)=>new Vector3(f.x+(f.ax*Math.cos(a)+d.nx*Math.sin(a))*f.wide*k,d.y+1,f.z+(f.az*Math.cos(a)+d.nz*Math.sin(a))*f.wide*k)
   expect(meets(on,tip(.2),tip(1)),'leaf '+i+' turned '+a.toFixed(2)+' of the door at '+d.x.toFixed(1)+','+d.z.toFixed(1)).toBeUndefined()
  }
 })
 it.each(low)('$name: walls, floor and ceiling close every room and the corridor',({p,l})=>{
  const t=teamsOf(p,l)!,on=solids(p,l,true),walls=solids(p,l,true,teamPoint(t,0,0,1.9).y)
  const look=(u:number,w:number,name:string,box:{u0:number;u1:number;v0:number;v1:number},open:(u:number,w:number)=>boolean)=>{
   const from=v(teamPoint(t,u,w,1.9))
   for(let i=0;i<40;i++){
    const a=i/40*Math.PI*2+.03,c=Math.cos(a),s=Math.sin(a),far=Math.min(c?((c>0?box.u1:box.u0)-u)/c:Infinity,s?((s>0?box.v1:box.v0)-w)/s:Infinity)
    if(open(u+c*far,w+s*far))continue
    expect(meets(walls,from,v(teamPoint(t,u+c*(far+.3),w+s*(far+.3),1.9))),name+' wall at '+(u+c*far).toFixed(1)+','+(w+s*far).toFixed(1)).toBeDefined()
   }
   expect(meets(on,from,v(teamPoint(t,u,w,-.4))),name+' floor').toBeDefined();expect(meets(on,from,v(teamPoint(t,u,w,t.height+.05))),name+' ceiling').toBeDefined()
  }
  const clear=(u:number,w:number)=>!t.posts.some(([a,b])=>Math.hypot(a-u,b-w)<t.post*1.5+.1)
  for(const r of t.rooms){
   const front=r.band==='field'?r.v1:r.v0,way=r.band==='field'?-1:1
   if(clear(r.door.u,front+way*1.2))look(r.door.u,front+way*1.2,r.kind,r,(u,w)=>Math.abs(w-front)<.01&&Math.abs(u-r.door.u)<r.door.wide/2+.15||r.kind==='club'&&Math.abs(u-(r.u0>0?r.u0:r.u1))<.01&&w>r.v0+.3&&w<r.v1-.4)
  }
  const c=t.corridor
  for(let u=c.u0+1;u<c.u1-1;u+=2.5)if(clear(u,(c.v0+c.v1)/2))look(u,(c.v0+c.v1)/2,'corridor',c,(x,w)=>Math.abs(w-c.v0)<.01&&t.mouths.some(m=>Math.abs(x-m.u)<1.9)||t.rooms.some(r=>Math.abs(w-(r.band==='field'?r.v1:r.v0))<.01&&Math.abs(x-r.door.u)<r.door.wide/2+.15))
 })
 it.each(low)('$name: the corridor leaves room to walk past every post',({p,l})=>{
  const t=teamsOf(p,l)!,c=t.corridor
  for(const [u,w] of t.posts){
   if(w<c.v0-t.post||w>c.v1+t.post||u<c.u0||u>c.u1)continue
   expect(Math.max(w-t.post-c.v0,c.v1-w-t.post),'past the post at '+u.toFixed(1)).toBeGreaterThan(1.4)
  }
 })
 it('is there in every design whose concourse says so, whatever is done to its stands',()=>{
  let seen=0
  for(const [i] of templates.entries())for(const change of [0,1,2,3,4,5]){
   const p=makePreset(i);p.seed+=change
   for(const s of Object.values(p.stands)){
    const a=s.tiers[0]
    if(!a)continue
    if(change===1)a.rows=Math.max(8,Math.round(a.rows*.7))
    if(change===2)a.portalRow=Math.min(a.rows-2,a.portalRow+4)
    if(change===3)a.concourse=Math.max(5,a.concourse*.7)
    if(change===4)s.tiers.length=1
   }
   if(change===5){p.structure.bay=5.5;p.concourse.width=Math.max(5,p.concourse.width*.8)}
   const l=solve(p)
   if(!Object.values(l.walks).some(w=>w.below))continue
   seen++
   expect(teamsOf(p,l),templates[i].name+' change '+change).toBeDefined()
  }
  expect(seen).toBeGreaterThan(60)
 },30000)
})
describe('doors that swing',()=>{
 const door={x:0,y:0,z:0,nx:0,nz:1,wide:1.9,high:2.3,leaves:2 as const,tone:'#333333',deck:'south:0',room:'home'}
 it('gives way to whoever comes to it, away from them, from either side',()=>{
  expect(pushed(door,0,0,-1.5,0)).toBe(swing.angle);expect(pushed(door,0,0,1.5,0)).toBe(-swing.angle)
  expect(pushed(door,0,0,-4,0)).toBe(0);expect(pushed(door,0,4,-1,0)).toBe(0)
 })
 it('does not turn back on someone in the doorway, and shuts behind them',()=>{
  const hung=new Hung([door]),shut=hung.matrices.slice()
  // Two metres a second, from one side to well past the other.
  for(let z=-4;z<4;z+=2/60)hung.step(0,0,z,1/60)
  let free=0
  const again=new Hung([door])
  for(let z=-4;z<=0;z+=2/60)again.step(0,0,z,1/60)
  // The free edge of each leaf has gone on ahead of the visitor, and the gap between them takes a body.
  const edge=(n:number)=>[again.matrices[n*16+12]+again.matrices[n*16],again.matrices[n*16+14]+again.matrices[n*16+2]];free=Math.abs(edge(0)[0]-edge(1)[0])
  expect(edge(0)[1]).toBeGreaterThan(.7);expect(free).toBeGreaterThan(1.2)
  for(let i=0;i<240;i++)hung.step(0,0,9,1/60)
  for(const [i,x] of hung.matrices.entries())expect(x).toBeCloseTo(shut[i],4)
  expect(hung.step(0,0,9,1/60)).toBe(false)
 })
 it('hangs the leaves of a pair from the two jambs, and they meet in the middle',()=>{
  const [a,b]=[leafOf(door,0),leafOf(door,1)]
  expect(Math.abs(a.x-b.x)).toBeCloseTo(1.78,6)
  expect(Math.hypot(a.x+a.ax*a.wide-b.x-b.ax*b.wide,a.z+a.az*a.wide-b.z-b.az*b.wide)).toBeLessThan(.03)
 })
})
