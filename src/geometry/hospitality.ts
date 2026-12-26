import type {Frame,Pens} from './interiors'
import {shade,type Tone} from './surface'

/** Details for the room being visited. Everything here sits on an existing
 * wall, table or counter, keeping the floor plan and circulation unchanged. */
export function counterFace(f:Frame,p:Pens,a:number,b:number,v:number,h:number,wood:Tone){
 const n=Math.ceil((b-a)/.085)
 for(let i=0;i<n;i++){
  const u=a+(i+.5)*(b-a)/n
  f.box(p.s,u,v-.009,.125,(b-a)/n*.74,.022,h-.17,shade(wood,1.12+(i%5)*.047))
 }
 f.run(p.steel,a,b,v-.017,.12,.024,.024,'#ba9559')
 f.run(p.glow,a,b,v-.01,h-.037,.024,.014,'#ffd096')
 for(let u=a+.6;u<b;u+=1.15)f.lamp(p,u,v-.2,h-.07,1.18,.54,'#ffcd92')
}

export function placeSetting(f:Frame,p:Pens,u:number,v:number,du:number,dv:number){
 const x=u+.395*du,z=v+.395*dv,y=.76
 const porcelain='#fff9ec',silver='#e7e1ce'
 // Charger, rim, recessed plate and the linen laid across it.
 p.s.rod(f.point(x,z,y),f.point(x,z,y+.016),.09,porcelain,18,.124)
 p.s.rod(f.point(x,z,y+.016),f.point(x,z,y+.021),.095,'#d8cdb5',18)
 p.s.rod(f.point(x,z,y+.021),f.point(x,z,y+.023),.088,porcelain,18)
 f.box(p.s,x,z,y+.023,du?.16:.068,du?.068:.16,.009,'#8d5144')
 for(const k of [-.222,.222]){
  f.box(p.steel,x+k*dv,z-k*du,y+.002,du?.192:.013,du?.013:.192,.008,silver)
 }
 const gx=x-.15*du+.18*dv,gz=z-.15*dv-.18*du
 p.glass.rod(f.point(gx,gz,y),f.point(gx,gz,y+.113),.028,'#c6dde0',12,.036)
 p.steel.rod(f.point(gx,gz,y+.112),f.point(gx,gz,y+.116),.036,silver,12)
}

export function gallery(f:Frame,p:Pens,from:number,to:number,d:number,h:number,i:number,sign:string){
 if(to-from<3||h<2.25)return
 const tall=Math.min(.98,h-1.72),bottom=1.38,at=(from+to)/2
 const count=Math.min(5,Math.floor((to-from)/1.28)),step=(to-from)/count
 for(let j=0;j<count;j++){
  const u=from+(j+.5)*step
  const name=j===Math.floor(count/2)&&count>=3
  const key=name?sign:'art:'+(Math.abs(Math.round(u))+i)%4
  const width=name?step*.93:tall*.813
  f.box(p.s,u,d-.269,bottom-.061,width+.105,.056,tall+.122,'#30241f')
  f.box(p.s,u,d-.303,bottom-.034,width+.06,.02,tall+.068,name?'#322a22':'#eddcc5')
  f.sign(p,key,u,d-.326,bottom,tall,width)
  f.box(p.steel,u,d-.399,bottom+tall+.12,width*.67,.09,.057,'#9e804f')
  f.box(p.glow,u,d-.399,bottom+tall+.112,width*.62,.055,.011,'#ffe7ba')
  f.lamp(p,u,d-.63,bottom+tall+.025,1.49,.95,'#ffda9a')
 }
 f.lamp(p,at,d-1.1,h-.37,3.4,.48,'#ffe3bd')
}

/** Small objects share the room's rigid counter and sofa frames. The glass,
 * balcony slab, party walls and their stations remain the fitted ones. */
export function suiteFinish(frame:Frame,p:Pens,d:number,h:number,wood:Tone,seat:Tone,accent:Tone){
 const w=frame.width,top=w*.305,f=frame.rigid(0,0)
 const {s,steel,glow,glass}=p
 const oak='#a67b50',gold='#c59c63',ivory='#ece4d5',black='#28251f'
 // Window ledge, brass foot and fluted counter front.
 f.box(s,0,1,.998,2*top+.07,.624,.043,wood)
 f.box(steel,0,1.291,.122,2*top,.019,.027,gold)
 f.box(glow,0,1.29,.953,2*top,.016,.016,'#ffcf92')
 const n=Math.ceil(top*2/.082)
 for(let i=0;i<n;i++)f.box(s,top*((i+.5)*2/n-1),1.291,.157,top*1.48/n,.019,.776,shade(wood,i%4===0?.72:.85))
 // Two place settings, tumblers of water and a carafe.
 for(const sign of [-1,1]){
  const x=sign*top*.59
  f.box(s,x,1,1.042,.46,.335,.006,black)
  s.rod(f.point(x,1,1.048),f.point(x,1,1.068),.104,ivory,18,.134)
  f.box(s,x,1,1.068,.065,.176,.013,accent)
  for(const i of [-1,1])f.box(steel,x+i*.16,1,1.049,.012,.188,.009,'#efe3cd')
  const cup=x-sign*.185
  glass.rod(f.point(cup,.861,1.049),f.point(cup,.861,1.19),.035,'#c6dbe2',12,.046)
  steel.rod(f.point(cup,.861,1.189),f.point(cup,.861,1.194),.046,gold,12)
 }
 s.rod(f.point(0,.92,1.041),f.point(0,.92,1.249),.065,'#30463d',16,.061)
 s.rod(f.point(0,.92,1.249),f.point(0,.92,1.307),.061,'#345249',16,.026)
 s.rod(f.point(0,.92,1.307),f.point(0,.92,1.395),.026,'#2b4033',12)
 steel.rod(f.point(0,.92,1.38),f.point(0,.92,1.399),.028,gold,12)
 s.rod(f.point(0,.92,1.094),f.point(0,.92,1.185),.066,ivory,16)
 const width=Math.min(1.5,w*.46-.08)
 for(const side of [-1,1]){
  const mid=w*.23*side
  for(const dx of [-.25,.25])f.box(s,mid+dx*width,d*.65-.058,.46,width*.484,.65,.074,shade(seat,1.28))
  f.box(s,mid+width*.23*side,d*.65+.168,.534,Math.min(.38,width*.35),.17,.32,accent)
  f.box(s,mid-width*.14*side,d*.65+.166,.534,Math.min(.27,width*.25),.18,.26,ivory)
 }
 // A framed print behind the sofa and the door handle on the rear panel.
 f.box(steel,-w*.27+.37,d-.211,1.09,.174,.056,.033,gold)
 const size=Math.min(1.04,h-1.64)
 if(size>.4){
  f.box(s,w*.205,d-.14,1.29,size+.07,.06,size+.1,oak)
  f.box(s,w*.205,d-.182,1.32,size+.016,.03,size+.04,ivory)
  f.sign(p,'art:2',w*.205,d-.21,1.34,size,size)
 }
 f.box(s,0,d*.42,h-.272,w*.7,.246,.026,black)
 for(const side of [-1,1])f.box(steel,w*.27*side,d*.42,h-.25,.015,.015,.2,black)
}
