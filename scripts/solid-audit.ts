// bun scripts/solid-audit.ts [--compiled] [--sport <name>] [preset numbers] > solid.json
// Holds what the Roblox game makes solid against what a player sees close up, both ways round. `floating` is a solid
// top with room to stand on it and nothing drawn there: somebody would stand on air. `hollow` is a broad surface that
// is drawn facing up, with room over it, and has nothing solid in it or close under it: somebody would fall through.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {makePreset,templates} from '../src/model/presets'
import {blocks} from '../roblox/tests/ground'
import {drawn} from '../roblox/tests/drawing'

/** The grid, in metres. A place counts only if the places beside it do not explain it either, so an edge a hand out is let pass. */
const cell=.25
/** How far over or under what is drawn somebody may stand, and the height that is enough to stand in. */
const off=.13,room=1.3,fall=1.2
/** What people are meant to pass through, or cannot be taken for a floor. The screens and masts of the equipment, and the steel under a roof, are out of anyone's reach. */
const passes=(layer:string,finish:string,name:string)=>layer==='equipment'||layer==='roof'&&finish==='metal'||layer==='lighting'||layer==='site'||layer==='seats'||layer==='crowd'||['lamp','graphic','plants','crowd','water'].includes(finish)||name==='Playing equipment'
type Found={what:string;area:number;at:number[]}
export type Report={id:number;name:string;floating:Found[];hollow:Found[]}

