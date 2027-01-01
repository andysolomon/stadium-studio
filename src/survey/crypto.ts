import type {Segment} from '../model/project'
/** What the outlines, the rooms and the roof of Crypto.com Arena are all set out from, in metres. Sources: docs/surveys.md. */
/** The line of the front row: the boards of a rink 61 by 26 m, and the width of the step behind them. */
const base={a:31.4,b:14.1,corner:9.6} as const
export const arena={
 base,
 /** Radius of the round wall that stops the upper deck, and of the concourses that ring it. */
 drum:68.7,ring:77,
 /** How far behind the front row the upper deck starts. */
 deck:31.2,
 /** Springing of the roof over the event floor. */
 eave:37.5,
 /** Angles between which the terrace takes the place of the upper deck, at the +Z end. */
 terrace:[232.6,307.4] as readonly [number,number],
} as const

/** The sections of each level as they are numbered, round from the -X side. The terrace has the place of 325 to 328. */
const run=(from:number,to:number)=>Array.from({length:to-from+1},(_,i)=>String(from+i)),premier=(from:number,to:number)=>run(from,to).map(n=>'PR'+n)
export const sectionNames:readonly Record<Segment,readonly string[]>[]=[
 {north:['118','119','101','102','103'],ne:['104','105'],east:['106','107'],se:['108'],south:run(109,113),sw:['114'],west:['115','116'],nw:['117']},
 {north:premier(3,7),ne:['PR8','PR9','205'],east:run(206,209),se:['210','PR10','PR11'],south:premier(12,16),sw:['PR17','PR18','214'],west:run(215,218),nw:['219','PR1','PR2']},
 {north:['333','334','301','302','303'],ne:run(304,307),east:run(308,311),se:run(312,315),south:run(316,320),sw:run(321,324),west:run(325,328),nw:run(329,332)},
]

/** What hangs from the roof: one team's honours at the -Z end and the other's at the +Z end. */
export const honours={
 basketball:{
  titles:['1949','1950','1952','1953','1954','1972','1980','1982','1985','1987','1988','2000','2001','2002','2009','2010','2020'],cup:'2023',
  numbers:['8','13','16','21','22','24','25','32','33','34','42','44','52','99','MIC'],
 },
 hockey:{
  titles:[['STANLEY CUP','2011-12'],['STANLEY CUP','2013-14'],['CONFERENCE','2011-12'],['CONFERENCE','1992-93'],['CONFERENCE','2013-14'],['DIVISION','1990-91']] as const,
  numbers:[['MILLER','MIC'],['VACHON','30'],['DIONNE','16'],['TAYLOR','18'],['GRETZKY','99'],['ROBITAILLE','20'],['BLAKE','4'],['BROWN','23']] as const,
 },
}

/** What a room of the event level is, which decides how it is furnished. */
export type RoomKind='lockers'|'training'|'weights'|'lounge'|'club'|'suite'|'press'|'interview'|'control'|'office'|'dressing'|'medical'|'kitchen'|'laundry'|'restroom'|'store'|'plant'|'marshalling'
export type EventRoom={name:string;kind:RoomKind;/** Where it starts and ends, in metres clockwise along the middle of the ring corridor, from the middle of the -X side. */from:number;to:number;colors?:readonly [string,string]}
const gold='#f0b32a',purple='#4f2683',silver='#a9afb5',black='#17181b',teal='#0b7f86',orange='#e8702a'
/**
 * The event level, one floor under the main concourse. That it has a corridor all the way round, twelve dressing and locker
 * rooms, a marshalling hall of 15,000 sq ft, a club and four suites on the corridor the players use is published, and so is
 * the corner each of the two basketball rooms lies in. The size of each room and the order of the rest are estimates.
 */
