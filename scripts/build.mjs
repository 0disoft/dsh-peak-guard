import { validatePolicies } from './policies.mjs'
import { build } from 'esbuild'
import { checkCalendars } from './calendar.mjs'
import { readFile } from 'node:fs/promises'

validatePolicies()
const years = checkCalendars(console.log)
const { name } = JSON.parse(await readFile('package.json', 'utf8'))
const common = { bundle: true, target: 'es2022', charset: 'utf8' }
await build({ ...common, entryPoints: ['scripts/migrate.mjs'], platform: 'node', format: 'cjs',
  outfile: 'dist/migrate.cjs', banner: { js: '/*! yaml\n' + await readFile('node_modules/yaml/LICENSE', 'utf8') + '\n*/' } })
const licenses = await Promise.all(['cosmokit', 'schemastery'].map(async pkg => {
  const license = await readFile('node_modules/@deepseek-ai/' + pkg + '/LICENSE', 'utf8')
  return '/*! @deepseek-ai/' + pkg + '\n' + license + '\n*/'
}))
await build({ ...common, entryPoints: ['src/index.ts'], platform: 'node', outfile: 'dist/index.js',
  format: 'esm', banner: { js: licenses.join('\n') } })
await build({ ...common, entryPoints: ['src/shared/pricing.ts'], outfile: 'dist/pricing.js', format: 'esm' })
const { calendarYears } = await import('../dist/pricing.js')
if (String(calendarYears) !== String(years)) throw Error('Register every holiday calendar in src/shared/pricing.ts')
await build({
  ...common, entryPoints: ['src/client.tsx'], outfile: 'dist/client.js',
  platform: 'browser', format: 'cjs', external: ['react', 'react/jsx-runtime'],
  loader: { '.svg': 'dataurl', '.css': 'text' },
  banner: { js: `window.__ModuleLoader__.load({id:${JSON.stringify(name)},factory:require=>{var module={exports:{}};var exports=module.exports;` },
  footer: { js: ';return module.exports}});' },
})
