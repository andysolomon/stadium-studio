import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {describe,expect,it} from 'vitest'
import {makePreset,templates,vary} from '../model/presets'
import {readProject,tunnelPlaces,type Project} from '../model/project'
import {solve} from '../engine/layout'
import {finishes,mouthings,passings} from '../interiors/look'
import {bowl} from '../geometry/bowl'
import {doorsOf} from '../geometry/doors'
import {lookOf} from '../geometry/naming'
import {teamsOf} from '../geometry/team-level'
import {walkout,waysOut} from '../geometry/walkout'

const designed=templates.slice(0,18).map((t,i)=>({name:t.name,i})),grounds=designed.filter(x=>![1,16,17].includes(x.i))
const v=(a:{x:number;y:number;z:number})=>new Vector3(a.x,a.y,a.z)
/** What a walker meets on the way from the start of each tunnel to three metres past the front row, to each side of its middle. */
function blocked(p:Project){
 const l=solve(p),d=l.decks.find(d=>d.players)!,c={p,l,q:1 as const,image:()=>undefined},mat=new MeshBasicMaterial({side:DoubleSide})
 const on=[...walkout(c,d),...bowl(c,d)].filter(x=>x.finish!=='graphic'&&x.finish!=='lamp').map(x=>{const m=new Mesh(x.geometry,mat);m.name=x.name;return m}),found:string[]=[]
 for(const {passage:t,foot,stop} of waysOut(p,l,d)){
  const beyond=t.length+d.rows[stop].back.d0-d.front.d0+(d.front.d0>3?2.6:.2)
  for(const side of [-.7,.7])for(const y of [.4,1.2,1.85]){
   const from=v(t.at(foot+.3,side,y)),way=v(t.at(beyond,side,y)).sub(from),far=way.length(),hit=new Raycaster(from,way.normalize(),0,far).intersectObjects(on)[0]
   if(hit)found.push(`${hit.object.name} ${hit.distance.toFixed(1)} of ${far.toFixed(1)} m, ${side} aside at ${y}`)
  }
 }
 return{found,l,d}
}
describe('how the teams’ ways out differ',()=>{
 it('gives no two of the designed venues the same place, entrance and passage',()=>{
  const seen=grounds.map(({i})=>{const p=makePreset(i),k=lookOf(p,solve(p));return[p.concourse.tunnel??'Centre',k.entrance,k.passage].join()})
  expect(new Set(seen).size,seen.join('\n')).toBe(seen.length)
 })
 it('uses every entrance but the padded chute, every passage and every place among them',()=>{
  const all=grounds.map(({i})=>{const p=makePreset(i);return{k:lookOf(p,solve(p)),p}})
  for(const e of mouthings)if(e!=='Padded chute')expect(all.some(x=>x.k.entrance===e),e).toBe(true)
  for(const e of passings)expect(all.some(x=>x.k.passage===e),e).toBe(true)
  for(const e of tunnelPlaces)expect(all.some(x=>(x.p.concourse.tunnel??'Centre')===e),e).toBe(true)
 })
 it.each(grounds)('$name: nothing stands in the way out to the field',({i})=>expect(blocked(makePreset(i)).found).toEqual([]))
 it.each(mouthings)('%s: leaves the way clear at a pitch, a gridiron, an arena and a court',entrance=>{
  for(const i of [4,3,12,13]){const p=makePreset(i);p.concourse.look={...p.concourse.look,entrance};expect(blocked(p).found,templates[i].name).toEqual([])}
 })
 it.each(passings)('%s: leaves the passage clear, flat or with steps',passage=>{
  for(const i of [0,2,13]){const p=makePreset(i);p.concourse.look={...p.concourse.look,passage};expect(blocked(p).found,templates[i].name).toEqual([])}
 })
 it.each(tunnelPlaces)('%s: has a way out, and rooms to come from, wherever there was one in the middle',tunnel=>{
  for(const {i,name} of grounds){
   const p=makePreset(i);p.concourse.tunnel=tunnel
   const l=solve(p),d=l.decks.find(d=>d.players)
   expect(d,name).toBeDefined()
   const ways=waysOut(p,l,d!)
   expect(ways.length,name).toBe(d!.players!.away?2:1)
   if(!l.walks[d!.key].below)continue
   const t=teamsOf(p,l)!
   expect(t.rooms.map(r=>r.kind),name).toEqual(expect.arrayContaining(['home','away','officials','medical','press']))
   // A second tunnel opens off the corridor between the rooms, with the away team nearer to it than the home team.
   if(t.mouths[1]){
    const u=t.mouths[1].u,of=(kind:string)=>t.rooms.find(r=>r.kind===kind)!
    for(const r of t.rooms)if(r.band==='field')expect(r.u1<u-1.9||r.u0>u+1.9,name+' '+r.kind).toBe(true)
    expect(Math.abs(of('away').door.u-u),name).toBeLessThan(Math.abs(of('home').door.u-u))
   }
  }
 })
})
describe('the club beside a tunnel',()=>{
 it.each([8,20])('venue %i: stands against the glass, and has a door of its own',i=>{
  const p=makePreset(i),l=solve(p),d=l.decks.find(d=>d.players)!,t=teamsOf(p,l)!,x=waysOut(p,l,d)[0],room=t.rooms.find(r=>r.kind==='club')!
  expect(x.club).toBeDefined();expect(Math.min(Math.abs(room.u0),Math.abs(room.u1))).toBeCloseTo(2.02,2)
  expect(doorsOf(p,l).some(d=>d.room==='club')).toBe(true)
  // From the passage into the club and back, only the glass is between them.
  const c={p,l,q:1 as const,image:()=>undefined},mat=new MeshBasicMaterial({side:DoubleSide}),on=walkout(c,d).map(x=>{const m=new Mesh(x.geometry,mat);m.name=x.name;return m})
  const mid=(x.club!.from+x.club!.to)/2+.4,from=v(x.passage.at(mid,0,1.5)),way=v(x.passage.at(mid,x.club!.side*2.9,1.5)).sub(from),hits=new Raycaster(from,way.clone().normalize(),0,way.length()).intersectObjects(on)
  expect([...new Set(hits.map(h=>h.object.name))]).toEqual(['Players’ tunnel glazing'])
 })
 it('has pictures in place of the glass where the teams have no level of their own',()=>{
  const p=makePreset(2);p.concourse.look={...p.concourse.look,passage:'Club'}
  const l=solve(p),d=l.decks.find(d=>d.players)!
  expect(waysOut(p,l,d)[0].club).toBeUndefined()
 })
})
describe('choosing a way out',()=>{
 it('opens a file saved before there was a choice with the same seats and the tunnel in the middle',()=>{
  for(const {i,name} of grounds){
   const p=makePreset(i);delete p.concourse.tunnel
   for(const key of ['entrance','cloth','passage'] as const)delete p.concourse.look![key]
   const q=readProject(JSON.parse(JSON.stringify(p))),l=solve(q),k=lookOf(q,l),out=l.decks.find(d=>d.players)!
   expect(q.concourse.tunnel,name).toBeUndefined();expect(out.players!.away,name).toBeUndefined();expect(['north','south'],name).toContain(out.part)
   for(const key of ['entrance','cloth','passage'] as const)expect(finishes[key] as readonly string[],name).toContain(k[key])
  }
 })
 it('keeps what is chosen through a save',()=>{
  const p=makePreset(0);p.concourse.tunnel='Two tunnels';p.concourse.look={...p.concourse.look,entrance:'Cloth cover',cloth:'Banded',passage:'Mosaic'}
  const q=readProject(JSON.parse(JSON.stringify(p)))
  expect(q.concourse).toEqual(p.concourse)
 })
 it('varies with the seed, and the same seed gives the same way out',()=>{
  const way=(seed:number)=>{const p=makePreset(4);vary(p,'All',seed);const k=lookOf(p,solve(p));return[p.concourse.tunnel,k.entrance,k.entrance==='Cloth cover'&&k.cloth,k.passage].join()}
  const seen=Array.from({length:24},(_,i)=>way(i+1))
  expect(new Set(seen).size).toBeGreaterThan(14);expect(Array.from({length:24},(_,i)=>way(i+1))).toEqual(seen)
 })
 it('leaves the place alone while any stand or tier is locked',()=>{
  for(const lock of [(p:Project)=>{p.stands.west.locked=true},(p:Project)=>{p.stands.south.tiers[0].locked=true}])for(let seed=1;seed<9;seed++){
   const p=makePreset(4);lock(p);vary(p,'Layout',seed);expect(p.concourse.tunnel).toBeUndefined()
  }
 })
})
