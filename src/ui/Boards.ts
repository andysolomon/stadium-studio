import {act,type Action} from '../app/actions'
import type {Editor} from '../app/store'
import type {Html} from 'effect/ui/html'
import {enclosed} from '../engine/layout'
import {boardPlaces,boardSizes,boardTypes,hungBoards,isHung,isSide,labels,segments,standBoards,type Board,type Segment} from '../model/project'
import {Button,Numeric,PanelGroup,Select} from './controls'

type H=Html.H<Action>
/** Small drawings of the boards, 54 by 38: the lines that hold each one up, its dark parts, and its screens. */
const drawings:Record<Exclude<Board,'None'>,{lines?:string;screens:string;solid?:string}>={
 'Center hung':{lines:'M19 3v8M35 3v8',screens:'M14 11h20v13H14ZM36 12l5 2v8l-5 2Z'},
 'Tapered':{lines:'M14 3v6M40 3v6',screens:'M11 9h32l-5 15H16ZM17 27h20v4H17Z'},
 'Octagon':{lines:'M17 3v7M37 3v7',screens:'M16 10h22v14H16ZM9 12l5-1.600v13l-5-1.800ZM45 12l-5-1.600v13l5-1.800Z',solid:'M12 26h30l-6 4H18Z'},
 'Cylinder':{lines:'M17 3v7M37 3v7',screens:'M12 11q15 5 30 0v14q-15 5-30 0Z'},
 'Stacked':{lines:'M13 2v5M41 2v5',screens:'M9 7q18 6 36 0v4q-18 6-36 0ZM16 16h22v11H16ZM18 30q9 2 18 0v4q-9 2-18 0Z'},
 'Wraparound':{lines:'M14 3v5M40 3v5M11 4q16 4 32 0',screens:'M10 9q17 5 34 0v13q-17 5-34 0ZM16 27q11 2 22 0l-4 5H20Z'},
 'Twin screens':{lines:'M8 3v8M26 3v5M33 3v5M46 3v8',screens:'M5 11l22-3v22L5 26ZM30 8h18v22H30Z'},
 'Halo':{lines:'M10 3v9M27 3v6M44 3v9',screens:'M5 15a22 7 0 0 1 44 0v4a22 7 0 0 0-44 0ZM5 21a22 7 0 0 0 44 0v5a22 7 0 0 1-44 0Z'},
 'Oval ring':{lines:'M9 2v6M45 2v6',screens:'M3 14q0-7 9-7h30q9 0 9 7v5q0-6-9-6H12q-9 0-9 6ZM3 21q0 5 9 5h30q9 0 9-5v8q0 6-9 6H12q-9 0-9-6Z'},
 'End board':{lines:'M18 25v11M36 25v11',screens:'M12 8h30v17H12Z'},
 'Panorama':{lines:'M10 24v11M21 26v9M33 26v9M44 24v11',screens:'M3 11q24 6 48 0v12q-24 6-48 0Z'},
 'Triptych':{lines:'M21 26v10M33 26v10',screens:'M16 7h22v19H16ZM3 8l11 3v11L3 25ZM51 8l-11 3v11l11 3Z'},
 'Portrait pair':{lines:'M15 30v6M39 30v6',screens:'M9 4h12v26H9ZM33 4h12v26H33Z'},
 'Marquee':{lines:'M8 14v22M46 14v22M8 14Q27-4 46 14',screens:'M12 15h30v15H12ZM18 8h18v4H18Z'},
 'Traditional':{lines:'M16 30v6M38 30v6',screens:'M14 16h7v8h-7ZM24 16h6v5h-6ZM33 16h7v8h-7Z',solid:'M10 12h34v18H10ZM16 7h22v4H16ZM27 1a2.500 2.500 0 1 1 0 5a2.500 2.500 0 0 1 0-5Z'},
 'Corner':{lines:'M15 23v12M30 26v9M3 36L20 28H51',screens:'M10 9l25 4v14L10 22Z'},
 'Freestanding':{lines:'M4 36h46',screens:'M14 5h26v15H14Z',solid:'M18 21h4v15h-4ZM32 21h4v15h-4Z'},
}
/** The map of the stands, as it is on screen: north at the top. */
const map:(Segment|null)[]=['nw','north','ne','west',null,'east','sw','south','se']
const pick=(from:Board)=>(board:Board)=>act.change('Scoreboard','equipment',{board,
 // A corner board has a place of its own. Nothing else takes it over.
 ...board!==from&&(board==='Corner'||from==='Corner')?{boardPlaces:undefined}:{}})
export const BoardEditor=(h:H,{project:p}:Editor)=>{
 const e=p.equipment,places=boardPlaces(e),hung=isHung(e.board),choose=pick(e.board)
 const name=(k:Segment)=>isSide(k)?p.stands[k].name:labels[k]+' corner'
 const samples=(label:string,list:readonly Exclude<Board,'None'>[])=>h.div.key(label).class('board-group').children(
 h.span.class('board-kind').children(label),
 h.div.class('material-samples').attrs({role:'group','aria-label':label}).children(list.map(k=>{
 const d=drawings[k]
 return Button(h,'',h.svg.attrs({viewBox:'0 0 54 38','aria-hidden':'true'}).children(
 d.lines&&h.path.attrs({d:d.lines,fill:'none',stroke:'currentColor','stroke-width':'1.3',opacity:'.55'}),
 d.solid&&h.path.attrs({d:d.solid,fill:'currentColor',opacity:'.75'}),
 h.path.attrs({d:d.screens,fill:k==='Traditional'?'#ffc247':e.brand,stroke:'currentColor','stroke-width':'1','stroke-linejoin':'round'}),
 )).key(k).attrs({title:k,'aria-label':k,'aria-pressed':`${k===e.board}`}).on('click',choose(k))
 })))
 return PanelGroup(h,{title:'Scoreboard'},[
 Select(h,{label:'Design',value:e.board,items:boardTypes,to:choose}),
 samples('Over the field',hungBoards),samples('At the stands',standBoards),
 hung&&!enclosed(p)&&h.p.class('warning help').children('This scoreboard needs an overhead roof. ',Button(h,'','Edit roof').on('click',act.select('roof'))),
 e.board!=='None'&&Numeric(h,{label:'Scoreboard size',value:e.boardSize??1,min:boardSizes[0],max:boardSizes[1],step:.05,unit:'%',slider:true,to:boardSize=>act.change('Scoreboard size','equipment',{boardSize})}),
 e.board!=='None'&&h.p.class('help').children(hung?'It stops growing before it meets the roof or hides the field from the last row.':'It stops growing when it fills its stand. On an open canopy it rises over the front edge.'),
 !hung&&e.board!=='None'&&h.div.class('board-group').children(
 h.span.class('board-kind').children('Where it stands'),
 h.div.class('board-map').attrs({role:'group','aria-label':'Where the scoreboard stands'}).children(map.map(k=>{
 if(!k)return h.span.key('field').class('board-field').attr('aria-hidden','true').children('Field')
 const on=places.includes(k)
 return Button(h,'',h.span(isSide(k)?p.stands[k].name:k.toUpperCase())).key(k).attrs({title:name(k),'aria-label':'Scoreboard at '+name(k),'aria-pressed':`${on}`})
 // One always stays.
 .disabled(on&&places.length===1)
 .on('click',act.change('Scoreboard places','equipment',{boardPlaces:segments.filter(s=>s===k?!on:places.includes(s))},false))
 }))),
 ])
}
