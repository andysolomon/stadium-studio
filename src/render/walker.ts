/**
 * A visitor on foot. They stand on what faces up under them, stop at whatever stands in their way between the knee and
 * the head, and duck under what hangs lower than their eyes, so a wall stays a wall and a ceiling a ceiling.
 *
 * The drawing is what they meet: every triangle of every solid part, whichever way it faces and however far off the
 * camera draws it from. All in metres.
 */
import type {BufferGeometry,Vector3} from 'three'

/** A part of the model as the walker meets it: its geometry and how far an exploded view has lifted it. */
export type Solid={geometry:BufferGeometry;position:{x:number;y:number;z:number}}
/** What a visitor on foot can meet: everything drawn but the seats, the crowd, the lamps and the lettering. */
export const meets=(i:{mesh:object&{visible:boolean};tag:{layer:string;finish:string}})=>i.mesh.visible&&!('isInstancedMesh' in i.mesh)&&!['seats','lighting','crowd'].includes(i.tag.layer)&&i.tag.finish!=='lamp'&&i.tag.finish!=='graphic'
export const walk={
 /** The tallest step up. Seating rows rise by up to 0.62 m, and a table or a counter is taller. */
 rise:.62,
 /** The longest step down. Past it there is an edge, and the visitor stops. */
 drop:.81,
 /** How far ahead of the eye the body reaches, and to each side. */
 reach:.3,side:.24,
 /** The crown of the head over the eye. */
 crown:.12,
 /** No one goes under what is lower than this. Between it and their own height they duck. */
 duck:1.3,
 /** The longest move made at once, so a fast visitor does not pass through a rail or over a stair. */
 stride:.15,
 /** Where no floor is drawn, outside the site, the ground lies here. */
 ground:-.67,
 /** A surface this steep or less is a floor: about 54 degrees. */
 slope:.59,
}

const size=1.5
/** The triangles of a geometry by where they lie on plan, so a question about one place reads only what is near it. */
class Grid{
 private p:ArrayLike<number>;private index:ArrayLike<number>
 private x0=0;private z0=0;private nx=1;private nz=1;private cell=size
 private start:Uint32Array;private list:Uint32Array;private seen:Uint32Array;private stamp=0
 constructor(g:BufferGeometry){
  const p=this.p=g.getAttribute('position').array,index=this.index=g.index?g.index.array:Uint32Array.from({length:p.length/3},(_,i)=>i)
  if(!g.boundingBox)g.computeBoundingBox()
  const box=g.boundingBox!,n=index.length/3
  this.x0=box.min.x;this.z0=box.min.z
  // A very large part, such as the ground round the site, takes larger cells.
  this.cell=Math.max(size,(box.max.x-box.min.x)/256,(box.max.z-box.min.z)/256)
  this.nx=Math.max(1,Math.ceil((box.max.x-box.min.x)/this.cell+1e-9));this.nz=Math.max(1,Math.ceil((box.max.z-box.min.z)/this.cell+1e-9))
  const count=new Uint32Array(this.nx*this.nz+1)
  const span=(t:number)=>{
   const a=index[t]*3,b=index[t+1]*3,c=index[t+2]*3
   return[this.col(Math.min(p[a],p[b],p[c])),this.col(Math.max(p[a],p[b],p[c])),this.row(Math.min(p[a+2],p[b+2],p[c+2])),this.row(Math.max(p[a+2],p[b+2],p[c+2]))]
  }
  for(let t=0;t<n*3;t+=3){const [a,b,c,d]=span(t);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)count[i*this.nz+j+1]++}
  for(let i=1;i<count.length;i++)count[i]+=count[i-1]
  this.start=count
  const fill=count.slice(0,-1)
  this.list=new Uint32Array(count[count.length-1])
  for(let t=0;t<n*3;t+=3){const [a,b,c,d]=span(t);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)this.list[fill[i*this.nz+j]++]=t}
  this.seen=new Uint32Array(n)
 }
 private col(x:number){return Math.min(this.nx-1,Math.max(0,Math.floor((x-this.x0)/this.cell)))}
 private row(z:number){return Math.min(this.nz-1,Math.max(0,Math.floor((z-this.z0)/this.cell)))}
 /** Every triangle that may reach into this rectangle of the plan, once each, as three places in `p`. */
 each(x0:number,x1:number,z0:number,z1:number,visit:(p:ArrayLike<number>,a:number,b:number,c:number)=>void){
  const {p,index,list,start,seen}=this,stamp=++this.stamp
  for(let i=this.col(x0),m=this.col(x1);i<=m;i++)for(let j=this.row(z0),n=this.row(z1);j<=n;j++){
   const k=i*this.nz+j
   for(let at=start[k];at<start[k+1];at++){
    const t=list[at]
    if(seen[t/3]===stamp)continue
    seen[t/3]=stamp
    visit(p,index[t]*3,index[t+1]*3,index[t+2]*3)
   }
  }
 }
}
const grids=new WeakMap<BufferGeometry,Grid>()
const gridOf=(g:BufferGeometry)=>{let grid=grids.get(g);if(!grid){grid=new Grid(g);grids.set(g,grid)}return grid}

