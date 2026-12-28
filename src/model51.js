import * as T from 'three'
import {beamFactory,coreFlux,wakes} from './fx32.js'
import {resolveCrosshairBarrageTarget,findSegmentHostileHit} from './rivals.js'
import {createObjectPool} from './engine-opt.js'

const V=T.Vector3,clamp=T.MathUtils.clamp

export const MODEL51_SKIN_STORAGE_KEY='aegis.model51.skin'

// 12-slot finishes aligned with hero.js armorMaterial():
// [rubber, dark, shell, edge, accent, ceramic, vent, strip, light, brass, gold, alloy]
export const MODEL51_SKINS=[
  {
    id:'classic',
    name:'Classic Prime',
    short:'CLASSIC',
    subtitle:'Original Model-Prime scarlet, champagne gold & Chronovium cyan',
    swatch:['#c91e28','#f0c154','#5cf2ff'],
    palette:[0x090b12,0x1d222c,0xc91e28,0xf0c154,0xffdc7a,0x691019,0x060911,0x5cf2ff,0xf3ffff,0xd49d3b,0xffe89e,0x60492b],
    gearColors:{shell:0xc91e28,trim:0xf2c45a,carbon:0x1b2029,energy:0x5cf2ff,emissive:0x1fb8e8}
  },
  {
    id:'hex_obsidian',
    name:'Hex-Prime Obsidian',
    short:'OBSIDIAN',
    subtitle:'Stealth carbon plating, crimson hex seams & plasma mint reactor',
    swatch:['#191d26','#df3b4e','#46ffcb'],
    palette:[0x050609,0x141821,0x1b202b,0xd4384a,0xff566a,0x0d1018,0x030407,0x46ffcb,0xe6fff8,0x8e2736,0x46ffcb,0x2a3140],
    gearColors:{shell:0x1b202b,trim:0xd4384a,carbon:0x0c0f15,energy:0x46ffcb,emissive:0x14d49e}
  },
  {
    id:'samurai_crimson',
    name:'Samurai Oni-Prime',
    short:'SAMURAI',
    subtitle:'Imperial scarlet lacquer, midnight ink plates & forged gold crests',
    swatch:['#a6111c','#ffd166','#5bffa6'],
    palette:[0x08070b,0x181a24,0xa6111c,0xffd166,0xffe89e,0x161822,0x050508,0x5bffa6,0xf2fff8,0xc98b2c,0xffdd78,0x543e20],
    gearColors:{shell:0xa6111c,trim:0xffd166,carbon:0x141620,energy:0x5bffa6,emissive:0x22cc74}
  },
  {
    id:'chrono_spectre',
    name:'Chrono-Spectre',
    short:'SPECTRE',
    subtitle:'Arctic pearl titanium, cosmic indigo core & ultraviolet prisms',
    swatch:['#e6eef8','#7c8aff','#9cf6ff'],
    palette:[0x0b0d1a,0x1f2540,0xe6eef8,0x8aa2ff,0xc2d1ff,0x333c66,0x070812,0x9cf6ff,0xf7feff,0x6778c7,0xb8f4ff,0x57679e],
    gearColors:{shell:0xe6eef8,trim:0x8aa2ff,carbon:0x1f2540,energy:0x9cf6ff,emissive:0x5c7eff}
  }
]

export const MODEL51_MODES={
  assault:{
    id:'assault',
    label:'ASSAULT',
    short:'ASSAULT',
    lmb:'TRI-PULSE',
    rmb:'HEX-BEAM',
    colorHex:'#5cf2ff',
    hex:0x5cf2ff,
    desc:'Tri-Repulsor scatter & Prismatic Hex-Beam'
  },
  samurai:{
    id:'samurai',
    label:'SAMURAI',
    short:'SAMURAI',
    lmb:'KATANA WAVE',
    rmb:'ZERO VORTEX',
    colorHex:'#ffd166',
    hex:0xffd166,
    desc:'Twin Katana plasma waves & 360° Zero-Point Vortex'
  },
  stealth:{
    id:'stealth',
    label:'STEALTH',
    short:'STEALTH',
    lmb:'RAIL DART',
    rmb:'EMP LANCE',
    colorHex:'#a68cff',
    hex:0xa68cff,
    desc:'High-velocity Rail-Dart & Cloak-triggering EMP Lance'
  }
}

export const MODEL51_MODE_ORDER=['assault','samurai','stealth']

export const MODEL51_BLOCKED_KEYS=new Set([
  'Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit0',
  'KeyX','KeyI'
])

export function getModel51Skin(id){
  return MODEL51_SKINS.find(s=>s.id===id)||MODEL51_SKINS[0]
}

export function cycleModel51Skin(currentId,dir=1){
  const idx=Math.max(0,MODEL51_SKINS.findIndex(s=>s.id===currentId))
  const next=(idx+(dir>=0?1:-1)+MODEL51_SKINS.length)%MODEL51_SKINS.length
  return MODEL51_SKINS[next]
}

export function readModel51Skin(storage=globalThis?.localStorage){
  try{
    const saved=storage?.getItem?.(MODEL51_SKIN_STORAGE_KEY)
    if(saved&&MODEL51_SKINS.some(s=>s.id===saved))return saved
  }catch{}
  return MODEL51_SKINS[0].id
}

export function saveModel51Skin(id,storage=globalThis?.localStorage){
  const valid=getModel51Skin(id).id
  try{storage?.setItem?.(MODEL51_SKIN_STORAGE_KEY,valid)}catch{}
  return valid
}

