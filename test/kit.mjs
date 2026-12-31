import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const work = mkdtempSync(join(tmpdir(), 'aegis-kit-test-'))
const gameDir = join(work, 'sky-game')
const skillDir = join(work, 'skill-host')
const runBrowser = process.argv.includes('--browser')

try {
  // 1. Generate standalone starter game
  execFileSync(process.execPath, ['scripts/kit.mjs', 'create-game', gameDir], { stdio: 'pipe' })
  for (const rel of [
    'game.js',
    'src/hero.js',
    'src/combat-physics.js',
    'src/armor-hardpoints.js',
    'src/nano-particles.js',
    'src/motive-motion.js',
    'src/model51-power-mods.js',
    'models/manifest.json'
  ]) {
    assert.ok(existsSync(join(gameDir, rel)), `Missing generated file ${rel}`)
  }

  // 2. Verify all copied model manifest entries match sha256
  const manifest = JSON.parse(readFileSync(join(gameDir, 'models/manifest.json'), 'utf8'))
  assert.ok(Object.keys(manifest).length >= 3)
  for (const [rel, entry] of Object.entries(manifest)) {
    const data = readFileSync(join(gameDir, rel))
    const sha = createHash('sha256').update(data).digest('hex')
    assert.equal(sha, entry.sha256, `Manifest sha mismatch in generated kit: ${rel}`)
  }

  // 3. Symlink node_modules and execute real generated starter build/test (and browser) scripts
  symlinkSync(join(process.cwd(), 'node_modules'), join(gameDir, 'node_modules'), 'dir')
  execFileSync(process.execPath, ['build.mjs'], { cwd: gameDir, stdio: 'inherit' })
  execFileSync(process.execPath, ['test.mjs'], { cwd: gameDir, stdio: 'inherit' })
  if (runBrowser) {
    execFileSync(process.execPath, ['browser.mjs'], { cwd: gameDir, stdio: 'inherit' })
  }

  // 4. Refuse to overwrite existing directory
  let refused = false
  try {
    execFileSync(process.execPath, ['scripts/kit.mjs', 'create-game', gameDir], { stdio: 'pipe' })
  } catch {
    refused = true
  }
  assert.equal(refused, true, 'kit.mjs must refuse to overwrite an existing directory')

  // 5. Verify install-skill writes SKILL.md and LICENSE
  execFileSync('mkdir', ['-p', skillDir])
  execFileSync(process.execPath, ['scripts/kit.mjs', 'install-skill', skillDir], { stdio: 'pipe' })
  assert.ok(existsSync(join(skillDir, '.agents/skills/aegis-dev/SKILL.md')))
  assert.ok(existsSync(join(skillDir, '.agents/skills/aegis-dev/LICENSE')))

  console.log(`kit test passed (create-game, real build/test${runBrowser ? '/browser' : ''}, manifest hashes, install-skill)`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
