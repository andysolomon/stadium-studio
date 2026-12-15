import {z} from 'zod'
import {surveyIds} from '../survey/rings'
import {interiorsSchema} from '../interiors/modules'
import {lookSchema} from '../interiors/look'

// Compiled validators need eval, which the content security policy in public/_headers forbids.
z.config({jitless:true})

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
export const eventLayouts=['Standard','Center bowl','End stage','Center 360°','Half-stadium','Festival GA','Open floor'] as const
export type EventLayout=typeof eventLayouts[number]
export function eventLayoutsFor(kind:Sport):readonly EventLayout[]{
 if(kind==='Concert')return ['End stage','Center 360°','Half-stadium','Festival GA']
 if(['Basketball · NBA','Basketball · FIBA','Tennis','Boxing','Ice hockey'].includes(kind))return ['Center bowl','Half-stadium','Open floor']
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
export const viewNames=['Aerial','Top','Touchline','End line','Field','Lower deck','Upper deck','Entrance','Concourse','Suite','Broadcast','Roof','Elevation','Section'] as const
export type CameraName=typeof viewNames[number]
export const numberRange=(min:number,max:number)=>z.number().min(min).max(max)
const n=numberRange, integer=(a:number,b:number)=>z.int().min(a).max(b), flag=z.boolean(),color=z.string().regex(/^#[a-f0-9]{6}$/i)
const name=z.string().trim().min(1).max(70),raster=z.string().max(2_200_000).regex(/^data:image\/(png|webp|jpeg);base64,[a-z0-9+/=]+$/i)
export const tierSchema=z.object({
 name:name.optional(),rows:integer(1,100),depth:n(.65,1.5),rise:n(.15,1),elevation:n(.2,15),front:n(0,30),rear:n(0,30),overhang:n(0,25),
 thickness:n(.15,2),fascia:n(.2,5),concourse:n(3,25),sections:integer(1,40),aisle:n(.8,4),crossAisle:n(0,6),landing:integer(0,100),portalWidth:n(1.5,8),portalHeight:n(2,6),portals:integer(0,30),portalRow:integer(1,100),
 rake:z.enum(['Manual','Sightline']),cValue:n(0,240),maxRake:n(15,44),eye:n(.8,1.8),
 spacing:n(.4,.8),locked:flag,seatStyle:z.enum(seatStyles).optional(),paint:color.optional(),
 disabledSections:z.array(integer(0,39)).max(40),accessible:integer(0,24),rail:flag,
})
export type Tier=z.infer<typeof tierSchema>
export const standSchema=z.object({
 name,enabled:flag,offset:n(0,30),start:n(0,40),end:n(0,40),tiers:z.array(tierSchema).min(1).max(4),
 roof:flag,roofDepth:n(0,80).nullable(),facade:flag,facadeStyle:z.enum(facadeStyles).nullable(),suites:flag,link:z.enum(['None','Sides','Ends','All']),locked:flag,
})
const cornerSchema=z.object({type:z.enum(cornerTypes),sections:integer(1,12),enabled:flag})
export const patternSchema=z.object({
 kind:z.enum(patternTypes),primary:color,secondary:color,ink:color,text:z.string().max(32),font:z.enum(['Inter','IBM Plex Sans','Newsreader','monospace']),weight:integer(400,900),
 size:n(.2,2),stretch:n(.2,3),track:n(-.12,.4),x:n(-1,1),y:n(-1,1),rotate:n(-180,180),align:z.enum(['Left','Center','Right']),
 fit:z.enum(['Contain','Cover','Stretch','Repeat']),mirror:flag,flip:flag,quantize:flag,frequency:integer(1,40),weighting:n(0,1),scope:z.enum(['Each stand','Panorama']),
 image:raster.optional(),
})
const point=z.tuple([n(-5000,5000),n(-5000,5000),n(-5000,5000)])
export const cameraSchema=z.object({id:name,name,position:point,target:point,fov:n(12,110),orthographic:flag,zoom:n(.01,300)})
export const eventSchema=z.object({
 layout:z.enum(eventLayouts),risers:flag,raised:flag,catwalk:flag,drapes:flag,towers:flag,
})
export type EventConfig=z.infer<typeof eventSchema>
export const floorSchema=z.object({
 length:n(10,280),width:n(10,220),runoff:n(1,40),oval:flag,
})
export type BowlFloor=z.infer<typeof floorSchema>
/** A point on a drawn outline: metres east and south of the pitch centre, and height above the pitch. */
const spot=z.object({e:n(-400,400),s:n(-400,400),h:n(0,200),sharp:flag.optional()})
const outline=z.array(spot).min(4).max(24)
export const openingCovers=['Open','Film','Solid'] as const
export const mirrors=['Off','North and south','East and west'] as const
/** Outlines drawn in the Shape view. `lift` points pull the roof up or down between its edges. */
export const formSchema=z.object({
 front:outline,rim:outline,wall:outline,grade:n(0,40),mirror:z.enum(mirrors),
 roof:z.object({edge:outline,lift:z.array(spot).max(16),opening:z.object({e:n(-150,150),s:n(-150,150),length:n(8,260),width:n(8,260),cover:z.enum(openingCovers)})}),
})
export type Spot=z.infer<typeof spot>
export type Form=z.infer<typeof formSchema>
export const scheme=z.object({
 version:z.literal(1),id:name,name,seed:integer(1,2147483646),sport:z.object({kind:z.enum(Object.keys(sports) as [Sport,...Sport[]]),length:n(4,200),width:n(4,140),color,runoff:n(1,40),stripes:flag,lines:flag,logo:raster.optional(),event:eventSchema.optional()}),
 layout:z.object({shape:z.enum(shapes),radius:n(0,60),target:integer(100,300000),mode:z.enum(['Geometry','Target']),lockSpacing:flag,lockCorners:flag,lockTiers:flag,floor:floorSchema.optional(),survey:z.enum(surveyIds).optional(),form:formSchema.optional()}),
 stands:z.object({north:standSchema,east:standSchema,south:standSchema,west:standSchema}),
 corners:z.object({ne:cornerSchema,se:cornerSchema,sw:cornerSchema,nw:cornerSchema}),
 seating:z.object({style:z.enum(seatStyles),direction:z.enum(['Normal','Center','Blend']),pattern:patternSchema,overrides:z.record(z.string().regex(/^(north|south|east|west|ne|se|sw|nw)(:[0-3](:[0-9]{1,2})?)?$/),patternSchema)}),
 roof:z.object({kind:z.enum(roofTypes),depth:n(0,80),clearance:n(2,40),thickness:n(.1,5),pitch:n(-15,35),trussDepth:n(.5,15),bay:n(2,20),dome:n(5,100),opacity:n(.02,1),opening:n(0,1),color,steel:color}),
 facade:z.object({style:z.enum(facadeStyles),offset:n(.1,24),taper:n(-.2,.3),width:n(.3,12),height:n(1,12),depth:n(.05,4),spacing:n(.3,10),angle:n(-65,65),wave:n(0,10),frequency:integer(1,20),opening:n(.1,.98),color,accent:color,roughness:n(0,1),metalness:n(0,1)}),
 structure:z.object({style:z.enum(frameTypes),bay:n(3,15),concrete:color,steel:color,bracing:flag,columns:flag}),
 concourse:z.object({width:n(3,30),height:n(2.4,12),shops:integer(0,60),restrooms:integer(0,30),food:integer(0,80),circulation:z.enum(['Stairs','Escalators','Ramps','Lifts']),signs:flag,furniture:flag,
 /** Whether the teams have a way of their own out to the field. Left out, they do. */
 players:flag.optional(),
 /** Finishes and names chosen for this design. They come before the ones its architecture suggests. */
 look:lookSchema.optional()}),
 suites:z.object({enabled:flag,count:integer(0,100),width:n(3,26),depth:n(3,16),height:n(3,8),glass:n(.1,1),balcony:n(0,4),seats:integer(0,24),detail:flag,location:integer(0,3)}),
 equipment:z.object({board:z.enum(['None','End board','Corner','Center hung','Cylinder','Halo','Traditional','Freestanding']),ribbon:flag,lights:flag,signs:flag,benches:flag,flags:flag,name:z.string().max(34),brand:color,screen:raster.optional(),sponsor:raster.optional(),logo:raster.optional()}),
 crowd:z.object({enabled:flag,attendance:n(0,1),home:n(0,1),away:n(0,1),intensity:n(0,1),standing:n(0,1),flags:flag,scarves:flag,variation:n(0,1),seed:integer(1,2147483646),detail:z.enum(['Low','Medium','High'])}),
 site:z.object({kind:z.enum(locations),details:flag.default(true),density:n(0,1),scale:n(.4,2),rotation:n(0,360),custom:z.string().max(4000000).optional(),east:n(-720,720).default(0),south:n(-720,720).default(0),seed:integer(1,2147483646)}),
 lighting:z.object({preset:z.enum(lights),exposure:n(.25,2.5),sun:n(0,360),shadows:flag}),
 cameras:z.array(cameraSchema).max(60),hidden:z.array(z.string().max(40)).max(100),
 /** The interior brief. Absent in projects saved before interiors had one; src/interiors/modules.ts supplies the default. */
 interiors:interiorsSchema.optional(),
})
export type Project=z.infer<typeof scheme>
export type Stand=z.infer<typeof standSchema>
export type Pattern=z.infer<typeof patternSchema>
export type SavedCamera=z.infer<typeof cameraSchema>
export type Quality=typeof qualityLevels[number]
export type ViewName=typeof views[number]
export const views=['Model','Shape','Plan','Section','Mosaic'] as const
export const newId=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2)
export function readProject(input:unknown):Project {
 const result=scheme.safeParse(input)
 if (!result.success){
 const issue=result.error.issues[0];throw new Error(`Invalid project at ${issue.path.join('.') || 'root'}. ${issue.message}`)
 }
 const p=result.data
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

