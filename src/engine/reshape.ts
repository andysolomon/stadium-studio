import {clamp,isSide,segments,sides,type BowlFloor,type Form,type Project,type Segment,type Spot} from '../model/project'
import {canopy,canopyHeight} from '../survey/sofi'
import {around,type SurveyId} from '../survey/rings'
import {cast,curve,fitRows,foot,headroom,leastStand,leastWall,rayPoint,readyStands,tenth} from './form'
import {builtRoof,enclosed,hasRoof,roofDepth,solve,topEdge,type Clash,type Layout} from './layout'
import {bowlFloor,flat,lerp,sample,shifted,venueOf} from './plan'

/* Everything the Shape view does to an outline: tracing one from a design, starting shapes, and moving points. */
export const shapeLayers=['front','rim','wall','edge','lift'] as const
export type ShapeLayer=typeof shapeLayers[number]
const turn=Math.PI*2
const mod=(v:number)=>((v%turn)+turn)%turn
const spot=(x:number,z:number,h=0):Spot=>({e:tenth(-z,400),s:tenth(x,400),h:tenth(clamp(h,0,200))})
export const pointsOf=(f:Form,layer:ShapeLayer)=>layer==='edge'||layer==='lift'?f.roof[layer]:f[layer]
const setPoints=(f:Form,layer:ShapeLayer,points:Spot[]):Form=>layer==='edge'||layer==='lift'?{...f,roof:{...f.roof,[layer]:points}}:{...f,[layer]:points}
export const hasHeight=(layer:ShapeLayer)=>layer!=='front'&&layer!=='rim'
export const leastPoints=(layer:ShapeLayer)=>layer==='lift'?0:4
export const mostPoints=(layer:ShapeLayer)=>layer==='lift'?16:24

