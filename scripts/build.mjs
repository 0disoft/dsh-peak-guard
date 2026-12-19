import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'

const { name } = JSON.parse(await readFile('package.json', 'utf8'))
const common = { bundle: true, target: 'es2022', charset: 'utf8' }
await build({ ...common, entryPoints: ['src/index.ts', 'src/shared/pricing.ts'],
  outdir: 'dist', outbase: 'src', entryNames: '[name]', format: 'esm' })
await build({
  ...common, entryPoints: ['src/client.tsx'], outfile: 'dist/client.js',
  platform: 'browser', format: 'cjs', external: ['react', 'react/jsx-runtime'],
  loader: { '.svg': 'dataurl', '.css': 'text' },
  banner: { js: `window.__ModuleLoader__.load({id:${JSON.stringify(name)},factory:require=>{var module={exports:{}};var exports=module.exports;` },
  footer: { js: ';return module.exports}});' },
})
