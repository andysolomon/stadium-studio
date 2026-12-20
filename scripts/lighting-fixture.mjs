// With the development server on 5189, run OUT=.source/light node scripts/lighting-fixture.mjs
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { glArgs } from './gl.mjs'
const folder = process.env.OUT || '.source/light'
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ args: glArgs })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + (process.env.PORT || 5189) + '/scripts/walk.html')
  const results = await page.evaluate(async () => {
    const { Lights, Surface, V } = await import('/src/geometry/surface.ts')
    const { WebGLRenderer, Mesh, MeshBasicMaterial, DoubleSide, Scene, OrthographicCamera } = await import('/node_modules/three/build/three.module.js')
    const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(480, 320)
    const camera = new OrthographicCamera(-4.5, 4.5, 3, -3, .01, 30)
    camera.position.set(0, 10, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false })
    const results = []
    for (const opening of [false, true]) {
      const scene = new Scene(), lamps = new Lights('#78787a'), slab = new Surface()
      const wall = (a,b,y,h) => {
        slab.box(V(0,y+h/2,(a+b)/2),.2,h,b-a,'#888b90')
        // The pre-IA-09 generator has no occlusion input.
        lamps.partition?.(V(0,y,a),V(0,y,b),h)
      }
      // The open cutaway omits the lintel from the picture, while testing it in the bake.
      if (opening) {
        wall(-3,-1,0,3)
        wall(1,3,0,3)
        lamps.partition?.(V(0,2.2,-1),V(0,2.2,1),.8)
      } else wall(-3,3,0,3)
      lamps.add(V(-1,1.6,0),5,1.8,'#ffbb66')
      slab.grain = .125
      if (opening) slab.quad(V(-.1,0,-1),V(-.1,0,1),V(.1,0,1),V(.1,0,-1),'#e5e5e5')
      for (const [a,b] of [[-4.5,-.1],[.1,4.5]])
        slab.quad(V(a,0,-3),V(a,0,3),V(b,0,3),V(b,0,-3),'#e5e5e5')
      slab.bake(lamps)
      const probe = (x,y,z,nx=0,ny=1) => {
        const rgb = []
        lamps.at(x,y,z,nx,ny,0,rgb)
        return rgb
      }
      const geometry = slab.finish()
      scene.add(new Mesh(geometry,material))
      renderer.render(scene,camera)
      results.push({ opening, floor:probe(1,0,0), sourceFloor:probe(-1,0,0),
        aboveDoor:probe(1,2.9,0), near:probe(-.1,1.6,0,-1,0), far:probe(.1,1.6,0,1,0),
        image:renderer.domElement.toDataURL('image/png').split(',')[1] })
      geometry.dispose()
    }
    material.dispose()
    renderer.dispose()
    return results
  })
  for (const r of results) {
    await writeFile(folder + (r.opening ? '/door.png' : '/closed.png'), Buffer.from(r.image, 'base64'))
    delete r.image
  }
  await writeFile(folder + '/fixture.json', JSON.stringify(results, null, 2) + '\n')
} finally {
  await browser.close()
}
