import { build } from 'esbuild'
import { copyFile, readFile } from 'node:fs/promises'
await build({
  plugins: [{ name: 'modern-fonts', setup(builder) {
    builder.onLoad({filter:/katex(?:\.min)?\.css$/}, async ({path})=>({
      contents:(await readFile(path,'utf8')).replace(/,\s*url\([^)]+\.(?:woff|ttf)["']?\)\s*format\([^)]+\)/g,''),
      loader:'css'
    }))
  }}],
  entryPoints: ['src/main.tsx'],
  outdir: 'dist',
  bundle: true,
  loader: {'.png':'file','.woff2':'dataurl','.woff':'dataurl','.ttf':'dataurl'},
  assetNames:'[name]',
  minify: true,
  legalComments: 'none',
  target: 'es2022',
  define: {
    ELY_VERSION: JSON.stringify(JSON.parse(await readFile('package.json','utf8')).version),
    VERIFY: JSON.stringify(process.env.ELY_VERIFY === '1'),
    'process.env.NODE_ENV': '"production"',
  },
})
await copyFile('src/index.html', 'dist/index.html')

for(const name of ['rain.ogg'])await copyFile('src/'+name,'dist/'+name)
await import('./design/pack-runtime.mjs')
