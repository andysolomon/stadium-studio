import {Result,Schema,SchemaIssue} from 'effect'
import {color,flag,integer,list,n,name,oneOf,raster,since,text,type Plain} from './checks'
import {surveyIds} from '../survey/rings'
import {interiorsSchema} from '../interiors/modules'
import {lookSchema} from '../interiors/look'

/** Metres in the model, degrees in user-facing controls. +Y points up. */
export const sides=['north','east','south','west'] as const
export const corners=['ne','se','sw','nw'] as const
export const segments=['north','ne','east','se','south','sw','west','nw'] as const
export type Side=typeof sides[number]
export type Corner=typeof corners[number]
export type Segment=typeof segments[number]
export const labels:Record<string,string>={
 root:'Stadium',pitch:'Playing surface',stands:'Stands',corners:'Corners',north:'North stand',east:'East stand',south:'South stand',west:'West stand',ne:'North-east',se:'South-east',sw:'South-west',nw:'North-west',seats:'Seating',suites:'Hospitality',concourse:'Concourses',structure:'Structure',roof:'Roof',facade:'Facade',equipment:'Equipment',crowd:'Crowd',site:'Environment',lighting:'Lighting',signage:'Branding'
}
/** Centre: the middle of a side stand. Corner: near one end of it. End: behind a goal, a basket or an end zone. Two tunnels: one for each team, either side of the middle. */
export const tunnelPlaces=['Centre','Corner','End','Two tunnels'] as const
export type TunnelPlace=typeof tunnelPlaces[number]
export const layers=['pitch','stands','corners','seats','suites','concourse','structure','roof','facade','equipment','crowd','site','lighting'] as const
export type Layer=typeof layers[number]
export type Target=Layer|Segment|'root'|`${Segment}:${number}`
export const tierKey=(side:Segment,index:number):Target=>`${side}:${index}`
export const isSide=(s:string):s is Side=>sides.some(k=>k===s)
export const isCorner=(s:string):s is Corner=>corners.some(k=>k===s)
export const isSegment=(s:string):s is Segment=>isSide(s)||isCorner(s)
export function targetInfo(t:Target){
 const [root,i]=t.split(':')
 const part=isSegment(root)?root:null
 const side=part?(isSide(part)?part:sides[corners.indexOf(part)]):'north'
 return {part,side,tier:i===undefined?null:Number(i),corner:isCorner(root)?root:null}
}
export function tierLabel(index:number,n:number){
 if(index===0)return n===1?'Main tier':'Lower tier'
 if(index===n-1)return 'Upper tier'
 return n===3?'Middle tier':`Middle tier ${index}`
}
export const sports={
 'Soccer':[105,68],'American football':[109.728,48.768],'Basketball · NBA':[28.65,15.24],'Basketball · FIBA':[28,15],'Ice hockey':[60.96,25.91],'Tennis':[23.77,10.97],'Boxing':[6.1,6.1],'Athletics':[105,68],'Concert':[50,34],'Custom':[95,60]
} as const
export type Sport=keyof typeof sports
export const eventLayouts=['Standard','Center bowl','End stage','Center 360°','Half-stadium','Festival GA','Open floor','Courtside'] as const
export type EventLayout=typeof eventLayouts[number]
export function eventLayoutsFor(kind:Sport):readonly EventLayout[]{
 if(kind==='Concert')return ['End stage','Center 360°','Half-stadium','Festival GA']
 if(kind==='Basketball · NBA'||kind==='Basketball · FIBA')return ['Center bowl','Courtside','Half-stadium','Open floor']
 if(['Tennis','Boxing','Ice hockey'].includes(kind))return ['Center bowl','Half-stadium','Open floor']
 return ['Standard']
}
export const isFieldSport=(kind:Sport)=>['Soccer','American football','Athletics','Custom'].includes(kind)
export const shapes=['Rounded rectangle','Four stands','Oval','Ellipse','Horseshoe','U-shaped','Open end','Octagonal','Asymmetric','Custom','Surveyed','Freeform'] as const
export const cornerTypes=['Rounded','Open','Diagonal','Square','Reduced','Suite tower','Scoreboard','Entrance','Support'] as const
export const roofTypes=['None','Stand canopy','Flat cantilever','Perimeter','Curved','Trussed','Cable','Enclosed','Dome','Retractable','Membrane','Oculus','Surveyed','Freeform'] as const
export const facadeStyles=['Open concrete','Curtain glass','Vertical fins','Perforated','Wave','Masonry','Steel frame','Luminous shell'] as const
export const frameTypes=['Reinforced concrete','Exposed steel','Hybrid','Heavy frame','Lightweight'] as const
export const seatStyles=['Bucket','Folding','Padded','Club','Bench','Terrace'] as const
export const patternTypes=['Solid','Rows','Sections','Checker','Bands','Vertical','Diagonal','Scatter','Weighted','Gradient','Blocks','Radial','Lettering','Image'] as const
/** Scoreboards that hang over the middle of the field, and so need a roof there. */
export const hungBoards=['Center hung','Tapered','Octagon','Cylinder','Stacked','Wraparound','Twin screens','Halo','Oval ring'] as const
/** Scoreboards that stand at, or hang in front of, the stands and corners chosen for them. */
export const standBoards=['End board','Panorama','Triptych','Portrait pair','Marquee','Traditional','Corner','Freestanding'] as const
export const boardTypes=['None',...hungBoards,...standBoards] as const
export type Board=typeof boardTypes[number]
export const isHung=(k:Board)=>hungBoards.some(b=>b===k)
/** Where a scoreboard stands when its design does not say. */
export const boardPlaces=(e:{board:Board;boardPlaces?:readonly Segment[]}):readonly Segment[]=>e.boardPlaces??[e.board==='Corner'?'ne':'east']
export const boardSizes=[.5,3] as const
export const cityNames=['Miami','New York','Atlanta','Los Angeles','Seattle'] as const
export const neighborhoods=['Studio','School grounds','Neighborhood','Intersection','Meadow','Plaza','Suburban','Campus','Downtown','Waterfront','Parkland','Industrial'] as const
export const locations=[...neighborhoods,...cityNames,'Custom map'] as const
export type Location=typeof locations[number]
export const cityLocation=(name:Location):name is typeof cityNames[number]=>cityNames.some(n=>n===name)
export const lights=['Studio','Daylight','Overcast','Golden hour','Sunset','Night','Arena','Gallery'] as const
export const qualityLevels=['Auto','Draft','Standard','Fine'] as const
export const visualModes=['Realistic','White model','Clay','Wireframe','Structure','Capacity','Sightlines','Material ID','Transparent','Cutaway'] as const
export type VisualMode=typeof visualModes[number]
export const projections=['Perspective','Orthographic'] as const
export const viewNames=['Aerial','Top','Touchline','End line','Field','Lower deck','Upper deck','Entrance','Entrance hall','Concourse','Players’ tunnel','Suite','Broadcast','Roof','Elevation','Section'] as const
export type CameraName=typeof viewNames[number]
export const tierSchema=Schema.Struct({
 name:Schema.optional(name),rows:integer(1,100),depth:n(.65,1.5),rise:n(.15,1),elevation:n(.2,15),front:n(0,30),rear:n(0,30),overhang:n(0,25),
 thickness:n(.15,2),fascia:n(.2,5),concourse:n(3,25),sections:integer(1,40),aisle:n(.8,4),crossAisle:n(0,6),landing:integer(0,100),portalWidth:n(1.5,8),portalHeight:n(2,6),portals:integer(0,30),portalRow:integer(1,100),
 rake:oneOf(['Manual','Sightline']),cValue:n(0,240),maxRake:n(15,44),eye:n(.8,1.8),
 spacing:n(.4,.8),locked:flag,seatStyle:Schema.optional(oneOf(seatStyles)),paint:Schema.optional(color),
 disabledSections:list(integer(0,39),40),accessible:integer(0,24),rail:flag,
 /** Height left under this tier for the floors behind the one below it. Left out, that is one concourse. None at all sets the tier straight behind the landing of the one below, and its tunnels then come out on that landing. */
 storey:Schema.optional(n(0,20)),
 /** The tunnels come out at the aisles between the sections, and in the corners too, rather than in the middle of a section. */
 between:Schema.optional(flag),
 /** The row that holds the wheelchair spaces. Left out, they are in the front row. */
 spaces:Schema.optional(integer(1,100)),
})
export type Tier=Plain<typeof tierSchema>
export const standSchema=Schema.Struct({
 name,enabled:flag,offset:n(0,30),start:n(0,40),end:n(0,40),tiers:list(tierSchema,4,1),
 roof:flag,roofDepth:Schema.NullOr(n(0,80)),facade:flag,facadeStyle:Schema.NullOr(oneOf(facadeStyles)),suites:flag,link:oneOf(['None','Sides','Ends','All']),locked:flag,
})
const cornerSchema=Schema.Struct({type:oneOf(cornerTypes),sections:integer(1,12),enabled:flag,
 /** Sections of each tier, from the lowest, where they are not all divided alike. */
 split:Schema.optional(list(integer(1,12),4)),
 /** Width of a way out to the floor through the front rows here, in metres, where there is a back of house under them. */
 mouth:Schema.optional(n(2,8))})
