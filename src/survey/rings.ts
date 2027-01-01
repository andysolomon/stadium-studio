/**
 * Measured stadium outlines.
 *
 * Distances are metres along rays that leave a base ellipse (a along the pitch, b across it) at its normal.
 * Angle 0 is the far touchline (-X), 90 the -Z end, 180 the near touchline, 270 the +Z end.
 * Heights are metres above the playing surface. Sources and method: docs/surveys.md.
 */
export type Knots=readonly (readonly [degrees:number,metres:number])[]
import {canopy} from './sofi'
import {arena} from './crypto'
import {reach} from './base'
type Source={
 name:string
 a:number;b:number
 /** Radius of the corners of a base with straight sides. Left out, the base is an ellipse. */
 corner?:number
 /** Street level above the playing surface. */
 grade:number
 /** Front of the first row. */
 front:Knots
 /** Back of the last row. Omit where every row runs the full circuit. */
 rim?:Knots
 /** Exterior wall, and the height of its top. */
 outer:Knots
 wall:Knots
 /** Angles where a corner starts and ends, if the decks on either side do not meet at the usual place. */
 joints?:Partial<Record<'ne'|'se'|'sw'|'nw',readonly [number,number]>>
 /** Roof springing and highest point. Omit for open bowls. */
 eave?:number;top:number
 /** Half length and half width of the sky opening. */
 opening?:readonly [number,number]
 /** The opening closes with the roof setting, and is full size only when that is 1. */
 slides?:boolean
 /** Width of the paved apron shown around the building. */
 apron:number
 /** Outline of the ground shown around the building, where a ring will not cover it. */
 ground?:readonly (readonly [x:number,z:number])[]
}
const even=(...values:number[]):Knots=>values.map((v,i)=>[i*360/values.length,v] as const)
/** Knots given from 0 to 90 degrees, for venues that repeat in both axes. */
const mirror=(...quarter:[number,number][]):Knots=>[...new Map([
 ...quarter,...quarter.map(([d,v])=>[180-d,v] as const),...quarter.map(([d,v])=>[180+d,v] as const),...quarter.map(([d,v])=>[(360-d)%360,v] as const),
].map(k=>[k[0],k] as const)).values()].sort((x,y)=>x[0]-y[0])
/** A value for each degree, drawn as it is given. */
const degrees=(f:(degree:number)=>number):Knots=>Array.from({length:360},(_,d)=>[d,f(d)] as const)
const sources={
 arrowhead:{
 name:'Arrowhead Stadium',a:60,b:38,grade:12.7,top:57,apron:26,
 front:even(0,.9,3,6.8,8.2,4.2,.8,3.6,8.4,8.6,5.2,1.8,1,1.8,4.8,8.8,9.3,4.8,1.8,4.8,8.6,7.8,3.6,.8),
 rim:[[0,61.5],[15,62.5],[30,66],[40,71],[47,75],[52,70],[60,59],[70,49],[80,40],[90,37],[100,40],[110,49],[120,59],[127,68],[133,76],[140,72],[150,68],[165,65],[180,64],[195,65],[210,68],[220,72],[227,76],[233,69],[240,60],[250,50],[260,42],[270,37],[280,42],[290,50],[300,60],[308,69],[313,75],[320,71],[330,66],[345,62.5]],
 outer:[[0,78],[30,78],[42,76.5],[52,72],[60,70.5],[75,68],[90,63],[105,68],[120,70.5],[128,72],[137,76.5],[148,80],[165,78.5],[180,78],[195,78.5],[212,80],[223,76.5],[233,72],[245,70.5],[255,68],[270,63],[285,68],[300,70.5],[308,72],[318,76.5],[330,78]],
 wall:[[0,28],[35,28],[44,40],[50,38],[58,25.5],[90,25.5],[122,25.5],[130,38],[136,40],[146,28.5],[180,28.5],[214,28.5],[224,40],[230,38],[238,25.5],[270,25.5],[302,25.5],[310,38],[316,40],[325,28]],
 },
 rosebowl:{
 name:'Rose Bowl',a:72,b:47,grade:7.6,top:38,apron:22,
 front:even(.2,.5,1.2,2.4,4.2,6,7.4,7.6,6.4,5.4,4.3,3.8,3.6,3.8,4.3,5.2,6,7,7.1,5.4,3.6,2,1,.3),
 outer:[[0,62],[40,62.5],[60,63.5],[90,64.5],[130,63],[180,61.5],[230,63],[270,64.5],[300,63.5],[320,62.5]],
 wall:even(20.4,20.4),
 },
 mercedes:{
 name:'Mercedes-Benz Stadium',a:66,b:37,grade:7,eave:80,top:101.5,opening:[60,50],slides:true,apron:24,
 front:even(0,1,2.6,5,6.4,3,.5,3,6.4,5,2.6,1,0,1,2.6,5,6.4,3,.5,3,6.4,5,2.6,1),
 outer:even(74,74,74,73,70,67,66,67,70,73,74,74),
 wall:even(64,64),
 },
 // The front row follows the boards of the ice rink, which stay under it all year. Everything behind it is set out from
 // published lengths and the seating plan. The upper deck stops at the round wall under the roof, and is shorter where
 // that wall is nearer: fifteen rows on the scorers' side, twelve across from it, seven at the ends.
 crypto:{
 name:'Crypto.com Arena',...arena.base,grade:7,eave:arena.eave,top:45.7,apron:34,
 front:even(0,0),
 rim:degrees(d=>{
 const wall=reach(arena.base,d,arena.drum)
 if(d>arena.terrace[0]&&d<arena.terrace[1])return arena.deck-.3
 return Math.min(wall,arena.deck+.84*(d>90&&d<270?12:15)+.1)
 }),
 outer:degrees(d=>reach(arena.base,d,arena.ring)),
 wall:even(30,30),
 joints:{ne:[32.7,53.5],se:[126.5,147.3],sw:[212.7,233.5],nw:[306.5,327.3]},
 },
 hardrock:{
 name:'Hard Rock Stadium',a:70,b:36,grade:0,eave:44,top:108,opening:[68,41],apron:26,
 front:mirror([0,2],[10,2.6],[20,4.2],[30,7.1],[40,11.8],[50,14.2],[60,13.2],[70,9.6],[80,5],[90,4]),
 rim:mirror([0,78.5],[10,79.4],[20,82],[28,86],[32,86],[36,56],[45,57],[60,56.5],[68,54],[71,63],[80,57.6],[90,55.2]),
 // The two drums project beyond the corner wall. The scan traces the
 // outside of the drums here. Fit the concourse behind them separately.
 outer:mirror([0,81.5],[10,82.4],[20,85.1],[30,90],[36,78],[43,75],[60,67],[63,68],[70,74.5],[75,67],[80,61.4],[90,57]),
 wall:mirror([0,38],[30,38],[36,23],[64,23],[70,36],[90,36]),
 },
 // Outline mapped, not scanned. Everything else comes from published dimensions.
 tottenham:{
 name:'Tottenham Hotspur Stadium',a:57.5,b:42,grade:0,eave:41,top:48,opening:[60,51],apron:20,joints:{ne:[42,43.3],se:[136.7,138]},
 front:even(-0,0.6,2.6,6.1,11.5,15.6,9.8,3.9,0.9,-0,0.9,3.9,9.8,15.6,11.5,6.1,2.6,0.6,0,0.6,2.6,6.1,11.5,17.5,13.6,7.2,4,3,4,7.2,13.6,17.5,11.5,6.1,2.6,0.6),
 outer:even(59.1,59.3,59.9,60.9,62.5,63.5,65.2,67.3,69,70.1,69.7,67.8,65.1,63.4,62.3,61,60.4,60.1,60.1,60.3,61,62.5,63.4,63.7,62.8,60.5,58.2,56.5,57.8,60.6,63.1,64,63.9,62.7,61.4,60),
 wall:even(40,40),
 },
 sofi:{
 name:'SoFi Stadium',ground:canopy.outline.map(([x,z])=>[x*1.05+Math.sign(x)*8,z*1.02+Math.sign(z)*8] as const),a:68,b:39,grade:30,eave:56,top:74,apron:52,
 front:even(0,1,2.8,5.6,6.6,3.2,.6,3.2,6.6,5.6,2.8,1,0,1,2.8,5.6,6.6,3.2,.6,3.2,6.6,5.6,2.8,1),
 outer:even(76,76),
 wall:even(48,48),
 },
} satisfies Record<string,Source>
export type SurveyId=keyof typeof sources
export const surveyIds=Object.keys(sources) as [SurveyId,...SurveyId[]]

