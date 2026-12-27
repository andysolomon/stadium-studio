import {clamp,corners,sides,type BowlFloor,type Form,type Project,type Spot,type Stand} from '../model/project'
import {around,type Sculpt,type Venue} from '../survey/rings'

/*
 * Turns the outlines drawn in the Shape view into the per-degree rings the rest of the engine builds on.
 * World x is south and world z is west, so a point at (e, s) stands at x = s, z = -e.
 */
const turn=Math.PI*2,rad=Math.PI/180
const mod=(v:number,m:number)=>((v%m)+m)%m
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
/** Least depth of a stand, and the least room between its last row and the wall. */
export const leastStand=6,leastWall=2
/** Clear height wanted between a seat and the underside of the roof. */
export const headroom=2.6
const apron=9

export type CurvePoint={e:number;s:number;h:number;i:number}
/** Closed curve through the points. A sharp point stops the curve dead, so it keeps a corner. */
export function curve(points:readonly Spot[],steps=14):CurvePoint[]{
 const n=points.length,out:CurvePoint[]=[]
 const span=(a:Spot,b:Spot)=>Math.hypot(b.e-a.e,b.s-a.s)||.01
 for(let i=0;i<n;i++){
 const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n],d=points[(i+2)%n],run=span(b,c)
 const slope=(u:Spot,v:Spot,w:Spot)=>{const k=v.sharp?0:run/(span(u,v)+span(v,w));return{e:(w.e-u.e)*k,s:(w.s-u.s)*k,h:(w.h-u.h)*k}}
 const from=slope(a,b,c),to=slope(b,c,d)
 for(let j=0;j<steps;j++){
 const t=j/steps,t2=t*t,t3=t2*t
 const at=(k:'e'|'s'|'h')=>(2*t3-3*t2+1)*b[k]+(t3-2*t2+t)*from[k]+(3*t2-2*t3)*c[k]+(t3-t2)*to[k]
 out.push({e:at('e'),s:at('s'),h:at('h'),i})
 }
 }
 return out
}
/** Where a ray last crosses a closed curve. `r` can be negative, for a curve just inside the start. */
export function cast(path:readonly {e:number;s:number;h:number}[],e:number,s:number,de:number,ds:number,least=0){
 let r=-Infinity,h=0
 for(let i=0;i<path.length;i++){
 const a=path[i],b=path[(i+1)%path.length],x=b.e-a.e,y=b.s-a.s,den=de*y-ds*x
 if(Math.abs(den)<1e-9)continue
 const far=((a.e-e)*y-(a.s-s)*x)/den,t=((a.e-e)*ds-(a.s-s)*de)/den
 if(far>r&&far>=least&&t>=-1e-6&&t<=1+1e-6){r=far;h=mix(a.h,b.h,t)}
 }
 return r===-Infinity?undefined:{r,h}
}
/** Smooth surface through every point given: a thin plate spline. */
export function plate(points:readonly Spot[]){
 const n=points.length,size=n+3,scale=100
 const bend=(d:number)=>d<1e-6?0:d*Math.log(d)*.5
 const m=Array.from({length:size},()=>new Float64Array(size+1))
 for(const [i,p] of points.entries()){
 for(const [j,q] of points.entries())m[i][j]=bend(((p.e-q.e)/scale)**2+((p.s-q.s)/scale)**2)
 m[i][i]+=.0004
 m[i][n]=m[n][i]=1;m[i][n+1]=m[n+1][i]=p.e/scale;m[i][n+2]=m[n+2][i]=p.s/scale;m[i][size]=p.h
 }
 for(let c=0;c<size;c++){
 let pivot=c
 for(let r=c+1;r<size;r++)if(Math.abs(m[r][c])>Math.abs(m[pivot][c]))pivot=r
 const row=m[pivot];m[pivot]=m[c];m[c]=row
 const head=m[c][c]||1e-9
 for(let r=0;r<size;r++){
 const f=r===c?0:m[r][c]/head
 if(f)for(let k=c;k<=size;k++)m[r][k]-=f*m[c][k]
 }
 }
 const w=m.map((r,i)=>r[size]/(r[i]||1e-9))
 return(e:number,s:number)=>{
 let h=w[n]+w[n+1]*e/scale+w[n+2]*s/scale
 for(let i=0;i<n;i++)h+=w[i]*bend(((points[i].e-e)/scale)**2+((points[i].s-s)/scale)**2)
 return h
 }
}
/** The opening has rounded corners: a superellipse of this order. */
const order=3
export function sculpt(form:Form,thickness:number):Sculpt{
 const {edge,lift,opening:o}=form.roof,path=curve(edge),surface=plate([...edge,...lift]),center={x:o.s,z:-o.e}
 const outer=Float64Array.from({length:360},(_,d)=>cast(path,o.e,o.s,-Math.sin(d*rad),Math.cos(d*rad))?.r??24)
 const reach=(a:number)=>{
 const far=around(outer,a),hole=(Math.abs(Math.sin(a)/(o.length/2))**order+Math.abs(Math.cos(a)/(o.width/2))**order)**(-1/order)
 return{inner:Math.max(1,Math.min(hole,far-4)),outer:far}
 }
 return{
 key:JSON.stringify([form.roof,thickness]),cover:o.cover,thickness,center,reach,
 edge:path.map(p=>({x:p.s,y:surface(p.e,p.s),z:-p.e})),
 height:(x,z)=>surface(-z,x),
 covers:(x,z)=>{
 const dx=x-center.x,dz=z-center.z,r=Math.hypot(dx,dz),at=reach(Math.atan2(dz,dx))
 return r<=at.outer&&(o.cover!=='Open'||r>=at.inner)
 },
 }
}
/** Nearest point of the base ellipse: its angle, and the distance out along the normal there. */
export function foot(a:number,b:number,x:number,z:number){
 // Walk the angle until the normal passes through the point. Both axes are positive here.
 const px=Math.abs(x),pz=Math.abs(z)
 let lo=0,hi=Math.PI/2
 for(let i=0;i<40;i++){
 const t=(lo+hi)/2,c=Math.cos(t),s=Math.sin(t),nx=c/b,nz=s/a
 // Positive while the point lies further round than this normal.
 if((pz-s*a)*nx-(px-c*b)*nz>0)lo=t;else hi=t
 }
 const t=(lo+hi)/2,c=Math.cos(t),s=Math.sin(t),k=1/Math.hypot(c/b,s/a)
 const d=((px-c*b)*c/b+(pz-s*a)*s/a)*k
 const angle=x<=0?(z<=0?t:turn-t):(z<=0?Math.PI-t:Math.PI+t)
 return{angle:mod(angle,turn),d}
}
/** Point at an angle of the base ellipse, some way out along the normal. */
export function rayPoint(a:number,b:number,angle:number,d:number){
 const c=Math.cos(angle),s=Math.sin(angle),nx=-c/b,nz=-s/a,k=1/Math.hypot(nx,nz)
 return{x:-c*b+nx*k*d,z:-s*a+nz*k*d,nx:nx*k,nz:nz*k}
}
function hash(values:Iterable<number>){
 let h=2166136261
 for(const v of values){h^=Math.round(v*100);h=Math.imul(h,16777619)}
 return (h>>>0).toString(36)
}
/** Which outlines stand behind one part of the bowl, so that moving a point rebuilds only the stands it touches. */
export function ringKey(v:Venue,from:number,to:number){
 const a=Math.floor(from/rad)-1,n=Math.ceil(to/rad)+1-a
 return hash([v.front,v.rim??v.outer,v.outer,v.wall].flatMap(ring=>Array.from({length:n+1},(_,i)=>ring[mod(a+i,360)])))
}
/** The floor, pulled in where the front row comes closer than its edge. */
export function baseEllipse(form:Form,floor:BowlFloor){
 const a=floor.length/2,b=floor.width/2
 const k=Math.min(1,...curve(form.front,6).map(p=>Math.hypot(p.e/a,p.s/b)))
 return{a:a*k,b:b*k}
}
function build(form:Form,floor:BowlFloor,thickness?:number,open?:readonly boolean[]):Venue{
 const {a,b}=baseEllipse(form,floor),roof=thickness===undefined?undefined:sculpt(form,thickness)
 const paths=[form.front,form.rim,form.wall].map(p=>curve(p))
 const front=new Float64Array(360),rim=new Float64Array(360),outer=new Float64Array(360),wall=new Float64Array(360)
 let reach=0,top=0
 for(let d=0;d<360;d++){
 const p=rayPoint(a,b,d*rad,0),hit=paths.map(path=>cast(path,-p.z,p.x,-p.nz,p.nx,-Math.min(a,b)*.3))
 front[d]=hit[0]?.r??0
 rim[d]=Math.max(front[d]+leastStand,hit[1]?.r??0)
 outer[d]=Math.max(rim[d]+leastWall,hit[2]?.r??0)
 const at=rayPoint(a,b,d*rad,outer[d]),h=Math.max(form.grade+3,hit[2]?.h??8)
 // A wall under the roof stops at its underside.
 wall[d]=roof&&roof.covers(at.x,at.z)?Math.max(2,Math.min(h,roof.height(at.x,at.z)-roof.thickness-.4)):h
 reach=Math.max(reach,Math.hypot(at.x,at.z));top=Math.max(top,wall[d])
 }
 // The paving takes in whatever the roof reaches over.
 const ground=Array.from({length:120},(_,i)=>{
 const t=-i*turn/120,x=Math.cos(t),z=Math.sin(t)
 const out=cast(paths[2],0,0,-z,x)?.r??reach,over=roof?cast(roof.edge.map(p=>({e:-p.z,s:p.x,h:0})),0,0,-z,x)?.r??0:0
 const r=Math.max(out+apron,over+7)
 return[x*r,z*r] as const
 })
 let eave:number|undefined
 if(roof){
 eave=Infinity
 for(let i=0;i<72;i++){
 const t=i*turn/72,{inner,outer}=roof.reach(t)
 for(let j=0;j<=6;j++){
 const r=mix(inner,outer,j/6),h=roof.height(roof.center.x+Math.cos(t)*r,roof.center.z+Math.sin(t)*r)
 if(!j)eave=Math.min(eave,h)
 top=Math.max(top,h)
 }
 }
 if(roof.cover!=='Open')top=Math.max(top,roof.height(roof.center.x,roof.center.z))
 eave-=roof.thickness
 }
 // Where no seats join two stands, they meet at the corner of the pitch with a gangway between them.
 const bend=foot(a,b,-floor.width/2,-floor.length/2).angle/rad,joints:NonNullable<Venue['joints']>={}
 for(const [i,k] of corners.entries())if(open?.[i]){const at=i%2?(i+1)*90-bend:i*90+bend;joints[k]=[at-1.5,at+1.5]}
 const key='drawn '+hash([a,b,form.grade,...front,...rim,...outer,...wall,...ground.flat(),...(open??[]).map(b=>b?1:0)])
 return{name:'Drawn',joints,a,b,grade:form.grade,front,rim,outer,wall,eave,top,apron,ground,key,toJSON:()=>key,drawn:{reach:Math.max(...ground.map(p=>Math.hypot(...p))),roof}}
}
const recent=new Map<string,Venue>()
export function drawn(form:Form,floor:BowlFloor,thickness?:number,open?:readonly boolean[]):Venue{
 const id=JSON.stringify([form,floor.length,floor.width,thickness,open]),known=recent.get(id)
 if(known)return known
 const v=build(form,floor,thickness,open)
 recent.set(id,v)
 if(recent.size>12)recent.delete(recent.keys().next().value!)
 return v
}

