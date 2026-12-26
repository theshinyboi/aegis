import assert from 'node:assert/strict'
import {BoxGeometry,Scene,ShaderMaterial,SkinnedMesh,Vector3} from 'three'
import {prepare19} from '../src/assets19.js'
import {createHero} from '../src/hero.js'
import {finishes,suits} from '../src/suits.js'
import {hangar} from '../src/hangar.js'
import {guidedMissiles} from '../src/missiles.js'
import {createRivalsSystem} from '../src/rivals.js'
import {createAtmosphereAndUnibeam} from '../src/atmosphere.js'
import {BOSS_ROSTER,createBossSystem} from '../src/bosses.js'
import {createJarvisVoice} from '../src/jarvis-voice.js'
import {createHouseParty} from '../src/legion.js'

await prepare19()

function countTriangles(object){
  let tris=0
  object.traverse(node=>{
    if(!node.isMesh||!node.geometry)return
    const g=node.geometry
    if(g.index)tris+=g.index.count/3
    else if(g.attributes.position)tris+=g.attributes.position.count/3
  })
  return tris
}

// 1. BUG FIX: Marvel Rivals Micro-Missile Barrage with REAL guidedMissiles pool
{
  const scene=new Scene()
  const hero=createHero(scene)
  hero.setSuit(36)
  const impacts=[]
  const targetEnemy=new Vector3(4,2,-28)
  const trace=(o,d,len)=>{
    const toTarget=targetEnemy.clone().sub(o)
    const proj=toTarget.dot(d)
    if(proj>0&&proj<=len){
      const closest=o.clone().addScaledVector(d,proj)
      if(closest.distanceTo(targetEnemy)<1.8){
        return {point:closest,distance:proj,normal:new Vector3(0,1,0)}
      }
    }
    return null
  }
  const realMissiles=guidedMissiles(scene,trace,(point,axis,damage)=>{
    impacts.push({point:point.clone(),axis:axis.clone(),damage})
  },{capacity:12})
  const rivals=createRivalsSystem({
    scene,hero,trace,
    missiles:realMissiles,
    damageArea:()=>1,
    getHostiles:()=>[{pos:[targetEnemy.x,targetEnemy.y-1,targetEnemy.z]}]
  })
  assert.equal(rivals.triggerMicroMissiles(true),true)
  const pos=new Vector3(0,3,0),vel=new Vector3(0,0,-20),eyePos=new Vector3(0,4.1,0)
  const heading=new Vector3(0,0,-1),lateral=new Vector3(1,0,0)
  for(let f=0;f<90;f++){
    rivals.update({dt:1/60,active:true,pos,vel,eyePos,heading,lateral,lmb:false,rmb:false,unibeamKey:false,hyperActive:true})
    realMissiles.update(1/60)
  }
  assert(realMissiles.stats().launched>=10,`expected all 10 micro-missiles to launch, got ${realMissiles.stats().launched}`)
  assert(impacts.length>=8,`expected micro-missiles to hit the hostile target, got ${impacts.length} impacts`)
  for(const hit of impacts){
    assert.equal(typeof hit.damage,'number','missile impact damage must be a finite number, not a Vector3')
    assert(Number.isFinite(hit.damage)&&hit.damage>0,'missile impact damage must be positive and finite')
    assert(hit.point.distanceTo(targetEnemy)<2.5,`missile should home onto hostile at ${targetEnemy.toArray()}, hit ${hit.point.toArray()}`)
  }
  realMissiles.dispose()
}

