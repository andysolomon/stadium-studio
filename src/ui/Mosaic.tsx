import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Check,ChevronDown,Image as Picture,Palette,RotateCcw,Type} from 'lucide-react'
import {type Pattern,patternTypes,scopedName,patternFor,clamp} from '../model/project'
import {seatAt,type Deck,type Layout} from '../engine/layout'
import {hexColor,seatPaint} from '../engine/artwork'
import {lookup,loadProjectArt} from '../render/images'
import {currentDeck,edit,fmt,goView,select,set,useEditor,useMetrics} from '../app/store'
import {applied,applyPattern,artworkKey,discardPattern,pending,previewArt,stagePattern,useArt} from '../app/art'
import {IconButton,Numeric,PanelGroup,Select,Toggle,TextField,SegmentButtons,ColorField} from './controls'
import {Dropdown} from './menu'
import {ArtUpload} from './TierEditor'
import {usePrefs} from './preferences'

const palettes=[
 ['#173c69','#5489af','#fffcf3'],['#923b2e','#d08a55','#fcdfab'],['#0d504a','#d7b953','#fdf7e7'],['#271a45','#a783ec','#e9e3ff'],['#29313e','#c1c2bd','#f7f4ec'],
]
export function MosaicEditor(){
 const e=useEditor(),d=currentDeck(e)
 useArt()
 if(!d)return null
 const draft=pending(e,d),a=draft??applied(e.project,d,e.scope,e.section),{key}=artworkKey(e,d)
 const tab=a.kind==='Lettering'?'Text':a.kind==='Image'?'Image':'Pattern'
 const shift=(k:keyof Pattern,label:string,min:number,max:number,step:number,unit='')=>
 <Numeric label={label} value={a[k] as number} min={min} max={max} step={step} unit={unit} slider onChange={v=>stagePattern({[k]:v})}/>
 function pick(kind:Pattern['kind']){
 if(kind==='Lettering'&&!draft&&a.kind!=='Lettering')stagePattern({kind,text:a.text||'NORTH'})
 else stagePattern({kind})
 }
 return <>
 <SegmentButtons label="Artwork source" className="inspector-tabs art-tabs" items={[{value:'Text',label:'Text',icon:<Type size={14}/>},{value:'Image',label:'Image',icon:<Picture size={14}/>},{value:'Pattern',label:'Pattern',icon:<Palette size={14}/>}]} value={tab} onChange={v=>pick(v==='Text'?'Lettering':v==='Image'?'Image':'Weighted')}/>
 <div className="inspector-group">
 <Select label="Apply to" value={e.scope} items={['All seats','Stand','Tier','Section'] as const} onChange={scope=>set({scope})}/>
 {e.scope==='Section'&&<Numeric label="Section" min={1} max={d.bySection.length} buttons value={e.section+1} onChange={n=>set({section:n-1})}/>}
 {tab==='Text'&&<>
 <TextField label="Lettering" value={a.text} limit={32} instant onChange={text=>stagePattern({text})}/>
 <Select label="Font" value={a.font} items={['Inter','IBM Plex Sans','Newsreader','monospace'] as const} onChange={font=>stagePattern({font})}/>
 <Numeric label="Weight" value={a.weight} min={400} max={900} step={50} onChange={weight=>stagePattern({weight})}/>
 <SegmentButtons label="Alignment" items={['Left','Center','Right'] as const} value={a.align} onChange={align=>stagePattern({align})}/>
 {shift('track','Tracking',-.12,.4,.01,'em')}
 </>}
 {tab==='Image'&&<>
 <ArtUpload title="image" image={a.image} change={image=>stagePattern({image})}/>
 <Select label="Image fit" value={a.fit} items={['Contain','Cover','Stretch','Repeat'] as const} onChange={fit=>stagePattern({fit})}/>
 <Toggle label="Restrict to palette" checked={a.quantize} onChange={quantize=>stagePattern({quantize})}/>
 </>}
 {tab==='Pattern'&&<>
 <Select label="Pattern" value={a.kind} items={patternTypes.filter(t=>t!=='Image'&&t!=='Lettering')} onChange={pick}/>
 {a.kind==='Weighted'?shift('weighting','Secondary share',0,1,.01,'%'):!['Solid','Rows','Sections','Gradient','Scatter'].includes(a.kind)&&shift('frequency','Repetitions',1,40,1)}
 </>}
 </div>
 <PanelGroup title="Seat colors">
 <div className="palettes">{palettes.map(([primary,secondary,ink],i)=><button type="button" key={primary} title={'Palette '+(i+1)} aria-label={'Palette '+(i+1)} aria-pressed={a.primary===primary} onClick={()=>stagePattern({primary,secondary,ink})}>{[primary,secondary,ink].map(c=><i key={c} style={{background:c}}/>)}</button>)}</div>
 <ColorField label="Base" value={a.primary} onChange={primary=>stagePattern({primary})}/>
 {tab!=='Text'&&<ColorField label="Secondary" value={a.secondary} onChange={secondary=>stagePattern({secondary})}/>}
 <ColorField label={tab==='Text'?'Letters':'Accent'} value={a.ink} onChange={ink=>stagePattern({ink})}/>
 </PanelGroup>
 {tab!=='Pattern'&&<PanelGroup title="Position & scale">
 {shift('size','Size',.2,2,.01,'%')}
 {shift('stretch','Width',.2,3,.01,'%')}
 {shift('x','Horizontal',-1,1,.01,'%')}
 {shift('y','Vertical',-1,1,.01,'%')}
 {shift('rotate','Rotation',-180,180,1,'°')}
 <Toggle label="Mirror" checked={a.mirror} onChange={mirror=>stagePattern({mirror})}/>
 <Toggle label="Flip" checked={a.flip} onChange={flip=>stagePattern({flip})}/>
 </PanelGroup>}
 {e.scope==='All seats'&&<div className="inspector-group">
 <Select label="Mapping" value={a.scope} items={['Each stand','Panorama'] as const} onChange={scope=>stagePattern({scope})}/>
 <p className="help">More specific patterns keep their colors.</p>
 </div>}
 {key&&e.project.seating.overrides[key]&&<div className="inspector-group"><button type="button" className="button" onClick={()=>{discardPattern();edit('Use inherited colors',p=>delete p.seating.overrides[key],false)}}>Use inherited colors</button></div>}
 <div className="art-apply">
 <IconButton label="Discard draft" disabled={!draft} onClick={()=>discardPattern()}><RotateCcw size={16}/></IconButton>
 <button type="button" className="button primary grow" disabled={!draft||a.kind==='Image'&&!a.image} onClick={applyPattern}><Check size={16}/>Apply to {e.scope.toLowerCase()}</button>
 </div>
 </>
}
function preview(ctx:CanvasRenderingContext2D,p:ReturnType<typeof previewArt>,l:Layout,d:Deck,dark:boolean,section:number){
 const canvas=ctx.canvas,w=canvas.width,h=canvas.height
 const ratio=Math.max(1,w/Math.max(1,canvas.clientWidth)),pad=17*ratio
 const rows=d.rows.length,span=d.rows[rows>>1].path.length
 const maxSeats=span/d.config.spacing
 const dx=(w-pad*2)/maxSeats,dy=Math.min((h-3*pad)/rows,dx*1.4)
 const top=(h-dy*rows)*.5
 const current={...d,config:p.stands[d.side].tiers[d.level]??d.config}
 const color=seatPaint(p,l,current,lookup)
 ctx.clearRect(0,0,w,h)
 ctx.textAlign='center';ctx.font=`${ratio*10.5}px 'Plex Mono', monospace`
 ctx.fillStyle=dark?'#b7bfc8':'#525b5f'
 for(let i=0;i<d.bySection.length;i++){
 const width=(w-2*pad)/d.bySection.length,x=pad+(i+.5)*width
 if(width>ratio*25)ctx.fillText(String(i+1).padStart(2,'0'),x,top-10*ratio)
 if(i===section){
 ctx.strokeStyle=dark?'#fac35b':'#aa5226';ctx.lineWidth=1.25*ratio
 ctx.strokeRect(pad+i*width+1,top-3*ratio,width-2,rows*dy+6*ratio)
 }
 }
 for(const row of d.rows)for(const block of row.spans)for(let j=0;j<block.count;j++){
 const s=seatAt(l.plan,d,row,block,j,p.seating.direction)
 const cell=(w-pad*2)*d.config.spacing/row.path.length
 const x=pad+s.u*(w-pad*2),y=top+(1-s.v)*dy*rows
 const width=Math.max(1,cell*.88),height=Math.max(1,dy*.82)
 ctx.fillStyle=hexColor(color(s));ctx.fillRect(x-width/2,y-height/2,width,height)
 }
}
export function MosaicView(){
 const e=useEditor(),d=currentDeck(e),art=useArt(),p=previewArt(e)
 const dark=usePrefs(s=>s.theme)
 const ready=useMetrics(s=>s.webgl==='available')
 const [zoom,change]=useState(1),canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
 const el=canvas.current
 if(!d||!el)return
 let live=true
 function draw(){
 if(!live||!d||!el)return
 const scale=Math.min(2.5,Math.max(1.5,window.devicePixelRatio))
 el.width=Math.round(el.clientWidth*scale);el.height=Math.round(el.clientHeight*scale)
 const c=el.getContext('2d')
 if(c)preview(c,p,e.layout,d,document.documentElement.dataset.theme==='dark',e.scope==='Section'?e.section:-1)
 }
 const obs=new ResizeObserver(draw);obs.observe(el);draw()
 void document.fonts.ready.then(draw)
 void loadProjectArt(p)?.then(draw).catch(()=>{})
 return()=>{live=false;obs.disconnect()}
 },[art,e.project,e.scope,e.section,e.layout,d,dark,zoom])
 if(!d)return <div className="empty">Enable at least one seating tier.</div>
 const hasDraft=!!pending(e,d)
 return <>
 {ready&&<div className="mosaic-tag float"><span>{hasDraft&&!art.compare?'Preview':'Applied'} · {scopedName(p,d.part)}</span></div>}
 <div className={'mosaic-window'+(ready?'':' only-map')}>
 <div className="art-head between">
 <Dropdown label="Mosaic tier" items={e.layout.decks.map(d=>({value:d.key,label:scopedName(p,d.part)+' · '+scopedName(p,d.key)}))} value={d.key} onChange={v=>select(v)} width={261}>
 <span className="truncate">{scopedName(p,d.part)} · {scopedName(p,d.key)}</span><ChevronDown size={14}/>
 </Dropdown>
 <div className="row">
 {hasDraft&&<button type="button" className="button" aria-pressed={art.compare} onClick={()=>useArt.setState({compare:!art.compare})}>Compare</button>}
 <IconButton label="Return to stadium" onClick={()=>goView('Model')}><ArrowUpRight size={16}/></IconButton>
 </div>
 </div>
 <div className="seat-map"><canvas ref={canvas} style={{width:zoom*100+'%',height:zoom*100+'%'}} role="img" aria-label={`${fmt(d.count)} seats across ${d.rows.length} rows using ${patternFor(p,d.part,d.level,e.section).kind}`} onClick={ev=>{
 const r=ev.currentTarget.getBoundingClientRect()
 const section=clamp(Math.floor((ev.clientX-r.left-17)/Math.max(1,r.width-34)*d.bySection.length),0,d.bySection.length-1)
 set({scope:'Section',section})
 }}/></div>
 <div className="art-foot between"><span className="mono">{fmt(d.count)} seats · {d.rows.length} rows</span>
 <SegmentButtons label="Seat map scale" items={['1×','2×','3×']} value={zoom+'×'} onChange={v=>change(parseInt(v))}/>
 </div>
 </div>
 </>
}