export const patternSchema=Schema.Struct({
 kind:oneOf(patternTypes),primary:color,secondary:color,ink:color,text:text(32),font:oneOf(['Inter','IBM Plex Sans','Newsreader','monospace']),weight:integer(400,900),
 size:n(.2,2),stretch:n(.2,3),track:n(-.12,.4),x:n(-1,1),y:n(-1,1),rotate:n(-180,180),align:oneOf(['Left','Center','Right']),
 fit:oneOf(['Contain','Cover','Stretch','Repeat']),mirror:flag,flip:flag,quantize:flag,frequency:integer(1,40),weighting:n(0,1),scope:oneOf(['Each stand','Panorama']),
 image:Schema.optional(raster),
})
const point=Schema.Tuple([n(-5000,5000),n(-5000,5000),n(-5000,5000)])
export const cameraSchema=Schema.Struct({id:name,name,position:point,target:point,fov:n(12,110),orthographic:flag,zoom:n(.01,300)})
export const eventSchema=Schema.Struct({
 layout:oneOf(eventLayouts),risers:flag,raised:flag,catwalk:flag,drapes:flag,towers:flag,
})
export type EventConfig=Plain<typeof eventSchema>
export const floorSchema=Schema.Struct({
 length:n(10,280),width:n(10,220),runoff:n(1,40),oval:flag,
})
export type BowlFloor=Plain<typeof floorSchema>
/** A point on a drawn outline: metres east and south of the pitch centre, and height above the pitch. */
const spot=Schema.Struct({e:n(-400,400),s:n(-400,400),h:n(0,200),sharp:Schema.optional(flag)})
const outline=list(spot,24,4)
export const openingCovers=['Open','Film','Solid'] as const
export const mirrors=['Off','North and south','East and west'] as const
/** Outlines drawn in the Shape view. `lift` points pull the roof up or down between its edges. */
export const formSchema=Schema.Struct({
 front:outline,rim:outline,wall:outline,grade:n(0,40),mirror:oneOf(mirrors),
 roof:Schema.Struct({edge:outline,lift:list(spot,16),opening:Schema.Struct({e:n(-150,150),s:n(-150,150),length:n(8,260),width:n(8,260),cover:oneOf(openingCovers)})}),
})
export type Spot=Plain<typeof spot>
export type Form=Plain<typeof formSchema>
export const scheme=Schema.Struct({
 version:Schema.Literal(1),id:name,name,seed:integer(1,2147483646),sport:Schema.Struct({
 /** Colours and lettering painted on a basketball court. Left out, it takes the venue's colour. */
 court:Schema.optional(Schema.Struct({apron:color,lane:color,ink:color,baseline:text(24),sideline:text(24),centre:text(16)})),
 kind:oneOf(Object.keys(sports) as Sport[]),length:n(4,200),width:n(4,140),color,runoff:n(1,40),stripes:flag,lines:flag,logo:Schema.optional(raster),event:Schema.optional(eventSchema)}),
 layout:Schema.Struct({shape:oneOf(shapes),radius:n(0,60),target:integer(100,300000),mode:oneOf(['Geometry','Target']),lockSpacing:flag,lockCorners:flag,lockTiers:flag,floor:Schema.optional(floorSchema),survey:Schema.optional(oneOf(surveyIds)),form:Schema.optional(formSchema)}),
 stands:Schema.Struct({north:standSchema,east:standSchema,south:standSchema,west:standSchema}),
 corners:Schema.Struct({ne:cornerSchema,se:cornerSchema,sw:cornerSchema,nw:cornerSchema}),
 seating:Schema.Struct({style:oneOf(seatStyles),direction:oneOf(['Normal','Center','Blend']),pattern:patternSchema,overrides:Schema.Record(Schema.String,patternSchema).check(Schema.isPropertyNames(Schema.String.check(Schema.isPattern(/^(north|south|east|west|ne|se|sw|nw)(:[0-3](:[0-9]{1,2})?)?$/)),{message:'Expected the names of stands, tiers or sections.'}))}),
 roof:Schema.Struct({kind:oneOf(roofTypes),depth:n(0,80),clearance:n(2,40),thickness:n(.1,5),pitch:n(-15,35),trussDepth:n(.5,15),bay:n(2,20),dome:n(5,100),opacity:n(.02,1),opening:n(0,1),color,steel:color}),
 facade:Schema.Struct({style:oneOf(facadeStyles),offset:n(.1,24),taper:n(-.2,.3),width:n(.3,12),height:n(1,12),depth:n(.05,4),spacing:n(.3,10),angle:n(-65,65),wave:n(0,10),frequency:integer(1,20),opening:n(.1,.98),color,accent:color,roughness:n(0,1),metalness:n(0,1)}),
 structure:Schema.Struct({style:oneOf(frameTypes),bay:n(3,15),concrete:color,steel:color,bracing:flag,columns:flag}),
 concourse:Schema.Struct({width:n(3,30),height:n(2.4,12),shops:integer(0,60),restrooms:integer(0,30),food:integer(0,80),circulation:oneOf(['Stairs','Escalators','Ramps','Lifts']),signs:flag,furniture:flag,
 /** Whether the teams have a way of their own out to the field. Left out, they do. */
 players:Schema.optional(flag),
 /** The floor at the level of the field is a back of house of its own, under the lowest tier, in place of a concourse. src/engine/undercroft.ts lays it out. */
 undercroft:Schema.optional(flag),
 /** Where that way comes out. Left out, in the middle of a side. */
 tunnel:Schema.optional(oneOf(tunnelPlaces)),
 /** Finishes and names chosen for this design. They come before the ones its architecture suggests. */
 look:Schema.optional(lookSchema)}),
 suites:Schema.Struct({enabled:flag,count:integer(0,100),width:n(3,26),depth:n(3,16),height:n(3,8),glass:n(.1,1),balcony:n(0,4),seats:integer(0,24),detail:flag,location:integer(0,3),
 /** Suites run on round the corners. */
 corners:Schema.optional(flag),
 /** A stretch of the bowl left without suites, by its length in metres about the middle of one stand. */
 open:Schema.optional(Schema.Struct({side:oneOf(sides),width:n(1,200)})),
 /** Further floors of suites straight over the first, from the lowest. One that is `round` closes the stretch left open below it. */
 above:Schema.optional(list(Schema.Struct({count:integer(0,100),round:flag}),3))}),
 equipment:Schema.Struct({board:oneOf(boardTypes),boardSize:Schema.optional(n(...boardSizes)),boardPlaces:Schema.optional(list(oneOf(segments),8,1)),ribbon:flag,lights:flag,signs:flag,benches:flag,flags:flag,name:text(34),brand:color,screen:Schema.optional(raster),sponsor:Schema.optional(raster),logo:Schema.optional(raster)}),
 crowd:Schema.Struct({enabled:flag,attendance:n(0,1),home:n(0,1),away:n(0,1),intensity:n(0,1),standing:n(0,1),flags:flag,scarves:flag,variation:n(0,1),seed:integer(1,2147483646),detail:oneOf(['Low','Medium','High'])}),
 site:Schema.Struct({kind:oneOf(locations),details:since(flag,true),density:n(0,1),scale:n(.4,2),rotation:n(0,360),custom:Schema.optional(text(4000000)),east:since(n(-720,720),0),south:since(n(-720,720),0),seed:integer(1,2147483646)}),
 lighting:Schema.Struct({preset:oneOf(lights),exposure:n(.25,2.5),sun:n(0,360),shadows:flag}),
 cameras:list(cameraSchema,60),hidden:list(text(40),100),
 /** The interior brief. Absent in projects saved before interiors had one; src/interiors/modules.ts supplies the default. */
 interiors:Schema.optional(interiorsSchema),
})
export type Project=Plain<typeof scheme>
export type Stand=Plain<typeof standSchema>
export type Pattern=Plain<typeof patternSchema>
export type SavedCamera=Plain<typeof cameraSchema>
export type Quality=typeof qualityLevels[number]
export type ViewName=typeof views[number]
export const views=['Model','Shape','Plan','Section','Mosaic'] as const
export const newId=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2)
const decode=Schema.decodeUnknownResult(scheme),explain=SchemaIssue.makeFormatterStandardSchemaV1({leafHook:issue=>issue._tag==='MissingKey'?'It is missing.':SchemaIssue.defaultLeafHook(issue)})
export function readProject(input:unknown):Project {
 const result=decode(input)
 if(Result.isFailure(result)){
 const {path=[],message}=explain(result.failure.issue).issues[0]
 throw new Error(`Invalid project at ${path.join('.')||'root'}. ${message}`)
 }
 const p=result.success as Project
 if(!sides.some(s=>p.stands[s].enabled))throw new Error('Enable at least one stand.')
 if(Object.keys(p.seating.overrides).length>220)throw new Error('Too many individual seating designs.')
 return p
}
export const scopedName=(p:Project,t:Target):string=>{
 if(t==='root')return p.name
 const {side,tier,part}=targetInfo(t)
 if(tier!==null){const a=p.stands[side].tiers;return a[tier]?.name||tierLabel(tier,a.length)}
 return part&&isSide(part)?p.stands[part].name:labels[t]||t
}
export const patternFor=(p:Project,part:Segment,index:number,section?:number)=>{
 const {overrides,pattern}=p.seating
 return (section!==undefined&&overrides[`${part}:${index}:${section}`])||overrides[tierKey(part,index)]||overrides[part]||pattern
}
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max))
export function randomAt(seed:number,x:number){
 let v=(seed+Math.imul(x,374761393))|0;v=Math.imul(v^(v>>>16),0x7feb352d);v=Math.imul(v^(v>>>15),0x846ca68b);return ((v^(v>>>16))>>>0)/4294967296
}

