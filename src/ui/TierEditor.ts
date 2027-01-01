import type {Html} from 'effect/ui/html'
import {Armchair,ArrowUpRight,ChevronDown,Link2,LockKeyhole,Maximize2,Paintbrush,Rows3,Unlink} from 'lucide'
import {act,actions,type Action} from '../app/actions'
import {active,copyStandLayout,edit,editStand,editTier,fmt,goView,set,toggleSection,type Editor} from '../app/store'
import {linkGroup,relatedSides} from '../engine/capacity'
import {resolveEventConfig} from '../engine/event'
import {findDeck} from '../engine/layout'
import {eventLayoutsFor,isFieldSport,patternFor,scopedName,seatStyles,sides,sports,tierKey,type EventLayout,type Project,type Side,type Sport,type Tier} from '../model/project'
import {resizeBowlToSport,setSport,setTierCount} from '../model/presets'
import {Button,ColorField,Numeric,PanelGroup,SegmentButtons,Select,TextField,Toggle} from './controls'
import {Icon} from './icons'
import {Dropdown} from './menu'
import {MiniSection,rakeAngle,sectionAngle,Steps} from './profiles'
import {ArtField} from './Systems'

type H=Html.H<Action>
type EventConfig=ReturnType<typeof resolveEventConfig>
/** What each event layout comes with. */
const eventLayouts:Partial<Record<EventLayout,Partial<EventConfig>>>={
 'Festival GA':{risers:false,drapes:true},'End stage':{risers:true,drapes:true},'Center 360°':{drapes:false},
 'Half-stadium':{drapes:true,risers:true},'Center bowl':{risers:true,drapes:false},'Open floor':{risers:false,drapes:false},'Courtside':{risers:true,raised:false,drapes:false},
}
const rakes={Shallow:20,Standard:29,Steep:34.5}
const stands=actions('stands',{
 toggleSection,copyStandLayout,
 unlock:(side:Side,index?:number)=>edit('Unlock component',p=>{
 const stand=p.stands[side]
 if(stand.locked)stand.locked=false
 else if(index!==undefined)stand.tiers[index].locked=false
 },false),
 link:(side:Side,to:'None'|'Pair'|'All')=>edit('Change linked stands',p=>linkGroup(p,side,to),false),
 rake:(side:Side,index:number,angle:number)=>editTier('Change profile',side,index,t=>{
 t.rake='Manual';t.rise=Number(Math.min(1,Math.tan(angle*Math.PI/180)*t.depth).toFixed(3))
 }),
 count:(side:Side,count:number)=>editStand('Tier count',side,s=>{if(!s.tiers.slice(count).some(t=>t.locked))setTierCount(s,count)},true),
 mosaic(side:Side,index:number){editTier('Use mosaic',side,index,t=>{t.paint=undefined});set({scope:'Tier'});goView('Mosaic')},
})
const pitch=actions('pitch',{
 sport:(kind:Sport)=>edit('Sport',p=>setSport(p,kind),false),
 restore:(kind:Sport)=>edit('Default dimensions',p=>setSport(p,kind),false),
 resizeBowl:()=>edit('Resize bowl to sport',p=>resizeBowlToSport(p),false),
 event:(label:string,values:Partial<EventConfig>)=>edit(label,p=>{p.sport.event={...resolveEventConfig(p),...values}},false),
})
const LockNotice=(h:H,p:Project,side:Side,index?:number)=>{
 const stand=p.stands[side]
 return(stand.locked||index!==undefined&&stand.tiers[index].locked)&&h.div.class('notice-box row').children(
 Icon(h,LockKeyhole,16),h.span.class('grow').children((stand.locked?'Stand':'Tier')+' locked'),Button(h,'','Unlock').on('click',stands.unlock(side,index)))
}
const Linked=(h:H,p:Project,side:Side)=>{
 const linked=relatedSides(p,side),value=p.stands[side].link==='All'?'All':linked.length>1?'Pair':'None'
 const title=value==='None'?'Unlinked':linked.length+' linked'
 return Dropdown(h,{label:'Link stands for editing',valueLabel:title,className:'link-choice',width:213,align:'end',items:[{value:'None',label:'This stand only'},{value:'Pair',label:'Link opposite stands'},{value:'All',label:'Link all stands'}],value,to:v=>stands.link(side,v)},
 [value==='None'?Icon(h,Unlink,14):Icon(h,Link2,15),h.span(title),Icon(h,ChevronDown,12)])
}
const Fact=(h:H,label:string,value:string)=>h.div.class('between sub-info').children(h.span(label),h.strong.class('mono').children(value))

