/**
 * Translates the web app's stadium engine to Luau: bun roblox/compile/build.ts
 *
 * The game draws from the same source as the app. Every module here is compiled from `src`, except the few that need a
 * browser or three.js: `runtime` holds Luau versions of those, with the same exports.
 */
import ts from 'typescript'
import * as tstl from 'typescript-to-lua'
import {mkdirSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join,posix,relative,resolve} from 'node:path'
import {plugin} from './plugin'

const here=import.meta.dirname,repo=resolve(here,'../..'),src=join(repo,'src'),runtime=join(here,'runtime'),out=join(repo,'roblox/src/studio')
/** What the game calls. Everything these import comes with them. */
const roots=[
 'model/presets','engine/layout','engine/capacity','engine/corner-flight',
 'geometry/structure','geometry/roof','geometry/facade','geometry/bowl','geometry/tunnels','geometry/walkout','geometry/undercroft','geometry/team-draw','geometry/doors','geometry/field','geometry/event','geometry/equipment','geometry/landmarks','geometry/sculpt','geometry/concourse','geometry/seats','engine/artwork','render/transit',
]
/** Modules written by hand in `runtime`, by the name they are imported under. */
const own=new Set(readdirSync(runtime,{recursive:true}).map(f=>String(f).replaceAll('\\','/')).filter(f=>f.endsWith('.luau')).map(f=>f.slice(0,-5)))

const config=ts.readConfigFile(join(repo,'tsconfig.json'),ts.sys.readFile).config
const {options}=ts.convertCompilerOptionsFromJson(config.compilerOptions,repo)
const program=ts.createProgram(roots.map(r=>join(src,r+'.ts')),{
 ...options,noEmit:false,allowImportingTsExtensions:false,rootDir:src,outDir:out,
 luaTarget:tstl.LuaTarget.Luau,luaLibImport:tstl.LuaLibImportKind.Require,noHeader:true,noResolvePaths:['effect','three'],
} as tstl.CompilerOptions)
const written=new Map<string,string>()
const {diagnostics}=new tstl.Transpiler().emit({program,plugins:[plugin],writeFile:(name,text)=>written.set(relative(out,name).replaceAll('\\','/').replace(/\.lua$/,''),text)})
const problems=diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error&&!(d.file&&own.has(relative(src,d.file.fileName).replaceAll('\\','/').replace(/\.ts$/,''))))
if(problems.length){
 console.error(ts.formatDiagnosticsWithColorAndContext(problems,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>repo,getNewLine:()=>'\n'}))
 process.exit(1)
}

/** What each written module is called from another: Roblox and the Luau command line both take a path from the module itself. */
function require_(from:string,to:string){
 const path=posix.relative(posix.dirname(from),to)
 return path.startsWith('.')?path:'./'+path
}
const wanted=new Set<string>(),queue=[...roots]
const resolveName=(name:string)=>name==='lualib_bundle'||own.has(name)?name:name.replaceAll('.','/')
const text=new Map<string,string>()
for(let name=queue.shift();name;name=queue.shift()){
 if(wanted.has(name))continue
 wanted.add(name)
 const mine=own.has(name)
 let code=mine?readFileSync(join(runtime,name+'.luau'),'utf8'):written.get(name)
 if(code===undefined)throw new Error('Nothing was written for '+name)
 if(name==='lualib_bundle')for(const [,fn] of readFileSync(join(runtime,'better.luau'),'utf8').matchAll(/^function better\.([A-Z]\w+)/gm)){
  const theirs=new RegExp(`^( *)(local )?function __TS__${fn}\\([\\s\\S]*?\\n\\1end\\n`,'m')
  if(!theirs.test(code))throw new Error('The library has no '+fn)
  code=code.replace(theirs,`$1$2__TS__${fn} = require("better").${fn}\n`)
 }
 // Text is taken a character at a time, not a byte, and a plain list needs no copy to be spread.
 if(name==='lualib_bundle')for(const [from,to] of [
  ['return iteratorStringStep, iterable, 0','return ipairs(require("better").letters(iterable))'],
  [/for i = 0, #iterable - 1 do\s+arr\[i \+ 1\] = __TS__StringAccess\(iterable, i\)\s+end/,'arr = require("better").letters(iterable)\n    elseif getmetatable(iterable) == nil and iterable.next == nil then\n        return table.unpack(iterable)'],
 ] as const){
  const next=code.replace(from,to)
  if(next===code)throw new Error('The library no longer has '+from)
  code=next
 }
 // Roblox keeps its own functions out of `_G`, and Luau has no `debug.getinfo`.
 if(name==='lualib_bundle'){
  code=code.replace(/\b_G\.(pcall|getmetatable|rawget|rawset|coroutine)\b/g,'$1')
  for(const [from,to] of [
   [/local function getErrorStack\(self, constructor\)[\s\S]*?\n    end\n/,'local function getErrorStack(self, constructor)\n        return debug.traceback()\n    end\n'],
   [/local caller = debug\.getinfo\(3, "f"\)[\s\S]*?\n            end\n/,'return description\n'],
  ] as const){
   const next=code.replace(from,to)
   if(next===code)throw new Error('The library no longer has '+from)
   code=next
  }
 }
 code=code.replace(/\brequire\("([^"]+)"\)/g,(_,asked:string)=>{
  const to=mine&&asked.startsWith('.')?posix.join(posix.dirname(name!),asked):resolveName(asked)
  queue.push(to)
  return`require("${require_(name!,to)}")`
 })
 if(!mine){
  if(code.includes('____js.')){code=`local ____js = require("${require_(name,'support')}")\n`+code;queue.push('support')}
  code=`--!native\n--!optimize 2\n--!nocheck\n--!nolint\n-- Translated from src/${name}.ts by roblox/compile. Change it there.\n`+code
 }
 text.set(name,code)
}
rmSync(out,{recursive:true,force:true})
for(const [name,code] of text){const file=join(out,name+'.luau');mkdirSync(dirname(file),{recursive:true});writeFileSync(file,code)}
const size=[...text.values()].reduce((n,s)=>n+s.length,0),big=[...text].filter(([,s])=>s.length>190000).map(([n])=>n)
console.log(`${text.size} modules, ${Math.round(size/1024)} KB of Luau in roblox/src/studio`+(big.length?`. Too long for Studio's editor: ${big.join(', ')}`:''))
