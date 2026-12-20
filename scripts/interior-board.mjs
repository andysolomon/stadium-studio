// Print a compact selection of the baseline stills. No server or production build needed.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const folder = process.env.OUT || '.source/interior'
const selection = [
  ['0', 'Field / corner'],
  ['0', 'visit / concourse'],
  ['0', 'rooms / club-1'],
  ['details/0', 'Suite inside'],
  ['details/5', 'Suite inside'],
  ['details/21', 'Suite inside'],
  ['details/19', 'Shell / ne:2'],
  ['details/20', 'Shell / sw:2'],
  ['details/22', 'Terrace'],
  ['18', 'Route probe'],
  ['22', 'Route probe'],
  ['22', 'ways / tunnel-0'],
]
const shots = await Promise.all(
  selection.map(async ([id, label]) => {
    const prefix = folder + '/' + id
    const { load, w, h, cols, shots, q } = JSON.parse(await readFile(prefix + '.json', 'utf8'))
    const index = shots.findIndex((s) => s.label.startsWith(label))
    if (index < 0 || w !== 400 || h !== 250) throw new Error(prefix + ' ' + label)
    return {
      x: (index % cols) * w,
      y: Math.floor(index / cols) * h,
      title: load.name + '   /   q' + q + '   /   ' + shots[index].label.replace(/^(visit|rooms|ways) \/ /, ''),
      src: 'data:image/jpeg;base64,' + (await readFile(prefix + '.jpg')).toString('base64'),
    }
  }),
)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const data = await page.evaluate(async (shots) => {
    const canvas = document.createElement('canvas'),
      c = canvas.getContext('2d')
    canvas.width = 1200
    canvas.height = 250 * Math.ceil(shots.length / 3)
    c.font = 'bold 15px sans-serif'
    for (const [i, s] of shots.entries()) {
      const img = new Image()
      img.src = s.src
      await img.decode()
      const x = (i % 3) * 400,
        y = Math.floor(i / 3) * 250
      c.drawImage(img, s.x, s.y, 400, 250, x, y, 400, 250)
      c.fillStyle = '#142330'
      c.fillRect(x, y, 400, 23)
      c.fillStyle = 'white'
      c.fillText(s.title, x + 8, y + 17, 384)
    }
    return canvas.toDataURL('image/jpeg', 0.88).split(',')[1]
  }, shots)
  await writeFile(folder + '/board.jpg', Buffer.from(data, 'base64'))
} finally {
  await browser.close()
}
