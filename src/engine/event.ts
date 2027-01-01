import {clamp,isFieldSport,type EventConfig,type Project,type Segment,type Sport} from '../model/project'
import {atDistance,bowlFloor,sample,type Plan} from './plan'
import type {Zone} from './layout'

export type Rect={x:number;z:number;w:number;l:number}
export type RiserBlock={
 id:string;x:number;z:number;fx:number;fz:number;width:number;depth:number
 rows:number;tread:number;rise:number;baseY:number;seatsPerRow:number;seats:number;raked:boolean
 /** Colour of its chairs, where they are not the venue's. */
 color?:string
 /** It backs onto the front row of the permanent seats, so it has no wall or rail behind it. */
 joined?:boolean
}
/** What stands beside a court with seats on its floor: the scorers' table, and the benches at each end of it. */
export type Courtside={table:Rect;benches:Rect[]}
export type CatwalkSpec={kind:'thrust'|'radial';length:number;width:number;bStageW:number;bStageL:number;dirZ:number}
export type StageSpec={
 kind:'end'|'center';x:number;z:number;w:number;l:number;h:number;roofH:number;wingsW:number
 catwalk?:CatwalkSpec
}
export type StandingZone={id:string;x:number;z:number;w:number;l:number;capacity:number;barricade:boolean}
export type DrapeSpec={z:number;width:number;height:number;blocksNegativeZ:boolean}
export type DelayTower={x:number;z:number;h:number}
export type EntranceRamp={x:number;z0:number;z1:number;w:number;h:number}
export type OverheadRig={x:number;z:number;w:number;l:number;h:number}

export type EventPlan={
 active:boolean
 config:EventConfig
 centerZ:number
 surfaceLength:number
 surfaceWidth:number
 trackScale:number
 fitted:boolean
 turfCover:boolean
 platformH:number
 apronW:number
 apronL:number
 stage?:StageSpec
 risers:RiserBlock[]
 standing:StandingZone[]
 foh?:Rect&{h:number}
 delayTowers:DelayTower[]
 entranceRamp?:EntranceRamp
 overheadRig?:OverheadRig
 drape?:DrapeSpec
 courtside?:Courtside
 floorSeats:number
 standingCapacity:number
 blockedBowlSeats:number
 blockedParts:Segment[]
 blockedZ?:{limit:number;lessThan:boolean}
 eventCapacity:number
 note?:string
}

/** Half-width (along X) available inside the bowl perimeter at a given Z coordinate. */
export function maxXAtZ(plan:Plan,z:number){
 const az=Math.abs(z)
 if(az>=plan.a)return 0
 if(plan.ellipse&&plan.venue?.corner===undefined)return plan.b*Math.sqrt(Math.max(0,1-(az/plan.a)**2))
 const r=plan.venue?.corner??plan.radius
 if(r<=0||az<=plan.a-r)return plan.b
 const dz=az-(plan.a-r)
 return Math.max(0,plan.b-r+Math.sqrt(Math.max(0,r*r-dz*dz)))
}

/** Half-length (along Z) available inside the bowl perimeter at a given X coordinate. */
export function maxZAtX(plan:Plan,x:number){
 const ax=Math.abs(x)
 if(ax>=plan.b)return 0
 if(plan.ellipse&&plan.venue?.corner===undefined)return plan.a*Math.sqrt(Math.max(0,1-(ax/plan.b)**2))
 const r=plan.venue?.corner??plan.radius
 if(r<=0||ax<=plan.b-r)return plan.a
 const dx=ax-(plan.b-r)
 return Math.max(0,plan.a-r+Math.sqrt(Math.max(0,r*r-dx*dx)))
}

export function resolveEventConfig(p:Project):EventConfig{
 if(p.sport.event)return p.sport.event
 const floor=bowlFloor(p),kind=p.sport.kind
 if(kind==='Concert')return {layout:'End stage',risers:true,raised:true,catwalk:floor.length>=75,drapes:true,towers:floor.length>=80}
 if(isFieldSport(kind))return {layout:'Standard',risers:false,raised:false,catwalk:false,drapes:false,towers:false}
 const spacious=floor.length-p.sport.length>=22&&floor.width-p.sport.width>=16
 if(kind==='Boxing')return {layout:'Center bowl',risers:floor.length-p.sport.length>=12&&floor.width-p.sport.width>=12,raised:true,catwalk:floor.length-p.sport.length>=20,drapes:false,towers:spacious}
 if(kind.startsWith('Basketball'))return {layout:spacious?'Center bowl':'Open floor',risers:spacious,raised:spacious,catwalk:false,drapes:false,towers:false}
 return {layout:spacious?'Center bowl':'Open floor',risers:spacious,raised:false,catwalk:false,drapes:false,towers:false}
}

