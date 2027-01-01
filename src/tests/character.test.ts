import {describe,it,expect} from 'vitest'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster} from 'three'
import {makePreset,templates} from '../model/presets'
import {sides} from '../model/project'
import {solve} from '../engine/layout'
import {gateWidth,placeModule,roomHeight} from '../engine/circulation'
import {gateLink} from '../engine/access'
import {distanceAt} from '../engine/plan'
import {character,characterOf} from '../interiors/character'
import {Schema} from 'effect'
import {lookFor,lookSchema} from '../interiors/look'
import {concourse,gaps,hungSigns} from '../geometry/concourse'
import {gatesBefore,lookOf,sectionNumber} from '../geometry/naming'
import {gateSigns,signLayout} from '../geometry/signage'
import type {Context} from '../geometry/types'
import {bowl} from '../geometry/bowl'
import {presetPose,route} from '../render/cameras'
import {planTour} from '../render/tour'

const built=templates.map((t,i)=>({t,i})).filter(x=>x.t.famous).map(({t,i})=>{const p=makePreset(i);return{name:t.name,p,l:solve(p)}})
const all=templates.map((t,i)=>{const p=makePreset(i);return{name:t.name,p,l:solve(p)}})

describe('the look of a venue',()=>{
 it('fills in what a brief leaves out from the tradition and the colour',()=>{
  const us=lookFor(true,'#123456'),uk=lookFor(false,'#123456')
  expect(us.words.toilets).toBe('RESTROOMS');expect(uk.words.toilets).toBe('TOILETS')
  expect(us.words.section).toBe('SECTION');expect(uk.words.section).toBe('BLOCK')
  expect(us.accent).toBe('#123456');expect(us.walls).toBe('Painted');expect(us.gates).toBe('Plain')
  // A colour too pale to letter in white is darkened.
  expect(lookFor(true,'#f2f0e6').accent).not.toBe('#f2f0e6')
  const own=lookFor(true,'#123456',{section:'TUNNEL',gateWord:'ENTRY',walls:'Concrete',menu:[['A','1'],['B','2'],['C','3'],['D','4']]})
  expect(own.words.section).toBe('TUNNEL');expect(own.words.gate).toBe('ENTRY');expect(own.words.menu).toHaveLength(4)
  // Bare concrete is darker than a painted wall unless the brief gives its colour.
  expect(own.wall).not.toBe(us.wall)
 })
 it('holds a look for each of the seven surveyed venues, and each is one the project can save',()=>{
  expect(Object.keys(character).sort()).toEqual(['arrowhead','crypto','hardrock','mercedes','rosebowl','sofi','tottenham'])
  for(const [id,look] of Object.entries(character)){
   expect(Schema.is(lookSchema)(look),id).toBe(true)
   for(const pl of look!.places??[])expect(pl.name.length,pl.name).toBeLessThanOrEqual(28)
  }
 })
 it.each(built)('$name takes its own look, and a ground that was not surveyed takes the usual one',({p,l})=>{
  const look=lookOf(p,l),given=characterOf(p)!
  // What the research gives is kept as it is. The finishes it is silent on and the team's rooms are added to it.
  const {places=[],...known}=character[p.layout.survey!]!
  expect(given).toMatchObject(known);expect(given.places!.slice(0,places.length)).toEqual(places)
  expect(given.places!.slice(places.length).map(x=>x.kind)).toEqual(p.concourse.undercroft?[]:['dressing','press'])
  if(given.accent)expect(look.accent).toBe(given.accent)
  expect(look.places).toEqual(given.places??[])
  const plain=makePreset(0)
  expect(lookOf(plain,solve(plain)).shop).toBe('CLUB SHOP')
  // A brief with a look of its own comes before the surveyed venue's.
  const own={...p,interiors:{...p.interiors!,look:{shop:'MY SHOP'}}}
  expect(lookOf(own,l).shop).toBe('MY SHOP')
 })
})

