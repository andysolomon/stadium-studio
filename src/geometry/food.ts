/**
 * Where people eat and drink: stands that look like what they cook, bars, and the clubs with their buffets. The size of
 * each, its points of sale and its lowered counter come from the programme. What stands behind the counter comes from
 * the name over it: a pizza stand has an oven and a smokehouse has its smokers.
 */
import type {Bay} from '../engine/circulation'
import {lowCounter} from '../interiors/standards'
import type {Look} from '../interiors/look'
import type {Frame,Pens,Tones} from './interiors'
import type {Skin} from './skins'
import {blend,shade,type Tone} from './surface'
import type {Detail} from './types'
import {FurniturePlan,roomFloor} from './furniture'
import {staffGap,staffWay} from './openings'
import {counterFace,gallery,placeSetting} from './hospitality'

const dark='#2c3136',cool='#cfe6ff',warm='#ffe9bd',timber='#6d4c34',ink='#17191b'
export const cuisines=['pizza','smokehouse','grill','chicken','coffee','bakery','tacos','noodles','seafood','sweets','market','carvery','salad','pub'] as const
export type Cuisine=typeof cuisines[number]
const clues:[RegExp,Cuisine][]=[
 [/PIZZ|WOOD|DEEP DISH|PASTA|SLICE/,'pizza'],[/BBQ|BAR-B|SMOKE|PIT|FORGE/,'smokehouse'],[/CHICK|FRIED|WINGS|POUTINE|CHIPPY|CHIP SHOP|KATSU/,'chicken'],[/COFFEE|ESPRESSO|TEA |TEA$|JUICE|CHOCOLATE/,'coffee'],
 [/BAKE|BOULANG|PASTR|DONUT|DOUGHNUT|BAGEL|CREPE|PRETZEL/,'bakery'],[/TACO|CANTINA|CUBAN|NACHO|OLVERA|BURRITO|VICENTE/,'tacos'],[/NOODLE|RAMEN|BAO|SAWTELLE|CURRY|SUSHI|WRAP/,'noodles'],[/FISH|OYSTER|SEAFOOD|CREOLE|DOCKSIDE/,'seafood'],
 [/ICE CREAM|GELATO|CANDY|POPCORN|KETTLE|FUNNEL|SODA|LEMONADE|STRAWB/,'sweets'],[/MARKET|GRAB|DELI|CHARC/,'market'],[/CARVERY|BISTRO|TOUCHLINE|BUFFET/,'carvery'],[/SALAD|VEGAN|JUICE/,'salad'],[/PIE|PEAS|ROLLS/,'pub'],
]
/** What a stand serves, by its name. One whose name does not say grills. */
export const cuisineOf=(name:string):Cuisine=>clues.find(([r])=>r.test(name.toUpperCase()))?.[1]??'grill'
type Style={wall:Skin;tone:Tone;front:Skin;counter:Tone;top:Tone;fascia:'band'|'awning'|'box'|'neon';second:Tone}
function dress(c:Cuisine,k:Look|undefined,t:Tones):Style{
 const own=k?.counter??'#b9a48a',accent:Tone=k?.accent??t.brand
 switch(c){
  case'pizza':return{wall:'tile',tone:'#f1ece0',front:'brick',counter:'#a5634a',top:'#d9dcdc',fascia:'awning',second:'#b3372b'}
  case'smokehouse':return{wall:'timber',tone:'#7a5a40',front:'metal',counter:'#6c6f70',top:'#8a5d3c',fascia:'box',second:'#1d1a18'}
  case'chicken':return{wall:'tile',tone:'#f4ead0',front:'tile',counter:'#d9a22b',top:'#f1f0ec',fascia:'band',second:'#d9a22b'}
  case'coffee':return{wall:'timber',tone:'#b98d5f',front:'timber',counter:'#a87f56',top:'#e9e6df',fascia:'box',second:'#2d3a34'}
  case'bakery':return{wall:'tile',tone:'#f3efe4',front:'boards',counter:'#c8a578',top:'#f1ece0',fascia:'awning',second:'#c98f6b'}
  case'tacos':return{wall:'tile',tone:'#2f8f89',front:'tile',counter:'#e07a2c',top:'#f4e6c8',fascia:'awning',second:'#e0482c'}
  case'noodles':return{wall:'timber',tone:'#4b3a30',front:'timber',counter:'#3b2f29',top:'#b03a2e',fascia:'neon',second:'#b03a2e'}
  case'seafood':return{wall:'tile',tone:'#dfeaec',front:'boards',counter:'#4c7e93',top:'#f1f4f4',fascia:'awning',second:'#2f6b85'}
  case'sweets':return{wall:'paint',tone:'#f6d9d4',front:'checker',counter:'#f3c4c0',top:'#ffffff',fascia:'awning',second:'#e58fa0'}
  case'market':return{wall:'paint',tone:'#e9ebe6',front:'boards',counter:own,top:'#d9dcdc',fascia:'band',second:'#3f7a4a'}
  case'salad':return{wall:'tile',tone:'#e8f0e2',front:'boards',counter:'#b9c99a',top:'#f1f2ec',fascia:'box',second:'#4f8a45'}
  case'carvery':return{wall:'timber',tone:'#8a6141',front:'paint',counter:'#33302d',top:'#d8d4ca',fascia:'box',second:'#2a2523'}
  case'pub':return{wall:'timber',tone:'#5b4030',front:'boards',counter:'#7a4f33',top:'#2a2220',fascia:'box',second:'#1d3329'}
  default:return{wall:'tile',tone:'#ebe9e2',front:'metal',counter:own,top:'#c9ced1',fascia:'band',second:accent}
 }
}
/** Floor, walls and lid of a room, with its walls faced. */
export function room(f:Frame,pen:Pens,depth:number,h:number,skin:Skin,wall:Tone,floor:Tone,floorSkin:Skin='slab',lid:Tone=shade(wall,.92)){
 const {s}=pen,w=f.width
 f.run(s,-w/2,w/2,depth/2,-.28,depth,.29,floor);if(pen.skins)f.lay(pen,floorSkin,-w/2,w/2,.02,depth-.1,.014,floor)
 f.partition(pen,-w/2,w/2,depth-.1,0,.2,h,wall);f.clad(pen,skin,-w/2+.2,w/2-.2,depth-.235,0,h-.15,wall)
 f.returns(pen,depth,h,wall)
 f.run(s,-w/2,w/2,depth/2+.02,h-.15,depth-.04,.15,lid)
}
/** The sign over a counter, as a painted band, a striped awning, a box that stands out from the wall, or neon on black. */
function header(f:Frame,pen:Pens,h:number,style:Style['fascia'],ground:Tone,second:Tone,sign:string|undefined,q:Detail){
 const {s,glow,steel}=pen,w=f.width,y=Math.min(2.25,h-.35),tall=h-y;
 // Cloth hung from a low front would be at head height.
 if(style==='awning'&&y<2.2)style='band'
 const letters=(v:number,y0:number,size:number)=>{if(!(sign&&f.sign(pen,sign,0,v,y0,size,w-.5)))f.run(glow,-w*.3,w*.3,v-.01,y0+size*.3,.03,.18,warm)}
 const size=Math.min(.95,Math.max(.3,tall*.72),tall-.12,w*.16)
 if(style==='box'){f.partition(pen,-w/2,w/2,.12,y,.24,tall,second);f.run(s,-w/2+.15,w/2-.15,-.1,y+.05,.24,Math.min(tall-.1,size+.14),ground);letters(-.232,y+.05+Math.max(.03,(Math.min(tall-.1,size+.14)-size*.9)/2),size*.9);f.run(glow,-w/2+.15,w/2-.15,-.1,y+.03,.2,.02,warm)}
 else if(style==='neon'){f.partition(pen,-w/2,w/2,.12,y,.24,tall,ink);letters(-.012,y+.06,size);for(const v of [y+.02,h-.05])f.run(glow,-w/2+.1,w/2-.1,-.012,v,.02,.035,second)}
 else f.partition(pen,-w/2,w/2,.12,y,.24,tall,ground)
 if(style==='band')letters(-.012,y+.06,size)
 if(style==='awning'){
  letters(-.012,y+.06,size)
  // Striped cloth on a light frame, over the head of the queue.
  const n=Math.max(2,Math.round(w/.42)),a=f.width/n,drop=.3,out=-.62
  for(let i=0;i<n;i++){const u=-w/2+a*(i+.5),tone=i%2?'#f4f1e8':second,p=(x:number,v:number,yy:number)=>f.point(u+x*a/2,v,yy);s.quad(p(-1,-.005,y+.05),p(1,-.005,y+.05),p(1,out,y-drop*.35),p(-1,out,y-drop*.35),tone);s.quad(p(-1,out,y-drop*.35),p(1,out,y-drop*.35),p(1,out,y-drop*.35-.14),p(-1,out,y-drop*.35-.14),shade(tone,.9))}
  if(q>1)for(const side of [-1,1])steel.beam(f.point(side*(w/2-.1),0,y-.1),f.point(side*(w/2-.1),out,y-drop*.35-.02),.03,.03,dark)
 }
 f.run(glow,-w/2+.3,w/2-.3,.3,y-.03,.12,.03,warm)
 for(const u of f.along(Math.max(1,Math.round(w/3.4)))){f.lamp(pen,u,.9,y-.25,4.2,.6,'#ffe6bd');f.lamp(pen,u,-.9,y+.3,3.2,.34,'#ffe6bd')}
}
/** A serving counter faced in the stand's own material, with a lowered length at one end for a wheelchair user and a staff door at the other. */
function counter(f:Frame,pen:Pens,h:number,st:{front:Skin;counter:Tone;top:Tone},height=1.02,door=staffGap(f)){
 const {s}=pen,w=f.width,a=-w/2+.2,low=Math.min(lowCounter.ada.length,w/4),b=w/2-.2-(door>0?door+.1:0)
 f.run(s,a+low,b,.45,0,.7,height-.05,st.counter);f.clad(pen,st.front,a+low,b,.095,.12,height-.05,st.counter);f.run(s,a+low,b,.45,height-.05,.82,.05,st.top)
 f.run(s,a+low,b,.085,0,.03,.12,'#2a2d30')
 f.box(s,a+low/2,.45,0,low,.7,lowCounter.uk.height-.05,st.counter);f.box(s,a+low/2,.45,lowCounter.uk.height-.05,low,.82,.05,st.top)
 if(door>0)staffWay(f,s,b,h)
 return[a+low,b] as const
}
/** A till at each point of sale. */
const till=(f:Frame,{s,glow}:Pens,u:number,v=.36)=>{f.box(s,u,v,1.02,.06,.06,.14,dark);f.box(s,u,v,1.14,.3,.05,.22,dark);f.box(glow,u,v-.028,1.16,.26,.01,.18,cool)}
/** Glass over food on a counter, on a light frame. */
function sneeze(f:Frame,{glass,steel}:Pens,a:number,b:number,v:number,y:number){
 f.run(glass,a,b,v,y+.12,.02,.34,'#cfe0e4');f.run(glass,a,b,v+.17,y+.46,.36,.015,'#cfe0e4');f.run(steel,a,b,v,y+.45,.03,.025,'#c9ced1')
 for(const u of [a+.03,(a+b)/2,b-.03])f.box(steel,u,v,y,.025,.025,.46,'#c9ced1')
}
/** A row of things on a surface: their size, the gap between, and the tones they take in turn. */
function row(f:Frame,{s}:Pens,a:number,b:number,v:number,y:number,size:readonly [number,number,number],gap:number,tones:Tone[]){
 const n=Math.max(1,Math.floor((b-a)/(size[0]+gap)))
 for(let i=0;i<n;i++)f.box(s,a+(b-a)*(i+.5)/n,v,y,size[0],size[1],size[2],tones[i%tones.length])
}
/** The fittings behind one kind of counter, from `a` to `b` along it, against a back line at `back`. */
function kitchen(f:Frame,pen:Pens,c:Cuisine,a:number,b:number,back:number,h:number,q:Detail){
 const {s,glow,steel,glass}=pen,v=back-.45,mid=(a+b)/2,L=b-a,base=(from=a,to=b)=>{f.run(steel,from,to,v,0,.75,.9,'#8b9296');f.run(steel,from,to,v,.9,.78,.04,'#c4cacd')}
 const hood=(from:number,to:number)=>{if(h>2.5){f.run(steel,from,to,v+.05,h-.75,.8,.4,'#aeb5b9');f.run(glow,from+.1,to-.1,v+.05,h-.77,.3,.02,warm)}}
 switch(c){
  case'pizza':{
   // A domed oven with the fire in view, bricks round its mouth, and pies on the pass.
   const r=Math.min(.95,L/4),u=a+r+.2,face=v-.36
   base(u+r+.1);f.box(s,u,v,0,2*r,.8,.85,'#8c4a38')
   for(let i=0;i<9;i++){const p=Math.PI*(i+.5)/9,x=Math.cos(p)*r*.78,y=Math.sin(p)*r*.78;f.box(s,u+x,v,.85,.34,.78,Math.max(.12,y+.16),i%2?'#b3573f':'#a24d38')}
   f.box(s,u,face-.04,.85,r*1.1,.06,r*.62,ink);f.box(glow,u,face-.08,.89,r*.8,.02,r*.4,'#ff7a2c');f.box(glow,u,face-.095,.89,r*.45,.02,r*.2,'#ffd27a');f.lamp(pen,u,face-.5,1.2,2.6,.7,'#ff9a4a')
   if(q>1)row(f,pen,u+r+.3,b-.3,v-.1,.95,[.42,.42,.04],.2,['#d99a3f','#c9552f','#e0b15a'])
   hood(u+r+.2,b-.1);break
  }
  case'smokehouse':
   base(a+1.9);for(const u of [a+.8]){steel.rod(f.point(u-.75,v,1),f.point(u+.75,v,1),.42,'#1b1d1f',12);f.box(steel,u,v,0,1.2,.5,.6,'#26292b');f.box(steel,u+.5,v,1.4,.16,.16,Math.max(.1,h-1.6),'#26292b');f.box(glow,u,v-.42,.36,.7,.02,.12,'#ff6a2a')}
   // Split logs, stacked to the shelf.
   if(q)for(let r=0;r<4;r++)for(let i=0;i<Math.min(8,Math.floor((L-2.2)/.2));i++)f.box(s,a+2.1+i*.2,v-.39,.08+r*.19,.17,.1,.17,['#8a5d3c','#a57448','#6d4a30'][(i+r*2)%3])
   if(q>1)row(f,pen,a+2.1,b-.2,v-.05,.95,[.5,.36,.09],.14,['#5d2f1f','#7a3b22','#b7bcbf']);hood(a+2,b);break
  case'chicken':
   base();if(q)for(const [i,u] of f.along(Math.max(2,Math.round(L/1))).entries()){if(u<a+.3||u>b-.3)continue;f.box(steel,u,v-.1,.94,.42,.5,.06,'#3a3f43');f.box(glow,u,v-.1,1,.34,.4,.01,'#d98a2c');if(i%2)f.box(steel,u,v-.1,1.06,.3,.34,.16,'#b7bcbf')}
   hood(a,b);break
  case'coffee':{
   base();const u=a+Math.min(1.1,L/3)
   f.box(steel,u,v-.05,.94,1.1,.5,.5,'#c9ced1');f.box(s,u,v-.31,1.1,1.02,.02,.24,'#b3372b');for(const x of [-.32,0,.32]){f.box(steel,u+x,v-.34,1.02,.05,.14,.05,ink);f.box(s,u+x,v-.33,.95,.07,.07,.07,'#f1ece0')}
   for(const x of [.85,1.12])if(u+x<b){f.box(steel,u+x,v,.94,.2,.3,.34,ink);f.box(glass,u+x,v,1.28,.17,.17,.2,'#8a6a4a')}
   if(q)for(const y of [1.5,1.86]){f.run(s,Math.min(b-.5,u+1.4),b-.1,back-.16,y,.22,.035,timber);row(f,pen,Math.min(b-.5,u+1.4),b-.1,back-.17,y+.04,[.09,.09,.13],.05,['#f1ece0','#2d3a34','#c98f6b'])}
   break
  }
  case'noodles':
   base();for(const u of f.along(Math.max(1,Math.round(L/1.5)),.7))if(q&&u<b-.3){for(const j of [0,1,2])steel.rod(f.point(u,v-.05,.95+j*.13),f.point(u,v-.05,1.07+j*.13),.24,j===2?'#e6d3ad':'#d2b07a',10)}
   if(h>2.6)for(const u of f.along(Math.max(2,Math.round(f.width/1.4)),.5)){glow.rod(f.point(u,1,h-.72),f.point(u,1,h-.42),.17,'#ff5a3c',8,.13);f.lamp(pen,u,1,h-.6,2.2,.3,'#ff8a5c')}
   break
  case'market':
   // Wall fridges and shelves, to take from and pay on the way out.
   for(const u of f.along(Math.max(2,Math.floor(L/1.25)))){if(u<a||u>b)continue;f.box(steel,u,v+.1,0,1.18,.6,2.05,'#25292c');f.box(glow,u,v-.205,.14,1.04,.01,1.76,'#dcefff');if(q)for(const y of [.2,.6,1,1.4])row(f,pen,u-.5,u+.5,v-.23,y,[.08,.05,.24],.045,['#b3372b','#e0b13c','#3f7a4a','#2b5c8a','#e9e6df'])}
   break
  default:
   base()
   if(q)for(const u of f.along(Math.max(1,Math.round(L/1.5)),.4)){if(u<a||u>b)continue;f.box(steel,u,v-.05,.94,1.05,.55,.08,'#2b2f32');if(q>1)row(f,pen,u-.45,u+.45,v-.05,1.02,[.12,.12,.04],.06,c==='grill'?['#6b3a26','#7d4630','#d9a22b']:c==='pub'?['#c98f4e','#b87a3c']:c==='seafood'?['#e8b98a','#d98a5c','#eef4f4']:['#7faa55','#d9552f','#e9d9a0'])}
   hood(a,b)
 }
 f.lamp(pen,mid,back-1.2,h-.5,4.5,.5,c==='coffee'||c==='noodles'?'#ffd9a0':'#fff3dc')
}
/** What is set out on the counter for people to choose from. */
function display(f:Frame,pen:Pens,c:Cuisine,a:number,b:number,q:Detail){
 const {glow,steel,s}=pen,y=1.02,L=b-a
 if(L<1)return
 if(c==='bakery'||c==='coffee'||c==='market'||c==='seafood'||c==='salad'||c==='carvery'){
  const to=c==='coffee'?a+Math.min(1.6,L*.5):b
  f.run(steel,a,to,.45,y,.6,.05,c==='carvery'?'#c9ced1':'#e9ecec');sneeze(f,pen,a,to,.16,y)
  if(c==='seafood')f.run(s,a+.05,to-.05,.48,y+.05,.5,.07,'#eef6f8')
  if(c==='carvery'||c==='salad'){for(const u of f.along(Math.max(1,Math.round((to-a)/.55))))if(u>a+.2&&u<to-.2){f.box(s,u,.48,y+.05,.42,.42,.05,['#7a3b22','#d9a441','#6f8f3f','#e6ddc4','#b5552f'][Math.abs(Math.round(u*2))%5])}}
  else if(q)for(const [j,yy] of (c==='bakery'?[.06,.24]:[.06]).entries()){if(j)f.run(steel,a+.05,to-.05,.5,y+yy-.02,.3,.01,'#dfe5e6');row(f,pen,a+.1,to-.1,.48,y+yy+(c==='seafood'?.06:0),[.14,.16,.08],.07,c==='seafood'?['#e08a6a','#c9d3d6','#efe3c8','#b3372b']:['#c98f4e','#e7c08a','#f0d6d0','#8a5a3a'])}
  if(c==='carvery')for(const u of f.along(Math.max(1,Math.round((to-a)/.9))))if(u>a&&u<to){f.box(steel,u,.48,y+.62,.16,.16,.2,'#b08d57');f.box(glow,u,.48,y+.6,.11,.11,.02,'#ffb866');f.lamp(pen,u,.4,y+.5,1.4,.35,'#ffb866')}
 }else if(c==='sweets'){
  f.run(steel,a,b,.45,y,.66,.1,'#f4f4f2');if(q)row(f,pen,a+.08,b-.08,.45,y+.1,[.2,.24,.03],.04,['#f3c4c0','#8a5a3a','#f6efd8','#b7d9a0','#e58fa0','#d9b23c']);sneeze(f,pen,a,b,.14,y)
 }else if(c==='pizza'){f.run(steel,a,b,.5,y+.5,.5,.04,'#c9ced1');for(const u of [a+.05,b-.05])f.box(steel,u,.5,y,.04,.04,.5,'#c9ced1');if(q)for(const u of f.along(Math.max(1,Math.round(L/.6))))if(u>a+.2&&u<b-.2){f.box(s,u,.48,y+.02,.4,.4,.03,'#d99a3f');f.box(glow,u,.5,y+.48,.3,.06,.02,'#ffb866')}}
 else if(q)for(const u of f.along(Math.max(1,Math.round(L/2.2))))if(u>a+.2&&u<b-.2){f.box(s,u+.4,.55,y,.2,.14,.2,'#b3372b');f.box(s,u+.62,.55,y,.12,.12,.17,'#d9b23c')}
}
/**
 * A hall to help yourself in: fridges and shelves along the back wall, islands of produce to walk between, a hot table,
 * and rows of checkouts to scan at on the way out. It has no front wall, so the queue is inside.
 */
