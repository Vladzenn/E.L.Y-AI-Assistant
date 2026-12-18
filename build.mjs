import { build } from 'esbuild'
import { copyFile } from 'node:fs/promises'
await build({
  entryPoints: ['src/main.tsx'],
  outdir: 'dist',
  bundle: true,
  loader: {'.png':'file','.woff2':'dataurl','.woff':'dataurl','.ttf':'dataurl'},
  assetNames:'[name]',
  minify: true,
  legalComments: 'none',
  target: 'es2022',
  define: {
    VERIFY: JSON.stringify(process.env.ELY_VERIFY === '1'),
    'process.env.NODE_ENV': '"production"',
  },
})
await copyFile('src/index.html', 'dist/index.html')

await copyFile('design/Cascade.png','dist/Cascade.png')
