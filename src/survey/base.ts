export type Base={a:number;b:number;corner?:number}
/**
 * Point on the base outline at an angle, with the direction its rays leave in. An ellipse is taken at its own angle. A base
 * with straight sides gives each side 30 degrees either way of its middle and each corner the 30 between them.
 */
export function basePoint(v:Base,theta:number){
 const c=Math.cos(theta),s=Math.sin(theta)
 if(v.corner===undefined){
 const nx=-c/v.b,nz=-s/v.a,k=1/Math.hypot(nx,nz)
 return{x:-c*v.b,z:-s*v.a,nx:nx*k,nz:nz*k}
 }
 const t=((theta*180/Math.PI)%360+360)%360,quarter=Math.floor(t/90),f=t-quarter*90,odd=quarter%2===1
 // Worked out for the quarter from -X to -Z, and turned into place.
 const r=v.corner,long=v.a-r,wide=v.b-r,turn=Math.PI/2
 const g=odd?90-f:f
 let x:number,z:number,nx=-1,nz=0
 if(g<30){x=-v.b;z=-long*g/30}
 else if(g>60){x=-wide*(90-g)/30;z=-v.a;nx=0;nz=-1}
 else{const q=(g-30)/30*turn;nx=-Math.cos(q);nz=-Math.sin(q);x=-wide+nx*r;z=-long+nz*r}
 const sx=quarter===0||quarter===3?1:-1,sz=quarter<2?1:-1
 return{x:x*sx,z:z*sz,nx:nx*sx,nz:nz*sz}
}
/** How far a ray from the base travels before it meets a circle round the centre, at an angle in degrees. */
export function reach(base:Base,degree:number,radius:number){
 const p=basePoint(base,degree*Math.PI/180),along=p.x*p.nx+p.z*p.nz
 return Math.sqrt(along*along+radius*radius-p.x*p.x-p.z*p.z)-along
}
