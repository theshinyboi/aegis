import * as T from 'three'
import {createTonyNpc} from './hall.js'
import {cycleTonyOutfit,loadTonyOutfitId,saveTonyOutfitId} from './stark-outfits.js'
import {assemblyDuration,latches} from './assembly.js'
import {isNanotechSuitUp,NANOTECH_DURATION,NANOTECH_TICKS} from './nanotech-suitup.js'

const V=T.Vector3,{sin,cos,PI,max,min}=Math

// Open-City Civilian Tony Stark & Integrated Menu Suit-Up (Ctrl + X / Enter)
// + Broken-Suit Emergency Eject (press Enter for a backup suit to assemble onto Tony)
// + Stark Tower Balcony Launch Mid-Air Suit-Up (real menu assembly / nanotech wraps Tony mid-air)
export function createPrehensileSuit(scene,{
  suits,finishes,statue,hero,land,trace,fx,sound,notify,voice,onSuitSync,onComplete
}){
  const root=new T.Group()
  root.name='Open-City Tony & Prehensile Armor'
  root.visible=false
  scene.add(root)

  const tonyHolder=new T.Group()
  const tony=createTonyNpc(tonyHolder)
  const tonyShadow=new T.Mesh(
    new T.CircleGeometry(.48,16),
    new T.MeshBasicMaterial({color:0x02050a,transparent:true,opacity:.32,depthWrite:false})
  )
  tonyShadow.rotation.x=-PI*.5
  tonyShadow.position.y=.03
  tonyHolder.add(tonyShadow)
  const sentryHolder=new T.Group()
  const piecesGroup=new T.Group()
  root.add(tonyHolder,sentryHolder,piecesGroup)

  let active=false,calling=false,callTime=0,latchCount=0
  let suitUpMode='assembly',suitUpDuration=assemblyDuration,suitUpTicks=latches,tickIdx=0
  let brokenMode=false,airborneLaunch=false,silentEnter=false
  let walkPhase=0,walkWeight=0,runBlend=0,bodyOffsetYaw=0,turnRate=0
  const sentryPos=new V()
  let sentryYaw=0,suitIndex=0,sentryNeedsRivalsSwap=false
  let fallbackCapsule=null
  const flyingPieces=[]
  const down=new V(0,-1,0)
  const _tmpA=new V(),_tmpB=new V()

  function disposeFallbackCapsule(){
    if(!fallbackCapsule)return
    fallbackCapsule.geometry?.dispose?.()
    fallbackCapsule.material?.dispose?.()
    fallbackCapsule=null
  }

  function clearSentry(){
    sentryHolder.clear()
    disposeFallbackCapsule()
  }

  function clearPieces(){
    const geometries=new Set(),materials=new Set()
    while(flyingPieces.length){
      const p=flyingPieces.pop()
      piecesGroup.remove(p.mesh)
      p.mesh.traverse(object=>{
        if(object.geometry)geometries.add(object.geometry)
        if(object.material){
          for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material)
        }
      })
    }
    for(const geometry of geometries)geometry.dispose()
    for(const material of materials)material.dispose()
  }

  function stepOut({suit,pos,vel,yaw,onStepOut,broken=false,silent=false,keepVelocity=false}){
    if(active)return false
    active=true
    calling=false;callTime=0;latchCount=0;tickIdx=0
    brokenMode=!!broken;airborneLaunch=false;silentEnter=!!silent
    suitIndex=suit
    walkPhase=0;walkWeight=0;runBlend=0;bodyOffsetYaw=0;turnRate=0
    tonyHolder.visible=true
    tonyHolder.scale.setScalar(1)
    hero?.assembly?.close?.()
    hero?.nanotechSuitUp?.close?.()
    clearPieces()

    if(!broken){
      const sy=sin(yaw),cy=cos(yaw)
      sentryPos.set(pos.x+sy*.95+cy*1.45,pos.y,pos.z+cy*.95-sy*1.45)
      _tmpA.copy(sentryPos).setY(sentryPos.y+1.4)
      const floorHit=trace(_tmpA,down,4,.15,true)
      if(floorHit)sentryPos.y=floorHit.point.y+.02
      sentryYaw=yaw

      clearSentry()
      const isRivalsGlb=!!suits[suit]?.rivalsEndgameModel
      sentryNeedsRivalsSwap=false
      let built=null
      if(isRivalsGlb){
        if(hero?.rivalsEndgame?.isReady?.()){
          built=hero.rivalsEndgame.createStandingClone?.()??null
        }else{
          hero?.rivalsEndgame?.ensureLoaded?.()
          sentryNeedsRivalsSwap=true
        }
      }
      if(!built)built=statue?.(suit)
      if(built){
        sentryHolder.add(built)
      }else{
        const pal=finishes[suit]||finishes[0]
        const capsule=new T.Mesh(new T.CapsuleGeometry(.22,1.2,6,12),new T.MeshStandardMaterial({color:pal[2],metalness:.84,roughness:.22}))
        capsule.position.y=.88
        fallbackCapsule=capsule
        sentryHolder.add(capsule)
      }
      sentryHolder.position.copy(sentryPos)
      sentryHolder.rotation.set(0,sentryYaw,0)
      sentryHolder.visible=true
    }else{
      clearSentry()
      sentryHolder.visible=false
      sentryPos.copy(pos)
      _tmpA.copy(pos).setY(pos.y+1.1)
      fx?.wave?.(_tmpA,8.5)
      fx?.flash?.(_tmpA,0xff6b2e,2.6,.22)
    }

    tony.setOutfit(loadTonyOutfitId())
    tonyHolder.position.copy(pos)
    tonyHolder.rotation.set(0,yaw,0)
    tony.pose({phase:0,weight:0,run:0,time:0,bodyYaw:PI})
    root.visible=true
    if(hero?.root)hero.root.visible=false
    if(!keepVelocity)vel.set(0,0,0)
    onStepOut?.()
    if(broken){
      sound?.impact?.(true)
      voice?.('Critical armor breach! Emergency eject complete. Press Enter to summon a backup suit.',true)
      notify?.('ARMOR DESTROYED   /   Ejected as Tony Stark · Press [ENTER] to call a random armor!',3.6)
    }else if(!silent){
      sound?.latch?.(1)
      voice?.('Stepped out of armor. Sentry protocol active. Press Enter to summon your suit.')
      notify?.(`Tony Stark (${tony.outfit.shortName})   /   WASD walk · C change outfit · [ENTER] call suit`,2.4)
    }
    return true
  }

  function setOutfit(idOrIndex,{persist=true,silent=false}={}){
    const chosen=tony.setOutfit(idOrIndex)
    if(persist)saveTonyOutfitId(chosen.id)
    if(!silent){
      sound?.click?.()
      notify?.(`Tony Stark Outfit   /   ${chosen.name} (${chosen.era})`,1.8)
    }
    return chosen
  }

  function cycleOutfit(delta=1){
    const next=cycleTonyOutfit(tony.outfit.id,delta)
    return setOutfit(next.id)
  }

  function callArmor(playerPos,yaw,opts={}){
    if(!active||calling)return false
    if(typeof opts.suitIndex==='number'&&opts.suitIndex>=0&&opts.suitIndex<suits.length){
      suitIndex=opts.suitIndex
    }
    airborneLaunch=!!opts.airborneLaunch
    const wasBroken=brokenMode
    const suitDef=suits[suitIndex]
    const isNano=isNanotechSuitUp(suitDef)
    suitUpMode=isNano?'nanotech':'assembly'
    suitUpDuration=isNano?NANOTECH_DURATION:assemblyDuration
    suitUpTicks=isNano?NANOTECH_TICKS:latches
    tickIdx=0
    calling=true
    callTime=0
    latchCount=0
    clearPieces()

    const tintHex=suitDef?.color??0x68e8ff
    if(sentryHolder.visible){
      fx?.flash?.(sentryPos.clone().setY(sentryPos.y+1.1),tintHex,1.8,.12)
      fx?.wave?.(sentryPos.clone().setY(sentryPos.y+1.0),3.2)
    }
    sentryHolder.visible=false
    // Immediately hide Tony Stark the instant suit-up begins so civilian mesh never clips through the assembling armor
    tonyHolder.visible=false
    tonyHolder.scale.setScalar(1)
    if(typeof onSuitSync==='function')onSuitSync(suitIndex)
    else hero?.setSuit?.(suitIndex)
    hero?.assembly?.close?.()
    hero?.nanotechSuitUp?.close?.()
    if(hero?.root)hero.root.visible=true

    sound?.click?.()
    if(airborneLaunch){
      notify?.(`BALCONY SUIT-UP   /   ${suitDef?.title||'Armor'} ${isNano?'nanotech':'assembly'} locking mid-air!`,2.0)
    }else if(wasBroken){
      notify?.(`BACKUP SUIT INBOUND   /   ${suitDef?.title||'Armor'} assembling onto Tony Stark!`,2.0)
    }else if(isNano){
      notify?.(`NANOTECH SUIT-UP   /   ${suitDef?.title||'Armor'} deploying from Arc Reactor!`,1.8)
    }else{
      notify?.(`SUIT-UP ASSEMBLY   /   ${suitDef?.title||'Armor'} locking onto Tony Stark!`,1.8)
    }
    return true
  }

  function reset(){
    active=false;calling=false;callTime=0;latchCount=0;tickIdx=0;brokenMode=false;airborneLaunch=false
    soloTimer=0;soloFireTimer=0;decoyTimer=0;gadgetCooldown=0
    soloGauntlet.visible=false;decoyGroup.visible=false;sentryHolder.visible=false
    clearSentry()
    clearPieces()
    tonyHolder.visible=true
    tonyHolder.scale.setScalar(1)
    root.visible=false
    hero?.assembly?.close?.()
    hero?.nanotechSuitUp?.close?.()
    if(hero?.root)hero.root.visible=true
  }

  const targetWorld=new V(),fwdVec=new V(),_camPos=new V(),_camLook=new V(),_soloDir=new V(),_soloDmgCb={fn:null}

  // Item 87: Tony Stark Out-of-Armor Gadget Wheel
  const TONY_GADGETS=[
    {id:'taser_glove',name:'IM3 Shock-Taser Glove',desc:'Close-range high-voltage stun discharge'},
    {id:'watch_repulsor',name:'Wrist-Watch Repulsor',desc:'Compact palm concussive stun bolt'},
    {id:'holo_decoy',name:'Holographic Decoy Puck',desc:'Projects glowing Tony decoy drawing enemy fire'}
  ]
  let selectedGadgetIdx=0,gadgetCooldown=0,slowMoOrbit=false,orbitAngle=0

  // Item 38: Mark 42 Independent Gauntlet / Boot Summon mesh
  const soloGauntlet=new T.Group()
  soloGauntlet.visible=false
  const sgShell=new T.Mesh(new T.CylinderGeometry(.09,.075,.38,12),new T.MeshStandardMaterial({color:0xdcb564,metalness:.92,roughness:.18}))
  sgShell.rotation.x=PI*.5
  const sgTrim=new T.Mesh(new T.BoxGeometry(.16,.06,.24),new T.MeshStandardMaterial({color:0xab1c26,metalness:.88,roughness:.22}))
  sgTrim.position.y=.06
  const sgCore=new T.Mesh(new T.CircleGeometry(.065,12),new T.MeshBasicMaterial({color:0x66f0ff,side:T.DoubleSide}))
  sgCore.position.z=-.20
  soloGauntlet.add(sgShell,sgTrim,sgCore)
  root.add(soloGauntlet)
  let soloTimer=0,soloFireTimer=0
  const soloStart=new V(),soloTarget=new V()

  // Item 87: Holographic Tony Decoy Puck
  const decoyGroup=new T.Group()
  decoyGroup.visible=false
  const decoyMat=new T.MeshBasicMaterial({color:0x4ceeff,transparent:true,opacity:.48,wireframe:true})
  const decoyTorso=new T.Mesh(new T.CapsuleGeometry(.22,.92,6,12),decoyMat)
  decoyTorso.position.y=1.02
  const decoyHead=new T.Mesh(new T.SphereGeometry(.14,10,8),decoyMat)
  decoyHead.position.y=1.72
  const decoyPuck=new T.Mesh(new T.CylinderGeometry(.14,.16,.04,14),new T.MeshStandardMaterial({color:0x38e8ff,emissive:0x38e8ff,emissiveIntensity:2.2}))
  decoyPuck.position.y=.03
  decoyGroup.add(decoyTorso,decoyHead,decoyPuck)
  scene.add(decoyGroup)
  let decoyTimer=0

  function selectGadget(idxOrId){
    if(typeof idxOrId==='number'){
      selectedGadgetIdx=((idxOrId%TONY_GADGETS.length)+TONY_GADGETS.length)%TONY_GADGETS.length
    }else{
      const found=TONY_GADGETS.findIndex(g=>g.id===idxOrId)
      if(found>=0)selectedGadgetIdx=found
    }
    const g=TONY_GADGETS[selectedGadgetIdx]
    sound?.click?.()
    notify?.(`TONY GADGET   /   ${g.name}`,1.5)
    return g
  }

  function useGadget({pos,dir,damageArea,onFire}={}){
    if(!active||gadgetCooldown>0)return false
    const g=TONY_GADGETS[selectedGadgetIdx]
    gadgetCooldown=.85
    _tmpA.copy(pos).setY(pos.y+1.35)
    if(g.id==='taser_glove'){
      _tmpB.copy(_tmpA).addScaledVector(dir,3.2)
      fx?.flash?.(_tmpB,0x66f0ff,2.4,.14)
      fx?.wave?.(_tmpB,5.2)
      sound?.impact?.(false)
      damageArea?.(_tmpB,5.5,48,dir,'shock',false)
      notify?.('SHOCK-TASER GLOVE   /   High-voltage stun discharge!',1.2)
    }else if(g.id==='watch_repulsor'){
      _tmpB.copy(_tmpA).addScaledVector(dir,16)
      fx?.beam?.(_tmpA,_tmpB,0x7ceeff,.14,.14)
      fx?.flash?.(_tmpB,0x7ceeff,2.0,.12)
      sound?.shot?.(0)
      damageArea?.(_tmpB,4.2,42,dir,'beam',false)
      notify?.('WRIST-WATCH REPULSOR   /   Stun bolt fired!',1.2)
    }else{
      decoyGroup.position.copy(pos).addScaledVector(dir,2.6)
      decoyGroup.position.y=land.ground(decoyGroup.position.x,decoyGroup.position.z)+.02
      decoyGroup.visible=true
      decoyTimer=9.5
      fx?.wave?.(decoyGroup.position,3.8)
      sound?.prime?.(0)
      notify?.('HOLOGRAPHIC DECOY PUCK   /   Projecting Stark mirage (9.5s)',1.6)
    }
    onFire?.(g)
    return true
  }

  function summonGauntlet({pos,dir,targetPos,damageArea}={}){
    if(!active||calling||soloTimer>0)return false
    soloTimer=1.05
    soloStart.set(pos.x+10,pos.y+9,pos.z+8)
    if(targetPos)soloTarget.copy(targetPos)
    else soloTarget.copy(pos).setY(pos.y+1.35).addScaledVector(dir,12)
    soloGauntlet.position.copy(soloStart)
    soloGauntlet.visible=true
    sound?.latch?.(4)
    notify?.('MARK 42 GAUNTLET SUMMONED   /   Autonomous defensive repulsor!',1.8)
    if(damageArea){
      soloFireTimer=0.42
      _soloDir.copy(dir)
      _soloDmgCb.fn=damageArea
    }
    return true
  }

  function toggleSlowMoOrbit(val){
    slowMoOrbit=typeof val==='boolean'?val:!slowMoOrbit
    notify?.(`ASSEMBLY CAMERA   /   Slow-Mo Orbit ${slowMoOrbit?'ON':'OFF'}`,1.5)
    return slowMoOrbit
  }

  const _camOverride={active:true,timeScale:.38,camPos:_camPos,lookAt:_camLook}
  function getCameraOverride(pos){
    if(!calling||!slowMoOrbit)return null
    const rad=3.6
    _camPos.set(pos.x+cos(orbitAngle)*rad,pos.y+1.75,pos.z+sin(orbitAngle)*rad)
    _camLook.set(pos.x,pos.y+1.22,pos.z)
    return _camOverride
  }

  function update({dt,time,pos,vel,yaw,pitch,pressed,analogForward=0,analogSide=0}){
    if(decoyTimer>0){
      decoyTimer=max(0,decoyTimer-dt)
      decoyGroup.rotation.y+=dt*1.2
      decoyMat.opacity=.32+.22*sin(time*14)
      if(decoyTimer<=0)decoyGroup.visible=false
    }
    if(gadgetCooldown>0)gadgetCooldown=max(0,gadgetCooldown-dt)
    if(soloFireTimer>0){
      soloFireTimer=max(0,soloFireTimer-dt)
      if(soloFireTimer<=0&&_soloDmgCb.fn){
        const fn=_soloDmgCb.fn
        _soloDmgCb.fn=null
        _tmpA.copy(pos).setY(pos.y+1.4)
        fx?.beam?.(_tmpA,soloTarget,0x62e8ff,.20,.18)
        fx?.flash?.(soloTarget,0x62e8ff,2.4,.14)
        fn(soloTarget,6.0,68,_soloDir,'beam',false)
        sound?.shot?.(1)
      }
    }
    if(soloTimer>0){
      soloTimer=max(0,soloTimer-dt)
      const u=1-soloTimer/1.05
      _tmpA.set(pos.x+.45,pos.y+1.35,pos.z-.35)
      soloGauntlet.position.lerpVectors(soloStart,_tmpA,min(1,u*1.7))
      soloGauntlet.lookAt(soloTarget)
      if(soloTimer<=0)soloGauntlet.visible=false
    }
    if(!active)return false
    if(hero?.root)hero.root.visible=calling
    if(sentryNeedsRivalsSwap&&sentryHolder.visible&&suits[suitIndex]?.rivalsEndgameModel&&hero?.rivalsEndgame?.isReady?.()){
      const cloned=hero.rivalsEndgame.createStandingClone?.()
      if(cloned){
        clearSentry()
        sentryHolder.add(cloned)
        sentryNeedsRivalsSwap=false
      }
    }

    // Item 90: Auto-Suit-Up on Fall Rescue off Stark Penthouse balcony!
    if(!calling&&pos.y>40&&vel.y<-14){
      callArmor(pos,yaw,{airborneLaunch:true,suitIndex})
      notify?.(`AUTO-SUIT-UP FALL RESCUE   /   ${suits[suitIndex]?.title||'Armor'} intercepting mid-dive!`,2.2)
    }

    const fwd=(analogForward||(+pressed('KeyW'))-(+pressed('KeyS')))
    const str=(analogSide||(+pressed('KeyD'))-(+pressed('KeyA')))
    const sprinting=pressed('ShiftLeft','ShiftRight')
    const walkSpd=sprinting?7.2:3.6
    const len=Math.hypot(fwd,str)
    const sy=sin(yaw),cy=cos(yaw)

    let onGroundNow=false
    if(airborneLaunch&&calling){
      // Smooth heroic balcony glide while plates fly onto Tony mid-air, with ground & building collision!
      const glideFwd=-12
      vel.x=T.MathUtils.lerp(vel.x,sy*glideFwd,1-Math.exp(-dt*4))
      vel.z=T.MathUtils.lerp(vel.z,cy*glideFwd,1-Math.exp(-dt*4))
      vel.y=max(-7.5,vel.y-7.2*dt)
      const hStep=Math.hypot(vel.x,vel.z)*dt
      if(hStep>1e-5){
        fwdVec.set(vel.x,0,vel.z).normalize()
        _tmpA.copy(pos).setY(pos.y+1.0)
        const wallHit=trace(_tmpA,fwdVec,hStep+.35,.28,false)
        if(wallHit){
          const moved=max(0,wallHit.distance-.05)
          pos.x+=fwdVec.x*moved;pos.z+=fwdVec.z*moved
          vel.x=0;vel.z=0
        }else{
          pos.x+=vel.x*dt;pos.z+=vel.z*dt
        }
      }
      const floorY=land.ground(pos.x,pos.z)+.021
      _tmpA.copy(pos).setY(pos.y+1.15)
      const downHit=trace(_tmpA,down,1.35-min(0,vel.y)*dt,.14,true)
      const targetFloor=downHit?max(floorY,downHit.point.y+.021):floorY
      pos.y=max(targetFloor,pos.y+vel.y*dt)
      onGroundNow=pos.y<=targetFloor+.08
    }else{
      if(len>0){
        const nf=fwd/len,ns=str/len
        vel.x=(-sy*nf+cy*ns)*walkSpd
        vel.z=(-cy*nf-sy*ns)*walkSpd
        const desiredOffset=Math.atan2(-ns,nf)
        const diff=Math.atan2(sin(desiredOffset-bodyOffsetYaw),cos(desiredOffset-bodyOffsetYaw))
        const stepTurn=diff*(1-Math.exp(-dt*12))
        turnRate=dt>1e-4?stepTurn/dt:0
        bodyOffsetYaw=Math.atan2(sin(bodyOffsetYaw+stepTurn),cos(bodyOffsetYaw+stepTurn))
      }else{
        vel.x*=Math.exp(-dt*14);vel.z*=Math.exp(-dt*14)
        const diff=Math.atan2(sin(-bodyOffsetYaw),cos(-bodyOffsetYaw))
        bodyOffsetYaw+=diff*(1-Math.exp(-dt*7))
        turnRate*=Math.exp(-dt*10)
      }

      const groundY=land.ground(pos.x,pos.z)+.021
      _tmpA.copy(pos).setY(pos.y+1.15)
      const downHit=trace(_tmpA,down,1.35-min(0,vel.y)*dt,.14,true)
      const floorY=downHit?max(groundY,downHit.point.y+.021):groundY
      const onGround=pos.y<=floorY+.06&&vel.y<=.1
      if(onGround){
        pos.y=floorY
        vel.y=pressed('Space')?8.2:0
      }else{
        vel.y=max(brokenMode?-14:-44,vel.y-(brokenMode?14:26)*dt)
        pos.y=max(groundY,pos.y+vel.y*dt)
      }
      const stepDist=Math.hypot(vel.x,vel.z)*dt
      if(stepDist>1e-5){
        fwdVec.set(vel.x,0,vel.z).normalize()
        let wall=null
        for(const hOff of [.35,.95,1.48]){
          _tmpA.copy(pos).setY(pos.y+hOff)
          const hit=trace(_tmpA,fwdVec,stepDist+.16,.28,false)
          if(hit&&(!wall||hit.distance<wall.distance))wall=hit
        }
        if(!wall){
          pos.x+=vel.x*dt;pos.z+=vel.z*dt
        }else{
          const moved=max(0,wall.distance-.02)
          pos.x+=fwdVec.x*moved;pos.z+=fwdVec.z*moved
          const into=vel.x*wall.normal.x+vel.z*wall.normal.z
          if(into<0){
            vel.x-=wall.normal.x*into
            vel.z-=wall.normal.z*into
          }
          const rem=max(0,stepDist-moved)
          const slideSpd=Math.hypot(vel.x,vel.z)
          if(rem>1e-4&&slideSpd>1e-3){
            fwdVec.set(vel.x/slideSpd,0,vel.z/slideSpd)
            let edge=null
            for(const hOff of [.35,.95,1.48]){
              _tmpA.copy(pos).setY(pos.y+hOff)
              const hit=trace(_tmpA,fwdVec,rem+.04,.28,false)
              if(hit&&(!edge||hit.distance<edge.distance))edge=hit
            }
            const slideMove=edge?max(0,edge.distance-.02):rem
            pos.x+=fwdVec.x*slideMove;pos.z+=fwdVec.z*slideMove
          }
        }
      }
      onGroundNow=onGround||(pos.y<=floorY+.11&&vel.y<=.15)
    }

    const horizSpd=Math.hypot(vel.x,vel.z)
    walkWeight+=((horizSpd>.2&&onGroundNow?1:0)-walkWeight)*(1-Math.exp(-dt*10))
    if(walkWeight<.003&&horizSpd<=.2)walkWeight=0
    runBlend+=((sprinting&&horizSpd>.2&&onGroundNow?1:0)-runBlend)*(1-Math.exp(-dt*8))
    if(horizSpd>.1&&onGroundNow){
      walkPhase=(walkPhase+(horizSpd*dt)/(1.38+1.15*runBlend))%1
    }

    if(calling){
      // Align Tony cleanly with the assembling Iron Man armor heading
      const alignDiff=Math.atan2(sin(-bodyOffsetYaw),cos(-bodyOffsetYaw))
      bodyOffsetYaw+=alignDiff*(1-Math.exp(-dt*12))
    }

    tonyHolder.position.copy(pos)
    tonyHolder.rotation.set(0,yaw,0)
    tony.pose({
      phase:walkPhase,
      weight:calling?0:walkWeight,
      run:calling?0:runBlend,
      time,
      dt,
      speed:calling?0:horizSpd,
      airborne:!onGroundNow,
      jumping:!onGroundNow&&vel.y>0.6,
      vy:vel.y,
      calling,
      bodyYaw:PI+bodyOffsetYaw,
      lookYaw:calling?0:-bodyOffsetYaw*.65,
      lookPitch:calling?0:pitch,
      turnRate:calling?0:turnRate,
      callArm:calling?min(1,callTime*4.5)*(1-T.MathUtils.smoothstep(callTime,suitUpDuration*.45,suitUpDuration*.75)):0
    })

    if(calling){
      const effDt=slowMoOrbit?dt*.42:dt
      callTime+=effDt
      orbitAngle+=dt*1.9
      const isNano=suitUpMode==='nanotech'
      // Keep Tony Stark completely hidden while the armor plates / nanotech assemble
      tonyHolder.visible=false
      tonyHolder.scale.setScalar(1)

      while(tickIdx<suitUpTicks.length&&callTime>=suitUpTicks[tickIdx]){
        const step=tickIdx++
        latchCount=tickIdx
        sound?.latch?.(isNano?(step%4):step)
        const sparkY=isNano
          ?(1.22+((step%2?1:-1)*min(.62,.12+step*.06)))
          :(0.22+min(1.52,(step/max(1,suitUpTicks.length-1))*1.55))
        targetWorld.set(pos.x,pos.y+sparkY,pos.z)
        fx?.flash?.(targetWorld,suits[suitIndex]?.color??0x68e8ff,isNano?1.15:.92,.07)
      }

      if(callTime>=suitUpDuration){
        const finishedAir=airborneLaunch||!onGroundNow
        const finishedSuit=suitIndex
        active=false;calling=false;callTime=0;tickIdx=0;brokenMode=false;airborneLaunch=false
        clearPieces()
        tonyHolder.visible=true
        tonyHolder.scale.setScalar(1)
        root.visible=false
        hero?.assembly?.close?.()
        hero?.nanotechSuitUp?.close?.()
        if(hero?.root)hero.root.visible=true
        _tmpA.copy(pos).setY(pos.y+1.1)
        fx?.wave?.(_tmpA,6.5)
        _tmpA.y=pos.y+1.2
        fx?.flash?.(_tmpA,suits[finishedSuit]?.color??0x68e8ff,2.4,.14)
        sound?.impact?.(false)
        onComplete?.(finishedAir,finishedSuit)
        notify?.(`${suits[finishedSuit]?.title||'Armor'}   /   Suit locked & online!`,1.5)
      }
    }
    return true
  }

  return {
    stepOut,callArmor,reset,update,setOutfit,cycleOutfit,
    selectGadget,useGadget,summonGauntlet,toggleSlowMoOrbit,getCameraOverride,
    TONY_GADGETS,
    get active(){return active},
    get calling(){return calling},
    get broken(){return brokenMode},
    get airborne(){return airborneLaunch},
    get suitIndex(){return suitIndex},
    get suitUpMode(){return suitUpMode},
    get suitUpDuration(){return suitUpDuration},
    get assemblyTime(){return calling?callTime:-1},
    get bodyOffsetYaw(){return bodyOffsetYaw},
    get latchedPieces(){return latchCount},
    get outfit(){return tony.outfit},
    get gadget(){return TONY_GADGETS[selectedGadgetIdx]},
    get decoyPos(){return decoyTimer>0?decoyGroup.position:null},
    get slowMoOrbit(){return slowMoOrbit},
    get tonyVisible(){return tonyHolder.visible},
    stats:()=>({active,calling,broken:brokenMode,suitIndex,suitUpMode,assemblyTime:calling?callTime:-1,latchedPieces:latchCount,tonyVisible:tonyHolder.visible,walkPhase,walkWeight,outfit:tony.outfit.id,gadget:TONY_GADGETS[selectedGadgetIdx].id})
  }
}
