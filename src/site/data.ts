import {cityLocation,type Project,type Location,clamp} from '../model/project'
import {worldOf} from './recipes'

export type SiteConfig=Project['site']
export type MapData={release:string;center:[number,number];radius:number;buildings:[number,number[]][];roads:[number,number[]][];water:number[][][];green:number[][][]}
export function worldKey(s:SiteConfig){
 if(s.kind!=='Generated')return ''
 const w=worldOf(s)
 return [w.streets,w.block,w.height,w.towers,w.green,w.parking,w.water,w.terrain,w.climate,w.architecture,w.sports,w.rail,w.plazas,w.open].join(',')
}
export function siteKey(s:SiteConfig){
 return [s.kind,s.east,s.south,s.rotation,s.density,s.details,s.scale,s.seed,s.kind==='Custom map'?s.custom:'',worldKey(s)].join('|')
}
export const mapName=(location:Location)=>location.toLowerCase().replaceAll(' ','-')
export const attribution='© OpenStreetMap contributors, Overture Maps Foundation'
const fetched=new Map<string,Promise<MapData>>()
export function loadMap(s:SiteConfig):Promise<MapData|undefined>{
 if(s.kind==='Custom map'){
 if(!s.custom)return Promise.reject(new Error('Choose a local GeoJSON map.'))
 try{return Promise.resolve(importMap(s.custom))}catch(err){return Promise.reject(err)}
 }
 if(!cityLocation(s.kind))return Promise.resolve(undefined)
 const k=mapName(s.kind)
 if(!fetched.has(k)){
 const path=import.meta.env.BASE_URL+'context/'+k+'.json'
 fetched.set(k,fetch(path).then(async r=>{
 if(!r.ok)throw new Error('The local city example is unavailable.')
 return await r.json() as MapData
 }).catch(e=>{fetched.delete(k);throw e}))
 }
 return fetched.get(k)!
}
type Pair=[number,number]
const isPoint=(v:unknown):v is Pair=>Array.isArray(v)&&v.length>=2&&Number.isFinite(v[0])&&Number.isFinite(v[1])&&Math.abs(v[0])<=180&&Math.abs(v[1])<=90
function number(v:unknown){const n=parseFloat(String(v??'0'));return isFinite(n)?n:0}
type Props=Record<string,unknown>
/** Read WGS84 GeoJSON locally. Accept small, bounded areas only. */
export function importMap(raw:string):MapData{
 if(raw.length>4000000)throw new Error('Use a GeoJSON extract under 4 MB.')
 let obj
 try{obj=JSON.parse(raw)}catch{throw new Error('This is not valid GeoJSON.')}
 if(!obj||obj.type!=='FeatureCollection'||!Array.isArray(obj.features))throw new Error('Use a GeoJSON FeatureCollection.')
 if(obj.features.length>12000)throw new Error('Reduce the map to 12,000 features or fewer.')
 let east=-180,west=180,north=-90,south=90,total=0
 const shapes:{coords:Pair[][];line:boolean;props:Props}[]=[]
 function collect(rings:unknown,line:boolean,props:Props){
 if(!Array.isArray(rings))return
 const coords:Pair[][]=[]
 for(const ring of rings){
 if(!Array.isArray(ring)||ring.length<(line?2:3)||!ring.every(isPoint))continue
 if(ring.length>7200)throw new Error('Simplify map features to at most 7,200 points per ring.')
 for(const [x,y] of ring){
 if(++total>185000)throw new Error('Use a smaller map extract.')
 east=Math.max(east,x);west=Math.min(west,x);north=Math.max(north,y);south=Math.min(south,y)
 }
 coords.push(ring)
 }
 if(coords.length)shapes.push({coords,line,props})
 }
 for(const feature of obj.features){
 const g=feature?.geometry,v=g?.coordinates,props=feature?.properties??{}
 if(!Array.isArray(v))continue
 switch(g.type){
 case 'LineString':collect([v],true,props);break
 case 'MultiLineString':for(const line of v)collect([line],true,props);break
 case 'Polygon':collect(v,false,props);break
 case 'MultiPolygon':for(const polygon of v)collect(polygon,false,props);break
 }
 }
 if(!shapes.length)throw new Error('Include building polygons or road lines in longitude and latitude.')
 const lon=(east+west)/2,lat=(north+south)/2,kx=111320*Math.cos(lat*Math.PI/180),ky=110860
 const radius=Math.max((east-west)*kx,(north-south)*ky)/2
 if(radius>4000)throw new Error('Choose an area less than 8 km across.')
 const result:MapData={center:[lon,lat],radius,release:'Local GeoJSON',buildings:[],roads:[],water:[],green:[]}
 for(const {coords,line,props} of shapes){
 const pts=coords.map(r=>r.flatMap(([x,y])=>[(x-lon)*kx,(lat-y)*ky]))
 if(line){result.roads.push([clamp(number(props.width)||6,1,45),pts[0]]);continue}
 const type=[props.class,props.type,props.landuse,props.natural,props.leisure,props.water].join(' ').toLowerCase()
 if(/water|lake|river|ocean|reservoir|pond/.test(type))result.water.push(pts)
 else if(/park|green|grass|garden|forest|wood|pitch/.test(type))result.green.push(pts)
 else result.buildings.push([clamp(number(props.height)||number(props['building:levels']??props.levels??props.num_floors)*3.4,0,650),pts[0]])
 }
 return result
}
export function siteWith(location:Location,current:SiteConfig):SiteConfig{
 const next:SiteConfig={...current,kind:location,east:0,south:0,scale:1,rotation:0,density:cityLocation(location)||location==='Custom map'?1:current.density}
 if(location!=='Custom map')delete next.custom
 if(location!=='Generated')delete next.world
 return next
}
export const centerText=(m:MapData,s:SiteConfig)=>{
 const [lng,lat]=m.center
 const y=lat-s.south/110860,x=lng+s.east/(111320*Math.cos(lat*Math.PI/180))
 return Math.abs(y).toFixed(4)+'° '+(y>=0?'N':'S')+'  '+Math.abs(x).toFixed(4)+'° '+(x>=0?'E':'W')
}

