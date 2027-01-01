import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest'
import {Box3,OrthographicCamera,PerspectiveCamera,Vector3} from 'three'
import {makePreset,templates} from '../model/presets'
import type {Project} from '../model/project'
import {findDeck,solve} from '../engine/layout'
import {concourse} from '../geometry/concourse'
import type {Context,Part} from '../geometry/types'
import {StadiumModel,geometryKey,detailAt,sharpness,type Helper} from '../render/model'
import {rooms} from '../workers/rooms'
import {signLayout} from '../geometry/signage'
import {lookOf} from '../geometry/naming'
import {framed,route} from '../render/cameras'

const vertices=(parts:Part[])=>parts.reduce((n,x)=>n+x.geometry.getAttribute('position').count,0)
const bounds=(parts:Part[])=>parts.reduce((b,x)=>b.union(x.geometry.boundingBox!),new Box3())

describe('a concourse seen from far off',()=>{
 it.each(templates.map((t,i)=>[t.name,i] as const))('%s keeps its outline at a small part of the size',(_,i)=>{
  const p=makePreset(i),l=solve(p),c:Context={p,l,q:1,image:()=>undefined}
  let full=0,small=0
  // Two sides and a corner stand for the rest, which are drawn the same way.
  for(const d of l.decks.filter(d=>['north','ne','west'].includes(d.part))){
   const a=concourse(c,d),b=concourse(c,d,true)
   full+=vertices(a);small+=vertices(b)
   for(const part of b){expect(part.layer).toBe('concourse');expect(part.target).toBe('concourse');expect(part.level).toBe(d.level)}
   if(!a.length){expect(b).toHaveLength(0);continue}
   // Nothing swaps in or out beyond what the full drawing takes up, so a concourse does not change shape as the camera nears it.
   const box=bounds(a).expandByScalar(.6),rough=bounds(b)
   for(const v of [...rough.min.toArray(),...rough.max.toArray()])expect(Number.isFinite(v)).toBe(true)
   expect(box.containsBox(rough),d.key).toBe(true)
   // Where a concourse is open to the sky its 4.3 m light posts are the tallest thing on it, and too thin to draw from far off.
   if(l.walks[d.key]?.hosts)for(const axis of ['x','y','z'] as const)expect(rough.max[axis]-rough.min[axis],d.key+axis).toBeGreaterThan((box.max[axis]-box.min[axis])*(axis==='y'?.5:.6))
  }
  expect(small).toBeLessThan(full*.3)
 })
 it('is the slab itself in a draft, which has nothing to leave out',()=>{
  const p=makePreset(0),l=solve(p),c:Context={p,l,q:0,image:()=>undefined}
  expect(vertices(concourse(c,l.decks[0],true))).toBe(vertices(concourse(c,l.decks[0])))
 })
})

describe('how sharply a concourse shows',()=>{
 const line=[0,0,0,10,0,0]
 it('falls with distance and with a wider lens',()=>{
  const c=new PerspectiveCamera(60,1);c.position.set(0,0,100)
  const here=sharpness(c,900,line)
  c.position.z=200;expect(sharpness(c,900,line)).toBeLessThan(here*.55)
  c.position.z=100;c.fov=30;expect(sharpness(c,900,line)).toBeGreaterThan(here*1.8)
 })
 it('follows the zoom of a flat projection and leaves out what is off the picture',()=>{
  const c=new OrthographicCamera(-50,50,50,-50,.1,500);c.position.set(0,0,100);c.updateMatrixWorld();c.updateProjectionMatrix()
  expect(sharpness(c,900,line)).toBeCloseTo(9)
  expect(sharpness(c,900,[400,0,0])).toBe(0)
 })
})

