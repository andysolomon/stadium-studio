// Standalone visual study. No editor, saved projects, analytics or network calls.
import {
  BackSide, Color, Mesh, PerspectiveCamera, ShaderMaterial, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'
import {balconyRows} from '../../src/engine/balcony'
import {solve} from '../../src/engine/layout'
import {suiteFront} from '../../src/engine/suite-section'
import {bayFrame} from '../../src/geometry/interiors'
import {Sweep} from '../../src/geometry/surface'
import {Parts} from '../../src/geometry/types'
import {makePreset, templates} from '../../src/model/presets'
import {presetPose, vec} from '../../src/render/cameras'
import {Lighting} from '../../src/render/lighting'
import {StadiumModel} from '../../src/render/model'
import {tourPose} from '../../src/render/tour'
import {planTours} from '../../src/render/tours'
import {arrivals} from '../../src/site/streets'
import {walkFrom} from './walk'
import {closeUp} from './chairs'
import {pitchArrival} from './flight'

const el = (id:string) => document.getElementById(id)!
const canvas = el('stage') as HTMLCanvasElement
const status = el('status')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const destinations = document.querySelectorAll<HTMLButtonElement>('button[data-go]')
type Place = 'overview'|'gate'|'pitch'|'club'|'balcony'
type AtChair = 'row'|'sit'|'stand'

function openStudy() {
  const scene = new Scene()
  const renderer = new WebGLRenderer({canvas,antialias:true})
  const camera = new PerspectiveCamera(66,1,.048,6000)
  const lights = new Lighting(scene,renderer)
  const model = new StadiumModel()
  scene.add(model.group)
  const preset = templates.findIndex(t=>t.name==='Port Union')
  if (preset<0) throw new Error('Port Union is missing from the preset library.')
  const p = makePreset(preset)
  Object.assign(p.seating.pattern,{kind:'Solid',primary:'#981f2b'})
  for (const side of ['north','south','east','west']) {
    p.seating.overrides[side+':1'] = {...p.seating.pattern,kind:'Lettering',
      text:side==='north'||side==='south'?'PORT UNION':'PUFC',track:.06,weight:900,size:.76}
  }
  p.sport.color = '#55733b'
  Object.assign(p.lighting,{preset:'Golden hour',sun:72,exposure:.94})
  const l = solve(p)
  const quality = innerWidth<700 ? 1 : 2
  model.update(p,l,quality)
  const parts = new Parts({layer:'site',target:'site'})
  arrivals({p,l,q:quality,image:()=>undefined},{...p.site,density:.94},parts,false)
  model.site('forecourt',()=>parts.list)
  lights.environment()
  const path = pitchArrival(p,l)
  const club = planTours(p,l).find(t=>t.id==='rooms')!.stops.find(t=>t.id==='club-1')!
  // Clip the lower south concourse around its actual, straight-fronted club.
  const walk = l.walks['south:0']
  const bay = walk.bays.find(b=>b.kind==='lounge')!
  const frame = bayFrame(new Sweep(l.plan,'south'),walk,bay)
  const center = vec(frame.point(0,bay.depth/2,0))
  const half = new Vector3(bay.depth/2+.04,1.38,bay.width/2+.05)
  const cut = new Vector3(center.x,center.y+1.14,center.z)
  const planes = [new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)].flatMap(axis=>[
    new Plane(axis,axis.dot(half)-axis.dot(cut)),new Plane(axis.clone().negate(),axis.dot(half)+axis.dot(cut)-(axis.y===0?.32:0)),
  ])
  // A genuine fitted row, indexed only within this study. Keep the bowl count unchanged.
  const deck = l.zones.find(z=>z.part==='north')!.decks[p.suites.location]
  const room = l.interiors!.rooms.north!.filter(b=>b.kind==='suite')
    .sort((a,b)=>Math.abs(a.from+a.to-1)-Math.abs(b.from+b.to-1))[0]
  const row = balconyRows(l.plan,'north',suiteFront(deck),room,p.suites.balcony,p.suites.seats)[0]
  const middle = vec(row[0]).lerp(vec(row.at(-1)!),.5)
  const {chairs,pointTo}=closeUp(model,row)
  scene.add(chairs)
  // Draw an expanded reverse shell around the selected instance, even at a distance.
  const outline = new Mesh(chairs.geometry,new ShaderMaterial({
    side:BackSide,
    vertexShader:`void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      eye.xyz+=normalize(normalMatrix*normal)*(-eye.z)*.003;
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader:'void main(){gl_FragColor=vec4(1.,.86,.51,1.);}',
  }))
  outline.matrixAutoUpdate=false
  function highlight() {
    chairs.getMatrixAt(chosen,outline.matrix)
    outline.matrixWorldNeedsUpdate=true
    pointTo(outline.visible?chosen:-1)
  }
  scene.add(outline)
  const ray = new Raycaster()
  const lamps = model.items.filter(i=>i.tag.layer==='concourse' && i.tag.part==='south' && i.tag.level===0)
  // The interiors are prelit. Clone the finishes for this room study so switching
  // the fixtures and their baked contribution never tints other concourses.
  const finishes = lamps.filter(i=>i.tag.finish==='interior').map(i=>{
    const paint=i.mesh.material.clone()
    const base=paint.color.clone()
    return {mesh:i.mesh,paint,base}
  })
  let place:Place='gate',mode:AtChair='row',chosen=1
  let daylight=false,accent=true,inside=false
  let flight:number|undefined,raf=0
  let aspect=1
  let walkView:ReturnType<typeof walkFrom>|undefined
  const labels:Record<Place,string> = {overview:'Stadium overview',gate:'South entrance',pitch:'South-east corner',club:'Cargo Club · South stand',balcony:'North stand · Suite balcony'}
  const pressed = (id:string,on:boolean) => el(id).setAttribute('aria-pressed',String(on))
  function refresh() {
    const atRow=place==='balcony',selected=atRow && mode!=='row',inClub=place==='club'
    for (const b of destinations) {
      if (!walkView&&b.dataset.go===place) b.setAttribute('aria-current','location')
      else b.removeAttribute('aria-current')
    }
    el('location').textContent = walkView?(inClub?'Walk from Cargo Club':'Walk from the pitch'):flight!==undefined?'Over the south stand':labels[place]
    el('flight').textContent = flight!==undefined?'Skip flight':place==='pitch'?'Replay flight':'Fly to pitch'
    el('light').textContent = daylight?'Golden hour':'Daylight'
    el('light').title='Switch to '+el('light').textContent
    el('light').hidden=inClub
    el('progress').hidden=flight===undefined
    el('club').hidden=!inClub||!!walkView
    el('startWalk').hidden=!!walkView||flight!==undefined||!(place==='pitch'||inClub&&inside)
    el('walk').hidden=!walkView
    el('choices').hidden=!atRow
    el('stand').hidden=!selected
    el('row').hidden=!selected
    el('aim').hidden=!selected
    el('take').textContent=selected?'Seated':'Sit in chair '+(chosen+1)
    el('map').toggleAttribute('hidden',!(atRow||inClub||place==='pitch'&&flight===undefined))
    const note=el('note')
    note.hidden=!(atRow||inClub||walkView)
    note.textContent=walkView?'Drag to look · Use WASD or the arrows to walk':inClub?(inside?'Inside Cargo Club':'Cargo Club · Cutaway of the lower concourse'):
      selected?'Chair '+(chosen+1)+' of '+row.length+' · '+(mode==='sit'?'1.15 m':'1.68 m')+' eye height · Ring marks field center':
      'Choose a balcony chair or use the arrows'
    pressed('room',inside);pressed('doll',!inside);pressed('accent',accent)
    pressed('take',mode==='sit');pressed('stand',mode==='stand')
    outline.visible=atRow&&!selected
    chairs.visible=!inClub
    highlight()
    el('take').classList.toggle('primary',!selected)
    p.lighting.preset=daylight?'Daylight':'Golden hour'
    p.lighting.exposure=daylight?1:.94
    model.style('Realistic',[],0)
    lights.update(p,l,false,false,quality,false)
    const doll=inClub&&!inside
    renderer.clippingPlanes=doll?planes:[]
    if(inClub) {
      if(doll) {
        for(const {tag,mesh} of model.items)mesh.visible=tag.layer==='concourse'&&tag.part==='south'&&tag.level===0
        lights.sky.visible=lights.contact.visible=lights.ground.visible=false
        scene.background=new Color('#e6dece')
      }
      for(const {mesh,tag} of lamps)if(tag.finish==='lamp')mesh.visible=accent
      for(const {mesh,paint,base} of finishes) {
        paint.color.copy(base).multiply(accent?new Color(1.24,1.07,.94):new Color(.57,.58,.61))
        mesh.material=paint
      }
    }
  }
  function pose(t:number) {
    if(walkView)return walkView.pose
    if(place==='overview')return presetPose('Aerial',p,l,aspect)
    if(place==='gate'||place==='pitch')return tourPose(path,place==='gate'?0:t,aspect)
    if(place==='club'){
      if(inside)return tourPose(club,.74,aspect)
      const scale=Math.max(1.04,1.39/aspect)
      return {position:center.clone().add(new Vector3(19,19,10).multiplyScalar(scale)),target:cut.clone().add(new Vector3(0,-.64,0)),fov:31}
    }
    if(mode==='row')return {position:middle.clone().add(new Vector3(1.17,1.43,3.30)),target:middle.clone().add(new Vector3(-.1,.68,.22)),fov:aspect<.85?85:66}
    return {position:vec(row[chosen]).add(new Vector3(0,mode==='sit'?1.15:1.68,0)),target:new Vector3(),fov:63}
  }
  function draw(t=1) {
    const {position,target,fov}=pose(t)
    camera.position.copy(position);camera.fov=fov;camera.aspect=aspect
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld()
    model.lod(camera,false,false)
    renderer.render(scene,camera)
    const at=place==='club'&&!inside?center:position
    const heading=Math.atan2(-(target.z-position.z),-(target.x-position.x))*180/Math.PI
    const scale=Math.min(1,118/Math.abs(at.z),91/Math.abs(at.x))
    el('marker').setAttribute('transform',`translate(${-at.z*scale} ${at.x*scale}) rotate(${heading})`)
  }
  function leaveWalk(){
    walkView?.dispose();walkView=undefined
  }
  function show(to:Place) {
    leaveWalk()
    cancelAnimationFrame(raf)
    flight=undefined;place=to;mode='row';inside=false
    canvas.style.cursor=''
    refresh();draw()
  }
  function play(now:number) {
    if(flight===undefined)return
    const f=Math.max(0,Math.min(1,(now-flight)/6700))
    el('progress').style.transform='scaleX('+f+')'
    draw(f*f*(3-2*f))
    if(f<1)raf=requestAnimationFrame(play)
    else show('pitch')
  }
  function fly() {
    leaveWalk()
    if(flight!==undefined){show('pitch');return}
    canvas.style.cursor='';mode='row';inside=false
    place='pitch';flight=performance.now()
    refresh();play(flight)
  }
  function resize() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,2048/Math.max(w,h)))
    renderer.setSize(w,h,false);aspect=w/h
    if(flight===undefined)draw()
  }
  function pick(event:PointerEvent) {
    if(place!=='balcony'||mode!=='row')return -1
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new Vector2((event.clientX-r.left)*2/r.width-1,1-(event.clientY-r.top)*2/r.height),camera)
    return ray.intersectObject(chairs,false)[0]?.instanceId ?? -1
  }
  function seat(to:AtChair,step=0) {
    chosen=(chosen+step+row.length)%row.length
    mode=to;canvas.style.cursor=''
    refresh();draw()
  }
  canvas.onpointermove=e=>{
    if(walkView)return
    const i=pick(e)
    canvas.style.cursor=i<0?'':'pointer'
    if(i>=0&&i!==chosen){chosen=i;highlight();el('take').textContent='Sit in chair '+(i+1);draw()}
  }
  let press: PointerEvent|undefined
  canvas.onpointerdown=e=>{
    press=place==='balcony'&&mode==='row'&&e.isPrimary&&e.button===0?e:undefined
  }
  canvas.onpointercancel=()=>{press=undefined}
  canvas.onpointerup=e=>{
    const start=press
    press=undefined
    if(!start||start.pointerId!==e.pointerId||Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>6)return
    const i=pick(e)
    if(i>=0){chosen=i;seat('sit')}
  }
  for(const button of destinations)button.onclick=()=>{
    const to=button.dataset.go as Place
    if(to==='pitch'&&place==='gate'&&!motion.matches)fly()
    else show(to)
  }
  el('startWalk').onclick=()=>{
    walkView=walkFrom(model,camera,canvas,place==='club'?center.y:0,draw)
    refresh();draw()
    el('leave').focus()
  }
  el('leave').onclick=()=>{leaveWalk();refresh();draw();el('startWalk').focus()}
  el('flight').onclick=fly
  el('light').onclick=()=>{daylight=!daylight;refresh();if(flight===undefined)draw()}
  el('back').onclick=()=>seat(mode,-1)
  el('next').onclick=()=>seat(mode,1)
  el('stand').onclick=()=>seat('stand')
  el('take').onclick=()=>seat('sit')
  el('row').onclick=()=>seat('row')
  el('doll').onclick=()=>{inside=false;refresh();draw()}
  el('room').onclick=()=>{inside=true;refresh();draw()}
  el('accent').onclick=()=>{accent=!accent;refresh();draw()}
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(walkView)el('leave').click()
      else if(flight!==undefined)show('pitch')
      else if(mode!=='row')seat('row')
      else show('overview')
    }
  })
  window.addEventListener('resize',resize)
  canvas.addEventListener('webglcontextlost',()=>{status.hidden=false;status.textContent='Graphics paused. Reload this study to try again.'})
  show('gate'); resize()
  el('interface').hidden=false
  status.hidden=true
}
try { openStudy() }
catch(error) {
  console.error(error)
  status.textContent='The study could not load. Open the packed HTML in a browser with WebGL 2 and hardware acceleration enabled.'
}
