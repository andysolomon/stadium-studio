import {Cause,Effect,Queue,Schema,Stream} from 'effect'
import {Command,UiSchema} from 'effect/ui'
import {Html} from 'effect/ui/html'
import {Armchair,Box,Camera,Check,Download,FileBraces,FolderArchive,Image,Layers,PenTool} from 'lucide'
import {act,acting,Acting} from '../app/actions'
import {active,fmt,notify,type Editor} from '../app/store'
import {baseName,capture,download,projectFile,seatCsv,svgFile} from '../export/files'
import type {ModelOptions} from '../export/model'
import {attempt,attemptAsync,fail} from '../model/problem'
import {scopedName} from '../model/project'
import {activeSite} from '../render/stage'
import {Button,SegmentButtons,Select,Toggle} from './controls'
import {Modal} from './dialog'
import {Icon} from './icons'

const formats=['JSON','GLB','OBJ','PNG','CSV','SVG'] as const
type Format=typeof formats[number]
const choices:Record<Format,{label:string;icon:typeof Box;detail:string}>={
 JSON:{label:'Project',icon:FileBraces,detail:'Editable JSON'},
 GLB:{label:'GLB model',icon:Box,detail:'Binary glTF'},
 OBJ:{label:'OBJ model',icon:FolderArchive,detail:'ZIP with materials'},
 PNG:{label:'Image',icon:Image,detail:'Current camera'},
 CSV:{label:'Seats',icon:Armchair,detail:'Seat schedule'},
 SVG:{label:'Drawing',icon:PenTool,detail:'Plan or section'},
}
const details=['Draft','Standard','Fine'] as const
const Editing=Schema.Any as Schema.Codec<Editor>
const Model=Schema.Struct({
 format:Schema.Literals(formats),options:Schema.Any as Schema.Codec<ModelOptions>,scale:Schema.Literals(['1×','2×','3×']),clear:Schema.Boolean,
 /** How far an export that is running has come. */
 progress:Schema.optional(Schema.Number),error:Schema.String,done:Schema.String,
})
const ExportMessage=UiSchema.TaggedEnum({
 ...Acting,Picked:{format:Schema.Literals(formats)},Changed:{values:Schema.Any as Schema.Codec<Partial<typeof Model.Type>>},Tuned:{values:Schema.Any as Schema.Codec<Partial<ModelOptions>>},
 Started:{},Progressed:{share:Schema.Number},Failed:{error:Schema.String},Finished:{done:Schema.String},
})
const isModel=(format:Format)=>format==='GLB'||format==='OBJ'
const fileName=({project:p,view,...e}:Editor,{format,options}:typeof Model.Type)=>
 baseName(p.name)+(isModel(format)&&options.scope==='Selection'?'-'+baseName(scopedName(p,active({project:p,view,...e}))):format==='CSV'?'-seats':format==='SVG'?'-'+view:'')+'.'+(format==='OBJ'?'zip':format.toLowerCase())

const makeFile=Effect.fnUntraced(function*({project:p,layout}:Editor,{format,options,scale,clear}:typeof Model.Type,progress:(share:number)=>void){
 switch(format){
 case 'JSON':return projectFile(p)
 case 'PNG':return yield* capture(parseFloat(scale),clear)
 case 'CSV':return yield* seatCsv(p,layout,progress)
 case 'SVG':return yield* attempt(svgFile)
 default:{
 const {exportModel}=yield* attemptAsync(()=>import('../export/model'))
 return yield* exportModel(p,layout,{...options,format},progress)
 }}
})
/** Makes the file and hands it to the browser. Closing the dialog stops it. */
const Export=Command.make('Export',{args:{editor:Editing,chosen:Model},stream:true},({editor,chosen})=>Stream.callback<typeof ExportMessage.Type>(queue=>Effect.gen(function*(){
 const file=yield* makeFile(editor,chosen,share=>{Queue.offerUnsafe(queue,ExportMessage.Progressed({share}))}),name=fileName(editor,chosen)
 if(file.size<4)return yield* fail('The file was empty.')
 download(file,name)
 notify('Exported '+name)
 Queue.offerUnsafe(queue,ExportMessage.Finished({done:name+' · '+(file.size>1048576?(file.size/1048576).toFixed(1)+' MB':Math.ceil(file.size/1024)+' KB')}))
}).pipe(Effect.catchCause(cause=>Effect.sync(()=>{
 const error=Cause.squash(cause)
 Queue.offerUnsafe(queue,ExportMessage.Failed({error:error instanceof Error?error.message:'Could not export that file.'}))
})),Effect.andThen(Queue.end(queue)))))