/** Roof heights of the famous venues: at the edge, and over the middle of each side. */
const roofs:Partial<Record<SurveyId,{edge:number;mid:number;out:number;cover:Form['roof']['opening']['cover'];length?:number;width?:number}>>={
 mercedes:{edge:70,mid:90,out:4,cover:'Film'},crypto:{edge:40,mid:48,out:6,cover:'Solid',length:40,width:24},
 hardrock:{edge:46,mid:49,out:2,cover:'Open'},tottenham:{edge:43,mid:46,out:2,cover:'Open'},
}
function tracedRoof(p:Project,l:Layout):Form['roof']{
 const {plan}=l,id=p.layout.shape==='Surveyed'&&p.roof.kind==='Surveyed'?p.layout.survey:undefined,v=plan.venue
 if(id==='sofi'){
 const keep=canopy.outline.filter((_,i)=>[0,2,3,4,6,8,10,12,14,16,18,20,23,24,26,28,30,32,34,36].includes(i))
 return{edge:keep.map(([x,z])=>spot(x,z,canopyHeight(x,z))),lift:([[0,0],[0,90],[0,-90],[70,40],[-70,40],[60,180],[-40,180],[20,260]] as const).map(([x,z])=>spot(x,z,canopyHeight(x,z))),opening:{e:-4,s:2,length:180,width:120,cover:'Film'}}
 }
 const known=id&&roofs[id]
 if(v&&known){
 const at=(deg:number,k:number,h:number)=>{const a=deg*Math.PI/180,q=rayPoint(v.a,v.b,a,k*(around(v.outer,a)+known.out));return spot(q.x,q.z,h)}
 return{edge:Array.from({length:16},(_,i)=>at(i*22.5,1,known.edge)),lift:known.mid-known.edge>4?[0,90,180,270].map(d=>at(d,.5,known.mid)):[],
 opening:{e:0,s:0,length:known.length??v.opening![0]*2,width:known.width??v.opening![1]*2,cover:known.cover}}
 }
 const on=p.roof.kind!=='None'&&!builtRoof(p.roof.kind)&&l.zones.some(z=>z.decks.length&&hasRoof(p,z.side)),height=on?l.roofY:l.maxSeatY+8
 const edge=trace((part,t)=>{
 const z=l.zones[segments.indexOf(part)]
 const q=sample(plan,part,t,flat(lerp(z.back.d0,z.back.d1,t)+p.facade.offset+1.5,0),false)
 return spot(q.x,q.z,height)
 })
 // The opening comes out as wide as the gap the old canopy left.
 const gap=(part:'north'|'east')=>{
 const z=l.zones[segments.indexOf(part)],q=sample(plan,part,.5,shifted(z.back,p.facade.offset-(on?roofDepth(p,z):z.back.d0*.6)),false)
 return clamp(2*Math.abs(part==='north'?q.x:q.z),16,240)
 }
 const whole=on&&enclosed(p)&&p.roof.kind!=='Retractable'
 return{edge,lift:p.roof.kind==='Dome'&&on?[spot(0,0,height+p.roof.dome)]:[],opening:{e:0,s:0,length:tenth(gap('east')),width:tenth(gap('north')),cover:whole?'Solid':p.roof.kind==='Retractable'&&on?'Film':'Open'}}
}
/** Twelve points: three on each stand, with corners shared between neighbours. */
function trace(at:(part:Segment,t:number)=>Spot){
 return segments.flatMap(part=>(isSide(part)?[.16,.84]:[.5]).map(t=>at(part,t)))
}
/** The outlines of the design as it stands. A drawn stadium gives back its own. */
export function traceForm(p:Project,l:Layout):Form{
 if(p.layout.shape==='Freeform'&&p.layout.form)return p.layout.form
 const {plan}=l,v=plan.venue
 if(v){
 const ring=(d:(a:number)=>number,h:(a:number)=>number=()=>0)=>Array.from({length:16},(_,i)=>{const a=i*turn/16,q=rayPoint(v.a,v.b,a,d(a));return spot(q.x,q.z,h(a))})
 const depth=(a:number)=>{const q=mod(a)/turn*4,j=Math.floor(q);return lerp(plan.survey!.rows[j%4],plan.survey!.rows[(j+1)%4],clamp((q-j)*3-1,0,1))}
 return{front:ring(a=>around(v.front,a)),rim:ring(a=>Math.min(around(v.outer,a)-leastWall,v.rim?around(v.rim,a):around(v.front,a)+depth(a))),wall:ring(a=>around(v.outer,a),a=>around(v.wall,a)),grade:v.grade,mirror:'Off',roof:tracedRoof(p,l)}
 }
 const roofed=l.zones.some(z=>z.decks.length&&hasRoof(p,z.side))
 const of=(d:(part:Segment,t:number)=>number,h=0)=>trace((part,t)=>{const q=sample(plan,part,t,flat(d(part,t),0),false);return spot(q.x,q.z,h)})
 const zone=(part:Segment)=>l.zones[segments.indexOf(part)]
 // A side without a stand keeps a narrow walk between the pitch and the wall.
 const back=(part:Segment,t:number)=>zone(part).decks.length?lerp(zone(part).back.d0,zone(part).back.d1,t)-zone(part).decks.at(-1)!.config.rear:leastStand+2
 const high=roofed?l.roofY-p.roof.thickness:l.maxSeatY+1
 return{
 front:of((part,t)=>zone(part).decks.length?lerp(zone(part).front.d0,zone(part).front.d1,t):1),
 rim:of(back),wall:of((part,t)=>zone(part).decks.length?lerp(zone(part).back.d0,zone(part).back.d1,t)+p.facade.offset:leastStand+leastWall+3,high),
 grade:0,mirror:'Off',roof:tracedRoof(p,l),
 }
}
/** Puts drawn outlines in charge of a project, and gives each stand the rows they ask for. */
export function applyForm(p:Project,form:Form,refit=true){
 if(p.layout.shape!=='Freeform'){
 // The walls of most famous venues are landmark pieces that go with the survey. A copy gets ordinary ones.
 if(p.layout.survey){for(const k of sides)if(!p.stands[k].locked)p.stands[k].facade=true;p.roof.opacity=1}
 p.layout.shape='Freeform';delete p.layout.survey
 p.layout.floor??=bowlFloor(p)
 readyStands(p)
 if(p.roof.kind!=='None')p.roof.kind='Freeform'
 }
 p.layout.form=form
 if(refit)fitRows(p,venueOf(p)!)
}
/** Drawn outlines with a sculpted roof over them, cleared of the seats. A locked stand keeps its canopy as it is. */
export function sculptRoof(p:Project,form:Form,refit=true){
 applyForm(p,form,refit)
 for(const k of sides)if(!p.stands[k].locked)p.stands[k].roof=true
 p.roof.kind='Freeform';clearRoof(p)
}
export function raiseRoof(f:Form,clash:Clash):Form{
 // Lifting every point by the same amount lifts the whole surface by that much.
 const by=Math.max(.5,Math.ceil((headroom+.2-clash.gap)*2)/2)
 const up=(points:Spot[])=>points.map(q=>({...q,h:clamp(tenth(q.h+by),0,200)}))
 return{...f,roof:{...f.roof,edge:up(f.roof.edge),lift:up(f.roof.lift)}}
}
/** A drawn roof that clears the seats, for a project whose outlines were just set. */
export function clearRoof(p:Project){
 for(let i=0;i<3;i++){
 const clash=p.roof.kind==='Freeform'?solve(p,false).clash:undefined
 if(!clash||!p.layout.form)return
 p.layout.form=raiseRoof(p.layout.form,clash)
 }
}