/** The cells under a triangle, each with its height there. */
function cover(a:number[],b:number[],c:number[],visit:(i:number,k:number,y:number)=>void){
 const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx
 if(Math.abs(det)<1e-9)return
 const x0=Math.ceil(Math.min(a[0],b[0],c[0])/cell-1e-6),x1=Math.floor(Math.max(a[0],b[0],c[0])/cell+1e-6),z0=Math.ceil(Math.min(a[2],b[2],c[2])/cell-1e-6),z1=Math.floor(Math.max(a[2],b[2],c[2])/cell+1e-6)
 for(let i=x0;i<=x1;i++)for(let k=z0;k<=z1;k++){
  const px=i*cell-a[0],pz=k*cell-a[2],s=(px*vz-pz*vx)/det,t=(ux*pz-uz*px)/det
  if(s<-1e-6||t<-1e-6||s+t>1.000001)continue
  visit(i,k,a[1]+s*(b[1]-a[1])+t*(c[1]-a[1]))
 }
}
/** Heights by cell, kept in flat lists that are put in order once. */
class Heights{
 private cells:number[]=[];private lows:number[]=[];private highs:number[]=[];private ids:number[]=[]
 private start=new Map<number,number>();private order=new Uint32Array()
 static key=(i:number,k:number)=>(i+4096)*8192+k+4096
 add(i:number,k:number,low:number,high:number,id:number){this.cells.push(Heights.key(i,k));this.lows.push(low);this.highs.push(high);this.ids.push(id)}
 ready(){
  // Counted into place and not compared, as there are millions.
  for(const c of this.cells)this.start.set(c,(this.start.get(c)??0)+1)
  let sum=0
  for(const [c,n] of this.start){this.start.set(c,sum);sum+=n}
  const next=new Map(this.start);this.order=new Uint32Array(sum)
  for(const [i,c] of this.cells.entries()){const n=next.get(c)!;this.order[n]=i;next.set(c,n+1)}
 }
 some(i:number,k:number,test:(low:number,high:number)=>boolean){
  const key=Heights.key(i,k)
  for(let n=this.start.get(key)??Infinity;n<this.order.length&&this.cells[this.order[n]]===key;n++)if(test(this.lows[this.order[n]],this.highs[this.order[n]]))return true
  return false
 }
 each(visit:(i:number,k:number,low:number,high:number,id:number)=>void){
  for(let n=0;n<this.cells.length;n++)visit(Math.floor(this.cells[n]/8192)-4096,this.cells[n]%8192-4096,this.lows[n],this.highs[n],this.ids[n])
 }
}
export function audit(id:number,sport?:string):Report{
 const p=makePreset(id)
 if(sport)p.sport.kind=sport as typeof p.sport.kind
 const solid=new Heights(),tops=new Heights(),seen=new Heights(),broad=new Heights(),names:string[]=[],parts:string[]=[]
 // Each block covers every cell it stands over from its underside to its top.
 for(const {name,key,boxes:b,triangles:t} of blocks(sport?p:id)){
  const n=names.push(name+' · '+key.replace(/^(north|south|east|west|ne|nw|se|sw)/,'*'))-1
  const piece=(faces:number[][][],stand:boolean)=>{
   const over=new Map<string,[number,number,number,number]>()
   for(const f of faces)for(let j=1;j<f.length-1;j++)cover(f[0],f[j],f[j+1],(i,k,y)=>{const o=over.get(i+','+k);if(!o)over.set(i+','+k,[i,k,y,y]);else{o[2]=Math.min(o[2],y);o[3]=Math.max(o[3],y)}})
   for(const [i,k,low,high] of over.values()){solid.add(i,k,low,high,n);if(stand)tops.add(i,k,low,high,n)}
  }
  for(let i=0;i<b.length;i+=15){
   const [cx,cy,cz,ux,uy,uz,nx,ny,nz,long,deep,wide]=b.slice(i,i+12),wx=uy*nz-uz*ny,wy=uz*nx-ux*nz,wz=ux*ny-uy*nx
   const at=(u:number,v:number,w:number)=>[cx+ux*u*long/2+nx*v*deep/2+wx*w*wide/2,cy+uy*u*long/2+ny*v*deep/2+wy*w*wide/2,cz+uz*u*long/2+nz*v*deep/2+wz*w*wide/2]
   const faces=[0,1,2].flatMap(axis=>[-1,1].map(side=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,c])=>{const k=[0,0,0];k[axis]=side;k[(axis+1)%3]=a;k[(axis+2)%3]=c;return at(k[0],k[1],k[2])})))
   // The top of a wall is an edge and not a place to stand.
   piece(faces,Math.abs(ny)>.5&&Math.min(long,wide)>.3)
  }
  for(let i=0;i<t.length;i+=10){
   const q=[t.slice(i,i+3),t.slice(i+3,i+6),t.slice(i+6,i+9)],[u,v]=[1,2].map(j=>q[j].map((x,m)=>x-q[0][m])),nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],size=Math.hypot(nx,ny,nz)
   if(size<1e-9)continue
   const d=(ny>0?-1:1)*t[i+9]/size,low=q.map(([x,y,z])=>[x+nx*d,y+ny*d,z+nz*d])
   piece([q,low],Math.abs(ny)/size>.5)
  }
 }
 for(const {job,part} of drawn(p,1)){
  const {geometry:g,name,layer,finish}=part,a=g.attributes.position.array,index=g.index!.array,n=parts.push(job+' · '+name)-1,through=passes(layer,finish,name)
  for(let i=0;i<index.length;i+=3){
   const [q,r,s]=[index[i],index[i+1],index[i+2]].map(j=>[a[j*3],a[j*3+1],a[j*3+2]]),u=r.map((x,m)=>x-q[m]),v=s.map((x,m)=>x-q[m]),nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],size=Math.hypot(nx,ny,nz)
   if(size<1e-9||Math.abs(ny)/size<.3)continue
   // A roof is one sheet, which can face either way. The top of a handrail is long enough, and too narrow for a floor.
   const narrow=size/Math.max(Math.hypot(...u),Math.hypot(...v),Math.hypot(...u.map((x,m)=>x-v[m])))<.2
   const floor=!through&&(ny/size>.5||finish==='roof')&&size>.3&&!narrow
   cover(q,r,s,(x,z,y)=>{seen.add(x,z,y,y,n);if(floor)broad.add(x,z,y,y,n)})
  }
 }
 for(const h of [solid,tops,seen,broad])h.ready()
 const near=(h:Heights,i:number,k:number,test:(low:number,high:number)=>boolean)=>h.some(i,k,test)||h.some(i+1,k,test)||h.some(i-1,k,test)||h.some(i,k+1,test)||h.some(i,k-1,test)
 // Nothing else solid over it: not a block it is buried in, nor one lying on it, which is then what is stood on.
 const clear=(i:number,k:number,y:number,skin:number)=>!solid.some(i,k,(low,high)=>high>y+skin&&low<y+room)
 const tally=(from:Heights,label:string[],bad:(i:number,k:number,high:number)=>boolean)=>{
  const out=new Map<string,Found>(),once=new Set<string>()
  from.each((i,k,_,y,n)=>{
   const key=i+','+k+','+Math.round(y*5)+','+n
   if(once.has(key)||!bad(i,k,y))return
   once.add(key)
   const f=out.get(label[n])
   if(f)f.area+=cell*cell;else out.set(label[n],{what:label[n],area:cell*cell,at:[i*cell,+y.toFixed(2),k*cell]})
  })
  return[...out.values()].map(f=>({...f,area:Math.round(f.area*10)/10})).sort((a,b)=>b.area-a.area)
 }
 return{id,name:p.name,
  floating:tally(tops,names,(i,k,y)=>!near(seen,i,k,low=>Math.abs(low-y)<=off)&&clear(i,k,y,.02)),
  hollow:tally(broad,parts,(i,k,y)=>!near(solid,i,k,(low,high)=>high>=y-fall&&low<=y+off)&&clear(i,k,y,off))}
}
if(process.argv[1]?.endsWith('solid-audit.ts')){
 const args=process.argv.slice(2),s=args.indexOf('--sport'),sport=s<0?undefined:args.splice(s,2)[1],ids=args.filter(a=>!a.startsWith('--')).map(Number)
 if(!args.includes('--compiled'))execFileSync('bun',[join(import.meta.dirname,'../roblox/compile/build.ts')],{stdio:['ignore',2,2]})
 const all=(ids.length?ids:templates.map((_,i)=>i)).map(id=>{const r=audit(id,sport);for(const k of ['floating','hollow'] as const)console.error(r.id,r.name,k,r[k].filter(f=>f.area>=.5).slice(0,8).map(f=>`${f.what} ${f.area} m² at ${f.at}`).join('; ')||'none');return r})
 console.log(JSON.stringify(all))
}