function makeRiser(id:string,x:number,z:number,fx:number,fz:number,width:number,depth:number,raked:boolean,maxH=7.5):RiserBlock|undefined{
 const tread=raked?.84:.88,spacing=raked?.5:.54
 const rows=Math.floor(depth/tread),seatsPerRow=Math.floor((width-.4)/spacing)
 if(rows<2||seatsPerRow<4)return undefined
 const rise=raked?Math.min(.24,maxH/Math.max(1,rows)):0
 const baseY=raked?.26:0
 return {id,x,z,fx,fz,width,depth:rows*tread,rows,tread,rise,baseY,seatsPerRow,seats:rows*seatsPerRow,raked}
}

/** Count permanent bowl seats sitting behind a Z cutoff plane (e.g. behind an end stage or half-stadium curtain). */
function countBlockedSeats(plan:Plan,zones:Zone[],limit:number,lessThan:boolean){
 let blocked=0
 const blockedParts:Segment[]=[]
 for(const z of zones){
  if(!z.decks.length)continue
  let zoneBlocked=0,zoneTotal=0
  for(const d of z.decks){
   zoneTotal+=d.count
   for(const r of d.rows){
    if(!r.count)continue
    for(const span of r.spans){
     if(!span.count)continue
     const samples=Math.min(span.count,6)
     let hit=0
     for(let i=0;i<samples;i++){
      const s=span.seatOffset+(i+.5)/samples*span.count*d.config.spacing
      const pt=sample(plan,d.part,atDistance(r.path,s),r.mid)
      if(lessThan?pt.z<limit:pt.z>limit)hit++
     }
     zoneBlocked+=Math.round(span.count*hit/samples)
    }
   }
  }
  blocked+=zoneBlocked
  if(zoneTotal>0&&zoneBlocked>=zoneTotal*.85)blockedParts.push(z.part)
 }
 return {blocked,blockedParts}
}

function addFloorSeatBand(out:RiserBlock[],plan:Plan,prefix:string,zStart:number,zEnd:number,fx:number,fz:number,xExclude?:{halfW:number;z0:number;z1:number},margin=2.4){
 const bandDepth=zEnd-zStart
 if(bandDepth<2.4)return
 // Slice into longitudinal sections with cross-aisles so large stadium floors look like real concert seating charts
 const maxChunk=16,aisleZ=2.2
 const chunks=Math.max(1,Math.round(bandDepth/(maxChunk+aisleZ)))
 const chunkD=(bandDepth-(chunks-1)*aisleZ)/chunks
 for(let c=0;c<chunks;c++){
  const zs=zStart+c*(chunkD+aisleZ),ze=zs+chunkD
  const availX=Math.min(maxXAtZ(plan,zs),maxXAtZ(plan,ze))-margin
  if(availX<3)continue
  const hitsEx=xExclude&&ze>xExclude.z0&&zs<xExclude.z1
  const centerAisle=hitsEx?Math.max(xExclude!.halfW+1.4,2.4):availX>16?2.4:1.6
  const sideW=availX-centerAisle/2
  if(sideW<3)continue
  // Split wide wings into inner + outer seating blocks with a longitudinal aisle
  const split=sideW>16
  const frontZ=fz>0?ze:zs
  for(const sign of [-1,1]){
   if(split){
    const aisleX=1.8,w1=(sideW-aisleX)*.52,w2=sideW-aisleX-w1
    const cx1=sign*(centerAisle/2+w1/2),cx2=sign*(centerAisle/2+w1+aisleX+w2/2)
    const r1=makeRiser(`${prefix}-${c}-${sign>0?'s':'n'}1`,cx1,frontZ,fx,fz,w1,chunkD,false)
    const r2=makeRiser(`${prefix}-${c}-${sign>0?'s':'n'}2`,cx2,frontZ,fx,fz,w2,chunkD,false)
    if(r1)out.push(r1)
    if(r2)out.push(r2)
   }else{
    const cx=sign*(centerAisle/2+sideW/2)
    const r=makeRiser(`${prefix}-${c}-${sign>0?'s':'n'}`,cx,frontZ,fx,fz,sideW,chunkD,false)
    if(r)out.push(r)
   }
  }
 }
}

