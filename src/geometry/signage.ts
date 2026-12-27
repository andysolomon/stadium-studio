/**
 * Lettering for the interiors: one image that holds every sign a venue's concourses use, and where each sits in it.
 * Rooms and walls show a piece of it on a flat panel. The layout is worked out without drawing, so geometry can be
 * built and tested where there is no canvas.
 */
import type {Texture} from 'three'
import type {Look,Place} from '../interiors/look'
import {paintCanvas} from './canvas'

/** A sign's place in the image, as texture coordinates: left, bottom, right, top. */
export type Cell=readonly [number,number,number,number]
export type Signs={map?:Texture;cells:Record<string,Cell>;aspect:Record<string,number>}
type Draw=(c:CanvasRenderingContext2D,w:number,h:number)=>void
type Entry={id:string;w:number;h:number;draw:Draw}
const ink='#f4f1e8',width=2048,gutter=6
/** How many numbered or lettered ways in have a sign of their own. The numbers start again after these. */
export const gateSigns=24
/** The same wording on the painted atlas and on native in-game signs. */
export function wayfinding(look:Look){
 const w=look.words
 const text:Record<string,string>={stairs:w.stairs,lifts:w.lifts,exit:w.exit,escalator:'ESCALATORS',ramp:'RAMP',spiral:'SPIRAL RAMP',
  toilets:w.toilets,women:w.women,men:w.men,accessible:w.accessible,aid:w.firstAid,guest:w.guest,staff:w.staff,shop:look.shop,club:look.club}
 if(look.gates==='Compass')for(const side of ['north','east','south','west'])text['gate:'+side]=side.toUpperCase()+' '+w.gate
 else if(look.gates!=='Plain')for(let i=0;i<gateSigns;i++)text['gate:'+i]=w.gate+' '+(look.gates==='Letters'?String.fromCharCode(65+i):i+1)
 for(const mode of ['stairs','lifts','escalator','ramp']){
  text['left:'+mode]='◀   '+text[mode]
  text['right:'+mode]=text[mode]+'   ▶'
 }
 return text
}
export const pictograms=['women','men','accessible','aid','lift','stairs','escalator','food','drink','shirt'] as const
export type Pictogram=typeof pictograms[number]