export const MODEL51_MODE_SKIN=Object.freeze({
  assault:'classic',
  samurai:'samurai_crimson',
  stealth:'hex_obsidian'
})

export function getModel51SkinForMode(modeId){
  return MODEL51_MODE_SKIN[modeId]||MODEL51_MODE_SKIN.assault
}

export function getModel51Mode(id){
  return MODEL51_MODES[id]||MODEL51_MODES.assault
}

export function nextModel51Mode(currentId,dir=1){
  const idx=Math.max(0,MODEL51_MODE_ORDER.indexOf(currentId))
  const next=(idx+(dir>=0?1:-1)+MODEL51_MODE_ORDER.length)%MODEL51_MODE_ORDER.length
  return MODEL51_MODE_ORDER[next]
}

function makeChronoviumMaterial(hex,coreMix=.58){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,
    uniforms:{ink:{value:new T.Color(hex)},clock:{value:0},coreMix:{value:coreMix}},
    vertexShader:`
      varying vec3 vNorm,vView,vLocal;
      void main(){
        vLocal=position;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNorm=normalize(normalMatrix*normal);
        vView=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 vNorm,vView,vLocal;
      uniform vec3 ink;
      uniform float clock,coreMix;
      void main(){
        float ndv=abs(dot(normalize(vNorm),normalize(vView)));
        float core=pow(ndv,2.1);
        float corona=pow(ndv,.68);
        float shimmer=.84+.16*sin(vLocal.x*18.+vLocal.y*15.-clock*30.);
        vec3 col=mix(ink,vec3(1.),clamp(core*coreMix+.28,0.,1.))*shimmer;
        float alpha=clamp((core*.96+corona*.5)*shimmer,0.,1.);
        gl_FragColor=vec4(col,alpha);
      }`
  })
}