/** Where each tier starts behind the front line, and where the last one ends. */
export function standDepth(s:Stand){
 const starts:number[]=[]
 let d=s.offset
 for(const [i,t] of s.tiers.entries()){
 const prev=s.tiers[i-1]
 d+=t.front-(prev?Math.min(t.overhang,Math.max(0,prev.rows*prev.depth-1)):0)
 starts.push(d)
 d+=t.rows*t.depth+(t.landing>0&&t.landing<t.rows?t.crossAisle:0)
 }
 return{starts,end:d}
}
/** Share of each stand in the rows at an angle. Corners run from one stand to the next. */
function shares(angle:number,joints?:Venue['joints']){
 const j=Math.floor(mod(angle/rad,360)/90)%4,joint=joints?.[corners[j]]??[j*90+30,j*90+60]
 return{j,next:(j+1)%4,t:clamp((mod(angle/rad,360)-joint[0])/(joint[1]-joint[0]),0,1)}
}
/** Depth of seating the drawn rim asks of each stand. */
function wanted(v:Venue){
 const need=[0,0,0,0]
 // Sides first. A corner only asks for what the stands beside it do not already give.
 for(const between of [false,true])for(let d=0;d<360;d++){
 const {j,next,t}=shares(d*rad,v.joints),depth=v.rim![d]-v.front[d],corner=t>0&&t<1
 if(corner!==between)continue
 if(!corner){const k=t?next:j;need[k]=Math.max(need[k],depth)}
 else{
 const short=depth-mix(need[j],need[next],t)
 if(short>0){need[j]+=short;need[next]+=short}
 }
 }
 return need
}
/** Gives every stand enough rows to reach the drawn rim. The rim then cuts each row to length. */
export function fitRows(p:Project,v:Venue){
 const need=wanted(v)
 for(const [i,side] of sides.entries()){
 const s=p.stands[side]
 if(s.locked||!s.enabled)continue
 while(true){
 const k=s.tiers.length-1,t=s.tiers[k]
 if(t.locked)break
 const room=need[i]-standDepth(s).starts[k]
 const rows=Math.ceil((room-.1)/t.depth)
 if(rows<3&&k>0){s.tiers.pop();continue}
 t.rows=clamp(rows,2,100)
 break
 }
 }
}
/** A change to the rows of a drawn stadium moves its rim and wall by as much, so the new rows are not cut off again. */
export function followRows(p:Project,from:Project,v?:Venue):Form|undefined{
 const form=p.layout.form
 if(!v?.drawn||!form||p.layout.shape!=='Freeform')return
 const move=sides.map(k=>p.stands[k].enabled&&from.stands[k].enabled?standDepth(p.stands[k]).end-standDepth(from.stands[k]).end:0)
 if(move.every(d=>Math.abs(d)<.01))return
 const {a,b}=v
 const push=(points:Spot[])=>points.map(q=>{
 const at=foot(a,b,q.s,-q.e),{j,next,t}=shares(at.angle,v.joints),d=mix(move[j],move[next],t)
 if(!d)return q
 const to=rayPoint(a,b,at.angle,Math.max(leastStand,at.d+d))
 return{...q,e:tenth(-to.z,400),s:tenth(to.x,400)}
 })
 return{...form,rim:push(form.rim),wall:push(form.wall)}
}
export const tenth=(v:number,limit=Infinity)=>clamp(Math.round(v*10)/10,-limit,limit)
/** Plain stands, joined all the way round, whose front row stands on the drawn line. */
export function readyStands(p:Project){
 for(const k of sides){
 const s=p.stands[k]
 if(s.locked)continue
 s.roof=true
 s.offset=0;s.start=0;s.end=0
 if(!s.tiers[0].locked)s.tiers[0].front=0
 }
 for(const k of corners)if(['Suite tower','Scoreboard','Entrance','Support','Square','Diagonal','Reduced'].includes(p.corners[k].type))p.corners[k].type='Rounded'
}