function buildConcert(p:Project,plan:Plan,zones:Zone[],config:EventConfig,roofY:number):EventPlan{
 const a=plan.a,b=plan.b,margin=2.2
 const risers:RiserBlock[]=[],standing:StandingZone[]=[],delayTowers:DelayTower[]=[]
 let drape:DrapeSpec|undefined,foh:EventPlan['foh'],stage:StageSpec
 let blockedBowlSeats=0,blockedParts:Segment[]=[],blockedZ:EventPlan['blockedZ']
 const enclosedRoof=['Dome','Enclosed','Retractable'].includes(p.roof.kind)
 const maxRigH=enclosedRoof?Math.max(7,roofY-2.2):18

 if(config.layout==='Center 360°'){
  const dim=clamp(Math.min(a,b)*.42,10,20)
  const h=clamp(dim*.12,1.5,2.2)
  const roofH=Math.min(maxRigH,clamp(dim*.78,9.5,16.5))
  const catLen=config.catwalk?clamp(Math.min(a,b)*.28,5,14):0
  stage={kind:'center',x:0,z:0,w:dim,l:dim,h,roofH,wingsW:0,catwalk:config.catwalk?{kind:'radial',length:catLen,width:2.6,bStageW:4.4,bStageL:4.4,dirZ:1}:undefined}
  const innerClear=dim/2+2.2
  // 4 inner GA standing pits around the circular/octagonal 360 stage
  const pitDepth=clamp(Math.min(a,b)*.2,3.5,9)
  const pitZ=innerClear+pitDepth/2,pitW=Math.min(dim*1.2,Math.max(4,2*(maxXAtZ(plan,innerClear+pitDepth)-margin-1)))
  for(const s of [-1,1]){
   if(pitZ+pitDepth/2<a-margin&&pitW>=4){
    const area=pitW*pitDepth-(config.catwalk?2.8*Math.min(catLen,pitDepth):0)
    standing.push({id:'pit-z'+s,x:0,z:s*pitZ,w:pitW,l:pitDepth,capacity:Math.max(40,Math.round(area*2.2)),barricade:true})
   }
  }
  const pitX=innerClear+pitDepth/2,pitL=Math.min(dim*1.05,Math.max(4,2*(maxZAtX(plan,innerClear+pitDepth)-margin-1)))
  for(const s of [-1,1]){
   if(pitX+pitDepth/2<b-margin&&pitL>=4){
    standing.push({id:'pit-x'+s,x:s*pitX,z:0,w:pitDepth,l:pitL,capacity:Math.max(40,Math.round(pitL*pitDepth*2.2)),barricade:true})
   }
  }
  // FOH booth along +Z corridor outside the pit
  const fohW=clamp(b*.16,3.8,6.5),fohL=clamp(a*.09,3.2,5.5)
  const fohZ=Math.min(a-margin-fohL/2-1,innerClear+pitDepth+fohL/2+3.5)
  if(fohZ+fohL/2<a-margin)foh={x:0,z:fohZ,w:fohW,l:fohL,h:2.8}

  const outerZ=innerClear+pitDepth+2.0
  if(config.risers){
   // East & West floor seating zones facing center
   if(a-margin-outerZ>3.5){
    addFloorSeatBand(risers,plan,'east-floor',-(a-margin),-outerZ,0,1,undefined,margin)
    addFloorSeatBand(risers,plan,'west-floor',outerZ,a-margin,0,-1,foh?{halfW:foh.w/2+1.2,z0:foh.z-foh.l/2-1,z1:foh.z+foh.l/2+1}:undefined,margin)
   }
   // North & South sideline floor seating facing center
   const outerX=innerClear+pitDepth+2.0,sideDepth=b-margin-outerX
   if(sideDepth>3.2){
    const spanZ=Math.min(outerZ*1.9,2*(maxZAtX(plan,b-margin)-margin))
    if(spanZ>6){
     for(const s of [-1,1]){
      const r=makeRiser('side-360-'+(s>0?'s':'n'),s*outerX,0,-s,0,spanZ-2,sideDepth,false)
      if(r)risers.push(r)
     }
    }
   }
  }else{
   // Open GA floor rings around pit
   for(const s of [-1,1]){
    const d=a-margin-outerZ
    if(d>4){
     const w=Math.max(6,2*(Math.min(maxXAtZ(plan,outerZ),maxXAtZ(plan,a-margin))-margin))
     standing.push({id:'ga-360-z'+s,x:0,z:s*(outerZ+d/2),w,l:d-1.2,capacity:Math.round(w*(d-1.2)*2.0),barricade:true})
    }
   }
  }
  // 4 perimeter rigging/delay masts in large stadiums
  if(config.towers&&a>=34&&b>=24){
   const tx=Math.min(b-margin-3,innerClear+Math.max(8,(b-innerClear)*.55))
   const tz=Math.min(a-margin-4,innerClear+Math.max(10,(a-innerClear)*.48))
   const th=Math.min(maxRigH,clamp(a*.26,11,17))
   for(const sx of [-1,1])for(const sz of [-1,1]){
    if(Math.abs(sx*tx)<maxXAtZ(plan,sz*tz)-2)delayTowers.push({x:sx*tx,z:sz*tz,h:th})
   }
  }
 }else{
  // End stage, Half-stadium, or Festival GA
  const half=config.layout==='Half-stadium'&&a>=34
  const festival=config.layout==='Festival GA'
  const backWallZ=half?-a*.08:-a
  const backBuffer=half?2.2:clamp(a*.14,2.8,10.5)
  const availLen=a-backWallZ-backBuffer-margin
  const stageL=clamp(availLen*.19,7.5,16.5)
  const stageZ=backWallZ+backBuffer+stageL/2
  const stageFrontZ=stageZ+stageL/2
  const availW=2*(maxXAtZ(plan,stageZ-stageL/2)-margin)
  const stageW=clamp(availW*.56,11,34)
  const wingsW=clamp((availW-stageW)*.36,1.8,8.5)
  const stageH=clamp(a*.034,1.35,2.3)
  const roofH=Math.min(maxRigH,clamp(stageW*.44,8.5,16))
  const usableField=a-margin-stageFrontZ
  const useCatwalk=config.catwalk&&usableField>=18
  const catLen=useCatwalk?clamp(usableField*.28,7,23):0
  stage={
   kind:'end',x:0,z:stageZ,w:stageW,l:stageL,h:stageH,roofH,wingsW,
   catwalk:useCatwalk?{kind:'thrust',length:catLen,width:clamp(stageW*.11,2.2,3.4),bStageW:clamp(stageW*.22,4.4,7.4),bStageL:clamp(catLen*.26,3.8,6.2),dirZ:1}:undefined,
  }
  // Blackout drape behind stage (or full-width mid-field curtain for half-stadium)
  if(config.drapes||half){
   const drapeZ=half?backWallZ:stageZ-stageL/2-.8
   const drapeW=Math.max(stageW+wingsW*2,2*(maxXAtZ(plan,drapeZ)-.6))
   drape={z:drapeZ,width:drapeW,height:Math.min(enclosedRoof?roofY-1:26,Math.max(roofH+3,14)),blocksNegativeZ:true}
  }
  const blockLimit=half?backWallZ:stageZ-stageL*.1
  blockedZ={limit:blockLimit,lessThan:true}
  const hit=countBlockedSeats(plan,zones,blockLimit,true)
  blockedBowlSeats=hit.blocked;blockedParts=hit.blockedParts

  // Front GA pit in front of stage (wrapping catwalk if present)
  const pitStart=stageFrontZ+1.8
  const pitDepth=festival?clamp(usableField*.34,8,26):clamp(usableField*(useCatwalk?.32:.19),4.5,useCatwalk?Math.max(10,catLen+3):16)
  const pitEnd=Math.min(a-margin-4,pitStart+pitDepth)
  if(pitEnd-pitStart>=3.2){
   const pitW=Math.max(6,2*(Math.min(maxXAtZ(plan,pitStart),maxXAtZ(plan,pitEnd))-margin-1))
   const area=pitW*(pitEnd-pitStart)-(useCatwalk?(stage.catwalk!.width*catLen+stage.catwalk!.bStageW*stage.catwalk!.bStageL):0)
   standing.push({id:'pit-front',x:0,z:(pitStart+pitEnd)/2,w:pitW,l:pitEnd-pitStart,capacity:Math.max(40,Math.round(Math.max(20,area)*2.25)),barricade:true})
  }
  // FOH booth dead-center on the floor
  const fieldStart=pitEnd+2.2,fieldEnd=a-margin
  const fohW=clamp(b*.2,4.2,8.8),fohL=clamp(a*.09,3.2,6.2)
  const fohZ=clamp(stageFrontZ+usableField*.56,fieldStart+fohL/2+2,fieldEnd-fohL/2-1.5)
  if(usableField>=16&&fohZ+fohL/2<fieldEnd){
   foh={x:0,z:fohZ,w:fohW,l:fohL,h:clamp(a*.05,2.6,3.8)}
  }
  if(!festival&&config.risers&&fieldEnd-fieldStart>=3.5){
   addFloorSeatBand(risers,plan,'concert-floor',fieldStart,fieldEnd,0,-1,foh?{halfW:foh.w/2+1.2,z0:foh.z-foh.l/2-1,z1:foh.z+foh.l/2+1}:undefined,margin)
  }else if(fieldEnd-fieldStart>=4){
   // Festival GA wave-breaker standing bays
   const bays=fieldEnd-fieldStart>30?2:1,gap=2.6
   const bayL=(fieldEnd-fieldStart-(bays-1)*gap)/bays
   for(let i=0;i<bays;i++){
    const zs=fieldStart+i*(bayL+gap),ze=zs+bayL
    const w=Math.max(6,2*(Math.min(maxXAtZ(plan,zs),maxXAtZ(plan,ze))-margin-1))
    const fohCut=foh&&ze>foh.z-foh.l/2&&zs<foh.z+foh.l/2?foh.w*foh.l:0
    standing.push({id:'ga-bay-'+i,x:0,z:(zs+ze)/2,w,l:bayL,capacity:Math.max(40,Math.round((w*bayL-fohCut)*2.1)),barricade:true})
   }
  }
  // Freestanding Stageco delay towers downfield in large stadiums
  if(config.towers&&usableField>=36){
   const towerZ1=clamp(stageFrontZ+usableField*.54,fieldStart+4,fieldEnd-8)
   const towerX1=clamp(maxXAtZ(plan,towerZ1)*.52,10,20)
   const th=Math.min(maxRigH,clamp(a*.28,12,18))
   delayTowers.push({x:-towerX1,z:towerZ1,h:th},{x:towerX1,z:towerZ1,h:th})
   if(usableField>=66){
    const towerZ2=clamp(stageFrontZ+usableField*.82,towerZ1+18,fieldEnd-4)
    const towerX2=clamp(maxXAtZ(plan,towerZ2)*.56,10,22)
    delayTowers.push({x:-towerX2,z:towerZ2,h:th*.94},{x:towerX2,z:towerZ2,h:th*.94})
   }
  }
 }

 const floorSeats=risers.reduce((s,r)=>s+r.seats,0)
 const standingCapacity=standing.reduce((s,z)=>s+z.capacity,0)
 const permanentTotal=zones.reduce((s,z)=>s+z.capacity,0)
 const eventCapacity=Math.max(0,permanentTotal-blockedBowlSeats+floorSeats+standingCapacity)
 const note=config.layout==='Center 360°'
  ?'360° in-the-round concert setup — full stadium bowl open.'
  :config.layout==='Half-stadium'
   ?'Mid-field stage with acoustic blackout curtain sealing the rear bowl.'
   :config.layout==='Festival GA'
    ?'End-stage concert with open standing GA floor and wave-breaker barriers.'
    :'End-stage concert with turf cover, floor seating, FOH booth and rear masking.'
 return {
  active:true,config,centerZ:0,surfaceLength:p.sport.length,surfaceWidth:p.sport.width,trackScale:1,fitted:false,
  turfCover:true,platformH:0,apronW:0,apronL:0,stage,risers,standing,foh,delayTowers,drape,
  floorSeats,standingCapacity,blockedBowlSeats,blockedParts,blockedZ,eventCapacity,note,
 }
}

