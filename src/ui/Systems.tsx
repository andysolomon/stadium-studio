import {balconyReport} from '../engine/balcony'
import {Paintbrush,PenTool} from 'lucide-react'
import {type Target,roofTypes,facadeStyles,frameTypes,isSide,lights,seatStyles,patternTypes,sides} from '../model/project'
import {type Interiors,type Kind,archetypes,modules,usualCodes} from '../interiors/modules'
import {routesFor} from '../interiors/routes'
import {briefFor} from '../interiors/brief'
import {facings,finishes,type Finishing} from '../interiors/look'
import {lookOf} from '../geometry/naming'
import {accessCodes,egressCodes,saleCodes,sanitaryCodes} from '../interiors/standards'
import {edit,editStand,goView,select,set,useEditor} from '../app/store'
import {builtRoof,enclosed} from '../engine/layout'
import {PanelGroup,Select,Numeric,Toggle,ColorField,TextField} from './controls'
import {ArtUpload} from './TierEditor'

type System='roof'|'facade'|'concourse'|'structure'|'seating'|'suites'|'crowd'|'lighting'|'equipment'
function useFields<K extends System>(group:K){
 const a=useEditor(e=>e.project[group])
 type Key=keyof typeof a
 const change=(key:Key,label:string,v:string|number|boolean|undefined)=>edit(label,p=>Object.assign(p[group],{[key]:v}))
 const number=(key:Key,label:string,min:number,max:number,step=1,unit='',slider=false)=>
 <Numeric key={String(key)} {...{min,max,step,label,unit,slider}} value={a[key] as number} onChange={v=>change(key,label,v)}/>
 const length=(key:Key,label:string,min:number,max:number,step=.1,slider=false)=>number(key,label,min,max,step,'m',slider)
 const pct=(key:Key,label:string,min=0,max=1)=>
 number(key,label,min,max,.01,'%',true)
 const color=(key:Key,label:string)=><ColorField label={label} value={a[key] as string} onChange={v=>change(key,label,v)}/>
 const toggle=(key:Key,label:string)=><Toggle label={label} checked={a[key] as boolean} onChange={v=>change(key,label,v)}/>
 const choice=(key:Key,label:string,values:readonly string[])=><Select label={label} value={a[key] as string} items={values} onChange={v=>change(key,label,v)}/>
 return{a,change,number,length,pct,color,toggle,choice}
}
export function RoofEditor(){
 const {a,choice,number,length,pct,color}=useFields('roof')
 const l=useEditor(e=>e.layout)
 /** A surveyed roof keeps its built form, so only its finishes and any moving panels can change. */
 const drawn=a.kind==='Freeform',built=builtRoof(a.kind),slides=a.kind==='Surveyed'&&l.plan.venue?.slides
 return <>
 <PanelGroup title="Canopy">
 {choice('kind','Roof type',roofTypes.filter(k=>k==='Surveyed'?l.plan.venue&&!l.plan.venue.drawn:k!=='Freeform'||l.plan.venue?.drawn))}
 {a.kind!=='None'&&<>
 {!built&&length('depth','Cover depth',0,80,.5,true)}
 <p className="help">{Math.round(100*l.roofCoverage)}% of all seats beneath the roof plan.</p>
 {(a.kind==='Retractable'||slides)&&pct('opening','Panel opening')}
 {a.kind==='Dome'&&length('dome','Dome rise',5,100,.5,true)}
 {!built&&<>{length('clearance','Clearance',2,40)}
 {length('thickness','Thickness',.1,5,.05)}
 {number('pitch','Pitch',-15,35,.5,'°')}</>}
 {drawn&&<>{length('thickness','Thickness',.1,5,.05)}
 <p className="help">The outline, heights and opening of this roof are drawn in the Shape view.</p>
 <button type="button" className="button wide" onClick={()=>{set({shape:{layer:'edge',point:0,inside:false}});goView('Shape')}}><PenTool size={15}/>Edit the roof shape</button></>}
 {built&&!drawn&&<p className="help">This roof keeps its surveyed shape. Choose another type to change its depth and pitch.</p>}
 </>}
 </PanelGroup>
 {a.kind!=='None'&&<>
 {!built&&<PanelGroup title="Roof structure">{length('trussDepth','Truss depth',.5,15)}{length('bay','Bay spacing',2,20)}</PanelGroup>}
 <PanelGroup title="Materials">{color('color','Panels')}{color('steel','Framing')}{pct('opacity','Opacity',.02)}</PanelGroup>
 {!built&&<ByStand field="roof" title="Coverage"/>}
 </>}
 </>
}
function ByStand({field,title}:{field:'roof'|'facade'|'suites';title:string}){
 const p=useEditor(e=>e.project)
 return <PanelGroup title={title+' by stand'}>{sides.map(s=><Toggle key={s} label={p.stands[s].name} checked={p.stands[s][field]} disabled={p.stands[s].locked||!p.stands[s].enabled} onChange={v=>editStand('Apply '+field,s,st=>{st[field]=v},false)}/>)}</PanelGroup>
}
export function FacadeEditor(){
 const {a,choice,number,length,pct,color,change}=useFields('facade')
 return <>
 <PanelGroup title="Envelope">
 {choice('style','System',facadeStyles)}
 <div className="material-samples">
 {facadeStyles.map((v,i)=><button type="button" title={v} aria-label={v} aria-pressed={v===a.style} key={v} onClick={()=>change('style','Facade style',v)}>
 <svg viewBox="0 0 54 38" aria-hidden>
 <rect x={2} y={2} width={50} height={34} rx="2" fill={i===5?'#9f624e':a.accent}/>
 {Array.from({length:i===2||i===4?12:6},(_,n)=><path key={n} d={i===4?`M${4+n*4} 35q-4 -7 0 -15t0 -17`:i===6?`M${5+n*8} 35l8 -31m0 31l-8 -31`:`M${4+n*(i===2?4:9)} 3v32`} stroke={a.color} strokeWidth={i===6?1:2.1}/>)}
 {[10,19,28].map(n=><path key={n} d={`M2 ${n}h50`} stroke={i===7?'#ffd187':a.color} strokeDasharray={i===3?'2 3':undefined} strokeWidth={[4,1,.47,4,.4,2,1,1][i]}/>)}
 </svg></button>)}
 </div>
 {length('offset','Envelope offset',.1,24)}
 {number('taper','Taper',-.2,.3,.005,'%')}
 {length('spacing','Spacing',.3,10,.05,true)}
 {a.style==='Wave'&&<>{length('wave','Wave height',0,10)}{number('frequency','Cycles',1,20)}</>}
 </PanelGroup>
 <PanelGroup title="Panel geometry">
 {length('width','Width',.3,12,.05)}{length('height','Height',1,12)}{length('depth','Depth',.05,4,.05)}
 {number('angle','Rotation',-65,65,1,'°',true)}{pct('opening','Open area',.1,.98)}
 </PanelGroup>
 <PanelGroup title="Finish">{color('color','Primary')}{color('accent','Secondary')}{pct('roughness','Roughness')}{pct('metalness','Metalness')}</PanelGroup>
 <ByStand field="facade" title="Envelope"/>
 </>
}
export function StructureEditor(){
 const {choice,length,toggle,color}=useFields('structure')
 return <>
 <PanelGroup title="Frame">{choice('style','Frame type',frameTypes)}{length('bay','Column spacing',3,15,.1,true)}{toggle('columns','Columns')}{toggle('bracing','Cross bracing')}</PanelGroup>
 <PanelGroup title="Materials">{color('concrete','Concrete')}{color('steel','Steel')}</PanelGroup>
 <p className="panel-note">These supports illustrate the design. A structural engineer must verify loads and connections.</p>
 </>
}
/** Units a module is counted in, where the catalogue's own wording does not read well after a number. */
const counted:Partial<Record<Kind,string>>={bar:'m of counter',shop:'m²',kitchen:'m²',cellar:'m²',ramp:'lanes',menWC:'urinals and closets',womenWC:'closets',stair:'channels of 1.8 m'}
const finishNames:[Finishing,string][]=[['tunnels','Tunnels'],['stairs','Stairs and lifts'],['walls','Walls'],['flooring','Floor'],['ceiling','Ceiling'],['lamps','Lights'],['ribs','Frames'],['lounge','Clubs and bars'],['graphics','Wall graphics']]
/** Every finish of the concourses and what opens off them. Each follows the building's architecture until it is chosen here. */
function Finishes(){
 const p=useEditor(e=>e.project),l=useEditor(e=>e.layout),look=lookOf(p,l)
 const choose=(key:Finishing,name:string,v:string)=>edit(name,p=>{
  const next={...p.concourse.look,[key]:v}
  // New walls come in their own usual colour. Brick painted in the last wall's white is not what anyone means by brick.
  if(key==='walls'){const usual=facings[v as keyof typeof facings];if(usual)next.wall=usual;else delete next.wall}
  p.concourse.look=next
 })
 return <PanelGroup title="Finishes">
 {finishNames.map(([key,name])=><Select key={key} label={name} value={look[key] as string} items={finishes[key]} onChange={v=>choose(key,name,v)}/>)}
 <p className="help">See these finishes on the concourse tours in Explore.</p>
 </PanelGroup>
}
export function ConcourseEditor(){
 const {choice,length,toggle}=useFields('concourse')
 const p=useEditor(e=>e.project),l=useEditor(e=>e.layout)
 // A project saved before interiors had a brief shows the one read from its building, and keeps it once edited.
 const b=p.interiors??briefFor(p),plan=l.interiors,routes=routesFor(p)
 const brief=(label:string,change:(b:Interiors)=>void)=>edit(label,p=>{const next=p.interiors??briefFor(p);change(next);p.interiors=next})
 const short=plan?.fit.filter(f=>f.wanted>0&&f.placed<f.wanted*.95).sort((x,y)=>x.placed/x.wanted-y.placed/y.wanted)??[]
 const met=plan?plan.fit.filter(f=>f.wanted>0).length-short.length:0,placed=Object.values(l.walks).reduce((n,w)=>n+w.bays.length,0)
 const camera=plan?.camera,american=b.codes.egress==='IBC 2021'
 return <>
 <PanelGroup title="Circulation">{length('width','Public width',3,30)}{length('height','Floor height',2.4,12)}{choice('circulation','Connections',['Stairs','Escalators','Ramps','Lifts'])}
 {routes&&<p className="help">{routes.description} Positions and dimensions are approximate. Changing Connections replaces the venue layout.</p>}
 </PanelGroup>
 <Finishes/>
 <PanelGroup title="Interior brief">
 <Select label="Tradition" value={b.archetype} items={archetypes} onChange={v=>brief('Tradition',n=>{n.archetype=v;n.codes={...usualCodes[v]}})}/>
 <Select label="Toilets" value={b.codes.sanitary} items={sanitaryCodes} onChange={v=>brief('Toilet code',n=>{n.codes.sanitary=v})}/>
 <Select label="Wheelchair spaces" value={b.codes.access} items={accessCodes} onChange={v=>brief('Access code',n=>{n.codes.access=v})}/>
 <Select label="Exits and stairs" value={b.codes.egress} items={egressCodes} onChange={v=>brief('Exit code',n=>{n.codes.egress=v})}/>
 <Select label="Points of sale" value={b.codes.sales} items={saleCodes} onChange={v=>brief('Sales standard',n=>{n.codes.sales=v})}/>
 {!american&&<Numeric label="UEFA category" min={1} max={4} buttons value={b.uefa} onChange={v=>brief('UEFA category',n=>{n.uefa=v})}/>}
 <Numeric label="Premium seats" min={0} max={.4} step={.01} unit="%" slider value={b.premium} onChange={v=>brief('Premium seats',n=>{n.premium=v})}/>
 {toggle('furniture','Furniture')}{toggle('signs','Wayfinding')}
 <Toggle label="Players’ tunnel" checked={p.concourse.players!==false} onChange={v=>edit('Players’ tunnel',p=>{p.concourse.players=v})}/>
 <p className="help">{routes?'The venue’s public routes and the calculated exit requirements are shown separately.':'Rooms and connections are sized from these rules and from comparable venues, then fitted to each concourse.'}</p>
 </PanelGroup>
 {plan&&<PanelGroup title="What fits">
 <p className="help">{placed} rooms and shafts stand on the concourses. {met} of {met+short.length} parts of the brief fit in full{short.length?'; these fall short:':'.'}</p>
 {!!short.length&&<dl className="fit">{short.map(f=><div key={f.kind}><dt>{modules[f.kind].name}</dt><dd>{Math.round(f.placed).toLocaleString('en-US')} of {Math.round(f.wanted).toLocaleString('en-US')} {counted[f.kind]??modules[f.kind].unit}</dd></div>)}</dl>}
 {!!short.length&&<p className="help">A wider concourse, another tier or fewer seats makes room for more.</p>}
 {camera&&<p className="help">The main camera looks down {camera.angle.toFixed(1)}° at the {camera.to} from {Math.round(camera.height)} m up on the {plan.main&&isSide(plan.main)?p.stands[plan.main].name:'main stand'}. {american?'The NFL asks':'UEFA asks'} for {camera.range[0]} to {camera.range[1]}°. The Broadcast viewpoint shows what it sees.</p>}
 {plan.gantry&&<p className="help">This ground has no suite level on a touchline, so its press and broadcast rooms are in a cabin behind the last row.</p>}
 </PanelGroup>}
 </>
}
export function SuitesEditor(){
 const {a,toggle,number,pct,length}=useFields('suites')
 const l=useEditor(e=>e.layout),p=useEditor(e=>e.project),seats=balconyReport(p,l)
 return <>
 <PanelGroup title="Hospitality">{toggle('enabled','Include suites')}
 {a.enabled&&<>
 {number('count','Requested suites',0,100)}
 <Numeric label="Above tier" min={1} max={4} buttons value={a.location+1} onChange={v=>edit('Suite level',p=>p.suites.location=v-1)}/>
 <p className="help">{l.suites} of {a.count} suites fit between the selected tier and the tier above.</p>
 {length('width','Width',3,26)}{length('depth','Depth',3,16)}{length('height','Floor height',3,8)}
 </>}</PanelGroup>
 {a.enabled&&<>
 <PanelGroup title="Lounge finish">{length('balcony','Balcony depth',0,4)}{number('seats','Balcony seats',0,24)}{pct('glass','Glazing',.1)}{toggle('detail','Furnish interiors')}
 {l.suites>0&&<p className="help">{seats.fitted} of {seats.requested} requested balcony seats fit across {l.suites} suites. Standard and Fine show {seats.illustrated}{a.detail?'.':' with furnishings off.'} Suite guest estimates are separate from fixed seats.</p>}
 </PanelGroup>
 <ByStand title="Suites" field="suites"/></>}
 </>
}
export function EquipmentEditor(){
 const {a,toggle,choice,change,color}=useFields('equipment')
 const covered=useEditor(e=>enclosed(e.project))
 return <>
 <PanelGroup title="Display">
 {choice('board','Scoreboard',['None','End board','Corner','Center hung','Cylinder','Halo','Traditional','Freestanding'])}
 {['Cylinder','Halo','Center hung'].includes(a.board)&&!covered&&<p className="warning help">This panel needs an overhead roof. <button type="button" onClick={()=>select('roof')}>Edit roof</button></p>}
 {toggle('ribbon','Ribbon boards')}{toggle('signs','Signs & advertising')}
 <ArtUpload title="screen artwork" image={a.screen} change={v=>change('screen','Screen artwork',v)}/>
 </PanelGroup>
 <PanelGroup title="Brand">
 <TextField label="Stadium lettering" value={a.name} limit={34} onChange={v=>change('name','Stadium lettering',v)}/>
 {color('brand','Brand color')}
 <ArtUpload title="club logo" image={a.logo} change={v=>change('logo','Club logo',v)}/>
 <ArtUpload title="sponsor artwork" image={a.sponsor} change={v=>change('sponsor','Sponsor artwork',v)}/>
 </PanelGroup>
 <PanelGroup title="Equipment">{toggle('lights','Floodlights')}{toggle('flags','Flags')}{toggle('benches','Benches')}</PanelGroup>
 </>
}
export function CrowdEditor(){
 const {a,toggle,choice,pct,number}=useFields('crowd')
 return <>
 <PanelGroup title="Attendance">
 {toggle('enabled','Show supporters')}
 {a.enabled&&<>
 {pct('attendance','Attendance')}
 {pct('standing','Standing')}
 {choice('detail','Detail',['Low','Medium','High'])}
 {number('seed','Crowd seed',1,2147483646)}
 </>}
 </PanelGroup>
 {a.enabled&&<PanelGroup title="Supporters">
 <Numeric label="Home fans" value={a.home} unit="%" min={0} max={1} step={.01} slider onChange={v=>edit('Home fans',p=>{p.crowd.home=v;p.crowd.away=Math.min(p.crowd.away,Number((1-v).toFixed(2)))})}/>
 <Numeric label="Away fans" value={a.away} unit="%" min={0} max={1} step={.01} slider onChange={v=>edit('Away fans',p=>{p.crowd.away=v;p.crowd.home=Math.min(p.crowd.home,Number((1-v).toFixed(2)))})}/>
 {pct('intensity','Team colors')}{pct('variation','Variation')}
 {toggle('flags','Flags')}{toggle('scarves','Scarves')}
 </PanelGroup>}
 </>
}
export function LightingEditor(){
 const {choice,number,toggle}=useFields('lighting')
 return <PanelGroup title="Light & shadow">{choice('preset','Setting',lights)}{number('exposure','Exposure',.25,2.5,.05,'',true)}{number('sun','Azimuth',0,360,1,'°',true)}{toggle('shadows','Cast shadows')}</PanelGroup>
}
export function SeatingEditor(){
 const {a,choice}=useFields('seating')
 return <>
 <PanelGroup title="Seating">
 {choice('style','Seat type',seatStyles)}
 {choice('direction','Orientation',['Normal','Center','Blend'])}
 <Select label="Base pattern" items={patternTypes} value={a.pattern.kind} onChange={v=>edit('Base pattern',p=>p.seating.pattern.kind=v)}/>
 <ColorField label="Primary" value={a.pattern.primary} onChange={v=>edit('Seat color',p=>p.seating.pattern.primary=v)}/>
 <ColorField label="Secondary" value={a.pattern.secondary} onChange={v=>edit('Secondary color',p=>p.seating.pattern.secondary=v)}/>
 <button type="button" className="button wide" onClick={()=>{set({scope:'All seats'});goView('Mosaic')}}><Paintbrush size={15}/>Open mosaic editor</button>
 </PanelGroup>
 <PanelGroup title="Local patterns">
 <p className="help">{Object.keys(a.overrides).length} local patterns. Individual settings take priority over the base pattern.</p>
 {Object.keys(a.overrides).map(k=><div key={k} className="between line-action"><button type="button" onClick={()=>{select(k.split(':').slice(0,2).join(':') as Target);goView('Mosaic')}}>{k.replaceAll(':',' / ')}</button><button type="button" className="accent" onClick={()=>edit('Remove local pattern',p=>delete p.seating.overrides[k],false)}>Clear</button></div>)}
 </PanelGroup>
 </>
}
