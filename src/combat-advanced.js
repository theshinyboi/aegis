import * as T from 'three'
import {SKILL_TARGET_LOCK_RANGE} from './target-lock.js'

const {PI,sin,cos,abs,min,max,hypot,exp}=Math
const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v))
const V=T.Vector3

// ── Pure testable calculators for Combat (1–10) & Flight Physics (11–20) ─────

export const PARRY_WINDOW_SEC=0.22
export const MACH_SHATTER_SPEED=52
export const HYDRO_SKIM_SPEED=45
export const HYDRO_SKIM_ALT=2.0
export const STRATOSPHERE_ALT=400
export const VERONICA_RING_ALT=420
export const BOSS_FINISHER_HP_RATIO=0.12

export function evaluateParryWindow(guardAgeSec,windowSec=PARRY_WINDOW_SEC){
  if(guardAgeSec<0||guardAgeSec>windowSec)return {parried:false,powerRestore:0,reflectMult:0}
  return {parried:true,powerRestore:0.10,reflectMult:1.65}
}

export function computeCraterScaling(terminalSpeed,baseRadius=14,baseDmg=110){
  const spd=max(10,abs(terminalSpeed||0))
  const factor=clamp(spd/52,0.55,2.45)
  return {
    factor,
    radius:baseRadius*factor,
    damage:baseDmg*factor,
    carTossForce:18+spd*0.62,
    decalScale:0.65+factor*1.15
  }
}

export function computeWindTunnelBonus({leftDist=99,rightDist=99,speed=0,altitude=0}={}){
  const inCanyon=leftDist<18&&rightDist<18&&speed>20&&altitude>8&&altitude<210
  if(!inCanyon)return {active:false,rechargeBonus:0,updraft:0,turbulence:0}
  const tightness=clamp(1-(min(leftDist,rightDist)/18),0.15,1)
  return {
    active:true,
    rechargeBonus:0.15,
    updraft:3.4*tightness,
    turbulence:1.8*tightness
  }
}

export function computeHydroSkim({isWater=false,heightAboveWater=99,speed=0,combo=1}={}){
  const active=!!isWater&&heightAboveWater<=HYDRO_SKIM_ALT&&heightAboveWater>=-0.3&&speed>=HYDRO_SKIM_SPEED
  return {
    active,
    nextCombo:active?min(8,combo+1):1,
    sprayIntensity:active?clamp((speed-HYDRO_SKIM_SPEED)/35,0.35,1):0
  }
}

export function computeCobraAirbrake({pitch=0,speed=0,elapsed=0,duration=0.85}={}){
  const u=clamp(elapsed/duration)
  const flareAngle=(75*PI/180)*sin(PI*min(1,u*1.15))
  const dragMult=1+4.8*(1-u*0.35)
  const bledSpeed=speed*exp(-dragMult*0.016)
  return {flareAngle,dragMult,bledSpeed,done:elapsed>=duration}
}

export function computeStratospherePhysics(altitude,thrustersActive){
  if(altitude<STRATOSPHERE_ALT){
    return {zeroG:false,gravityScale:1,dragScale:1,reentryPlasma:0}
  }
  const t=clamp((altitude-STRATOSPHERE_ALT)/90,0,1)
  return {
    zeroG:true,
    gravityScale:1-0.84*t,
    dragScale:1-0.9*t,
    spinRate:thrustersActive?0:1.35*t,
    reentryPlasma:0
  }
}

export function computeReentryPlasma(altitude,verticalSpeed){
  if(verticalSpeed>-36||altitude<95)return 0
  const spdTerm=clamp((-verticalSpeed-36)/54,0,1)
  const altTerm=clamp((altitude-95)/240,0.2,1)
  return clamp(spdTerm*altTerm,0,1)
}

export function isBossFinisherReady(boss){
  if(!boss||!boss.maxHp||boss.hp<=0)return false
  return (boss.hp/boss.maxHp)<=BOSS_FINISHER_HP_RATIO
}

export function evaluateBackblast({firing=false,boosting=false,aimDotForward=1}={}){
  if(!firing||!boosting||aimDotForward>-0.35)return {triggered:false,speedKick:0}
  return {triggered:true,speedKick:16.5}
}

export function selectPrecisionPad(pos,pads){
  let best=null,bestDist=Infinity
  for(const pad of pads){
    const dx=pos.x-pad.x,dz=pos.z-pad.z,dy=pos.y-pad.y
    const horiz=hypot(dx,dz)
    if(horiz<=(pad.radius||18)&&dy>=-2&&dy<=38&&horiz<bestDist){
      bestDist=horiz
      best={...pad,horiz,dy}
    }
  }
  return best
}

