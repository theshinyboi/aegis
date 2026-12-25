import * as T from 'three'

const V=T.Vector3,clamp=T.MathUtils.clamp

// Dedicated Marvel Rivals Iron Man combat & flight system.
// Enforces ONLY Iron Man's authentic Marvel Rivals kit:
//   - LMB: Repulsor Blast (Nano Pulse Cannons: 1-2-Twin 3-shot cadence + 5m Spell Field AoE, shared 100 ammo)
//   - RMB / 1: Unibeam (28m high-DPS chest beam sharing 100 ammo, supercharged to 190 DPS in Armor Overdrive)
//   - Shift: Hyper-Velocity (swift forward flight state using rechargeable energy; infinite in Armor Overdrive)
//   - E: Armor Overdrive (10s supercharged state, 20s CD: +50 Bonus Health, infinite ammo & Hyper-Velocity,
//        +36% damage, flaring dorsal Chronovium wings, KO participation extends active duration)
//   - F / 2: Micro-Missile Barrage (8s CD: ONLY usable during Hyper-Velocity or Armor Overdrive)
//   - Q / Enter: Invincible Pulse Cannon ("MAXIMUM PULSE!" Ultimate projectile + dispersive wake + 26m blast)
export const RIVALS_BLOCKED_KEYS=new Set([
  'Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0',
  'KeyY','KeyX','KeyT','KeyI','KeyJ','KeyK'
])