/** One value per degree, with the corners of the knots eased over a few degrees. */
function table(knots:Knots){
 const raw=Array.from({length:360},(_,deg)=>{
 const i=knots.findLastIndex(([d])=>d<=deg),a=knots[i],b=knots[(i+1)%knots.length],span=(b[0]-a[0]+360)%360||360
 const t=(deg-a[0])/span
 return a[1]+(b[1]-a[1])*t
 })
 const reach=Math.min(4,Math.floor(180/knots.length))
 return Float64Array.from(raw,(_,i)=>{
 let sum=0
 for(let k=-reach;k<=reach;k++)sum+=raw[(i+k+360)%360]
 return sum/(2*reach+1)
 })
}
type Rings={front:Float64Array;rim?:Float64Array;outer:Float64Array;wall:Float64Array}
/** Outlines to build a stadium on, measured from a real one or drawn in the Shape view. */
export type Venue=Omit<Source,keyof Rings>&Rings&{
 /** Says which outlines these are. Stands in for them wherever a plan is written out as JSON. */
 key:string;toJSON:()=>string
 /** Set on drawn outlines. Their walls keep the height they were drawn at. */
 drawn?:{reach:number;roof?:Sculpt}
}
export type Survey=Venue&{id:SurveyId}
/** A roof drawn as an edge, an opening and a smooth surface between them. */
export type Sculpt={
 key:string;cover:'Open'|'Film'|'Solid';thickness:number
 /** Edge of the roof, all the way round. */
 edge:{x:number;y:number;z:number}[]
 center:{x:number;z:number}
 height:(x:number,z:number)=>number
 /** Distance from the centre of the opening to the opening and to the edge, at an angle in radians. */
 reach:(angle:number)=>{inner:number;outer:number}
 /** Whether a point has roof over it. Film and solid openings count as roof. */
 covers:(x:number,z:number)=>boolean
}
const ready=new Map<SurveyId,Survey>()
export function survey(id:SurveyId):Survey{
 let s=ready.get(id)
 if(!s){
 const raw:Source=sources[id]
 s={...raw,id,key:id,toJSON:()=>id,front:table(raw.front),rim:raw.rim&&table(raw.rim),outer:table(raw.outer),wall:table(raw.wall)}
 ready.set(id,s)
 }
 return s
}
/** Value at an angle in radians. */
export function around(ring:Float64Array,theta:number){
 const deg=((theta*180/Math.PI)%360+360)%360,i=Math.floor(deg),f=deg-i
 return ring[i%360]*(1-f)+ring[(i+1)%360]*f
}
