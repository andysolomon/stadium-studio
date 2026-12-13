import {Armchair,ArrowUpRight,ChevronDown,Link2,LockKeyhole,Maximize2,Paintbrush,Rows3,Unlink} from 'lucide-react'
import {type Project,type Side,type Tier,type EventLayout,tierKey,seatStyles,patternFor,scopedName,sides,sports,type Sport,eventLayoutsFor,isFieldSport} from '../model/project'
import {linkGroup,relatedSides} from '../engine/capacity'
import {findDeck} from '../engine/layout'
import {resolveEventConfig} from '../engine/event'
import {active,changeTool,edit,editStand,editTier,fmt,goView,select,set,toggleSection,useEditor} from '../app/store'
import {Numeric,PanelGroup,Select,Toggle,ColorField,TextField,SegmentButtons} from './controls'
import {MiniSection,rakeAngle,Steps,sectionAngle} from './profiles'
import {Dropdown} from './menu'
import {resizeBowlToSport,setSport,setTierCount} from '../model/presets'
import {pickArtwork} from '../storage/images'

export function ArtUpload({title,image,change}:{title:string;image?:string;change:(v?:string)=>void}){
 return <div className="art-upload">
 {image&&<img src={image} alt={'Current '+title}/>}
 <button type="button" className="button grow" onClick={()=>pickArtwork(change)}>{image?'Replace ':'Add '}{title}</button>
 {image&&<button type="button" className="button" onClick={()=>change(undefined)}>Remove</button>}
 </div>
}
export function LockNotice({side,index}:{side:Side;index?:number}){
 const p=useEditor(e=>e.project),stand=p.stands[side],locked=stand.locked||index!==undefined&&stand.tiers[index].locked
 if(!locked)return null
 return <div className="notice-box row"><LockKeyhole size={16}/><span className="grow">{stand.locked?'Stand':'Tier'} locked</span>
 <button type="button" onClick={()=>edit('Unlock component',p=>{
 if(stand.locked)p.stands[side].locked=false
 else if(index!==undefined)p.stands[side].tiers[index].locked=false
 },false)}>Unlock</button></div>
}
export function Linked({side}:{side:Side}){
 const p=useEditor(e=>e.project),st=p.stands[side],linked=relatedSides(p,side)
 const value=st.link==='All'?'All':linked.length>1?'Pair':'None'
 const title=value==='None'?'Unlinked':linked.length+' linked'
 return <Dropdown label="Link stands for editing" valueLabel={title} className="link-choice" width={213} align="end" items={[{value:'None',label:'This stand only'},{value:'Pair',label:'Link opposite stands'},{value:'All',label:'Link all stands'}] as const} value={value} onChange={v=>edit('Change linked stands',p=>linkGroup(p,side,v),false)}>
 {value==='None'?<Unlink size={14}/>:<Link2 size={15}/>}<span>{title}</span><ChevronDown size={12}/>
 </Dropdown>
}
export function TierEditor({side,index}:{side:Side;index:number}){
 const e=useEditor(),{project:p,editTab:tab}=e,st=p.stands[side],t=st.tiers[index]
 const d=findDeck(e.layout,tierKey(side,index))
 if(!t)return null
 const locked=t.locked||st.locked
 const patch=(keyofT:keyof Tier,label:string,value:Tier[keyof Tier])=>editTier(label,side,index,k=>Object.assign(k,{[keyofT]:value}))
 const num=(k:keyof Tier,label:string,min:number,max:number,step=.01,unit='m',slider=false)=>
 <Numeric key={k} {...{label,min,max,step,unit,slider}} value={t[k] as number} onChange={v=>patch(k,label,v)}/>
 const a=rakeAngle(t),profile=a<24?'Shallow':a<33?'Standard':'Steep'
 const art=patternFor(p,side,index)
 return <>
 <LockNotice side={side} index={index}/>
 {!st.enabled&&<div className="notice-box">This stand is removed. <button onClick={()=>editStand('Restore stand',side,s=>s.enabled=true,false)}>Restore stand</button></div>}
 <SegmentButtons className="inspector-tabs" items={['Geometry','Seating','Finish'] as const} label="Tier properties" value={tab} onChange={editTab=>set({editTab})}/>
 <fieldset disabled={locked} className="plain">
 {tab==='Geometry'&&<>
 <div className="inspector-group profile-group">
 <div className="between"><h3>Tier profile</h3><Linked side={side}/></div>
 <div className="profiles">
 {(['Shallow','Standard','Steep'] as const).map((name,i)=><button type="button" key={name} aria-pressed={name===profile&&t.rake==='Manual'} onClick={()=>editTier('Change profile',side,index,v=>{
 v.rake='Manual';v.rise=Number(Math.min(1,Math.tan([20,29,34.5][i]*Math.PI/180)*v.depth).toFixed(3))
 })}><Steps angle={[19,28,35][i]}/><span>{name}</span></button>)}
 </div>
 </div>
 <PanelGroup title="Dimensions">
 <Numeric label="Rows" value={t.rows} min={1} max={100} buttons onChange={v=>patch('rows','Rows',v)}/>
 {num('depth','Tread depth',.65,1.5)}
 {t.rake==='Manual'?num('rise','Riser height',.15,1,.005):num('cValue','Target clearance',0,240,5,'mm')}
 {index>0?num('overhang','Deck overhang',0,25,.1):num('elevation','First row height',.2,15,.05)}
 {num('front','Front setback',0,30,.1)}
 </PanelGroup>
 <PanelGroup title="Section profile">
 {d&&<button className="section-preview" type="button" onClick={()=>goView('Section')} aria-label={'Open section drawing · '+sectionAngle(d).toFixed(1)+'°'}><MiniSection d={d}/><Maximize2 size={14}/></button>}
 <Select label="Rake mode" value={t.rake} items={['Manual','Sightline'] as const} onChange={v=>patch('rake','Rake mode',v)}/>
 {t.rake==='Sightline'&&<>{num('maxRake','Maximum rake',15,44,.5,'°')}{num('eye','Eye height',.8,1.8,.01)}
 <p className="help">Each row rises to clear the eye point ahead, up to the rake limit.</p></>}
 </PanelGroup>
 <PanelGroup title="Construction" open={false}>
 {index>0&&num('elevation','Level offset',.2,15,.05)}
 {num('rear','Rear landing',0,30,.1)}
 {num('concourse','Concourse depth',3,25,.1)}
 {num('fascia','Fascia height',.2,5,.05)}
 {num('thickness','Slab thickness',.15,2,.01)}
 <Toggle label="Safety rails" checked={t.rail} onChange={v=>patch('rail','Safety rails',v)}/>
 </PanelGroup>
 </>}
 {tab==='Seating'&&<PanelGroup title="Seat layout">
 <Select label="Seat type" items={['Global',...seatStyles] as const} value={t.seatStyle??'Global'} onChange={v=>patch('seatStyle','Seat type',v==='Global'?undefined:v)}/>
 {num('spacing','Seat centers',.4,.8,.005)}
 {num('sections','Sections',1,40,1,'')}
 {num('accessible','Wheelchair bays per block',0,24,1,'')}
 <p className="help">{fmt(d?.reserved??0)} reserved spaces in the front row, separate from the physical seat count.</p>
 <button className="button wide" type="button" onClick={()=>changeTool('Seat')} disabled={!d?.count}><Armchair size={16}/>View from a seat</button>
 </PanelGroup>}
 {tab!=='Finish'&&<PanelGroup title="Aisles & portals" open={tab==='Seating'} key={tab}>
 {num('aisle','Aisle width',.8,4,.05)}
 {num('crossAisle','Cross aisle',0,6,.1)}
 {t.crossAisle>0&&num('landing','At row',1,t.rows,1,'')}
 {num('portals','Portals',0,30,1,'')}
 {t.portals>0&&<>
 {num('portalWidth','Portal width',1.5,8,.1)}
 {num('portalHeight','Portal height',2,6,.1)}
 {num('portalRow','Exit row',1,t.rows,1,'')}
 </>}
 </PanelGroup>}
 {tab==='Seating'&&<PanelGroup title="Individual sections">
 <div className="section-toggles">{Array.from({length:t.sections},(_,i)=><button type="button" key={i} aria-label={'Section '+(i+1)} aria-pressed={!t.disabledSections.includes(i)} onClick={()=>toggleSection(side,index,i)}>{i+1}</button>)}</div>
 <p className="help">Choose a block to add or remove its seats.</p>
 </PanelGroup>}
 {tab==='Finish'&&<>
 <PanelGroup title="Seat finish">
 <Toggle label="Single color" checked={!!t.paint} onChange={v=>patch('paint','Single color',v?art.primary:undefined)}/>
 {t.paint?<ColorField label="Seat color" value={t.paint} onChange={v=>patch('paint','Seat color',v)}/>:<div className="between sub-info"><span>Seat pattern</span><strong>{art.kind}</strong></div>}
 <button type="button" className="button wide" onClick={()=>{patch('paint','Use mosaic',undefined);set({scope:'Tier'});goView('Mosaic')}}><Paintbrush size={15}/>Edit seat mosaic</button>
 </PanelGroup>
 <PanelGroup title="Structure">
 <ColorField label="Concrete" value={p.structure.concrete} onChange={v=>edit('Concrete',p=>p.structure.concrete=v)}/>
 <ColorField label="Steel" value={p.structure.steel} onChange={v=>edit('Steel',p=>p.structure.steel=v)}/>
 <p className="help">These finishes apply throughout the stadium.</p>
 </PanelGroup>
 </>}
 <PanelGroup title="Tier name" open={false}>
 <TextField label="Display name" value={scopedName(p,active(e))} limit={54} onChange={v=>patch('name','Rename tier',v.trim()||undefined)}/>
 </PanelGroup>
 </fieldset>
 </>
}
export function StandEditor({side}:{side:Side}){
 const e=useEditor(),p=e.project,s=p.stands[side],st=e.layout.bySide[side]
 const count=s.tiers.length
 const setValue=(label:string,apply:(s:Project['stands'][Side])=>void,link=true)=>editStand(label,side,apply,link)
 const opposite=sides[(sides.indexOf(side)+2)%4]
 return <>
 <LockNotice side={side}/>
 <fieldset className="plain" disabled={s.locked}>
 <div className="inspector-group">
 <div className="between"><h3>Stand settings</h3><Linked side={side}/></div>
 <Toggle label="Include stand" checked={s.enabled} onChange={v=>setValue('Include stand',s=>s.enabled=v,false)}/>
 <TextField label="Name" value={s.name} onChange={v=>setValue('Stand name',s=>s.name=v,false)}/>
 </div>
 <PanelGroup title="Tiers">
 <Numeric label="Number of tiers" value={count} min={Math.max(1,s.tiers.findLastIndex(t=>t.locked)+1)} max={4} buttons onChange={v=>setValue('Tier count',s=>{if(!s.tiers.slice(v).some(t=>t.locked))setTierCount(s,v)})}/>
 {[...s.tiers].map((_,i)=>{
 const key=tierKey(side,i),d=findDeck(e.layout,key)
 return <button key={key} type="button" className="line-action" onClick={()=>select(key)}><Rows3 size={15}/>{scopedName(p,key)}<span className="grow"/><span className="mono">{fmt(d?.count??0)}</span><ArrowUpRight size={14}/></button>
 })}
 <p className="help">{fmt(st)} places including shares of adjacent corners.</p>
 <button type="button" className="button wide" disabled={p.stands[opposite].locked} onClick={()=>edit('Copy stand layout',p=>{
 const dest=p.stands[opposite]
 if(dest.tiers.some(t=>t.locked))throw new Error('Unlock the destination tiers first.')
 Object.assign(dest,structuredClone(p.stands[side]),{name:dest.name,link:dest.link})
 },false)}>Copy layout to {opposite} stand</button>
 </PanelGroup>
 <PanelGroup title="Position">
 {(['offset','start','end'] as const).map((k,j)=><Numeric key={k} label={['Offset','Trim start','Trim end'][j]} min={0} max={j?40:30} step={.1} unit="m" value={s[k]} onChange={v=>setValue('Stand '+k,s=>s[k]=v)}/>)}
 </PanelGroup>
 <PanelGroup title="Building systems">
 <Toggle label="Canopy" checked={s.roof} onChange={v=>setValue('Stand canopy',s=>s.roof=v)}/>
 {s.roof&&<>
 <Toggle label="Custom roof depth" checked={s.roofDepth!==null} onChange={v=>setValue('Roof depth',s=>s.roofDepth=v?p.roof.depth:null)}/>
 {s.roofDepth!==null&&<Numeric label="Roof depth" value={s.roofDepth} min={0} max={80} step={.1} unit="m" onChange={v=>setValue('Roof depth',s=>s.roofDepth=v)}/>}
 </>}
 <Toggle label="Facade" checked={s.facade} onChange={v=>setValue('Stand facade',s=>s.facade=v)}/>
 <Toggle label="Hospitality" checked={s.suites} onChange={v=>setValue('Stand hospitality',s=>s.suites=v)}/>
 </PanelGroup>
 </fieldset>
 </>
}
export function PitchEditor(){
 const e=useEditor(),p=e.project,f=p.sport,ev=e.layout.event
 const layouts=eventLayoutsFor(f.kind),concert=f.kind==='Concert',field=isFieldSport(f.kind)
 const cfg=ev.config
 const measure=(k:'width'|'length'|'runoff',label:string,min:number,max:number)=><Numeric label={label} unit="m" value={f[k]} min={min} max={max} step={.01} onChange={v=>edit(label,draft=>draft.sport[k]=v)}/>
 const patchEvent=(label:string,update:(c:typeof cfg)=>void)=>edit(label,draft=>{
  const next={...resolveEventConfig(draft)}
  update(next)
  draft.sport.event=next
 },false)
 const setLayout=(layout:EventLayout)=>patchEvent('Event layout',c=>{
  c.layout=layout
  if(layout==='Festival GA'){c.risers=false;c.drapes=true}
  else if(layout==='End stage'){c.risers=true;c.drapes=true}
  else if(layout==='Center 360°'){c.drapes=false}
  else if(layout==='Half-stadium'){c.drapes=true;c.risers=true}
  else if(layout==='Center bowl'){c.risers=true;c.drapes=false}
  else if(layout==='Open floor'){c.risers=false;c.drapes=false}
 })
 return <>
 <PanelGroup title="Playing surface">
 <Select label="Sport" items={Object.keys(sports) as Sport[]} value={f.kind} onChange={k=>edit('Sport',draft=>setSport(draft,k),false)}/>
 {layouts.length>1&&<Select label="Event layout" items={layouts} value={layouts.includes(cfg.layout)?cfg.layout:layouts[0]} onChange={setLayout}/>}
 {ev.note&&<p className="help">{ev.note}</p>}
 {ev.active&&<>
  <div className="between sub-info"><span>Event capacity</span><strong className="mono">{fmt(ev.eventCapacity)}</strong></div>
  {ev.floorSeats>0&&<div className="between sub-info"><span>Floor / riser seats</span><strong className="mono">+{fmt(ev.floorSeats)}</strong></div>}
  {ev.standingCapacity>0&&<div className="between sub-info"><span>Standing pit (GA)</span><strong className="mono">+{fmt(ev.standingCapacity)}</strong></div>}
  {ev.blockedBowlSeats>0&&<div className="between sub-info"><span>Curtained bowl seats</span><strong className="mono">−{fmt(ev.blockedBowlSeats)}</strong></div>}
 </>}
 </PanelGroup>
 {!field&&<PanelGroup title="Event reorganization">
  {concert?<>
   {cfg.layout!=='Festival GA'&&<Toggle label="Floor seating" checked={cfg.risers} onChange={v=>patchEvent('Floor seating',c=>c.risers=v)}/>}
   <Toggle label={cfg.layout==='Center 360°'?'Radial catwalks':'Thrust & B-stage'} checked={cfg.catwalk} onChange={v=>patchEvent('Stage catwalk',c=>c.catwalk=v)}/>
   <Toggle label={cfg.layout==='Center 360°'?'Perimeter masts':'Delay towers'} checked={cfg.towers} onChange={v=>patchEvent('Delay towers',c=>c.towers=v)}/>
   {cfg.layout!=='Center 360°'&&<Toggle label="Blackout drapes" checked={cfg.drapes} onChange={v=>patchEvent('Blackout drapes',c=>c.drapes=v)}/>}
  </>:<>
   {cfg.layout!=='Open floor'&&<Toggle label="Temporary risers" checked={cfg.risers} onChange={v=>patchEvent('Temporary risers',c=>c.risers=v)}/>}
   {(f.kind.startsWith('Basketball')||f.kind==='Boxing')&&<Toggle label="Raised platform" checked={cfg.raised} onChange={v=>patchEvent('Raised platform',c=>c.raised=v)}/>}
   {f.kind==='Boxing'&&<Toggle label="Entrance ramp" checked={cfg.catwalk} onChange={v=>patchEvent('Entrance ramp',c=>c.catwalk=v)}/>}
   {f.kind==='Boxing'&&<Toggle label="Ring lighting rig" checked={cfg.towers} onChange={v=>patchEvent('Ring lighting rig',c=>c.towers=v)}/>}
  </>}
 </PanelGroup>}
 <PanelGroup title="Surface dimensions" open={!concert}>
 {measure('length','Length',4,200)}{measure('width','Width',4,140)}{measure('runoff','Runoff',1,40)}
 <button type="button" className="button wide" onClick={()=>edit('Default dimensions',draft=>setSport(draft,f.kind),false)}>Restore sport dimensions</button>
 </PanelGroup>
 <PanelGroup title="Stadium floor" open={false}>
 <div className="between sub-info"><span>Bowl floor opening</span><strong className="mono">{Math.round(e.layout.plan.a*2)} × {Math.round(e.layout.plan.b*2)} m</strong></div>
 <p className="help">Changing the playing surface reorganizes the floor without altering permanent stadium dimensions.</p>
 <button type="button" className="button wide" onClick={()=>edit('Resize bowl to sport',draft=>resizeBowlToSport(draft),false)}>Resize bowl to fit sport</button>
 </PanelGroup>
 <PanelGroup title="Surface treatment">
 <ColorField label="Surface color" value={f.color} onChange={c=>edit('Surface color',draft=>draft.sport.color=c)}/>
 {!concert&&<>
  <Toggle label="Field lines" checked={f.lines} onChange={v=>edit('Field lines',draft=>draft.sport.lines=v)}/>
  <Toggle label="Striping" checked={f.stripes} onChange={v=>edit('Striping',draft=>draft.sport.stripes=v)}/>
  <ArtUpload title="center logo" image={f.logo} change={v=>edit('Field logo',draft=>draft.sport.logo=v)}/>
 </>}
 </PanelGroup>
 </>
}
