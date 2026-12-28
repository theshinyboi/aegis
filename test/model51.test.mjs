import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {suits,finishes} from '../src/suits.js'
import {buildSkillList} from '../src/skill-wheel.js'
import {visorPersona} from '../src/jarvis-visor.js'
import {
  MODEL51_SKINS,
  MODEL51_MODES,
  MODEL51_MODE_ORDER,
  MODEL51_MODE_SKIN,
  getModel51Skin,
  getModel51SkinForMode,
  cycleModel51Skin,
  readModel51Skin,
  saveModel51Skin,
  nextModel51Mode,
  createModel51System
} from '../src/model51.js'

function createMockSystem(){
  const scene=new T.Scene()
  const fxCalls=[],soundCalls=[],notices=[],heals=[],damages=[],missiles=[],modeChanges=[]
  const foes=[
    {pos:[0,1,-12],type:'raider'},
    {pos:[2,1,-18],type:'drone'}
  ]
  const palmL=new T.Object3D(),palmR=new T.Object3D(),spine=new T.Object3D()
  palmL.position.set(-.4,1.2,0)
  palmR.position.set(.4,1.2,0)
  spine.position.set(0,1.3,0)
  const hero={palms:[palmL,palmR],spine}
  const sys=createModel51System({
    scene,
    hero,
    trace:(o,d,max)=>{
      if(foes.length){
        return {
          point:new T.Vector3(foes[0].pos[0],foes[0].pos[1]+1,foes[0].pos[2]),
          distance:Math.min(max,o.distanceTo(new T.Vector3(...foes[0].pos))),
          normal:new T.Vector3(0,0,1),
          enemy:foes[0]
        }
      }
      return null
    },
    fx:{
      detail:1,
      flash:(...a)=>fxCalls.push(['flash',...a]),
      wave:(...a)=>fxCalls.push(['wave',...a]),
      shot:(...a)=>fxCalls.push(['shot',...a]),
      hit:(...a)=>fxCalls.push(['hit',...a]),
      pressure:(...a)=>fxCalls.push(['pressure',...a])
    },
    sound:{
      model51:(kind,mode)=>soundCalls.push([kind,mode]),
      click:()=>soundCalls.push(['click']),
      prime:()=>soundCalls.push(['prime']),
      combat:(kind)=>soundCalls.push(['combat',kind]),
      impact:(heavy)=>soundCalls.push(['impact',heavy])
    },
    notify:(text,dur)=>notices.push({text,dur}),
    voice:()=>{},
    missiles:{launch:(o,t,dmg)=>missiles.push({o:o.clone(),t:t.clone(),dmg})},
    damageArea:(pt,r,dmg,dir,kind)=>{
      damages.push({pt:pt.clone(),r,dmg,kind})
      return 1
    },
    damageBuilding:()=>0,
    getHostiles:()=>foes,
    onShake:()=>{},
    onHeal:n=>heals.push(n),
    onModeChange:(m,s)=>modeChanges.push({mode:m,skinId:s})
  })
  return {scene,sys,fxCalls,soundCalls,notices,heals,damages,missiles,foes,modeChanges}
}

test('Model 51 preserves manifest flight stats, separates from Mark 86 Rivals, and exposes 4 skins',()=>{
  const m51=suits[35]
  const m86=suits[36]
  assert.equal(m51.title,'Model 51')
  assert.equal(m51.cruise,42)
  assert.equal(m51.boost,105)
  assert.equal(m51.damage,1.22)
  assert.equal(m51.charge,0.168)
  assert.deepEqual(m51.jet,[1.12,1.58,2.08])
  assert.equal(m51.model51,true)
  assert.equal(!!m51.rivals,false)
  assert.equal(m86.rivals,true)
  assert.equal(m86.rivalsEndgameModel,true)

  assert.equal(MODEL51_SKINS.length,4)
  assert.equal(MODEL51_SKINS[0].id,'classic')
  assert.deepEqual(MODEL51_SKINS[0].palette,finishes[35])
  for(const skin of MODEL51_SKINS){
    assert.equal(skin.palette.length,12,`${skin.id} defines all 12 material finish slots`)
  }
})

test('Model 51 skins cycle and persist via storage cleanly',()=>{
  const store=new Map()
  const storage={
    getItem:k=>store.get(k)??null,
    setItem:(k,v)=>store.set(k,String(v))
  }
  assert.equal(readModel51Skin(storage),'classic')
  saveModel51Skin('samurai_crimson',storage)
  assert.equal(readModel51Skin(storage),'samurai_crimson')
  assert.equal(getModel51Skin('unknown').id,'classic')
  assert.equal(cycleModel51Skin('classic',1).id,'hex_obsidian')
  assert.equal(cycleModel51Skin('chrono_spectre',1).id,'classic')
  assert.equal(cycleModel51Skin('classic',-1).id,'chrono_spectre')
})