describe('places a venue is known by',()=>{
 it.each(built)('$name has every named place on the stand and level it is on',({p,l})=>{
  // The team's rooms are not among them: they go wherever there is wall for them.
  const places=character[p.layout.survey!]!.places??[]
  for(const [i,pl] of places.entries()){
   const found=Object.entries(l.walks).flatMap(([key,w])=>w.bays.filter(b=>b.place===i).map(b=>({key,b})))
   expect(found,pl.name).toHaveLength(1)
   expect(found[0].key).toBe(pl.stand+':'+pl.level)
   expect(found[0].b.kind).toBe(placeModule[pl.kind])
   expect(found[0].b.units).toBeLessThanOrEqual(pl.units+1e-6)
   expect(found[0].b.units).toBeGreaterThan(0)
  }
 })
 it('counts a named bar against the programme, and a museum not at all',()=>{
  const {p,l}=built.find(x=>x.name==='Arrowhead Stadium')!,given=characterOf(p).places!,shop=l.interiors!.fit.find(f=>f.kind==='shop')!
  const hall=Object.values(l.walks).flatMap(w=>w.bays).find(b=>b.place===0)!
  expect(hall.kind).toBe('shop')
  // The shop total is what the fan shops hold, without the Hall of Honor.
  const shops=Object.values(l.walks).flatMap(w=>w.bays).filter(b=>b.kind==='shop'&&(b.place===undefined||given[b.place].kind==='shop')).reduce((n,b)=>n+b.units,0)
  expect(shop.placed).toBeCloseTo(shops,3)
 })
 it('raises no warning on any pre-built stadium',()=>{
  for(const {name,l} of all)expect(l.warnings,name).toEqual([])
 })
})

describe('ways in',()=>{
 it.each(all)('$name keeps every way in clear of rooms and shafts',({l})=>{
  for(const z of l.zones){
   const entries=z.decks.filter(d=>l.walks[d.key]?.gates.length)
   expect(entries.length).toBeLessThanOrEqual(1)
   for(const d of entries){
    const w=l.walks[d.key]
    for(const g of w.gates){
     const r=gateLink(w,g),at=distanceAt(w.path,g)
     const from=r?distanceAt(w.path,r.from):at-gateWidth/2,to=r?distanceAt(w.path,r.to):at+gateWidth/2
     for(const b of w.bays.filter(b=>b.band==='outer')){
      const a=distanceAt(w.path,b.from),c=distanceAt(w.path,b.to)
      expect(c<=from+.01||a>=to-.01,`${d.key} ${b.kind}`).toBe(true)
     }
    }
   }
  }
 })
 it('numbers them round the bowl',()=>{
  const l=solve(makePreset(18))
  let n=0
  for(const z of l.zones){
   expect(gatesBefore(l,z.part)).toBe(n)
   for(const d of z.decks)n+=l.walks[d.key]?.gates.length??0
  }
  expect(n).toBeGreaterThan(4)
 })
})

describe('how tall a concourse is',()=>{
 it.each(all)('$name has rooms a storey tall under a ceiling the building has room for',({l})=>{
  for(const z of l.zones)for(const [i,d] of z.decks.entries()){
   const w=l.walks[d.key],next=z.decks[i+1]&&l.walks[z.decks[i+1].key]
   if(!w?.hosts)continue
   for(const b of w.bays)expect(b.head,d.key+' '+b.kind).toBeLessThanOrEqual(roomHeight+1e-6)
   // The route is never lower than a room on it, and stops short of the floor above.
   expect(w.soffit.outer).toBeGreaterThanOrEqual(Math.max(0,...w.bays.filter(b=>b.band==='outer').map(b=>b.head))-1e-6)
   expect(w.soffit.inner).toBeLessThanOrEqual(w.soffit.outer+1e-6)
   if(next&&w.soffit.outer>roomHeight)expect(w.soffit.outer,d.key).toBeLessThanOrEqual(next.floor-w.floor-.9+1e-6)
   // A narrow route is not made a slot.
   if(!w.open&&w.soffit.outer>roomHeight)expect(w.soffit.outer,d.key).toBeLessThanOrEqual(w.aisle*1.3+1e-6)
  }
 })
 it('raises the main concourse of a big ground well above its rooms',()=>{
  const tall=(name:string)=>{const {l}=all.find(x=>x.name===name)!;return l.walks['north:0'].soffit.outer}
  expect(tall('Hard Rock Stadium')).toBeGreaterThan(6)
  expect(tall('Harbor Park')).toBeGreaterThan(4.5)
  // A small stand has no more than its back wall gives it.
  expect(tall('Cedar Green')).toBeLessThan(3)
 })
 it('takes the height a brief gives, where the building has it',()=>{
  const {p}=all.find(x=>x.name==='Hard Rock Stadium')!
  const low=solve({...p,interiors:{...p.interiors!,look:{height:4}}}).walks['north:0']
  expect(low.soffit.outer).toBeCloseTo(4,5)
 })
})