describe('drawing the rooms near the camera',()=>{
 // Signs and turf are painted on canvases, which these tests do not look at.
 beforeAll(()=>{
  const pen:unknown=new Proxy(()=>{},{get:(_,k)=>k==='canvas'?{width:1024,height:1024}:k==='width'?10:k===Symbol.toPrimitive?()=>0:pen,apply:()=>pen,set:()=>true})
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>pen})})
 })
 afterAll(()=>{vi.unstubAllGlobals()})
 const height=900,project=():Project=>makePreset(0)
 function open(p=project(),spawn?:()=>Helper|undefined){
  const l=solve(p),m=new StadiumModel(spawn),camera=new PerspectiveCamera(27,1.6)
  m.fitted=new Set();m.update(p,l,1);m.style('Realistic',[],0)
  const outside=()=>{const pose=framed(l,p,1.6,{fov:27});camera.fov=27;camera.position.copy(pose.position)}
  const inside=(key='north:0')=>{camera.fov=74;camera.position.copy(route(l,key.split(':')[0] as 'north',l.walks[key],.5,1.66))}
  outside()
  return{p,l,m,camera,outside,inside}
 }
 const size=(m:StadiumModel,key?:string)=>m.items.filter(i=>i.tag.layer==='concourse'&&(!key||i.tag.part+':'+i.tag.level===key)).reduce((n,i)=>n+i.mesh.geometry.getAttribute('position').count,0)

 it('rebuilds the shared stair when an edit changes only the extra stand risers',()=>{
  const p=project(),east=p.stands.east.tiers[0]
  p.stands.north.tiers[0].rows=1
  Object.assign(east,{rows:5,rake:'Manual',rise:.3})
  const {m,l}=open(p)
  const stair=(model:StadiumModel)=>model.items.find(x=>x.tag.target==='ne:0'&&x.tag.name==='Stepped deck')!.mesh.geometry
  const landing=(model:StadiumModel)=>model.items.find(x=>x.tag.part==='ne'&&x.tag.name==='Tier 1 rakers and landing')!.mesh.geometry
  const previous=stair(m),previousLanding=landing(m)
  east.rise=.4
  const edited=solve(p)
  expect(geometryKey(findDeck(l,'ne:0')!)).toEqual(geometryKey(findDeck(edited,'ne:0')!))
  m.update(p,edited,1)
  const fresh=open(p).m
  expect(stair(m)).not.toBe(previous)
  expect(landing(m)).not.toBe(previousLanding)
  for(const part of [stair,landing])expect(part(m).getAttribute('position').array).toEqual(part(fresh).getAttribute('position').array)
  fresh.dispose()
  m.dispose()
 })
 it('refreshes suite face colours after a lounge edit without moving vertices',()=>{
  const {p,m}=open()
  const suite=(model:StadiumModel)=>model.items.find(i=>i.tag.part==='north'&&i.tag.name==='Hospitality suites')!.mesh.geometry
  const old=suite(m)
  p.concourse.look={lounge:'Classic'}
  m.update(p,solve(p),1)
  const fresh=open(p).m
  const updated=suite(m)
  expect(updated).not.toBe(old)
  expect(updated.attributes.position.array).toEqual(old.attributes.position.array)
  expect(updated.attributes.color.array).not.toEqual(old.attributes.color.array)
  expect(updated.attributes.color.array).toEqual(suite(fresh).attributes.color.array)
  m.dispose()
  fresh.dispose()
 })
 it('rebuilds just the affected support and guard meshes after suite edits',()=>{
  const p=makePreset(5),{m}=open(p)
  const geometry=(model:StadiumModel,name:string)=>model.items.find(x=>x.tag.part==='north'&&x.tag.name===name&&(name!=='Rails and portals'||x.tag.level===0))!.mesh.geometry
  const post='Columns and transfers',rail='Rails and portals',oldPost=geometry(m,post),oldRail=geometry(m,rail)
  p.suites.depth+=1
  m.update(p,solve(p),1)
  const fresh=open(p).m
  expect(geometry(m,post)).not.toBe(oldPost)
  expect(geometry(m,rail)).toBe(oldRail)
  expect(geometry(m,post).getAttribute('position').array).toEqual(geometry(fresh,post).getAttribute('position').array)
  p.stands.north.suites=false
  m.update(p,solve(p),1)
  expect(geometry(m,rail)).not.toBe(oldRail)
  expect(geometry(m,rail).getAttribute('position').count).toBeGreaterThan(oldRail.getAttribute('position').count)
  fresh.dispose()
  m.dispose()
 })
 it('draws every concourse in full where nothing streams, as an export does',()=>{
  const p=project(),l=solve(p),m=new StadiumModel(),c:Context={p,l,q:1,image:()=>undefined}
  m.update(p,l,1)
  expect(size(m)).toBeGreaterThan(l.decks.reduce((n,d)=>n+vertices(concourse(c,d)),0)*.9)
  expect(m.stream(new PerspectiveCamera(),height)).toBe(false)
  m.dispose()
 })
 it('holds outlines from outside, rooms from inside, and frees them on the way out',()=>{
  const {m,l,camera,outside,inside}=open(),start=size(m)
  expect(m.stream(camera,height)).toBe(false);expect(m.fitted!.size).toBe(0)
  inside();m.stream(camera,height)
  expect(m.fitted!.has('north:0')).toBe(true);expect(m.fitted!.has('south:0')).toBe(false)
  expect(m.fitted!.size).toBeLessThan(l.decks.length/2)
  expect(size(m,'north:0')).toBeGreaterThan(8000)
  // What is drawn later is shown and placed as the rest of the model is.
  for(const i of m.items.filter(i=>i.tag.layer==='concourse')){expect(i.mesh.visible).toBe(true);expect(i.mesh.parent).toBe(m.group)}
  const freed=new Set<string>()
  for(const i of m.items)if(i.tag.part==='north'&&i.tag.layer==='concourse')i.mesh.geometry.addEventListener('dispose',()=>freed.add(i.mesh.uuid))
  outside();m.stream(camera,height)
  expect(m.fitted!.size).toBe(0);expect(size(m)).toBe(start);expect(freed.size).toBeGreaterThan(3);expect(m.group.children).toHaveLength(m.items.length)
  m.dispose()
 })
 it('keeps a concourse until the camera is well clear of where it loaded',()=>{
  const {m,camera,inside}=open()
  inside();const from=camera.position.clone(),away=new Vector3(from.x,0,from.z).normalize()
  const at=(d:number)=>{camera.position.copy(from).addScaledVector(away,d);m.stream(camera,height);return m.fitted!.has('north:0')}
  const walk=(m as unknown as {walks:Map<string,{line:number[]}>}).walks.get('north:0')!.line
  let edge=0;while(sharpness(camera,height,walk)>=detailAt.load){edge+=2;camera.position.copy(from).addScaledVector(away,edge)}
  expect(at(edge+2)).toBe(false);expect(at(edge-4)).toBe(true);expect(at(edge+2)).toBe(true);expect(at(edge*2.5)).toBe(false)
  m.dispose()
 })
 it('spreads the drawing over many frames, and always moves on',()=>{
  const {p,l,m,camera,inside}=open(),c:Context={p,l,q:1,image:()=>undefined}
  let frames=1,done=0
  inside()
  while(m.stream(camera,height,0)){expect(m.fitted!.size-done).toBeLessThan(2);done=m.fitted!.size;frames++;if(frames>9999)break}
  expect(m.fitted!.size).toBeGreaterThan(1);expect(frames).toBeGreaterThan(m.fitted!.size*5);expect(frames).toBeLessThan(9999)
  // Drawn a step at a time, the rooms come out as they do in one go.
  expect(size(m,'north:0')).toBeGreaterThan(vertices(concourse(c,l.decks.find(d=>d.key==='north:0')!))*.9)
  m.dispose()
 })
 it('waits for the rooms it lands among, and for no others',()=>{
  const {m,camera,inside}=open()
  inside();expect(m.stream(camera,height,0,true)).toBe(true)
  expect(m.fitted!.has('north:0')).toBe(true);expect(m.fitted!.size).toBeLessThan(4)
  m.dispose()
 })
 it('starts a concourse again where an edit changes it part way through',()=>{
  const {p,m,camera,inside}=open()
  inside();m.stream(camera,height,0);m.stream(camera,height,0)
  const edited=structuredClone(p);edited.concourse.furniture=!p.concourse.furniture
  const l=solve(edited);m.update(edited,l,1);m.style('Realistic',[],0);m.stream(camera,height)
  const whole=new StadiumModel();whole.update(edited,l,1)
  expect(size(m,'north:0')).toBe(size(whole,'north:0'))
  m.dispose();whole.dispose()
 })
 it('draws no rooms in a concourse that is hidden',()=>{
  const {m,camera,inside}=open({...project(),hidden:['concourse']})
  inside();m.stream(camera,height)
  expect(m.fitted!.size).toBe(0)
  m.dispose()
 })
 it('keeps what is loaded through an edit, and drops a tier that is taken away',()=>{
  const {p,m,camera,inside}=open()
  inside('north:1');m.stream(camera,height)
  expect(m.fitted!.has('north:1')).toBe(true)
  const before=m.items.filter(i=>i.tag.layer==='concourse').map(i=>i.mesh.uuid)
  const color=structuredClone(p);color.seating.pattern.primary='#336699'
  m.update(color,solve(color),1);expect(m.items.filter(i=>i.tag.layer==='concourse').map(i=>i.mesh.uuid)).toEqual(before)
  const low=structuredClone(p);low.stands.north.tiers.pop()
  m.update(low,solve(low),1);expect(m.fitted!.has('north:1')).toBe(false)
  m.dispose()
 })
 describe('with a helper',()=>{
  /** The worker's own code, run here, with what passes between them sent and moved as a browser does. */
  function helper(){
   const queue:(()=>void)[]=[],draw=rooms(),sent:string[]=[]
   const h:Helper={onmessage:null,onerror:null,terminate:()=>{queue.length=0},postMessage(ask){
    const copy=structuredClone(ask);sent.push('scene' in ask?'scene':ask.key)
    queue.push(()=>{const {answer,transfer}=draw(copy);if(answer)h.onmessage?.({data:structuredClone(answer,{transfer})})})
   }}
   /** Let the helper answer, and the view look again after each answer, as it does in a browser. */
   const flush=(m:StadiumModel,camera:PerspectiveCamera)=>{let n=0;while(queue.length&&n++<999){queue.shift()!();m.stream(camera,height,16)}return n}
   return{h,queue,sent,flush}
  }
  const bytes=(a:{array:ArrayLike<number>&{buffer:ArrayBufferLike;byteOffset:number;byteLength:number}})=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)
  const measured=templates.findIndex((_,i)=>solve(makePreset(i)).plan.venue)
  it.each([['a drawn bowl',0],['a measured venue',measured]])('draws in the helper just what it draws on the page, for %s',(_,i)=>{
   expect(i).toBeGreaterThanOrEqual(0)
   const {h,queue,flush}=helper(),{p,l,m,camera,inside}=open(makePreset(i),()=>h),c:Context={p,l,q:1,close:true,image:()=>undefined,signs:signLayout(lookOf(p,l),p.equipment.name||p.name)}
   inside()
   // Nothing waits on the page: the helper has it in hand.
   expect(m.stream(camera,height,16)).toBe(false);expect(m.fitted!.size).toBe(0);expect(queue.length).toBeGreaterThan(0)
   let shown=0;m.onDrawn=()=>shown++
   flush(m,camera)
   expect(m.fitted!.has('north:0')).toBe(true);expect(shown).toBeGreaterThanOrEqual(m.fitted!.size)
   const items=m.slots.get('north:0 walk')!.items,direct=concourse(c,l.decks.find(d=>d.key==='north:0')!)
   expect(items.map(x=>x.tag.name)).toEqual(direct.map(x=>x.name))
   direct.forEach((x,j)=>{
    const g=items[j].mesh.geometry
    for(const [name,a] of Object.entries(x.geometry.attributes))expect(bytes(g.getAttribute(name) as never).equals(bytes(a as never)),name).toBe(true)
    expect(bytes(g.index! as never).equals(bytes(x.geometry.index! as never))).toBe(true)
    expect(g.boundingSphere!.equals(x.geometry.boundingSphere!)).toBe(true)
    expect(items[j].broad).toBe(x.broad)
    if(items[j].tag.lent)expect(items[j].tag.map).toBeDefined()
    expect(items[j].mesh.visible).toBe(true);expect(items[j].mesh.parent).toBe(m.group)
   })
   m.dispose()
  })
  it('still draws the rooms it lands among at once, and hands on the rest',()=>{
   const {h,queue,sent}=helper(),{m,camera,inside}=open(project(),()=>h)
   inside();m.stream(camera,height,16,true)
   expect(m.fitted!.has('north:0')).toBe(true);expect(queue.length).toBeGreaterThan(0);expect(sent).not.toContain('north:0')
   m.dispose()
  })
  it('gives it no more than two at a time, and sends the design once',()=>{
   const {h,queue,sent,flush}=helper(),{m,camera,inside}=open(project(),()=>h)
   inside();for(let i=0;i<5;i++)m.stream(camera,height,16)
   expect(queue.length).toBe(3);expect(sent.filter(x=>x==='scene')).toHaveLength(1)
   flush(m,camera);expect(m.fitted!.size).toBeGreaterThan(2);expect(sent.filter(x=>x==='scene')).toHaveLength(1)
   m.dispose()
  })
  it('matches a fresh set of outlines after a row edit redistributes rooms',()=>{
   const {p,m}=open()
   p.stands.north.tiers[1].rows++
   m.update(p,solve(p),1)
   const fresh=open(p).m
   for(const [key,slot] of fresh.slots){
    if(!key.endsWith(' walk'))continue
    const edited=m.slots.get(key)!.items
    expect(edited).toHaveLength(slot.items.length)
    for(const [i,item] of slot.items.entries()){
     const g=item.mesh.geometry,h=edited[i].mesh.geometry
     expect(edited[i].broad).toBe(item.broad)
     expect(h.boundingSphere!.equals(g.boundingSphere!)).toBe(true)
     expect(bytes(h.index!).equals(bytes(g.index!))).toBe(true)
     for(const name of Object.keys(g.attributes)){
      expect(bytes(h.attributes[name] as never).equals(bytes(g.attributes[name] as never)),key+' '+name).toBe(true)
     }
    }
   }
   fresh.dispose();m.dispose()
  })
  it('keeps the outline when the camera leaves before a room arrives',()=>{
   const {h,queue,sent,flush}=helper(),{m,camera,inside,outside}=open(project(),()=>h)
   inside();m.stream(camera,height,16)
   const key=sent[1],outline=m.slots.get(key+' walk')
   expect(queue).toHaveLength(3)
   outside();m.stream(camera,height,16)
   while(queue.length)queue.shift()!()
   expect(m.fitted!.size).toBe(0)
   expect(m.slots.get(key+' walk')).toBe(outline)
   inside();m.stream(camera,height,16);flush(m,camera)
   expect(m.fitted!.has(key)).toBe(true)
   m.dispose()
  })
  it('keeps a fitted room when the camera returns before the outline arrives',()=>{
   const {h,queue,sent}=helper(),{m,camera,inside,outside}=open(project(),()=>h)
   inside();m.stream(camera,height)
   outside();m.stream(camera,height,16)
   const key=sent[1],room=m.slots.get(key+' walk')
   expect(m.fitted!.has(key)).toBe(true)
   inside(key);m.stream(camera,height,16)
   queue.shift()!();queue.shift()!()
   expect(m.fitted!.has(key)).toBe(true)
   expect(m.slots.get(key+' walk')).toBe(room)
   m.dispose()
  })
  it('reuses a pending room if the camera returns while it is still being built',()=>{
   const {h,queue,sent}=helper(),{m,camera,inside,outside}=open(project(),()=>h)
   inside();m.stream(camera,height,16)
   outside();m.stream(camera,height,16)
   inside();m.stream(camera,height,16)
   while(queue.length)queue.shift()!()
   expect(sent).toHaveLength(3)
   expect(m.fitted!.size).toBe(2)
   m.dispose()
  })
  it('throws away what an edit has overtaken',()=>{
   const {h,flush}=helper(),{p,m,camera,inside}=open(project(),()=>h)
   inside();m.stream(camera,height,16)
   const edited=structuredClone(p);edited.concourse.furniture=!p.concourse.furniture
   const l=solve(edited);m.update(edited,l,1);m.style('Realistic',[],0)
   flush(m,camera)
   const whole=new StadiumModel();whole.update(edited,l,1)
   expect(m.fitted!.has('north:0')).toBe(true);expect(size(m,'north:0')).toBe(size(whole,'north:0'))
   m.dispose();whole.dispose()
  })
  it('on an edit redraws at once only the rooms round the camera',()=>{
   const {h,flush}=helper(),{p,m,camera,inside}=open(project(),()=>h)
   inside();m.stream(camera,height,16);flush(m,camera)
   const before=m.fitted!.size;expect(before).toBeGreaterThan(1)
   const edited=structuredClone(p);edited.concourse.furniture=!p.concourse.furniture
   m.update(edited,solve(edited),1)
   expect(m.fitted!.has('north:0')).toBe(true);expect(m.fitted!.size).toBeLessThan(before)
   flush(m,camera);m.stream(camera,height,16);flush(m,camera);expect(m.fitted!.size).toBe(before)
   m.dispose()
  })
  it('draws on the page once the helper fails',()=>{
   const h:Helper={onmessage:null,onerror:null,terminate(){},postMessage(){queueMicrotask(()=>h.onerror?.())}}
   const {m,camera,inside}=open(project(),()=>h)
   inside();m.stream(camera,height,16);h.onerror!()
   expect(m.stream(camera,height)).toBe(false);expect(m.fitted!.has('north:0')).toBe(true)
   m.dispose()
  })
 })
})