test('Model 51 morph modes, Overdrive, Hex-Drones, Hex-Swarm, and Prime Singularity work end to end',()=>{
  const {sys,soundCalls,heals,damages,missiles,modeChanges}=createMockSystem()
  const pos=new T.Vector3(0,4,0)
  const vel=new T.Vector3(0,0,0)
  const eyePos=new T.Vector3(0,5,0)
  const heading=new T.Vector3(0,0,-1)
  const lateral=new T.Vector3(1,0,0)

  // Mode cycling & mode-linked armor skins
  assert.equal(MODEL51_MODE_SKIN.assault,'classic')
  assert.equal(MODEL51_MODE_SKIN.samurai,'samurai_crimson')
  assert.equal(MODEL51_MODE_SKIN.stealth,'hex_obsidian')
  assert.equal(getModel51SkinForMode('assault'),'classic')
  assert.equal(getModel51SkinForMode('samurai'),'samurai_crimson')
  assert.equal(getModel51SkinForMode('stealth'),'hex_obsidian')
  assert.equal(getModel51SkinForMode('unknown'),'classic')

  assert.equal(sys.mode,'assault')
  assert.equal(sys.skinId,'classic')
  assert.equal(sys.stats().skinId,'classic')
  assert.deepEqual(MODEL51_MODE_ORDER,['assault','samurai','stealth'])
  assert.equal(sys.cycleMode(1),'samurai')
  assert.equal(sys.skinId,'samurai_crimson')
  assert.equal(sys.cloaked,false)
  assert.equal(sys.cycleMode(1),'stealth')
  assert.equal(sys.skinId,'hex_obsidian')
  assert.equal(sys.cloaked,true)
  assert.equal(sys.cycleMode(1),'assault')
  assert.equal(sys.skinId,'classic')
  assert.equal(sys.cloaked,false)
  assert.deepEqual(modeChanges,[
    {mode:'samurai',skinId:'samurai_crimson'},
    {mode:'stealth',skinId:'hex_obsidian'},
    {mode:'assault',skinId:'classic'}
  ])
  assert.equal(nextModel51Mode('assault',-1),'stealth')
  assert.ok(soundCalls.some(c=>c[0]==='morph'))

  // Overdrive grants +60 shield, infinite energy, and extends on kill
  assert.equal(sys.triggerOverdrive(),true)
  assert.equal(sys.overdriveTime,10)
  assert.equal(sys.bonusHp,60)
  assert.equal(sys.infiniteEnergy,true)
  assert.equal(sys.absorbDamage(35),0)
  assert.equal(sys.bonusHp,25)
  sys.onKill(1)
  assert.ok(sys.overdriveTime>10)

  // Hex-Drones deploy, heal & zap hostiles
  assert.equal(sys.triggerDrones(),true)
  sys.update({dt:.1,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:false,secondaryKey:false})
  assert.ok(heals.length>0)
  assert.ok(damages.some(d=>d.kind==='pulse'))

  // Hex-Swarm launches missiles even while grounded
  assert.equal(sys.triggerMissiles(),true)
  for(let i=0;i<14;i++){
    sys.update({dt:.06,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:false,secondaryKey:false})
  }
  assert.equal(missiles.length,8)

  // Mode primaries & secondaries
  sys.setMode('assault')
  damages.length=0
  assert.equal(sys.firePrimary(pos,eyePos,heading,1,eyePos,heading),true)
  sys.update({dt:.08,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:true,secondaryKey:false})
  assert.equal(sys.beamActive,true)

  for(let i=0;i<5;i++){
    sys.update({dt:.08,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:false,secondaryKey:false})
  }
  sys.setMode('samurai')
  damages.length=0
  assert.equal(sys.firePrimary(pos,eyePos,heading,1,eyePos,heading),true)
  assert.ok(damages.some(d=>d.kind==='sweep'))
  sys.update({dt:.08,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:true,secondaryKey:false})
  assert.equal(sys.beamActive,true)

  // Stealth EMP triggers cloak + ambush crit on Rail Dart
  for(let i=0;i<5;i++){
    sys.update({dt:.08,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:false,secondaryKey:false})
  }
  sys.setMode('stealth')
  sys.update({dt:.05,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:true,secondaryKey:false})
  assert.equal(sys.cloaked,true)
  assert.equal(sys.firePrimary(pos,eyePos,heading,1,eyePos,heading),true)

  // Prime Singularity windup -> detonation
  assert.equal(sys.triggerUltimate(),true)
  for(let i=0;i<24;i++){
    sys.update({dt:.05,active:true,pos,vel,eyePos,camPos:eyePos,camDir:heading,heading,lateral,lmb:false,rmb:false,secondaryKey:false})
  }
  assert.ok(damages.some(d=>d.kind==='slam'&&d.r>=26))
})