const channel=(hex:string,i:number)=>parseInt(hex.slice(1+2*i,3+2*i),16)
const pale=(hex:string)=>(.299*channel(hex,0)+.587*channel(hex,1)+.114*channel(hex,2))/255>.6
const tint=(hex:string,k:number)=>'#'+[0,1,2].map(i=>Math.round(Math.min(255,channel(hex,i)*k)).toString(16).padStart(2,'0')).join('')
function words(c:CanvasRenderingContext2D,text:string,x:number,y:number,size:number,most:number,weight=800,align:CanvasTextAlign='center'){
 c.font=`${weight} ${size}px Inter, "Helvetica Neue", Arial, sans-serif`;c.textAlign=align;c.textBaseline='middle'
 c.fillText(text,x,y,most)
}
/** A pictogram in a square of side `s` with its middle at `x`, `y`, in the current fill. */
function pictogram(c:CanvasRenderingContext2D,kind:Pictogram,x:number,y:number,s:number){
 const u=s/10
 c.save();c.translate(x,y);c.lineWidth=u*.9;c.lineCap='round';c.lineJoin='round';c.strokeStyle=c.fillStyle
 const head=(dx=0,dy=-3.4)=>{c.beginPath();c.arc(dx*u,dy*u,1.05*u,0,Math.PI*2);c.fill()}
 if(kind==='men'){head();c.fillRect(-1.5*u,-2*u,3*u,3.4*u);c.fillRect(-1.5*u,1.2*u,1.3*u,3.4*u);c.fillRect(.2*u,1.2*u,1.3*u,3.4*u)}
 else if(kind==='women'){head();c.beginPath();c.moveTo(-1*u,-2*u);c.lineTo(1*u,-2*u);c.lineTo(2.4*u,2.2*u);c.lineTo(-2.4*u,2.2*u);c.fill();c.fillRect(-1.2*u,2.2*u,1*u,2.4*u);c.fillRect(.2*u,2.2*u,1*u,2.4*u)}
 else if(kind==='accessible'){
  head(-.6,-3.5);c.beginPath();c.moveTo(-.6*u,-2.1*u);c.lineTo(-.6*u,.6*u);c.lineTo(2*u,.6*u);c.lineTo(3*u,3.2*u);c.stroke()
  c.beginPath();c.moveTo(-.6*u,-.9*u);c.lineTo(1.6*u,-.9*u);c.stroke()
  c.beginPath();c.arc(-.4*u,1.8*u,2.6*u,Math.PI*.35,Math.PI*1.55);c.stroke()
 }
 else if(kind==='aid'){c.fillRect(-1.2*u,-3.6*u,2.4*u,7.2*u);c.fillRect(-3.6*u,-1.2*u,7.2*u,2.4*u)}
 else if(kind==='lift'){
  c.strokeRect(-3.4*u,-3.8*u,6.8*u,7.6*u)
  for(const side of [-1,1]){c.beginPath();c.moveTo(-1.5*u,side*.8*u);c.lineTo(0,side*2.9*u);c.lineTo(1.5*u,side*.8*u);c.fill()}
 }
 else if(kind==='stairs'||kind==='escalator'){
  c.beginPath();c.moveTo(-4*u,3.6*u)
  if(kind==='stairs')for(let i=0;i<4;i++){c.lineTo(-4*u+i*2*u,3.6*u-(i+1)*1.6*u);c.lineTo(-2*u+i*2*u,3.6*u-(i+1)*1.6*u)}
  else{c.lineTo(-2.2*u,3.6*u);c.lineTo(2.2*u,-2.8*u);c.lineTo(4*u,-2.8*u)}
  c.stroke();head(kind==='stairs'?-.4:.4,-3.6)
 }
 else if(kind==='food'){
  c.fillRect(-2.6*u,-3.8*u,.7*u,7.6*u);c.fillRect(-3.6*u,-3.8*u,.5*u,2.6*u);c.fillRect(-1.5*u,-3.8*u,.5*u,2.6*u);c.fillRect(-3.6*u,-1.6*u,2.6*u,.7*u)
  c.beginPath();c.ellipse(2*u,-1.6*u,1.3*u,2.3*u,0,0,Math.PI*2);c.fill();c.fillRect(1.65*u,0,.7*u,3.8*u)
 }
 else if(kind==='drink'){c.beginPath();c.moveTo(-2.4*u,-3.6*u);c.lineTo(2.4*u,-3.6*u);c.lineTo(1.6*u,3.8*u);c.lineTo(-1.6*u,3.8*u);c.fill()}
 else{c.beginPath();c.moveTo(-1.4*u,-3.4*u);c.lineTo(1.4*u,-3.4*u);c.lineTo(4*u,-1.6*u);c.lineTo(3*u,.2*u);c.lineTo(2*u,-.4*u);c.lineTo(2*u,3.8*u);c.lineTo(-2*u,3.8*u);c.lineTo(-2*u,-.4*u);c.lineTo(-3*u,.2*u);c.lineTo(-4*u,-1.6*u);c.fill()}
 c.restore()
}
const fill=(c:CanvasRenderingContext2D,color:string,w:number,h:number)=>{c.fillStyle=color;c.fillRect(0,0,w,h)}
/** Lettering on a band of one colour, with a rule under it. */
const fascia=(text:string,ground:string,lettering?:string):Draw=>(c,w,h)=>{
 fill(c,ground,w,h);c.fillStyle=lettering??(pale(ground)?'#15191c':ink)
 words(c,text,w/2,h*.5,h*.6,w*.9,850)
}
/** What a named place's sign looks like: a pub's gilt on green, a taproom's neon, a club's own lettering on black. */
function placard(look:Look,p:Place,i:number):Draw{
 const text=p.name.toUpperCase()
 if(p.style==='Pub')return fascia(text,'#1d3329','#d9b871')
 if(p.style==='Taproom')return fascia(text,'#121417','#ff6aa9')
 if(p.kind==='club')return fascia(text,'#17130f',look.premium)
 if(p.kind==='museum'||p.kind==='dressing'||p.kind==='press')return fascia(text,look.sign)
 return fascia(text,p.kind==='bar'&&i%2?'#17130f':look.accent)
}
/** A wayfinding sign: pictograms, then the word. */
const way=(text:string,ground:string,marks:Pictogram[]=[]):Draw=>(c,w,h)=>{
 fill(c,ground,w,h);c.fillStyle=pale(ground)?'#15191c':ink
 let x=h*.2
 for(const m of marks){pictogram(c,m,x+h*.36,h/2,h*.72);x+=h*.82}
 words(c,text,marks.length?x+h*.1:w/2,h*.53,h*.52,w-x-h*.3,750,marks.length?'left':'center')
}
function menu(look:Look,i:number):Draw{
 return(c,w,h)=>{
  fill(c,'#14171a',w,h);c.fillStyle=i%2?look.second:look.accent;c.fillRect(0,0,w,h*.17)
  c.fillStyle=pale(i%2?look.second:look.accent)?'#15191c':ink;words(c,['MENU','COMBOS','DRINKS'][i%3],w*.04,h*.09,h*.1,w*.5,850,'left')
  const items=look.words.menu,rows=5,cols=2
  for(let k=0;k<rows*cols;k++){
   const [name,price]=items[(k+i*3)%items.length],x=w*(.04+.48*(k%cols)),y=h*(.29+.14*Math.floor(k/cols))
   c.fillStyle=ink;words(c,name,x,y,h*.07,w*.32,650,'left')
   c.fillStyle='#f1c66a';words(c,look.words.currency+price,x+w*.42,y,h*.07,w*.1,800,'right')
  }
 }
}
/** A television showing the match: turf, a score bar and a clock. */
const screen=(look:Look,i:number):Draw=>(c,w,h)=>{
 fill(c,'#2c6a3a',w,h)
 for(let k=0;k<8;k+=2){c.fillStyle='#337544';c.fillRect(w*k/8,0,w/8,h)}
 c.strokeStyle='#ffffffb0';c.lineWidth=h*.012;c.beginPath();c.moveTo(w*(i?.38:.6),0);c.lineTo(w*(i?.46:.52),h);c.stroke()
 c.beginPath();c.ellipse(w*(i?.42:.56),h*.52,w*.16,h*.12,0,0,Math.PI*2);c.stroke()
 c.fillStyle='#0d1114e0';c.fillRect(w*.04,h*.06,w*.42,h*.13);c.fillStyle=look.accent;c.fillRect(w*.04,h*.06,w*.02,h*.13)
 c.fillStyle=ink;words(c,'HOME  1 – 0  AWAY',w*.08,h*.13,h*.075,w*.36,750,'left')
}
/** A long wall graphic in the venue's colours, lettered with its name. */
const mural=(look:Look,title:string,i:number):Draw=>(c,w,h)=>{
 fill(c,i===1?'#1a1e22':look.accent,w,h)
 c.save();c.transform(1,0,-.45,1,0,0)
 for(let k=-2;k<14;k++){c.fillStyle=k%3===0?look.second:k%3===1?tint(look.accent,i===1?.9:.78):'#00000000';if(k%3<2)c.fillRect(w*(.08*k+(i===2?.02:.3)),0,w*(i===2?.03:.045),h)}
 c.restore()
 c.fillStyle=i===1?look.second:pale(look.accent)?'#15191c':ink
 words(c,title.toUpperCase(),w*.035,h*.52,h*(i===2?.42:.56),w*.62,900,'left')
}
/** A small repeatable source of chance, so a venue's murals are the same every time they are painted. */
function chance(seed:number){
 let a=seed>>>0
 return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
}
const spray=['#ff3d7f','#ff9e1b','#ffd23f','#00b5ad','#3a86ff','#8338ec','#f7f3e8']
/** A mural as street artists paint a concourse wall: one of sun, palms and water, one of bold shapes, one of ribbons on black. */
const streetArt=(look:Look,i:number):Draw=>(c,w,h)=>{
 const r=chance(91+i*17),pick=()=>spray[Math.floor(r()*spray.length)]
 if(i===0){
  const sky=['#ff3d7f','#ff6f4a','#ff9e1b','#ffd23f']
  for(const [k,tone] of sky.entries()){c.fillStyle=tone;c.fillRect(0,h*k/sky.length*.72,w,h)}
  c.fillStyle='#fff1b8';c.beginPath();c.arc(w*.62,h*.66,h*.42,0,Math.PI*2);c.fill()
  for(let k=0;k<5;k++){c.fillStyle=k%2?'#00b5ad':'#0b7f8a';c.beginPath();c.moveTo(0,h*(.7+.07*k));for(let x=0;x<=w;x+=w/32)c.lineTo(x,h*(.7+.07*k)+Math.sin(x/w*38+k*1.7)*h*.03);c.lineTo(w,h);c.lineTo(0,h);c.fill()}
  // Palms: a trunk and a fan of fronds.
  for(const x of [.1,.27,.84,.95]){
   const top=h*(.18+r()*.14),px=w*x
   c.strokeStyle='#1b1b1e';c.lineWidth=h*.035;c.beginPath();c.moveTo(px+h*.08,h);c.quadraticCurveTo(px-h*.05,h*.6,px,top);c.stroke()
   for(let k=0;k<9;k++){const a=Math.PI*(1.05+k*.11),len=h*(.26+r()*.1);c.fillStyle=k%2?'#0d5c4b':'#128a5f';c.beginPath();c.moveTo(px,top);c.quadraticCurveTo(px+Math.cos(a)*len*.6,top+Math.sin(a)*len*.9,px+Math.cos(a)*len,top+Math.sin(a)*len*.35+len*.3);c.quadraticCurveTo(px+Math.cos(a)*len*.5,top+Math.sin(a)*len*.5,px,top);c.fill()}
  }
  return
 }
 if(i===1){
  fill(c,'#f7f3e8',w,h)
  const n=14,s=w/n
  for(let k=0;k<n;k++)for(let j=0;j*s<h;j++){
   const x=k*s,y=j*s,kind=Math.floor(r()*5)
   c.fillStyle=pick();c.fillRect(x,y,s,s);c.fillStyle=r()<.25?'#1b1b1e':pick()
   c.beginPath()
   if(kind===0)c.arc(x+s/2,y+s/2,s*.36,0,Math.PI*2)
   else if(kind===1)c.arc(x,y,s,0,Math.PI/2)
   else if(kind===2){c.moveTo(x,y+s);c.lineTo(x+s,y+s);c.lineTo(x+s,y)}
   else if(kind===3)for(let q=0;q<4;q++)c.rect(x+s*q/4,y,s/8,s)
   else c.arc(x+s,y+s,s,Math.PI,Math.PI*1.5)
   c.fill()
  }
  return
 }
 fill(c,'#15161a',w,h)
 for(let k=0;k<9;k++){
  const y=h*(.1+r()*.8),tone=k%3===0?look.accent:pick()
  c.strokeStyle=tone;c.lineWidth=h*(.07+r()*.12);c.lineCap='round';c.beginPath();c.moveTo(-w*.05,y)
  c.bezierCurveTo(w*(.2+r()*.2),y-h*(r()-.5)*1.6,w*(.55+r()*.2),y+h*(r()-.5)*1.6,w*1.05,h*(.1+r()*.8));c.stroke()
 }
 for(let k=0;k<70;k++){c.fillStyle=k%4?'#f7f3e8':pick();c.beginPath();c.arc(w*r(),h*r(),h*(.006+r()*.02),0,Math.PI*2);c.fill()}
}
/** A framed work from the venue's collection: a mount, and one of four plain compositions in its colours. */
const artwork=(look:Look,i:number):Draw=>(c,w,h)=>{
 fill(c,'#1d1f22',w,h);c.fillStyle='#f3efe6';c.fillRect(w*.04,h*.04,w*.92,h*.92)
 const x=w*.14,y=h*.13,a=w*.72,b=h*.74,r=chance(7+i*13)
 c.save();c.beginPath();c.rect(x,y,a,b);c.clip()
 if(i===0){c.fillStyle=look.accent;c.fillRect(x,y,a,b*.58);c.fillStyle=look.second;c.fillRect(x,y+b*.58,a,b*.42);c.fillStyle='#1b1b1e';c.fillRect(x+a*.12,y+b*.44,a*.5,b*.3)}
 else if(i===1){fill(c,'#e7dfcf',w,h);for(let k=7;k>0;k--){c.fillStyle=k%2?look.accent:'#e7dfcf';c.beginPath();c.arc(x+a*.5,y+b*.95,a*.11*k,Math.PI,Math.PI*2);c.fill()}}
 else if(i===2){for(const [k,tone] of ['#2e4057','#5d7a8c','#c9b99a',look.accent,'#3a3f33'].entries()){c.fillStyle=tone;c.fillRect(x,y+b*k/5,a,b/5+1)}c.fillStyle='#f6e7b4';c.beginPath();c.arc(x+a*.7,y+b*.3,a*.09,0,Math.PI*2);c.fill()}
 else{fill(c,'#2a2c30',w,h);c.strokeStyle='#d9d5cb';for(let k=0;k<14;k++){c.lineWidth=w*(.004+r()*.012);c.beginPath();c.ellipse(x+a*.5,y+b*.55,a*(.12+k*.03),b*(.06+k*.02),0,0,Math.PI*2);c.stroke()}c.fillStyle=look.accent;c.fillRect(x+a*.44,y+b*.5,a*.12,b*.1)}
 c.restore()
}
const poster=(look:Look,title:string,i:number):Draw=>(c,w,h)=>{
 const ground=[look.accent,'#191d21',look.second,'#e9e5db'][i%4];fill(c,ground,w,h)
 c.fillStyle=pale(ground)?'#15191c':ink
 const lines=[['NEXT','HOME','GAME'],['SEASON','TICKETS'],['JOIN','THE','CLUB'],look.words.day.split(' ')][i%4]
 for(const [k,line] of lines.entries())words(c,line,w*.1,h*(.16+.16*k),h*.14,w*.8,900,'left')
 c.fillStyle=i%2?look.accent:look.second;c.fillRect(w*.1,h*.74,w*.3,h*.02)
 c.fillStyle=pale(ground)?'#15191c':ink;words(c,title.toUpperCase(),w*.1,h*.86,h*.055,w*.8,700,'left')
}
/** A plan of the ground with a mark where the reader stands. */
const map=(look:Look):Draw=>(c,w,h)=>{
 fill(c,'#f2efe7',w,h);c.fillStyle=look.accent;c.fillRect(0,0,w,h*.16);c.fillStyle=pale(look.accent)?'#15191c':ink;words(c,'YOU ARE HERE',w/2,h*.085,h*.085,w*.9,850)
 c.strokeStyle='#3b4247';c.lineWidth=w*.05;c.beginPath();c.ellipse(w/2,h*.58,w*.34,h*.27,0,0,Math.PI*2);c.stroke()
 c.fillStyle='#5d9a63';c.fillRect(w*.33,h*.47,w*.34,h*.22);c.fillStyle='#d5402b';c.beginPath();c.arc(w*.5,h*.87,w*.035,0,Math.PI*2);c.fill()
}
/** Every sign the interiors can show. The first few of each list are always there, so a drawing can ask for one by number. */
function entries(look:Look,title:string):Entry[]{
 const w=look.words,grounds=[look.accent,look.sign,look.second],list:Entry[]=[]
 const add=(id:string,width:number,height:number,draw:Draw)=>list.push({id,w:width,h:height,draw})
 for(const [i,n] of look.stands.entries())add('stand:'+i,640,112,fascia(n,grounds[i%3]))
 for(const [i,n] of look.bars.entries())add('bar:'+i,640,112,fascia(n,i%2?look.accent:'#17130f'))
 for(const [i,p] of look.places.entries())add('place:'+i,896,112,placard(look,p,i))
 add('shop',768,128,fascia(look.shop,look.accent));add('club',640,112,fascia(look.club,'#17130f',look.premium));add('title',1024,128,fascia(title.toUpperCase(),look.sign))
 add('toilets',560,96,way(w.toilets,look.sign,['women','men']));add('women',400,96,way(w.women,look.sign,['women']));add('men',320,96,way(w.men,look.sign,['men']))
 add('accessible',480,96,way(w.accessible,'#2456a0',['accessible']));add('aid',400,96,way(w.firstAid,'#1f8552',['aid']));add('lifts',440,96,way(w.lifts,look.sign,['lift']))
 add('ramp',360,96,way('RAMP',look.sign));add('spiral',520,96,way('SPIRAL RAMP',look.sign));add('stairs',360,96,way(w.stairs,look.sign,['stairs']));add('escalator',520,96,way('ESCALATORS',look.sign,['escalator']));add('exit',260,96,way(w.exit,'#1f8552'));add('guest',520,96,way(w.guest,look.sign));add('staff',360,96,way(w.staff,'#4a5257'))
 // The doors along the teams' way to the field, and the way itself.
 add('team:way',620,96,way(w.teams.way,look.accent));add('team:home',440,96,way(w.teams.home,look.sign));add('team:away',440,96,way(w.teams.away,look.sign));add('team:officials',440,96,way(w.teams.officials,look.sign))
 add('section',330,96,way(w.section,look.sign))
 // The ways in, as the venue names them, and the letter a level's numbers start with.
 for(const [id,label] of Object.entries(wayfinding(look))){
  if(id.startsWith('gate:'))add(id,look.gates==='Compass'?460:360,96,way(label,look.sign))
  if(id.startsWith('left:')||id.startsWith('right:'))add(id,568,96,way(label,look.sign))
 }
 for(const [i,letter] of look.prefixes.entries())if(letter)add('prefix:'+i,34+28*letter.length,96,(c,width,h)=>{fill(c,look.sign,width,h);c.fillStyle=ink;words(c,letter,width/2,h*.53,h*.7,width,850)})
 // Signs that hang across the route: what lies each way.
 add('ahead:0',860,128,(c,width,h)=>{way('◀  '+w.toilets+'   ·   '+w.lifts+'  ▶',look.sign)(c,width,h)})
 add('ahead:1',860,128,(c,width,h)=>{way('◀  '+w.exit+'   ·   FOOD & DRINK  ▶',look.sign)(c,width,h)})
 for(const p of pictograms)add('mark:'+p,128,128,(c,width,h)=>{fill(c,p==='aid'?'#1f8552':p==='accessible'?'#2456a0':look.sign,width,h);c.fillStyle=ink;pictogram(c,p,width/2,h/2,h*.74)})
 for(let i=0;i<10;i++)add('digit:'+i,62,96,(c,width,h)=>{fill(c,look.sign,width,h);c.fillStyle=ink;words(c,String(i),width/2,h*.53,h*.7,width,850)})
 // The small enamel signs at the seat rows read dark on white. Individual
 // numerals let each side give the actual seat range without a texture per row.
 if(look.tunnels==='Precast'){
  for(const label of ['Row','Seats',...'0123456789–']){
   add('row:'+label,label.length===1?60:label==='Row'?180:220,96,(c,w,h)=>{
    c.fillStyle='#f6f6f4';c.fillRect(-2,-2,w+4,h+4)
    c.fillStyle=pale(look.sign)?'#15191c':look.sign
    words(c,label,w/2,h*.53,h*(label.length===1?.72:.58),w,780)
   })
  }
 }
 for(let i=0;i<3;i++)add('menu:'+i,512,288,menu(look,i))
 for(let i=0;i<2;i++)add('screen:'+i,384,216,screen(look,i))
 for(let i=0;i<3;i++)add('mural:'+i,1024,256,look.graphics==='Street art'?streetArt(look,i):mural(look,title,i))
 for(let i=0;i<4;i++)add('art:'+i,208,256,artwork(look,i))
 for(let i=0;i<4;i++)add('poster:'+i,192,288,poster(look,title,i))
 add('map',256,256,map(look))
 return list
}
/** Shelf packing: tallest first, left to right. */
function pack(list:Entry[]){
 const at:Record<string,[number,number]>={}
 let x=gutter,y=gutter,row=0
 for(const e of [...list].sort((a,b)=>b.h-a.h||b.w-a.w)){
  if(x+e.w+gutter>width){x=gutter;y+=row+gutter;row=0}
  at[e.id]=[x,y];x+=e.w+gutter;row=Math.max(row,e.h)
 }
 return{at,height:y+row+gutter}
}
/** Where every sign is, without the image. */
export function signLayout(look:Look,title:string):Signs{
 const list=entries(look,title),{at,height}=pack(list),cells:Record<string,Cell>={},aspect:Record<string,number>={}
 for(const e of list){
  // Small glyphs meet edge to edge. Leave more white at their borders
  // so minification doesn't draw a dark line between consecutive digits.
  const [x,y]=at[e.id],pad=e.id.startsWith('row:')?5:1
  cells[e.id]=[(x+pad)/width,1-(y+e.h-pad)/height,(x+e.w-pad)/width,1-(y+pad)/height];aspect[e.id]=e.w/e.h
 }
 return{cells,aspect}
}
/** What decides the image: change any of it and the signs are painted again. */
export const signKey=(look:Look,title:string,sharp:boolean)=>JSON.stringify([look,title,sharp])
export function signAtlas(look:Look,title:string,sharp:boolean):Signs{
 const list=entries(look,title),{at,height}=pack(list),k=sharp?1:.5
 const map=paintCanvas(width*k,height*k,c=>{
  c.scale(c.canvas.width/width,c.canvas.height/height)
  for(const e of list){const [x,y]=at[e.id];c.save();c.translate(x,y);c.beginPath();c.rect(-2,-2,e.w+4,e.h+4);c.clip();e.draw(c,e.w,e.h);c.restore()}
 })
 return{...signLayout(look,title),map}
}
