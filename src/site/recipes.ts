import {defaultWorld,streetPatterns,waterBodies,terrains,climates,architectures,type World} from '../model/world'
import {randomAt,type Location,type Neighborhood} from '../model/project'
import type {SiteConfig} from './data'

export type Group='Urban'|'Neighborhood'|'Water'|'Landscape'
type Recipe={group:Group;about:string;world:Partial<World>}
const w=(group:Group,about:string,world:Partial<World>):Recipe=>({group,about,world})
/** Each illustrative environment is a starting point for the generator. */
export const recipes:Record<Exclude<Neighborhood,'Studio'>,Recipe>={
 'Downtown':w('Urban','Glass towers on a tight grid',{streets:'Grid',block:72,height:46,towers:.6,green:.08,parking:.05,architecture:'Glass',plazas:.12}),
 'Intersection':w('Urban','Two avenues meet at the gates',{streets:'Grid',block:78,height:28,towers:.25,green:.1,parking:.12,architecture:'Mixed',plazas:.05}),
 'Plaza':w('Urban','A paved civic square',{streets:'Grid',block:96,height:20,towers:.08,green:.12,parking:0,architecture:'Concrete',plazas:.5}),
 'Old town':w('Urban','Winding lanes and courtyard blocks',{streets:'Organic',block:64,height:15,towers:0,green:.08,parking:0,architecture:'Stucco',plazas:.12}),
 'Business park':w('Urban','Offices, lawns and car parks',{streets:'Superblock',block:150,height:22,towers:.2,green:.38,parking:.55,architecture:'Glass'}),
 'Industrial':w('Urban','Warehouses beside a freight line',{streets:'Grid',block:128,height:9,towers:0,green:.05,parking:.35,architecture:'Industrial',rail:true}),
 'Neighborhood':w('Neighborhood','Small blocks of houses',{streets:'Grid',block:58,height:7,towers:0,green:.22,parking:.18,architecture:'Timber'}),
 'Suburban':w('Neighborhood','Curving streets and front yards',{streets:'Organic',block:74,height:6.5,towers:0,green:.3,parking:.3,architecture:'Mixed'}),
 'School grounds':w('Neighborhood','Courts, fields and classrooms',{streets:'Grid',block:92,height:8,towers:0,green:.32,parking:.4,architecture:'Brick',sports:true}),
 'Campus':w('Neighborhood','Brick halls around green quads',{streets:'Superblock',block:120,height:16,towers:0,green:.45,parking:.25,architecture:'Brick',sports:true}),
 'Garden city':w('Neighborhood','Ring roads and radiating avenues',{streets:'Radial',block:80,height:10,towers:.04,green:.42,parking:.15,architecture:'Mixed',plazas:.1}),
 'Desert city':w('Neighborhood','Stucco courtyards on sand',{streets:'Grid',block:86,height:9,towers:.08,green:.04,parking:.3,architecture:'Stucco',climate:'Arid',terrain:'Mesa'}),
 'Winter village':w('Neighborhood','Snowy roofs below the peaks',{streets:'Organic',block:70,height:7,towers:0,green:.3,parking:.15,architecture:'Timber',climate:'Winter',terrain:'Mountains'}),
 'Waterfront':w('Water','Quays and piers on open water',{streets:'Grid',block:88,height:20,towers:.18,green:.1,parking:.2,architecture:'Mixed',water:'Coast'}),
 'Riverside':w('Water','A river with arched bridges',{streets:'Organic',block:80,height:16,towers:.1,green:.2,parking:.12,architecture:'Brick',water:'River',terrain:'Hills'}),
 'Canal city':w('Water','Narrow houses along canals',{streets:'Grid',block:62,height:13,towers:0,green:.08,parking:0,architecture:'Brick',water:'Canals'}),
 'Lakeside':w('Water','Parkland around a lake',{streets:'Organic',block:90,height:9,towers:.03,green:.5,parking:.15,architecture:'Timber',water:'Lake',terrain:'Hills',climate:'Autumn'}),
 'Tropical coast':w('Water','Palms, pastel towers and surf',{streets:'Grid',block:84,height:24,towers:.3,green:.25,parking:.18,architecture:'Stucco',water:'Coast',climate:'Tropical'}),
 'Parkland':w('Landscape','Wooded park with paths',{streets:'Rural',block:150,height:6,towers:0,green:.9,parking:.25,architecture:'Timber',open:true}),
 'Meadow':w('Landscape','Open grass and rolling hills',{streets:'Rural',block:170,height:5,towers:0,green:.55,parking:.1,architecture:'Timber',terrain:'Hills',open:true}),
 'Farmland':w('Landscape','Fields, barns and hedgerows',{streets:'Rural',block:160,height:6,towers:0,green:.35,parking:.2,architecture:'Timber',terrain:'Hills',climate:'Autumn'}),
 'Mountain valley':w('Landscape','A small town ringed by peaks',{streets:'Organic',block:84,height:8,towers:0,green:.4,parking:.2,architecture:'Timber',terrain:'Mountains'}),
}
export const groups:Group[]=['Urban','Neighborhood','Water','Landscape']
export const presetNames=Object.keys(recipes) as (keyof typeof recipes)[]
export const isPreset=(k:Location):k is keyof typeof recipes=>k in recipes
export const isGenerated=(k:Location)=>k==='Generated'||isPreset(k)
export function recipeFor(k:Location):World{
 return {...defaultWorld,...(isPreset(k)?recipes[k].world:{})}
}
/** The recipe that draws a site: a saved generator recipe, or the named environment's. */
export function worldOf(s:SiteConfig):World{
 return s.kind==='Generated'&&s.world?{...defaultWorld,...s.world}:recipeFor(s.kind)
}
const pick=<T,>(seed:number,i:number,list:readonly T[])=>list[Math.floor(randomAt(seed,i)*list.length)]
/** A coherent random recipe: a terrain and climate first, then a fabric that suits them. */
export function randomWorld(seed:number):World{
 const r=(i:number)=>randomAt(seed,i)
 const streets=pick(seed,1,streetPatterns)
 const rural=streets==='Rural'
 const climate=pick(seed,2,climates)
 const architecture=climate==='Arid'||climate==='Tropical'?(r(3)<.6?'Stucco':pick(seed,4,architectures)):climate==='Winter'?(r(3)<.6?'Timber':pick(seed,4,architectures)):pick(seed,4,architectures)
 const height=rural?5+r(5)*3:architecture==='Industrial'?7+r(5)*6:Math.round(5+Math.pow(r(5),1.6)*55)
 return {
 streets,climate,architecture,height,
 block:Math.round(rural?140+r(6)*60:streets==='Superblock'?110+r(6)*60:52+r(6)*60),
 towers:height>20?Math.round(r(7)*60)/100:0,
 green:Math.round((rural?.3:.05)+r(8)*50)/100,
 parking:Math.round(r(9)*45)/100,
 water:r(10)<.42?'None':pick(seed,11,waterBodies),
 terrain:climate==='Winter'&&r(12)<.6?'Mountains':climate==='Arid'&&r(12)<.6?'Mesa':pick(seed,13,terrains),
 sports:r(14)<.3,rail:!rural&&r(15)<.25,
 plazas:Math.round(r(16)*24)/100,open:false,
 }
}
