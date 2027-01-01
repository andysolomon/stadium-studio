import { type Board,type Segment,type Project,type Stand,type Tier,type Sport,type Pattern,type EventConfig,type BowlFloor,type Corner,readProject,sports,sides,corners,labels,newId,randomAt,facadeStyles,neighborhoods,tunnelPlaces,clamp,isFieldSport,isHung } from './project'
import {houses,tunnelSites} from '../interiors/houses'
import {finishes,type LookBrief} from '../interiors/look'
import {bowlFloor,floorForSport} from '../engine/plan'
import type {SurveyId} from '../survey/rings'
import {arena} from '../survey/crypto'
import {briefFor} from '../interiors/brief'
import type {Interiors} from '../interiors/modules'
import {venues} from '../interiors/survey'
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
 if(kind==='Custom'||kind==='Freeform')return
 // A roof that was measured or drawn fits only the outline it came with.
 if(p.roof.kind==='Freeform'||p.roof.kind==='Surveyed'&&kind!=='Surveyed')p.roof.kind='Perimeter'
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
/**
 * The brief of a venue that was built: what the survey records of it stands in for what the rules and its peers would
 * give. The drawn building holds one suite level, so a venue with several shows as short of its own brief.
 */
function builtBrief(p:Project,name:string):Interiors{
 const b=briefFor(p),v=venues.find(v=>v.name===name)
 if(!v)return b
 const counts:Interiors['counts']={...b.counts}
 if(v.suites)counts.suite=v.suites
 if(v.lifts&&p.layout.survey!=='tottenham')counts.lift=v.lifts
 if(p.layout.survey==='arrowhead')counts.escalator=4
 if(v.escalators)counts.escalator=v.escalators
 if(v.outlets)counts.stand=v.outlets
 return{...b,premium:v.premium?clamp(v.premium/v.capacity,0,.4):b.premium,counts}
}
/** `board` is the scoreboard, its size, and where it stands. */
type Recipe={name:string,subtitle:string,rows:number[],sport?:Sport,shape?:Project['layout']['shape'],roof?:Project['roof']['kind'],facade?:Project['facade']['style'],palette?:[string,string],target:number,board?:[Board,number?,Segment[]?],famous?:boolean,survey?:SurveyId,hideRoofThumb?:boolean,customize?:(p:Project)=>void}
export const templates:Recipe[]=[
 {name:'Harbor Park',subtitle:'Modern soccer ground',target:65000,rows:[34,32],board:['End board',1.6,['east','west']]},
 {name:'Cedar Green',subtitle:'Community stadium',target:5000,rows:[7],roof:'Stand canopy',shape:'Four stands',facade:'Open concrete',palette:['#235841','#b9caa2']},
 {name:'Alton Field',subtitle:'Small football ground',target:12000,rows:[18],shape:'Four stands',roof:'Flat cantilever',facade:'Masonry',palette:['#7b302e','#ce7054'],board:['Traditional']},
 {name:'Westbridge',subtitle:'College football',target:35000,rows:[32,24],sport:'American football',shape:'Open end',roof:'None',facade:'Steel frame',palette:['#904832','#e39758'],board:['Marquee',1.4,['west']]},
 {name:'Crown Lane',subtitle:'Four independent stands',target:32000,rows:[27,22],shape:'Four stands',roof:'Stand canopy',facade:'Masonry',palette:['#143e57','#84b3cb'],board:['Corner',2,['ne','sw']]},
 {name:'Port Union',subtitle:'Soccer bowl',target:45000,rows:[26,23],roof:'Curved',facade:'Curtain glass',palette:['#8e2e29','#d76550'],board:['Panorama',1,['east','west']]},
 {name:'Monument Field',subtitle:'American football',target:70000,rows:[32,19,22],sport:'American football',roof:'Trussed',facade:'Steel frame',palette:['#293155','#7284a4'],board:['Triptych',1,['east','west']]},
 {name:'Liberty Bowl',subtitle:'Horseshoe',target:85000,rows:[42,32,38],sport:'American football',shape:'Horseshoe',roof:'None',facade:'Open concrete',palette:['#8b2934','#efe7d9'],board:['Marquee',1.5,['east']]},
 {name:'Capital Ground',subtitle:'Mega stadium',target:100000,rows:[33,21,26],shape:'Oval',roof:'Cable',facade:'Wave',palette:['#106762','#73ac94'],board:['Panorama',1,['east','west']]},
 {name:'The Lantern',subtitle:'Retractable roof',target:65000,rows:[34,32],roof:'Retractable',facade:'Luminous shell',board:['Oval ring']},
 {name:'Summit Park',subtitle:'Athletics stadium',sport:'Athletics',shape:'Ellipse',target:75000,rows:[34,25],roof:'Membrane',facade:'Wave',palette:['#24648f','#aecdd5'],board:['Portrait pair',1,['east','west']]},
 {name:'The Foundry',subtitle:'Basketball arena',sport:'Basketball · NBA',target:18000,rows:[23,20],roof:'Enclosed',facade:'Perforated',palette:['#512e64','#b29aba'],board:['Tapered'],hideRoofThumb:true},
 {name:'Glacier Arena',subtitle:'Ice hockey',sport:'Ice hockey',target:18000,rows:[19,15],roof:'Dome',facade:'Curtain glass',palette:['#254c78','#a8d6ef'],board:['Octagon'],hideRoofThumb:true},
 {name:'Courtside',subtitle:'Compact arena',sport:'Tennis',target:8000,rows:[30],shape:'Octagonal',roof:'Oculus',facade:'Vertical fins',palette:['#2b5c45','#7eb994'],board:['End board',1,['east','west']]},
 {name:'Exchange Hall',subtitle:'Concert venue',sport:'Concert',target:24000,rows:[42,38],shape:'U-shaped',roof:'Trussed',facade:'Steel frame'},
 {name:'Atelier',subtitle:'Architectural cutaway',target:48000,rows:[30,24],roof:'Perimeter',facade:'Open concrete',palette:['#bf5f36','#bd6237']},
 {name:'Ridge High',subtitle:'High school football',target:2400,rows:[8],sport:'American football',shape:'Four stands',roof:'None',facade:'Open concrete',palette:['#254572','#e7bb6d'],board:['Traditional']},
 {name:'Willow Track',subtitle:'School athletics field',target:1350,rows:[6],sport:'Athletics',shape:'Four stands',roof:'None',facade:'Steel frame',palette:['#993d36','#e2cca1'],board:['Freestanding']},
 {
  name:'Arrowhead Stadium',subtitle:'Kansas City · Surveyed open bowl',target:76416,rows:[35,9,60],sport:'American football',shape:'Surveyed',survey:'arrowhead',roof:'None',facade:'Open concrete',palette:['#b3202c','#d9a22b'],famous:true,
  customize(p){
   for(const [j,k] of sides.entries()){
    const [lower,club,upper]=p.stands[k].tiers
    Object.assign(lower,{front:.3,depth:.765,rake:'Sightline',cValue:j%2?2:70,elevation:.9,sections:j%2?7:10,portals:j%2?3:5,portalRow:24,spacing:.46,aisle:1.1,rear:2})
    Object.assign(club,{front:1.5,overhang:0,depth:.765,rise:.32,elevation:.6,sections:j%2?7:10,portals:0,spacing:.46,aisle:1.1,rear:1.5})
    Object.assign(upper,{front:0,overhang:5,depth:.765,rise:.487,elevation:.6,maxRake:37,sections:j%2?7:10,portals:j%2?0:5,portalRow:14,landing:0,spacing:.46,aisle:1.1,rear:2})
    if(j%2){
     // The ends sit closer to the field, so the same decks are set by their sightlines.
     Object.assign(club,{rake:'Sightline',cValue:2,elevation:.2});Object.assign(upper,{rake:'Sightline',cValue:2})
     p.stands[k].suites=false
    }
   }
   for(const k of corners)p.corners[k].sections=5
   p.concourse.height=3.2;p.concourse.circulation='Ramps'
   p.seating.pattern.kind='Solid'
   p.structure.style='Reinforced concrete';p.structure.concrete='#cdc8bd';p.structure.steel='#6e7377'
   Object.assign(p.facade,{color:'#d3cec2',accent:'#8b8f90',offset:3,taper:0,height:4.2,spacing:2.6})
   Object.assign(p.suites,{count:36,width:4,depth:4.5,height:3.6,balcony:1,location:1})
   Object.assign(p.equipment,{board:'None',ribbon:true,lights:false,flags:false,brand:'#b3202c'})
  }
 },
 {
  name:'Hard Rock Stadium',subtitle:'Miami · Surveyed cable-stayed canopy',target:65326,rows:[36,17,30],sport:'American football',shape:'Surveyed',survey:'hardrock',roof:'Surveyed',facade:'Open concrete',palette:['#1a8f96','#e9ecec'],famous:true,
  customize(p){
   for(const [j,k] of sides.entries()){
    const [t0,t1,t2]=p.stands[k].tiers
    Object.assign(t0,{depth:.81,rise:.295,elevation:.9,front:.4,rear:2})
    Object.assign(t1,{depth:.81,rise:.43,overhang:1,rear:2})
    Object.assign(t2,{depth:.8,rise:.54,overhang:1,maxRake:37,rear:2})
    p.stands[k].tiers.forEach(t=>Object.assign(t,{sections:j%2?6:9,spacing:.475,aisle:1.1}))
    // The ends are shallower, so every deck there has fewer rows.
    if(j%2){t0.rows=30;t1.rows=12;t2.rows=19;p.stands[k].suites=false}
   }
   p.concourse.height=3.6;p.concourse.circulation='Ramps'
   Object.assign(p.roof,{color:'#f2f4f2',steel:'#eceeee',opacity:1})
   Object.assign(p.facade,{color:'#e9ebe8',accent:'#1a8f96',offset:3,taper:0,height:4.6,spacing:3})
   p.structure.style='Reinforced concrete';p.structure.concrete='#d9d8d2';p.structure.steel='#dfe3e5'
   p.seating.style='Padded';p.seating.pattern.kind='Solid'
   Object.assign(p.suites,{count:32,width:5,depth:4.5,height:3.4,location:1})
   Object.assign(p.equipment,{board:'None',ribbon:true,lights:false,signs:false,flags:false,brand:'#1a8f96'})
  }
 },
 {
  name:'Tottenham Hotspur Stadium',subtitle:'London · Mapped outline, single-tier South Stand',target:62850,rows:[29,10,26],sport:'Soccer',shape:'Surveyed',survey:'tottenham',roof:'Surveyed',facade:'Perforated',palette:['#1b2a55','#2a3c6e'],famous:true,
  customize(p){
   p.layout.floor={length:114.58,width:79.84,runoff:4.9,oval:false}
   p.stands.east.name='South Stand';p.stands.west.name='North Stand';p.stands.north.name='East Stand';p.stands.south.name='West Stand'
   for(const [j,k] of sides.entries()){
    const st=p.stands[k],[t0,t1,t2]=st.tiers
    Object.assign(t0,{depth:.8,rise:.31,elevation:.8,front:.4,rear:2})
    Object.assign(t1,{depth:.8,rake:'Sightline',cValue:5,elevation:.3,overhang:1,portals:0,rear:2})
    Object.assign(t2,{depth:.8,rake:'Sightline',cValue:5,elevation:.3,overhang:j===3?2:1,maxRake:35,rear:2})
    if(j===3)t2.rows=24
    st.tiers.forEach(t=>Object.assign(t,{sections:j===3?7:10,spacing:.475,aisle:1.1}))
    st.facade=false
   }
   // The South Stand is one tier of 17,500 seats, 34 m high at 34 degrees. It stands clear of the decks beside it.
   const south=p.stands.east
   south.suites=false;south.tiers.length=1
   Object.assign(south.tiers[0],{rows:62,depth:.8,rise:.54,sections:11,portals:6,portalRow:24,landing:0,crossAisle:0,rear:2})
   p.corners.ne.enabled=p.corners.se.enabled=false
   p.concourse.height=3
   Object.assign(p.roof,{color:'#cfd4d8',steel:'#d3d9de',opacity:1})
   Object.assign(p.facade,{color:'#dfe5ea',accent:'#3a57c4',offset:5,taper:0,metalness:.25,roughness:.5})
   p.structure.style='Hybrid';p.structure.columns=false;p.structure.concrete='#d6d8db';p.structure.steel='#aab2b9'
   p.seating.style='Padded';p.seating.pattern.kind='Solid'
   Object.assign(p.suites,{count:36,width:6,depth:4.5,height:3,location:1})
   Object.assign(p.equipment,{board:'None',ribbon:true,lights:false,signs:false,flags:false,brand:'#132257'})
  }
 },
 {
  name:'SoFi Stadium',subtitle:'Inglewood · Surveyed canopy',target:70240,rows:[27,14,15,21],sport:'American football',shape:'Surveyed',survey:'sofi',roof:'Surveyed',facade:'Perforated',palette:['#3d444d','#59636e'],famous:true,
  customize(p){
   for(const [j,side] of sides.entries()){
    const st=p.stands[side],[t0,t1,t2,t3]=st.tiers
    Object.assign(t0,{depth:.86,rise:.32,elevation:.9,front:.4,rear:2})
    Object.assign(t1,{depth:.86,rise:.45,overhang:1,rear:2})
    Object.assign(t2,{depth:.84,rise:.52,overhang:4,rear:2})
    Object.assign(t3,{depth:.84,rake:'Sightline',cValue:j%2?12:25,overhang:4,maxRake:40,rear:2})
    st.tiers.forEach(t=>Object.assign(t,{sections:j%2?6:9,spacing:.5,aisle:1.2}))
    st.facade=false;if(j%2)st.suites=false
   }
   p.concourse.height=3.4
   Object.assign(p.roof,{opacity:.3,color:'#e3edf4',steel:'#c9d1d8'})
   Object.assign(p.facade,{color:'#eceef0',accent:'#5d6a78',offset:4,taper:0,metalness:.4,roughness:.35})
   p.structure.concrete='#d3d6d9';p.structure.steel='#a2aeb9'
   p.seating.style='Padded';p.seating.pattern.kind='Solid'
   Object.assign(p.suites,{count:34,width:4.2,depth:4.5,height:3.2,location:1})
   Object.assign(p.equipment,{board:'Oval ring',boardSize:2,ribbon:true,lights:false,signs:false,brand:'#1f4f9e'})
  }
 },
 {
  name:'Rose Bowl',subtitle:'Pasadena · Surveyed 1922 ellipse',target:89702,rows:[77],sport:'American football',shape:'Surveyed',survey:'rosebowl',roof:'None',facade:'Open concrete',palette:['#8f9a8a','#b9b6a6'],famous:true,
  customize(p){
   for(const [j,side] of sides.entries()){
    // 77 rows that steepen toward the rim, as Myron Hunt took from the Yale Bowl.
    Object.assign(p.stands[side].tiers[0],{depth:.76,rise:.26,elevation:.9,front:.4,rear:1.2,spacing:.46,rake:'Sightline',cValue:j%2?81:100,maxRake:36,sections:j%2?7:9,portals:7,portalRow:28,portalWidth:2.4,landing:28,crossAisle:1.1,aisle:1.1})
   }
   for(const k of corners)p.corners[k].sections=4
   p.seating.style='Bench';p.seating.pattern.kind='Solid'
   Object.assign(p.facade,{color:'#e4dfd2',accent:'#9e2a3b',height:5.5,offset:2.4,taper:0,spacing:2.4})
   p.structure.style='Reinforced concrete';p.structure.concrete='#d8d2c4';p.structure.steel='#7a7f82'
   p.suites.enabled=false
   Object.assign(p.equipment,{board:'None',ribbon:false,lights:false,flags:false,brand:'#9e2a3b'})
  }
 },
 {
  name:'Mercedes-Benz Stadium',subtitle:'Atlanta · Surveyed petal roof',target:71000,rows:[33,12,29],sport:'American football',shape:'Surveyed',survey:'mercedes',roof:'Surveyed',facade:'Curtain glass',palette:['#a3192e','#262a30'],famous:true,
  customize(p){
   for(const [j,k] of sides.entries()){
    const st=p.stands[k],[t0,t1,t2]=st.tiers
    Object.assign(t0,{depth:.86,rise:.33,elevation:.9,front:.4,rear:2})
    Object.assign(t1,{depth:.86,rise:.48,overhang:2,rear:2})
    Object.assign(t2,{depth:.84,rise:.6,overhang:3,maxRake:37,rear:2})
    st.tiers.forEach(t=>Object.assign(t,{sections:j%2?6:9,spacing:.5,aisle:1.2}))
    st.facade=false;if(j%2)st.suites=false
   }
   p.concourse.height=4
   Object.assign(p.roof,{opening:.45,opacity:.8,color:'#e2e5e8',steel:'#59626c'})
   Object.assign(p.facade,{color:'#cfd4d9',accent:'#a3192e',offset:4,taper:0,metalness:.5,roughness:.3})
   p.structure.style='Exposed steel';p.structure.concrete='#c2c6cb';p.structure.steel='#59626c';p.structure.columns=false
   p.seating.style='Padded';p.seating.pattern.kind='Solid'
   Object.assign(p.suites,{count:32,width:4.2,depth:4.5,height:3.8,location:0})
   Object.assign(p.equipment,{board:'Halo',boardSize:3,ribbon:true,lights:false,signs:false,brand:'#a3192e'})
  }
 },
 {
  name:'Crypto.com Arena',subtitle:'Los Angeles · Surveyed, formerly Staples Center',target:18997,rows:[20,12,15],sport:'Basketball · NBA',shape:'Surveyed',survey:'crypto',roof:'Surveyed',facade:'Curtain glass',palette:['#26272b','#26272b'],famous:true,
  // Three levels of seats: the 100s, the 200s and premier sections straight behind them, and the 300s over three floors of suites.
  customize(p){
   p.layout.floor={length:arena.base.a*2,width:arena.base.b*2,runoff:6.4,oval:false}
   for(const [j,side] of sides.entries()){
    const st=p.stands[side],[t0,t1,t2]=st.tiers
    Object.assign(t0,{name:'100 level',depth:.84,rake:'Sightline',cValue:25,elevation:1.1,front:0,rear:2,portals:0,thickness:.35,sections:j%2?2:5,accessible:3,spaces:20})
    Object.assign(t1,{name:'200 level',depth:.86,rake:'Sightline',cValue:60,maxRake:40,storey:0,thickness:.3,elevation:.25,fascia:.55,front:2,overhang:0,rear:.9,between:true,portalRow:5,sections:j%2?4:5,accessible:0})
    Object.assign(t2,{name:'300 level',depth:.84,rake:'Sightline',cValue:20,maxRake:43,storey:10.1,thickness:.4,elevation:.2,front:arena.deck-(20*.84+2+12*.86),overhang:0,rear:1.5,between:true,portalRow:7,sections:j%2?4:5,accessible:0})
    t1.portals=t1.sections-1;t2.portals=t2.sections-1
    st.tiers.forEach((t,i)=>Object.assign(t,{spacing:[.5385,.588,.527][i],aisle:1.25,portalWidth:2.4,concourse:14}))
    st.facade=false
   }
   p.sport.color='#dcb888'
   p.sport.court={apron:'#f0b32a',lane:'#4f2683',ink:'#4f2683',baseline:'LAKERS',sideline:'LOS ANGELES',centre:'LAKERS'}
   p.sport.event={layout:'Courtside',risers:true,raised:false,catwalk:false,drapes:false,towers:false}
   for(const [k,n] of Object.entries({ne:2,se:1,sw:1,nw:1}))Object.assign(p.corners[k as Corner],{split:[n,3,4],mouth:4.2})
   Object.assign(p.concourse,{height:4.2,width:14,undercroft:true,players:false})
   Object.assign(p.roof,{color:'#c9ced4',steel:'#1d1f22'})
   p.structure.columns=false
   Object.assign(p.facade,{color:'#e3e6e9',accent:'#4c2473',offset:3,taper:0,metalness:.3,roughness:.35})
   p.seating.style='Padded';p.seating.pattern.kind='Solid'
   // 56 suites on A and 62 on B, both open at the west end. C runs all the way round.
   Object.assign(p.suites,{count:56,width:4.4,depth:5.5,height:3,balcony:1.9,seats:12,location:1,corners:true,open:{side:'west',width:61},above:[{count:62,round:false},{count:44,round:true}]})
   Object.assign(p.equipment,{board:'Wraparound',ribbon:true,lights:false,signs:false,brand:'#552583'})
  }
 },
]
export function makePreset(i=0):Project{
 const recipe=templates[i]||templates[0],p=createProject(recipe.name)
 if(recipe.sport)setSport(p,recipe.sport,true)
 const indoor=['Enclosed','Dome','Oculus'].includes(recipe.roof||'')&&!isFieldSport(p.sport.kind)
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
 if(recipe.survey)p.layout.survey=recipe.survey
 if(indoor){p.roof.dome=13;p.suites.count=4;p.suites.width=5;p.roof.depth=8}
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
 p.site.kind='School grounds';p.seating.style='Bench';p.seating.pattern.kind='Rows';p.equipment.ribbon=false
 p.structure.style='Lightweight';p.concourse.food=1;p.concourse.shops=0;p.concourse.restrooms=1;p.concourse.width=5
 for(const side of sides){
 const st=p.stands[side],t=st.tiers[0]
 st.facade=false;st.start=st.end=i===17?0:12
 t.elevation=.6;t.depth=.82;t.rise=.335;t.sections=5;t.rear=2;t.portals=0;t.accessible=1
 }
 }
 if(recipe.board){
 const [board,size,places]=recipe.board
 Object.assign(p.equipment,{board,...size&&{boardSize:size},...places&&{boardPlaces:places}})
 }
 if(houses[i])p.concourse.look={...houses[i]}
 if(tunnelSites[i])p.concourse.tunnel=tunnelSites[i]
 recipe.customize?.(p)
 // A built venue carries its own brief. The others read theirs from the building, so it follows every later change.
 if(recipe.famous)p.interiors=builtBrief(p,recipe.name)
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
 }
 // A new place for the teams' way out takes seats from one stand and gives them back to another, so nothing may be locked.
 if(!sides.some(s=>p.stands[s].locked||p.stands[s].tiers.some(t=>t.locked)))p.concourse.tunnel=choose(tunnelPlaces)
 }
 if(applies('Seating')){
 Object.assign(p.seating.pattern,{primary:palette[0],secondary:palette[1],kind:choose(['Weighted','Bands','Scatter','Gradient','Blocks','Rows'])})
 p.equipment.brand=palette[0]
 }
 if(applies('Architecture')||scope==='Facade'){
 // The rooms inside take up the new architecture, and keep the names they were given.
 if(p.concourse.look)for(const key of [...Object.keys(finishes),'wall','floor','soffit'] as const)delete p.concourse.look[key as keyof LookBrief]
 p.facade.style=choose(facadeStyles);p.facade.angle=choose([0,15,32,48]);p.facade.spacing=choose([1.8,2,2.4,3.1]);p.facade.accent=palette[0]
 }
 if(applies('Architecture')||scope==='Roof'){
 p.roof.kind=choose(['Perimeter','Trussed','Curved','Stand canopy','Membrane','Oculus'] as const);p.roof.depth=choose([9,12,16,20,24]);p.roof.pitch=choose([0,3,6,9])
 }
 if(applies('Environment')){p.site.kind=choose(neighborhoods);p.site.seed=p.seed}
 // The roofs above are open, so a board over the field has to come down to the stands. A design without a board keeps to that.
 const e=p.equipment
 if(e.board!=='None'&&(applies('Architecture')||scope==='Roof'&&isHung(e.board))){
 e.board=choose(['End board','Panorama','Triptych','Portrait pair','Marquee','Traditional'] as const)
 e.boardSize=choose([1,1.25,1.5])
 e.boardPlaces=[...choose([['east'],['west'],['east','west'],['ne','sw'],['ne','se','sw','nw']] as Segment[][])]
 }
}