describe('a concourse that looks into the bowl',()=>{
 const open=built.filter(x=>characterOf(x.p)!.overlook)
 it('is the main concourse of SoFi Stadium and Mercedes-Benz Stadium, and of no other',()=>{
  expect(open.map(x=>x.name).sort()).toEqual(['Mercedes-Benz Stadium','SoFi Stadium'])
  for(const {name,l} of all)expect(Object.values(l.walks).some(w=>w.open),name).toBe(open.some(x=>x.name===name))
 })
 it.each(open)('$name has it at the top of the lowest tier, from behind the back row to the outer wall',({p,l})=>{
  for(const z of l.zones){
   const d=z.decks[0],w=l.walks[d.key]
   expect(w.open,d.key).toBe(true)
   expect(w.floor).toBe(d.back.y0)
   // Nothing stands between the route and the bowl but suites, where the stand has them at this level.
   expect(w.bands.inner).toBe(0)
   expect(w.bays.every(b=>b.band==='outer')).toBe(true)
   expect(w.suited).toBe(p.stands[z.side].suites&&p.suites.location===0)
   expect(w.inner.d0-d.back.d0).toBeCloseTo(w.suited?Math.max(.1,d.config.rear-.76)+p.suites.depth+.3:d.config.rear,5)
   expect(w.width).toBeGreaterThan(12)
   // The levels above keep their tunnels.
   for(const up of z.decks.slice(1))expect(l.walks[up.key].open).toBe(false)
  }
  // All the way round it is one level.
  expect(new Set(l.zones.map(z=>l.walks[z.decks[0].key].floor.toFixed(2))).size).toBe(1)
 })
 it.each(open)('$name is walked along the rail on the tour, with no tunnel to follow',({p,l})=>{
  const stops=planTour(p,l),walk=stops.find(s=>s.id==='concourse')!
  expect(stops.some(s=>s.id==='tunnel')).toBe(false)
  const floor=Math.max(...l.zones.map(z=>l.walks[z.decks[0].key].floor))
  for(const shot of walk.shots){
   expect(shot.position.y).toBeCloseTo(floor+1.66,1)
   // The eye goes down into the bowl.
   expect(shot.target.y).toBeLessThan(shot.position.y-3)
  }
 })
 it('goes back to a walled concourse with tunnels when a brief says so',()=>{
  const {p}=open[0],l=solve({...p,interiors:{...p.interiors!,look:{...characterOf(p),overlook:false}}})
  expect(Object.values(l.walks).some(w=>w.open)).toBe(false)
  expect(l.walks['north:0'].portals.length).toBeGreaterThan(0)
 })
})

describe('a route under the seats',()=>{
 it('is not crossed by the walls of the tunnels that come out on it',()=>{
  // The one deep tier at Tottenham has its walkway under its back rows, and its tunnels used to run on through to the back of the tier.
  const {p,l}=built.find(x=>x.name==='Tottenham Hotspur Stadium')!,d=l.decks.find(x=>x.key==='east:0')!,w=l.walks[d.key]
  expect(w.apron).toBeLessThan(0);expect(w.inner.d0).toBeLessThan(d.back.d0)
  const c:Context={p,l,q:1,image:()=>undefined},solid=new MeshBasicMaterial({side:DoubleSide})
  const tier=bowl(c,d).map(part=>new Mesh(part.geometry,solid))
  // Look across each tunnel's mouth at the height of someone's eyes, from a metre before it to a metre after.
  for(const [a,b] of w.portals){
   const from=route(l,d.part,w,a-1/w.length,1.66),to=route(l,d.part,w,b+1/w.length,1.66),far=from.distanceTo(to)
   expect(new Raycaster(from,to.clone().sub(from).normalize(),0,far).intersectObjects(tier)).toHaveLength(0)
  }
 })
})

