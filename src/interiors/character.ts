/**
 * What the interiors of the seven surveyed venues are like: their finishes, the names on their signs and the rooms each
 * is known for. Read from docs/research/interiors/character-a.json and character-b.json, which give a source and a
 * quotation for every fact.
 *
 * Three things are not as the sources give them. Sponsors' names are left off rooms and stands, and a stand is named
 * for what it sells, not for the business that runs it. Colours the research marks as estimates are estimates here.
 * And where no source says which side of the building a room is on, that is said beside it.
 *
 * `lamps`, `ribs`, `tunnels`, `stairs`, `lounge`, `entrance` and `passage` are not in the research either. They are chosen
 * here to go with what is. That Tottenham's teams walk past a club behind glass is well known, and has no source here yet.
 */
import type {Project} from '../model/project'
import type {SurveyId} from '../survey/rings'
import {suited} from './houses'
import type {LookBrief,Place} from './look'

/** The same room at each of the four corners. */
const corners=(name:string,kind:Place['kind'],level:number,units:number):Place[]=>(['ne','se','sw','nw'] as const).map(stand=>({name,kind,stand,level,units}))
export const character:Partial<Record<SurveyId,LookBrief>>={
 // The 1972 concrete frame left bare, the club's red and gold, an upper concourse open to the weather, and a collection
 // of regional art on the walls. The 200 level is a ring of clubs named for the club's history.
 arrowhead:{
  lamps:'Linear',ribs:'Portals',tunnels:'Precast',stairs:'Concrete',lounge:'Classic',entrance:'Inflatable arch',passage:'Concrete',flooring:'Concrete',
  accent:'#e31837',second:'#ffb81c',walls:'Concrete',wall:'#a8a7a2',soffit:'#9a9994',graphics:'Art',ceiling:'Open',
  stands:['BBQ ALLEY','BAR-B-Q','GRAB & GO','CANTINA','HOT DOGS','BURGERS','NACHOS','PIZZA'],bars:['BAR','FAN ZONE','CRAFT BEER'],shop:'PRO SHOP',club:'CLUB LEVEL',
  places:[
   {name:'Hall of Honor',kind:'museum',stand:'south',level:0,units:2200},
   {name:'Kingdom Club',kind:'club',stand:'south',level:0,units:200,at:.88},
   {name:"Founder's Club",kind:'club',stand:'north',level:0,units:440},
   {name:'North Club',kind:'club',stand:'north',level:1,units:1200},
   {name:'Tower Club',kind:'club',stand:'south',level:1,units:750},
   {name:'Foolish Club',kind:'club',stand:'east',level:1,units:450},
   {name:'The Huddle',kind:'club',stand:'nw',level:1,units:80},
  ],
 },
 // Open-air concourses whose walls carry nineteen street-art murals, some two storeys tall. Gates named by compass
 // point, clubs along both sidelines, and at every corner a terrace below, a club between and a party terrace above.
 hardrock:{
  lamps:'Zigzag',ribs:'None',tunnels:'Mural',stairs:'Curved',lounge:'Coastal',entrance:'Padded chute',passage:'Painted',ceiling:'Exposed',walls:'Painted',flooring:'Polished',
  accent:'#008e97',second:'#fc4c02',graphics:'Street art',soffit:'#a5a6a2',gates:'Compass',
  stands:['CUBAN','CREOLE','BBQ','SEAFOOD','DONUTS','BURGERS','CHICKEN','PASTRIES'],bars:['TAPROOM','CRAFT BEER','BAR'],shop:'TEAM STORE',club:'CLUB LEVEL',
  places:[
   {name:'The Nine',kind:'club',stand:'south',level:0,units:300},
   {name:'72 Club',kind:'club',stand:'south',level:0,units:200,at:.22},
   {name:'North Sideline Club',kind:'club',stand:'north',level:0,units:300},
   ...corners('Corner Terrace','bar',0,18),...corners('Corner Club','club',1,200),...corners('Party Terrace','bar',2,24),
  ],
 },
 // Raw and reclaimed: polished concrete with the old ground's aggregate in it, bare concrete walls, oak bar tops, and
 // white lettering on navy. Pubs named for local buildings, and one bar the length of the goal line.
 tottenham:{
  lamps:'Pendants',ribs:'None',tunnels:'Precast',stairs:'Concrete',lounge:'Loft',entrance:'Glass sides',passage:'Club',ceiling:'Exposed',
  accent:'#132257',sign:'#132257',second:'#f4f1e8',premium:'#b48a52',walls:'Concrete',wall:'#b3b1ab',floor:'#a9a9a4',flooring:'Polished',soffit:'#8d8e8b',counter:'#b08a5b',gates:'Numbers',
  stands:['TOUCHLINE GRILL','CHICKEN HOUSE','BAGEL BAR','PIZZA','STREET FOOD','PIES'],bars:['TAP INN'],shop:'SPURS SHOP',club:'LOUNGE',
  places:[
   {name:'Goal Line Bar',kind:'bar',stand:'south',level:0,units:65},
   {name:'The Market Place',kind:'food',stand:'south',level:0,units:10},
   // In the south-east corner of the real building, which is not a corner this model gives rooms to.
   {name:'Taproom',kind:'bar',stand:'south',level:0,units:12,at:.94,style:'Taproom'},
   {name:'The Shelf',kind:'bar',stand:'east',level:0,units:18,at:.35,style:'Pub'},
   {name:'The White Hart',kind:'bar',stand:'east',level:0,units:18,at:.65,style:'Pub'},
   {name:'The Dispensary',kind:'bar',stand:'west',level:0,units:18,style:'Pub'},
   {name:'The H Club',kind:'club',stand:'west',level:1,units:400},
  ],
 },
 // No enclosing walls: every concourse is open to the air under the canopy. A building kept neutral for the two teams
 // that share it, with stands named after Los Angeles streets that cook over fire in view.
 sofi:{
  lamps:'Rings',ribs:'None',tunnels:'Timber',stairs:'Glass',lounge:'Coastal',entrance:'Flush arch',passage:'Panelled',flooring:'Concrete',
  overlook:true,
  accent:'#2b3238',second:'#c9cccf',walls:'Open',wall:'#b5b3ad',ceiling:'Open',soffit:'#b0b1ae',kitchens:true,gates:'Numbers',gateWord:'ENTRY',
  stands:['FAIRFAX','OLVERA STREET','SAN VICENTE','SAWTELLE'],bars:['WHISKEY BAR','CHAMPAGNE BAR','TEQUILA BAR','WINE BAR'],shop:'EQUIPMENT ROOM',club:'CLUB',
  places:[
   // The club ring runs all the way round its level. Which quadrant is which is not sourced.
   {name:'Executive Club',kind:'club',stand:'west',level:1,units:1500},{name:'Executive Club',kind:'club',stand:'east',level:1,units:1500},
   {name:'Beach House',kind:'club',stand:'sw',level:2,units:400},
   {name:'The Equipment Room',kind:'shop',stand:'south',level:2,units:650},
  ],
 },
 // One open-air ring at ground level outside the 1922 concrete bowl. Lettered gates, numbered tunnels to the seats,
 // and the green and rose red of its sign.
 rosebowl:{
  lamps:'Bulkheads',ribs:'None',tunnels:'Arched',stairs:'Concrete',lounge:'Classic',entrance:'Field gate',passage:'Heritage',
  accent:'#00703c',second:'#c8102e',walls:'Concrete',wall:'#c9c3b6',floor:'#bdb6a8',flooring:'Paving',ceiling:'Open',soffit:'#b3ad9f',
  section:'TUNNEL',numbering:'Plain',gates:'Letters',shop:'SOUVENIRS',club:'LOUNGE',
  places:[
   {name:'Field Club',kind:'club',stand:'south',level:0,units:900},
   {name:'Loge Lounge',kind:'club',stand:'west',level:0,units:192},
  ],
 },
 // The club's red on black, a collection of art on the walls, numbered gates, and prices kept low. Its upper south
 // concourse is marked out as a football field a hundred yards long, with a bar in each red zone.
 mercedes:{
  lamps:'Linear',ribs:'Struts',tunnels:'Hoops',stairs:'Core',lounge:'Modern',entrance:'Inflatable arch',passage:'Screens',ceiling:'Exposed',walls:'Painted',flooring:'Polished',
  overlook:true,
  accent:'#a71930',second:'#a5acaf',sign:'#101214',graphics:'Art',soffit:'#5d6164',gates:'Numbers',
  stands:['PIT BBQ','PIZZA','CHICKEN','BURGERS','ICE CREAM','DOUGHNUTS','POPCORN','HOT DOGS'],bars:['BAR','CRAFT BEER'],shop:'TEAM STORE',club:'CLUB',
  // The research gives the two-dollar soft drink. The rest is the menu as announced when the building opened in 2017, from memory, and is not in the research file.
  menu:[['HOT DOG','2'],['PRETZEL','2'],['POPCORN','2'],['SODA','2'],['WATER','2'],['PIZZA SLICE','3'],['NACHOS','3'],['WAFFLE FRIES','3'],['CHEESEBURGER','5'],['DRAFT BEER','5']],
  places:[
   // On the 100 concourse. Which side is not sourced.
   {name:'Biergarten',kind:'bar',stand:'north',level:0,units:30,style:'Kegs'},
   {name:'100 Yard Club',kind:'food',stand:'south',level:2,units:12,style:'Yard lines'},
   {name:'Red Zone Bar',kind:'bar',stand:'south',level:2,units:12,at:.06},{name:'Red Zone Bar',kind:'bar',stand:'south',level:2,units:12,at:.94},
  ],
 },
 // Terrazzo underfoot and a finished ceiling. Aisles are lettered M on the main concourse and U on the upper one. The
 // gold is the tenant's, not the building's.
 crypto:{
  lamps:'Linear',ribs:'None',tunnels:'Tiled',stairs:'Core',lounge:'Modern',entrance:'Arena curtain',passage:'Lit',walls:'Painted',
  second:'#fdb927',floor:'#d6d1c7',flooring:'Terrazzo',ceiling:'Finished',section:'AISLE',numbering:'Plain',prefixes:['','M','U'],
  stands:['FRIED CHICKEN','HOT DOGS','PIZZA','DELI','GRILL','MARKET','TACOS','PRETZELS'],bars:['BREW HOUSE','SPORTS BAR','BAR'],shop:'TEAM LA STORE',club:'PREMIER',
  places:[{name:'TEAM LA STORE',kind:'shop',stand:'nw',level:1,units:160},{name:'Brew House',kind:'bar',stand:'north',level:1,units:24,at:.08},{name:'City View Terrace',kind:'bar',stand:'west',level:2,units:24}],
 },
}
/**
 * The rooms the team uses, which every venue of any size has somewhere on its ground floor. No source here says where they
 * are or how large, so both are assumed: either end of the longest stand that has a concourse, in 100 and 80 square metres.
 * They go with the tunnel to a stand behind the goal where the design asks for that and has such a stand.
 */
function teamRooms(p:Project):Place[]{
 if(p.concourse.undercroft)return[]
 const order=p.concourse.tunnel==='End'?['west','east','south','north'] as const:['south','north','west','east'] as const
 const stand=order.find(s=>p.stands[s].enabled&&p.stands[s].tiers.length>0)
 return stand?[{name:'Home Dressing Room',kind:'dressing',stand,level:0,units:100,at:.1},{name:'Press Conference',kind:'press',stand,level:0,units:80,at:.9}]:[]
}
/**
 * The look a project is drawn with, from the general to the particular: the finishes that suit its architecture, then
 * what is known of the venue it was surveyed from or what its brief says, then what was chosen for this design by hand.
 */
export function characterOf(p:Project):LookBrief{
 const brief:LookBrief={...suited(p),...p.interiors?.look??(p.layout.survey?character[p.layout.survey]:undefined),...p.concourse.look},places=brief.places??[]
 return{...brief,places:[...places,...places.some(x=>x.kind==='dressing')?[]:teamRooms(p)].slice(0,24)}
}
