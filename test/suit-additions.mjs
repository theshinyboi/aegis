import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {suits,finishes} from '../src/suits.js'
import {flightShakeLoad} from '../src/flight-camera.js'
import {MAX_FLIGHT_SPEED} from '../src/flight-feel.js'

assert.equal(suits.length,37)
assert.equal(finishes.length,37)
const mark47=suits.findIndex(s=>s.title==='Mark 47')
const mark85=suits.findIndex(s=>s.title==='Mark 85')
const starboost=suits.findIndex(s=>s.title==='Starboost')
const rescue=suits.findIndex(s=>s.title==='Rescue')
const stealth=suits.findIndex(s=>s.title==='Stealth')
const centurion=suits.findIndex(s=>s.title==='Silver Centurion')
const rivals=suits.findIndex(s=>s.title==='Model 51')
const mark86=suits.findIndex(s=>s.title==='Mark 86')
assert.deepEqual([mark47,mark85,starboost,rescue,stealth,centurion,rivals,mark86],[29,30,31,32,33,34,35,36])
for(const removed of ['Hulkbuster','Mark 38 Igor','Mark 17 Heartbreaker','Mark 25 Striker','Mark 37 Hammerhead','Model 70','Mark 42','Mark 40 Shotgun']){
  assert.equal(suits.some(s=>s.title===removed),false,`${removed} must be removed from the hangar roster`)
}
for(const s of suits){
  assert.ok(s.boost<=MAX_FLIGHT_SPEED,`${s.title} top speed (${s.boost} m/s) must stay at or below ~400 km/h`)
}
assert.notDeepEqual(finishes[mark47],finishes[mark85])
assert.ok(suits[mark47].throttle>suits[0].throttle&&suits[mark47].veronica)
assert.ok(suits[mark85].nano&&suits[mark85].veronica&&suits[mark85].guard<suits[0].guard)
assert.ok(suits[rescue].rescueDrones)
assert.ok(suits[stealth].stealthCamo&&suits[stealth].blades)
assert.ok(suits[centurion].autoTurret&&suits[centurion].blades&&suits[centurion].rotaryGun)
assert.ok(suits[rivals].model51&&suits[rivals].blades&&suits[rivals].highAltitude)
assert.ok(suits[mark86].rivals&&suits[mark86].rivalsOnly&&suits[mark86].rivalsEndgameModel)

const src=await readFile(new URL('../src/main.js',import.meta.url),'utf8')
assert.match(src,/k==='KeyI'/)
assert.doesNotMatch(src,/k==='Equal'|k==='Minus'/)
assert.match(src,/k==='Backspace'\|\|k==='Home'.*recallTower/s)
const manual=await readFile(new URL('../src/manual.js',import.meta.url),'utf8')
assert.match(manual,/Mark 86/)
assert.match(manual,/Rescue/)
assert.match(manual,/Stealth/)
assert.match(manual,/Silver Centurion/)
const low=flightShakeLoad({flying:true,speed:105,boost:1,drift:1,slip:1,roll:1,acceleration:100,aim:0})
assert.ok(low<=.24,'flight camera load is capped for a stable simulator-style view')
assert.equal(flightShakeLoad({flying:false,speed:200,boost:1}),0)
console.log('SUIT ADDITIONS OK',{suits:suits.length,rescue,stealth,centurion,mark86,cameraLoad:low})