export const ExportDialog=Html.component({
 name:'ExportDialog',props:Schema.Struct({editor:Editing,shot:Schema.Boolean}),model:Model,message:ExportMessage,
}).make({
 init:({props:{editor:e,shot}})=>({
 format:shot?'PNG' as const:e.exportSelection?'GLB' as const:'JSON' as const,scale:'2×' as const,clear:false,error:'',done:'',
 options:{format:'GLB' as const,quality:1 as const,seats:true,crowd:!!e.exportSelection&&active(e)==='crowd',context:!!e.exportSelection&&active(e)==='site',scope:e.exportSelection?'Selection' as const:'Everything' as const,selection:e.selected,site:activeSite(e),isolated:e.isolate,expanded:false},
 }),
 update:{
 Act:acting,
 Picked:($,{format})=>$.set({...$.model,format,error:'',done:''}),
 Changed:($,{values})=>$.set({...$.model,...values}),
 Tuned:($,{values})=>$.set({...$.model,options:{...$.model.options,...values}}),
 Started:$=>$.set({...$.model,error:'',done:'',progress:.01}).run(Export.make({editor:$.props.editor,chosen:$.model})),
 Progressed:($,{share})=>$.set({...$.model,progress:share}),
 Failed:($,{error})=>$.set({...$.model,error,progress:undefined}),
 Finished:($,{done})=>$.set({...$.model,done,progress:undefined}),
 },
 view:(h,{format,options,scale,clear,progress,error,done})=>{
 const {editor:e,shot}=h.props,p=e.project,running=progress!==undefined
 const change=(values:Partial<typeof Model.Type>)=>ExportMessage.Changed({values}),tune=(values:Partial<ModelOptions>)=>ExportMessage.Tuned({values})
 return Modal(h,{title:shot?'Take a picture':'Export',close:act.closeDialog(),className:'export-modal'},[
 h.fieldset.class('plain stack').disabled(running).children(
 !shot&&h.div.class('export-grid').children(formats.map(k=>Button(h,'',Icon(h,choices[k].icon),h.strong(choices[k].label),h.small(choices[k].detail))
 .key(k).attr('aria-pressed',`${format===k}`).disabled(k==='PNG'&&e.view!=='Model'||k==='SVG'&&!['Section','Plan'].includes(e.view)).on('click',ExportMessage.Picked({format:k})))),
 format==='JSON'&&h.p.class('help').children('Includes the editable design, uploaded graphics, saved site, cameras and seed. To reopen it, choose Import project file.'),
 format==='SVG'&&h.p.class('help').children(`Save the ${e.view.toLowerCase()} as a scalable vector drawing with the current colors.`),
 format==='CSV'&&h.p.class('help').children(`One row for each of the ${fmt(e.layout.total)} physical seats, with its ID, location in meters, angle, style, color and occupancy.`),
 format==='PNG'&&[
 h.div.class('row shot-header').children(Icon(h,Camera,20),h.span('Current 3D camera, without editing controls')),
 SegmentButtons(h,{label:'Image size',value:scale,items:['1×','2×','3×'],to:scale=>change({scale})}),
 Toggle(h,{label:'Transparent background',checked:clear,to:clear=>change({clear})})],
 isModel(format)&&[
 Select(h,{label:'Include',value:options.scope,items:['Everything','Visible','Selection'],to:scope=>tune({scope})}),
 options.scope==='Selection'&&h.p.class('row help').children(Icon(h,Layers,15),e.selected.map(k=>scopedName(p,k)).join(', ')),
 SegmentButtons(h,{label:'Export detail',items:details,value:details[options.quality],to:v=>tune({quality:v==='Fine'?2:v==='Draft'?0:1})}),
 Toggle(h,{label:'Seat geometry',checked:options.seats,to:seats=>tune({seats})}),
 Toggle(h,{label:'Supporters',checked:options.crowd,disabled:!p.crowd.enabled,to:crowd=>tune({crowd})}),
 Toggle(h,{label:'Site context',checked:options.context,disabled:options.site.kind==='Studio',to:context=>tune({context})}),
 format==='GLB'&&Toggle(h,{label:'Expand repeated geometry',checked:options.expanded,to:expanded=>tune({expanded})}),
 h.p.class('help').children('Assembled geometry in meters. Temporary cuts and highlights are excluded. '+(format==='GLB'&&!options.expanded?'Uses EXT_mesh_gpu_instancing. Expand for viewers without instancing support.':'Expanded seats and crowds can create large files. Draft detail uses less memory.'))]),
 running&&h.div.class('stack export-progress').attr('role','status').children(h.span(`Preparing ${format}…`),h.progress.attrs({value:`${progress}`,max:'1'})),
 error&&h.p.class('warning').attr('role','alert').children(error),
 done&&h.div.class('row success').attr('role','status').children(Icon(h,Check,16),done),
 h.div.class('modal-actions').children(Button(h,'button',running?'Cancel':'Close').on('click',act.closeDialog()),h.span.class('grow'),
 Button(h,'button primary',Icon(h,Download,16),'Download '+format).disabled(running).on('click',ExportMessage.Started()))])
 },
})