type Row=[e:number,s:number,h?:number,sharp?:1]
const row=(list:Row[]):Spot[]=>list.map(([e,s,h=0,sharp])=>({e,s,h,...sharp?{sharp:true}:{}}))
const oval=(a:number,b:number,h:number,n:number)=>Array.from({length:n},(_,i):Row=>{const t=i/n*turn,c=Math.cos(t),s=Math.sin(t),k=(Math.abs(c)**2.3+Math.abs(s)**2.3)**(-1/2.3);return[c*k*a,s*k*b,h]})
const pitchside:Row[]=[[60,0],[55,37],[0,42],[-55,37],[-60,0],[-55,-37],[0,-42],[55,-37]]
/** Drawn around a floor of 121 by 84 m. */
const starts:Record<string,{rim:Row[];wall:Row[];edge:Row[];lift?:Row[];opening:[length:number,width:number,cover:'Open'|'Film'|'Solid',e?:number]}>={
 Sweep:{rim:[[103,0],[90,64],[0,86],[-84,64],[-98,0],[-86,-62],[0,-88],[88,-66]],wall:[[112,0,22],[98,72,22],[0,95,24],[-93,72,24],[-107,0,24],[-95,-71,24],[0,-97,26],[97,-75,22]],
 edge:[[128,6,36],[112,74,40],[46,112,48],[-40,110,47],[-112,88,32],[-196,66,9],[-214,30,5],[-150,-40,27],[-92,-92,42],[0,-116,52],[88,-96,46]],lift:[[58,0,55],[-62,0,55]],opening:[112,76,'Film']},
 Saddle:{rim:[[92,0],[86,62],[0,104],[-86,62],[-92,0],[-86,-62],[0,-104],[86,-62]],wall:[[101,0,18],[95,71,24],[0,113,36],[-95,71,24],[-101,0,18],[-95,-71,24],[0,-113,36],[95,-71,24]],
 edge:[[108,0,34],[100,76,46],[0,121,64],[-100,76,46],[-108,0,34],[-100,-76,46],[0,-121,64],[100,-76,46]],opening:[140,100,'Open']},
 Wedge:{rim:[[84,0],[78,56],[0,74],[-92,66],[-112,0],[-92,-66],[0,-74],[78,-56]],wall:[[93,0,16],[88,66,16],[0,84,22],[-102,76,32],[-121,0,36],[-102,-76,32],[0,-84,22],[88,-66,16]],
 edge:[[98,-70,28,1],[98,70,28,1],[0,96,38],[-128,92,60,1],[-146,0,66],[-128,-92,60,1],[0,-96,38]],opening:[124,88,'Open',8]},
 Ring:{rim:oval(102,82,0,8),wall:oval(112,92,26,8),edge:oval(118,98,44,10),opening:[132,96,'Open']},
}
export const starters=Object.keys(starts)
/** A starting shape, set back around a floor of any size without changing how deep its stands are. */
export function starterForm(name:string,floor:BowlFloor):Form{
 const a=floor.length/2,b=floor.width/2,q=starts[name]
 // Two metres of clear floor in front of the first row.
 const place=(points:Row[])=>row(points).map(v=>{const t=Math.atan2(v.s/42,v.e/60.5);return{...v,e:tenth(v.e+(a-58.5)*Math.cos(t),400),s:tenth(v.s+(b-40)*Math.sin(t),400)}})
 const [length,width,cover,e=0]=q.opening
 return{front:place(pitchside),rim:place(q.rim),wall:place(q.wall),grade:0,mirror:'Off',roof:{edge:place(q.edge),lift:place(q.lift??[]),opening:{e,s:0,length:clamp(length+2*a-121,16,260),width:clamp(width+2*b-84,14,260),cover}}}
}

