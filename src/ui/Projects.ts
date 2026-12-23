import {Effect,Random,Schema} from 'effect'
import {Command,Component,UiSchema} from 'effect/ui'
import {Html,HtmlCommand} from 'effect/ui/html'
import {ArrowUpRight,Box,Check,Copy,FolderOpen,Image,Plus,Shuffle,Trash2,Upload} from 'lucide'
import {act,acting,Acting,actions} from '../app/actions'
import {remember} from '../app/remember'
import {launch,waitFor} from '../app/runtime'
import {closeDialog,command,confirmAction,current,dialog,edit,editorStore,fmt,notify,problem,set} from '../app/store'
import {solve} from '../engine/layout'
import {makePreset,templates,variationScopes,vary,type Variation} from '../model/presets'
import type {Project,SavedCamera} from '../model/project'
import {savePose} from '../render/cameras'
import {runtime} from '../render/stage'
import {library,openProject,openStored,ProjectCard,remove,saveCopy} from '../storage/library'
import {Button,IconButton,Numeric,Select} from './controls'
import {Modal} from './dialog'
import {Icon} from './icons'
import {PlanThumb} from './profiles'

const varied=remember((p:Project,scope:Variation,seed:number)=>{
 const draft=structuredClone(p)
 vary(draft,scope,seed)
 return{draft,layout:solve(draft,false)}
})
const projects=actions('projects',{
 create(index:number){launch(openProject(makePreset(index)))},
 remove:(id:string,name:string)=>confirmAction({title:'Delete '+name+'?',detail:'This removes the copy stored in this browser. This action cannot be undone.',action:'Delete',danger:true,
 run:()=>{launch(Effect.match(remove(id),{onSuccess:()=>dialog('library'),onFailure:error=>problem(error._tag==='StorageError'?error.cause:error)}))}}),
 name(name:string,copy:boolean){
 if(!name)return
 if(copy){launch(saveCopy(name));return}
 edit('Rename project',draft=>{
 if(draft.equipment.name===draft.name.slice(0,34))draft.equipment.name=name.slice(0,34)
 draft.name=name
 },false)
 closeDialog()
 },
 vary(scope:Variation,seed:number){
 const {draft}=varied(current().project,scope,seed)
 edit('Generate variation',p=>Object.assign(p,draft),false)
 closeDialog();command('fit')
 },
 openCamera(camera:SavedCamera){
 closeDialog();set({tool:'Orbit',view:'Model',projection:camera.orthographic,command:{type:'restore',camera}})
 },
 removeCamera:(id:string)=>edit('Remove camera',p=>p.cameras=p.cameras.filter(v=>v.id!==id),false),
})

