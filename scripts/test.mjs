import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdirSync, readdirSync } from 'node:fs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const browser = process.argv.includes('--browser')
const tests = (browser ? ['browser-fixes'] : [])

mkdirSync('artifacts', { recursive: true })
process.env.AEGIS_TEST_OUT ??= 'artifacts'
function run(...args) {
  console.log('Running', ...args)
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
if (browser) {
  run('scripts/build.mjs')
  run('scripts/build.mjs', '--test')
}
for (const test of tests) run('test/' + test + '.mjs')
const unitSuites = browser ? [] : readdirSync('test').filter(f => f.endsWith('.test.mjs')).sort().map(f => 'test/' + f)
if (unitSuites.length) run('--test', ...unitSuites)
run('test/kit.mjs', ...(browser ? ['--browser'] : []))
console.log(tests.length + unitSuites.length + 1, 'checks passed')
