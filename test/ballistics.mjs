import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {ballisticRounds} from '../src/ballistics.js'
const scene=new Scene(),hits=[]
const rounds=ballisticRounds(scene,(origin,dir,max)=>max>.01?{distance:max*.5,point:origin.clone().addScaledVector(dir,max*.5),normal:new Vector3(0,1,0)}:null,(hit,dir,damage)=>hits.push({hit,dir,damage}),{capacity:2,speed:100,gravity:0})
assert(rounds.launch(new Vector3(),new Vector3(0,0,-50),1.7,.001))
assert.equal(rounds.stats().active,1)
const tracer=scene.getObjectByName('Ballistic tracer 0')
assert(new Vector3(0,1,0).applyQuaternion(tracer.quaternion).dot(new Vector3(0,0,-1))>.99,'tracer points along its flight')
for(let i=0;i<10&&rounds.stats().active;i++)rounds.update(1/60)
assert.equal(hits.length,1,'physical round should collide and call damage handler')
assert.equal(hits[0].damage,1.7)
assert.equal(rounds.stats().hits,1)
rounds.clear();assert.equal(rounds.stats().active,0)
rounds.dispose();console.log('BALLISTIC ROUNDS OK')