function fitSurface(kind:Sport,reqL:number,reqW:number,availL:number,availW:number){
 if(kind==='Athletics'){
  const baseL=184,baseW=84
  if(baseL<=availL&&baseW<=availW)return {l:reqL,w:reqW,trackScale:1,fitted:false}
  const s=Math.min(availL/baseL,availW/baseW)
  return {l:reqL*s,w:reqW*s,trackScale:s,fitted:true}
 }
 if(reqL<=availL&&reqW<=availW)return {l:reqL,w:reqW,trackScale:1,fitted:false}
 if(reqL>availL&&reqW>availW){
  const s=Math.min(availL/reqL,availW/reqW)
  return {l:reqL*s,w:reqW*s,trackScale:1,fitted:true}
 }
 return {l:Math.min(reqL,availL),w:Math.min(reqW,availW),trackScale:1,fitted:true}
}

/**
 * The floor of an arena set for basketball. Chairs stand in rows along both sidelines, behind the scorers' table and the
 * benches on one of them, with a walkway between them and the front row of the stands. Behind each basket are rows of
 * chairs on the floor and then a low temporary riser that runs back to the front row at its height.
 */
function courtside(p:Project,plan:Plan,length:number,width:number,front:number){
 const risers:RiserBlock[]=[],tread=.9,step=.84,chair=.56,aisle=1.3
 const block=(id:string,x:number,z:number,fx:number,fz:number,wide:number,rows:number,more:Partial<RiserBlock>={})=>{
  const pitch=more.raked?.52:chair,n=Math.floor((wide-.4)/pitch),t=more.raked?step:tread
  if(n>3&&rows>0)risers.push({id,x,z,fx,fz,width:wide,depth:rows*t,rows,tread:t,rise:0,baseY:0,seatsPerRow:n,seats:n*rows,raked:false,...more})
 }
 const edge=width/2,long=length/2
 const table:Rect={x:-(edge+1.25),z:0,w:.75,l:Math.min(12.4,length*.44)}
 const reach=length/2-.2,benches=[-1,1].map(s=>({x:table.x-.1,z:s*(table.l/2+.7+(reach-table.l/2-.7)/2),w:.6,l:reach-table.l/2-.7}))
 // The benches take up the first of the floor on one side, so the walkway behind the chairs there is narrower.
 for(const [side,gap,way] of [[-1,2.65,1],[1,1,1.9]] as const){
  const rows=Math.min(3,Math.floor((plan.b-edge-gap-way)/tread+1e-6)),cell=(length+2*.2)/3
  for(let i=0;i<3;i++)block('side-'+(side<0?'n':'s')+i,side*(edge+gap),(i-1)*cell,-side,0,cell-aisle,1,{color:'#9f2029'})
  for(let i=0;i<3;i++)block('sides-'+(side<0?'n':'s')+i,side*(edge+gap+tread),(i-1)*cell,-side,0,cell-aisle,rows-1,{color:'#1d1e22'})
 }
 const apron=2.9,flats=plan.a-long-apron>6?3:1,start=long+apron+flats*tread+.3,n=Math.max(0,Math.floor((plan.a-.45-start)/step+1e-6)),back=start+n*step
 const half=Math.min(edge,maxXAtZ(plan,back)-.05),mid=1.3
 for(const side of [-1,1])for(const s of [-1,1]){
  const id=(side<0?'e':'w')+(s<0?'n':'s')
  block('baseline-'+id,s*(mid/2+1+(half-mid/2-1)/2),side*(long+apron),0,-side,half-mid/2-1,flats,{color:'#1d1e22'})
  block('end-'+id,s*(mid/2+(half-mid/2)/2),side*start,0,-side,half-mid/2,n,{raked:true,joined:true,baseY:.15,rise:Math.max(0,Math.min(.24,(front-.1-.15)/Math.max(1,n-1))),color:p.seating.pattern.primary})
 }
 return{risers,courtside:{table,benches}}
}

