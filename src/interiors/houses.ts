/**
 * The interiors of the eighteen invented venues, in the order the templates list them, and the finishes any other project
 * starts with. All of it is designed here and none of it is sourced: the invented venues have nothing to be true to but
 * the building around them, so brick grounds get brick rooms and a glass arena gets glass stairs.
 */
import {isFieldSport,type Project,type TunnelPlace} from '../model/project'
import type {Finishing,LookBrief} from './look'

type Finishes=Pick<LookBrief,Finishing>
export const houses:LookBrief[]=[
 // Harbor Park: a working waterfront. Slatted timber overhead, round white stairs, fish on the menu.
 {ceiling:'Baffles',walls:'Painted',wall:'#e6ebea',flooring:'Polished',floor:'#b9bdbb',lamps:'Linear',ribs:'None',tunnels:'Canted',stairs:'Curved',lounge:'Coastal',entrance:'Clear cover',passage:'Lit',counter:'#c8a578',gates:'Numbers',gateWord:'QUAY',
  stands:['FISH & CHIPS','OYSTER SHED','PIES & MASH','HARBOR COFFEE','BURGERS','BAKEHOUSE'],bars:['THE MOORINGS','ALE HOUSE','BAR'],shop:'CLUB SHOP',club:'THE BOATHOUSE',
  places:[{name:'The Boathouse',kind:'club',stand:'south',level:0,units:170},{name:'Quayside Market',kind:'food',stand:'north',level:0,units:10,style:'Market',at:.7},{name:'The Boatshed',kind:'bar',stand:'north',level:1,units:16,style:'Taproom'},{name:'The Galley',kind:'food',stand:'south',level:1,units:10,style:'Carvery'}]},
 // Cedar Green: a small timber clubhouse.
 {ceiling:'Exposed',walls:'Timber',wall:'#c39a68',flooring:'Timber',floor:'#b48a5c',lamps:'Bulkheads',ribs:'None',tunnels:'Timber',stairs:'Steel',lounge:'Classic',entrance:'Field gate',passage:'Panelled',stands:['TEA HUT','HOT ROLLS','PIES','COFFEE'],bars:['CLUBHOUSE BAR'],club:'CLUBHOUSE',
  places:[{name:'Clubhouse',kind:'club',stand:'south',level:0,units:50}]},
 // Alton Field: an old brick ground, vaulted and lamplit.
 {ceiling:'Vaulted',walls:'Brick',wall:'#9c5540',flooring:'Paving',floor:'#a79a88',lamps:'Bulkheads',ribs:'None',tunnels:'Arched',stairs:'Brick',lounge:'Classic',entrance:'Flush arch',passage:'Heritage',sign:'#232a24',counter:'#6b4a34',stands:['PIES & PEAS','CHIP SHOP','HOT ROLLS','TEA BAR'],bars:['THE KILN','SUPPORTERS BAR'],club:'THE OLD KILN',
  places:[{name:'The Old Kiln',kind:'club',stand:'south',level:0,units:120},{name:'The Bricklayers',kind:'bar',stand:'north',level:0,units:14,style:'Pub',at:.3},{name:'Sunday Roast',kind:'food',stand:'east',level:0,units:9,style:'Carvery'}]},
 // Westbridge: college football under bolted steel, with the way to the seats painted on the floor.
 {ceiling:'Exposed',walls:'Metal',wall:'#a3abaf',flooring:'Route',floor:'#a9aaa6',lamps:'Linear',ribs:'Struts',tunnels:'Steel',stairs:'Steel',lounge:'Loft',entrance:'Inflatable arch',passage:'Painted',gates:'Letters',stands:['SMOKEHOUSE BBQ','HOT DOGS','NACHOS','BURGERS','KETTLE CORN','LEMONADE'],bars:['TAILGATE BAR','CRAFT BEER'],shop:'CAMPUS STORE',club:'ALUMNI CLUB',
  places:[{name:'Alumni Club',kind:'club',stand:'south',level:0,units:200},{name:'Tailgate Market',kind:'food',stand:'north',level:0,units:12,style:'Market',at:.7},{name:'The Keg Room',kind:'bar',stand:'north',level:1,units:18,style:'Kegs'},{name:'The Training Table',kind:'food',stand:'south',level:1,units:10,style:'Carvery'}]},
 // Crown Lane: glazed tile and a checkered floor, like a station of its time.
 {ceiling:'Vaulted',walls:'Tile',wall:'#f0ede0',flooring:'Checker',floor:'#d8d4c6',lamps:'Pendants',ribs:'None',tunnels:'Tiled',stairs:'Brick',lounge:'Classic',entrance:'Cloth cover',cloth:'Plain',passage:'Heritage',sign:'#12303f',gates:'Letters',stands:['PIE & MASH','CHIPPY','CURRY HOUSE','BAGEL BAR','TEA ROOM'],bars:['THE CROWN','SALOON BAR','GIN BAR'],club:'THE CROWN ROOMS',
  places:[{name:'The Crown Rooms',kind:'club',stand:'south',level:0,units:170},{name:'The Crown & Anchor',kind:'bar',stand:'east',level:0,units:16,style:'Pub'},{name:'The Pie Hall',kind:'food',stand:'west',level:0,units:10,style:'Carvery'}]},
 // Port Union: container yard. Ribbed sheet, acoustic rafts and lights at angles.
 {ceiling:'Panels',walls:'Metal',wall:'#8e989d',flooring:'Concrete',floor:'#a5a6a3',lamps:'Zigzag',ribs:'None',tunnels:'Steel',stairs:'Core',lounge:'Loft',entrance:'Flush arch',passage:'Painted',graphics:'Street art',stands:['DOCKSIDE GRILL','TACOS','NOODLE BOX','FRIED CHICKEN','PIZZA','ESPRESSO'],bars:['THE CRANE','TAP YARD'],club:'CARGO CLUB',
  places:[{name:'Cargo Club',kind:'club',stand:'south',level:0,units:170},{name:'Street Food Market',kind:'food',stand:'north',level:0,units:12,style:'Market',at:.7},{name:'Dock Brewery',kind:'bar',stand:'south',level:1,units:20,style:'Taproom'},{name:'The Canteen',kind:'food',stand:'west',level:0,units:9,style:'Carvery'}]},
 // Monument Field: civic stone. Portals at every bay, terrazzo, and rings of light.
 {ceiling:'Finished',walls:'Painted',wall:'#e2ddd2',flooring:'Terrazzo',floor:'#cfc8ba',lamps:'Rings',ribs:'Portals',tunnels:'Precast',stairs:'Concrete',lounge:'Classic',entrance:'Flush arch',passage:'Panelled',gates:'Compass',graphics:'Art',stands:['BBQ PIT','PIZZA','CHICKEN','BURGERS','DELI','ICE CREAM','HOT DOGS','CANTINA'],bars:['LIBERTY TAP','CRAFT BEER','WHISKEY BAR'],club:'COLONNADE CLUB',
  places:[{name:'Market Hall',kind:'food',stand:'south',level:0,units:12,style:'Market',at:.7},{name:'Founders Carvery',kind:'food',stand:'north',level:1,units:12,style:'Carvery'},{name:'Hall of Fame',kind:'museum',stand:'sw',level:0,units:400},{name:'Liberty Brewery',kind:'bar',stand:'south',level:2,units:20,style:'Taproom'}]},
 // Liberty Bowl: an open concrete horseshoe with vaulted ways in.
 {ceiling:'Exposed',walls:'Concrete',wall:'#bcb6a8',flooring:'Paving',floor:'#b6aea0',lamps:'Bulkheads',ribs:'Arches',tunnels:'Arched',stairs:'Concrete',lounge:'Modern',entrance:'Field gate',passage:'Concrete',gates:'Letters',section:'PORTAL',stands:['FIRE PIT BBQ','HOT DOGS','NACHOS','FUNNEL CAKE','SODA FOUNTAIN','BURGERS'],bars:['BEER GARDEN','BAR'],club:'HORSESHOE CLUB',
  places:[{name:'Horseshoe Club',kind:'club',stand:'south',level:0,units:200},{name:'The Pit Room',kind:'food',stand:'north',level:0,units:12,style:'Carvery',at:.7},{name:'Keg Alley',kind:'bar',stand:'north',level:1,units:20,style:'Kegs'},{name:'General Store',kind:'food',stand:'sw',level:0,units:10,style:'Market'}]},
 // Capital Ground: the national stadium. Dark tunnels with rings of light, and a wave of fins overhead.
 {ceiling:'Baffles',walls:'Tile',wall:'#e4e9e4',flooring:'Terrazzo',floor:'#c9cbc2',lamps:'Rings',ribs:'None',tunnels:'Hoops',stairs:'Curved',lounge:'Modern',entrance:'Glass sides',passage:'Club',gates:'Letters',stands:['MARKET','WOOD-FIRED PIZZA','KATSU','BURGERS','BAKERY','COFFEE','TACOS','CARVERY'],bars:['CHAMPAGNE BAR','LONG BAR','CRAFT BEER'],club:'CAPITAL LOUNGE',
  places:[{name:'Capital Lounge',kind:'club',stand:'south',level:0,units:260},{name:'The Larder',kind:'food',stand:'north',level:0,units:12,style:'Market',at:.7},{name:'Capital Carvery',kind:'food',stand:'south',level:1,units:12,style:'Carvery'},{name:'Trophy Room',kind:'museum',stand:'nw',level:0,units:300},{name:'The Arch Brewery',kind:'bar',stand:'north',level:1,units:24,style:'Taproom'}]},
 // The Lantern: a building about light.
 {ceiling:'Panels',walls:'Painted',wall:'#dfe3e8',flooring:'Polished',floor:'#9fa3a8',lamps:'Zigzag',ribs:'Fins',tunnels:'Hoops',stairs:'Glass',lounge:'Modern',entrance:'Flush arch',passage:'Screens',gates:'Numbers',stands:['RAMEN','SMASH BURGERS','PIZZA','SALAD BAR','ESPRESSO','GELATO'],bars:['LIGHT BAR','COCKTAILS','TAPS'],club:'THE GLASSHOUSE',
  places:[{name:'The Glasshouse',kind:'club',stand:'south',level:0,units:170},{name:'Night Market',kind:'food',stand:'north',level:0,units:12,style:'Market',at:.7},{name:'The Greenhouse',kind:'food',stand:'south',level:1,units:10,style:'Carvery'}]},
 // Summit Park: the concourse is marked out as a running track.
 {ceiling:'Vaulted',walls:'Painted',wall:'#e3e8e4',flooring:'Lanes',floor:'#b3b1a9',lamps:'Linear',ribs:'Fins',tunnels:'Mural',stairs:'Steel',lounge:'Coastal',entrance:'Field gate',passage:'Painted',gates:'Numbers',stands:['JUICE BAR','PASTA KITCHEN','WRAPS','NOODLES','COFFEE','BURGERS'],bars:['FINISH LINE','BAR'],club:'PODIUM CLUB',
  places:[{name:'Podium Club',kind:'club',stand:'south',level:0,units:240},{name:'The Training Table',kind:'food',stand:'north',level:0,units:12,style:'Carvery',at:.7},{name:'Refuel',kind:'food',stand:'west',level:0,units:12,style:'Market'}]},
 // The Foundry: brick, riveted steel and a floor laid like the court.
 {ceiling:'Exposed',walls:'Brick',wall:'#8c4a38',flooring:'Timber',floor:'#c79a63',lamps:'Pendants',ribs:'Struts',tunnels:'Steel',stairs:'Steel',lounge:'Loft',entrance:'Arena curtain',passage:'Painted',soffit:'#4d5256',stands:['FORGE BBQ','DEEP DISH PIZZA','HOT CHICKEN','BURGERS','TACOS','DONUTS'],bars:['THE CRUCIBLE','BREWERY','WHISKEY BAR'],club:'THE CASTING HOUSE',
  places:[{name:'The Casting House',kind:'club',stand:'se',level:0,units:120},{name:'The Yard',kind:'food',stand:'sw',level:0,units:9,style:'Market'},{name:'Furnace Brewing',kind:'bar',stand:'ne',level:1,units:16,style:'Taproom'},{name:'The Works Canteen',kind:'food',stand:'nw',level:1,units:9,style:'Carvery'}]},
 // Glacier Arena: white tile, ice blue and glass.
 {ceiling:'Finished',walls:'Tile',wall:'#e8f1f4',flooring:'Checker',floor:'#d3dde1',lamps:'Rings',ribs:'None',tunnels:'Canted',stairs:'Glass',lounge:'Modern',entrance:'Arena curtain',passage:'Lit',second:'#a8d6ef',stands:['POUTINE','HOT DOGS','CHILI','PIZZA','HOT CHOCOLATE','CHICKEN'],bars:['ICEHOUSE','TAPROOM'],club:'THE CREASE',
  places:[{name:'The Crease',kind:'club',stand:'south',level:0,units:110},{name:'Thaw Market',kind:'food',stand:'se',level:0,units:9,style:'Market'},{name:'Chalet Kitchen',kind:'food',stand:'nw',level:1,units:9,style:'Carvery'}]},
 // Courtside: a timber pavilion.
 {ceiling:'Baffles',walls:'Timber',wall:'#b98a58',flooring:'Timber',floor:'#a97e52',lamps:'Pendants',ribs:'None',tunnels:'Timber',stairs:'Glass',lounge:'Coastal',entrance:'Flush arch',passage:'Panelled',graphics:'Art',stands:['STRAWBERRIES','SALAD BAR','BAKERY','ESPRESSO','SUSHI'],bars:['CHAMPAGNE BAR','THE VERANDA'],club:'MEMBERS PAVILION',
  places:[{name:'Members Pavilion',kind:'club',stand:'se',level:0,units:110},{name:'The Garden Buffet',kind:'food',stand:'sw',level:0,units:9,style:'Carvery'}]},
 // Exchange Hall: a concert hall in a raw concrete shed, painted over by street artists.
 {ceiling:'Exposed',walls:'Concrete',wall:'#9d9b96',flooring:'Polished',floor:'#7f8183',lamps:'Pendants',ribs:'Portals',tunnels:'Mural',stairs:'Core',lounge:'Loft',entrance:'Arena curtain',passage:'Concrete',graphics:'Street art',soffit:'#3c3f43',stands:['BAO','TACOS','PIZZA SLICES','VEGAN KITCHEN','FRIED CHICKEN','COFFEE'],bars:['MAIN BAR','GIN BAR','CANS','COCKTAILS'],shop:'MERCH',club:'GREEN ROOM',
  places:[{name:'Green Room',kind:'club',stand:'south',level:0,units:100},{name:'The Exchange',kind:'food',stand:'north',level:0,units:10,style:'Market'},{name:'The Vats',kind:'bar',stand:'west',level:1,units:14,style:'Taproom'}]},
 // Atelier: cast concrete, finely made.
 {ceiling:'Vaulted',walls:'Concrete',wall:'#cfcac0',flooring:'Terrazzo',floor:'#d2cabd',lamps:'Rings',ribs:'None',tunnels:'Precast',stairs:'Curved',lounge:'Modern',entrance:'Flush arch',passage:'Mosaic',graphics:'Art',stands:['BISTRO','BOULANGERIE','CREPES','ESPRESSO','CHARCUTERIE'],bars:['WINE BAR','BAR'],club:'THE STUDIO',
  places:[{name:'The Studio',kind:'club',stand:'south',level:0,units:170},{name:'La Table',kind:'food',stand:'north',level:0,units:10,style:'Carvery',at:.7},{name:'Epicerie',kind:'food',stand:'east',level:0,units:9,style:'Market'},{name:'Gallery',kind:'museum',stand:'se',level:0,units:240}]},
 {ceiling:'Exposed',walls:'Painted',flooring:'Route',lamps:'Bulkheads',ribs:'None',tunnels:'Mural',stairs:'Concrete',lounge:'Classic',entrance:'Inflatable arch',passage:'Painted',stands:['BOOSTERS GRILL','POPCORN','HOT DOGS'],club:'BOOSTERS ROOM'},
 {ceiling:'Exposed',walls:'Brick',flooring:'Lanes',lamps:'Bulkheads',ribs:'None',tunnels:'Tiled',stairs:'Brick',lounge:'Classic',entrance:'Field gate',passage:'Heritage',stands:['SNACK SHED','COFFEE'],club:'TRACK CLUB'},
]
/** Where the teams of the invented venues come out, in the same order. Those left out come out in the middle of a side. Three are grounds with no way under their seats. */
export const tunnelSites:Record<number,TunnelPlace>={2:'Corner',3:'End',5:'Corner',6:'Two tunnels',7:'End',10:'Corner',11:'End',12:'Two tunnels',14:'End'}
/** What the outside of a building says about the inside, for a project that names no finishes of its own. */
const suits:Record<Project['facade']['style'],Finishes>={
 'Open concrete':{ceiling:'Exposed',walls:'Concrete',flooring:'Polished',ribs:'Portals',tunnels:'Precast',stairs:'Concrete',lounge:'Modern',passage:'Concrete'},
 'Curtain glass':{ceiling:'Finished',walls:'Painted',flooring:'Terrazzo',ribs:'None',tunnels:'Canted',stairs:'Glass',lounge:'Modern',passage:'Screens'},
 'Vertical fins':{ceiling:'Baffles',walls:'Timber',flooring:'Polished',ribs:'None',tunnels:'Timber',stairs:'Glass',lounge:'Coastal',passage:'Panelled'},
 Perforated:{ceiling:'Panels',walls:'Metal',flooring:'Route',ribs:'None',tunnels:'Mural',stairs:'Core',lounge:'Loft',passage:'Painted'},
 Wave:{ceiling:'Vaulted',walls:'Painted',flooring:'Terrazzo',ribs:'Fins',tunnels:'Hoops',stairs:'Curved',lounge:'Coastal',passage:'Mosaic'},
 Masonry:{ceiling:'Vaulted',walls:'Brick',flooring:'Paving',ribs:'None',tunnels:'Arched',stairs:'Brick',lounge:'Classic',passage:'Heritage'},
 'Steel frame':{ceiling:'Exposed',walls:'Metal',flooring:'Concrete',ribs:'Struts',tunnels:'Steel',stairs:'Steel',lounge:'Loft',passage:'Painted'},
 'Luminous shell':{ceiling:'Panels',walls:'Painted',flooring:'Polished',ribs:'Fins',tunnels:'Hoops',stairs:'Glass',lounge:'Modern',passage:'Lit'},
}
const lights=['Linear','Rings','Pendants','Zigzag','Bulkheads'] as const
/** Rooms every venue gets if it names none: a club with a buffet, and somewhere to eat on the far side. A stand too short for one goes without. */
const rooms:LookBrief['places'][]=[
 [{name:'The Club',kind:'club',stand:'south',level:0,units:150},{name:'Food Market',kind:'food',stand:'north',level:0,units:10,style:'Market',at:.7}],
 [{name:'The Club',kind:'club',stand:'south',level:0,units:150},{name:'The Carvery',kind:'food',stand:'north',level:0,units:10,style:'Carvery',at:.7},{name:'The Taproom',kind:'bar',stand:'north',level:1,units:16,style:'Taproom'}],
]
/** What teams come out through, by the game: pads, air and gates beside a gridiron or a track, covers beside a pitch, and a curtain where the boards are close. */
const ways={gridiron:['Padded chute','Inflatable arch','Flush arch','Field gate'],pitch:['Cloth cover','Flush arch','Clear cover','Glass sides'],arena:['Arena curtain','Flush arch','Padded chute']} as const,cloths=['Plain','Plain','Banded','Stripe'] as const
/** The teams' own way out, for a project that names none. The largest grounds sometimes have a club beside the tunnel. */
function teamsWay(p:Project):Finishes{
 const seed=Math.abs(p.seed),kind=p.sport.kind,of=kind==='American football'||kind==='Athletics'?ways.gridiron:isFieldSport(kind)?ways.pitch:ways.arena,large=Math.max(...Object.values(p.stands).map(s=>s.enabled?s.tiers.length:0))>2
 return{entrance:of[seed%of.length],cloth:cloths[Math.floor(seed/4)%cloths.length],...large&&seed%3===0?{passage:'Club' as const}:{}}
}
export const suited=(p:Project):Finishes&Pick<LookBrief,'places'>=>({...suits[p.facade.style],...teamsWay(p),lamps:lights[Math.abs(p.seed)%lights.length],places:rooms[Math.abs(p.seed)%rooms.length]})
