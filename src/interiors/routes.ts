/**
 * Spectator routes of the built venues. See docs/circulation.md for sources
 * and the limits of the surveys. A bank is located once around the perimeter.
 * Levels name the decks it arrives at, so [1] serves the lower to club trip
 * only. Dimensions and fractional stations are design estimates.
 */
import {corners,sides,type Project,type Segment} from '../model/project'
import type {SurveyId} from '../survey/rings'

export type Connection='lift'|'stair'|'escalator'|'ramp'
export type Bank={
 part:Segment;kind:Connection;at:number;units:number;levels?:number[]
 /** A gateway to the external spiral, with a flat threshold on every served floor. */
 spiral?:'single'|'left'|'right'
 name?:string
}
type Routes={
 primary:Project['concourse']['circulation']
 banks:Bank[]
 description:string
 ramp?:string;stair?:string;escalator?:string;lift?:string
}
const long=['north','south'] as const
const ends=['east','west'] as const
function bank(part:Segment,kind:Connection,at:number,units=1,levels?:number[],name?:string):Bank{
 return{part,kind,at,units,levels,name}
}
const stair=(part:Segment,at:number)=>bank(part,'stair',at)
const lift=(part:Segment,at:number,n=2)=>bank(part,'lift',at,n)
const escalators=(part:Segment,at:number,levels:number[],n=2,name?:string)=>bank(part,'escalator',at,n,levels,name)
const spiral=(part:Segment,at:number,side:Bank['spiral']):Bank=>({...bank(part,'ramp',at),spiral:side})
const gates=['Founder’s Plaza Gate','Tower Gate']
export const venueRoutes:Record<SurveyId,Routes>={
 arrowhead:{
  primary:'Ramps',description:'Four corner spirals serve spectators. The north and south gate escalators serve the club level.',
  ramp:'Concrete rings wind around an open center at each corner of the bowl.',
  escalator:'Two at Founder’s Plaza Gate and two at Tower Gate serve the club level.',
  lift:'Elevators are available for guests who need assistance.',
  banks:[
   ...corners.map((part,j)=>spiral(part,j%2?.6:.4,'single')),
   ...long.flatMap((part,i)=>[escalators(part,.5,[1],2,gates[i]),lift(part,.32),lift(part,.68)]),
   ...ends.map(part=>lift(part,.5)),
  ],
 },
 hardrock:{
  primary:'Ramps',description:'Twin spiral ramps at each corner lead up from the plaza. The corner and lobby escalators serve different levels.',
  ramp:'Two concrete helices flank each corner gate.',
  escalator:'The corner banks serve the upper decks. The north and south lobbies have separate banks.',
  banks:[
   ...corners.flatMap((part,j)=>[spiral(part,j%2?.07:.57,'left'),spiral(part,j%2?.43:.93,'right'),escalators(part,j%2?.74:.26,[1,2])]),
   ...long.flatMap(part=>[escalators(part,.5,[0,1]),stair(part,.16),stair(part,.84)]),
   ...sides.map(part=>lift(part,.38,1)),
  ],
 },
 tottenham:{
  primary:'Stairs',description:'Six concrete cores serve the East, West and North stands. The South Stand has open atrium stairs.',
  stair:'Precast concrete flights and landings turn inside the main cores.',
  escalator:'Glazed escalator banks serve the East and West stands.',
  lift:'The perimeter lifts to the podium are only part of the stadium’s lift network.',
  banks:[
   // The local long sides are the real East and West stands. Local east is the South Stand.
   ...[...long,'west' as const].flatMap(part=>[stair(part,.22),lift(part,.29),lift(part,.71),stair(part,.78)]),
   ...long.map(part=>escalators(part,.5,[0,1,2])),
   stair('east',.27),stair('east',.73),lift('east',.37,1),lift('east',.63,1),
  ],
 },
 sofi:{
  primary:'Stairs',description:'Stairs and escalators serve the open terraces. One pedestrian ramp runs up the southeast end.',
  ramp:'The southeast pedestrian ramp serves the stadium levels except Level 7.',
  stair:'Open flights connect the terraces around the sunken bowl.',
  lift:'Corner service elevators supplement the public banks.',
  banks:[
   bank('se','ramp',.5),
   ...corners.flatMap(part=>[lift(part,.22,1),stair(part,.8)]),
   ...sides.flatMap((part,i)=>[escalators(part,.5,[0,1,2,3]),stair(part,.15),stair(part,.85),lift(part,.26,i===0?3:2),lift(part,.74,i%2?2:3)]),
   ...ends.map(part=>escalators(part,.27,[0,1,2,3])),
   escalators('sw',.53,[1]),
  ],
 },
 rosebowl:{
  primary:'Stairs',description:'Spectators enter the single bowl through tunnels. A field elevator serves guests at Tunnel 28.',
  lift:'Tunnel 28 provides elevator access to field seating.',
  banks:[bank('north','lift',.1,1,[0],'Tunnel 28')],
 },
 mercedes:{
  primary:'Stairs',description:'The north ramp leads to Gate 1. Four public elevator banks connect the concourses.',
  ramp:'The north ramp serves all levels and exits onto the Gate 1 plaza.',
  lift:'Four public elevator lobbies serve each main concourse.',
  escalator:'Banks serve different pairs of levels, including the stop at the 200 Sky Bridge.',
  banks:[
   bank('north','ramp',.3,1,undefined,'Gate 1'),
   ...corners.map(part=>lift(part,.5)),
   ...sides.flatMap(part=>[stair(part,.14),stair(part,.86)]),
   escalators('east',.5,[1,2],2,'Sky Bridge'),escalators('east',.2,[1]),
   escalators('south',.4,[1]),escalators('west',.3,[0,1]),escalators('north',.7,[1,2]),
   escalators('se',.4,[2]),escalators('sw',.4,[2]),
  ],
 },
 crypto:{
  primary:'Stairs',description:'Glazed escalator banks and elevator lobbies serve the arena’s stacked concourses and suites.',
  escalator:'Escalators run along the glass perimeter of the arena.',
  lift:'Elevators link the main concourse with the suite and upper levels.',
  banks:[
   // The two long sides have the escalators behind the glass. The ends are left clear for the doors from the plazas.
   ...long.flatMap(part=>[escalators(part,.55,[2],2),stair(part,.04),stair(part,.97)]),
   ...ends.flatMap(part=>[stair(part,.1),stair(part,.9),lift(part,.25)]),
   ...corners.flatMap((part,i)=>[lift(part,.06),...i%2?[stair(part,.94)]:[]]),
   // The corner by each plaza has one more.
   escalators('se',.5,[2],1),escalators('nw',.5,[2],1),
  ],
 },
}
/** Changing Connections deliberately replaces the venue layout with the editable generic layout. */
export function routesFor(p:Project){
 const id=p.layout.shape==='Surveyed'?p.layout.survey:undefined
 const r=id&&venueRoutes[id]
 return r&&r.primary===p.concourse.circulation?r:undefined
}
