import assert from 'node:assert/strict'
import {Scene,Box3,Vector3} from 'three'
import {createHero} from '../src/hero.js'
import {finishes,suits} from '../src/suits.js'

const index=27,kit=suits[index]
assert.equal(kit.title,'Mark 50')
assert.equal(kit.spec,'Bleeding Edge nanotech')
assert.equal(suits.length,37)
assert.equal(finishes.length,suits.length)
assert.equal(suits[28].title,'Bleeding Edge')
assert.equal(suits[28].nano,true)
assert.equal(suits[29].title,'Mark 47')
assert.equal(suits[30].title,'Mark 85')
assert.equal(suits[30].nano,true)
assert.equal(suits[31].title,'Starboost')
assert.equal(suits[32].title,'Hulkbuster')
assert.equal(suits[33].title,'Rescue')
assert.equal(suits[34].title,'Stealth')
assert.equal(suits[35].title,'Silver Centurion')
assert.equal(suits[36].title,'Marvel Rivals')
assert.equal(kit.color,finishes[index][7])
assert.equal(kit.nano,true)
assert(kit.guard<.1,'Mark 50 should have a strong nanoshield guard profile')

const hero=createHero(new Scene())
hero.setSuit(index)
let clock=0
function pose(action,extra={}){
  hero.update(1/60,{time:clock+=1/60,suit:index,action,phase:.5,fly:1,...extra})
  hero.root.updateMatrixWorld(true)
}
function group(name){
  const found=hero.root.getObjectByName(name)
  assert(found,'missing '+name)
  return found
}
pose('idle',{fly:1,boost:1})
group('Mark 50 nanotech forearm')
group('Mark 50 nanoshield')
group('Mark 50 nanohammer')
group('Mark 50 micro-cannon')
group('Mark 50 boost wing 1')
assert(group('Mark 50 boost wing 1').visible,'boost supports should deploy during flight boost')
const supportBounds=new Box3().setFromObject(group('Mark 50 boost wing 1'))
const supportSize=supportBounds.getSize(new Vector3())
assert(supportSize.z>supportSize.y*3,'Mark 50 supports should extend aft in the horizontal flight plane, not stand vertically')
pose('idle',{fly:1,boost:0})
assert(!group('Mark 50 boost wing 1').visible,'boost supports should retract when powered boost ends')
pose('idle',{fly:1,boost:1})
pose('nanoblade')
assert(group('Mark 50 nanotech forearm').children.some(o=>o.visible),'nanoblades should deploy during nanoblade slash')
assert(group('Mark 50 nanotech forearm').children.some(o=>o.geometry?.type==='ExtrudeGeometry'),'nanoblades should be solid geometry, not laser beams')
pose('shock')
assert(group('Mark 50 nanohammer').visible,'nanohammer should deploy during shockwave')
pose('salvo')
assert(group('Mark 50 micro-cannon').visible,'micro-cannons should deploy during salvo')
pose('idle',{shieldLife:1})
assert(group('Mark 50 nanoshield').visible,'nanoshield should deploy while the field is active')
assert(group('Mark 50 nanoshield').children.some(o=>o.isLineSegments),'nanoshield rim should use LineSegments rather than Mesh(EdgesGeometry)')
hero.setSuit(0)
hero.update(1/60,{time:clock+=1/60,suit:0,action:'idle'})
assert.equal(hero.root.getObjectByName('Mark 50 nanotech forearm'),undefined,'Mark 50 attachments must detach when changing suits')
assert.equal(hero.root.getObjectByName('Mark 50 micro-cannon'),undefined,'Mark 50 cannons must detach when changing suits')
const comic=createHero(new Scene());comic.setSuit(28);comic.update(1/60,{time:1,suit:28,action:'idle'});assert(comic.root.getObjectByName('Bleeding Edge nanotech forearm'),'comic Bleeding Edge suit should have nanotech attachments')
const endgame=createHero(new Scene());endgame.setSuit(30);endgame.update(1/60,{time:1,suit:30,action:'idle'});assert(endgame.root.getObjectByName('Mark 85 nanotech forearm'),'Mark 85 should have its own nanotech attachments');assert(endgame.root.getObjectByName('Mark 85 dorsal keel'),'Mark 85 should have its own dorsal profile')
const modular=createHero(new Scene());modular.setSuit(29);modular.update(1/60,{time:1,suit:29,action:'idle',fly:1,boost:1});assert(modular.root.getObjectByName('Mark 47 modular flight stabilizer 1'),'Mark 47 should have modular flight stabilizers')
console.log('MARK 50 / BLEEDING EDGE OK',{suits:suits.length,flight:kit.boost,guard:kit.guard})
