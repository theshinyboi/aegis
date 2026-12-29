import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const suits=await readFile(new URL('../src/suits.js',import.meta.url),'utf8')
const gear=await readFile(new URL('../src/gear30.js',import.meta.url),'utf8')
const main=await readFile(new URL('../src/main.js',import.meta.url),'utf8')
const manual=await readFile(new URL('../src/manual.js',import.meta.url),'utf8')

assert.match(suits,/\['Mark 85',\s*'Endgame nanotech armor'/, 'Mark 85 suit profile should exist')
assert.match(suits,/'Mark 85':\{[^}]*nano:true[^}]*refocuser:true[^}]*veronica:true/, 'Mark 85 hardware profile should enable nanotech, refocuser, and Veronica')
assert.match(gear,/Mark 85 lightning refocuser/, 'Mark 85 should include the dorsal Lightning Refocuser array')
assert.match(gear,/mark50Modules\(\{limbs,spine\},modules,id===30\?'Mark 85':'Bleeding Edge'/, 'rig30 should mount Mark 85 nanotech modules')
assert.match(main,/kit\?\.nano/, 'Mark 85 should be enabled in nanotech weapon handlers via kit.nano')
assert.match(main,/kit\?\.refocuser/, 'refocuser widens Mark 85 nanohammer shockwaves')
assert.match(main,/flightShakeLoad\(/, 'dynamic flight camera shake load should be active')
assert.match(manual,/Browse (?:all )?37 suits/, 'manual should reflect 37 total suits')
console.log('MARK 85 + DYNAMIC CAMERA CHECK OK')
