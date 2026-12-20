import {expect,test,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {unzipSync,strFromU8} from 'fflate'
import {XMLValidator} from 'fast-xml-parser'
import {PNG} from 'pngjs'
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js'
import {Mesh} from 'three'
import {makePreset} from '../src/model/presets'
import {readProject} from '../src/model/project'
import {solve} from '../src/engine/layout'
import {start,button,closeModal,modal,editNumber,projectAction} from './helpers'

type Report={issues:{numErrors:number;messages:{severity:number;code:string;message:string;pointer:string}[]}}
const {validateBytes}=createRequire(import.meta.url)('gltf-validator') as {validateBytes:(input:Uint8Array,options:object)=>Promise<Report>}
async function download(page:Page,ext:string){
 const waiting=page.waitForEvent('download',{timeout:72000})
 await button(page,'Download '+ext).click()
 const result=await waiting
 expect(await result.failure()).toBeNull()
 expect(result.suggestedFilename()).toMatch(new RegExp('\\.'+(ext==='OBJ'?'zip':ext.toLowerCase())+'$'))
 return readFile(await result.path())
}
async function choose(page:Page,format:string){
 await modal(page).locator('.export-grid button').filter({hasText:format}).click()
}
async function openSchool(page:Page){
 await button(page,'Preset library').click()
 await page.getByLabel('Venue type').selectOption('Schools & local')
 await modal(page).locator('.preset-card').filter({hasText:'Ridge High'}).click()
 await button(page,'Create Ridge High').click()
 await expect(page.locator('.project-select')).toHaveText('Ridge High')
 await expect(page.locator('.metrics')).toContainText('2,450')
}
async function glb(data:Buffer){
 expect(data.subarray(0,4).toString('ascii')).toBe('glTF')
 expect(data.readUInt32LE(4)).toBe(2)
 expect(data.readUInt32LE(8)).toBe(data.byteLength)
 const report=await validateBytes(new Uint8Array(data),{maxIssues:250})
 expect.soft(report.issues.messages.filter(m=>m.severity===0).slice(0,5)).toEqual([])
 expect.soft(report.issues.numErrors).toBe(0)
 const json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString('utf8'))
 expect(json.meshes.length).toBeGreaterThan(0)
 expect(json.asset.version).toBe('2.0')
 return json
}
test('export and reimport an editable project, a camera image, seat schedule and scalable drawings',async({page})=>{
 test.setTimeout(150000)
 const errors=await start(page)
 await editNumber(page,'Rows',31)
 await button(page,'Export').click()
 const original=await download(page,'JSON')
 const project=readProject(JSON.parse(original.toString()))
 const count=solve(project).total
 expect(project.stands.north.tiers[1].rows).toBe(31)
 await choose(page,'Seats')
 const csv=(await download(page,'CSV')).toString('utf8').trim().split(/\r?\n/)
 expect(csv.shift()).toContain('id,stand,tier,section,row,seat,x_m,y_m,z_m')
 expect(csv.length).toBe(count)
 expect(new Set(csv.map(r=>r.split(',',1)[0])).size).toBe(count)
 expect(csv.every(r=>{const v=r.split(',');return v.length===13&&v.slice(6,10).every(x=>Number.isFinite(Number(x)))})).toBe(true)
 await choose(page,'Image')
 await button(page,'1×').click()
 const shot=PNG.sync.read(await download(page,'PNG'))
 expect(shot.width).toBeGreaterThan(550);expect(shot.height).toBeGreaterThan(500)
 expect(new Set(shot.data).size).toBeGreaterThan(120)
 await closeModal(page)
 for(const name of ['Plan','Section']){
 await button(page,name).click()
 await button(page,'Export').click()
 await choose(page,'Drawing')
 const svg=(await download(page,'SVG')).toString()
 expect(XMLValidator.validate(svg)).toEqual(true)
 expect(svg).toContain('viewBox=')
 expect(svg).toContain('<path')
 expect(svg).not.toMatch(/NaN|undefined|Infinity|var\(--/)
 await closeModal(page)
 }
 await openSchool(page)
 const whenFile=page.waitForEvent('filechooser')
 await projectAction(page,'Import project file')
 await (await whenFile).setFiles({name:'reopen.json',mimeType:'application/json',buffer:original})
 await expect(page.locator('.project-select')).toHaveText('Harbor Park')
 await expect(page.getByRole('spinbutton',{name:'Rows',exact:true})).toHaveValue('31')
 await button(page,'Export').click()
 const imported=readProject(JSON.parse((await download(page,'JSON')).toString()))
 expect(imported.id).not.toBe(project.id)
 expect({...imported,id:project.id}).toEqual(project)
 await closeModal(page)
 expect(errors).toEqual([])
})
test('Khronos validator, full 65k instanced seat count and component-only expanded GLB',async({page})=>{
 test.setTimeout(190000)
 const errors=await start(page)
 await button(page,'Export').click()
 await choose(page,'GLB model')
 const model=await glb(await download(page,'GLB'))
 expect(model.extensionsUsed).toContain('EXT_mesh_gpu_instancing')
 expect(model.images.length).toBeGreaterThan(0)
 let seats=0
 for(const node of model.nodes){
 const attr=node.extensions?.EXT_mesh_gpu_instancing?.attributes
 if(!attr||node.extras?.layer!=='seats')continue
 const positions=model.accessors[attr.TRANSLATION]
 expect(positions.count).toBe(model.accessors[attr._COLOR_0].count)
 expect(positions.min.every(Number.isFinite)).toBe(true)
 seats+=positions.count
 }
 expect(seats).toBe(64884)
 await closeModal(page)
 await button(page,'Selection actions').click()
 await page.getByRole('menuitem',{name:'Export selection'}).click()
 await expect(page.getByLabel('Include',{exact:true})).toHaveValue('Selection')
 await button(page,'Draft').click()
 await page.locator('.toggle').filter({hasText:'Expand repeated geometry'}).click()
 const expanded=await glb(await download(page,'GLB'))
 expect(expanded.extensionsUsed??[]).not.toContain('EXT_mesh_gpu_instancing')
 const tagged=expanded.nodes.filter((n:{extras?:{layer?:string}})=>n.extras?.layer)
 expect(tagged.length).toBeGreaterThan(2)
 expect(tagged.every((n:{extras:{part:string}})=>n.extras.part==='north')).toBe(true)
 expect(errors).toEqual([])
})
test('Fine GLB keeps baked concourse colours in range on a reopened surveyed venue',async({page})=>{
 test.setTimeout(150000)
 const errors=await start(page),project=makePreset(20)
 const chooser=page.waitForEvent('filechooser')
 await projectAction(page,'Import project file')
 await (await chooser).setFiles({name:'venue.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))})
 await expect(page.locator('.project-select')).toHaveText(project.name)
 await button(page,'Export').click()
 await choose(page,'GLB model')
 await button(page,'Fine').click()
 await modal(page).locator('.toggle').filter({hasText:'Seat geometry'}).click()
 const model=await glb(await download(page,'GLB'))
 expect(model.nodes.some((n:{name?:string})=>n.name?.includes('Public concourse'))).toBe(true)
 expect(errors).toEqual([])
})
test('school venue OBJ archive reloads with positions, normals, UVs and matching materials',async({page})=>{
 test.setTimeout(160000)
 const errors=await start(page)
 await openSchool(page)
 await button(page,'Export').click()
 await choose(page,'OBJ model')
 await button(page,'Draft').click()
 const zip=unzipSync(await download(page,'OBJ'))
 const obj=strFromU8(zip['Ridge-High.obj']),mtl=strFromU8(zip['Ridge-High.mtl'])
 expect(obj).toContain('mtllib Ridge-High.mtl')
 expect(obj).not.toMatch(/NaN|Infinity|undefined/)
 const names=new Set(Array.from(mtl.matchAll(/^newmtl (.+)$/gm),m=>m[1]))
 for(const id of new Set(Array.from(obj.matchAll(/^usemtl (.+)$/gm),m=>m[1])))expect(names.has(id),id).toBe(true)
 const maps=Array.from(mtl.matchAll(/^map_Kd (.+)$/gm),m=>m[1])
 expect(maps.length).toBeGreaterThan(0)
 for(const file of maps)expect(PNG.sync.read(Buffer.from(zip[file])).width).toBeGreaterThan(4)
 const root=new OBJLoader().parse(obj)
 let triangles=0,uvs=0,benchTriangles=0
 root.traverse(item=>{
 if(!(item instanceof Mesh))return
 const attributes=item.geometry.attributes
 const pos=attributes.position
 expect(pos.array.every(Number.isFinite)).toBe(true)
 expect(attributes.normal.count).toBe(pos.count)
 triangles+=pos.count/3
 if(item.name.includes('_Seats_'))benchTriangles+=pos.count/3
 if(attributes.uv){expect(attributes.uv.array.every(Number.isFinite)).toBe(true);uvs+=attributes.uv.count}
 item.geometry.dispose()
 })
 expect(triangles).toBe((obj.match(/^f /gm)??[]).length)
 // Draft benches use one rectangular pan per spectator.
 expect(benchTriangles).toBe(2450*2)
 expect(uvs).toBeGreaterThan(4)
 expect(errors).toEqual([])
})