export function planEvent(p:Project,plan:Plan,zones:Zone[],roofY=24):EventPlan{
 const config=resolveEventConfig(p),kind=p.sport.kind
 const permanentTotal=zones.reduce((s,z)=>s+z.capacity,0)
 if(kind==='Concert')return buildConcert(p,plan,zones,config,roofY)

 const floorMargin=kind==='Ice hockey'?1.2:2.0
 const availL=Math.max(4,2*(plan.a-floorMargin)),availW=Math.max(4,2*(plan.b-floorMargin))
 const {l:surfaceLength,w:surfaceWidth,trackScale,fitted}=fitSurface(kind,p.sport.length,p.sport.width,availL,availW)

 if(isFieldSport(kind)){
  const note=fitted?`Playing surface fitted to the ${Math.round(plan.a*2)} × ${Math.round(plan.b*2)} m stadium floor.`:undefined
  return {
   active:false,config,centerZ:0,surfaceLength,surfaceWidth,trackScale,fitted,
   turfCover:false,platformH:0,apronW:surfaceWidth,apronL:surfaceLength,
   risers:[],standing:[],delayTowers:[],
   floorSeats:0,standingCapacity:0,blockedBowlSeats:0,blockedParts:[],eventCapacity:permanentTotal,note,
  }
 }

 if(config.layout==='Courtside'&&kind.startsWith('Basketball')){
  const set=config.risers?courtside(p,plan,surfaceLength,surfaceWidth,zones.find(z=>z.decks.length)?.front.y0??0):undefined,floorSeats=set?.risers.reduce((s,r)=>s+r.seats,0)??0
  return {
   active:true,config,centerZ:0,surfaceLength,surfaceWidth,trackScale,fitted,turfCover:false,platformH:0,apronW:surfaceWidth,apronL:surfaceLength,
   risers:set?.risers??[],courtside:set?.courtside,standing:[],delayTowers:[],
   floorSeats,standingCapacity:0,blockedBowlSeats:0,blockedParts:[],eventCapacity:permanentTotal+floorSeats,
  }
 }
 // Court / Ring / Ice hockey inside a stadium or arena
 const basketball=kind.startsWith('Basketball'),boxing=kind==='Boxing',tennis=kind==='Tennis',ice=kind==='Ice hockey'
 const halfMode=config.layout==='Half-stadium'&&plan.a*2>=surfaceLength+24
 const extraL=plan.a*2-surfaceLength,extraW=plan.b*2-surfaceWidth
 const spacious=extraL>=16||extraW>=14
 const turfCover=spacious||halfMode||config.risers
 const platformH=config.raised?(boxing?1.18:basketball&&spacious?.76:0):0
 const apronPadL=basketball?6.4:boxing?3.0:tennis?10.0:ice?1.8:4.0
 const apronPadW=basketball?5.8:boxing?3.0:tennis?6.5:ice?1.8:4.0
 const apronL=Math.min(availL,surfaceLength+apronPadL)
 const apronW=Math.min(availW,surfaceWidth+apronPadW)

 let drape:DrapeSpec|undefined,blockedBowlSeats=0,blockedParts:Segment[]=[],blockedZ:EventPlan['blockedZ']
 let centerZ=0
 const enclosedRoof=['Dome','Enclosed','Retractable'].includes(p.roof.kind)
 const drapeH=Math.min(enclosedRoof?roofY-1:26,Math.max(15,roofY*.72))
 if(halfMode){
  const drapeZ=-plan.a*.06
  drape={z:drapeZ,width:2*(maxXAtZ(plan,drapeZ)-.6),height:drapeH,blocksNegativeZ:true}
  centerZ=(drapeZ+2.5+plan.a-2.2)/2
  blockedZ={limit:drapeZ,lessThan:true}
  const hit=countBlockedSeats(plan,zones,drapeZ,true)
  blockedBowlSeats=hit.blocked;blockedParts=hit.blockedParts
 }

 const risers:RiserBlock[]=[]
 let entranceRamp:EntranceRamp|undefined,overheadRig:OverheadRig|undefined
 const wallMargin=2.4,courtGap=boxing?3.2:2.6
 const minZ=halfMode?drape!.z+2.2:-(plan.a-wallMargin)
 const maxZ=plan.a-wallMargin

 // Boxing fighter entrance ramp along -Z centerline
 if(boxing&&config.catwalk&&centerZ-apronL/2-minZ>=10){
  entranceRamp={x:0,z0:minZ+1.5,z1:centerZ-apronL/2-.4,w:2.6,h:Math.max(.55,platformH*.72)}
 }
 // Overhead 4-post truss lighting rig for stadium boxing (or when toggled)
 if(boxing&&config.towers&&spacious){
  overheadRig={x:0,z:centerZ,w:apronW+3.4,l:apronL+3.4,h:Math.min(enclosedRoof?roofY-2:16,12.5)}
 }

 const showRisers=config.layout!=='Open floor'&&config.risers&&spacious
 if(showRisers){
  const maxRiserH=Math.min(7.5,Math.max(3.2,roofY*.35))
  // Sideline risers (North: x < 0 facing +X, South: x > 0 facing -X)
  const frontX=apronW/2+courtGap
  const sideBackX=plan.b-wallMargin
  const sideDepth=sideBackX-frontX
  if(sideDepth>=2.6){
   const zSpanLo=Math.max(minZ+1,centerZ-apronL/2-2.2)
   const zSpanHi=Math.min(maxZ-1,centerZ+apronL/2+2.2)
   const maxZCorner=maxZAtX(plan,sideBackX)-wallMargin
   const lo=Math.max(zSpanLo,-maxZCorner),hi=Math.min(zSpanHi,maxZCorner)
   const span=hi-lo,midZ=(lo+hi)/2
   if(span>=6){
    for(const s of [-1,1]){
     if(boxing&&sideDepth>12){
      // Inner flat ringside chairs + outer raked risers
      const flatD=Math.min(8.5,sideDepth*.42),aisle=1.8,rakeD=sideDepth-flatD-aisle
      const inner=makeRiser('ringside-'+(s>0?'s':'n'),s*frontX,midZ,-s,0,span,flatD,false)
      if(inner)risers.push(inner)
      const outer=makeRiser('riser-'+(s>0?'s':'n'),s*(frontX+flatD+aisle),midZ,-s,0,span,rakeD,true,maxRiserH)
      if(outer)risers.push(outer)
     }else{
      const r=makeRiser('riser-'+(s>0?'s':'n'),s*frontX,midZ,-s,0,span,sideDepth,true,maxRiserH)
      if(r)risers.push(r)
     }
    }
   }
  }

  // Endline risers (East: z < centerZ facing +Z, West: z > centerZ facing -Z)
  // Spanning wide across the endzones (leaving diagonal corner tunnels & central player/entrance aisle!)
  const addEndRiser=(side:'east'|'west',frontZ:number,backZ:number,dirZ:number)=>{
   const totalD=Math.abs(backZ-frontZ)
   if(totalD<2.8)return
   // Split deep endzone risers into lower + upper banks with a cross-aisle (classic Final Four layout)
   const splitD=totalD>17
   const banks=splitD?[[frontZ,frontZ-dirZ*(totalD*.44)],[frontZ-dirZ*(totalD*.44+2.2),backZ]]:[[frontZ,backZ]]
   banks.forEach(([fz0,fz1],bi)=>{
    const d=Math.abs(fz1-fz0)
    if(d<2.4)return
    const availX=Math.min(maxXAtZ(plan,fz0),maxXAtZ(plan,fz1))-wallMargin
    if(availX<4)return
    const hasRamp=side==='east'&&entranceRamp
    const tunnelW=hasRamp?entranceRamp!.w+2.4:availX>15?3.0:0
    const raked=!(boxing&&bi===0&&splitD)
    if(tunnelW>0){
     const blockW=availX-tunnelW/2
     for(const sx of [-1,1]){
      const r=makeRiser(`riser-${side}-${bi}-${sx>0?'s':'n'}`,sx*(tunnelW/2+blockW/2),fz0,0,dirZ,blockW,d,raked,maxRiserH)
      if(r)risers.push(r)
     }
    }else{
     const r=makeRiser(`riser-${side}-${bi}`,0,fz0,0,dirZ,availX*2,d,raked,maxRiserH)
     if(r)risers.push(r)
    }
   })
  }
  addEndRiser('east',centerZ-apronL/2-courtGap,minZ,1)
  addEndRiser('west',centerZ+apronL/2+courtGap,maxZ,-1)
 }

 const floorSeats=risers.reduce((s,r)=>s+r.seats,0)
 const eventCapacity=Math.max(0,permanentTotal-blockedBowlSeats+floorSeats)
 const active=spacious||halfMode||floorSeats>0||platformH>0
 const note=fitted
  ?`Playing surface fitted to the ${Math.round(plan.a*2)} × ${Math.round(plan.b*2)} m stadium floor.`
  :halfMode
   ?`Half-stadium arena setup with acoustic divider curtain${floorSeats?' and '+floorSeats.toLocaleString('en-US')+' temporary floor seats':''}.`
   :active&&basketball
    ?`Final Four stadium conversion with ${platformH?'raised court platform':'court decking'}${floorSeats?' and '+floorSeats.toLocaleString('en-US')+' temporary riser seats':''}.`
    :active&&boxing
     ?`Stadium fight setup with raised ring${entranceRamp?', entrance ramp':''}${floorSeats?' and '+floorSeats.toLocaleString('en-US')+' ringside floor seats':''}.`
     :active
      ?`Stadium floor conversion${floorSeats?' adding '+floorSeats.toLocaleString('en-US')+' temporary floor seats':''}.`
      :undefined
 return {
  active,config,centerZ,surfaceLength,surfaceWidth,trackScale,fitted,
  turfCover,platformH,apronW,apronL,risers,standing:[],delayTowers:[],
  entranceRamp,overheadRig,drape,floorSeats,standingCapacity:0,
  blockedBowlSeats,blockedParts,blockedZ,eventCapacity,note,
 }
}
