import {randomAt,clamp} from '../model/project'
import type {World} from '../model/world'
import {type Pt,P,area,bounds,centroid,clean,clip,dist,fbm,halve,inside,inset,rect,smooth,type Box} from './poly'

export type Use='plaza'|'lots'|'court'|'campus'|'park'|'square'|'parking'|'sports'|'farm'|'woods'|'meadow'|'water'
export type RoadKind='arterial'|'street'|'lane'|'rail'|'canal'|'hedge'|'none'
export type Road={pts:Pt[];kind:RoadKind;w:number;bridge:boolean;d:number;ends:[number,number];seed:number}
export type Cell={pts:Pt[];pad?:Pt[];water?:Pt[];parking?:Pt[];shore:boolean[];use:Use;ring:number;d:number;seed:number;height:number}
export type BuildingKind='tower'|'slab'|'house'|'warehouse'|'court'|'hall'|'barn'|'silo'
export type Roof='flat'|'gable'|'hip'|'saw'
export type Building={kind:BuildingKind;pts:Pt[];inner?:Pt[];box:Box;h:number;podium:number;roof:Roof;round:boolean;tone:number;seed:number;d:number}
export type Plan={
 world:World;extent:number;keep:Keep;plaza:Pt[];radial:boolean
 cells:Cell[];roads:Road[];buildings:Building[]
 /** Open water beyond the city, as a direction and the distance where it starts. */
 sea?:{nx:number;nz:number;at:number}
 stats:{buildings:number;roads:number}
}
export type Keep={x0:number;x1:number;z0:number;z1:number}
export type PlanInput={world:World;seed:number;density:number;scale:number;extent:number;keep:Keep}

export const carriage:Record<RoadKind,number>={arterial:15,street:9,lane:6.5,rail:15,canal:27,hedge:2.6,none:0}
const TAU=Math.PI*2

/**
 * The street lattice lives in a parameter space (u,v): metres for grids, radius and angle for
 * radial plans. Each band of cells between two u-lines has its own v divisions so that radial
 * rings can add spokes as they grow.
 */
type Band={u0:number;u1:number;vs:number[]}
type Side={a:[number,number];b:[number,number];key:string;other:number|undefined}