export const eventLevel={
 /** How far behind the front row the corridor starts and ends, and where the rooms on each side of it stop. */
 corridor:[18.6,24.4] as readonly [number,number],inner:10.6,outer:38,hall:45,
 height:3.9,
 /** Off the far side of the corridor, in order. */
 outside:[
  {name:'FAMILY ROOM',kind:'lounge',from:12,to:21},
  {name:'VISITORS',kind:'lockers',from:21,to:36,colors:['#3b4048','#8c939b']},
  {name:'VISITORS TRAINING',kind:'training',from:36,to:43},
  {name:'OFFICIALS',kind:'dressing',from:43,to:49},
  {name:'SPARKS',kind:'lockers',from:49,to:62,colors:[teal,orange]},
  {name:'FIRST AID',kind:'medical',from:62,to:69},
  {name:'ICE PLANT',kind:'plant',from:69,to:81},
  {name:'DRESSING ROOM 1',kind:'dressing',from:81,to:87},
  {name:'DRESSING ROOM 2',kind:'dressing',from:87,to:93},
  {name:'MARSHALLING',kind:'marshalling',from:93,to:126},
  {name:'KINGS',kind:'lockers',from:126,to:142,colors:[black,silver]},
  {name:'KINGS TRAINING',kind:'training',from:142,to:150},
  {name:'KINGS WEIGHTS',kind:'weights',from:150,to:159},
  {name:'PRESS ROOM',kind:'press',from:159,to:172},
  {name:'INTERVIEWS',kind:'interview',from:172,to:180},
  {name:'TV CONTROL',kind:'control',from:180,to:189},
  {name:'KITCHEN',kind:'kitchen',from:189,to:202},
  {name:'SECURITY',kind:'control',from:202,to:209},
  {name:'DRESSING ROOM 3',kind:'dressing',from:209,to:215},
  {name:'DRESSING ROOM 4',kind:'dressing',from:215,to:221},
  {name:'STAR DRESSING ROOM',kind:'lounge',from:221,to:230},
  {name:'COACHES',kind:'office',from:230,to:237},
  {name:'LAKERS WEIGHTS',kind:'weights',from:237,to:246},
  {name:'LAKERS TRAINING',kind:'training',from:246,to:254},
  {name:'LAKERS',kind:'lockers',from:254,to:270,colors:[purple,gold]},
  {name:'PLAYERS LOUNGE',kind:'lounge',from:270,to:280},
  {name:'COURTSIDE CLUB',kind:'club',from:280,to:312.6},
 ] as readonly EventRoom[],
 /** Under the seats, off the near side of the corridor. */
 inside:[
  {name:'WOMEN',kind:'restroom',from:-8,to:0},
  {name:'MEN',kind:'restroom',from:0,to:8},
  {name:'CHAIR STORE',kind:'store',from:8,to:26},
  {name:'BALL CREW',kind:'dressing',from:42,to:51},
  {name:'COURT STORE',kind:'store',from:51,to:70},
  {name:'RIGGING STORE',kind:'store',from:70,to:86},
  {name:'CAMERA STORE',kind:'store',from:86,to:99},
  {name:'BAR STORE',kind:'store',from:115,to:130},
  {name:'TUNNEL SUITE 1',kind:'suite',from:136,to:143},
  {name:'TUNNEL SUITE 2',kind:'suite',from:143,to:150},
  {name:'TUNNEL SUITE 3',kind:'suite',from:150,to:157},
  {name:'TUNNEL SUITE 4',kind:'suite',from:157,to:164},
  {name:'RESTROOMS',kind:'restroom',from:168,to:178},
  {name:'LAUNDRY',kind:'laundry',from:201,to:213},
  {name:'MUSIC STORE',kind:'store',from:213,to:230},
  {name:'PHOTOGRAPHERS',kind:'office',from:232,to:246},
  {name:'USHERS',kind:'office',from:266,to:279},
  {name:'DANCERS',kind:'dressing',from:279,to:292.6},
 ] as readonly EventRoom[],
} as const