const reflect=(f:Form,v:{e:number;s:number})=>f.mirror==='North and south'?{e:v.e,s:-v.s}:{e:-v.e,s:v.s}
const offAxis=(f:Form,v:{e:number;s:number})=>Math.abs(f.mirror==='North and south'?v.s:v.e)
/** The point on the other side of the mirror line. */
export function twin(f:Form,layer:ShapeLayer,i:number){
 const points=pointsOf(f,layer),p=points[i]
 if(f.mirror==='Off'||!p)return-1
 const at=reflect(f,p);let best=-1,near=4
 for(const [j,q] of points.entries()){const d=Math.hypot(q.e-at.e,q.s-at.s);if(j!==i&&d<near){near=d;best=j}}
 return best
}
/** Nearest and farthest a point may sit from the middle in the direction it was dragged. */
function limits(f:Form,pitch:{length:number;width:number},layer:ShapeLayer,angle:number){
 const path=(k:'front'|'rim'|'wall')=>curve(f[k]),c=Math.cos(angle),s=Math.sin(angle)
 const out=(k:'front'|'rim'|'wall')=>cast(path(k),0,0,c,s)?.r??0
 if(layer==='front'){
 const edge=1/Math.max(Math.abs(c)/(pitch.length/2+2.5),Math.abs(s)/(pitch.width/2+2.5))
 return[edge,Math.max(edge,out('rim')-leastStand-1)]
 }
 if(layer==='rim')return[out('front')+leastStand+1,340]
 return[out('rim')+leastWall+1.5,360]
}
/** Moves the wall out where the seats have grown into it. */
function pushWall(f:Form):Form{
 const rim=curve(f.rim)
 return{...f,wall:f.wall.map(q=>{
 const r=Math.hypot(q.e,q.s)||1,need=(cast(rim,0,0,q.e/r,q.s/r)?.r??0)+leastWall+1.5
 return need>r?{...q,e:tenth(q.e*need/r,400),s:tenth(q.s*need/r,400)}:q
 })}
}
/** Moves a point, keeping it between its neighbours and the outlines either side of it. */
export function movePoint(f:Form,p:Project,layer:ShapeLayer,i:number,e:number,s:number,mate=twin(f,layer,i)):Form{
 const points=[...pointsOf(f,layer)],n=points.length
 const now=points[i],o=f.roof.opening
 if(!now)return f
 if(f.mirror!=='Off'&&mate<0){if(f.mirror==='North and south')s=0;else e=0}
 e=clamp(e,-380,380);s=clamp(s,-380,380)
 if(layer==='lift'){
 const r=Math.hypot(e-o.e,s-o.s),far=cast(curve(f.roof.edge),o.e,o.s,(e-o.e)/(r||1),(s-o.s)/(r||1))?.r??0
 if(r>far-2){const k=Math.max(0,far-2)/r;e=o.e+(e-o.e)*k;s=o.s+(s-o.s)*k}
 }else{
 const c=layer==='edge'?{e:o.e,s:o.s}:{e:0,s:0},angle=(q:{e:number;s:number})=>Math.atan2(q.s-c.s,q.e-c.e)
 // Outlines run one way round, so a point stays between the points either side of it.
 const prev=angle(points[(i+n-1)%n]),next=angle(points[(i+1)%n]),way=Math.sign(points.reduce((sum,q,j)=>{const r=points[(j+1)%n];return sum+(q.e-c.e)*(r.s-c.s)-(r.e-c.e)*(q.s-c.s)},0))||1
 const span=mod(way*(next-prev)),asked=mod(way*(angle({e,s})-prev)),held=mod(way*(angle(now)-prev))
 const t=prev+way*(asked>.04&&asked<span-.04?asked:held)
 const [near,far]=layer==='edge'?[18,380]:limits(f,p.sport,layer,t)
 const r=clamp(Math.hypot(e-c.e,s-c.s),near,far)
 e=c.e+Math.cos(t)*r;s=c.s+Math.sin(t)*r
 }
 const to={...now,e:tenth(e,400),s:tenth(s,400)}
 points[i]=to
 if(mate>=0)points[mate]={...points[mate],...reflect(f,to)}
 const next=setPoints(f,layer,points)
 return layer==='rim'?pushWall(next):next
}
export function setPoint(f:Form,layer:ShapeLayer,i:number,change:Partial<Pick<Spot,'h'|'sharp'>>,mate=twin(f,layer,i)):Form{
 const h=change.h===undefined?{}:{h:tenth(clamp(change.h,layer==='wall'?3:2,160))}
 return setPoints(f,layer,pointsOf(f,layer).map((q,j)=>j===i||j===mate?{...q,...change,...h}:q))
}
/** Adds a point where it changes nothing yet: on the outline, or on the roof surface. Returns its index too. */
export function addPoint(f:Form,layer:ShapeLayer,e:number,s:number,height:(e:number,s:number)=>number):{form:Form;index:number}|undefined{
 const points=pointsOf(f,layer),pair=f.mirror!=='Off'&&offAxis(f,{e,s})>3
 if(points.length+(pair?2:1)>mostPoints(layer))return
 const insert=(list:Spot[],e:number,s:number)=>{
 const near=curve(list).reduce((best,q)=>Math.hypot(q.e-e,q.s-s)<Math.hypot(best.e-e,best.s-s)?q:best)
 list.splice(near.i+1,0,{e:tenth(near.e),s:tenth(near.s),h:tenth(clamp(near.h,0,200))})
 return near.i+1
 }
 const list=[...points]
 if(layer==='lift'){
 const add=(v:{e:number;s:number})=>list.push({e:tenth(v.e),s:tenth(v.s),h:tenth(clamp(height(v.e,v.s),2,160))})-1
 const on=pair||f.mirror==='Off'?{e,s}:f.mirror==='North and south'?{e,s:0}:{e:0,s},index=add(on)
 if(pair)add(reflect(f,{e,s}))
 return{form:setPoints(f,layer,list),index}
 }
 let index=insert(list,e,s)
 if(pair){const at=reflect(f,list[index]),other=insert(list,at.e,at.s);if(other<=index)index++}
 else if(f.mirror!=='Off')list[index]={...list[index],...f.mirror==='North and south'?{s:0}:{e:0}}
 return{form:setPoints(f,layer,list),index}
}
export function removePoint(f:Form,layer:ShapeLayer,i:number):Form{
 const mate=twin(f,layer,i),left=pointsOf(f,layer).filter((_,j)=>j!==i&&j!==mate)
 return left.length<leastPoints(layer)?f:setPoints(f,layer,left)
}
/** Copies the south or east half over the other one, and keeps them alike from then on. */
export function mirrorForm(f:Form,mirror:Form['mirror']):Form{
 let next:Form={...f,mirror}
 if(mirror==='Off')return next
 const key=mirror==='North and south'?'s':'e'
 next.roof={...f.roof,opening:{...f.roof.opening,[key]:0}}
 const half=(points:Spot[])=>points.filter(q=>q[key]>4),middle=(points:Spot[])=>points.filter(q=>Math.abs(q[key])<=4).map(q=>({...q,[key]:0}))
 for(const layer of shapeLayers){
 const points=pointsOf(f,layer),c=layer==='edge'?next.roof.opening:{e:0,s:0},limit=mostPoints(layer)
 let mid=middle(points),list=[...mid,...half(points),...half(points).map(q=>({...q,[key]:-q[key]}))]
 if(layer!=='lift'){
 // Two points must sit on the line itself, or the outline would pinch there.
 if(mid.length<2){
 const path=curve(points),cross=path.flatMap((q,i)=>{const r=path[(i+1)%path.length];if(q[key]*r[key]>0||q[key]===r[key])return[];const t=q[key]/(q[key]-r[key]);return[{e:tenth(lerp(q.e,r.e,t)),s:tenth(lerp(q.s,r.s,t)),h:tenth(lerp(q.h,r.h,t)),[key]:0} as Spot]})
 const other=key==='s'?'e':'s'
 for(const q of cross)if(mid.every(m=>Math.abs(m[other]-q[other])>8))mid.push(q)
 list=[...mid,...half(points),...half(points).map(q=>({...q,[key]:-q[key]}))]
 }
 list.sort((p,q)=>Math.atan2(p.s-c.s,p.e-c.e)-Math.atan2(q.s-c.s,q.e-c.e))
 }
 if(list.length<=limit&&list.length>=leastPoints(layer))next=setPoints(next,layer,list)
 }
 return next
}
/** Seat height at the rim, so its line can be drawn where the last row is. */
export function rimHeight(l:Layout,e:number,s:number){
 const v=l.plan.venue
 const at=v?foot(v.a,v.b,s,-e).angle:undefined
 for(const z of l.zones){
 const info=l.plan.parts[segments.indexOf(z.part)],d=z.decks.at(-1)
 if(!d)continue
 if(at!==undefined){
 for(const a of [at,at-turn])if(a>=info.from-1e-6&&a<=info.to+1e-6)return topEdge(l.plan,d,clamp((a-info.from)/(info.to-info.from),0,1)).y
 }
 }
 if(at===undefined){
 let best=Infinity,y=0
 for(const z of l.zones)if(z.decks.length)for(let i=0;i<=8;i++){const q=topEdge(l.plan,z.decks.at(-1)!,i/8),d=Math.hypot(q.x-s,q.z+e);if(d<best){best=d;y=q.y}}
 return y
 }
 return 1
}
