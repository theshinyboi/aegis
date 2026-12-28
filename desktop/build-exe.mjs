import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const wantWin = args.includes('--win')
const wantMac = args.includes('--mac')
const wantLinux = args.includes('--linux')
const wantDir = args.includes('--dir')
const skipInstall = args.includes('--no-install')
const checkOnly = args.includes('--check')

const root = process.cwd()
const pkgPath = path.join(root, 'package.json')
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))

const hasDep = name => !!(pkg.devDependencies?.[name] || pkg.dependencies?.[name])
const run = cmd => {
  console.log(`\n> ${cmd}`)
  execSync(cmd, { stdio: 'inherit', cwd: root })
}

// 1. Always produce a fresh production dist/ bundle first
run('npm run build')

if (checkOnly) {
  const required = ['dist/web/index.html', 'dist/AEGIS.html', 'desktop/main.cjs', 'desktop/preload.cjs', 'electron-builder.json']
  for (const rel of required) {
    if (!fs.existsSync(path.join(root, rel))) {
      console.error(`Missing required desktop packaging file: ${rel}`)
      process.exit(1)
    }
  }
  const builderCfg = JSON.parse(fs.readFileSync(path.join(root, 'electron-builder.json'), 'utf8'))
  if (builderCfg.extraMetadata?.main !== 'desktop/main.cjs') {
    console.error('electron-builder.json must set extraMetadata.main to "desktop/main.cjs"')
    process.exit(1)
  }
  if (!builderCfg.win?.target?.length) {
    console.error('electron-builder.json must define win.target entries')
    process.exit(1)
  }
  console.log('\nAEGIS desktop executable config check passed (dist/web/index.html, dist/AEGIS.html, desktop/main.cjs, electron-builder.json verified).')
  process.exit(0)
}

// 2. Ensure electron + electron-builder are installed locally when packaging on a PC
const missing = ['electron', 'electron-builder'].filter(n => !hasDep(n))
if (missing.length) {
  if (skipInstall) {
    console.error(`Missing desktop packaging tools: ${missing.join(', ')}`)
    process.exit(1)
  }
  run(`npm install -D ${missing.join(' ')}`)
}

// 3. Build native executable into release/
const targetFlags = []
if (wantWin) targetFlags.push('--win')
if (wantMac) targetFlags.push('--mac')
if (wantLinux) targetFlags.push('--linux')
if (wantDir) targetFlags.push('--dir')

const builderCmd = `npx electron-builder --config electron-builder.json ${targetFlags.join(' ')}`.trim()
run(builderCmd)

console.log('\nAEGIS desktop executable package is ready inside ./release/')