const presets=remember(()=>templates.map((t,index)=>{
 const p=makePreset(index),l=solve(p,false),{kind}=p.sport
 const category=index===16||index===17||index===1?'Schools & local':(index>=11&&index<=14)||kind.startsWith('Basketball')||kind==='Ice hockey'||kind==='Tennis'?'Arenas':t.sport==='American football'?'Football':'Stadiums'
 return{...t,index,kind,total:l.total,shape:p.layout.shape,category}
}))
const PresetMessage=UiSchema.TaggedEnum({...Acting,Searched:{term:Schema.String},Sorted:{category:Schema.String},Chosen:{index:Schema.Number}})
export const Presets=Html.component({
 name:'Presets',model:Schema.Struct({term:Schema.String,category:Schema.String,index:Schema.Number}),message:PresetMessage,
}).make({
 init:()=>({term:'',category:'All',index:0}),
 update:{
 Act:acting,
 Searched:($,{term})=>$.evolve({term:()=>term}),
 Sorted:($,{category})=>$.evolve({category:()=>category}),
 Chosen:($,{index})=>$.evolve({index:()=>index}),
 },
 view:(h,{term,category,index})=>{
 const results=presets().filter(t=>(category==='All'||(category==='Famous venues'?!!t.famous:category===t.category))&&[t.name,t.kind,t.subtitle,t.shape].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
 const chosen=results.find(t=>t.index===index)??results[0]
 return Modal(h,{title:'Preset library',close:act.closeDialog(),className:'library-modal'},[
 h.div.class('preset-controls').children(
 h.input.class('input').attrs({type:'search','aria-label':'Search presets',placeholder:'Find a sport, venue or shape'}).value(term).on('input',({value})=>PresetMessage.Searched({term:value})),
 Select(h,{compact:true,label:'Venue type',items:['All','Famous venues','Stadiums','Football','Arenas','Schools & local'] as string[],value:category,to:category=>PresetMessage.Sorted({category})})),
 h.div.class('preset-grid').children(
 results.map(t=>Button(h,'preset-card',
 h.img.attrs({src:import.meta.env.BASE_URL+'presets/'+t.index+'.webp',alt:'',width:'620',height:'372'}),
 h.span.class('preset-details').children(
 h.span.class('between').children(h.strong(t.name),chosen===t&&Icon(h,Check,15)),
 h.span.class('muted').children(t.subtitle),
 h.span.class('mono').children(fmt(t.total)+' seats')))
 .key(`${t.index}`).attr('aria-pressed',`${chosen===t}`).on('click',PresetMessage.Chosen({index:t.index})).on('dblclick',projects.create(t.index))),
 !results.length&&h.div.class('empty').children('No matches. Try another sport or category.')),
 h.div.class('modal-actions').children(
 Button(h,'button file-link',Icon(h,FolderOpen,15),'Open local').on('click',act.dialog('library')),h.span.class('grow'),
 Button(h,'button primary',Icon(h,Plus,17),'Create ',chosen?.name).disabled(!chosen).on('click',chosen&&projects.create(chosen.index)))])
 },
})

const LibraryMessage=UiSchema.TaggedEnum({...Acting,Listed:{rows:Schema.Array(ProjectCard)},Opened:{id:Schema.String,copy:Schema.Boolean},Failed:{error:Schema.String}})
const List=Command.make('ListProjects',{},()=>Effect.match(waitFor(library),{
 onSuccess:rows=>LibraryMessage.Listed({rows}),
 onFailure:()=>LibraryMessage.Failed({error:'The browser library is unavailable here. Import a project file to work locally.'}),
}))
const Open=Command.make('OpenProject',{args:{id:Schema.String,copy:Schema.Boolean}},({id,copy})=>Effect.match(waitFor(openStored(id,copy)),{
 onSuccess:()=>Component.noop,
 onFailure:error=>{
 const reason=error._tag==='StorageError'?error.cause:error
 return LibraryMessage.Failed({error:reason instanceof Error?reason.message:'Unable to open project.'})
 },
}))
export const Library=Html.component({
 name:'Library',model:Schema.Struct({rows:Schema.optional(Schema.Array(ProjectCard)),error:Schema.String}),message:LibraryMessage,reads:{editor:editorStore.shared},
}).make({
 init:$=>$.set({error:''}).run(List.make()),
 update:{
 Act:acting,
 Listed:($,{rows})=>$.set({...$.model,rows}),
 Opened:($,{id,copy})=>!copy&&id===$.reads.editor.project.id?acting($,act.closeDialog()):$.run(Open.make({id,copy})),
 Failed:($,{error})=>$.set({...$.model,error}),
 },
 view:(h,{rows,error})=>{
 const {id:open}=h.reads.editor.project
 return Modal(h,{title:'Local projects',close:act.closeDialog(),className:'local-modal'},[
 h.p.class('help').children('Saved in this browser on this device. Export a project file to move your work between devices.'),
 error&&h.p.class('warning').attr('role','alert').children(error),
 h.div.class('local-list').children(
 !rows&&!error&&h.div.class('empty').children('Opening library…'),
 rows&&!rows.length&&h.div.class('empty').children(Icon(h,Box,25),'No local projects yet. Save a project to see it here.'),
 rows?.map(row=>h.div.key(row.id).class('local-item').children(
 Button(h,'row grow',
 h.span.class('swatch').style({background:row.colors[0],borderColor:row.colors[1]}),
 h.span.class('grow').children(
 h.strong.class('truncate').children(row.name+(row.id===open?' · Open':'')),
 h.small(`${row.kind} · ${fmt(row.capacity)} seats`),
 h.small(new Date(row.modified).toLocaleString()))).on('click',LibraryMessage.Opened({id:row.id,copy:false})),
 IconButton(h,'Duplicate '+row.name,Icon(h,Copy,15)).on('click',LibraryMessage.Opened({id:row.id,copy:true})),
 IconButton(h,'Delete '+row.name,Icon(h,Trash2,16)).disabled(row.id===open).on('click',projects.remove(row.id,row.name))))),
 h.div.class('modal-actions').children(Button(h,'button',Icon(h,Upload,16),'Import file').on('click',act.openFile()),
 h.span.class('grow'),Button(h,'button primary',Icon(h,Plus,16),'New project').on('click',act.dialog('presets')))])
 },
})

const Name=Html.ref('name','input')
const NameMessage=UiSchema.TaggedEnum({...Acting,Typed:{name:Schema.String},Focused:{}})
export const ProjectName=Html.component({
 name:'ProjectName',props:Schema.Struct({name:Schema.String,copy:Schema.Boolean}),model:Schema.Struct({name:Schema.String}),message:NameMessage,
}).make({
 init:({props:{name,copy}})=>({name:copy?name+' copy':name}),
 update:{Act:acting,Typed:($,{name})=>$.set({name}),Focused:$=>$.run(HtmlCommand.select(Name,()=>Component.noop))},
 view:(h,{name})=>{
 const {copy}=h.props
 return Modal(h,{title:copy?'Save a copy':'Rename project',close:act.closeDialog()},[
 h.form.class('stack').on('submit',projects.name(name.trim(),copy)).children(
 h.label.class('stack').children('Project name',h.input.ref(Name).class('input').attrs({'data-initial-focus':'',type:'text',autocomplete:'off',maxlength:'70'}).value(name)
 .on('input',({value})=>NameMessage.Typed({name:value})).on('focus',NameMessage.Focused())),
 h.div.class('modal-actions').children(Button(h,'button','Cancel').on('click',act.closeDialog()),
 h.button.class('button primary').attr('type','submit').disabled(!name.trim()).children(copy?'Save a copy':'Rename')))])
 },
})

const VariationMessage=UiSchema.TaggedEnum({...Acting,Seeded:{seed:Schema.Number},Scoped:{scope:Schema.Literals(variationScopes)},Shuffled:{}})
const Shuffled=Command.make('ShuffleSeed',{},()=>Effect.map(Random.nextIntBetween(1,2147483646),seed=>VariationMessage.Seeded({seed})))
export const VariationDialog=Html.component({
 name:'VariationDialog',props:Schema.Struct({seed:Schema.Number}),model:Schema.Struct({seed:Schema.Number,scope:Schema.Literals(variationScopes)}),message:VariationMessage,reads:{editor:editorStore.shared},
}).make({
 init:({props:{seed}})=>({seed:seed===2147483646?1:seed+1,scope:'All' as const}),
 update:{Act:acting,Seeded:($,{seed})=>$.set({...$.model,seed}),Scoped:($,{scope})=>$.set({...$.model,scope}),Shuffled:$=>$.run(Shuffled.make())},
 view:(h,{seed,scope})=>{
 const {draft,layout:l}=varied(h.reads.editor.project,scope,seed)
 return Modal(h,{title:'Generate variation',close:act.closeDialog(),description:'Try a repeatable variation. Locked components retain their settings.'},[
 h.div.class('variation-preview').children(PlanThumb(h,draft,l),h.div(
 h.strong(fmt(l.total)+' seats'),h.span(draft.layout.shape),h.span(draft.facade.style),h.span(draft.roof.kind+' roof'),h.span(draft.site.kind))),
 Select(h,{label:'Change',items:variationScopes,value:scope,to:scope=>VariationMessage.Scoped({scope})}),
 Numeric(h,{label:'Seed',value:seed,min:1,max:2147483646,to:seed=>VariationMessage.Seeded({seed})}),
 h.div.class('modal-actions').children(Button(h,'button',Icon(h,Shuffle,15),'New seed').on('click',VariationMessage.Shuffled()),
 Button(h,'button primary','Apply variation').on('click',projects.vary(scope,seed)))])
 },
})

const CameraMessage=UiSchema.TaggedEnum({...Acting,Typed:{name:Schema.String},Saved:{}})
/** Keeps the view on screen, and names the next one. */
const SaveCamera=Command.make('SaveCamera',{args:{name:Schema.String}},({name})=>Effect.sync(()=>{
 const {stage}=runtime
 if(!stage||!name)return Component.noop
 const pose=savePose(stage.nav.pose(),name)
 if(!edit('Save camera',p=>p.cameras.push(pose),false))return Component.noop
 notify('Camera saved.')
 return CameraMessage.Typed({name:nextView()})
}))
const nextView=()=>'View '+(current().project.cameras.length+1)
export const Cameras=Html.component({
 name:'Cameras',model:Schema.Struct({name:Schema.String}),message:CameraMessage,reads:{editor:editorStore.shared},
}).make({
 init:()=>({name:nextView()}),
 update:{Act:acting,Typed:($,{name})=>$.set({name}),Saved:$=>$.run(SaveCamera.make({name:$.model.name.trim()}))},
 view:(h,{name})=>{
 const {view,project:{cameras}}=h.reads.editor
 return Modal(h,{title:'Saved cameras',close:act.closeDialog()},[
 view==='Model'&&h.form.class('row').on('submit',CameraMessage.Saved()).children(
 h.input.class('input grow').attrs({type:'text',maxlength:'70','aria-label':'Camera name'}).value(name).on('input',({value})=>CameraMessage.Typed({name:value})),
 h.button.class('button primary').attr('type','submit').disabled(cameras.length>=60||!name.trim()).children('Save camera')),
 !cameras.length&&h.div.class('empty').children(Icon(h,Image,24),'Saved viewpoints travel with this project.'),
 h.div.class('local-list').children(cameras.map(c=>h.div.key(c.id).class('local-item').children(
 Button(h,'line-action',h.span.class('truncate').children(c.name),h.span.class('grow'),Icon(h,ArrowUpRight,16)).on('click',projects.openCamera(c)),
 IconButton(h,'Remove '+c.name,Icon(h,Trash2,16)).on('click',projects.removeCamera(c.id)))))])
 },
})
