import {useLayoutEffect,useRef,type ReactNode} from 'react'
import {ArrowUpRight,ChevronRight,PanelRightClose,Settings2,X} from 'lucide-react'
import {active,dialog,fmt,openPanel,select,useEditor,type Editor} from '../app/store'
import {scopedName,targetInfo,isCorner,isSide,tierKey,type Target} from '../model/project'
import {findDeck,seatsIn} from '../engine/layout'
import {IconButton} from './controls'
import {SelectionMenu,TargetSummary} from './SceneTree'
import {Dropdown} from './menu'
import {Capacity,CornersEditor} from './Capacity'
import {PitchEditor,StandEditor,TierEditor} from './TierEditor'
import {ConcourseEditor,CrowdEditor,EquipmentEditor,FacadeEditor,LightingEditor,RoofEditor,SeatingEditor,StructureEditor,SuitesEditor} from './Systems'
import {SiteEditor,VisitEditor,worldSummary} from './Visit'
import {worldOf} from '../site/recipes'
import {layerName,shapeSummary} from './Shape'
import {TourSummary} from './Tour'

function component(e:Editor){
 const k=active(e),{side,tier,corner}=targetInfo(k)
 if(tier!==null&&corner)return <CornersEditor which={corner}/>
 if(tier!==null)return <TierEditor side={side} index={tier}/>
 if(isSide(k))return <StandEditor side={k}/>
 if(isCorner(k))return <CornersEditor which={k}/>
 switch(k){
 case 'pitch':return <PitchEditor/>
 case 'corners':return <CornersEditor/>
 case 'seats':return <SeatingEditor/>
 case 'suites':return <SuitesEditor/>
 case 'concourse':return <ConcourseEditor/>
 case 'structure':return <StructureEditor/>
 case 'roof':return <RoofEditor/>
 case 'facade':return <FacadeEditor/>
 case 'equipment':return <EquipmentEditor/>
 case 'lighting':return <LightingEditor/>
 case 'crowd':return <CrowdEditor/>
 case 'site':return <SiteEditor/>
 default:return <Capacity/>
 }
}
export function Inspector({mosaic,shape}:{mosaic?:ReactNode;shape?:ReactNode}){
 const e=useEditor(),k=active(e),{project:p,layout:l}=e
 const {part,side,tier}=targetInfo(k),d=findDeck(l,k)
 const visit=e.workspace==='Explore',site=e.workspace==='Site preview',design=!visit&&!site,art=design&&e.view==='Mosaic',form=design&&e.view==='Shape'
 const name=site?e.site.kind:visit?e.tool:art?'Seat mosaic':form?layerName(e.shape.layer):scopedName(p,k)
 const scroll=useRef<HTMLDivElement>(null)
 const scope=[k,e.workspace,e.view,e.project.id,e.tool].join('.')
 useLayoutEffect(()=>{scroll.current?.scrollTo({top:0})},[scope])
 const total=design&&!form?seatsIn(l,k):l.total
 const crumb=(k:Target)=><button type="button" onClick={()=>select(k)} className="truncate">{scopedName(p,k)}</button>
 const home=part?isCorner(part)?'corners':'stands':'root'
 const names=part&&tier!==null?(isSide(part)?p.stands[part].tiers:l.zones.find(z=>z.part===part)?.decks??[]).map((_,i)=>({value:tierKey(part,i),label:scopedName(p,tierKey(part,i))})):[]
 const currentLabel=!design||form?'Physical seats':d?'Tier seats':part?'Stand seats':'Physical seats'
 return <>
 <div className="panel-top">
 <h2>{visit?'Explore':site?'Site preview':'Properties'}</h2><span className="grow"/>
 <IconButton label="Appearance and accessibility" onClick={()=>dialog('settings')}><Settings2 size={16}/></IconButton>
 <IconButton label="Close properties" onClick={()=>openPanel('properties',false)}>{e.mode==='desktop'?<PanelRightClose size={16}/>:<X size={19}/>}</IconButton>
 </div>
 <div className="inspector-scroll" ref={scroll}>
 <div className="inspector-head">
 {form?<span className="eyebrow">Shape</span>:design?<div className="crumbs">
 {k==='root'?<span>Project</span>:<>{crumb(home)}{tier!==null&&<><ChevronRight size={12}/>{crumb(part??side)}</>}</>}
 <span className="grow"/><SelectionMenu/>
 </div>:<span className="eyebrow">{site?'Location':'Camera mode'}</span>}
 <div className="inspector-title">
 <h1>{name}</h1>
 {design&&!form&&tier!==null&&names.length>1&&<Dropdown label="Change selected tier" items={names} value={k} onChange={v=>select(v)} className="icon-button" align="end"><ChevronRight className="down" size={18}/></Dropdown>}
 </div>
 {design&&d&&!art&&!form&&<p>{d.bySection.length} sections · {d.rows.length} rows · {fmt(d.count)} seats</p>}
 {form&&<p>{shapeSummary(e)}</p>}
 {art&&<p>{scopedName(p,part??side)} · {scopedName(p,k)}</p>}
 {site&&<p>{e.site.kind==='Generated'?worldSummary(worldOf(e.site)):'Previewing '+p.name}</p>}
 {visit&&(e.tool==='Tour'?<TourSummary/>:<p>{p.name} · {fmt(l.total)} seats</p>)}
 </div>
 {e.selected.length>1&&design&&!form&&<TargetSummary/>}
 <div className="inspector-body" key={scope}>
 {site?<SiteEditor preview/>:visit?<VisitEditor/>:art?mosaic:form?shape:component(e)}
 </div>
 </div>
 <button className="inspector-footer" title="View capacity and project details" type="button" onClick={()=>dialog('stats')}>
 <span>{currentLabel}<strong>{fmt(total)}</strong></span>
 <span>{total===l.total?'Target seats':'Total seats'}<strong>{fmt(total===l.total?p.layout.target:l.total)}</strong></span>
 <ArrowUpRight size={17}/>
 </button>
 </>
}