// 2. MODEL OVERHAUL: Marvel Rivals Iron Man (suit 36) clean base silhouette & Overdrive-only nanotech deployment
{
  const scene=new Scene()
  const hero=createHero(scene)
  hero.setSuit(36)
  // Default flight / boost / standing WITHOUT Armor Overdrive or Micro-Missiles
  hero.update(1/60,{time:1,suit:36,action:'idle',fly:1,boost:1,rivalsOverdrive:0,rivalsMissiles:0,showcase:false,statue:false})
  const wingR=hero.root.getObjectByName('Marvel Rivals overdrive wing 1')
  const wingL=hero.root.getObjectByName('Marvel Rivals overdrive wing -1')
  const podR=hero.root.getObjectByName('Marvel Rivals missile pod 1')
  const emitterR=hero.root.getObjectByName('Marvel Rivals nano emitter 1')
  assert(wingR&&wingL&&podR&&emitterR,'Marvel Rivals nanotech modules must exist on rig')
  assert.equal(wingR.visible,false,'Overdrive wings must be completely hidden when Armor Overdrive is inactive, even during regular boost')
  assert.equal(wingL.visible,false,'Left Overdrive wing must be hidden when Armor Overdrive is inactive')
  assert.equal(podR.visible,false,'Micro-missile pods must be hidden when neither Micro-Missile Barrage nor Overdrive is active')
  assert.equal(emitterR.visible,false,'Forearm nano-pulse accelerators must be hidden when Armor Overdrive is inactive')

  // Bulky assets30 'shell' and 'bracer' must also be hidden on suit 36 for a sleek silhouette
  let visibleBulkyShells=0
  hero.root.traverse(o=>{
    if((o.name==='shell'||o.name==='bracer')&&o.visible)visibleBulkyShells++
  })
  assert.equal(visibleBulkyShells,0,'Suit 36 must hide bulky assets30 shell/bracer parts for a streamlined silhouette')

  // Showcase / Hall statue pose must ALSO keep overdrive clutter retracted
  hero.update(1/60,{time:1.2,suit:36,action:'idle',fly:0,showcase:true,statue:true,rivalsOverdrive:0,rivalsMissiles:0})
  assert.equal(wingR.visible,false,'Showcase/statue pose must keep Marvel Rivals base armor clean without permanent back wings')
  assert.equal(podR.visible,false,'Showcase/statue pose must keep shoulder pods retracted')
  assert.equal(emitterR.visible,false,'Showcase/statue pose must keep wrist emitters retracted')

  // Wing geometry must be sculpted (ExtrudeGeometry/BufferGeometry), NOT raw BoxGeometry planks
  wingR.traverse(node=>{
    if(node.isMesh){
      assert(!(node.geometry instanceof BoxGeometry),`Marvel Rivals overdrive wing mesh "${node.name}" must use sculpted beveled geometry, not raw BoxGeometry`)
    }
  })

  // Activating Armor Overdrive (E) deploys sculpted Chronovium wings & nano emitters
  hero.update(1/60,{time:1.5,suit:36,action:'idle',fly:1,rivalsOverdrive:1,rivalsMissiles:0})
  assert.equal(wingR.visible,true,'Overdrive wings must materialize when Armor Overdrive is active')
  assert.equal(emitterR.visible,true,'Nano emitters must materialize when Armor Overdrive is active')

  // Activating Micro-Missile Barrage (F) deploys shoulder missile pods
  hero.update(1/60,{time:1.6,suit:36,action:'idle',fly:1,rivalsOverdrive:0,rivalsMissiles:1})
  assert.equal(podR.visible,true,'Micro-missile pods must deploy during Micro-Missile Barrage')
}

// 3. BOSS MODELS OVERHAUL: Built from real in-game enemy models (patrolKit SkinnedMesh & fleet33 meshes) + shader VFX
{
  const scene=new Scene()
  const bosses=createBossSystem(scene,{land:{ground:()=>0}})
  for(const def of BOSS_ROSTER){
    const spawned=bosses.spawn(def.id,new Vector3(0,0,0),0)
    const tris=countTriangles(spawned.rig.group)
    assert(tris>900,`${def.id} boss rig should use high-detail in-game enemy geometry (>900 tris), got ${tris}`)

    let hasSkinnedOrFleetMesh=false
    spawned.rig.group.traverse(node=>{
      if(node instanceof SkinnedMesh||node.userData?.enemyAsset)hasSkinnedOrFleetMesh=true
    })
    assert(hasSkinnedOrFleetMesh,`${def.id} must be built from real in-game patrolKit/fleet33 enemy assets, not primitive boxes`)

    assert(spawned.rig.barrier.material instanceof ShaderMaterial,`${def.id} EM barrier must use a custom Fresnel ShaderMaterial, not a basic wireframe sphere`)
    assert(spawned.rig.telegraph.material instanceof ShaderMaterial,`${def.id} slam telegraph must use a custom ShaderMaterial`)

    if(def.id==='hammer_drones'){
      assert.equal(spawned.rig.escorts.length,2)
      for(const esc of spawned.rig.escorts){
        const escTris=countTriangles(esc.mesh)
        assert(escTris>250,`Hammer escort drone must use real in-game fighter/drone enemy geometry (>250 tris), got ${escTris}`)
      }
    }
    if(def.id==='whiplash'){
      assert.equal(spawned.rig.whips.length,2)
      // Step animation and verify whip geometry updates dynamically
      bosses.update(1/30,1.0,new Vector3(0,0,-15))
      const whipMesh=spawned.rig.whips[0].children[0]
      assert(whipMesh&&whipMesh.isMesh,'Whiplash must have continuous dynamic plasma whip meshes')
    }
  }
  bosses.clear()
}