describe('signs',()=>{
 it.each(built)('$name has a sign for every name it uses',({p,l})=>{
  const look=lookOf(p,l),signs=signLayout(look,p.name)
  const ids=[...look.stands.map((_,i)=>'stand:'+i),...look.bars.map((_,i)=>'bar:'+i),...look.places.map((_,i)=>'place:'+i),'shop','club','section','exit','toilets','lifts','ahead:0','ahead:1','mural:0','art:3','poster:3','map',...Array.from({length:10},(_,i)=>'digit:'+i)]
  if(look.gates==='Compass')ids.push(...sides.map(s=>'gate:'+s))
  else if(look.gates!=='Plain')ids.push('gate:0','gate:'+(gateSigns-1))
  for(const [i,letter] of look.prefixes.entries())if(letter)ids.push('prefix:'+i)
  for(const id of ids){
   const c=signs.cells[id]
   expect(c,id).toBeDefined()
   expect(c[0]).toBeGreaterThanOrEqual(0);expect(c[2]).toBeLessThanOrEqual(1);expect(c[1]).toBeGreaterThanOrEqual(0);expect(c[3]).toBeLessThanOrEqual(1)
   expect(c[2]).toBeGreaterThan(c[0]);expect(c[3]).toBeGreaterThan(c[1])
   expect(signs.aspect[id]).toBeGreaterThan(0)
  }
 })
 it('gives no two signs the same part of the image',()=>{
  const {p,l}=built.find(x=>x.name==='Hard Rock Stadium')!,cells=Object.values(signLayout(lookOf(p,l),p.name).cells)
  for(const [i,a] of cells.entries())for(const b of cells.slice(i+1))expect(a[2]<=b[0]||b[2]<=a[0]||a[3]<=b[1]||b[3]<=a[1]).toBe(true)
 })
 it('numbers vomitories by the hundred of their level, or in one run',()=>{
  const {l}=built.find(x=>x.name==='Rose Bowl')!,north=l.decks.find(d=>d.key==='north:0')!,east=l.decks.find(d=>d.key==='east:0')!
  expect(sectionNumber(l,north,0)).toBe(101);expect(sectionNumber(l,north,0,true)).toBe(1)
  expect(sectionNumber(l,east,2,true)).toBe(sectionNumber(l,east,2)-100)
  expect(sectionNumber(l,east,0,true)).toBeGreaterThan(sectionNumber(l,north,0,true))
 })
 it('finds the lengths of wall between rooms',()=>{
  expect(gaps([[.2,.4],[.1,.25],[.7,.9]],100)).toEqual([[0,.1],[.4,.7],[.9,1]])
  // A gap too short to wall is left.
  expect(gaps([[.004,.5],[.503,1]],100)).toEqual([])
  expect(gaps([],50)).toEqual([[0,1]])
 })
 it('hangs signs inside the length of the route',()=>{
  for(const len of [20,60,168]){const at=hungSigns(len);expect(at.length).toBe(Math.max(1,Math.round(len/24)));for(const t of at){expect(t).toBeGreaterThan(0);expect(t).toBeLessThan(1)}}
 })
})

describe('drawing a concourse as a room',()=>{
 it.each(built)('$name draws its walls, ceiling, signs and named rooms',({p,l})=>{
  const signs=signLayout(lookOf(p,l),p.name)
  for(const q of [1,2] as const){
   const c:Context={p,l,q,image:()=>undefined,signs}
   const parts=l.decks.flatMap(d=>concourse(c,d)),names=new Set(parts.map(x=>x.name))
   expect(names.has('Concourse signs and graphics')).toBe(true)
   expect(names.has('Public concourse')).toBe(true)
   // An open-air ground with one level has no ceiling anywhere.
   expect(names.has('Concourse ceiling')).toBe(!(lookOf(p,l).ceiling==='Open'&&l.tiers===1))
   let vertices=0
   for(const part of parts){
    const box=part.geometry.boundingBox!,uv=part.geometry.getAttribute('uv')
    vertices+=part.geometry.getAttribute('position').count
    for(const v of [box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z])expect(Number.isFinite(v),part.name).toBe(true)
    expect(Math.max(Math.abs(box.min.x),Math.abs(box.max.x),Math.abs(box.min.z),Math.abs(box.max.z))).toBeLessThan(l.radius+60)
    if(part.name==='Concourse signs and graphics'){
     expect(part.finish).toBe('graphic');expect(part.lent).toBe(true)
     for(let i=0;i<uv.count;i++){expect(uv.getX(i)).toBeGreaterThanOrEqual(0);expect(uv.getX(i)).toBeLessThanOrEqual(1)}
    }
   }
   // About twice what plain rooms took. A phone draws at most the lower figure, and less when it struggles.
   expect(vertices).toBeLessThan(q>1?3.3e6:2.4e6)
  }
 },20000)
 it('draws without a sign image, as it does where there is no canvas',()=>{
  const {p,l}=built[0],c:Context={p,l,q:2,image:()=>undefined}
  const names=l.decks.flatMap(d=>concourse(c,d)).map(x=>x.name)
  expect(names).not.toContain('Concourse signs and graphics')
  expect(names).toContain('Concourse lighting and wayfinding')
 })
 it.each(all)('$name looks along its concourse from the middle of the route',({p,l})=>{
  const pose=presetPose('Concourse',p,l,1.6)
  for(const v of [pose.position,pose.target])for(const x of [v.x,v.y,v.z])expect(Number.isFinite(x)).toBe(true)
  expect(pose.position.distanceTo(pose.target)).toBeGreaterThan(3)
  expect(Math.hypot(pose.position.x,pose.position.z)).toBeLessThan(l.radius+20)
 })
})
