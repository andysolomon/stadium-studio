import {Effect} from 'effect'
import type {Html} from 'effect/ui/html'
import {Paintbrush,PenTool} from 'lucide'
import {act,actions,type Action} from '../app/actions'
import {launch} from '../app/runtime'
import {edit,goView,problem,select,set,type ArtworkScope,type Editor} from '../app/store'
import {balconyReport} from '../engine/balcony'
import {builtRoof} from '../engine/layout'
import {lookOf} from '../geometry/naming'
import {briefFor} from '../interiors/brief'
import {facings,finishes,type Finishing} from '../interiors/look'
import {archetypes,modules,usualCodes,type Interiors,type Kind} from '../interiors/modules'
import {routesFor} from '../interiors/routes'
import {accessCodes,egressCodes,saleCodes,sanitaryCodes} from '../interiors/standards'
import {facadeStyles,frameTypes,isSide,lights,patternTypes,roofTypes,seatStyles,sides,tunnelPlaces,type Pattern,type Project,type Target} from '../model/project'
import {pickArtwork} from '../storage/images'
import {BoardEditor} from './Boards'
import {Button,ColorField,Numeric,PanelGroup,Select,TextField,Toggle} from './controls'
import {Icon} from './icons'

type System='roof'|'facade'|'concourse'|'structure'|'seating'|'suites'|'crowd'|'lighting'|'equipment'
type H=Html.H<Action>
/** Controls for the fields of one building system. */
function fields<K extends System>(h:H,group:K,a:Project[K]){
 type Key=keyof Project[K]&string
 const change=(key:Key,label:string)=>(v:unknown)=>act.change(label,group,{[key]:v} as Partial<Project[K]>)
 const number=(key:Key,label:string,min:number,max:number,step=1,unit='',slider=false)=>Numeric(h,{label,min,max,step,unit,slider,value:a[key] as number,to:change(key,label)})
 return{
 change,number,
 length:(key:Key,label:string,min:number,max:number,step=.1,slider=false)=>number(key,label,min,max,step,'m',slider),
 pct:(key:Key,label:string,min=0,max=1)=>number(key,label,min,max,.01,'%',true),
 color:(key:Key,label:string)=>ColorField(h,{label,value:a[key] as string,to:change(key,label)}),
 toggle:(key:Key,label:string)=>Toggle(h,{label,checked:a[key] as boolean,to:change(key,label)}),
 choice:(key:Key,label:string,items:readonly string[])=>Select(h,{label,value:a[key] as string,items,to:change(key,label)}),
 }
}
const systems=actions('systems',{
 shapeRoof(){set({shape:{layer:'edge',point:0,inside:false}});goView('Shape')},
 finish:(key:Finishing,name:string,v:string)=>edit(name,p=>{
 const next={...p.concourse.look,[key]:v}
 // New walls come in their own usual colour. Brick painted in the last wall's white is not what anyone means by brick.
 if(key==='walls'){const usual=facings[v as keyof typeof facings];if(usual)next.wall=usual;else delete next.wall}
 p.concourse.look=next
 }),
 brief:(label:string,{codes,...values}:Partial<Omit<Interiors,'codes'>>&{codes?:Partial<Interiors['codes']>})=>edit(label,p=>{
 const next=p.interiors??briefFor(p)
 p.interiors={...next,...values,codes:{...next.codes,...codes}}
 }),
 fans:(label:string,who:'home'|'away',share:number)=>edit(label,p=>{
 const other=who==='home'?'away':'home'
 p.crowd[who]=share;p.crowd[other]=Math.min(p.crowd[other],Number((1-share).toFixed(2)))
 }),
 pattern:(label:string,values:Partial<Pattern>)=>edit(label,p=>Object.assign(p.seating.pattern,values)),
 paint(scope:ArtworkScope){set({scope});goView('Mosaic')},
 paintLocal(key:string){select(key.split(':').slice(0,2).join(':') as Target);goView('Mosaic')},
 clearLocal:(key:string)=>edit('Remove local pattern',p=>delete p.seating.overrides[key],false),
 upload:(label:string,group:'sport'|'equipment',key:string)=>{
 launch(Effect.match(pickArtwork,{onSuccess:raster=>{if(raster)edit(label,p=>Object.assign(p[group],{[key]:raster}))},onFailure:problem}))
 },
})
export const ArtUpload=(h:H,{title,image,upload,remove}:{title:string;image?:string;upload:Action;remove:Action})=>
 h.div.class('art-upload').children(
 image&&h.img.attrs({src:image,alt:'Current '+title}),
 Button(h,'button grow',(image?'Replace ':'Add ')+title).key('upload').on('click',upload),
 image&&Button(h,'button','Remove').key('remove').on('click',remove))