export function planWorld({world,seed,density,scale,extent,keep}:PlanInput):Plan{
 const r=(i:number,j=0)=>randomAt(seed+j*7919,i)
 const radial=world.streets==='Radial'
 const rural=world.streets==='Rural'
 const organic=world.streets==='Organic'||rural
 const block=world.block
 const ring0=carriage.arterial/2+3
 // Radius of the forecourt disc for radial plans: clears all four bowl corners.
 const hx=Math.max(-keep.x0,keep.x1),hz=Math.max(-keep.z0,keep.z1)
 const plazaR=Math.hypot(hx,hz)+ring0
 const keepR=plazaR
 const warpAmp=world.streets==='Rural'?block*.42:organic?block*.34:radial?block*.08:0
 const warpScale=block*2.6
 const map=(u:number,v:number):Pt=>{
 let p=radial?P(Math.cos(v)*u,Math.sin(v)*u):P(u,v)
 if(warpAmp){
 const f=smooth(keepR+4,keepR+block*1.3,Math.hypot(p.x,p.z))*warpAmp
 if(f>0){
 const x=p.x/warpScale,z=p.z/warpScale
 p=P(p.x+(fbm(seed+3,x,z,3)-.5)*2*f,p.z+(fbm(seed+11,x+19.1,z-7.3,3)-.5)*2*f)
 }
 }
 return p
 }
 const step=rural?22:organic||radial?11:1e9
 const span=(a:[number,number],b:[number,number])=>radial?Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1])*Math.max(a[0],b[0])):Math.hypot(b[0]-a[0],b[1]-a[1])
 const sample=(a:[number,number],b:[number,number])=>{
 const n=Math.max(1,Math.ceil(span(a,b)/step)),out:Pt[]=[]
 for(let k=0;k<=n;k++)out.push(map(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))
 return out
 }
 // Lines outward from the forecourt.
 const lines=(lo:number,hi:number,salt:number)=>{
 const out=[lo,hi]
 for(const dir of [-1,1]){
 let at=dir<0?lo:hi
 for(let k=1;k<40&&Math.abs(at)<extent*1.08;k++){
 at+=dir*(block*(.78+.44*r(k,salt+dir))+carriage.street)
 out.push(at)
 }
 }
 return out.sort((a,b)=>a-b)
 }
 const bands:Band[]=[]
 let us:number[],plazaU=0,plazaV=0
 if(radial){
 us=[plazaR]
 for(let k=1;us[us.length-1]<extent*1.05&&k<30;k++)us.push(us[us.length-1]+block*(.85+.3*r(k,5))+carriage.street)
 const turn=r(9)*TAU
 let spokes=Math.max(8,2*Math.round(TAU*(plazaR+block/2)/(block*1.3)/2))
 for(let i=0;i+1<us.length;i++){
 const mid=(us[i]+us[i+1])/2
 if(TAU*mid/spokes>block*2.3)spokes*=2
 bands.push({u0:us[i],u1:us[i+1],vs:Array.from({length:spokes+1},(_,j)=>turn+j*TAU/spokes)})
 }
 }else{
 us=lines(keep.x0-ring0,keep.x1+ring0,1)
 const vs=lines(keep.z0-ring0,keep.z1+ring0,2)
 plazaU=us.indexOf(keep.x0-ring0);plazaV=vs.indexOf(keep.z0-ring0)
 for(let i=0;i+1<us.length;i++)bands.push({u0:us[i],u1:us[i+1],vs})
 }
 // Distance in lines from the forecourt, used for road classes and land use rings.
 const uRank=(i:number)=>radial?i:i<=plazaU?plazaU-i:i-plazaU-1
 const vRank=(j:number)=>j<=plazaV?plazaV-j:j-plazaV-1
 const cellRing=(i:number,j:number)=>radial?i+1:Math.max(uRank(i)<0?0:i<plazaU?plazaU-i:i>plazaU?i-plazaU:0,j<plazaV?plazaV-j:j>plazaV?j-plazaV:0)
 const major=rural?2:world.streets==='Superblock'?2:3
 const railLine=world.rail&&!radial?(r(31)<.5?plazaV-2:plazaV+3):-99
 const lineClass=(dir:'u'|'v',index:number,band=0):RoadKind=>{
 if(radial){
 if(dir==='u')return index===0||index%3===0?'arterial':'street'
 const per=Math.max(1,(bands[band].vs.length-1)/(bands[0].vs.length-1))
 return index%(per*2)===0?'arterial':'street'
 }
 const k=dir==='u'?uRank(index):vRank(index)
 if(dir==='v'&&index===railLine)return 'rail'
 if(world.water==='Canals'&&dir==='u'&&k%2===1&&k<9)return 'canal'
 if(rural)return k===0?'arterial':k%major===0?'lane':'hedge'
 return k===0||k%major===0?'arterial':'street'
 }
 // Cells.
 type Raw={i:number;j:number;c:Pt;d:number;wet:boolean;cut:boolean;plaza:boolean}
 const raw:Raw[][]=bands.map((b,i)=>b.vs.slice(0,-1).map((v,j)=>{
 const c=map((b.u0+b.u1)/2,(v+b.vs[j+1])/2),d=Math.hypot(c.x,c.z)
 return{i,j,c,d,wet:false,cut:d>extent,plaza:!radial&&i===plazaU&&j===plazaV}
 }))
 // Water.
 let sea:Plan['sea']
 let riverAxis:'u'|'v'|'radial'|null=null
 const ringOf=(x:Raw)=>cellRing(x.i,x.j)
 if(world.water==='River'){
  const side=r(41)<.5?-1:1
  if(radial){
   riverAxis='radial'
   const idx=Math.min(1,raw.length-1)
   for(const x of raw[idx]??[])x.wet=true
  }else if(r(42)<.5){
   riverAxis='u'
   let i=side<0?plazaU-2:plazaU+2
   if(!raw[i]||!raw[i].some(x=>!x.cut))i=side<0?plazaU-1:plazaU+1
   for(const x of raw[i]??[])x.wet=true
  }else{
   riverAxis='v'
   let j=side<0?plazaV-2:plazaV+2
   if(!raw.some(row=>row[j]&&!row[j].cut))j=side<0?plazaV-1:plazaV+1
   for(const row of raw)if(row[j])row[j].wet=true
  }
 }else if(world.water==='Lake'){
  const a=r(43)*TAU,radius=Math.max(block*1.7,150),at=Math.min(extent*.65,keepR+radius+block*.7)
  const o=P(Math.cos(a)*at,Math.sin(a)*at)
  for(const row of raw)for(const x of row)if(ringOf(x)>1&&dist(x.c,o)<radius*(.75+.5*fbm(seed+44,x.c.x/150,x.c.z/150)))x.wet=true
 }else if(world.water==='Coast'){
  const a=radial||organic?r(45)*TAU:Math.floor(r(45)*4)*TAU/4,nx=Math.cos(a),nz=Math.sin(a)
  const at=Math.min(extent*.55,keepR+block*(1.05+.55*r(46)))
  let minDot=Infinity
  for(const row of raw)for(const x of row){
   const dot=x.c.x*nx+x.c.z*nz
   if(ringOf(x)>1&&dot>at+(fbm(seed+47,x.c.x/260,x.c.z/260)-.5)*block){
    x.wet=true
    if(!x.cut)minDot=Math.min(minDot,dot)
   }
  }
  sea={nx,nz,at:Number.isFinite(minDot)?minDot+block*.25:at}
 }
 const cellAt=(i:number,j:number)=>{
  const row=raw[i]
  if(!row)return
  return row[radial?(j+row.length)%row.length:j]
 }
 const solid=(x:Raw|undefined)=>!!x&&!x.cut
 const wetAt=(x:Raw|undefined)=>!!x&&!x.cut&&x.wet
 // Road segments, keyed by their parameter end points so cells can find their neighbors' edges.
 const roads:Road[]=[]
 const edgeKind=new Map<string,RoadKind>()
 const nodeWidth=new Map<string,number>()
 const canalBridges=new Map<string,{u:number;v:number;cls:RoadKind}>()
 const nodeKey=(u:number,v:number)=>(radial?Math.round(u)+':'+Math.round(((v%TAU)+TAU)%TAU*1e4):Math.round(u)+':'+Math.round(v))
 const segKey=(a:[number,number],b:[number,number])=>{const x=nodeKey(...a),y=nodeKey(...b);return x<y?x+'|'+y:y+'|'+x}
 const pending:{a:[number,number];b:[number,number];kind:RoadKind;dir:'u'|'v';bridge:boolean}[]=[]
 const addSeg=(a:[number,number],b:[number,number],cls:RoadKind,left:Raw|undefined,right:Raw|undefined,crossing:boolean,dir:'u'|'v',index:number)=>{
  if(!solid(left)&&!solid(right))return
  let kind=cls,bridge=false
  const lw=wetAt(left),rw=wetAt(right)
  if(lw&&rw){
   if(world.water==='River'&&crossing&&(cls==='arterial'||index%2===0)){kind=cls;bridge=true}
   else kind='none'
  }else if((lw||rw)&&(cls==='hedge'||cls==='canal'))kind='lane'
  if(left?.plaza||right?.plaza)kind=kind==='none'?'none':'arterial'
  edgeKind.set(segKey(a,b),kind)
  if(kind!=='none')pending.push({a,b,kind,dir,bridge})
  const w=carriage[kind]
  if(kind!=='hedge'&&kind!=='none')for(const p of [a,b]){const k=dir+nodeKey(...p);nodeWidth.set(k,Math.max(nodeWidth.get(k)??0,w))}
 }
 // u-lines: split where either neighboring band changes cell.
 for(let i=0;i<us.length;i++){
  const below=bands[i-1],above=bands[i]
  const cuts=[...new Set([...(below?.vs??[]),...(above?.vs??[])].map(v=>+v.toFixed(6)))].sort((a,b)=>a-b)
  for(let k=0;k+1<cuts.length;k++){
   const v0=cuts[k],v1=cuts[k+1],mid=(v0+v1)/2
   const find=(b:Band|undefined,bi:number)=>{if(!b)return;const j=b.vs.findIndex((v,n)=>n+1<b.vs.length&&mid>=v&&mid<=b.vs[n+1]);return j<0?undefined:cellAt(bi,j)}
   addSeg([us[i],v0],[us[i],v1],lineClass('u',i),find(below,i-1),find(above,i),riverAxis==='v','u',k)
  }
 }
 // v-lines within each band.
 for(const [i,b] of bands.entries()){
  const count=radial?b.vs.length-1:b.vs.length
  for(let j=0;j<count;j++){
   const cls=lineClass('v',j,i)
   addSeg([b.u0,b.vs[j]],[b.u1,b.vs[j]],cls,cellAt(i,j-1),j<b.vs.length-1?cellAt(i,j):undefined,riverAxis==='u'||riverAxis==='radial','v',j)
   if(world.water==='Canals'&&!radial&&cls!=='none'&&cls!=='hedge'&&(cls==='arterial'||j%2===0)){
    if(lineClass('u',i)==='canal'&&solid(cellAt(i,j))&&solid(cellAt(i-1,j))){
     const k=nodeKey(b.u0,b.vs[j])
     if(!canalBridges.has(k))canalBridges.set(k,{u:b.u0,v:b.vs[j],cls})
    }
   }
  }
 }
 for(const s of pending){
  const pts=sample(s.a,s.b),c=pts[Math.floor(pts.length/2)]
  const other=s.dir==='u'?'v':'u'
  roads.push({pts,kind:s.kind,w:carriage[s.kind],bridge:s.bridge,d:Math.hypot(c.x,c.z),ends:[nodeWidth.get(other+nodeKey(...s.a))??0,nodeWidth.get(other+nodeKey(...s.b))??0],seed:roads.length})
 }
 for(const cb of canalBridges.values()){
  const spanHalf=carriage.canal/2+1.2
  const pts=sample([cb.u-spanHalf,cb.v],[cb.u+spanHalf,cb.v]),c=pts[Math.floor(pts.length/2)]
  roads.push({pts,kind:cb.cls,w:Math.min(carriage[cb.cls],10.5),bridge:true,d:Math.hypot(c.x,c.z),ends:[0,0],seed:roads.length})
 }
 const cells:Cell[]=[]
 for(const [i,b] of bands.entries()){
  for(let j=0;j+1<b.vs.length;j++){
   const x=raw[i][j]
   if(x.cut)continue
   const va=b.vs[j],vb=b.vs[j+1]
   const sides:Side[]=[]
   const add=(a:[number,number],c:[number,number],other:Raw|undefined)=>sides.push({a,b:c,key:segKey(a,c),other:solid(other)?(other!.wet?1:0):undefined})
 add([b.u0,va],[b.u1,va],cellAt(i,j-1))
 const outer=bands[i+1],inner=bands[i-1]
 const splitAt=(n:Band|undefined)=>[va,...(n?.vs.filter(v=>v>va+1e-6&&v<vb-1e-6)??[]),vb]
 const o=splitAt(outer)
 for(let k=0;k+1<o.length;k++){
 const mid=(o[k]+o[k+1])/2,jj=outer?outer.vs.findIndex((v,n)=>n+1<outer.vs.length&&mid>=v&&mid<=outer.vs[n+1]):-1
 add([b.u1,o[k]],[b.u1,o[k+1]],jj>=0?cellAt(i+1,jj):undefined)
 }
 add([b.u1,vb],[b.u0,vb],cellAt(i,j+1))
 const n=splitAt(inner).reverse()
 for(let k=0;k+1<n.length;k++){
 const mid=(n[k]+n[k+1])/2,jj=inner?inner.vs.findIndex((v,m)=>m+1<inner.vs.length&&mid>=v&&mid<=inner.vs[m+1]):-1
 add([b.u0,n[k]],[b.u0,n[k+1]],jj>=0?cellAt(i-1,jj):undefined)
 }
 // Assemble the outline with an inset distance for every point's outgoing segment.
 const pts:Pt[]=[],pad:number[]=[],wat:number[]=[],shore:boolean[]=[]
 for(const s of sides){
 const kind=edgeKind.get(s.key)??lineClass('u',0)
 const half=carriage[kind]/2
 const seg=sample(s.a,s.b)
 const otherWet=s.other===1,landNext=s.other===0
 for(let k=0;k+1<seg.length;k++){
 pts.push(seg[k])
 pad.push(x.wet?(otherWet||s.other===undefined?0:half):half)
 wat.push(x.wet?(otherWet||s.other===undefined?0:half+(world.climate==='Tropical'||world.climate==='Arid'||world.water==='Lake'?16:2.6)):0)
 shore.push(x.wet&&landNext)
 }
 }
 const keepIdx:number[]=[]
 const tidy=clean(pts)
 // clean() may drop points; rebuild the per-point tables on the surviving ones.
 if(tidy.length!==pts.length){
 let k=0
 for(let m=0;m<pts.length&&k<tidy.length;m++)if(pts[m]===tidy[k]){keepIdx.push(m);k++}
 }else for(let m=0;m<pts.length;m++)keepIdx.push(m)
 const outline=keepIdx.map(m=>pts[m])
 if(outline.length<3||area(outline)<20)continue
 const padIn=keepIdx.map(m=>pad[m]),watIn=keepIdx.map(m=>wat[m])
 const cell:Cell={pts:outline,shore:keepIdx.map(m=>shore[m]),use:x.wet?'water':x.plaza?'plaza':'lots',ring:cellRing(i,j),d:x.d,seed:seed+i*977+j*131,height:0}
 cell.pad=inset(outline,padIn)??shrink(outline,padIn)
 if(x.wet)cell.water=inset(outline,watIn)??shrink(outline,watIn)
 cells.push(cell)
 }
 }
 let plaza:Pt[]
 if(radial){
 plaza=Array.from({length:64},(_,k)=>P(Math.cos(k/64*TAU)*(plazaR-ring0+3),Math.sin(k/64*TAU)*(plazaR-ring0+3)))
 cells.push({pts:plaza,pad:plaza,shore:[],use:'plaza',ring:0,d:0,seed,height:0})
 }else plaza=cells.find(c=>c.use==='plaza')?.pad??rect(P((keep.x0+keep.x1)/2,(keep.z0+keep.z1)/2),1,0,keep.x1-keep.x0,keep.z1-keep.z0)
 // Land use.
 let sportsLeft=world.sports?2:0
 const coreA=r(51)*TAU,coreAt=world.towers>.3?0:keepR+block*(1+r(52)*2)
 const core=P(Math.cos(coreA)*coreAt,Math.sin(coreA)*coreAt)
 const order=cells.filter(c=>c.use==='lots').sort((a,b)=>a.d-b.d)
 for(const c of order){
 const q=(k:number)=>randomAt(c.seed,k)
 const zone=fbm(seed+61,c.pts[0].x/420,c.pts[0].z/420,3)
 const near=c.ring<=1
 const coreFall=Math.exp(-Math.pow(dist(centroid(c.pts),core)/(380+block*2),2))
 c.height=Math.max(3,world.height*scale*(.55+.9*zone)*(1+world.towers*1.4*coreFall))
 if(world.open){
 c.use=world.green>.7?(q(1)<.62?'woods':'meadow'):q(1)<.2?'woods':'meadow'
 if(near&&q(2)<world.parking*2)c.use='parking'
 continue
 }
 if(rural){
 c.use=q(1)<world.green*.5?'woods':q(1)<world.green*.5+.12?'meadow':'farm'
 if(near&&q(2)<world.parking*1.6)c.use='parking'
 continue
 }
 if(near&&sportsLeft&&q(3)<.55){c.use='sports';sportsLeft--;continue}
 if(near&&q(4)<world.parking*1.25||c.ring===2&&q(4)<world.parking*.3){c.use='parking';continue}
 if(c.ring<=2&&q(5)<world.plazas*1.4||q(5)<world.plazas*.3){c.use='square';continue}
 if(fbm(seed+71,c.pts[0].x/330,c.pts[0].z/330,3)<world.green*.62+.08*(world.green>0?1:0)-.04||q(6)<world.green*.18){c.use='park';continue}
 const courtStyle=world.architecture==='Stucco'||world.architecture==='Brick'||world.streets==='Organic'&&world.height>11
 if(world.streets==='Superblock'){c.use='campus';continue}
 if(courtStyle&&c.height>=10&&q(7)<.7&&world.architecture!=='Industrial'){c.use='court';continue}
 c.use='lots'
 }
 // Buildings.
 const buildings:Building[]=[]
 const tone=(s:number)=>Math.floor(randomAt(s,99)*1e6)
 const push=(b:Omit<Building,'box'|'tone'|'d'>&{box?:Box})=>{
 const box=b.box??bounds(b.pts),c=box.c
 buildings.push({...b,box,tone:tone(b.seed),d:Math.hypot(c.x,c.z)})
 }
 const floors=(h:number)=>Math.max(1,Math.round(h/3.4))*3.4
 const buildLots=(c:Cell,ground:Pt[],q:(k:number)=>number,built:(k:number)=>boolean)=>{
  const house=c.height<9.5&&world.architecture!=='Industrial'
  const ware=world.architecture==='Industrial'
  const target=house?520:ware?4200:c.height>30?2400:1150
  const depth=house?34:ware?70:c.height>30?46:28
  for(const [k,lot] of subdivide(ground,target,depth,c.seed).entries()){
   const lotArea=area(lot)
   if(lotArea<60||!built(k))continue
   const s=c.seed*31+k
   const box=bounds(lot)
   if(house){
    const w=Math.min(box.len*.62,8+q(k+40)*8),d=Math.min(box.wid*.55,7+q(k+50)*5)
    if(w<5||d<5)continue
    const roof:Roof=world.architecture==='Stucco'&&world.climate!=='Tropical'?'flat':q(k+60)<.35||world.climate==='Tropical'?'hip':'gable'
    push({kind:'house',pts:rect(box.c,box.ux,box.uz,w,d),h:3+(q(k+70)<.5?2.9:0),podium:0,roof,round:false,seed:s})
   }else if(ware){
    const w=box.len-4,d=box.wid-6
    if(w<14||d<12)continue
    push({kind:'warehouse',pts:rect(box.c,box.ux,box.uz,w,d),h:7+q(k+70)*6,podium:0,roof:q(k+60)<.45?'saw':q(k+60)<.75?'gable':'flat',round:false,seed:s})
   }else{
    const tower=lotArea>800&&q(k+80)<world.towers*(c.height>world.height*scale*1.3?1.4:.35)
    const fp=inset(lot,.8+q(k+90)*1.2)??shrink(lot,[1.2])
    if(tower){
     const h=floors(Math.max(48,world.height*scale*2.4)*(.7+Math.pow(q(k+100),2)*1.3))
     const podium=floors(9+q(k+110)*8)
     const k2=.14+q(k+120)*.09
     const shaft=inset(fp,Math.min(box.len,box.wid)*k2)??rect(box.c,box.ux,box.uz,box.len*.52,box.wid*.52)
     push({kind:'tower',pts:fp,inner:shaft,h,podium,roof:'flat',round:q(k+130)<.18,seed:s})
    }else push({kind:'slab',pts:fp,h:floors(c.height*(.7+q(k+140)*.6)),podium:0,roof:'flat',round:false,seed:s})
   }
  }
 }
 for(const c of cells){
  if(!c.pad)continue
  const q=(k:number)=>randomAt(c.seed,k)
  const built=(k:number)=>randomAt(c.seed+5,k)<density+.12
  if(c.use==='lots'){
   const house=c.height<9.5&&world.architecture!=='Industrial'
   const ware=world.architecture==='Industrial'
   const side=house?2.2:ware?6:2.6
   const ground=inset(c.pad,side)??shrink(c.pad,[side])
   if(area(ground)<80)continue
   buildLots(c,ground,q,built)
  }else if(c.use==='court'){
   const outer=inset(c.pad,2.6)??shrink(c.pad,[2.6])
   const ob=bounds(outer)
   const depth=11+q(1)*3.5,inner=ob.len<125&&ob.wid<105?inset(outer,depth):undefined
   const h=floors(c.height*(.85+q(2)*.3))
   if(inner&&area(inner)>180&&area(outer)<7800){
    push({kind:'court',pts:outer,inner,h,podium:0,roof:world.architecture==='Concrete'||world.architecture==='Glass'?'flat':'hip',round:false,seed:c.seed})
   }else{
    buildLots(c,outer,q,built)
   }
  }else if(c.use==='campus'){
 const ground=inset(c.pad,9)
 if(!ground)continue
 const b=bounds(ground)
 const bar=14+q(1)*6,glass=world.architecture==='Glass'
 // Halls along the long sides, with a pavilion at one end, around a central green.
 const roof:Roof=glass||world.architecture==='Concrete'?'flat':'hip'
 const h=floors(Math.max(7,c.height*(.75+q(2)*.4)))
 const offset=(b.wid-bar)/2,keepOne=world.parking>.4&&q(3)<.5
 for(const s of [-1,1]){
 if(keepOne&&s>0)continue
 const len=b.len*(.55+q(4+s)*.3)
 if(!built(s+2))continue
 push({kind:glass?'slab':'hall',pts:rect(P(b.c.x-b.uz*s*offset+b.ux*(q(5+s)-.5)*(b.len-len),b.c.z+b.ux*s*offset+b.uz*(q(5+s)-.5)*(b.len-len)),b.ux,b.uz,len,bar),h,podium:0,roof,round:false,seed:c.seed+s})
 }
 if(b.len>90&&built(9)){
 const end=b.len/2-bar/2
 push({kind:glass?'slab':'hall',pts:rect(P(b.c.x+b.ux*end,b.c.z+b.uz*end),-b.uz,b.ux,Math.max(16,b.wid-2*bar-14),bar),h:floors(h*1.1),podium:0,roof,round:false,seed:c.seed+9})
 }
   if(keepOne&&b.wid>bar+16){
    c.parking=rect(P(b.c.x-b.uz*offset,b.c.z+b.ux*offset),b.ux,b.uz,Math.min(b.len*.68,54),Math.min(bar+4,26))
   }
  }else if(c.use==='farm'){
   if(q(1)<.45){
    const ground=inset(c.pad,8)
    if(!ground)continue
    const b=bounds(ground),at=P(b.c.x+b.ux*Math.min(b.len*.18,16),b.c.z+b.uz*Math.min(b.len*.18,16))
    if(inside(ground,at.x,at.z)){
     push({kind:'barn',pts:rect(at,b.ux,b.uz,22,12),h:6.5,podium:0,roof:'gable',round:false,seed:c.seed})
     const hc=P(at.x-b.uz*16,at.z+b.ux*16)
     if(inside(ground,hc.x,hc.z))push({kind:'house',pts:rect(hc,b.ux,b.uz,11,8),h:5.9,podium:0,roof:'gable',round:false,seed:c.seed+1})
     const silo=P(at.x+b.ux*14,at.z+b.uz*14)
     if(inside(ground,silo.x,silo.z))push({kind:'silo',pts:rect(silo,1,0,6,6),h:13+q(2)*6,podium:0,roof:'flat',round:true,seed:c.seed+2})
    }
   }
  }
 }
 return{world,extent,keep,plaza,radial,cells,roads,buildings,sea,stats:{buildings:buildings.length,roads:roads.length}}
}
/** Pull a polygon toward its centre when a clean offset is impossible. */
function shrink(pts:Pt[],d:number[]){
 const c=centroid(pts),avg=d.reduce((s,v)=>s+v,0)/Math.max(1,d.length)
 const reach=Math.max(1,Math.min(...pts.map(p=>dist(p,c))))
 const k=clamp(1-avg/reach,.2,1)
 return pts.map(p=>P(c.x+(p.x-c.x)*k,c.z+(p.z-c.z)*k))
}
/** Split a block into lots that front its streets: strips of a set depth, then frontages. */
export function subdivide(pts:Pt[],target:number,depth:number,seed:number){
 const out:Pt[][]=[]
 const go=(p:Pt[],n:number)=>{
 if(p.length<3)return
 const a=area(p)
 if(a<=target*1.35||n>9){out.push(p);return}
 const b=bounds(p)
 if(b.wid>depth*2.1){
 // Cut along the long side so both halves keep a street frontage.
 const t=.42+randomAt(seed,n*13+out.length)*.16
 const o=P(b.c.x-b.uz*b.wid*(t-.5),b.c.z+b.ux*b.wid*(t-.5))
 go(clip(p,o,b.uz,-b.ux),n+1);go(clip(p,o,-b.uz,b.ux),n+1)
 return
 }
 const [x,y]=halve(p,.38+randomAt(seed,n*7+out.length)*.24)
 go(x,n+1);go(y,n+1)
 }
 go(pts,0)
 return out.filter(p=>p.length>=3&&area(p)>1)
}
