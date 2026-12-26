// A camera study for the stock soccer presets. The coordinates use the engine's
// axes. +X points towards the south stand, -Z towards the east end.
import {Vector3} from 'three'
import type {Layout} from '../../src/engine/layout'
import type {Project} from '../../src/model/project'
import {planTour, tourPose, type Stop} from '../../src/render/tour'

export function pitchArrival(p:Project, layout:Layout, path:'direct'|'wide'|'tight'='tight'):Stop {
  const gate = planTour(p,layout)[0]
  if (p.sport.kind !== 'Soccer' || gate?.id !== 'gate') throw new Error('This study needs a soccer ground with an arrival stop.')
  const first = tourPose(gate,gate.hold,16/9)
  const {x,z} = first.position
  const {height:h, plan:{a,b}} = layout
  const waypoint = (x:number,y:number,z:number,up:number,along:number) => ({
    position:new Vector3(x,y,z), target:new Vector3(0,up,along),
  })
  const [dx,dz,eye] = path==='tight' ? [1.5,1.9,2.2] : [2,3,1.63]
  const end = waypoint(p.sport.width/2+dx,eye,-p.sport.length/2-dz,4,-9)
  const shots = path==='direct' ? [first,end] : [
    first,
    waypoint(x+2,h*.72,z-6,h*.59,z*.45),
    waypoint(x*.78,h+15,-.44*a,h*.37,-5),
    waypoint(b*.90,h+14,-.59*a,7,-6),
    waypoint(b*.59,h*.63,-.64*a,4,-7),
    {position:end.position.clone().lerp(new Vector3(b*.61,h*.55,-.59*a),.35),target:end.target},
    end,
  ]
  return {...gate,id:'arrival-'+path,title:'Pitch arrival',place:p.name,line:'Above the south stand to the corner flag.',
    target:'pitch',edit:'Edit surface',light:'Golden hour',shots,hold:.5,fov:66}
}