/** A picture kept in one field of the design. */
export const ArtField=(h:H,{title,image,label,group,field}:{title:string;image?:string;label:string;group:'sport'|'equipment';field:string})=>
 ArtUpload(h,{title,image,upload:systems.upload(label,group,field),remove:act.change(label,group,{[field]:undefined})})
const ByStand=(h:H,{project:p}:Editor,field:'roof'|'facade'|'suites',title:string)=>PanelGroup(h,{title:title+' by stand'},sides.map(s=>
 Toggle(h,{label:p.stands[s].name,checked:p.stands[s][field],disabled:p.stands[s].locked||!p.stands[s].enabled,to:v=>act.editStand('Apply '+field,s,{[field]:v},false)})))

export const RoofEditor=(h:H,e:Editor)=>{
 const a=e.project.roof,l=e.layout,{choice,number,length,pct,color}=fields(h,'roof',a)
 /** A surveyed roof keeps its built form, so only its finishes and any moving panels can change. */
 const drawn=a.kind==='Freeform',built=builtRoof(a.kind),slides=a.kind==='Surveyed'&&l.plan.venue?.slides
 return[
 PanelGroup(h,{title:'Canopy'},[
 choice('kind','Roof type',roofTypes.filter(k=>k==='Surveyed'?l.plan.venue&&!l.plan.venue.drawn:k!=='Freeform'||l.plan.venue?.drawn)),
 ...a.kind==='None'?[]:[
 !built&&length('depth','Cover depth',0,80,.5,true),
 h.p.class('help').children(Math.round(100*l.roofCoverage)+'% of all seats beneath the roof plan.'),
 (a.kind==='Retractable'||slides)&&pct('opening','Panel opening'),
 a.kind==='Dome'&&length('dome','Dome rise',5,100,.5,true),
 ...built?[]:[length('clearance','Clearance',2,40),length('thickness','Thickness',.1,5,.05),number('pitch','Pitch',-15,35,.5,'°')],
 ...drawn?[length('thickness','Thickness',.1,5,.05),
 h.p.class('help').children('The outline, heights and opening of this roof are drawn in the Shape view.'),
 Button(h,'button wide',Icon(h,PenTool,15),'Edit the roof shape').on('click',systems.shapeRoof())]:[],
 built&&!drawn&&h.p.class('help').children('This roof keeps its surveyed shape. Choose another type to change its depth and pitch.'),
 ],
 ]),
 ...a.kind==='None'?[]:[
 !built&&PanelGroup(h,{title:'Roof structure'},[length('trussDepth','Truss depth',.5,15),length('bay','Bay spacing',2,20)]),
 PanelGroup(h,{title:'Materials'},[color('color','Panels'),color('steel','Framing'),pct('opacity','Opacity',.02)]),
 !built&&ByStand(h,e,'roof','Coverage'),
 ],
 ]
}
export const FacadeEditor=(h:H,e:Editor)=>{
 const a=e.project.facade,{choice,number,length,pct,color,change}=fields(h,'facade',a)
 return[
 PanelGroup(h,{title:'Envelope'},[
 choice('style','System',facadeStyles),
 h.div.class('material-samples').children(facadeStyles.map((v,i)=>
 Button(h,'',h.svg.attrs({viewBox:'0 0 54 38','aria-hidden':'true'}).children(
 h.rect.attrs({x:'2',y:'2',width:'50',height:'34',rx:'2',fill:i===5?'#9f624e':a.accent}),
 Array.from({length:i===2||i===4?12:6},(_,n)=>h.path.attrs({d:i===4?`M${4+n*4} 35q-4 -7 0 -15t0 -17`:i===6?`M${5+n*8} 35l8 -31m0 31l-8 -31`:`M${4+n*(i===2?4:9)} 3v32`,stroke:a.color,'stroke-width':i===6?'1':'2.1'})),
 [10,19,28].map(n=>h.path.attrs({d:`M2 ${n}h50`,stroke:i===7?'#ffd187':a.color,'stroke-dasharray':i===3?'2 3':undefined,'stroke-width':`${[4,1,.47,4,.4,2,1,1][i]}`})),
 )).key(v).attrs({title:v,'aria-label':v,'aria-pressed':`${v===a.style}`}).on('click',change('style','Facade style')(v)))),
 length('offset','Envelope offset',.1,24),
 number('taper','Taper',-.2,.3,.005,'%'),
 length('spacing','Spacing',.3,10,.05,true),
 ...a.style==='Wave'?[length('wave','Wave height',0,10),number('frequency','Cycles',1,20)]:[],
 ]),
 PanelGroup(h,{title:'Panel geometry'},[
 length('width','Width',.3,12,.05),length('height','Height',1,12),length('depth','Depth',.05,4,.05),
 number('angle','Rotation',-65,65,1,'°',true),pct('opening','Open area',.1,.98),
 ]),
 PanelGroup(h,{title:'Finish'},[color('color','Primary'),color('accent','Secondary'),pct('roughness','Roughness'),pct('metalness','Metalness')]),
 ByStand(h,e,'facade','Envelope'),
 ]
}
export const StructureEditor=(h:H,e:Editor)=>{
 const {choice,length,toggle,color}=fields(h,'structure',e.project.structure)
 return[
 PanelGroup(h,{title:'Frame'},[choice('style','Frame type',frameTypes),length('bay','Column spacing',3,15,.1,true),toggle('columns','Columns'),toggle('bracing','Cross bracing')]),
 PanelGroup(h,{title:'Materials'},[color('concrete','Concrete'),color('steel','Steel')]),
 h.p.class('panel-note').children('These supports illustrate the design. A structural engineer must verify loads and connections.'),
 ]
}
/** Units a module is counted in, where the catalogue's own wording does not read well after a number. */
const counted:Partial<Record<Kind,string>>={bar:'m of counter',shop:'m²',kitchen:'m²',cellar:'m²',ramp:'lanes',menWC:'urinals and closets',womenWC:'closets',stair:'channels of 1.8 m'}
const finishNames:[Finishing,string][]=[['tunnels','Tunnels'],['stairs','Stairs and lifts'],['walls','Walls'],['flooring','Floor'],['ceiling','Ceiling'],['lamps','Lights'],['ribs','Frames'],['lounge','Clubs and bars'],['graphics','Wall graphics']]
const wayNames:[Finishing,string][]=[['entrance','Field entrance'],['cloth','Cloth'],['passage','Passage']]
export const ConcourseEditor=(h:H,e:Editor)=>{
 const {project:p,layout:l}=e,{choice,length,toggle}=fields(h,'concourse',p.concourse),look=lookOf(p,l)
 // A project saved before interiors had a brief shows the one read from its building, and keeps it once edited.
 const b=p.interiors??briefFor(p),plan=l.interiors,routes=routesFor(p)
 const short=plan?.fit.filter(f=>f.wanted>0&&f.placed<f.wanted*.95).sort((x,y)=>x.placed/x.wanted-y.placed/y.wanted)??[]
 const met=plan?plan.fit.filter(f=>f.wanted>0).length-short.length:0,placed=Object.values(l.walks).reduce((n,w)=>n+w.bays.length,0)
 const walks=Object.values(l.walks).filter(w=>w.hosts)
 const gates=walks.reduce((n,w)=>n+w.gates.length,0),halls=walks.reduce((n,w)=>n+(w.lobby===undefined?0:w.gates.length),0)
 const links=walks.flatMap(w=>w.links??[]),split=links.filter(r=>r.end!==undefined).length
 const closed=walks.reduce((n,w)=>n+(w.closedEnds?.length??0),0)/2
 const finish=(key:Finishing,label:string)=>Select(h,{label,value:look[key] as string,items:finishes[key] as readonly string[],to:v=>systems.finish(key,label,v)})
 const out=l.decks.find(d=>d.players),place=p.concourse.tunnel,tunnelHelp=!out?'These stands have too few rows for the teams to walk out under.':
  place==='End'&&(out.part==='north'||out.part==='south')?'No end stand has room for the tunnel, so it stays at a side.':
  place==='Two tunnels'&&!out.players!.away?'This stand has room for one tunnel only.':
  look.passage==='Club'&&!l.walks[out.key]?.below?'A tunnel club needs team rooms at field level. This passage shows pictures in its place.':undefined
 const camera=plan?.camera,american=b.codes.egress==='IBC 2021'
 return[
 PanelGroup(h,{title:'Circulation'},[length('width','Public width',3,30),length('height','Floor height',2.4,12),choice('circulation','Connections',['Stairs','Escalators','Ramps','Lifts']),
 routes&&h.p.class('help').children(routes.description+' Positions and dimensions are approximate. Changing Connections replaces the venue layout.')]),
 !!walks.length&&PanelGroup(h,{title:'Entrances and levels'},[
 h.dl.class('fit').children(
 h.div.children(h.dt('Street entrances'),h.dd(String(gates))),
 !!halls&&h.div.children(h.dt('Double-height halls'),h.dd(String(halls))),
 !!(links.length-split)&&h.div.children(h.dt('Entrance stairs'),h.dd(String(links.length-split))),
 !!split&&h.div.children(h.dt('Stairs between stands'),h.dd(String(split))),
 h.div.children(h.dt('Narrowest public aisle'),h.dd(Math.min(...walks.map(w=>w.aisle)).toFixed(2)+' m'))),
 !gates&&h.p.class('help warning').children('No street entrance fits. Increase the public width or adjust the first tier.'),
 !!closed&&h.p.class('help warning').children(`${closed} ${closed===1?'change of level needs':'changes of level need'} more room for stairs. A guard closes each end.`),
 !!gates&&Button(h,'button wide','View entrance hall').on('click',act.camera('Entrance hall')),
 walks.some(w=>!!w.players)&&Button(h,'button wide','View players’ tunnel').on('click',act.camera('Players’ tunnel'))]),
 // An arena with an event level has its team rooms there, and no tunnel to place under a stand.
 PanelGroup(h,{title:'Team areas'},p.concourse.undercroft?[h.p.class('help').children('The teams have their rooms on the event level, and come in at the corners of the floor.')]:[
 Toggle(h,{label:'Players’ tunnel',checked:p.concourse.players!==false,to:players=>act.change('Players’ tunnel','concourse',{players})}),
 ...p.concourse.players===false?[]:[
 Select(h,{label:'Position',value:p.concourse.tunnel??'Centre',items:tunnelPlaces,to:tunnel=>act.change('Tunnel position','concourse',{tunnel})}),
 ...wayNames.filter(([key])=>key!=='cloth'||look.entrance==='Cloth cover').map(([key,label])=>finish(key,label)),
 tunnelHelp&&h.p.class('help').children(tunnelHelp)]]),
 // Every finish of the concourses and what opens off them. Each follows the building's architecture until it is chosen here.
 PanelGroup(h,{title:'Finishes'},[
 ...finishNames.map(([key,label])=>finish(key,label)),
 h.p.class('help').children('See these finishes on the concourse tours in Explore.')]),
 PanelGroup(h,{title:'Interior brief'},[
 Select(h,{label:'Tradition',value:b.archetype,items:archetypes,to:v=>systems.brief('Tradition',{archetype:v,codes:usualCodes[v]})}),
 Select(h,{label:'Toilets',value:b.codes.sanitary,items:sanitaryCodes,to:sanitary=>systems.brief('Toilet code',{codes:{sanitary}})}),
 Select(h,{label:'Wheelchair spaces',value:b.codes.access,items:accessCodes,to:access=>systems.brief('Access code',{codes:{access}})}),
 Select(h,{label:'Exits and stairs',value:b.codes.egress,items:egressCodes,to:egress=>systems.brief('Exit code',{codes:{egress}})}),
 Select(h,{label:'Points of sale',value:b.codes.sales,items:saleCodes,to:sales=>systems.brief('Sales standard',{codes:{sales}})}),
 !american&&Numeric(h,{label:'UEFA category',min:1,max:4,buttons:true,value:b.uefa,to:uefa=>systems.brief('UEFA category',{uefa})}),
 Numeric(h,{label:'Premium seats',min:0,max:.4,step:.01,unit:'%',slider:true,value:b.premium,to:premium=>systems.brief('Premium seats',{premium})}),
 toggle('furniture','Furniture'),toggle('signs','Wayfinding'),
 h.p.class('help').children(routes?'The venue’s public routes and the calculated exit requirements are shown separately.':'Rooms and connections are sized from these rules and from comparable venues, then fitted to each concourse.')]),
 plan&&PanelGroup(h,{title:'What fits'},[
 h.p.class('help').children(`${placed} rooms and shafts stand on the concourses. ${met} of ${met+short.length} parts of the brief fit in full${short.length?'; these fall short:':'.'}`),
 !!short.length&&h.dl.class('fit').children(short.map(f=>h.div.key(f.kind).children(h.dt(modules[f.kind].name),h.dd(`${Math.round(f.placed).toLocaleString('en-US')} of ${Math.round(f.wanted).toLocaleString('en-US')} ${counted[f.kind]??modules[f.kind].unit}`)))),
 !!short.length&&h.p.class('help').children('A wider concourse, another tier or fewer seats makes room for more.'),
 camera&&h.p.class('help').children(`The main camera looks down ${camera.angle.toFixed(1)}° at the ${camera.to} from ${Math.round(camera.height)} m up on the ${plan.main&&isSide(plan.main)?p.stands[plan.main].name:'main stand'}. ${american?'The NFL asks':'UEFA asks'} for ${camera.range[0]} to ${camera.range[1]}°. The Broadcast viewpoint shows what it sees.`),
 plan.gantry&&h.p.class('help').children('This ground has no suite level on a touchline, so its press and broadcast rooms are in a cabin behind the last row.')]),
 ]
}
export const SuitesEditor=(h:H,e:Editor)=>{
 const {project:p,layout:l}=e,a=p.suites,{toggle,number,pct,length}=fields(h,'suites',a),seats=balconyReport(p,l)
 return[
 PanelGroup(h,{title:'Hospitality'},[toggle('enabled','Include suites'),
 ...a.enabled?[
 number('count','Requested suites',0,100),
 Numeric(h,{label:'Above tier',min:1,max:4,buttons:true,value:a.location+1,to:v=>act.change('Suite level','suites',{location:v-1})}),
 h.p.class('help').children(`${l.suites} of ${a.count} suites fit between the selected tier and the tier above.`),
 length('width','Width',3,26),length('depth','Depth',3,16),length('height','Floor height',3,8),
 ]:[]]),
 ...a.enabled?[
 PanelGroup(h,{title:'Lounge finish'},[length('balcony','Balcony depth',0,4),number('seats','Balcony seats',0,24),pct('glass','Glazing',.1),toggle('detail','Furnish interiors'),
 l.suites>0&&h.p.class('help').children(`${seats.fitted} of ${seats.requested} requested balcony seats fit across ${l.suites} suites. Standard and Fine show ${seats.illustrated}${a.detail?'.':' with furnishings off.'} Suite guest estimates are separate from fixed seats.`)]),
 ByStand(h,e,'suites','Suites'),
 ]:[],
 ]
}
export const EquipmentEditor=(h:H,e:Editor)=>{
 const a=e.project.equipment,{toggle,change,color}=fields(h,'equipment',a)
 return[
 BoardEditor(h,e),
 PanelGroup(h,{title:'Display'},[
 toggle('ribbon','Ribbon boards'),toggle('signs','Signs & advertising'),
 ArtField(h,{title:'screen artwork',image:a.screen,label:'Screen artwork',group:'equipment',field:'screen'})]),
 PanelGroup(h,{title:'Brand'},[
 TextField(h,{label:'Stadium lettering',value:a.name,limit:34,to:change('name','Stadium lettering')}),
 color('brand','Brand color'),
 ArtField(h,{title:'club logo',image:a.logo,label:'Club logo',group:'equipment',field:'logo'}),
 ArtField(h,{title:'sponsor artwork',image:a.sponsor,label:'Sponsor artwork',group:'equipment',field:'sponsor'})]),
 PanelGroup(h,{title:'Equipment'},[toggle('lights','Floodlights'),toggle('flags','Flags'),toggle('benches','Benches')]),
 ]
}
export const CrowdEditor=(h:H,{project:{crowd:a}}:Editor)=>{
 const {toggle,choice,pct,number}=fields(h,'crowd',a)
 const fans=(label:string,who:'home'|'away')=>Numeric(h,{label,value:a[who],unit:'%',min:0,max:1,step:.01,slider:true,to:v=>systems.fans(label,who,v)})
 return[
 PanelGroup(h,{title:'Attendance'},[
 toggle('enabled','Show supporters'),
 ...a.enabled?[pct('attendance','Attendance'),pct('standing','Standing'),choice('detail','Detail',['Low','Medium','High']),number('seed','Crowd seed',1,2147483646)]:[]]),
 a.enabled&&PanelGroup(h,{title:'Supporters'},[
 fans('Home fans','home'),fans('Away fans','away'),
 pct('intensity','Team colors'),pct('variation','Variation'),
 toggle('flags','Flags'),toggle('scarves','Scarves')]),
 ]
}
export const LightingEditor=(h:H,e:Editor)=>{
 const {choice,number,toggle}=fields(h,'lighting',e.project.lighting)
 return PanelGroup(h,{title:'Light & shadow'},[choice('preset','Setting',lights),number('exposure','Exposure',.25,2.5,.05,'',true),number('sun','Azimuth',0,360,1,'°',true),toggle('shadows','Cast shadows')])
}
export const SeatingEditor=(h:H,{project:{seating:a}}:Editor)=>{
 const {choice}=fields(h,'seating',a),local=Object.keys(a.overrides)
 return[
 PanelGroup(h,{title:'Seating'},[
 choice('style','Seat type',seatStyles),
 choice('direction','Orientation',['Normal','Center','Blend']),
 Select(h,{label:'Base pattern',items:patternTypes,value:a.pattern.kind,to:kind=>systems.pattern('Base pattern',{kind})}),
 ColorField(h,{label:'Primary',value:a.pattern.primary,to:primary=>systems.pattern('Seat color',{primary})}),
 ColorField(h,{label:'Secondary',value:a.pattern.secondary,to:secondary=>systems.pattern('Secondary color',{secondary})}),
 Button(h,'button wide',Icon(h,Paintbrush,15),'Open mosaic editor').on('click',systems.paint('All seats'))]),
 PanelGroup(h,{title:'Local patterns'},[
 h.p.class('help').children(`${local.length} local patterns. Individual settings take priority over the base pattern.`),
 ...local.map(k=>h.div.key(k).class('between line-action').children(
 Button(h,'',k.replaceAll(':',' / ')).on('click',systems.paintLocal(k)),Button(h,'accent','Clear').on('click',systems.clearLocal(k))))]),
 ]
}