export const TierEditor=(h:H,e:Editor,side:Side,index:number)=>{
 const {project:p,editTab:tab}=e,st=p.stands[side],t=st.tiers[index],d=findDeck(e.layout,tierKey(side,index))
 if(!t)return[]
 const patch=<K extends keyof Tier>(key:K,label:string)=>(value:Tier[K])=>act.editTier(label,side,index,{[key]:value})
 const num=(key:keyof Tier&string,label:string,min:number,max:number,step=.01,unit='m')=>Numeric(h,{label,min,max,step,unit,value:t[key] as number,to:v=>act.editTier(label,side,index,{[key]:v})})
 const angle=rakeAngle(t),profile=angle<24?'Shallow':angle<33?'Standard':'Steep',art=patternFor(p,side,index)
 const geometry=()=>[
 h.div.class('inspector-group profile-group').children(
 h.div.class('between').children(h.h3('Tier profile'),Linked(h,p,side)),
 h.div.class('profiles').children((['Shallow','Standard','Steep'] as const).map((name,i)=>
 Button(h,'',Steps(h,[19,28,35][i]),h.span(name)).key(name).attr('aria-pressed',`${name===profile&&t.rake==='Manual'}`).on('click',stands.rake(side,index,rakes[name]))))),
 PanelGroup(h,{title:'Dimensions'},[
 Numeric(h,{label:'Rows',value:t.rows,min:1,max:100,buttons:true,to:patch('rows','Rows')}),
 num('depth','Tread depth',.65,1.5),
 t.rake==='Manual'?num('rise','Riser height',.15,1,.005):num('cValue','Target clearance',0,240,5,'mm'),
 index>0?num('overhang','Deck overhang',0,25,.1):num('elevation','First row height',.2,15,.05),
 num('front','Front setback',0,30,.1)]),
 PanelGroup(h,{title:'Section profile'},[
 d&&Button(h,'section-preview',MiniSection(h,d),Icon(h,Maximize2,14)).attr('aria-label','Open section drawing · '+sectionAngle(d).toFixed(1)+'°').on('click',act.goView('Section')),
 Select(h,{label:'Rake mode',value:t.rake,items:['Manual','Sightline'],to:patch('rake','Rake mode')}),
 ...t.rake==='Sightline'?[num('maxRake','Maximum rake',15,44,.5,'°'),num('eye','Eye height',.8,1.8,.01),
 h.p.class('help').children('Each row rises to clear the eye point ahead, up to the rake limit.')]:[]]),
 PanelGroup(h,{title:'Construction',open:false},[
 index>0&&num('elevation','Level offset',.2,15,.05),
 num('rear','Rear landing',0,30,.1),
 num('concourse','Concourse depth',3,25,.1),
 num('fascia','Fascia height',.2,5,.05),
 num('thickness','Slab thickness',.15,2,.01),
 Toggle(h,{label:'Safety rails',checked:t.rail,to:patch('rail','Safety rails')})]),
 ]
 const seating=()=>PanelGroup(h,{title:'Seat layout'},[
 Select(h,{label:'Seat type',items:['Global',...seatStyles],value:t.seatStyle??'Global',to:v=>act.editTier('Seat type',side,index,{seatStyle:v==='Global'?undefined:v})}),
 num('spacing','Seat centers',.4,.8,.005),
 num('sections','Sections',1,40,1,''),
 num('accessible','Wheelchair bays per block',0,24,1,''),
 h.p.class('help').children(fmt(d?.reserved??0)+' reserved spaces in the front row, separate from the physical seat count.'),
 Button(h,'button wide',Icon(h,Armchair,16),'View from a seat').disabled(!d?.count).on('click',act.changeTool('Seat'))])
 const openings=()=>PanelGroup(h,{title:'Aisles & portals',open:tab==='Seating'},[
 num('aisle','Aisle width',.8,4,.05),
 num('crossAisle','Cross aisle',0,6,.1),
 t.crossAisle>0&&num('landing','At row',1,t.rows,1,''),
 num('portals','Portals',0,30,1,''),
 ...t.portals>0?[num('portalWidth','Portal width',1.5,8,.1),num('portalHeight','Portal height',2,6,.1),num('portalRow','Exit row',1,t.rows,1,'')]:[]]).key('openings '+tab)
 const sections=()=>PanelGroup(h,{title:'Individual sections'},[
 h.div.class('section-toggles').children(Array.from({length:t.sections},(_,i)=>
 Button(h,'',`${i+1}`).key(`${i}`).attrs({'aria-label':'Section '+(i+1),'aria-pressed':`${!t.disabledSections.includes(i)}`}).on('click',stands.toggleSection(side,index,i)))),
 h.p.class('help').children('Choose a block to add or remove its seats.')])
 const finish=()=>[
 PanelGroup(h,{title:'Seat finish'},[
 Toggle(h,{label:'Single color',checked:!!t.paint,to:v=>act.editTier('Single color',side,index,{paint:v?art.primary:undefined})}),
 t.paint?ColorField(h,{label:'Seat color',value:t.paint,to:patch('paint','Seat color')}):h.div.class('between sub-info').children(h.span('Seat pattern'),h.strong(art.kind)),
 Button(h,'button wide',Icon(h,Paintbrush,15),'Edit seat mosaic').on('click',stands.mosaic(side,index))]),
 PanelGroup(h,{title:'Structure'},[
 ColorField(h,{label:'Concrete',value:p.structure.concrete,to:concrete=>act.change('Concrete','structure',{concrete})}),
 ColorField(h,{label:'Steel',value:p.structure.steel,to:steel=>act.change('Steel','structure',{steel})}),
 h.p.class('help').children('These finishes apply throughout the stadium.')]),
 ]
 return[
 LockNotice(h,p,side,index),
 !st.enabled&&h.div.class('notice-box').children('This stand is removed. ',h.button.on('click',act.editStand('Restore stand',side,{enabled:true},false)).children('Restore stand')),
 SegmentButtons(h,{className:'inspector-tabs',items:['Geometry','Seating','Finish'],label:'Tier properties',value:tab,to:editTab=>act.set({editTab})}),
 h.fieldset.class('plain').disabled(t.locked||st.locked).children(
 ...tab==='Geometry'?geometry():[],
 tab==='Seating'&&seating(),
 tab!=='Finish'&&openings(),
 tab==='Seating'&&sections(),
 ...tab==='Finish'?finish():[],
 PanelGroup(h,{title:'Tier name',open:false},[
 TextField(h,{label:'Display name',value:scopedName(p,active(e)),limit:54,to:v=>act.editTier('Rename tier',side,index,{name:v.trim()||undefined})})])),
 ]
}
export const StandEditor=(h:H,e:Editor,side:Side)=>{
 const p=e.project,s=p.stands[side],opposite=sides[(sides.indexOf(side)+2)%4]
 const change=(label:string,values:Partial<typeof s>,linked=true)=>act.editStand(label,side,values,linked)
 return[
 LockNotice(h,p,side),
 h.fieldset.class('plain').disabled(s.locked).children(
 h.div.class('inspector-group').children(
 h.div.class('between').children(h.h3('Stand settings'),Linked(h,p,side)),
 Toggle(h,{label:'Include stand',checked:s.enabled,to:enabled=>change('Include stand',{enabled},false)}),
 TextField(h,{label:'Name',value:s.name,to:name=>change('Stand name',{name},false)})),
 PanelGroup(h,{title:'Tiers'},[
 Numeric(h,{label:'Number of tiers',value:s.tiers.length,min:Math.max(1,s.tiers.findLastIndex(t=>t.locked)+1),max:4,buttons:true,to:v=>stands.count(side,v)}),
 ...s.tiers.map((_,i)=>{
 const key=tierKey(side,i),d=findDeck(e.layout,key)
 return Button(h,'line-action',Icon(h,Rows3,15),scopedName(p,key),h.span.class('grow'),h.span.class('mono').children(fmt(d?.count??0)),Icon(h,ArrowUpRight,14)).key(key).on('click',act.select(key))
 }),
 h.p.class('help').children(fmt(e.layout.bySide[side])+' places including shares of adjacent corners.'),
 Button(h,'button wide',`Copy layout to ${opposite} stand`).disabled(p.stands[opposite].locked).on('click',stands.copyStandLayout(side,opposite))]),
 PanelGroup(h,{title:'Position'},(['offset','start','end'] as const).map((k,j)=>
 Numeric(h,{label:['Offset','Trim start','Trim end'][j],min:0,max:j?40:30,step:.1,unit:'m',value:s[k],to:v=>change('Stand '+k,{[k]:v})}))),
 PanelGroup(h,{title:'Building systems'},[
 Toggle(h,{label:'Canopy',checked:s.roof,to:roof=>change('Stand canopy',{roof})}),
 ...s.roof?[
 Toggle(h,{label:'Custom roof depth',checked:s.roofDepth!==null,to:v=>change('Roof depth',{roofDepth:v?p.roof.depth:null})}),
 s.roofDepth!==null&&Numeric(h,{label:'Roof depth',value:s.roofDepth,min:0,max:80,step:.1,unit:'m',to:roofDepth=>change('Roof depth',{roofDepth})}),
 ]:[],
 Toggle(h,{label:'Facade',checked:s.facade,to:facade=>change('Stand facade',{facade})}),
 Toggle(h,{label:'Hospitality',checked:s.suites,to:suites=>change('Stand hospitality',{suites})})])),
 ]
}
export const PitchEditor=(h:H,e:Editor)=>{
 const p=e.project,f=p.sport,ev=e.layout.event,cfg=ev.config,layouts=eventLayoutsFor(f.kind),concert=f.kind==='Concert',round=cfg.layout==='Center 360°'
 const measure=(k:'width'|'length'|'runoff',label:string,min:number,max:number)=>Numeric(h,{label,unit:'m',value:f[k],min,max,step:.01,to:v=>act.change(label,'sport',{[k]:v})})
 const option=(key:'risers'|'catwalk'|'towers'|'drapes'|'raised',label:string,edit=label)=>Toggle(h,{label,checked:cfg[key],to:v=>pitch.event(edit,{[key]:v})})
 return[
 PanelGroup(h,{title:'Playing surface'},[
 Select(h,{label:'Sport',items:Object.keys(sports) as Sport[],value:f.kind,to:pitch.sport}),
 layouts.length>1&&Select(h,{label:'Event layout',items:layouts,value:layouts.includes(cfg.layout)?cfg.layout:layouts[0],to:layout=>pitch.event('Event layout',{layout,...eventLayouts[layout]})}),
 ev.note&&h.p.class('help').children(ev.note),
 ...ev.active?[
 Fact(h,'Event capacity',fmt(ev.eventCapacity)),
 ev.floorSeats>0&&Fact(h,'Floor / riser seats','+'+fmt(ev.floorSeats)),
 ev.standingCapacity>0&&Fact(h,'Standing pit (GA)','+'+fmt(ev.standingCapacity)),
 ev.blockedBowlSeats>0&&Fact(h,'Curtained bowl seats','−'+fmt(ev.blockedBowlSeats)),
 ]:[]]),
 !isFieldSport(f.kind)&&PanelGroup(h,{title:'Event reorganization'},concert?[
 cfg.layout!=='Festival GA'&&option('risers','Floor seating'),
 option('catwalk',round?'Radial catwalks':'Thrust & B-stage','Stage catwalk'),
 option('towers',round?'Perimeter masts':'Delay towers','Delay towers'),
 !round&&option('drapes','Blackout drapes'),
 ]:[
 cfg.layout!=='Open floor'&&option('risers','Temporary risers'),
 (f.kind.startsWith('Basketball')||f.kind==='Boxing')&&option('raised','Raised platform'),
 f.kind==='Boxing'&&option('catwalk','Entrance ramp'),
 f.kind==='Boxing'&&option('towers','Ring lighting rig'),
 ]),
 PanelGroup(h,{title:'Surface dimensions',open:!concert},[
 measure('length','Length',4,200),measure('width','Width',4,140),measure('runoff','Runoff',1,40),
 Button(h,'button wide','Restore sport dimensions').on('click',pitch.restore(f.kind))]),
 PanelGroup(h,{title:'Stadium floor',open:false},[
 Fact(h,'Bowl floor opening',`${Math.round(e.layout.plan.a*2)} × ${Math.round(e.layout.plan.b*2)} m`),
 h.p.class('help').children('Changing the playing surface reorganizes the floor without altering permanent stadium dimensions.'),
 Button(h,'button wide','Resize bowl to fit sport').on('click',pitch.resizeBowl())]),
 PanelGroup(h,{title:'Surface treatment'},[
 ColorField(h,{label:'Surface color',value:f.color,to:color=>act.change('Surface color','sport',{color})}),
 ...concert?[]:[
 Toggle(h,{label:'Field lines',checked:f.lines,to:lines=>act.change('Field lines','sport',{lines})}),
 Toggle(h,{label:'Striping',checked:f.stripes,to:stripes=>act.change('Striping','sport',{stripes})}),
 ArtField(h,{title:'center logo',image:f.logo,label:'Field logo',group:'sport',field:'logo'})]]),
 ]
}