export type Stop={/** How far along the move it stands, in metres. */at:number;/** The way it runs on plan, to slide along. Zero for a post. */tx:number;tz:number}
/** What is drawn round one place: the questions a walker asks of it. */
export class Surroundings{
 /** `foot` is how wide a crack between two floors a foot bridges. The drawing has none; ground made of blocks does. */
 constructor(private solids:readonly Solid[],private foot=0){}
 private near(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,visit:(p:ArrayLike<number>,a:number,b:number,c:number,dx:number,dy:number,dz:number)=>void){
  for(const {geometry:g,position:o} of this.solids){
   if(!g.boundingBox)g.computeBoundingBox()
   const b=g.boundingBox!
   if(x1<b.min.x+o.x||x0>b.max.x+o.x||z1<b.min.z+o.z||z0>b.max.z+o.z||y1<b.min.y+o.y||y0>b.max.y+o.y)continue
   gridOf(g).each(x0-o.x,x1-o.x,z0-o.z,z1-o.z,(p,i,j,k)=>visit(p,i,j,k,o.x,o.y,o.z))
  }
 }
 /** Where the surfaces over or under a place are cut by a plumb line between two heights. `floors` keeps only what can be stood on. */
 private plumb(x:number,z:number,low:number,high:number,floors:boolean,found:(y:number)=>void){
  this.near(x,x,low,high,z,z,(p,a,b,c,dx,dy,dz)=>{
   const ax=p[a]+dx,az=p[a+2]+dz,ux=p[b]+dx-ax,uz=p[b+2]+dz-az,vx=p[c]+dx-ax,vz=p[c+2]+dz-az,det=ux*vz-uz*vx
   if(Math.abs(det)<1e-10)return
   const px=x-ax,pz=z-az,s=(px*vz-pz*vx)/det
   if(s< -1e-6||s>1.000001)return
   const t=(ux*pz-uz*px)/det
   if(t< -1e-6||s+t>1.000001)return
   const ay=p[a+1],uy=p[b+1]-ay,vy=p[c+1]-ay,y=ay+s*uy+t*vy+dy
   if(y<low||y>high)return
   // The plan area over the true area is how level it lies.
   if(floors&&Math.abs(det)<walk.slope*Math.hypot(uy*vz-uz*vy,det,ux*vy-uy*vx))return
   found(y)
  })
 }
 /** The highest floor at a place between two heights. */
 floor(x:number,z:number,low:number,high:number){
  let best:number|undefined
  const found=(y:number)=>{if(best===undefined||y>best)best=y}
  this.plumb(x,z,low,high,true,found)
  if(best===undefined&&this.foot)for(const [i,k] of [[1,0],[-1,0],[0,1],[0,-1]])this.plumb(x+i*this.foot,z+k*this.foot,low,high,true,found)
  return best
 }
 /** The lowest thing over a place between two heights, whatever it is. */
 ceiling(x:number,z:number,low:number,high:number){
  let best:number|undefined
  this.plumb(x,z,low,high,false,y=>{if(best===undefined||y<best)best=y})
  return best
 }
 /** The first thing a body meets going from one place to another on plan, between two heights. */
 sweep(ax:number,az:number,bx:number,bz:number,low:number,high:number):Stop|undefined{
  const length=Math.hypot(bx-ax,bz-az)
  if(length<1e-9)return
  const ux=(bx-ax)/length,uz=(bz-az)/length
  let best:Stop|undefined
  const cut:number[]=[]
  this.near(Math.min(ax,bx),Math.max(ax,bx),low,high,Math.min(az,bz),Math.max(az,bz),(p,a,b,c,dx,dy,dz)=>{
   const y0=p[a+1]+dy,y1=p[b+1]+dy,y2=p[c+1]+dy
   if(Math.max(y0,y1,y2)<low||Math.min(y0,y1,y2)>high)return
   const x0=p[a]+dx-ax,z0=p[a+2]+dz-az,x1=p[b]+dx-ax,z1=p[b+2]+dz-az,x2=p[c]+dx-ax,z2=p[c+2]+dz-az
   // How far each corner stands to the side of the line walked, and how far along it.
   const s0=x0*uz-z0*ux,s1=x1*uz-z1*ux,s2=x2*uz-z2*ux
   if(s0>1e-7&&s1>1e-7&&s2>1e-7||s0< -1e-7&&s1< -1e-7&&s2< -1e-7)return
   if(Math.abs(s0)<=1e-7&&Math.abs(s1)<=1e-7&&Math.abs(s2)<=1e-7)return
   const u0=x0*ux+z0*uz,u1=x1*ux+z1*uz,u2=x2*ux+z2*uz
   cut.length=0
   const edge=(sa:number,ua:number,ya:number,sb:number,ub:number,yb:number)=>{
    if(sa>0===sb>0&&sa!==0&&sb!==0||sa===sb)return
    const t=sa/(sa-sb)
    cut.push(ua+(ub-ua)*t,ya+(yb-ya)*t)
   }
   edge(s0,u0,y0,s1,u1,y1);edge(s1,u1,y1,s2,u2,y2);edge(s2,u2,y2,s0,u0,y0)
   if(cut.length<4)return
   // The triangle crosses the walked plane along one line. Keep the part of it within the body's rectangle.
   let pu=cut[0],py=cut[1],qu=cut[2],qy=cut[3]
   if(cut.length>4&&Math.abs(qu-pu)+Math.abs(qy-py)<1e-9){qu=cut[4];qy=cut[5]}
   // One corner on the plane and nothing through it is a touch, not a crossing.
   if(Math.abs(qu-pu)+Math.abs(qy-py)<1e-9)return
   let t0=0,t1=1
   const clip=(from:number,by:number,least:number,most:number)=>{
    if(Math.abs(by)<1e-12)return from>=least&&from<=most
    const a=(least-from)/by,b=(most-from)/by
    t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))
    return t0<=t1
   }
   if(!clip(pu,qu-pu,0,length)||!clip(py,qy-py,low,high))return
   const at=Math.min(pu+(qu-pu)*t0,pu+(qu-pu)*t1)
   if(best&&at>=best.at)return
   // A wall is slid along square to the way it faces, and a rail or a counter along its longest side.
   const nx=(y1-y0)*(z2-z0)-(z1-z0)*(y2-y0),nz=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0),flat=Math.hypot(nx,nz)
   const ny=(z1-z0)*(x2-x0)-(x1-x0)*(z2-z0)
   let tx=0,tz=0
   if(flat>.7*Math.hypot(nx,ny,nz)){tx=-nz/flat;tz=nx/flat}
   else{
    let long=0
    for(const [ex,ez] of [[x1-x0,z1-z0],[x2-x1,z2-z1],[x0-x2,z0-z2]]){const d=Math.hypot(ex,ez);if(d>long){long=d;tx=ex/d;tz=ez/d}}
    if(long<.25)tx=tz=0
   }
   best={at,tx,tz}
  })
  return best
 }
}