export function createRivalsSystem({
  scene,hero,trace,fx,sound,notify,voice,missiles,
  damageArea,getHostiles,onShake
}){
  let ammo=100,reloadIdle=0,reloading=0
  let shotStep=0,shotCD=0
  let overdriveTime=0,overdriveCD=0,overdrivePose=0,bonusHp=0
  let missileTime=0,missileCD=0,missileShot=0,missileLeft=0,missilePose=0
  let ultCharge=100,ultWindup=0
  let unibeamTick=0,unibeamActive=false

  // Visual 3D meshes for Unibeam & Invincible Pulse Cannon ("MAXIMUM PULSE!")
  const beamGroup=new T.Group()
  beamGroup.visible=false
  const beamCoreMat=new T.MeshBasicMaterial({color:0xefffff,transparent:true,opacity:.95})
  const beamOuterMat=new T.MeshBasicMaterial({color:0x4ceeff,transparent:true,opacity:.48,blending:T.AdditiveBlending,depthWrite:false})
  const beamCore=new T.Mesh(new T.CylinderGeometry(.075,.095,1,12,1,true),beamCoreMat)
  const beamOuter=new T.Mesh(new T.CylinderGeometry(.21,.26,1,14,1,true),beamOuterMat)
  beamCore.rotation.x=beamOuter.rotation.x=Math.PI/2
  beamCore.position.z=beamOuter.position.z=-.5
  const lightningRing=new T.Mesh(
    new T.TorusGeometry(.34,.026,6,20),
    new T.MeshBasicMaterial({color:0x9dfbff,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false})
  )
  beamGroup.add(beamCore,beamOuter,lightningRing)
  scene.add(beamGroup)

  // Active Nano Pulse projectiles + Invincible Pulse Cannon Ultimate warheads
  const pulses=[]
  const pulseGeo=new T.SphereGeometry(.17,10,8)
  const pulseMat=new T.MeshBasicMaterial({color:0x7cf7ff})
  const pulseHaloGeo=new T.SphereGeometry(.34,10,8)
  const pulseHaloMat=new T.MeshBasicMaterial({color:0x38d9ff,transparent:true,opacity:.42,blending:T.AdditiveBlending,depthWrite:false})

  const ultWarheads=[]
  const ultGeo=new T.SphereGeometry(.72,16,12)
  const ultCoreMat=new T.MeshBasicMaterial({color:0xf4ffff})
  const ultShellMat=new T.MeshBasicMaterial({color:0x58f7d8,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false})

  const chargeOrb=new T.Group()
  chargeOrb.visible=false
  chargeOrb.add(
    new T.Mesh(new T.SphereGeometry(.38,14,10),ultCoreMat),
    new T.Mesh(new T.SphereGeometry(.68,14,10),ultShellMat)
  )
  scene.add(chargeOrb)

  const chestPos=new V(),palmA=new V(),palmB=new V(),aimPoint=new V(),dir=new V(),stepVec=new V()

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
    while(pulses.length){
      const p=pulses.pop()
      scene.remove(p.mesh)
    }
    while(ultWarheads.length){
      const w=ultWarheads.pop()
      scene.remove(w.mesh)
    }
    beamGroup.visible=false
    chargeOrb.visible=false
  }

  function reset(){
    ammo=100;reloadIdle=0;reloading=0
    shotStep=0;shotCD=0
    overdriveTime=0;overdriveCD=0;overdrivePose=0;bonusHp=0
    missileTime=0;missileCD=0;missileShot=0;missileLeft=0;missilePose=0
    ultCharge=100;ultWindup=0;unibeamTick=0;unibeamActive=false
    clearProjectiles()
  }

  function addUltCharge(amount){
    if(ultWindup>0)return
    ultCharge=clamp(ultCharge+amount,0,100)
  }

  // Marvel Rivals passive: participating in a KO extends active Armor Overdrive!
  function onKill(count=1){
    if(count<=0)return
    addUltCharge(12*count)
    if(overdriveTime>0){
      overdriveTime=Math.min(13.5,overdriveTime+2.4*count)
      notify?.(`Armor Overdrive   /   +${(2.4*count).toFixed(1)}s KO extension`,.9)
    }
  }

  function absorbDamage(amount){
    if(bonusHp<=0||amount<=0)return amount
    const soaked=Math.min(bonusHp,amount)
    bonusHp-=soaked
    return amount-soaked
  }

  function triggerOverdrive(){
    if(overdriveTime>0)return false
    if(overdriveCD>0){
      notify?.(`Armor Overdrive   /   ${overdriveCD.toFixed(1)}s`,.8)
      return false
    }
    overdriveTime=10
    overdriveCD=20
    bonusHp=50
    ammo=100;reloading=0
    sound?.impact?.(false)
    onShake?.(.18,.42)
    voice?.('Armor Overdrive engaged. Weapons and Hyper-Velocity supercharged.')
    notify?.('ARMOR OVERDRIVE   /   +50 Bonus Shield · Infinite Ammo · 190 DPS Unibeam',1.6)
    return true
  }

  function triggerMicroMissiles(hyperActive){
    if(!hyperActive&&overdriveTime<=0){
      notify?.('Micro-Missile Barrage   /   Requires Hyper-Velocity [Shift] or Armor Overdrive [E]',1.2)
      return false
    }
    if(missileCD>0){
      notify?.(`Micro-Missile Barrage   /   ${missileCD.toFixed(1)}s`,.8)
      return false
    }
    missileCD=8
    missileTime=.78
    missileLeft=10
    missileShot=0
    sound?.click?.()
    notify?.(overdriveTime>0?'Overdrive Micro-Missile Barrage!':'Micro-Missile Barrage!',1.0)
    return true
  }

  function triggerUltimate(){
    if(ultWindup>0)return false
    if(ultCharge<100){
      notify?.(`Invincible Pulse Cannon   /   ${Math.floor(ultCharge)}% charged`,.9)
      return false
    }
    ultCharge=0
    ultWindup=.56
    sound?.prime?.(0)
    onShake?.(.22,.5)
    voice?.('Maximum Pulse!',true)
    notify?.('INVINCIBLE PULSE CANNON   /   MAXIMUM PULSE!',1.6)
    return true
  }

  function manualReload(){
    if(overdriveTime>0||ammo>=100||reloading>0)return false
    reloading=1.1
    sound?.click?.()
    notify?.('Nano Core   /   Reloading...',.9)
    return true
  }

  function spawnNanoPulse(origin,directionVec,twin,overdrive){
    const g=new T.Group()
    const core=new T.Mesh(pulseGeo,pulseMat)
    const halo=new T.Mesh(pulseHaloGeo,pulseHaloMat)
    const scale=twin?(overdrive?1.55:1.32):(overdrive?1.2:1)
    g.scale.setScalar(scale)
    g.add(core,halo)
    g.position.copy(origin)
    scene.add(g)
    pulses.push({
      mesh:g,
      pos:origin.clone(),
      vel:directionVec.clone().multiplyScalar(twin?82:64),
      life:2.1,
      twin,
      overdrive
    })
  }

  function fireRepulsor(pos,eyePos,heading){
    if(shotCD>0||ultWindup>0)return false
    const od=overdriveTime>0
    if(!od){
      if(reloading>0)return false
      if(ammo<=0){manualReload();return false}
    }
    const twin=shotStep===2
    shotStep=(shotStep+1)%3
    shotCD=twin?.52:.34
    reloadIdle=0
    if(!od)ammo=Math.max(0,ammo-(twin?8:4))

    const hit=trace(eyePos,heading,240,0,true)
    aimPoint.copy(hit?hit.point:eyePos.clone().addScaledVector(heading,240))

    if(hero?.palms?.length>=2){
      hero.palms[0].getWorldPosition(palmA)
      hero.palms[1].getWorldPosition(palmB)
    }else{
      palmA.copy(eyePos);palmB.copy(eyePos)
    }

    if(twin){
      for(const p of [palmA,palmB]){
        dir.subVectors(aimPoint,p).normalize()
        spawnNanoPulse(p,dir,true,od)
      }
      sound?.shot?.(0);sound?.shot?.(1)
      onShake?.(.11,.22)
    }else{
      const p=shotStep===1?palmA:palmB
      dir.subVectors(aimPoint,p).normalize()
      spawnNanoPulse(p,dir,false,od)
      sound?.shot?.(shotStep%2)
      onShake?.(.055,.1)
    }
    return true
  }

  function launchInvinciblePulse(pos,eyePos,heading){
    const g=new T.Group()
    const core=new T.Mesh(ultGeo,ultCoreMat)
    const shell=new T.Mesh(new T.SphereGeometry(1.25,16,12),ultShellMat)
    const ring=new T.Mesh(new T.TorusGeometry(1.48,.07,8,28),beamOuterMat)
    g.add(core,shell,ring)
    const start=getChestOrigin(pos,heading).clone().addScaledVector(heading,.75)
    g.position.copy(start)
    scene.add(g)
    const hit=trace(eyePos,heading,420,0,true)
    aimPoint.copy(hit?hit.point:eyePos.clone().addScaledVector(heading,420))
    dir.subVectors(aimPoint,start).normalize()
    ultWarheads.push({
      mesh:g,ring,
      pos:start,
      vel:dir.clone().multiplyScalar(76),
      life:4.5,
      wakeTick:0
    })
    fx?.wave?.(start,8)
    sound?.impact?.(true)
    onShake?.(.36,.85)
  }

  function update({
    dt,active,pos,vel,eyePos,heading,lateral,
    lmb,rmb,unibeamKey,hyperActive,setPower,getPower
  }){
    if(!active){
      if(beamGroup.visible||chargeOrb.visible||pulses.length||ultWarheads.length)clearProjectiles()
      return
    }

    overdriveCD=Math.max(0,overdriveCD-dt)
    missileCD=Math.max(0,missileCD-dt)
    shotCD=Math.max(0,shotCD-dt)
    if(overdriveTime>0){
      overdriveTime=Math.max(0,overdriveTime-dt)
      setPower?.(1)
      if(overdriveTime===0)bonusHp=0
    }
    const od=overdriveTime>0
    overdrivePose+=(+(od?1:0)-overdrivePose)*(1-Math.exp(-dt*(od?12:6)))
    missileTime=Math.max(0,missileTime-dt)
    missilePose+=(+(missileTime>0?1:0)-missilePose)*(1-Math.exp(-dt*14))
    addUltCharge(dt*2.2)

    // Reload shared 100-ammo Nano Core after pausing fire
    if(!od){
      if(reloading>0){
        reloading=Math.max(0,reloading-dt)
        if(reloading===0){ammo=100;notify?.('Nano Core   /   100 / 100',.7)}
      }else if(!lmb&&!rmb&&!unibeamKey&&ammo<100){
        reloadIdle+=dt
        if(reloadIdle>1.05)ammo=Math.min(100,ammo+48*dt)
      }
    }

    // Ultimate windup ("MAXIMUM PULSE!")
    if(ultWindup>0){
      ultWindup=Math.max(0,ultWindup-dt)
      vel.multiplyScalar(Math.exp(-dt*7))
      const cOrigin=getChestOrigin(pos,heading)
      chargeOrb.visible=true
      chargeOrb.position.copy(cOrigin).addScaledVector(heading,.65)
      const s=.45+(1-ultWindup/.56)*.95
      chargeOrb.scale.setScalar(s)
      if(ultWindup===0){
        chargeOrb.visible=false
        launchInvinciblePulse(pos,eyePos,heading)
      }
    }else{
      chargeOrb.visible=false
    }

    // Micro-Missile Barrage volley (10 scattered homing/bombardment micro-missiles)
    if(missileLeft>0){
      missileShot-=dt
      if(missileShot<=0){
        missileShot=.058
        missileLeft--
        const side=missileLeft%2===0?1:-1
        const origin=getChestOrigin(pos,heading).clone()
          .addScaledVector(lateral,side*.34)
          .add(new V(0,.22,0))
        const foes=getHostiles?.()||[]
        let targetPt=null
        if(foes.length){
          const pick=foes[missileLeft%foes.length]
          targetPt=new V(pick.pos[0],pick.pos[1]+1.0,pick.pos[2])
        }else{
          const spreadYaw=(missileLeft-4.5)*.08
          const bombDir=heading.clone().addScaledVector(lateral,spreadYaw).add(new V(0,-.28,0)).normalize()
          const h=trace(origin,bombDir,130,0,true)
          targetPt=h?h.point.clone():origin.clone().addScaledVector(bombDir,85)
        }
        const launchDir=heading.clone().addScaledVector(lateral,side*.42).add(new V(0,.18,0)).normalize()
        missiles?.launch?.(origin,launchDir,targetPt,{speed:58,turnRate:11,blastRadius:od?6.8:5.4,damage:od?52:38})
        sound?.combat?.('salvo',side)
      }
    }

    // Unibeam (Secondary Fire RMB or Digit1) — 28m continuous high-DPS chest beam
    const wantUnibeam=(rmb||unibeamKey)&&ultWindup<=0&&(od||reloading<=0&&ammo>0)
    unibeamActive=wantUnibeam
    if(wantUnibeam){
      reloadIdle=0
      if(!od){
        ammo=Math.max(0,ammo-10*dt)
        if(ammo<=0)manualReload()
      }
      // Marvel Rivals Unibeam gently tempers aerial movement speed while channeling
      vel.x*=Math.exp(-dt*1.8);vel.z*=Math.exp(-dt*1.8)
      const origin=getChestOrigin(pos,heading)
      const maxRange=28.5
      const hit=trace(origin,heading,maxRange,.14,true)
      const len=hit?Math.max(.6,hit.distance):maxRange
      const endPt=hit?hit.point:origin.clone().addScaledVector(heading,len)

      beamGroup.visible=true
      beamGroup.position.copy(origin)
      beamGroup.lookAt(endPt)
      const thick=od?1.42:1.0
      beamCore.scale.set(thick,thick,len)
      beamOuter.scale.set(thick*(1+.14*Math.sin(performance.now()*.03)),thick*(1+.14*Math.cos(performance.now()*.03)),len)
      beamOuterMat.color.setHex(od?0x66ffea:0x44e8ff)
      lightningRing.visible=true
      lightningRing.position.z=-Math.min(len*.65,2.2+(performance.now()*.018)%Math.max(1,len-1))
      lightningRing.rotation.z+=dt*14
      lightningRing.scale.setScalar(od?1.38:.92)

      unibeamTick-=dt
      if(unibeamTick<=0){
        unibeamTick=.075
        // 140 DPS base -> 190+ DPS in Armor Overdrive
        const dps=od?192:140
        const dealt=damageArea(endPt,od?3.1:2.2,dps*.075,heading,'beam',true)
        // Also sweep intermediate point along the 28m piercing beam
        const midPt=origin.clone().addScaledVector(heading,len*.55)
        const dealtMid=damageArea(midPt,od?2.4:1.7,dps*.055,heading,'beam',false)
        if(dealt+dealtMid>0)addUltCharge(1.6)
        if(hit)fx?.hit?.(endPt,hit.normal??new V(0,1,0),.35)
      }
    }else{
      beamGroup.visible=false
      if(lmb)fireRepulsor(pos,eyePos,heading)
    }

    // Advance Repulsor Blast Nano Pulse projectiles (5m AoE Spell Field on impact!)
    for(let i=pulses.length-1;i>=0;i--){
      const p=pulses[i]
      p.life-=dt
      const stepDist=p.vel.length()*dt
      stepVec.copy(p.vel).normalize()
      const hit=trace(p.pos,stepVec,stepDist+.22,.18,true)
      if(hit||p.life<=0){
        const impact=hit?hit.point:p.pos
        if(hit){
          const mult=p.overdrive?1.36:1
          const totalDmg=(p.twin?115:85)*mult
          // 5m spherical Spell Field splash!
          const hits=damageArea(impact,5.0,totalDmg,stepVec,'pulse',true)
          if(hits>0)addUltCharge(p.twin?4.5:2.8)
          fx?.wave?.(impact,p.twin?5.4:4.2)
          fx?.hit?.(impact,hit.normal??new V(0,1,0),p.twin?.95:.6)
          sound?.combat?.('hit')
        }
        scene.remove(p.mesh)
        pulses.splice(i,1)
      }else{
        p.pos.addScaledVector(p.vel,dt)
        p.mesh.position.copy(p.pos)
      }
    }

    // Advance Invincible Pulse Cannon ("MAXIMUM PULSE!") Ultimate warhead
    for(let i=ultWarheads.length-1;i>=0;i--){
      const w=ultWarheads[i]
      w.life-=dt
      w.ring.rotation.x+=dt*9;w.ring.rotation.y+=dt*7
      const stepDist=w.vel.length()*dt
      stepVec.copy(w.vel).normalize()
      // Dispersive spell field damages enemies along flight path
      w.wakeTick-=dt
      if(w.wakeTick<=0){
        w.wakeTick=.09
        damageArea(w.pos,7.5,38,stepVec,'shock',false)
      }
      const hit=trace(w.pos,stepVec,stepDist+.65,.55,true)
      if(hit||w.life<=0){
        const impact=hit?hit.point:w.pos
        // Catastrophic 26m Ultimate detonation!
        damageArea(impact,26,460,stepVec,'slam',true)
        fx?.wave?.(impact,26)
        fx?.hit?.(impact,new V(0,1,0),3.2)
        sound?.impact?.(true)
        onShake?.(.55,.95)
        scene.remove(w.mesh)
        ultWarheads.splice(i,1)
      }else{
        w.pos.addScaledVector(w.vel,dt)
        w.mesh.position.copy(w.pos)
      }
    }
  }

  return {
    reset,update,onKill,absorbDamage,
    triggerOverdrive,triggerMicroMissiles,triggerUltimate,manualReload,fireRepulsor,
    allowsKey:code=>!RIVALS_BLOCKED_KEYS.has(code),
    get ammo(){return Math.ceil(ammo)},
    get infiniteAmmo(){return overdriveTime>0},
    get reloading(){return reloading>0},
    get overdriveTime(){return overdriveTime},
    get overdriveCD(){return overdriveCD},
    get overdrivePose(){return overdrivePose},
    get missileCD(){return missileCD},
    get missilePose(){return missilePose},
    get ultCharge(){return ultCharge},
    get ultReady(){return ultCharge>=100},
    get bonusHp(){return bonusHp},
    get unibeamActive(){return unibeamActive},
    stats:()=>({
      ammo:Math.ceil(ammo),infiniteAmmo:overdriveTime>0,overdriveTime,overdriveCD,
      bonusHp,missileCD,ultCharge:Math.floor(ultCharge),unibeamActive
    })
  }
}
