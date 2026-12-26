// bun reports/stadium-visit/pack.mjs
// Keep the read-only study runnable as a file, outside the app build.
const root = 'reports/stadium-visit'
const built = await Bun.build({
  entrypoints:[root + '/study.ts'],
  target:'browser',
  format:'esm',
  minify:true,
  define:{'import.meta.env.DEV':'false'},
})
if (!built.success) throw new AggregateError(built.logs)
const script = (await built.outputs[0].text()).replace(/<\/script/gi,'<\\/script')
const notices = await Promise.all(['three','effect'].map(async name=>{
  const license=await Bun.file('node_modules/'+name+'/LICENSE').text()
  return name+'\n'+license
}))
const page = (await Bun.file(root+'/index.html').text())
  .replace('href="/mark.svg"', 'href="data:,"')
  .replace(/<script type="module" src="\.\/study\.ts"><\/script>/,()=>'<script type="module">'+script+'</script>\n<!--\n'+notices.join('\n').replaceAll('--','—')+'\n-->')
const file='.source/port-union-study.html'
await Bun.write(file,page)
console.log(file)
