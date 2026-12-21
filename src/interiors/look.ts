/**
 * What a venue's interiors look like: the finishes of its concourses, how they are walled and roofed, what its rooms are
 * called and the places a visitor knows it by. A brief may fix any of it. What it leaves out follows the tradition the
 * venue belongs to and its own colour.
 */
import {z} from 'zod'

z.config({jitless:true})
const color=z.string().regex(/^#[a-f0-9]{6}$/i),name=z.string().min(1).max(28)
/**
 * Exposed: the slab above with ducts, trays and hung lights. Finished: a light ceiling with the lights set in. Open: as
 * Exposed, but the highest concourse of each stand is open to the sky or to a roof far above. Baffles: a dark soffit
 * behind a run of hung fins. Vaulted: a shallow vault from wall to wall. Panels: acoustic rafts hung under the slab.
 */
export const ceilings=['Exposed','Finished','Open','Baffles','Vaulted','Panels'] as const
/** Painted: a painted wall with a dado in the venue's colour. Concrete: the structure left bare. Open: no outer wall, only a guard, where the concourse is open to the air. The rest are facings: brick, glazed tile, timber slats and ribbed metal sheet. */
export const wallings=['Painted','Concrete','Open','Brick','Tile','Timber','Metal'] as const
/** Concrete: sealed, with a saw cut every few metres. Polished: the same ground smooth, cut wider apart. Terrazzo: tiles between metal strips. Paving: small units laid outdoors. Checker: two tones of tile. Timber: boards. Lanes: a running track down the middle of the route. Route: a painted band with arrows that leads along it. */
export const floorings=['Concrete','Polished','Terrazzo','Paving','Checker','Timber','Lanes','Route'] as const
/** Linear: a line of battens. Pendants: shades on cords. Rings: hoops of light. Zigzag: battens set at an angle to each other. Bulkheads: round lamps on the walls. */
export const lampings=['Linear','Pendants','Rings','Zigzag','Bulkheads'] as const
/** What marks each structural bay of a concourse. Portals: a post each side and a beam over. Arches: the same, rounded. Fins: thin blades on the walls. Struts: inclined steel props. */
export const ribbings=['None','Portals','Arches','Fins','Struts'] as const
/**
 * How the passages from the concourse to the seats are built. Precast: concrete panels and a steel handrail. Arched: a barrel vault.
 * Canted: walls that lean in, edged with light. Hoops: a dark lining with rings of light. Timber: slats over walls and
 * ceiling. Tiled: glazed tile with a coved ceiling. Steel: frames and ribbed sheet with the services on show. Mural: the
 * venue's graphics from floor to ceiling.
 */
export const tunnelings=['Precast','Arched','Canted','Hoops','Timber','Tiled','Steel','Mural'] as const
/** How the stairs are built. Concrete: solid flights between steel posts. Core: flights in a walled shaft with a painted spine. Steel: open treads on channels. Glass: timber treads and glass sides. Curved: round landings behind solid parapets. Brick: a brick shaft with arched openings and iron rails. */
export const stairings=['Concrete','Core','Steel','Glass','Curved','Brick'] as const
/** How clubs, lounges and suites are furnished. Classic: panelling and leather. Modern: pale and plain. Loft: brick, steel and factory lamps. Coastal: white boards, rattan and blue. */
export const clubbings=['Classic','Modern','Loft','Coastal'] as const
/** What hangs on a blank wall. Brand: the venue's name and promotions. Street art: murals the height of the wall. Art: framed works. */
export const graphics=['Brand','Street art','Art'] as const
/** How the ways in are named on their signs. Plain names none of them. */
export const gateNames=['Plain','Compass','Numbers','Letters'] as const
/** Hundreds: the level's hundred, then the place round the bowl. Plain: one run of numbers round each level. */
export const numberings=['Hundreds','Plain'] as const
export const placeKinds=['bar','club','shop','food','museum','dressing','press'] as const
/** Pub: brick and oak, as a London pub. Taproom: steel tanks and neon. Kegs: a wall of kegs behind the bar. Yard lines: the floor in front marked out as a pitch. */
export const placeStyles=['Pub','Taproom','Kegs','Yard lines','Market','Carvery'] as const
/** The parts of a look that are finishes, and not names or places. */
export const finishes={ceiling:ceilings,walls:wallings,flooring:floorings,graphics,lamps:lampings,ribs:ribbings,tunnels:tunnelings,stairs:stairings,lounge:clubbings} as const
export type Finishing=keyof typeof finishes
/** Stands and corners, as the project names them. Kept here so the project's own schema can hold a look. */
const parts=['north','ne','east','se','south','sw','west','nw'] as const
/**
 * A named place a visitor would know the venue by: what kind of room it is, the stand or corner and the level it is on,
 * and its size in that room's own unit (metres of counter, guests, square metres, points of sale). `at` is how far
 * along the stand it stands, as a fraction.
 */
export const placeSchema=z.object({name,kind:z.enum(placeKinds),stand:z.enum(parts),level:z.int().min(0).max(3),units:z.number().min(1).max(5000),at:z.number().min(0).max(1).optional(),style:z.enum(placeStyles).optional()})
export type Place=z.infer<typeof placeSchema>
export const lookSchema=z.object({
 floor:color,inlay:color,wall:color,dado:color,soffit:color,accent:color,second:color,sign:color,counter:color,
 /** The colour of lettering in clubs and lounges, where it differs from the rest. */
 premium:color,
 ceiling:z.enum(ceilings),walls:z.enum(wallings),flooring:z.enum(floorings),graphics:z.enum(graphics),
 lamps:z.enum(lampings),ribs:z.enum(ribbings),tunnels:z.enum(tunnelings),stairs:z.enum(stairings),lounge:z.enum(clubbings),
 gates:z.enum(gateNames),gateWord:name,section:name,numbering:z.enum(numberings),
 /** A letter before the number on each level's signs, from the ground up. */
 prefixes:z.array(z.string().max(2)).max(4),
 stands:z.array(name).min(1).max(16),bars:z.array(name).min(1).max(8),shop:name,club:name,
 /** Food cooked in view behind glass, not behind a partition. */
 kitchens:z.boolean(),
 /** How high the main concourse is from floor to ceiling, in metres, where the building leaves it that much. Left out, a concourse is twice the height of its rooms. */
 height:z.number().min(2.4).max(14),
 /** The main concourse stands at the top of the lowest tier and looks over its back row into the bowl, with no wall and no tunnels between. */
 overlook:z.boolean(),
 menu:z.array(z.tuple([name,z.string().max(6)])).min(4).max(12),
 places:z.array(placeSchema).max(24),
}).partial()
export type LookBrief=z.infer<typeof lookSchema>
/** Words on the signs that differ between an American venue and one anywhere else. */
export type Words={toilets:string;women:string;men:string;lifts:string;section:string;firstAid:string;exit:string;guest:string;stairs:string;accessible:string;staff:string;gate:string;day:string;menu:[string,string][];currency:string
 /** What is written over the doors on the players' side. */
 teams:{way:string;home:string;away:string;officials:string}}
export type Look=Required<Omit<LookBrief,'places'|'section'|'gateWord'|'menu'|'height'>>&{places:Place[];words:Words;height?:number}

const american:Words={toilets:'RESTROOMS',women:'WOMEN',men:'MEN',lifts:'ELEVATORS',section:'SECTION',firstAid:'FIRST AID',exit:'EXIT',guest:'GUEST SERVICES',stairs:'STAIRS',accessible:'ACCESSIBLE',staff:'STAFF ONLY',gate:'GATE',day:'GAME DAY',currency:'$',teams:{way:'TEAMS ONLY',home:'HOME TEAM',away:'VISITING TEAM',officials:'OFFICIALS'},
 menu:[['HOT DOG','7'],['CHEESEBURGER','12'],['CHICKEN TENDERS','13'],['NACHOS','9'],['FRIES','6'],['PRETZEL','7'],['POPCORN','6'],['SODA','6'],['WATER','5'],['DRAFT BEER','13']]}
const european:Words={toilets:'TOILETS',women:'WOMEN',men:'MEN',lifts:'LIFTS',section:'BLOCK',firstAid:'FIRST AID',exit:'EXIT',guest:'INFORMATION',stairs:'STAIRS',accessible:'ACCESSIBLE',staff:'STAFF ONLY',gate:'ENTRANCE',day:'MATCH DAY',currency:'£',teams:{way:'PLAYERS ONLY',home:'HOME TEAM',away:'AWAY TEAM',officials:'MATCH OFFICIALS'},
 menu:[['STEAK PIE','5'],['FISH & CHIPS','11'],['BURGER','9'],['CHIPS','4'],['SAUSAGE ROLL','5'],['HOT DOG','7'],['COFFEE','3'],['TEA','3'],['SOFT DRINK','3'],['PINT','6']]}
const names={
 american:{stands:['GRILL','PIZZA','TACOS','BBQ','CHICKEN','HOT DOGS','NACHOS','BURGERS'],bars:['CRAFT BEER','BAR','COCKTAILS','DRAFT HOUSE'],shop:'TEAM STORE',club:'CLUB'},
 european:{stands:['PIES','FISH & CHIPS','BURGERS','PIZZA','HOT DOGS','CHICKEN','STREET FOOD','COFFEE'],bars:['BAR','CRAFT BEER','REAL ALE','TAP ROOM'],shop:'CLUB SHOP',club:'LOUNGE'},
}
const channel=(hex:string,i:number)=>parseInt(hex.slice(1+2*i,3+2*i),16)
const mixed=(a:string,b:string,t:number)=>'#'+[0,1,2].map(i=>Math.round(channel(a,i)*(1-t)+channel(b,i)*t).toString(16).padStart(2,'0')).join('')
const light=(hex:string)=>(.299*channel(hex,0)+.587*channel(hex,1)+.114*channel(hex,2))/255
/** The usual colour of a facing. */
export const facings:Partial<Record<typeof wallings[number],string>>={Brick:'#a5634a',Tile:'#e6e8e4',Timber:'#b98d5f',Metal:'#a9b0b4'}
/** The look of a venue's interiors, with everything its brief leaves out filled in. */
export function lookFor(american_:boolean,brand:string,given:LookBrief={}):Look{
 const n=american_?names.american:names.european,w=american_?american:european
 // A brand colour too pale to carry white lettering is darkened for signs and fascias.
 const accent=given.accent??(light(brand)>.62?mixed(brand,'#1b2126',.45):brand),bare=given.walls==='Concrete',facing=given.walls&&facings[given.walls]
 const {section,gateWord,menu,places,...rest}=given
 return{
  floor:'#b4b2ab',inlay:'#6f7275',wall:facing??(bare?'#b9b7b0':'#dcd9d1'),dado:mixed(accent,'#2a2d30',.35),soffit:'#8f918e',accent,second:mixed(accent,'#f3efe6',.82),sign:'#1c2226',counter:'#b9a48a',premium:'#f4f1e8',
  ceiling:'Exposed',walls:'Painted',flooring:'Concrete',graphics:'Brand',lamps:'Linear',ribs:'None',tunnels:'Precast',stairs:'Concrete',lounge:'Modern',gates:'Plain',numbering:'Hundreds',prefixes:[],kitchens:false,overlook:false,...n,...rest,
  places:places??[],words:{...w,section:section??w.section,gate:gateWord??w.gate,menu:menu??w.menu},
 }
}
