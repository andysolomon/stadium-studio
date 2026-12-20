import {existsSync} from 'node:fs'

// Chromium flags for WebGL: the machine's GPU when there is one, SwiftShader otherwise.
// SOFTWARE_GL=1 forces SwiftShader.
const hardware=process.platform==='darwin'?['--use-angle=metal','--enable-gpu']
 :process.platform==='linux'&&existsSync('/dev/dri/renderD128')?['--use-angle=gl-egl','--enable-gpu','--ignore-gpu-blocklist']
 :null
export const glArgs=hardware&&!process.env.SOFTWARE_GL?hardware:['--enable-unsafe-swiftshader']
// Software drawing is several times slower, so browser tests allow this many times as long.
export const slow=glArgs===hardware?1:3