function market(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,sign?:string){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,k=t.look,o=furnishing(k,t),accent=k?.accent??t.brand,loft=k?.lounge==='Loft'||k?.lounge==='Classic'
 room(f,pen,d,h,loft?'brick':'tile',loft?'#a5634a':'#edf0ea','#c3c0b6','polished','#e8e6de')
 header(f,pen,h,'box',accent,'#1b1e20',sign,q)
 // Fridges for two thirds of the back wall, and open shelves beside them.
 const n=Math.max(2,Math.floor((w-1)/1.25)),cold=Math.ceil(n*.6),goods:Tone[]=['#b3372b','#e0b13c','#3f7a4a','#2b5c8a','#e9e6df','#c9603a']
 for(let i=0;i<n;i++){
  const u=-w/2+.5+(w-1)*(i+.5)/n
  if(i<cold){f.box(steel,u,d-.6,0,1.2,.7,2.1,'#23272a');f.box(glow,u,d-.955,.14,1.06,.01,1.8,'#dcefff');if(i%2===0)f.lamp(pen,u,d-1.2,1.3,2.6,.45,'#dcefff')}
  else{f.box(s,u,d-.45,0,1.2,.4,2.1,o.wood);for(const y of [.3,.8,1.3,1.8])f.box(s,u,d-.66,y-.03,1.16,.3,.03,shade(o.wood,1.2))}
  if(q)for(const y of i<cold?[.2,.62,1.04,1.46]:[.3,.8,1.3])row(f,pen,u-.52,u+.52,i<cold?d-.98:d-.68,y,[q>1?.085:.16,.06,.25],q>1?.04:.08,[goods[(i+Math.round(y*3))%6],goods[(i+2)%6]])
 }
 // Islands across the middle: crates of fruit and bread, and one hot table under lamps.
 const rows=d>5?[d*.36,d*.62]:[d*.5]
 for(const [r,v] of rows.entries())for(const [j,u] of f.along(Math.max(1,Math.floor((w-2.4)/3.1)),1).entries()){
  if((j+r)%3===1){if(q)buffet(f,pen,u,v,2.5,o,h,q);continue}
  f.box(s,u,v,0,2.1,.95,.74,o.wood);f.box(s,u,v,.74,2.2,1.05,.04,shade(o.wood,1.15))
  if(q)for(let c=0;c<4;c++)for(const side of [-1,1]){const x=u-.78+c*.52,y=.8+(side>0?.12:0),tone=['#d9552f','#e0b13c','#6f9a3f','#c98f4e','#b3372b','#e9d9a0'][(c+j*2+(side>0?3:0)+r)%6];f.box(s,x,v+side*.25,.78,.48,.46,y-.74,'#a98a5c');if(q>1)for(const [a,b] of [[-.12,-.1],[.1,-.11],[-.1,.1],[.12,.1],[0,0]] as const)f.box(s,x+a,v+side*.25+b,y+.02,.15,.15,.1,tone);else f.box(s,x,v+side*.25,y+.02,.42,.4,.08,tone)}
 }
 for(const u of f.along(Math.max(1,Math.round(w/3.4))))f.lamp(pen,u,d*.45,h-.4,Math.max(4.6,d*.8),.6,'#fff1d8')
 if(h>2.5)for(const u of f.along(Math.max(2,Math.round(w/2.2))))if(q){const v=d*.48;f.box(steel,u,v,2.14,.02,.02,h-2.3,ink);steel.rod(f.point(u,v,1.98),f.point(u,v,2.16),.2,loft?ink:accent,8,.06);f.box(glow,u,v,1.96,.13,.13,.03,'#ffe2ad')}
 // Scan and pay, each side of the way in.
 for(const u of f.along(Math.max(2,Math.round(bay.units/2)),.7)){if(Math.abs(u)<1.5&&w>8)continue;f.box(s,u,.55,0,.6,.5,.86,ink);f.box(s,u,.55,.86,.66,.56,.04,o.top);f.box(s,u,.72,.9,.08,.08,.4,ink);f.box(s,u,.68,1.24,.4,.05,.3,ink);f.box(glow,u,.65,1.26,.36,.01,.26,cool);if(q>1)f.box(glow,u,.72,1.9,.05,.05,.12,'#7fd08a')}
}
/** A dining room with its buffet in the middle: walk round it, then sit at the tables between it and the walls. */
const buffetDepth=1.15
/** The near edge of the serving island bounds the route in from the door. */
export function carveryIsland(depth:number){
 // Keep the island clear of the carving counter even in a shallow pavilion.
 const centre=Math.min(depth>5?depth*.56:depth*.5,depth-1.02-buffetDepth/2)
 return {centre,front:centre-buffetDepth/2}
}
function carvery(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,sign?:string){
 const {s,glow,steel}=pen,w=f.width,d=bay.depth,k=t.look,o=furnishing(k,t)
 room(f,pen,d,h,o.wall,o.tone,o.floorTone,o.floor,o.lid)
 header(f,pen,h,k?.lounge==='Coastal'?'awning':'box',k?.sign??'#1c2226',k?.accent??t.brand,sign,q)
 for(const u of f.along(Math.max(1,Math.round(w/4))))f.lamp(pen,u,d*.45,h-.4,Math.max(4.6,d*.8),.55,'#ffe6bd')
 // A low screen with planting keeps the tables off the walkway, open in the middle.
 for(const side of [-1,1]){const a=side<0?-w/2+.2:1.2,b=side<0?-1.2:w/2-.2;if(b-a<.6)continue;f.run(s,a,b,.16,0,.3,.82,o.wood);if(q){f.run(s,a+.05,b-.05,.16,.82,.24,.1,'#3a2e24');for(let j=0,m=Math.floor((b-a)/(q>1?.17:.34)),e=(b-a)/m;j<m;j++){const x=Math.abs(Math.sin((j+a)*12.9898)*43758.5453)%1;f.box(s,a+e*(j+.5),.1+.12*x,.86,e*.95,.13+.08*x,.12+.2*x,['#4f6f3f','#6b8f55','#3d5a36','#587a48'][Math.floor(x*97)%4])}}}
 // Carving stations against the back wall.
 f.run(s,-w/2+.5,w/2-.5,d-.6,0,.7,.9,o.wood);f.run(s,-w/2+.45,w/2-.45,d-.6,.9,.78,.05,o.top)
 const n=Math.max(1,Math.round((w-1)/1.5))
 for(let i=0;i<n;i++){const u=-w/2+.6+(w-1.2)*(i+.5)/n;if(q){f.box(s,u,d-.65,.95,.7,.45,.05,'#8a6141');f.box(s,u,d-.65,1,.34,.26,.2,['#7a3b22','#c98f4e','#e0b98a'][i%3]);steel.rod(f.point(u,d-.65,1.62),f.point(u,d-.65,1.8),.13,o.metal,8,.05);f.box(steel,u,d-.65,1.8,.02,.02,Math.max(.05,h-1.95),ink);f.box(glow,u,d-.65,1.6,.1,.1,.03,'#ffc27a')}f.lamp(pen,u,d-.9,1.6,2,.5,'#ffc27a')}
 for(let j=0,m=Math.max(1,Math.round(w/5));j<m;j++)f.sign(pen,'menu:'+j%3,-w/2+w*(j+.5)/m,d-.23,Math.min(1.95,h-1),Math.min(.66,h-2.1),w/m-.4)
 if(!q)return
 const long=Math.max(2.4,Math.min(w*.46,6.5)),v=carveryIsland(d).centre
 const plan=new FurniturePlan(f,d)
 plan.reserve(0,v,long+.12,buffetDepth+.38)
 plan.reserve(0,d-.61,w,.8)
 plan.reserve(0,.16,w,.32)
 buffet(f,pen,0,v,long,o,h,q,d-v-1)
 const rows=d>5.4?[1.5,d-2.4]:[d*.45]
 for(const side of [-1,1])for(let u=long/2+1.9;u<w/2-.9;u+=2.1)for(const y of rows){
  diningGroup(plan,pen,side*u,Math.min(y,d-1.55),o,q)
 }
}
export function stand(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,i:number){
 const style=bay.place===undefined?undefined:t.look?.places[bay.place]?.style
 if(style==='Market')return market(f,pen,bay,h,q,t,'place:'+bay.place)
 if(style==='Carvery')return carvery(f,pen,bay,h,q,t,'place:'+bay.place)
 const {s,glow,steel}=pen,d=bay.depth,k=t.look,back=Math.min(d-.4,2.9),index=i%Math.max(1,k?.stands.length??1),name=bay.place!==undefined?k?.places[bay.place]?.name??'':k?.stands[index]??'',c=cuisineOf(name),st=dress(c,k,t)
 const ground:Tone=k?[k.accent,k.sign,k.second][index%3]:shade(t.brand,.85),sign=k&&(bay.place!==undefined?'place:'+bay.place:'stand:'+index)
 room(f,pen,d,h,st.wall,st.tone,'#5d6163','slab','#e3e2dc')
 header(f,pen,h,st.fascia,ground,st.second,sign,q)
 const [a,b]=counter(f,pen,h,st)
 // The line works against a partition, with the menu over it. An open kitchen has glass there and the fire in view behind.
 if(k?.kitchens){
  f.run(pen.glass,-f.width/2+.2,f.width/2-.2,back,.9,.04,Math.max(.2,Math.min(1.3,h-1.9)),'#a9c6cd');f.partition(pen,-f.width/2+.2,f.width/2-.2,back,0,.12,.9,'#3a3f43')
  if(d-back>1)for(const u of f.along(Math.max(1,Math.round(f.width/3)),.9)){f.box(steel,u,back+.7,0,1.4,.8,.9,'#4a5055');f.box(glow,u,back+.7,.9,1.1,.5,.1,'#ff8a3c');f.box(steel,u,back+.7,h-.9,1.5,.9,.5,'#8b9296');f.lamp(pen,u,back+.5,1.3,3,.6,'#ff9a4a')}
 }else{f.partition(pen,-f.width/2+.2,f.width/2-.2,back,0,.12,h,st.tone);f.clad(pen,st.wall,-f.width/2+.2,f.width/2-.2,back-.065,.9,h-.15,st.tone)}
 kitchen(f,pen,c,a,b,back,h,q)
 const n=Math.max(1,Math.round(bay.units)),boards=Math.max(1,Math.min(n,Math.floor((b-a)/1.7)))
 for(let j=0;j<boards;j++){
  const u=a+(b-a)*(j+.5)/boards,y=c==='pizza'||c==='smokehouse'?2:1.95
  if(!f.sign(pen,'menu:'+(i+j)%3,u,back-.09,Math.min(y,h-1.05),Math.min(.72,h-2),(b-a)/boards-.12))f.box(glow,u,back-.07,1.8,Math.min(1.25,(b-a)/boards-.12),.06,.5,'#fff3d6')
 }
 for(let j=0;j<n;j++)till(f,pen,a+(b-a)*(j+.16)/n)
 // Between the tills, what there is to choose from.
 for(let j=0;j<n;j++)display(f,pen,c,a+(b-a)*(j+.3)/n,a+(b-a)*(j+.96)/n,q)
 if(q<2)return
 // Stanchions turn the queue along the front, and on a wide stand there are screens to order from.
 for(const u of f.along(Math.max(2,(b-a)/2.4),.5)){f.box(steel,u,-1.25,0,.06,.06,.95,'#2a2f33');f.box(steel,u,-1.25,0,.3,.3,.03,'#2a2f33')}
 f.run(s,a+.3,b-.3,-1.25,.86,.04,.06,k?.accent??t.brand)
 if(['grill','chicken','tacos'].includes(c)&&b-a>5)for(const u of [b-.5,b-1.3]){f.box(s,u,-.35,0,.5,.3,.06,ink);f.box(s,u,-.3,0,.12,.08,1.1,ink);f.box(s,u,-.32,1,.52,.07,.86,ink);f.box(glow,u,-.36,1.04,.46,.01,.78,'#f4f1e8');f.box(glow,u,-.367,1.68,.46,.006,.14,k?.accent??t.brand);for(let r=0;r<3;r++)for(const x of [-.14,0,.14])f.box(glow,u+x,-.367,1.14+r*.17,.12,.006,.14,j2(i+r+Math.round(x*7)))}
}
const j2=(i:number)=>['#e0a84a','#c9603a','#7a9a4a'][(i+3)%3]
export function bar(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,i:number){
 const {s,glow,steel}=pen,d=bay.depth,w=f.width,k=t.look,place=bay.place,style=place===undefined?undefined:k?.places[place]?.style
 const pub=style==='Pub',tap=style==='Taproom'||!style&&/TAP|BREW|CRAFT|BEER|CANS/.test(k?.bars[i%k.bars.length]??''),mode=pub?'Classic':tap?'Loft':k?.lounge??'Modern'
 const wall:Record<Look['lounge'],[Skin,Tone,Tone,Skin]>={Classic:['timber',pub?'#7c4a36':'#5d4030','#4a3527','boards'],Modern:['paint','#3a3d42','#55585b','polished'],Loft:['brick','#8c4a38','#6b6459','boards'],Coastal:['tile','#e8efee','#b89468','boards']}
 const [skin,tone,floor,under]=wall[mode],front:{front:Skin;counter:Tone;top:Tone}=mode==='Classic'?{front:'boards',counter:pub?'#5b3b2a':'#6d4a32',top:'#2a1d16'}:mode==='Modern'?{front:'paint',counter:'#23272b',top:'#e4e1da'}:mode==='Loft'?{front:'metal',counter:'#6f777c',top:k?.counter??'#b08a5b'}:{front:'timber',counter:'#cfe0de',top:'#c8a578'}
 room(f,pen,d,h,skin,tone,floor,under,mode==='Coastal'?'#f1efe8':shade(tone,.8))
 const sign=k&&(place!==undefined?'place:'+place:'bar:'+i%k.bars.length)
 header(f,pen,h,mode==='Coastal'?'awning':mode==='Loft'?'neon':mode==='Modern'?'band':'box',pub?'#1d3329':place!==undefined||i%2===0?'#17130f':k?.accent??'#241f1d',mode==='Coastal'?k?.accent??'#2f6b85':mode==='Loft'?'#ffb04a':'#1f1813',sign,q)
 const [a,b]=counter(f,pen,h,front,1.1,0)
 f.run(steel,a,b,.06,.2,.05,.05,'#b08d57')
 if(style==='Kegs'&&q){
  // A wall of kegs over the back bar, stacked to the ceiling.
  const each=.56,rows=Math.max(1,Math.floor((h-1.3)/each)),cols=Math.min(90,Math.floor((w-.6)/each))
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)f.box(s,(c-(cols-1)/2)*each+(r%2?each*.25:0),d-.72,1+r*each,each-.1,.4,each-.1,c%7===3?'#c9ced1':k?.accent??'#a71930')
 }else if(tap){
  // Brewing tanks stand in view behind the counter, under a line of neon, and a long row of taps runs along the wall.
  for(const u of f.along(Math.max(1,Math.round(w/3.4)),1.2)){const top=Math.min(2.2,h-.5);steel.rod(f.point(u,d-1,.25),f.point(u,d-1,top),.52,'#c7ccd0',12);steel.rod(f.point(u,d-1,top),f.point(u,d-1,top+.22),.52,'#aab0b4',12,.12);for(const x of [-.35,.35])f.box(steel,u+x,d-1,0,.06,.06,.3,ink)}
  f.run(glow,a,b,d-.24,Math.min(2.6,h-.35),.03,.06,'#ff6aa9')
 }else{
  // The back bar: fridges under a shelf, and bottles on lit shelves over it.
  f.run(s,-w/2+.2,w/2-.2,d-.38,0,.34,mode==='Modern'?h-.2:.94,mode==='Coastal'?'#c8a578':'#2a2523');f.run(steel,a,b,d-.72,0,.5,.9,'#22272a');f.run(glow,a+.1,b-.1,d-.98,.12,.02,.66,'#cfe9ff')
  const shelves=[1.2,1.62,2.04].filter(y=>y<h-.6)
  if(mode==='Modern')f.run(glow,a,b,d-.56,1.1,.02,Math.max(.2,Math.min(1.35,h-1.6)),'#ffe2b4')
  for(const [j,y] of shelves.entries()){
   f.run(mode==='Modern'?steel:s,a,b,d-.66,y,.24,.03,mode==='Coastal'?'#f1efe8':mode==='Modern'?'#c9ced1':'#3b2a20');if(mode!=='Modern')f.run(glow,a,b,d-.56,y+.035,.03,.02,'#ffb866')
   if(q)row(f,pen,a+.1,b-.1,d-.68,y+.03,[.075,.075,.2+.06*(j%2)],q>1?.06:.24,[['#7a5a2a','#3f6b4a','#8a3b2e'],['#d9c9a0','#27485a','#b5552f'],['#c9d3d6','#5a3a6a','#b08d2a']][j])
  }
  if(mode==='Classic'&&q)for(const u of f.along(Math.max(2,Math.round(w/2.6)),.1))f.box(s,u,d-.6,.94,.16,.2,Math.max(.1,h-1.2),'#3b2a20')
 }
 for(const u of f.along(Math.max(1,Math.round(w/4.5)),1.2))f.lamp(pen,u,d-1.3,1.9,3.6,.5,tap?'#ffb0c0':'#ffc88a')
 const taps=Math.max(1,Math.round((b-a)/2.2))
 for(const u of f.along(taps,.7)){f.box(steel,u,.5,1.1,.08,.08,.36,'#c9ced1');f.box(steel,u,.5,1.42,tap?.9:.5,.1,.08,tap?'#b08d57':'#c9ced1');if(q>1)for(const x of tap?[-.36,-.18,0,.18,.36]:[-.16,0,.16])f.box(s,u+x,.44,1.3,.035,.035,.13,ink)}
 if(h>2.95)for(const u of f.along(Math.max(1,Math.round(w/7)),1.5))f.sign(pen,'screen:'+(i&1),u,d-.66,h-1.02,.78)
 if(!q)return
 // Lamps over the counter, stools at it, and tables to stand at in front.
 for(const u of f.along((b-a)/(q>1?1.5:2.4),.5)){
  const y=1.95;f.box(steel,u,.45,y+.2,.02,.02,Math.max(.05,h-y-.3),ink)
  if(mode==='Coastal')glow.rod(f.point(u,.45,y),f.point(u,.45,y+.2),.17,'#ffdda6',8,.07);else if(mode==='Loft'){steel.rod(f.point(u,.45,y+.02),f.point(u,.45,y+.22),.17,ink,8,.05);f.box(glow,u,.45,y,.12,.12,.04,'#ffc77a')}else f.box(glow,u,.45,y,.14,.14,.2,'#ffc77a')
 }
 for(const u of f.along((b-a)/.95,.4))if(q>1){f.box(steel,u,-.28,0,.05,.05,.74,ink);f.box(steel,u,-.28,0,.34,.34,.02,ink);f.box(s,u,-.28,.74,.34,.34,.07,mode==='Modern'?k?.accent??dark:mode==='Coastal'?'#d9c3a0':mode==='Loft'?'#b08a5b':'#7b3b2a')}
 if(w>7&&q>1)for(const u of f.along(w/3.2,1.4)){f.box(steel,u,-1.6,0,.08,.08,1.04,'#2a2f33');f.box(s,u,-1.6,1.04,.62,.62,.04,mode==='Coastal'?'#c8a578':timber);f.box(steel,u,-1.6,0,.4,.4,.03,'#2a2f33')}
}
type Set={wall:Skin;tone:Tone;floor:Skin;floorTone:Tone;seat:Tone;wood:Tone;top:Tone;metal:Tone;lid:Tone;rug:Tone}
/** How a club is furnished: its walls, its floor, its chairs and tables. */
export function furnishing(k:Look|undefined,t:Tones):Set{
 const accent:Tone=k?.accent??t.brand
 switch(k?.lounge){
  case'Classic':return{wall:'timber',tone:'#6b4a36',floor:'boards',floorTone:'#7a5a40',seat:'#6b2f28',wood:'#4a3022',top:'#2a1d16',metal:'#b08d57',lid:'#e6ddca',rug:blend(accent,'#2a1d16',.35)}
  case'Loft':return{wall:'brick',tone:'#92513d',floor:'polished',floorTone:'#85878a',seat:'#9a6238',wood:'#8a6141',top:'#b08a5b',metal:'#22262a',lid:'#3b3f43',rug:'#3f4448'}
  case'Coastal':return{wall:'boards',tone:'#ecefec',floor:'boards',floorTone:'#cdb08a',seat:blend(accent,'#dfe8ea',.35),wood:'#c8a578',top:'#f4f2ea',metal:'#d9dcdc',lid:'#f6f4ee',rug:blend(accent,'#e9eef0',.7)}
 }
 return{wall:'paint',tone:'#d9d6ce',floor:'terrazzo',floorTone:'#cfcac0',seat:'#4a5056',wood:'#b99a78',top:'#efece4',metal:'#b9bec1',lid:'#efece5',rug:blend(accent,'#8d9196',.35)}
}
/**
 * A buffet: an island to walk round, with hot wells under lamps and cold dishes under glass, plates at the end a queue
 * starts from, and a chef carving at the other.
 */