export function createModel51System({
  scene,hero,trace,fx,sound,notify,voice,missiles,
  damageArea,damageBuilding,getHostiles,onShake,onHeal,onCloakChange,onModeChange
}){
  let mode='assault'
  let energy=100,idleTime=0
  let shotCD=0,pulsePose=0
  let overdriveTime=0,overdriveCD=0,overdrivePose=0,bonusHp=0
  let dronesTime=0,dronesCD=0,droneShot=0,dronesPose=0
  let missileTime=0,missileCD=0,missileShot=0,missileLeft=0,missilePose=0
  let ultCharge=100,ultWindup=0
  let beamTick=0,beamActive=false,beamPulse=0
  let vortexTick=0,empCD=0
  let cloakTime=0,cloakPose=0,ambushReady=false
  let clock=0,wakeSlot=0

  const radiance=beamFactory(scene)
  const hexBeamMesh=radiance.make('Model 51 Hex Beam')
  const chestFlux=coreFlux(scene)
  const pulseWakes=wakes(scene,10,false)

  // Mode-adaptive projectile & Katana wave meshes
  const bolts=[]
  const boltGeo=new T.OctahedronGeometry(.22,1)
  const railGeo=new T.CylinderGeometry(.065,.065,1.65,6)
  railGeo.rotateX(Math.PI/2)

  // Crescent blade projectile geometry for Samurai Katana Waves
  const waveShape=new T.Shape()
  waveShape.moveTo(-.68,-.08)
  waveShape.quadraticCurveTo(0,.34,.68,-.08)
  waveShape.quadraticCurveTo(0,.14,-.68,-.08)
  const waveGeo=new T.ExtrudeGeometry(waveShape,{depth:.045,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.012,bevelThickness:.01})
  waveGeo.rotateX(Math.PI/2)

  const matAssault=makeChronoviumMaterial(0x5cf2ff,.64)
  const matSamurai=makeChronoviumMaterial(0xffd166,.68)
  const matStealth=makeChronoviumMaterial(0xa68cff,.72)
  const matOverdrive=makeChronoviumMaterial(0x64ffea,.82)

  // Zero-GC Projectile Object Pool (avoids per-shot Mesh allocations & scene add/remove spikes)
  const boltPoolGroup=new T.Group()
  boltPoolGroup.name='Model 51 Pooled Projectiles'
  scene.add(boltPoolGroup)
  const boltPool=createObjectPool(()=>{
    const m=new T.Mesh(boltGeo,matAssault)
    m.visible=false
    boltPoolGroup.add(m)
    return {mesh:m,pos:new V(),vel:new V(),kind:'tri',lane:0,life:0,radius:2,dmg:0,colorHex:0x5cf2ff}
  },{
    initialSize:24,
    maxSize:96,
    reset:item=>{item.mesh.visible=false;item.mesh.rotation.set(0,0,0)}
  })

  // Zero-Point Vortex spinning ring around pilot
  const vortexGroup=new T.Group()
  vortexGroup.name='Model 51 Zero Vortex'
  vortexGroup.visible=false
  const vortexBladeGeo=new T.BoxGeometry(1.15,.05,.24)
  const vortexRing=new T.Mesh(new T.TorusGeometry(3.2,.05,8,36),matSamurai)
  vortexRing.rotation.x=Math.PI/2
  vortexGroup.add(vortexRing)
  for(let i=0;i<6;i++){
    const a=(i/6)*Math.PI*2
    const b=new T.Mesh(vortexBladeGeo,matSamurai)
    b.position.set(Math.cos(a)*2.75,0,Math.sin(a)*2.75)
    b.rotation.y=-a+.42
    vortexGroup.add(b)
  }
  scene.add(vortexGroup)

  // Orbiting Hex-Drones (4 sculpted octahedral Chronovium satellites)
  const droneGroup=new T.Group()
  droneGroup.name='Model 51 Hex Drones'
  droneGroup.visible=false
  const droneMeshes=[]
  const droneBodyGeo=new T.OctahedronGeometry(.19,0)
  const droneHaloGeo=new T.TorusGeometry(.27,.025,6,18)
  const droneBodyMat=new T.MeshStandardMaterial({color:0x1b222e,metalness:.85,roughness:.2,emissive:0x1780a8,emissiveIntensity:.75})
  for(let i=0;i<4;i++){
    const d=new T.Group()
    const body=new T.Mesh(droneBodyGeo,droneBodyMat)
    const halo=new T.Mesh(droneHaloGeo,matAssault)
    halo.rotation.x=Math.PI/2
    d.add(body,halo)
    droneGroup.add(d)
    droneMeshes.push(d)
  }
  scene.add(droneGroup)

  // Prime Singularity Ultimate orbs
  const singularities=[]
  const singCoreGeo=new T.SphereGeometry(.76,22,16)
  const singShellGeo=new T.SphereGeometry(1.36,22,16)
  const singRingGeo=new T.TorusGeometry(1.65,.065,10,36)
  const singCoreMat=makeChronoviumMaterial(0xe6ffff,.9)
  const singShellMat=makeChronoviumMaterial(0x7c5cff,.48)

  const chargeOrb=new T.Mesh(new T.SphereGeometry(.56,20,14),singCoreMat)
  chargeOrb.name='Model 51 Singularity Charge'
  chargeOrb.visible=false
  scene.add(chargeOrb)

  const warmRoot=new T.Group()
  warmRoot.name='Model 51 Shader Warmup'
  warmRoot.visible=false
  warmRoot.add(
    new T.Mesh(boltGeo,matAssault),
    new T.Mesh(waveGeo,matSamurai),
    new T.Mesh(railGeo,matStealth),
    new T.Mesh(boltGeo,matOverdrive),
    new T.Mesh(singCoreGeo,singCoreMat),
    new T.Mesh(singShellGeo,singShellMat)
  )
  scene.add(warmRoot)

  const chestPos=new V(),palmA=new V(),palmB=new V(),aimPoint=new V(),dir=new V(),rightVec=new V(),upVec=new V(),stepVec=new V(),wakeHalf=new V(),tmpV=new V()

  function getChestOrigin(pos,heading){
    if(hero?.spine){
      hero.spine.getWorldPosition(chestPos)
      chestPos.y+=.34
      chestPos.addScaledVector(heading,.24)
      return chestPos
    }
    return chestPos.copy(pos).setY(pos.y+1.34).addScaledVector(heading,.24)
  }

  function clearProjectiles(){
    while(bolts.length)boltPool.release(bolts.pop())
    while(singularities.length)scene.remove(singularities.pop().mesh)
    hexBeamMesh.visible=false
    chestFlux.mesh.visible=false
    chargeOrb.visible=false
    vortexGroup.visible=false
    droneGroup.visible=false
    pulseWakes.clear()
  }

  function reset(){
    mode='assault'
    energy=100;idleTime=0
    shotCD=0;pulsePose=0
    overdriveTime=0;overdriveCD=0;overdrivePose=0;bonusHp=0
    dronesTime=0;dronesCD=0;droneShot=0;dronesPose=0
    missileTime=0;missileCD=0;missileShot=0;missileLeft=0;missilePose=0
    ultCharge=100;ultWindup=0
    beamTick=0;beamActive=false;beamPulse=0
    vortexTick=0;empCD=0
    cloakTime=0;cloakPose=0;ambushReady=false
    onCloakChange?.(false)
    onModeChange?.(mode,getModel51SkinForMode(mode))
    clearProjectiles()
  }

  function addUltCharge(amount){
    if(ultWindup>0)return
    ultCharge=clamp(ultCharge+amount,0,100)
  }

  function onKill(count=1){
    if(count<=0)return
    addUltCharge(14*count)
    if(overdriveTime>0){
      overdriveTime=Math.min(14,overdriveTime+2.5*count)
      notify?.(`Armor Overdrive   /   +${(2.5*count).toFixed(1)}s KO extension`,.9)
    }
  }

  function absorbDamage(amount){
    if(cloakTime>0&&Math.random()<.5){
      notify?.('Stealth Phase   /   Attack Evaded',.6)
      return 0
    }
    if(bonusHp<=0||amount<=0)return amount
    const soaked=Math.min(bonusHp,amount)
    bonusHp-=soaked
    return amount-soaked
  }

  function cycleMode(dir=1){
    mode=nextModel51Mode(mode,dir)
    const spec=getModel51Mode(mode)
    beamPulse=0
    hexBeamMesh.visible=false
    vortexGroup.visible=false
    if(mode==='stealth'){
      cloakTime=Math.max(cloakTime,2.0)
      ambushReady=true
      onCloakChange?.(true)
    }else if(cloakTime>0){
      cloakTime=0;ambushReady=false;onCloakChange?.(false)
    }
    if(hero?.spine){
      hero.spine.getWorldPosition(chestPos)
      fx?.flash?.(chestPos,spec.hex,1.6,.12)
      fx?.wave?.(chestPos,3.6)
    }
    sound?.model51?.('morph',mode)
    onModeChange?.(mode,getModel51SkinForMode(mode))
    notify?.(`MODEL 51   /   ${spec.label} MODE · ${spec.desc}`,1.45)
    return mode
  }

  function setMode(targetMode){
    if(!MODEL51_MODES[targetMode]||targetMode===mode)return mode
    mode=targetMode
    const spec=getModel51Mode(mode)
    beamPulse=0
    if(mode==='stealth'){cloakTime=Math.max(cloakTime,2.0);ambushReady=true;onCloakChange?.(true)}
    else{cloakTime=0;ambushReady=false;onCloakChange?.(false)}
    sound?.model51?.('morph',mode)
    onModeChange?.(mode,getModel51SkinForMode(mode))
    notify?.(`MODEL 51   /   ${spec.label} MODE`,1.2)
    return mode
  }

  function triggerOverdrive(){
    if(overdriveTime>0)return false
    if(overdriveCD>0){
      notify?.(`Armor Overdrive   /   ${overdriveCD.toFixed(1)}s`,.8)
      return false
    }
    overdriveTime=10
    overdriveCD=20
    bonusHp=60
    energy=100
    sound?.model51?.('overdrive',mode)
    onShake?.(.20,.46)
    voice?.('Armor Overdrive engaged. Model-Prime Chronovium cores supercharged.')
    notify?.('ARMOR OVERDRIVE   /   +60 Bonus Shield · Infinite Core · +35% Output',1.65)
    return true
  }

  function triggerDrones(){
    if(dronesTime>0)return false
    if(dronesCD>0){
      notify?.(`Hex-Drones   /   ${dronesCD.toFixed(1)}s`,.8)
      return false
    }
    dronesTime=10
    dronesCD=14
    droneShot=0
    sound?.model51?.('drones',mode)
    notify?.('HEX-DRONES DEPLOYED   /   Autonomous Orbital Escort & Nanorepair',1.35)
    return true
  }

  function triggerMissiles(){
    if(missileCD>0){
      notify?.(`Hex-Swarm   /   ${missileCD.toFixed(1)}s`,.8)
      return false
    }
    missileCD=6.5
    missileTime=.65
    missileLeft=8
    missileShot=0
    sound?.click?.()
    notify?.(overdriveTime>0?'Overdrive Hex-Swarm Barrage!':'Hex-Swarm Micro-Missiles!',1.0)
    return true
  }

  function triggerBeamPulse(duration=1.4){
    if(ultWindup>0)return false
    if(overdriveTime<=0&&energy<8){
      notify?.('Chronovium Core   /   Recharging...',.75)
      return false
    }
    beamPulse=Math.max(beamPulse,duration)
    beamTick=0
    sound?.prime?.(0)
    return true
  }

  function triggerUltimate(){
    if(ultWindup>0)return false
    if(ultCharge<100){
      notify?.(`Prime Singularity   /   ${Math.floor(ultCharge)}% charged`,.9)
      return false
    }
    ultCharge=0
    ultWindup=.62
    beamPulse=0
    sound?.model51?.('singularity_charge',mode)
    onShake?.(.24,.55)
    voice?.('Prime Singularity!',true)
    notify?.('PRIME SINGULARITY   /   GRAVITY IMPLOSION CHARGING!',1.65)
    return true
  }

  function spawnBolt({origin,directionVec,kind,speed,radius,dmg,colorHex,life=1.8,scale=1,mat=matAssault,geo=boltGeo}){
    const slot=boltPool.acquire()
    const mesh=slot.mesh
    if(mesh.geometry!==geo)mesh.geometry=geo
    if(mesh.material!==mat)mesh.material=mat
    mesh.scale.setScalar(scale)
    mesh.position.copy(origin)
    mesh.rotation.set(0,0,0)
    if(kind==='rail'||kind==='wave'){
      tmpV.copy(origin).add(directionVec)
      mesh.lookAt(tmpV)
    }
    mesh.visible=true
    slot.kind=kind
    slot.lane=wakeSlot++%8
    slot.pos.copy(origin)
    slot.vel.copy(directionVec).multiplyScalar(speed)
    slot.life=life
    slot.radius=radius
    slot.dmg=dmg
    slot.colorHex=colorHex
    bolts.push(slot)
  }

  function firePrimary(pos,eyePos,heading,fireRateMult=1,camPos=null,camDir=null){
    if(shotCD>0||ultWindup>0)return false
    const od=overdriveTime>0
    const cost=mode==='samurai'?6:mode==='stealth'?5:5
    if(!od&&energy<cost){
      notify?.('Chronovium Core   /   Recharging...',.7)
      return false
    }
    const rate=Math.max(.55,Math.min(2,fireRateMult||1))
    idleTime=0
    if(!od)energy=Math.max(0,energy-cost)

    const aimOrig=camPos||eyePos
    const aimDir=(camDir||heading).clone().normalize()
    const hit=trace(aimOrig,aimDir,360,0,true)
    aimPoint.copy(hit?hit.point:aimOrig.clone().addScaledVector(aimDir,360))

    if(hero?.palms?.length>=2){
      hero.palms[0].getWorldPosition(palmA)
      hero.palms[1].getWorldPosition(palmB)
    }else{
      palmA.copy(eyePos);palmB.copy(eyePos)
    }
    rightVec.set(1,0,0).crossVectors(new V(0,1,0),aimDir)
    if(rightVec.lengthSq()<1e-6)rightVec.set(1,0,0)
    else rightVec.normalize()
    upVec.crossVectors(rightVec,aimDir).normalize()

    const cloakCrit=ambushReady?2.0:1
    if(ambushReady&&mode!=='stealth'){ambushReady=false}
    if(ambushReady&&mode==='stealth'){
      ambushReady=false;cloakTime=Math.min(cloakTime,.15)
      notify?.('STEALTH AMBUSH CRIT   /   2.0× RAIL STRIKE!',1.0)
    }

    if(mode==='assault'){
      shotCD=.34/rate
      pulsePose=.9
      const count=od?5:3
      const spread=.026
      const mat=od?matOverdrive:matAssault
      for(let i=0;i<count;i++){
        const off=(i-(count-1)*.5)*spread
        const p=i%2===0?palmA:palmB
        dir.subVectors(aimPoint,p).normalize().addScaledVector(rightVec,off).normalize()
        spawnBolt({
          origin:p,directionVec:dir,kind:'tri',speed:78,radius:3.2,
          dmg:38*(od?1.35:1)*cloakCrit,colorHex:od?0x64ffea:0x5cf2ff,life:1.7,scale:od?1.15:.95,mat,geo:boltGeo
        })
      }
      fx?.flash?.(palmA,od?0x64ffea:0x5cf2ff,1.25,.075)
      fx?.flash?.(palmB,od?0x64ffea:0x5cf2ff,1.25,.075)
      sound?.model51?.('shot_assault',mode)
      onShake?.(.065,.12)
      return true
    }

    if(mode==='samurai'){
      shotCD=.38/rate
      pulsePose=1
      const mat=od?matOverdrive:matSamurai
      for(const [idx,p] of [palmA,palmB].entries()){
        dir.subVectors(aimPoint,p).normalize()
        const sideSign=idx===0?-1:1
        spawnBolt({
          origin:p,directionVec:dir,kind:'wave',speed:72,radius:4.4,
          dmg:58*(od?1.35:1)*cloakCrit,colorHex:od?0x64ffea:0xffd166,life:1.35,scale:od?1.45:1.18,mat,geo:waveGeo
        })
        fx?.flash?.(p,0xffd166,1.3,.08)
        bolts[bolts.length-1].mesh.rotateZ(sideSign*.38)
      }
      // Close slash shock in front
      const slashPt=eyePos.clone().addScaledVector(aimDir,2.8)
      damageArea(slashPt,4.2,42*(od?1.35:1)*cloakCrit,aimDir,'sweep',false)
      sound?.model51?.('shot_samurai',mode)
      onShake?.(.085,.16)
      return true
    }

    // Stealth mode: Rail-Dart Precision
    shotCD=.26/rate
    pulsePose=.82
    const p=wakeSlot%2===0?palmA:palmB
    dir.subVectors(aimPoint,p).normalize()
    spawnBolt({
      origin:p,directionVec:dir,kind:'rail',speed:128,radius:2.8,
      dmg:96*(od?1.35:1)*cloakCrit,colorHex:0xa68cff,life:1.9,scale:od?1.25:1,mat:od?matOverdrive:matStealth,geo:railGeo
    })
    fx?.flash?.(p,0xa68cff,1.4,.07)
    sound?.model51?.('shot_stealth',mode)
    onShake?.(.07,.13)
    return true
  }

  function launchSingularity(pos,eyePos,heading,camPos=null,camDir=null){
    const g=new T.Group()
    const core=new T.Mesh(singCoreGeo,singCoreMat)
    const shell=new T.Mesh(singShellGeo,singShellMat)
    const ringA=new T.Mesh(singRingGeo,singShellMat)
    const ringB=new T.Mesh(singRingGeo,singCoreMat)
    ringB.rotation.x=Math.PI/2
    g.add(core,shell,ringA,ringB)
    const aimOrig=camPos||eyePos
    const aimDir=camDir||heading
    const start=getChestOrigin(pos,aimDir).clone().addScaledVector(aimDir,.75)
    g.position.copy(start)
    scene.add(g)
    const hit=trace(aimOrig,aimDir,420,0,true)
    aimPoint.copy(hit?hit.point:aimOrig.clone().addScaledVector(aimDir,420))
    dir.subVectors(aimPoint,start).normalize()
    singularities.push({
      mesh:g,ringA,ringB,
      lane:8+(wakeSlot++%2),
      pos:start,origin:start.clone(),
      vel:dir.clone().multiplyScalar(58),
      life:4.0,pullTick:0
    })
    fx?.wave?.(start,9.2)
    fx?.flash?.(start,0x9f7aff,3.6,.2)
    sound?.model51?.('singularity_blast',mode)
    onShake?.(.38,.88)
  }

  function update({
    dt,active,pos,vel,eyePos,camPos,camDir,heading,lateral,
    lmb,rmb,secondaryKey,fireRateMult=1
  }){
    if(!active){
      if(hexBeamMesh.visible||chestFlux.mesh.visible||chargeOrb.visible||vortexGroup.visible||droneGroup.visible||bolts.length||singularities.length){
        clearProjectiles()
      }
      if(cloakTime>0){cloakTime=0;cloakPose=0;onCloakChange?.(false)}
      return
    }

    const aimOrig=camPos||eyePos
    const aimDir=(camDir||heading).clone().normalize()
    clock+=dt
    matAssault.uniforms.clock.value=clock
    matSamurai.uniforms.clock.value=clock
    matStealth.uniforms.clock.value=clock
    matOverdrive.uniforms.clock.value=clock
    singCoreMat.uniforms.clock.value=clock
    singShellMat.uniforms.clock.value=clock

    overdriveCD=Math.max(0,overdriveCD-dt)
    dronesCD=Math.max(0,dronesCD-dt)
    missileCD=Math.max(0,missileCD-dt)
    empCD=Math.max(0,empCD-dt)
    shotCD=Math.max(0,shotCD-dt)
    pulsePose=Math.max(0,pulsePose-dt*4.5)
    beamPulse=Math.max(0,beamPulse-dt)

    const wasCloak=cloakTime>0
    if(cloakTime>0){
      cloakTime=Math.max(0,cloakTime-dt)
      if(wasCloak&&cloakTime===0){ambushReady=false;onCloakChange?.(false)}
    }
    cloakPose+=(+(cloakTime>0?1:0)-cloakPose)*(1-Math.exp(-dt*(cloakTime>0?7:10)))

    if(overdriveTime>0){
      overdriveTime=Math.max(0,overdriveTime-dt)
      energy=100
      if(overdriveTime===0)bonusHp=0
    }else if(!lmb&&!rmb&&!secondaryKey&&beamPulse<=0){
      idleTime+=dt
      energy=Math.min(100,energy+(idleTime>.6?42:20)*dt)
    }

    const od=overdriveTime>0
    overdrivePose+=(+(od?1:0)-overdrivePose)*(1-Math.exp(-dt*(od?12:6)))
    missileTime=Math.max(0,missileTime-dt)
    missilePose+=(+(missileTime>0?1:0)-missilePose)*(1-Math.exp(-dt*14))
    dronesTime=Math.max(0,dronesTime-dt)
    dronesPose+=(+(dronesTime>0?1:0)-dronesPose)*(1-Math.exp(-dt*8))
    addUltCharge(dt*2.4)

    // Orbiting Hex-Drones
    const liveFoes=getHostiles?.()||[]
    if(dronesTime>0){
      droneGroup.visible=true
      droneGroup.position.copy(pos)
      for(let i=0;i<droneMeshes.length;i++){
        const a=clock*2.8+i*(Math.PI/2)
        const d=droneMeshes[i]
        d.position.set(Math.cos(a)*1.35,1.55+.22*Math.sin(clock*3.6+i),Math.sin(a)*1.35)
        d.rotation.y=-a
        d.rotation.x=Math.sin(clock*4+i)*.22
      }
      onHeal?.(3.2*dt)
      droneShot-=dt
      if(droneShot<=0&&liveFoes.length){
        droneShot=.34
        let best=null,bestD=44*44
        for(const f of liveFoes){
          const raw=f?.pos;if(!raw)continue
          const tx=Array.isArray(raw)?raw[0]:raw.x,ty=(Array.isArray(raw)?raw[1]:raw.y)+1.1,tz=Array.isArray(raw)?raw[2]:raw.z
          const distSq=(tx-pos.x)**2+(ty-pos.y)**2+(tz-pos.z)**2
          if(distSq<bestD){bestD=distSq;best=new V(tx,ty,tz)}
        }
        if(best){
          const src=droneMeshes[Math.floor(clock*3)%droneMeshes.length].getWorldPosition(tmpV)
          const dVec=best.clone().sub(src).normalize()
          fx?.shot?.(src,best,false)
          fx?.flash?.(best,od?0x64ffea:0x5cf2ff,.8,.05)
          damageArea(best,2.2,16*(od?1.35:1),dVec,'pulse',false)
          sound?.combat?.('hit')
        }
      }
    }else{
      droneGroup.visible=false
    }

    // Prime Singularity windup
    if(ultWindup>0){
      ultWindup=Math.max(0,ultWindup-dt)
      vel.multiplyScalar(Math.exp(-dt*7))
      const cOrigin=getChestOrigin(pos,aimDir)
      const progress=1-ultWindup/.62
      chargeOrb.visible=true
      chargeOrb.position.copy(cOrigin).addScaledVector(aimDir,.65)
      chargeOrb.scale.setScalar(.36+progress*1.05)
      chestFlux.show(cOrigin,aimDir,0x9e7bff,.8+progress*.65,clock,-1,10,fx?.detail??1)
      if(ultWindup===0){
        chargeOrb.visible=false
        chestFlux.mesh.visible=false
        launchSingularity(pos,eyePos,heading,aimOrig,aimDir)
      }
    }else{
      chargeOrb.visible=false
    }

    // Hex-Swarm Micro-Missiles (grounded OR airborne!)
    if(missileLeft>0){
      missileShot-=dt
      if(missileShot<=0){
        missileShot=.058
        missileLeft--
        const side=missileLeft%2===0?1:-1
        const origin=getChestOrigin(pos,aimDir).clone().addScaledVector(lateral,side*.32).add(new V(0,.24,0))
        const targetPt=resolveCrosshairBarrageTarget({
          origin,camPos:aimOrig,camDir:aimDir,lateral,foes:liveFoes,trace,slot:missileLeft
        })
        missiles?.launch?.(origin,targetPt,od?.82:.62)
        fx?.flash?.(origin,od?0x64ffea:0x5cf2ff,.9,.06)
        sound?.combat?.('salvo',side)
      }
    }

    // Secondary combat action per morph mode (RMB / Digit1 / beamPulse)
    const wantSecondary=(rmb||secondaryKey||beamPulse>0)&&ultWindup<=0&&(od||energy>4)
    beamActive=false
    if(wantSecondary&&mode==='assault'){
      beamActive=true
      idleTime=0
      if(!od)energy=Math.max(0,energy-11*dt)
      if(energy<=0){beamPulse=0}
      vel.x*=Math.exp(-dt*1.6);vel.z*=Math.exp(-dt*1.6)
      const origin=getChestOrigin(pos,aimDir)
      const aimHit=trace(aimOrig,aimDir,120,0,true)
      const crossPt=aimHit?.point?aimHit.point:aimOrig.clone().addScaledVector(aimDir,120)
      const beamDir=crossPt.clone().sub(origin).normalize()
      const maxRange=25
      const hit=trace(origin,beamDir,maxRange,.16,true)
      const len=hit&&Number.isFinite(hit.distance)?Math.max(.6,hit.distance):hit?.point?Math.max(.6,origin.distanceTo(hit.point)):maxRange
      const endPt=hit?.point?hit.point:origin.clone().addScaledVector(beamDir,len)
      const beamHex=od?0x64ffea:0x5cf2ff
      const u=hexBeamMesh.material.uniforms
      u.ink.value.setHex(beamHex)
      u.drive.value.set(od?3.5:2.8,od?1.4:1.15,.08)
      u.detail.value=fx?.detail??1
      const radius=(od?.46:.34)*(1+.06*Math.sin(clock*34))
      radiance.draw(hexBeamMesh,origin,endPt,radius,clock,1,-1)
      chestFlux.show(origin,beamDir,beamHex,od?1.1:.85,clock,.28,len,fx?.detail??1)
      fx?.pressure?.(origin,endPt,beamHex,od?.36:.26,od?.95:.74,0,clock*1.2,2,od?1.5:1.1)

      beamTick-=dt
      if(beamTick<=0){
        beamTick=.075
        const dps=od?215:155
        const dealt=damageArea(endPt,od?3.2:2.4,dps*.075,beamDir,'beam',false)
        const midPt=origin.clone().addScaledVector(beamDir,len*.55)
        const dealtMid=damageArea(midPt,od?2.4:1.8,dps*.055,beamDir,'beam',false)
        if(dealt+dealtMid>0)addUltCharge(1.8)
        if(hit){
          if(!hit.enemy)damageBuilding?.(endPt,od?6.4:4.8,beamDir,hit)
          fx?.hit?.(endPt,hit.normal??new V(0,1,0),od?.48:.34,true)
          fx?.flash?.(endPt,beamHex,od?1.5:1.1,.06)
        }
      }
      vortexGroup.visible=false
    }else if(wantSecondary&&mode==='samurai'){
      beamActive=true
      hexBeamMesh.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      idleTime=0
      if(!od)energy=Math.max(0,energy-12*dt)
      vortexGroup.visible=true
      vortexGroup.position.copy(pos).setY(pos.y+1.05)
      vortexGroup.rotation.y+=dt*14
      vortexTick-=dt
      if(vortexTick<=0){
        vortexTick=.13
        const dmg=(od?46:32)
        const dealt=damageArea(vortexGroup.position,6.8,dmg,aimDir,'sweep',false)
        if(dealt>0)addUltCharge(2.4)
        fx?.wave?.(vortexGroup.position,6.4)
        fx?.flash?.(vortexGroup.position,0xffd166,1.6,.07)
        sound?.model51?.('vortex',mode)
      }
    }else if(wantSecondary&&mode==='stealth'){
      hexBeamMesh.visible=false
      vortexGroup.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      if(empCD<=0){
        empCD=.85
        if(!od)energy=Math.max(0,energy-14)
        const origin=getChestOrigin(pos,aimDir)
        const hit=trace(aimOrig,aimDir,48,.22,true)
        const endPt=hit?.point?hit.point:aimOrig.clone().addScaledVector(aimDir,48)
        fx?.shot?.(origin,endPt,true)
        fx?.wave?.(endPt,8.5)
        fx?.flash?.(endPt,0xa68cff,2.4,.14)
        const dealt=damageArea(endPt,8.5,115*(od?1.35:1),aimDir,'shock',!hit?.enemy)
        if(dealt>0)addUltCharge(6.5)
        if(hit&&!hit.enemy)damageBuilding?.(endPt,7.2,aimDir,hit)
        cloakTime=2.2;ambushReady=true;onCloakChange?.(true)
        sound?.model51?.('emp_lance',mode)
        onShake?.(.16,.34)
        notify?.('EMP LANCE   /   2.2s Phase Cloak Active',1.0)
      }
    }else{
      hexBeamMesh.visible=false
      vortexGroup.visible=false
      if(ultWindup<=0)chestFlux.mesh.visible=false
      if(lmb)firePrimary(pos,eyePos,heading,fireRateMult,aimOrig,aimDir)
    }

    // Advance bolts & waves
    for(let i=bolts.length-1;i>=0;i--){
      const p=bolts[i]
      p.life-=dt
      const stepDist=p.vel.length()*dt
      stepVec.copy(p.vel).normalize()
      const nextPos=p.pos.clone().addScaledVector(p.vel,dt)
      const worldHit=trace(p.pos,stepVec,stepDist+.25,.18,true)
      const foeHit=findSegmentHostileHit(p.pos,nextPos,liveFoes,p.kind==='wave'?.95:.55)
      const hit=(foeHit&&(!worldHit||foeHit.distance<=worldHit.distance))?foeHit:worldHit
      if(hit||p.life<=0){
        const impact=hit?hit.point:p.pos
        if(hit){
          const hits=damageArea(impact,p.radius,p.dmg,stepVec,p.kind==='wave'?'sweep':'pulse',!hit.enemy)
          if(hits>0)addUltCharge(p.kind==='rail'?4.2:2.6)
          fx?.wave?.(impact,p.radius)
          fx?.hit?.(impact,hit.normal??new V(0,1,0),p.kind==='rail'?.9:.62)
          fx?.flash?.(impact,p.colorHex,p.kind==='rail'?2.1:1.5,.1)
          sound?.combat?.('hit')
        }
        boltPool.release(p)
        bolts.splice(i,1)
      }else{
        p.pos.copy(nextPos)
        p.mesh.position.copy(p.pos)
        wakeHalf.set(0,p.kind==='wave'?.16:.08,0)
        pulseWakes.push(p.lane,p.pos,wakeHalf,clock)
      }
    }

    // Advance Prime Singularity orbs (pull & implode!)
    for(let i=singularities.length-1;i>=0;i--){
      const s=singularities[i]
      s.life-=dt
      s.ringA.rotation.x+=dt*11;s.ringA.rotation.y+=dt*8
      s.ringB.rotation.y-=dt*12;s.ringB.rotation.z+=dt*9
      const stepDist=s.vel.length()*dt
      stepVec.copy(s.vel).normalize()
      fx?.pressure?.(s.origin,s.pos,0x9e7bff,.48,.92,0,clock*1.5,2,1.9)
      s.pullTick-=dt
      if(s.pullTick<=0){
        s.pullTick=.10
        damageArea(s.pos,9.5,42,stepVec,'shock',false)
        // Gravity pull toward singularity core
        for(const f of liveFoes){
          if(f?.pos&&Array.isArray(f.pos)){
            const dx=s.pos.x-f.pos[0],dy=s.pos.y-f.pos[1],dz=s.pos.z-f.pos[2]
            const d=Math.hypot(dx,dy,dz)
            if(d>1.2&&d<24){
              const pull=Math.min(2.2,6.5/Math.max(2,d))
              f.pos[0]+=dx/d*pull;f.pos[1]+=dy/d*pull*.4;f.pos[2]+=dz/d*pull
            }
          }
        }
      }
      const hit=trace(s.pos,stepVec,stepDist+.7,.6,true)
      if(hit||s.life<=0){
        const impact=hit?hit.point:s.pos
        damageArea(impact,26,480,stepVec,'slam',true)
        fx?.wave?.(impact,26)
        fx?.wave?.(impact,14)
        fx?.hit?.(impact,hit?.normal??new V(0,1,0),3.4)
        fx?.flash?.(impact,0xb799ff,5.4,.26)
        sound?.impact?.(true)
        onShake?.(.58,.96)
        scene.remove(s.mesh)
        singularities.splice(i,1)
      }else{
        s.pos.addScaledVector(s.vel,dt)
        s.mesh.position.copy(s.pos)
        wakeHalf.set(0,.36,0)
        pulseWakes.push(s.lane,s.pos,wakeHalf,clock)
      }
    }
    pulseWakes.commit(clock,fx?.detail??1)
  }

  function onKatanaSlash(pos,vel,heading){
    const od=overdriveTime>0
    if(vel&&heading)vel.addScaledVector(heading,od?16:11)
    const dirVec=(heading||new V(0,0,-1)).clone().normalize()
    const slashCenter=pos.clone().addScaledVector(dirVec,3.0)
    slashCenter.y+=1.2
    const hits=damageArea(slashCenter,od?7.2:5.6,od?134:96,dirVec,'sweep',false)
    spawnBolt({
      origin:slashCenter.clone(),directionVec:dirVec,kind:'wave',speed:64,radius:4.5,
      dmg:72*(od?1.35:1),colorHex:od?0x64ffea:0xffd166,life:1.15,scale:1.55,mat:od?matOverdrive:matSamurai,geo:waveGeo
    })
    fx?.wave?.(slashCenter,od?8.4:5.5)
    fx?.flash?.(slashCenter,od?0x64ffea:0xffd166,od?2.8:2.1,.13)
    sound?.model51?.('shot_samurai',mode)
    addUltCharge(hits>0?7:3)
    return hits
  }

  return {
    reset,update,onKill,absorbDamage,onKatanaSlash,
    cycleMode,setMode,
    triggerOverdrive,triggerDrones,triggerMissiles,triggerBeamPulse,triggerUltimate,firePrimary,
    allowsKey:code=>!MODEL51_BLOCKED_KEYS.has(code),
    poolStats:()=>boltPool.stats(),
    get mode(){return mode},
    get skinId(){return getModel51SkinForMode(mode)},
    get modeSpec(){return getModel51Mode(mode)},
    get energy(){return Math.ceil(energy)},
    get infiniteEnergy(){return overdriveTime>0},
    get overdriveTime(){return overdriveTime},
    get overdriveCD(){return overdriveCD},
    get overdrivePose(){return overdrivePose},
    get dronesTime(){return dronesTime},
    get dronesCD(){return dronesCD},
    get dronesPose(){return dronesPose},
    get missileCD(){return missileCD},
    get missilePose(){return missilePose},
    get pulsePose(){return pulsePose},
    get beamActive(){return beamActive},
    get ultCharge(){return ultCharge},
    get ultWindup(){return ultWindup},
    get ultReady(){return ultCharge>=100},
    get bonusHp(){return bonusHp},
    get cloaked(){return cloakTime>0},
    get stealthPose(){return cloakPose},
    stats:()=>({
      mode,skinId:getModel51SkinForMode(mode),energy:Math.ceil(energy),infiniteEnergy:overdriveTime>0,
      overdriveTime,overdriveCD,bonusHp,dronesTime,dronesCD,missileCD,
      ultCharge:Math.floor(ultCharge),beamActive,cloaked:cloakTime>0
    })
  }
}
