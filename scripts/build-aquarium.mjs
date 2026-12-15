/**
 * 更新已封裝的 BettaByte 模擬與渲染器。一般首頁建置不需要外部原始碼。
 * node scripts/build-aquarium.mjs <BettaByte checkout with its npm dependencies>
 */
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

if (!process.argv[2]) throw new Error('請指定 BettaByte 專案目錄')
const root = resolve(process.argv[2])
const { build } = await import(
  pathToFileURL(resolve(root, 'node_modules/vite/dist/node/index.js')).href
)
const entry = 'portfolio-aquarium'
const exportsFromSource = [
  ['render/renderer.ts', 'createRenderer'],
  ['render/decor-model.ts', 'loadDecorModel'],
  ['render/fish/model.ts', 'loadFishModel'],
  ['sim/world.ts', 'createWorld, stepWorld'],
  ['sim/vec3.ts', 'vec3'],
]
const exposure = {
  name: 'portfolio-camera',
  enforce: 'pre',
  resolveId(id) {
    if (id === entry || id.replaceAll('\\', '/').endsWith('/' + entry)) return '\0' + entry
  },
  load(id) {
    if (id !== '\0' + entry) return
    return exportsFromSource
      .map(([file, names]) => {
        const path = resolve(root, 'src', file).replaceAll('\\', '/')
        return `export { ${names} } from ${JSON.stringify(path)}`
      })
      .join('\n')
  },
  transform(code, id) {
    if (!id.replaceAll('\\', '/').endsWith('/render/renderer.ts')) return
    // 近看模式只改相機投影，沿用原始的空間座標與行為。
    const draw = 'renderer.render(scene, camera);'
    if (!code.includes(draw)) throw new Error('請檢查原始渲染器的相機位置')
    return code.replace(
      draw,
      'options.portfolioFrame?.(camera, fish.group.position, timeSec); ' + draw,
    )
  },
}

const result = await build({
  root,
  configFile: false,
  publicDir: false,
  envDir: false,
  plugins: [exposure],
  logLevel: 'warn',
  build: {
    write: false,
    target: 'es2022',
    minify: true,
    lib: { entry, formats: ['es'] },
    rolldownOptions: { output: { minify: true, comments: { legal: false } } },
  },
})
const bundle = (Array.isArray(result) ? result[0] : result).output
if (bundle.length !== 1 || !bundle[0].code) throw new Error('預期單一 ES 模組')
const dir = new URL('../public/demos/bettabyte/', import.meta.url)
const credits = await readFile(new URL('../credits.txt', dir), 'utf8')
for (const name of ['Three.js', 'BettaByte', 'simplex-noise'])
  if (!credits.includes(name)) throw new Error('缺少授權資訊')
const code = bundle[0].code
if (code.includes(root) || code.includes(root.replaceAll('\\', '/')))
  throw new Error('輸出含本機路徑')
await writeFile(
  new URL('engine.min.js', dir),
  '/*! BettaByte, Three.js & simplex-noise | MIT | licenses: ../credits.txt */\n' + code,
)
