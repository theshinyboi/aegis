import * as T from 'three'

const V=T.Vector3,clamp=T.MathUtils.clamp

// Idea 5 & Idea 6:
//   - High-Altitude Icing hazard above 250 m on standard alloy suits (solved by Gold-Titanium / Space / Nanotech / Marvel Rivals suits)
//   - 3D Supersonic Mach Vapor Cone & Re-Entry Plasma Sheath during supersonic flight / high-altitude terminal dives
//   - Charged Unibeam Overdrive & Laser Cutting Sweep when holding Digit1 (>0.22s)
export function createAtmosphereAndUnibeam(scene,{
  hero,trace,fx,sound,notify,voice,damageArea,onShake
}){
  // 1. 3D Supersonic Mach Vapor Cone & Re-Entry Plasma Sheath
  const aeroFx=new T.Group()
  aeroFx.name='Mach Cone & Re-Entry Plasma'
  aeroFx.visible=false
  scene.add(aeroFx)

  const machGeo=new T.ConeGeometry(1.65,2.9,24,1,true)
  machGeo.rotateX(-Math.PI/2)
  machGeo.translate(0,0,.95)
  const machMat=new T.MeshBasicMaterial({
    color:0xdff7ff,transparent:true,opacity:0,
    side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
  })
  const machCone=new T.Mesh(machGeo,machMat)

  const machRing=new T.Mesh(
    new T.TorusGeometry(1.18,.045,8,28),
    new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
  )
  machRing.position.z=.35

  const plasmaGeo=new T.ConeGeometry(1.28,3.4,20,1,true)
  plasmaGeo.rotateX(-Math.PI/2)
  plasmaGeo.translate(0,0,1.05)
  const plasmaMat=new T.MeshBasicMaterial({
    color:0xff7b29,transparent:true,opacity:0,
    side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending
  })
  const plasmaCone=new T.Mesh(plasmaGeo,plasmaMat)
  aeroFx.add(machCone,machRing,plasmaCone)

  // 2. Charged Unibeam Overdrive 3D Beam
  const uniGroup=new T.Group()
  uniGroup.name='Unibeam Overdrive'
  uniGroup.visible=false
  const uniCoreMat=new T.MeshBasicMaterial({color:0xf6ffff,transparent:true,opacity:.96})
  const uniHaloMat=new T.MeshBasicMaterial({color:0x5cecff,transparent:true,opacity:.52,blending:T.AdditiveBlending,depthWrite:false})
  const uniCore=new T.Mesh(new T.CylinderGeometry(.11,.14,1,12,1,true),uniCoreMat)
  const uniHalo=new T.Mesh(new T.CylinderGeometry(.32,.40,1,16,1,true),uniHaloMat)
  uniCore.rotation.x=uniHalo.rotation.x=Math.PI/2
  uniCore.position.z=uniHalo.position.z=-.5
  const uniCollar=new T.Mesh(
    new T.TorusGeometry(.44,.035,8,24),
    new T.MeshBasicMaterial({color:0xffd875,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false})
  )
  uniCollar.position.z=-.35
  uniGroup.add(uniCore,uniHalo,uniCollar)
  scene.add(uniGroup)

  let iceLevel=0,iceStalled=false,warnedIce=false,wasSupersonic=false
  let holdTime=0,overdriveActive=false,beamTick=0
  const chestOrigin=new V(),velDir=new V()

  function isIceResistant(kit,suitIdx){
    // Space, Gold-Titanium nanotech, Starboost, Rescue, Hulkbuster, and Marvel Rivals resist high-altitude icing
    return !!(kit?.highAltitude||kit?.nano||kit?.rivals||kit?.hulkbuster||kit?.rescueDrones||suitIdx===27||suitIdx===30)
  }

  function reset(){
    iceLevel=0;iceStalled=false;warnedIce=false;wasSupersonic=false
    holdTime=0;overdriveActive=false;beamTick=0
    aeroFx.visible=false;uniGroup.visible=false
    if(typeof document!=='undefined'){
      const frost=document.getElementById('frostHud')
      if(frost)frost.style.opacity='0'
    }
  }

  function deIce(amount=.45){
    iceLevel=Math.max(0,iceLevel-amount)
    if(iceLevel<.35)iceStalled=false
  }

  function update({
    dt,time,kit,suit,pos,vel,flying,heading,
    holdingKey1,power,drainPower,cutFlight
  }){
    // --- A. High-Altitude Icing (Idea 5) ---
    const resistant=isIceResistant(kit,suit)
    if(flying&&pos.y>250&&!resistant&&!overdriveActive){
      const rate=.11+Math.min(.22,(pos.y-250)/420)
      iceLevel=clamp(iceLevel+rate*dt,0,1)
      if(iceLevel>.38&&!warnedIce){
        warnedIce=true
        voice?.('Warning: icing buildup detected at high altitude. Reduce altitude or engage thermal overdrive.')
        notify?.('HIGH-ALTITUDE ICING   /   Descend below 230 m or hold [1] Unibeam to de-ice!',1.9)
      }
      if(iceLevel>=.99&&!iceStalled){
        iceStalled=true
        cutFlight?.()
        sound?.impact?.(false)
        voice?.('Thrusters iced over! Main power offline—drop altitude to thaw!',true)
        notify?.('ICING STALL   /   Thrusters frozen! Drop altitude or fire [1] Unibeam to thaw',2.2)
      }
    }else{
      const thawRate=overdriveActive?1.1:(pos.y<225?.48:.24)
      iceLevel=clamp(iceLevel-thawRate*dt,0,1)
      if(iceLevel<.25){iceStalled=false;if(iceLevel<.05)warnedIce=false}
    }

    if(typeof document!=='undefined'){
      const frost=document.getElementById('frostHud')
      if(frost)frost.style.opacity=iceLevel>.01?iceLevel.toFixed(3):'0'
    }

    // --- B. Supersonic Mach Vapor Cone & Re-Entry Plasma (Idea 5) ---
    const speed=vel.length()
    const supersonic=flying&&speed>52
    if(supersonic&&!wasSupersonic){
      wasSupersonic=true
      fx?.wave?.(pos.clone().setY(pos.y+1),11)
      sound?.impact?.(false)
      onShake?.(.14,.22)
    }else if(speed<45){
      wasSupersonic=false
    }

    const machFactor=flying?clamp((speed-48)/24,0,1):0
    const reentryFactor=flying&&pos.y>95&&vel.y<-28?clamp((-vel.y-28)/22,0,1):0
    if(machFactor>.02||reentryFactor>.02){
      aeroFx.visible=true
      aeroFx.position.copy(pos).setY(pos.y+1.05)
      if(speed>1){
        velDir.copy(vel).divideScalar(speed)
        aeroFx.lookAt(aeroFx.position.clone().add(velDir))
      }
      machCone.visible=machRing.visible=machFactor>.02
      machMat.opacity=machFactor*(.26+.08*Math.sin(time*38))
      machRing.material.opacity=machFactor*.42
      machCone.scale.set(1+.12*Math.sin(time*44),1+.12*Math.cos(time*44),1+machFactor*.35)
      machRing.rotation.z=time*12

      plasmaCone.visible=reentryFactor>.02
      plasmaMat.opacity=reentryFactor*(.44+.12*Math.sin(time*52))
      plasmaCone.scale.set(1+.08*Math.sin(time*60),1+.08*Math.cos(time*60),1+reentryFactor*.4)
    }else{
      aeroFx.visible=false
    }

    // --- C. Charged Unibeam Overdrive & Laser Cutting Sweep (Idea 6) ---
    if(!kit?.rivals&&holdingKey1&&power>.04){
      holdTime+=dt
      if(holdTime>=.22){
        if(!overdriveActive){
          overdriveActive=true
          deIce(.6)
          sound?.prime?.(0)
          notify?.('UNIBEAM OVERDRIVE   /   Sweep mouse to cut targets!',1.2)
        }
        drainPower?.(dt*.26)
        if(hero?.spine){
          hero.spine.getWorldPosition(chestOrigin)
          chestOrigin.y+=.34
          chestOrigin.addScaledVector(heading,.25)
        }else{
          chestOrigin.copy(pos).setY(pos.y+1.34).addScaledVector(heading,.25)
        }
        const maxLen=85
        const hit=trace(chestOrigin,heading,maxLen,.18,true)
        const beamLen=hit?Math.max(.8,hit.distance):maxLen
        const endPt=hit?hit.point:chestOrigin.clone().addScaledVector(heading,beamLen)

        uniGroup.visible=true
        uniGroup.position.copy(chestOrigin)
        uniGroup.lookAt(endPt)
        const pulse=1+.15*Math.sin(time*42)
        uniCore.scale.set(pulse,pulse,beamLen)
        uniHalo.scale.set(pulse*1.12,pulse*1.12,beamLen)
        uniHaloMat.color.setHex(kit?.color??0x5cecff)
        uniCollar.rotation.z=time*16

        beamTick-=dt
        if(beamTick<=0){
          beamTick=.075
          const dmg=18*(kit?.damage||1)
          damageArea?.(endPt,4.2,dmg,heading,'beam',true)
          if(hit)fx?.hit?.(endPt,hit.normal??new V(0,1,0),.55)
          onShake?.(.06,.12)
        }
      }
    }else{
      holdTime=0
      overdriveActive=false
      uniGroup.visible=false
    }
  }

  return {
    reset,update,deIce,isIceResistant,
    get iceLevel(){return iceLevel},
    get iceStalled(){return iceStalled},
    get supersonic(){return wasSupersonic},
    get unibeamOverdrive(){return overdriveActive},
    stats:()=>({iceLevel,iceStalled,supersonic:wasSupersonic,unibeamOverdrive:overdriveActive})
  }
}