export function buffet(f:Frame,pen:Pens,u:number,v:number,long:number,o:Set,h:number,q:Detail,rearSpace=Infinity){
 f=f.rigid(u,v)
 const {s,glow,steel}=pen,a=u-long/2,b=u+long/2,deep=buffetDepth,y=.92,floor=roomFloor(pen)
 f.run(s,a,b,v,.1,deep-.2,y-.14,o.wood);f.run(s,a,b,v,floor,deep-.34,.1-floor,ink);f.run(s,a-.06,b+.06,v,y-.04,deep,.06,o.top)
 if(pen.visit)counterFace(f,pen,a,b,v-(deep-.2)/2,y-.04,o.wood)
 for(const side of [-1,1]){
  // A short island can use an inset tray ledge on its back side.
  const reach=Math.min(deep/2+.19,side>0?rearSpace:v-.32)
  const width=Math.min(.18,reach-(deep-.2)/2),tray=reach-width/2
  f.run(steel,a,b,v+side*tray,y-.1,width,.025,'#c9ced1')
  for(const x of [a+.18,b-.18])f.box(steel,x,v+side*(reach-.15),y-.14,.04,.26,.04,o.metal)
 }
 // Wells down both sides, hot at one end and cold at the other.
 const n=Math.max(2,Math.round((long-1)/.62)),foods:Tone[]=['#a8432c','#d9a441','#6f8f3f','#e6ddc4','#7a3b22','#e0b98a','#4f7a3a','#c9552f']
 for(let i=0;i<n;i++)for(const side of [-1,1]){
  const x=a+.75+(long-1)*(i+.5)/n-.1,hot=i<n*.6
  if(x>b-.2)continue
  f.box(steel,x,v+side*.27,y+.02,.5,.42,.03,hot?'#b7bcbf':'#e9eef0');f.box(s,x,v+side*.27,y+.04,.43,.35,.045,foods[(i*2+(side>0?3:0))%foods.length])
  if(q>1){f.box(steel,x+.12,v+side*.36,y+.08,.03,.22,.02,'#e9ecec');if(!hot)for(const z of [-.1,.08])f.box(s,x+z,v+side*.27,y+.085,.1,.1,.06,foods[(i+5)%foods.length])}
 }
 // Glass each side over the food, and a canopy of lamps down the middle.
 for(const side of [-1,1]){f.run(pen.glass,a+.6,b,v+side*.48,y+.2,.015,.3,'#cfe0e4');for(const x of [a+.62,u,b-.03])f.box(steel,x,v+side*.48,y,.025,.025,.5,o.metal)}
 f.run(steel,a+.5,b,v,y+.66,.5,.05,o.metal);f.run(glow,a+.6,b-.1,v,y+.645,.3,.015,'#ffcf8e');for(const x of [a+.55,b-.05])f.box(steel,x,v,y,.05,.05,.7,o.metal)
 for(const x of [a+long*.25,a+long*.5,a+long*.75])f.lamp(pen,x,v,y+.75,2.8,.6,'#ffc27a')
 if(h>2.5)for(let i=0;i<Math.max(2,Math.round(long/1.1));i++){const x=a+long*(i+.5)/Math.max(2,Math.round(long/1.1));f.box(steel,x,v,2,.015,.015,Math.max(.05,h-2.15),ink);steel.rod(f.point(x,v,1.84),f.point(x,v,2.02),.14,o.metal,8,.05);f.box(glow,x,v,1.82,.1,.1,.03,'#ffc27a')}
 // Plates where the queue starts, and a joint under a lamp where it ends.
 for(const side of [-1,1])for(const x of [.16,.44]){
  if(pen.visit)for(let j=0;j<8;j++){
   const y0=y+.02+j*.021
   s.rod(f.point(a+x,v+side*.28,y0),f.point(a+x,v+side*.28,y0+.021),.105,'#fff9ee',16,.13)
  }else steel.rod(f.point(a+x,v+side*.28,y+.02),f.point(a+x,v+side*.28,y+.2),.13,'#f4f2ec',10)
 }
 f.box(s,b-.3,v,y+.02,.42,.6,.05,'#8a6141');f.box(s,b-.3,v,y+.07,.22,.34,.2,'#7a3b22')
}
/** Keep the pair on the long axis when a shallow room cannot take end chairs. */
function diningGroup(plan:FurniturePlan,pen:Pens,u:number,v:number,o:Set,q:Detail){
 const full=plan.nearby(u,v,1.86,1.86)
 const table=full??plan.nearby(u,v,1.86,.86)
 if(table)dining(table.frame,pen,table.u,table.v,o,q,!!full)
}
/** Tables laid for dining, with a chair on each side. */
export function dining(f:Frame,pen:Pens,u:number,v:number,o:Set,q:Detail,ends=true){
 const {s,steel}=pen,floor=roomFloor(pen)
 f.box(s,u,v,.72,.85,.85,.04,o.top);f.box(steel,u,v,floor+.025,.08,.08,.72-floor-.025,o.metal);f.box(steel,u,v,floor,.45,.45,.025,o.metal)
 for(const [du,dv] of [[-.68,0],[.68,0],[0,-.68],[0,.68]] as const){
  if((q<2||!ends)&&dv)continue
  if(pen.visit){
   placeSetting(f,pen,u,v,du,dv)
   f.box(s,u+du,v+dv,.46,.422,.422,.038,shade(o.seat,1.24))
  }
  f.box(s,u+du,v+dv,.2,.44,.44,.26,o.seat)
  f.box(s,u+du*1.32,v+dv*1.32,.44,du?.06:.44,dv?.06:.44,.44,o.seat)
  if(q>1)for(const x of [-.17,.17])f.box(steel,u+du+x,v+dv,floor,.03,.36,.2-floor,ink)
  else f.box(steel,u+du,v+dv,floor,.34,.34,.2-floor,ink)
 }
 if(pen.visit){
  steel.rod(f.point(u,v,.76),f.point(u,v,.835),.043,'#ae8546',12)
  pen.glow.rod(f.point(u,v,.835),f.point(u,v,.955),.055,'#ffe1a7',12,.083)
  f.lamp(pen,u,v,.96,1.24,.95,'#ffda9a')
 }else if(q>1)for(const [du,dv] of [[-.25,0],[.25,0]] as const)f.box(s,u+du,v+dv,.76,.22,.22,.012,'#ffffff')
}
/** A sofa, two chairs and a low table on a rug. */
export function seating(f:Frame,pen:Pens,u:number,v:number,o:Set,q:Detail){
 const {s}=pen,floor=roomFloor(pen),rug=floor+.012
 f.box(s,u,v,floor,2.9,2.3,.012,o.rug)
 // Inset bases stay wholly on the rug even where the upholstery overhangs it.
 f.box(s,u,v+.78,rug,2.2,.62,.12-rug,o.wood)
 for(const x of [-.75,.75])f.box(s,u+x,v-.87,rug,.6,.51,.14-rug,o.wood)
 f.box(s,u,v+.82,.12,2,.8,.3,o.seat);f.box(s,u,v+1.16,.4,2,.18,.42,shade(o.seat,.88));for(const x of [-1.08,1.08])f.box(s,u+x,v+.82,.12,.18,.8,.5,shade(o.seat,.88))
 f.box(s,u,v-.05,.3,1,.55,.05,o.top);f.box(s,u,v-.05,rug,.6,.3,.3-rug,o.wood)
 for(const x of [-.75,.75]){f.box(s,u+x,v-.95,.14,.72,.7,.28,shade(o.seat,1.15));f.box(s,u+x,v-1.24,.4,.72,.14,.36,shade(o.seat,1.02))}
 if(q>1){for(const x of [-.6,.6])f.box(s,u+x,v+1.02,.46,.4,.12,.3,'#e9e2d2');f.box(s,u+.2,v-.05,.35,.16,.16,.2,'#5f7a4f')}
}
/** The long bar at the back of a club. */
function clubBar(f:Frame,pen:Pens,a:number,b:number,d:number,o:Set,h:number,q:Detail){
 const {s,glow,steel}=pen
 f.run(s,a,b,d-1.5,0,.6,1.06,o.wood);f.run(s,a-.05,b+.05,d-1.5,1.06,.78,.05,o.top);f.run(glow,a,b,d-1.83,1,.02,.03,'#ffcf8e');f.run(steel,a,b,d-1.9,.2,.04,.04,'#b08d57')
 f.run(s,a,b,d-.42,0,.36,.95,o.wood)
 if(pen.visit)counterFace(f,pen,a,b,d-1.8,1.04,o.wood)
 for(const [j,y] of [1.3,1.72,2.14].entries())if(y<h-.5){f.run(s,a,b,d-.36,y,.24,.035,o.wood);f.run(glow,a,b,d-.26,y+.04,.02,.02,'#ffb866');if(q)row(f,pen,a+.1,b-.1,d-.38,y+.035,[.07,.07,.22],q>1?.07:.3,[['#7a5a2a','#3f6b4a','#c9d3d6'],['#8a3b2e','#d9c9a0','#27485a'],['#b08d2a','#5a3a6a','#c9552f']][j])}
 for(const u of f.along(Math.max(1,(f.width)/1)))if(q>1&&u>a+.2&&u<b-.2){f.box(steel,u,d-2.2,0,.05,.05,.72,ink);f.box(s,u,d-2.2,.72,.36,.36,.08,o.seat)}
 for(let i=0,n=Math.max(1,Math.round((b-a)/3));i<n;i++)f.lamp(pen,a+(b-a)*(i+.5)/n,d-1.2,2,3.4,.55,'#ffc88a')
}
/** A club behind a glazed front: a host at the door, a buffet, tables to eat at, sofas, and a bar along the back. */
export function club(f:Frame,pen:Pens,bay:Bay,h:number,q:Detail,t:Tones,i:number){
 const {s,glow}=pen,w=f.width,d=bay.depth,k=t.look,o=furnishing(k,t)
 room(f,pen,d,h,o.wall,o.tone,o.floorTone,o.floor,o.lid)
 for(const side of [-1,1])f.run(s,side>0?w/2-.24:-w/2+.2,side>0?w/2-.2:-w/2+.24,d/2,0,.02,.02,o.wood)
 // A coffered light down the room, and pictures on the back wall between the bar and the sides.
 for(const u of f.along(Math.max(1,Math.round(w/4.2)))){f.box(glow,u,d*.42,h-.165,1.9,.5,.02,'#fff0d2');f.lamp(pen,u,d*.42,h-.4,Math.max(4.4,d*.7),.62,'#ffe9c4')}
 // A host's desk at the door.
 f.box(s,-1.9,.75,0,.7,.5,1.1,o.wood);f.box(s,-1.9,.75,1.1,.8,.6,.04,o.top);f.box(glow,-1.9,.49,.5,.5,.02,.3,'#ffb866')
 if(!q)return
 const inner=w-1.2,deepEnough=d>5.4,bars=deepEnough?Math.min(inner*.5,9):Math.min(inner*.42,6),at=(i%2?-1:1)
 clubBar(f,pen,at>0?w/2-.7-bars:-w/2+.7,at>0?w/2-.7:-w/2+.7+bars,d,o,h,q)
 const from=at>0?-w/2+.8:-w/2+1.6+bars,to=at>0?w/2-1.6-bars:w/2-.8,v=deepEnough?d-1.9:d-1.35
 // The buffet runs along the side of the room the bar leaves free.
 const run=Math.min(to-from-.4,deepEnough?7:5)
 const plan=new FurniturePlan(f,d)
 plan.reserve(-1.9,.75,.8,.6)
 plan.reserve(0,1.6,2,3.2)
 plan.reserve(at*(w/2-.7-bars/2),d-1.36,bars+.1,2.08)
 if(run>2.4&&d>3.4){
  plan.reserve((from+to)/2,v,run+.12,buffetDepth+.38)
  buffet(f,pen,(from+to)/2,v,run,o,h,q)
 }
 if(pen.visit)gallery(f,pen,from,to,d,h,i,bay.place!==undefined?'place:'+bay.place:'club')
 else if(pen.atlas)for(const u of [from+.7,to-.7])if(to-from>3)f.sign(pen,'art:'+(Math.abs(Math.round(u))+i)%4,u,d-.22,1.3,Math.min(1.1,h-1.7))
 if(!deepEnough)return
 // In front of them, tables on one side of the door and sofas on the other.
 const rows=d>8?[2.2,4.5]:[2.4]
 for(const y of rows)for(const [j,u] of f.along(Math.max(1,Math.floor((w-2)/2.6)),1).entries()){
  if(Math.abs(u)<1.5&&y<3.4)continue
  const barSide=(u>0)===(at>0)
  if(barSide&&j%2===0&&y<3.4&&w>9){
   const atV=Math.min(y+.1,d-3.76),group=plan.nearby(u,atV,2.9,2.64)
   if(group)seating(group.frame,pen,group.u,group.v,o,q)
   else diningGroup(plan,pen,u,atV,o,q)
  }else if(!barSide||y>3.4){
   const atV=Math.min(y,barSide?d-3.35:v-buffetDepth/2-1.15)
   diningGroup(plan,pen,u,atV,o,q)
  }
 }
}