test('Model 51 excludes Skill Wheel (screen skill tab only) and exposes F.R.I.D.A.Y. persona',()=>{
  const m51List=buildSkillList(suits[35],{hulkbuster:false,inPatrol:true})
  const m51Free=buildSkillList(suits[35],{hulkbuster:false,inPatrol:false})
  const stdList=buildSkillList(suits[0],{hulkbuster:false,inPatrol:true})
  assert.equal(m51List.length,0,'Model 51 must not use the Skill Wheel in Patrol')
  assert.equal(m51Free.length,0,'Model 51 must not use the Skill Wheel in Free Flight')
  assert.equal(stdList.some(s=>s.id==='legion'),false)
  assert.equal(stdList.some(s=>s.id==='suit_swap'),false)
  assert.match(visorPersona(suits[35],'fpv'),/F\.R\.I\.D\.A\.Y\./)
  assert.match(visorPersona(suits[35],'third'),/MODEL-PRIME/)
  assert.ok(MODEL51_MODES.assault&&MODEL51_MODES.samurai&&MODEL51_MODES.stealth)
})

test('Full-armor stealth cloak hooks every accessory material, suppresses shadows when cloaked, and Model 51 pools bolts',async()=>{
  const {syncRigStealthCloak}=await import('../src/hero.js')
  const rig=new T.Group()
  const baseMat=new T.MeshPhysicalMaterial({color:0xc91e28})
  const cowlMat=new T.MeshStandardMaterial({color:0x1b202b})
  const crestMat=new T.MeshStandardMaterial({color:0x46ffcb,emissive:0x14d49e})
  const badgeMat=new T.MeshBasicMaterial({color:0xffffff})
  const plumeMat=new T.ShaderMaterial()

  const baseMesh=new T.Mesh(new T.BoxGeometry(1,1,1),baseMat)
  const cowlMesh=new T.Mesh(new T.BoxGeometry(1,1,1),cowlMat);cowlMesh.castShadow=true
  const crestMesh=new T.Mesh(new T.BoxGeometry(1,1,1),crestMat);crestMesh.castShadow=true
  const badgeMesh=new T.Mesh(new T.BoxGeometry(1,1,1),badgeMat);badgeMesh.castShadow=false
  const plumeMesh=new T.Mesh(new T.BoxGeometry(1,1,1),plumeMat)
  rig.add(baseMesh,cowlMesh,crestMesh,badgeMesh,plumeMesh)

  const camoUniform={value:1}
  const hooked=syncRigStealthCloak(rig,camoUniform,baseMat,1)
  assert.equal(hooked,3,'all non-base Standard/Basic accessory materials must be hooked')
  assert.equal(cowlMat.userData.stealthCloakHooked,true)
  assert.equal(crestMat.userData.stealthCloakHooked,true)
  assert.equal(badgeMat.userData.stealthCloakHooked,true)
  assert.equal(plumeMat.userData?.stealthCloakHooked,undefined,'custom ShaderMaterial thruster flames are left intact')
  assert.equal(cowlMesh.castShadow,false,'cloaked accessories must not cast solid shadows')
  assert.equal(crestMesh.castShadow,false)

  // Verify shader injection writes stealthCloak uniform and discard threshold cleanly
  const mockShader={uniforms:{},fragmentShader:'void main(){vec3 outgoingLight=vec3(1.0);#include <opaque_fragment>}'}
  cowlMat.onBeforeCompile(mockShader,{})
  assert.equal(mockShader.uniforms.stealthCloak,camoUniform)
  assert.match(mockShader.fragmentShader,/uniform float stealthCloak/)
  assert.match(mockShader.fragmentShader,/discard;/)

  // Uncloaking restores original castShadow flags
  syncRigStealthCloak(rig,camoUniform,baseMat,0)
  assert.equal(cowlMesh.castShadow,true)
  assert.equal(crestMesh.castShadow,true)
  assert.equal(badgeMesh.castShadow,false)

  // Model 51 bolt pool reuses pre-warmed meshes cleanly
  const {sys}=createMockSystem()
  const initStats=sys.poolStats()
  assert.equal(initStats.created,24)
  const pos=new T.Vector3(0,4,0),eyePos=new T.Vector3(0,5,0),heading=new T.Vector3(0,0,-1)
  assert.equal(sys.firePrimary(pos,eyePos,heading,1,eyePos,heading),true)
  const afterShot=sys.poolStats()
  assert.equal(afterShot.created,24,'firing uses pre-warmed pool with zero new Mesh allocations')
  assert.ok(afterShot.reused>=3)
  sys.reset()
  assert.equal(sys.poolStats().active,0)
})