// 4. VFX OVERHAUL: Shader-based Mach vapor sheath, fx32 Conduit beams, shader pulses, shader beacon & legion plumes
{
  const atmoScene=new Scene()
  const hero=createHero(atmoScene)
  const atmo=createAtmosphereAndUnibeam(atmoScene,{
    hero,
    trace:(o,d)=>({point:o.clone().addScaledVector(d,25),distance:25,normal:new Vector3(0,0,1)}),
    damageArea:()=>1
  })
  const aeroFx=atmoScene.getObjectByName('Mach Cone & Re-Entry Plasma')
  assert(aeroFx,'Mach & Re-Entry FX group must exist')
  let aeroShaders=0
  aeroFx.traverse(n=>{if(n.isMesh&&n.material instanceof ShaderMaterial)aeroShaders++})
  assert(aeroShaders>=2,'Supersonic Mach vapor & Re-entry bow sheath must use custom GLSL ShaderMaterials, not flat MeshBasicMaterial cones')

  // Channel Unibeam Overdrive and check that fx32 Conduit ShaderMaterial is used
  for(let i=0;i<10;i++){
    atmo.update({
      dt:.05,time:i*.05,kit:suits[0],suit:0,
      pos:new Vector3(0,40,0),vel:new Vector3(0,0,-60),flying:true,heading:new Vector3(0,0,-1),
      holdingKey1:true,power:1,drainPower:()=>true,cutFlight(){}
    })
  }
  const conduit=atmoScene.getObjectByName('Unibeam Overdrive Conduit')
  assert(conduit&&conduit.visible&&conduit.material instanceof ShaderMaterial,'Unibeam Overdrive must render through fx32 ShaderMaterial Conduit')
  atmo.reset()

  // Marvel Rivals Unibeam & projectiles use ShaderMaterials
  const rivScene=new Scene()
  const riv=createRivalsSystem({
    scene:rivScene,hero,
    trace:(o,d)=>({point:o.clone().addScaledVector(d,20),distance:20,normal:new Vector3(0,1,0)}),
    damageArea:()=>1
  })
  riv.update({
    dt:.05,active:true,pos:new Vector3(0,5,0),vel:new Vector3(),eyePos:new Vector3(0,6,0),
    heading:new Vector3(0,0,-1),lateral:new Vector3(1,0,0),
    lmb:false,rmb:true,unibeamKey:false,hyperActive:false
  })
  const rivConduit=rivScene.getObjectByName('Rivals Unibeam Conduit')
  assert(rivConduit&&rivConduit.visible&&rivConduit.material instanceof ShaderMaterial,'Marvel Rivals Unibeam must render through fx32 ShaderMaterial Conduit')
  riv.reset()

  // Emergency Beacon uses ShaderMaterial
  const voiceScene=new Scene()
  const voice=createJarvisVoice(voiceScene,{land:{ground:()=>0}})
  voice.dispatchAlert(new Vector3(0,0,0),suits[0])
  const beacon=voiceScene.getObjectByName('Emergency Alert Beacon')
  assert(beacon&&beacon.visible,'Emergency Alert Beacon must exist and become visible')
  let beaconShaders=0
  beacon.traverse(n=>{if(n.isMesh&&n.material instanceof ShaderMaterial)beaconShaders++})
  assert(beaconShaders>=1,'Emergency Alert Beacon must use custom ShaderMaterial')
  assert.equal(typeof voice.stop,'function','jarvisVoice must expose stop() to cancel speech on pause/mute/menu')
  voice.clearAlert()

  // House Party Legion uses ShaderMaterial thruster plumes
  const gradient=()=>({addColorStop(){}})
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,measureText:()=>({width:40})},{get:(target,key)=>target[key]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx}),getElementById:()=>null}
  globalThis.innerWidth=1280;globalThis.innerHeight=720
  const bay=hangar(new Scene(),hero,suits)
  delete globalThis.document;delete globalThis.innerWidth;delete globalThis.innerHeight
  const legScene=new Scene()
  const legion=createHouseParty(legScene,{suits,finishes,statue:i=>bay.statue(i)})
  legion.summon(0,new Vector3(0,10,0),0)
  let plumeShaders=0
  legScene.traverse(n=>{if(n.isMesh&&n.material instanceof ShaderMaterial)plumeShaders++})
  assert(plumeShaders>=3,'House Party wingmen must use ShaderMaterial thruster plumes instead of flat cones')
  legion.clear()
}

console.log('OVERHAUL PATCH UNIT TESTS OK')
