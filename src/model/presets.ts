import { type Project,type Stand,type Tier,type Sport,type Pattern,type EventConfig,type BowlFloor,readProject,sports,sides,corners,labels,newId,randomAt,facadeStyles,neighborhoods,clamp,isFieldSport } from './project'
import {bowlFloor,floorForSport} from '../engine/plan'
export function makeTier(rows=32,level=0,sections=8):Tier {
 return {rows,depth:level?.88:.9,rise:level===0?.37:level===1?.55:.615,elevation:level?.85:1.25,front:level?0:2,rear:4,concourse:8,thickness:.48,overhang:level===0?0:level===1?4:1,fascia:1.15,sections,aisle:1.45,crossAisle:0,landing:Math.floor(rows*.55),portalWidth:3.2,portalHeight:2.6,portals:rows<10?0:Math.max(1,Math.floor(sections/2)),portalRow:Math.max(2,Math.round(rows*.54)),rake:'Manual',cValue:90,maxRake:35,eye:1.15,spacing:.5,locked:false,disabledSections:[],accessible:0,rail:true}
}
export function makeStand(i:number,rows=[34,32]):Stand {
 return {name:labels[sides[i]],enabled:true,offset:0,start:0,end:0,tiers:rows.map((n,j)=>makeTier(n,j,i%2?5:8)),roof:true,roofDepth:null,facade:true,facadeStyle:null,suites:true,link:'None',locked:false}
}
export const defaultPattern:Pattern={kind:'Weighted',primary:'#173c69',secondary:'#5489af',ink:'#fffcf3',text:'NORTH',font:'Inter',weight:850,size:.78,stretch:1,track:0,x:0,y:0,rotate:0,align:'Center',mirror:false,flip:false,fit:'Contain',quantize:true,frequency:5,weighting:.17,scope:'Each stand'}
export function defaultEventConfig(kind:Sport,floor:BowlFloor):EventConfig{
 const [l,w]=sports[kind]
 const marginL=floor.length-l,marginW=floor.width-w
 if(kind==='Concert'){
  return {layout:'End stage',risers:true,raised:true,catwalk:floor.length>=75,drapes:true,towers:floor.length>=80}
 }
 if(isFieldSport(kind)){
  return {layout:'Standard',risers:false,raised:false,catwalk:false,drapes:false,towers:false}
 }
 const spacious=marginL>=22&&marginW>=16
 if(kind==='Boxing'){
  return {layout:'Center bowl',risers:marginL>=12&&marginW>=12,raised:true,catwalk:marginL>=20,drapes:false,towers:spacious}
 }
 if(kind.startsWith('Basketball')){
  return {layout:spacious?'Center bowl':'Open floor',risers:spacious,raised:spacious,catwalk:false,drapes:false,towers:false}
 }
 return {layout:spacious?'Center bowl':'Open floor',risers:spacious,raised:false,catwalk:false,drapes:false,towers:false}
}
export function createProject(name='Harbor Park'):Project{
 const corner={type:'Rounded' as const,sections:4,enabled:true}
 const sport={kind:'Soccer' as const,length:105,width:68,color:'#507d35',runoff:8,stripes:true,lines:true}
 const floor=floorForSport(sport)
 return {
 version:1,id:newId(),name,seed:7431,
 sport:{...sport,event:defaultEventConfig(sport.kind,floor)},
 layout:{shape:'Rounded rectangle',radius:14,target:65000,mode:'Geometry',lockSpacing:true,lockCorners:true,lockTiers:true,floor},
 stands:{north:makeStand(0),east:makeStand(1),south:makeStand(2),west:makeStand(3)},
 corners:{ne:{...corner},se:{...corner},sw:{...corner},nw:{...corner}},
 seating:{style:'Folding',direction:'Blend',pattern:{...defaultPattern},overrides:{}},
 roof:{kind:'Perimeter',depth:16,clearance:7.5,thickness:.6,pitch:5,trussDepth:2.1,bay:7.2,dome:30,opacity:1,opening:.65,color:'#efece4',steel:'#d1d1cb'},
 facade:{style:'Vertical fins',offset:3.2,taper:-.061,width:1.4,height:4.2,depth:.67,spacing:1.58,angle:29,wave:3,frequency:6,opening:.65,color:'#e0ddd3',accent:'#556570',roughness:.45,metalness:.3},
 structure:{style:'Hybrid',bay:7.5,concrete:'#c5c3bc',steel:'#777e81',bracing:true,columns:true},
 concourse:{width:8,height:4.3,food:8,shops:4,restrooms:4,circulation:'Stairs',signs:true,furniture:true},
 suites:{enabled:true,count:28,width:7.5,depth:6.5,height:4.5,glass:.82,balcony:2,seats:8,detail:true,location:0},
 equipment:{board:'End board',ribbon:true,lights:true,signs:true,benches:true,flags:false,name,brand:'#1b3653'},
 crowd:{enabled:false,attendance:.7,home:.68,away:.18,intensity:.65,standing:.12,flags:false,scarves:false,variation:.72,seed:1527,detail:'Medium'},
 site:{kind:'Studio',details:true,density:.48,scale:1,rotation:0,east:0,south:0,seed:4255},
 lighting:{preset:'Studio',exposure:1,sun:111,shadows:true},
 cameras:[],hidden:[],
 }
}
export function resizeBowlToSport(p:Project){
 p.layout.floor=floorForSport(p.sport)
 const hard=['Basketball · NBA','Basketball · FIBA','Tennis','Boxing','Concert','Ice hockey'].includes(p.sport.kind)
 if(hard)p.layout.radius=Math.min(p.layout.radius,5)
 p.sport.event=defaultEventConfig(p.sport.kind,p.layout.floor)
}
export function setSport(p:Project,kind:Sport,resizeBowl=false){
 if(!resizeBowl&&!p.layout.floor)p.layout.floor=floorForSport(p.sport)
 const [l,w]=sports[kind]
 Object.assign(p.sport,{kind,length:l,width:w})
 const hard=['Basketball · NBA','Basketball · FIBA','Tennis','Boxing','Concert','Ice hockey'].includes(kind)
 p.sport.runoff=hard?4:kind==='American football'?9:8
 p.sport.color=kind==='Ice hockey'?'#edf8fb':kind==='Boxing'?'#3b66a1':kind.startsWith('Basketball')?'#ce9958':kind==='Tennis'?'#3476aa':kind==='Concert'?'#686979':'#507d35'
 if(resizeBowl){
  p.layout.floor=floorForSport(p.sport)
  if(hard)p.layout.radius=Math.min(p.layout.radius,5)
 }
 p.sport.event=defaultEventConfig(kind,bowlFloor(p))
}
export function setShape(p:Project,kind:Project['layout']['shape']){
 p.layout.shape=kind
 if(kind==='Custom')return
 for(const [i,k] of sides.entries()){
 const s=p.stands[k]
 if(!s.locked){
 const omit=kind==='U-shaped'&&i===1||kind==='Open end'&&i===3||kind==='Horseshoe'&&i===1
 s.enabled=!omit||!sides.some(other=>other!==k&&(p.stands[other].enabled||!p.stands[other].locked))
 s.offset=kind==='Asymmetric'?[4,0,2,0][i]:0
 s.start=0;s.end=0
 if(kind==='Asymmetric'&&(i===1||i===3)&&s.tiers.length>1)setTierCount(s,1)
 }
 const c=p.corners[corners[i]]
 c.type=kind==='Four stands'||kind==='U-shaped'?'Open':kind==='Octagonal'?'Diagonal':'Rounded';c.enabled=true
 if(kind==='Four stands'&&!s.locked){s.start=1;s.end=1}
 }
}
export function setTierCount(s:Stand,n:number){
 if(s.locked)return
 const length=clamp(Math.round(n),Math.max(1,s.tiers.findLastIndex(t=>t.locked)+1),4)
 while(s.tiers.length<length)s.tiers.push(makeTier(23,s.tiers.length,s.tiers[0].sections))
 if(s.tiers.length>length)s.tiers.length=length
}
type Recipe={name:string,subtitle:string,rows:number[],sport?:Sport,shape?:Project['layout']['shape'],roof?:Project['roof']['kind'],facade?:Project['facade']['style'],palette?:[string,string],target:number}
export const templates:Recipe[]=[
 {name:'Harbor Park',subtitle:'Modern soccer ground',target:65000,rows:[34,32]},
 {name:'Cedar Green',subtitle:'Community stadium',target:5000,rows:[7],roof:'Stand canopy',shape:'Four stands',facade:'Open concrete',palette:['#235841','#b9caa2']},
 {name:'Alton Field',subtitle:'Small football ground',target:12000,rows:[18],shape:'Four stands',roof:'Flat cantilever',facade:'Masonry',palette:['#7b302e','#ce7054']},
 {name:'Westbridge',subtitle:'College football',target:35000,rows:[32,24],sport:'American football',shape:'Open end',roof:'None',facade:'Steel frame',palette:['#904832','#e39758']},
 {name:'Crown Lane',subtitle:'Four independent stands',target:32000,rows:[27,22],shape:'Four stands',roof:'Stand canopy',facade:'Masonry',palette:['#143e57','#84b3cb']},
 {name:'Port Union',subtitle:'Soccer bowl',target:45000,rows:[26,23],roof:'Curved',facade:'Curtain glass',palette:['#8e2e29','#d76550']},
 {name:'Monument Field',subtitle:'American football',target:70000,rows:[32,19,22],sport:'American football',roof:'Trussed',facade:'Steel frame',palette:['#293155','#7284a4']},
 {name:'Liberty Bowl',subtitle:'Horseshoe',target:85000,rows:[42,32,38],sport:'American football',shape:'Horseshoe',roof:'None',facade:'Open concrete',palette:['#8b2934','#efe7d9']},
 {name:'Capital Ground',subtitle:'Mega stadium',target:100000,rows:[33,21,26],shape:'Oval',roof:'Cable',facade:'Wave',palette:['#106762','#73ac94']},
 {name:'The Lantern',subtitle:'Retractable roof',target:65000,rows:[34,32],roof:'Retractable',facade:'Luminous shell'},
 {name:'Summit Park',subtitle:'Athletics stadium',sport:'Athletics',shape:'Ellipse',target:75000,rows:[34,25],roof:'Membrane',facade:'Wave',palette:['#24648f','#aecdd5']},
 {name:'The Foundry',subtitle:'Basketball arena',sport:'Basketball · NBA',target:18000,rows:[23,20],roof:'Enclosed',facade:'Perforated',palette:['#512e64','#b29aba']},
 {name:'Glacier Arena',subtitle:'Ice hockey',sport:'Ice hockey',target:18000,rows:[19,15],roof:'Dome',facade:'Curtain glass',palette:['#254c78','#a8d6ef']},
 {name:'Courtside',subtitle:'Compact arena',sport:'Tennis',target:8000,rows:[30],shape:'Octagonal',roof:'Oculus',facade:'Vertical fins',palette:['#2b5c45','#7eb994']},
 {name:'Exchange Hall',subtitle:'Concert venue',sport:'Concert',target:24000,rows:[42,38],shape:'U-shaped',roof:'Trussed',facade:'Steel frame'},
 {name:'Atelier',subtitle:'Architectural cutaway',target:48000,rows:[30,24],roof:'Perimeter',facade:'Open concrete',palette:['#bf5f36','#bd6237']},
 {name:'Ridge High',subtitle:'High school football',target:2400,rows:[8],sport:'American football',shape:'Four stands',roof:'None',facade:'Open concrete',palette:['#254572','#e7bb6d']},
 {name:'Willow Track',subtitle:'School athletics field',target:1350,rows:[6],sport:'Athletics',shape:'Four stands',roof:'None',facade:'Steel frame',palette:['#993d36','#e2cca1']},
]
export function makePreset(i=0):Project{
 const recipe=templates[i]||templates[0],p=createProject(recipe.name)
 if(recipe.sport)setSport(p,recipe.sport,true)
 const indoor=['Enclosed','Dome','Oculus'].includes(recipe.roof||'')
 sides.forEach((k,j)=>{
 const stand=makeStand(j,recipe.rows)
 p.stands[k]=stand
 if(recipe.roof==='Stand canopy'&&i===1)stand.roof=j===0
 if(indoor||recipe.sport==='Concert'){
 stand.tiers.forEach(t=>{t.sections=j%2?2:4;t.portals=1;t.aisle=1.15;t.front=1;t.crossAisle=0;t.elevation=.6;t.portalWidth=2.2;t.overhang=1;t.rise=t===stand.tiers[0]?.35:.6})
 p.corners[corners[j]].sections=2
 }
 })
 p.layout.target=recipe.target
 setShape(p,recipe.shape||'Rounded rectangle')
 if(indoor){p.equipment.board=recipe.sport==='Tennis'?'End board':'Center hung';p.roof.dome=13;p.suites.count=4;p.suites.width=5;p.roof.depth=8}
 p.roof.kind=recipe.roof||p.roof.kind
 p.facade.style=recipe.facade||p.facade.style
 if(p.sport.kind==='American football'){p.suites.count=16;p.suites.width=6}
 if(recipe.shape==='Oval'){p.suites.count=8; for (const key of ['east','west'] as const){p.stands[key].suites=false; p.stands[key].tiers.forEach(t=>{t.sections=1;t.portals=0})}}
 if(p.sport.kind==='Concert')p.suites.count=10
 if(indoor||p.sport.kind==='Concert'){
 const compact=p.sport.length<32
 Object.assign(p.concourse,compact?{food:1,shops:0,restrooms:1}:{food:6,shops:3,restrooms:4})
 }
 if(recipe.palette){p.seating.pattern.primary=recipe.palette[0];p.seating.pattern.secondary=recipe.palette[1];p.equipment.brand=recipe.palette[0]}
 if(recipe.rows.length<2){p.suites.enabled=false;p.roof.clearance=5;p.roof.depth=Math.min(recipe.rows[0]*.8,10)}
 if(i===15){p.seating.pattern.kind='Solid';p.equipment.signs=false}
 if(i===16||i===17){
 p.stands.east.enabled=p.stands.west.enabled=false
 p.stands.south.enabled=i===16
 p.stands.south.tiers[0].rows=5
 p.site.kind='School grounds';p.seating.style='Bench';p.seating.pattern.kind='Rows';p.equipment.board='Freestanding';p.equipment.ribbon=false
 p.structure.style='Lightweight';p.concourse.food=1;p.concourse.shops=0;p.concourse.restrooms=1;p.concourse.width=4
 for(const side of sides){
 const st=p.stands[side],t=st.tiers[0]
 st.facade=false;st.start=st.end=i===17?0:12
 t.elevation=.6;t.depth=.82;t.rise=.335;t.sections=5;t.rear=2;t.portals=0;t.accessible=1
 }
 }
 return readProject(p)
}
export const variationScopes=['All','Architecture','Seating','Facade','Roof','Layout','Environment'] as const
export type Variation=typeof variationScopes[number]
export function vary(p:Project,scope:Variation,seed:number){
 p.seed=clamp(seed,1,2147483646)
 let roll=0
 const choose=<T>(xs:readonly T[])=>xs[Math.floor(randomAt(p.seed,++roll)*xs.length)]
 const applies=(key:Variation)=>scope==='All'||scope===key
 const palette=choose(templates.filter(t=>t.palette).map(t=>t.palette!))
 if(applies('Layout')){
 setShape(p,choose(['Rounded rectangle','Four stands','Horseshoe','Oval','Octagonal','Ellipse'] as const))
 for(const side of sides){
 const s=p.stands[side]
 if(s.locked)continue
 s.tiers.forEach((t,j)=>{
 if(t.locked)return
 const choices=[18,21,24,26,30,32,35]
 const key=s.link==='None'?side:s.link
 const index=['north','east','south','west','Sides','Ends','All'].indexOf(key)
 t.rows=choices[Math.floor(randomAt(p.seed,220+index*4+j)*choices.length)]
 })
 }}
 if(applies('Seating')){
 Object.assign(p.seating.pattern,{primary:palette[0],secondary:palette[1],kind:choose(['Weighted','Bands','Scatter','Gradient','Blocks','Rows'])})
 p.equipment.brand=palette[0]
 }
 if(applies('Architecture')||scope==='Facade'){
 p.facade.style=choose(facadeStyles);p.facade.angle=choose([0,15,32,48]);p.facade.spacing=choose([1.8,2,2.4,3.1]);p.facade.accent=palette[0]
 }
 if(applies('Architecture')||scope==='Roof'){
 p.roof.kind=choose(['Perimeter','Trussed','Curved','Stand canopy','Membrane','Oculus'] as const);p.roof.depth=choose([9,12,16,20,24]);p.roof.pitch=choose([0,3,6,9])
 }
 if(applies('Environment')){p.site.kind=choose(neighborhoods);p.site.seed=p.seed}
}