/** Where a visitor's feet are, and how far a low ceiling has them stooped. */
export class Walker{
 /** How far the eye is held under its own height, in metres. */
 stoop=0
 /** `foot` is how wide a crack in the floor is stepped over. See Surroundings. */
 constructor(private foot=0){}
 /** Forget the stoop: the camera has been put somewhere else. */
 reset(){this.stoop=0}
 /**
  * Move the eye at `position` by `v` on plan as far as the building allows, keeping it `eye` over the floor. Returns
  * the move made, which is shorter than the one asked for at a wall and turned along it where that is possible.
  */
 move(solids:readonly Solid[],position:Vector3,v:{x:number;z:number},eye:number){
  const around=new Surroundings(solids,this.foot),start={x:position.x,y:position.y,z:position.z}
  let feet=position.y-eye+this.stoop
  // A camera that was put somewhere off the floor comes down onto it first.
  if(this.standing(around,position.x,position.z,feet)===undefined){
   const under=around.floor(position.x,position.z,position.y-eye-6,position.y)
   if(under!==undefined){feet=under;this.stoop=0}
  }
  const length=Math.hypot(v.x,v.z),steps=Math.max(1,Math.ceil(length/walk.stride))
  let x=position.x,z=position.z,dx=v.x/steps,dz=v.z/steps
  for(let i=0;i<steps;i++){
   let next=this.step(around,x,z,feet,dx,dz,eye)
   if(typeof next==='object'&&'tx' in next){
    // Stopped: carry on along what stands in the way, where that leads anywhere.
    const along=dx*next.tx+dz*next.tz
    if(Math.abs(along)<1e-4)break
    dx=next.tx*along;dz=next.tz*along
    next=this.step(around,x,z,feet,dx,dz,eye)
    if('tx' in next)break
   }
   if('tx' in next)break
   x=next.x;z=next.z;feet=next.feet;this.stoop=next.stoop
  }
  position.set(x,feet+eye-this.stoop,z)
  return{x:position.x-start.x,y:position.y-start.y,z:position.z-start.z}
 }
 /** The floor a visitor with their feet at this height is standing on, if any. */
 private standing(around:Surroundings,x:number,z:number,feet:number){
  return around.floor(x,z,feet-walk.drop,feet+walk.rise)
 }
 private step(around:Surroundings,x:number,z:number,feet:number,dx:number,dz:number,eye:number):{x:number;z:number;feet:number;stoop:number}|Stop{
  const d=Math.hypot(dx,dz)
  if(d<1e-9)return{x,z,feet,stoop:this.stoop}
  const ux=dx/d,uz=dz/d,nx=x+dx,nz=z+dz,low=feet+walk.rise+.03,high=feet+Math.min(walk.duck,eye+walk.crown)
  const ahead=around.sweep(x,z,nx+ux*walk.reach,nz+uz*walk.reach,low,high)
  if(ahead)return ahead
  // Shoulders: nothing may stand close on either side of where the body will be.
  for(const side of [-1,1]){
   const beside=around.sweep(nx,nz,nx-uz*side*walk.side,nz+ux*side*walk.side,low,high)
   if(beside)return{at:0,tx:beside.tx,tz:beside.tz}
  }
  const none={at:0,tx:0,tz:0}
  const floor=around.floor(nx,nz,feet-walk.drop,feet+walk.rise)??(Math.abs(walk.ground-feet)<=walk.drop?walk.ground:undefined)
  if(floor===undefined)return none
  // Test either side of the head as well as ahead and behind. At a
  // sloping soffit a clear centre line need not clear both shoulders.
  const top=floor+eye+walk.crown
  let clear=top
  for(const k of [0,1,-1,2,-2]){
   const along=Math.abs(k)===1?k*walk.reach:0,side=Math.abs(k)===2?k*walk.side/2:0
   const y=around.ceiling(nx+ux*along-uz*side,nz+uz*along+ux*side,floor+walk.rise+.03,top)
   if(y!==undefined&&y<clear)clear=y
  }
  if(clear-floor<Math.min(walk.duck,eye+walk.crown))return none
  return{x:nx,z:nz,feet:floor,stoop:Math.max(0,top-clear)}
 }
}