// ── Bridge-Cable & Pier Arch Threading Gates (Item 19) ──────────────────────
const THREAD_GATES=[
  {id:'bridge_cable_n',label:'BRIDGE CABLE THREAD',x:-320,y:26,z:-420,r:14},
  {id:'bridge_cable_s',label:'BRIDGE CABLE THREAD',x:-320,y:26,z:-260,r:14},
  {id:'pier_arch_e',   label:'PIER ARCH THREAD',   x:310, y:10,z:-120,r:13},
  {id:'pier_arch_w',   label:'PIER ARCH THREAD',   x:240, y:10,z:-240,r:13},
  {id:'stark_portal',  label:'TOWER ARCH THREAD',  x:0,   y:88,z:20,  r:16},
  {id:'meridian_deck', label:'CARRIER ARCH THREAD',x:520, y:48,z:-760,r:18}
]

// ── Main 3D Runtime System ──────────────────────────────────────────────────
export function createAdvancedCombatFlight(scene,{
  hero,camera,fx,sound,notify,trace,land,blocks,city,bosses,
  getHostiles,damageAll,damageArea,onStuntScore,onStunt,onPowerChange,onHeal
}={}){
  const doDamage=damageAll||damageArea
  const doStunt=(pts,label)=>{onStuntScore?.(pts,label);onStunt?.(label,pts)}
  const root=new T.Group()
  root.name='AdvancedCombatFlightFX'
  scene.add(root)

  // Reusable scratch vectors (zero per-frame allocations)
  const _v1=new V(),_v2=new V(),_v3=new V()

  // ── 1. Procedural 3D Crater Decals Pool (Items 2 & 8) ────────────────────
  const craters=[]
  const craterGeo=new T.RingGeometry(0.45,3.6,20,2).rotateX(-PI/2)
  const craterCoreGeo=new T.CircleGeometry(1.1,16).rotateX(-PI/2)
  const crackGeo=new T.PlaneGeometry(0.14,3.4).rotateX(-PI/2)
  const craterMat=new T.MeshStandardMaterial({
    color:0x1b1d22,roughness:0.92,metalness:0.08,transparent:true,opacity:0.88,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
  })
  const scorchMat=new T.MeshBasicMaterial({
    color:0xff7b34,transparent:true,opacity:0.75,blending:T.AdditiveBlending,depthWrite:false
  })
  function spawnCrater(pos,scale=1){
    const g=new T.Group()
    const base=new T.Mesh(craterGeo,craterMat.clone())
    const core=new T.Mesh(craterCoreGeo,scorchMat.clone())
    core.position.y=0.015
    g.add(base,core)
    for(let i=0;i<7;i++){
      const ang=(i/7)*PI*2+(i%2)*0.22
      const crack=new T.Mesh(crackGeo,craterMat.clone())
      crack.rotation.y=ang
      crack.position.set(sin(ang)*1.8,0.01,cos(ang)*1.8)
      g.add(crack)
    }
    g.position.set(pos.x,pos.y+0.04,pos.z)
    g.scale.setScalar(scale)
    root.add(g)
    craters.push({group:g,core,age:0,maxAge:18})
    if(craters.length>14){
      const old=craters.shift()
      root.remove(old.group)
    }
  }

  // ── 2. Wrist-Ring Repulsor Overcharge Condensation Mesh (Item 5) ─────────
  const chargeRingMat=new T.MeshBasicMaterial({
    color:0x7beeff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide
  })
  const chargeRing=new T.Group()
  const outerRing=new T.Mesh(new T.TorusGeometry(0.24,0.022,8,24),chargeRingMat)
  const innerRing=new T.Mesh(new T.TorusGeometry(0.12,0.016,8,18),chargeRingMat)
  const chargeOrb=new T.Mesh(new T.SphereGeometry(0.085,12,10),chargeRingMat)
  chargeRing.add(outerRing,innerRing,chargeOrb)
  chargeRing.visible=false
  root.add(chargeRing)

  // ── 3. Backblast Smoke-Ring Torus Pool (Item 9) ──────────────────────────
  const smokeRings=[]
  const smokeRingGeo=new T.TorusGeometry(0.65,0.14,8,22)
  function spawnSmokeRing(origin,dir,color=0x8ee8ff){
    const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:0.72,depthWrite:false})
    const m=new T.Mesh(smokeRingGeo,mat)
    m.position.copy(origin)
    m.quaternion.setFromUnitVectors(new V(0,0,1),dir)
    root.add(m)
    smokeRings.push({mesh:m,mat,age:0,dir:dir.clone()})
  }

  // ── 4. Water-Skimming V-Wake Hydrofoil Spray Ribbon (Item 12) ────────────
  const wakeMax=26
  const wakeDrops=[]
  const wakeGeo=new T.ConeGeometry(0.45,1.8,6)
  const wakeMat=new T.MeshBasicMaterial({color:0xe8f8ff,transparent:true,opacity:0.62,depthWrite:false})
  function spawnHydroSpray(pos,yaw,intensity){
    for(const s of [-1,1]){
      const m=new T.Mesh(wakeGeo,wakeMat.clone())
      const latX=cos(yaw)*s*1.2,latZ=-sin(yaw)*s*1.2
      m.position.set(pos.x+latX,pos.y+0.3,pos.z+latZ)
      m.rotation.set(0,yaw,s*0.55)
      m.scale.set(0.6+intensity*0.8,0.8+intensity*1.4,0.6+intensity*0.8)
      root.add(m)
      wakeDrops.push({mesh:m,vx:latX*4.5,vy:3.2+intensity*2.8,vz:latZ*4.5,age:0,maxAge:0.75})
      if(wakeDrops.length>wakeMax*2){
        const old=wakeDrops.shift()
        root.remove(old.mesh)
      }
    }
  }

  // ── 5. Sub-Orbital Veronica 420m Recharge Ring (Item 18) ─────────────────
  const satRing=new T.Group()
  satRing.name='VeronicaOrbitalSlingshotRing'
  satRing.position.set(0,VERONICA_RING_ALT,-60)
  const ringMat=new T.MeshStandardMaterial({color:0x36475a,metalness:0.86,roughness:0.25})
  const ringGlowMat=new T.MeshBasicMaterial({color:0x66f0ff,transparent:true,opacity:0.88,toneMapped:false})
  const mainTorus=new T.Mesh(new T.TorusGeometry(16,0.75,12,48),ringMat)
  mainTorus.rotation.x=PI/2
  const innerGlow=new T.Mesh(new T.TorusGeometry(15.1,0.32,10,48),ringGlowMat)
  innerGlow.rotation.x=PI/2
  satRing.add(mainTorus,innerGlow)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    const fin=new T.Mesh(new T.BoxGeometry(1.4,3.4,2.8),ringMat)
    fin.position.set(cos(a)*16.8,0,sin(a)*16.8)
    fin.rotation.y=-a
    satRing.add(fin)
  }
  root.add(satRing)

  // ── 6. High-altitude re-entry thermal cone removed (keep light wind only) ──

  // ── 7. Curved Homing Micro-Missiles Pool (Item 6) ────────────────────────
  const paintedMissiles=[]
  const missileGeo=new T.ConeGeometry(0.11,0.68,8).rotateX(PI/2)
  const missileMat=new T.MeshStandardMaterial({color:0xf2f4f8,metalness:0.8,roughness:0.22,emissive:0xff6a24,emissiveIntensity:0.8})

  // ── 8. HUD Elements: Diamond Paint Brackets, Finisher Prompt, Shimmer Callout
  let hudLayer=null,finisherEl=null,shimmerEl=null,paintLayer=null
  function ensureHud(){
    if(hudLayer||typeof document==='undefined')return
    const host=document.getElementById('hud')||document.body
    hudLayer=document.createElement('div')
    hudLayer.id='advCombatHud'
    hudLayer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:34;font-family:Type,"JetBrains Mono",monospace;'
    paintLayer=document.createElement('div')
    paintLayer.style.cssText='position:absolute;inset:0;pointer-events:none;'
    finisherEl=document.createElement('div')
    finisherEl.hidden=true
    finisherEl.style.cssText='position:absolute;left:50%;top:36%;transform:translate(-50%,-50%);padding:10px 20px;border:2px solid #ffbe3b;background:rgba(12,18,30,.9);color:#fff2cc;font-weight:900;font-size:14px;letter-spacing:.14em;text-transform:uppercase;box-shadow:0 0 28px rgba(255,190,59,.45);'
    finisherEl.textContent='FINISHER READY   /   PRESS [TAB + J]'
    shimmerEl=document.createElement('div')
    shimmerEl.hidden=true
    shimmerEl.style.cssText='position:absolute;left:50%;top:22%;transform:translate(-50%,-50%);padding:7px 18px;border-bottom:2px solid #66f0ff;background:linear-gradient(90deg,transparent,rgba(8,22,38,.88),transparent);color:#bff7ff;font-weight:900;font-size:15px;letter-spacing:.18em;text-transform:uppercase;text-shadow:0 0 14px #55e8ff;'
    hudLayer.append(paintLayer,finisherEl,shimmerEl)
    host.appendChild(hudLayer)
  }

  // ── Runtime State ────────────────────────────────────────────────────────
  const state={
    hoverStrafe:false,
    overchargeTime:0,
    overchargeReady:false,
    guardActiveTimer:0,
    lastParryAge:99,
    paintingMissiles:false,
    paintedTargets:[],
    paintTick:0,
    cobraTimer:0,
    hydroCombo:1,
    hydroTimer:0,
    hydroSprayCD:0,
    windTunnelActive:false,
    windRechargeBonus:0,
    shatterCD:0,
    satBoostCD:0,
    finisherActive:false,
    finisherTimer:0,
    finisherBoss:null,
    shimmerTimer:0,
    stuntScore:0,
    needleStreak:0,
    gateCooldowns:new Map(),
    precisionAssistActive:false,
    precisionPadLabel:'',
    zeroG:false,
    reentryPlasma:0,
    meteorLungeTimer:0
  }

  function showShimmer(text,sec=2.1){
    ensureHud()
    if(!shimmerEl)return
    shimmerEl.textContent=text
    shimmerEl.hidden=false
    state.shimmerTimer=sec
  }

  // ── Item 2: Airborne Lock-On Meteor Punch ────────────────────────────────
  function tryMeteorPunch({pos,vel,lockedTarget,kit,meleeMult=1}){
    if(!lockedTarget||!lockedTarget.pos)return false
    _v1.copy(lockedTarget.pos).sub(pos)
    const dist=_v1.length()
    if(dist>115||dist<1.5)return false
    _v1.divideScalar(dist)
    // Supersonic jet-boosted lunge directly into target
    const snapPos=lockedTarget.pos.clone().addScaledVector(_v1,-2.2)
    pos.lerp(snapPos,0.78)
    vel.copy(_v1).multiplyScalar(68)
    state.meteorLungeTimer=0.35
    const slamPt=lockedTarget.pos.clone()
    const dmg=92*(kit?.damage||1)*meleeMult
    damageAll?.(slamPt,9.5,dmg,_v1,'slam',true)
    const groundY=land?.ground?.(slamPt.x,slamPt.z)??0
    spawnCrater(new V(slamPt.x,min(slamPt.y,groundY+0.2),slamPt.z),1.25)
    fx?.wave?.(slamPt,11)
    fx?.hit?.(slamPt,new V(0,1,0),1.8)
    sound?.sonicBoom?.()
    notify?.('METEOR PUNCH   /   Supersonic Lock-On Slam!',1.2)
    onStuntScore?.(250,'METEOR PUNCH')
    return true
  }

  // ── Item 4: Cinematic Low-HP Boss Finisher (<12% HP, Tab + J) ────────────
  function tryBossFinisher({pos,vel,kit}){
    const b=bosses?.current
    if(!isBossFinisherReady(b)||state.finisherActive)return false
    state.finisherActive=true
    state.finisherTimer=1.65
    state.finisherBoss=b
    // Launch uppercut close-in
    pos.set(b.pos.x,b.pos.y+1.2,b.pos.z+2.6)
    vel.set(0,18,0)
    fx?.wave?.(b.pos.clone().setY(b.pos.y+1.6),14)
    fx?.flash?.(b.pos.clone().setY(b.pos.y+2.2),kit?.color||0x66f0ff,3.4,0.22)
    sound?.impact?.(true)
    showShimmer('CINEMATIC FINISHER   /   UNIBEAM EXECUTION',1.8)
    return true
  }

  // ── Item 5: Directional Repulsor Overcharge ──────────────────────────────
  function releaseOvercharge({origin,dir,kit,powerMult=1}){
    if(!state.overchargeReady)return false
    const charge=clamp((state.overchargeTime-0.32)/0.65,0.4,1)
    state.overchargeTime=0
    state.overchargeReady=false
    chargeRing.visible=false
    const hit=trace?.(origin,dir,320,0.35,true)
    const end=hit?.point||origin.clone().addScaledVector(dir,260)
    fx?.shot?.(origin,end,true)
    fx?.wave?.(end,8+charge*7)
    fx?.hit?.(end,hit?.normal||dir.clone().negate(),1.8+charge)
    const dmg=(68+charge*64)*(kit?.damage||1)*powerMult
    damageAll?.(end,7.5+charge*4,dmg,dir,'shock',true)
    if(hit?.building&&blocks?.damage){
      blocks.damage(end,6.5+charge*5,dir,hit,true)
    }
    spawnSmokeRing(origin.clone().addScaledVector(dir,1.2),dir,kit?.color||0x7beeff)
    sound?.sonicBoom?.()
    notify?.('REPULSOR OVERCHARGE   /   Concussive Blast!',1.1)
    return true
  }

  // ── Item 6: Multi-Target Painted Micro-Missile Lock ──────────────────────
  function updateMissilePaint(dt,holding,{camPos,camDir,cap=6,kit}){
    ensureHud()
    if(holding){
      state.paintingMissiles=true
      state.paintTick-=dt
      if(state.paintTick<=0&&state.paintedTargets.length<cap){
        state.paintTick=0.14
        const list=getHostiles?.()||[]
        let best=null,bestDot=0.78
        for(const h of list){
          const hp=Array.isArray(h.pos)?new V(h.pos[0],h.pos[1]+1.1,h.pos[2]):h.pos
          if(!hp)continue
          const id=h.id||`${Math.round(hp.x)}_${Math.round(hp.z)}`
          if(state.paintedTargets.some(t=>t.id===id))continue
          const dist=camPos.distanceTo(hp)
          if(dist<2||dist>SKILL_TARGET_LOCK_RANGE)continue
          const dot=_v1.copy(hp).sub(camPos).divideScalar(dist).dot(camDir)
          if(dot>bestDot){bestDot=dot;best={id,pos:hp.clone(),label:(h.type||'TARGET').toUpperCase(),isBoss:!!h.isBoss}}
        }
        if(best){
          state.paintedTargets.push(best)
          sound?.lockChime?.()
        }
      }
      // Render diamond lock brackets on HUD
      if(paintLayer&&camera){
        let html=''
        for(let i=0;i<state.paintedTargets.length;i++){
          const t=state.paintedTargets[i]
          _v2.copy(t.pos).project(camera)
          if(_v2.z>1)continue
          const sx=(_v2.x*0.5+0.5)*innerWidth
          const sy=(-_v2.y*0.5+0.5)*innerHeight
          html+=`<div style="position:absolute;left:${sx.toFixed(1)}px;top:${sy.toFixed(1)}px;transform:translate(-50%,-50%) rotate(45deg);width:26px;height:26px;border:2px solid #ffbe3b;box-shadow:0 0 10px rgba(255,190,59,.75);"></div>
          <div style="position:absolute;left:${sx.toFixed(1)}px;top:${(sy-24).toFixed(1)}px;transform:translate(-50%,-50%);font-size:9px;font-weight:800;color:#ffe699;text-shadow:0 1px 3px #000;">LOCK 0${i+1}</div>`
        }
        paintLayer.innerHTML=html
      }
      return 0
    }else if(state.paintingMissiles){
      state.paintingMissiles=false
      if(paintLayer)paintLayer.innerHTML=''
      const targets=state.paintedTargets.splice(0)
      if(!targets.length)return 0
      const launchFrom=hero?.root?.position?hero.root.position.clone().add(new V(0,1.55,0)):camPos.clone()
      for(let i=0;i<targets.length;i++){
        const tgt=targets[i]
        const mesh=new T.Mesh(missileGeo,missileMat.clone())
        const side=i%2?1:-1
        const start=launchFrom.clone().add(new V(side*0.45,0.2+i*0.06,0))
        const mid=start.clone().lerp(tgt.pos,0.45).add(new V(side*(5+i*1.8),4+i*1.1,0))
        mesh.position.copy(start)
        root.add(mesh)
        paintedMissiles.push({mesh,start,mid,end:tgt.pos.clone(),t:0,dur:clamp(start.distanceTo(tgt.pos)/92,0.35,1.5),dmg:42*(kit?.damage||1),color:kit?.color||0xffbe3b})
      }
      sound?.combat?.('orb')
      notify?.(`MICRO-MISSILE SALVO   /   ${targets.length} PAINTED LOCKS LAUNCHED!`,1.3)
      return targets.length
    }
    return 0
  }

  // ── Item 7: Mid-Air Parry & Shock-Counter ────────────────────────────────
  function registerGuardPress(){
    state.guardActiveTimer=PARRY_WINDOW_SEC
  }
  function checkIncomingParry(origin,attackerPos,damageAmt,kit){
    if(state.guardActiveTimer<=0)return {parried:false}
    const res=evaluateParryWindow(PARRY_WINDOW_SEC-state.guardActiveTimer)
    if(!res.parried)return {parried:false}
    state.guardActiveTimer=0
    state.lastParryAge=0
    onPowerChange?.(res.powerRestore)
    fx?.wave?.(origin,8.5)
    fx?.flash?.(origin,0x66f0ff,2.8,0.16)
    if(attackerPos){
      fx?.shot?.(origin,attackerPos,true)
      damageAll?.(attackerPos,4.2,damageAmt*res.reflectMult*(kit?.damage||1),attackerPos.clone().sub(origin).normalize(),'parry',true)
    }
    sound?.combat?.('absorb')
    showShimmer('SHOCK-COUNTER PARRY   /   +10% ARC POWER',1.4)
    onStuntScore?.(180,'SHOCK PARRY')
    return res
  }

  // ── Item 8: Ground-Pound Crater Scaling ──────────────────────────────────
  function triggerScaledGroundPound({pos,terminalSpeed,kit,meleeMult=1}){
    const scaled=computeCraterScaling(terminalSpeed,14*(kit?.damage||1)*meleeMult,110*(kit?.damage||1)*meleeMult)
    spawnCrater(pos,scaled.decalScale)
    city?.gust?.(pos,scaled.radius*1.35)
    return scaled
  }

  // ── Item 9: Repulsor Flight-Assist Backblast ─────────────────────────────
  function checkBackblast({pos,vel,heading,aimDir,firing,boosting,kit}){
    const dot=aimDir.dot(heading)
    const res=evaluateBackblast({firing,boosting,aimDotForward:dot})
    if(!res.triggered)return false
    vel.addScaledVector(heading,res.speedKick)
    spawnSmokeRing(pos.clone().add(new V(0,1.1,0)),aimDir.clone().negate(),kit?.color||0x7beeff)
    fx?.flash?.(pos.clone().add(new V(0,1.1,0)),kit?.color||0x7beeff,1.9,0.11)
    notify?.('REPULSOR BACKBLAST   /   Speed Kick!',0.85)
    return true
  }

  // ── Item 13: Manual Cobra Airbrake Flip ──────────────────────────────────
  function triggerCobraAirbrake(){
    if(state.cobraTimer>0)return false
    state.cobraTimer=0.85
    sound?.trick?.('drift')
    showShimmer('COBRA AIRBRAKE FLIP',1.1)
    onStuntScore?.(140,'COBRA FLIP')
    return true
  }

  let paintActive=false,paintCap=6,paintTargets=[]
  function startMissilePaint(cap=6){
    paintActive=true
    paintCap=clamp(cap|0,2,9)
    paintTargets=[]
  }
  function releaseMissilePaint(){
    paintActive=false
    const out=paintTargets.map(t=>t.pos.clone())
    paintTargets=[]
    if(paintLayer)paintLayer.innerHTML=''
    return out
  }
  function tryReflect(origin,dir,amt=14){
    if(state.guardActiveTimer<=0)return false
    const atkPos=origin&&dir?origin.clone().addScaledVector(dir,-22):null
    return !!checkIncomingParry(origin,atkPos,amt).parried
  }
  function triggerMeteorPunch(pos,vel,lockedPos,dmg=65){
    if(!lockedPos)return false
    return tryMeteorPunch({pos,vel,lockedTarget:{pos:lockedPos},kit:{damage:Math.max(1,dmg/55)}})
  }

  // ── Per-Frame Update ─────────────────────────────────────────────────────
  function update(arg1,arg2,arg3){
    let dt,time,opts
    if(arg1&&typeof arg1==='object'){
      opts=arg1;dt=opts.dt??0.016;time=opts.time??0
    }else{
      dt=arg1;time=arg2;opts=arg3||{}
    }
    const {
      pos,vel,yaw=0,pitch=0,flying=false,diving=false,
      kit,power=1,activeMap='city',lockedTarget,onSatBoost,onCobraPitch
    }=opts
    const heading=opts.heading||new V(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
    const lateral=opts.lateral||new V(cos(yaw),0,-sin(yaw))
    const burning=!!(opts.burning??opts.boosting)
    const rmb=!!(opts.rmb??opts.aiming)
    const lmb=!!opts.lmb
    const precisionPads=opts.precisionPads||opts.landingPads||[]
    const pressed=opts.pressed||((...codes)=>{
      if(codes.includes('KeyW')&&opts.holdingW)return true
      if(codes.includes('KeyS')&&opts.holdingS)return true
      if(codes.includes('KeyC')&&opts.holdingC)return true
      if((codes.includes('ShiftLeft')||codes.includes('ShiftRight'))&&opts.holdingShift)return true
      if((codes.includes('AltLeft')||codes.includes('AltRight'))&&opts.holdingAlt)return true
      return false
    })
    let satBoostTriggered=false
    let windowShatterTriggered=false
    ensureHud()
    if(paintActive&&opts.camera){
      const cands=(getHostiles?.()||[]).slice(0,paintCap*3)
      for(const h of cands){
        if(paintTargets.length>=paintCap)break
        const hp=h.pos?.isVector3?h.pos:Array.isArray(h.pos)?new V(h.pos[0],h.pos[1],h.pos[2]):null
        if(hp&&(!pos||pos.distanceTo(hp)<=SKILL_TARGET_LOCK_RANGE)&&!paintTargets.some(p=>p.pos.distanceToSquared(hp)<4)){
          paintTargets.push({pos:hp.clone()})
          sound?.click?.()
        }
      }
      if(paintLayer){
        const w=window.innerWidth||1280,h=window.innerHeight||720
        let html=''
        for(let i=0;i<paintTargets.length;i++){
          _v1.copy(paintTargets[i].pos).project(opts.camera)
          if(_v1.z>1)continue
          const sx=(_v1.x*.5+.5)*w,sy=(-_v1.y*.5+.5)*h
          html+=`<div style="position:absolute;left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px;width:24px;height:24px;margin:-12px 0 0 -12px;border:2px solid #ffbe3b;transform:rotate(45deg);box-shadow:0 0 12px rgba(255,190,59,.75);"></div>`
        }
        paintLayer.innerHTML=html
      }
    }
    state.guardActiveTimer=max(0,state.guardActiveTimer-dt)
    state.lastParryAge+=dt
    state.shatterCD=max(0,state.shatterCD-dt)
    state.satBoostCD=max(0,state.satBoostCD-dt)
    state.hydroSprayCD=max(0,state.hydroSprayCD-dt)
    state.meteorLungeTimer=max(0,state.meteorLungeTimer-dt)

    if(state.shimmerTimer>0){
      state.shimmerTimer=max(0,state.shimmerTimer-dt)
      if(state.shimmerTimer<=0&&shimmerEl)shimmerEl.hidden=true
    }

    // Update boss finisher prompt (<12% HP)
    const b=bosses?.current
    if(finisherEl){
      finisherEl.hidden=!isBossFinisherReady(b)||state.finisherActive
    }

    // Active Cinematic Boss Finisher execution (Item 4)
    if(state.finisherActive){
      state.finisherTimer-=dt
      if(state.finisherBoss&&state.finisherTimer<=0.75&&state.finisherTimer+dt>0.75){
        const bp=state.finisherBoss.pos.clone().setY(state.finisherBoss.pos.y+1.8)
        fx?.shot?.(pos.clone().setY(pos.y+1.3),bp,true)
        fx?.wave?.(bp,24)
        fx?.hit?.(bp,new V(0,1,0),2.6)
        sound?.thunderclap?.()
        bosses?.hurtBoss?.(99999)
      }
      if(state.finisherTimer<=0){
        state.finisherActive=false
        state.finisherBoss=null
      }
    }

    // Item 1: Hover-Strafe Gunship Stance
    state.hoverStrafe=!!(flying&&!diving&&(rmb||lockedTarget))
    if(state.hoverStrafe&&vel){
      const sideInput=(+pressed?.('KeyD')-+pressed?.('KeyA'))
      const fwdInput=(+pressed?.('KeyW')-+pressed?.('KeyS'))
      if(sideInput!==0){
        vel.addScaledVector(lateral,sideInput*34*dt)
      }
      if(fwdInput===0){
        vel.x*=exp(-4.2*dt);vel.z*=exp(-4.2*dt)
      }
      vel.y*=exp(-5.0*dt)
    }

    // Item 5: Wrist-ring condensation visual when holding LMB
    if(lmb&&!rmb&&hero?.palms?.[0]){
      state.overchargeTime+=dt
      state.overchargeReady=state.overchargeTime>=0.38
      if(state.overchargeTime>0.16){
        const u=clamp((state.overchargeTime-0.16)/0.55,0,1)
        chargeRing.visible=true
        hero.palms[0].getWorldPosition(chargeRing.position)
        chargeRing.lookAt(camera.position)
        outerRing.scale.setScalar(1.35-0.65*u)
        innerRing.rotation.z+=dt*9
        chargeOrb.scale.setScalar(0.5+0.9*u)
        chargeRingMat.color.setHex(kit?.color||0x7beeff)
        chargeRingMat.opacity=0.25+0.72*u
      }
    }else if(!lmb&&state.overchargeTime>0){
      if(state.overchargeReady){
        const origin=hero?.palms?.[0]?hero.palms[0].getWorldPosition(new V()):pos.clone().add(new V(0,1.4,0))
        const dir=camera.getWorldDirection(new V()).normalize()
        releaseOvercharge({origin,dir,kit})
      }
      state.overchargeTime=0
      state.overchargeReady=false
      chargeRing.visible=false
    }

    // Item 11: Wind-Tunnel Building Wake & Drafts + Item 14: Supersonic Glass Shatter
    const speed=vel?vel.length():0
    state.windTunnelActive=false
    state.windRechargeBonus=0
    if(flying&&activeMap==='city'&&blocks?.ray&&speed>18){
      _v1.copy(pos).y+=1.2
      const hitL=blocks.ray(_v1,lateral,18,0.4)
      const negLat=_v2.copy(lateral).negate()
      const hitR=blocks.ray(_v1,negLat,18,0.4)
      const wt=computeWindTunnelBonus({leftDist:hitL?.distance??99,rightDist:hitR?.distance??99,speed,altitude:pos.y})
      if(wt.active){
        state.windTunnelActive=true
        state.windRechargeBonus=wt.rechargeBonus
        vel.y+=wt.updraft*dt
        vel.addScaledVector(lateral,sin(time*11)*wt.turbulence*dt)
      }
    }

    // Item 12: Water-Skimming Hydrofoil Trail
    const groundY=land?.ground?.(pos.x,pos.z)??0
    const isWater=!!land?.ground?.isWater?.(pos.x,pos.z)
    const hydro=computeHydroSkim({isWater,heightAboveWater:pos.y-groundY,speed,combo:state.hydroCombo})
    if(hydro.active&&flying){
      state.hydroTimer+=dt
      if(state.hydroTimer>0.8){
        state.hydroCombo=hydro.nextCombo
        state.hydroTimer=0
        showShimmer(`HYDRO-SKIM ×${state.hydroCombo}`,1.0)
        onStuntScore?.(80*state.hydroCombo,'HYDRO-SKIM')
      }
      if(state.hydroSprayCD<=0){
        state.hydroSprayCD=0.06
        spawnHydroSpray(new V(pos.x,groundY,pos.z),yaw,hydro.sprayIntensity)
      }
    }else if(state.hydroCombo>1&&(!isWater||pos.y-groundY>5)){
      state.hydroCombo=1
      state.hydroTimer=0
    }

    // Item 13: Manual Cobra Airbrake Flip update
    if(state.cobraTimer>0){
      const elapsed=0.85-state.cobraTimer
      const cobra=computeCobraAirbrake({pitch,speed,elapsed})
      state.cobraTimer=max(0,state.cobraTimer-dt)
      vel.multiplyScalar(exp(-cobra.dragMult*dt))
      onCobraPitch?.(cobra.flareAngle)
    }

    // Item 16: Automated Precision Landing Zone Assist (hold C near pads)
    state.precisionAssistActive=false
    if(flying&&pressed?.('KeyC')&&precisionPads.length){
      const pad=selectPrecisionPad(pos,precisionPads)
      if(pad){
        state.precisionAssistActive=true
        state.precisionPadLabel=pad.label||'LANDING PAD'
        pos.x+=(pad.x-pos.x)*min(1,dt*3.4)
        pos.z+=(pad.z-pos.z)*min(1,dt*3.4)
        vel.x*=exp(-6*dt);vel.z*=exp(-6*dt)
        vel.y=clamp((pad.y-pos.y)*1.8,-7.5,-1.6)
      }
    }

    // Item 17: Stratosphere Zero-G Freefall & Terminal Re-Entry
    const strat=computeStratospherePhysics(pos.y,flying&&burning)
    state.zeroG=strat.zeroG
    if(strat.zeroG&&!burning){
      vel.y+=9.8*(1-strat.gravityScale)*dt
    }
    state.reentryPlasma=0

    // Item 18: Sub-Orbital Sat-Boost Slingshot (420m Veronica orbital ring)
    satRing.visible=activeMap==='city'
    satRing.rotation.y+=dt*0.45
    if(satRing.visible&&state.satBoostCD<=0){
      const dRing=pos.distanceTo(satRing.position)
      if(dRing<17){
        state.satBoostCD=8.0
        onHeal?.(100)
        onPowerChange?.(1.0)
        vel.set(heading.x*42,-88,heading.z*42)
        fx?.wave?.(pos,22)
        sound?.sonicBoom?.()
        showShimmer('VERONICA SAT-BOOST SLINGSHOT   /   MACH 2!',2.4)
        onStuntScore?.(500,'SAT-BOOST')
        onSatBoost?.()
      }
    }

    // Item 19: Bridge-Cable & Arch Threading Bonuses
    if(flying&&speed>26&&activeMap==='city'){
      for(const g of THREAD_GATES){
        const cd=state.gateCooldowns.get(g.id)||0
        if(cd>0){state.gateCooldowns.set(g.id,cd-dt);continue}
        const d=hypot(pos.x-g.x,pos.y-g.y,pos.z-g.z)
        if(d<g.r){
          state.gateCooldowns.set(g.id,6.0)
          state.needleStreak=min(8,state.needleStreak+1)
          const pts=200*state.needleStreak
          showShimmer(`NEEDLE THREAD ×${state.needleStreak}   /   +${pts} STUNT`,2.0)
          sound?.lockChime?.()
          onStuntScore?.(pts,g.label)
        }
      }
    }

    // Update active curved painted micro-missiles
    for(let i=paintedMissiles.length-1;i>=0;i--){
      const m=paintedMissiles[i]
      m.t+=dt/m.dur
      const u=clamp(m.t,0,1),iu=1-u
      // Quadratic Bezier curved homing trajectory
      _v1.set(
        iu*iu*m.start.x+2*iu*u*m.mid.x+u*u*m.end.x,
        iu*iu*m.start.y+2*iu*u*m.mid.y+u*u*m.end.y,
        iu*iu*m.start.z+2*iu*u*m.mid.z+u*u*m.end.z
      )
      m.mesh.lookAt(_v1)
      m.mesh.position.copy(_v1)
      if(m.t>=1){
        fx?.hit?.(m.end,new V(0,1,0),1.2)
        fx?.wave?.(m.end,5.2)
        damageAll?.(m.end,5.5,m.dmg,_v2.copy(m.end).sub(m.start).normalize(),'salvo',true)
        sound?.impact?.()
        root.remove(m.mesh)
        paintedMissiles.splice(i,1)
      }
    }

    // Update smoke rings
    for(let i=smokeRings.length-1;i>=0;i--){
      const r=smokeRings[i]
      r.age+=dt
      const u=r.age/0.55
      r.mesh.scale.setScalar(1+u*3.6)
      r.mesh.position.addScaledVector(r.dir,dt*12)
      r.mat.opacity=max(0,0.72*(1-u))
      if(u>=1){root.remove(r.mesh);r.mat.dispose();smokeRings.splice(i,1)}
    }

    // Update hydro spray drops
    for(let i=wakeDrops.length-1;i>=0;i--){
      const w=wakeDrops[i]
      w.age+=dt
      w.vy-=12*dt
      w.mesh.position.x+=w.vx*dt
      w.mesh.position.y+=w.vy*dt
      w.mesh.position.z+=w.vz*dt
      w.mesh.material.opacity=max(0,0.62*(1-w.age/w.maxAge))
      if(w.age>=w.maxAge){root.remove(w.mesh);w.mesh.material.dispose();wakeDrops.splice(i,1)}
    }

    // Fade craters gently over time
    for(let i=craters.length-1;i>=0;i--){
      const c=craters[i]
      c.age+=dt
      c.core.material.opacity=max(0,0.75*(1-c.age/4.5))
      if(c.age>=c.maxAge){
        root.remove(c.group)
        craters.splice(i,1)
      }
    }
    return {
      windRechargeBonus:state.windRechargeBonus||0,
      satBoostSlingshot:satBoostTriggered,
      windowShatter:windowShatterTriggered
    }
  }

  return {
    root,
    state,
    update,
    tryMeteorPunch,
    triggerMeteorPunch,
    tryBossFinisher,
    releaseOvercharge,
    updateMissilePaint,
    startMissilePaint,
    releaseMissilePaint,
    registerGuardPress,
    armParry:registerGuardPress,
    checkIncomingParry,
    tryReflect,
    triggerScaledGroundPound,
    checkBackblast,
    triggerCobraAirbrake,
    spawnCrater,
    showShimmer,
    get paintingMissiles(){return paintActive},
    get satRingPosition(){return satRing.position}
  }
}
