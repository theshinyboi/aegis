import * as T from 'three'
import {beamFactory,coreFlux} from './fx32.js'

const V=T.Vector3,clamp=T.MathUtils.clamp

// High-Altitude Icing, Supersonic Prandtl-Glauert Vapor Sheath, Re-Entry Bow-Wave & Unibeam Overdrive.
// Uses custom Fresnel/axial-fade GLSL shaders (zero hard cone edges) and AEGIS's fx32 Conduit + CoreFlux shaders.
export function createAtmosphereAndUnibeam(scene,{
  hero,trace,fx,sound,notify,voice,damageArea,onShake
}){
  const aeroFx=new T.Group()
  aeroFx.name='Mach Cone & Re-Entry Plasma'
  aeroFx.visible=false
  scene.add(aeroFx)

  // Subtle, whisper-thin transonic compression shimmer (kept light so it never blocks or clutters the pilot).
  const machGeo=new T.CylinderGeometry(.32,1.15,1.45,32,8,true)
  machGeo.rotateX(-Math.PI/2)
  machGeo.translate(0,0,.68)
  const machUniforms={clock:{value:0},strength:{value:0}}
  const machMat=new T.ShaderMaterial({
    name:'Prandtl-Glauert Mach vapor',
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:machUniforms,
    vertexShader:`
      varying vec2 vUv;
      varying float vFacing;
      uniform float clock,strength;
      void main(){
        vUv=uv;
        float axial=uv.y;
        float flutter=.014*sin(uv.x*25.132+clock*26.)*axial;
        vec3 displaced=position+normal*flutter*(.3+.7*strength);
        vec4 mv=modelViewMatrix*vec4(displaced,1.);
        vec3 n=normalize(normalMatrix*normal);
        vFacing=abs(dot(n,normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float vFacing;
      uniform float clock,strength;
      void main(){
        float u=vUv.y;
        float bell=exp(-pow((u-.52)*4.4,2.))*smoothstep(.08,.28,u)*(1.-smoothstep(.76,1.,u));
        float fresnel=pow(1.-clamp(vFacing,0.,1.),2.2)*smoothstep(.04,.3,vFacing+.08);
        float angle=vUv.x*6.2831853;
        float streaks=.78+.22*sin(angle*6.+clock*16.);
        float density=bell*fresnel*streaks*strength;
        vec3 vapor=mix(vec3(.74,.92,1.),vec3(1.),clamp(bell*.6,0.,1.));
        gl_FragColor=vec4(vapor,clamp(density*.16,0.,.14));
      }`
  })
  const machCone=new T.Mesh(machGeo,machMat)
  aeroFx.add(machCone)

  // 2. Charged Unibeam Overdrive built on AEGIS's fx32 Conduit + CoreFlux shaders
  const radiance=beamFactory(scene)
  const uniBeam=radiance.make('Unibeam Overdrive Conduit')
  const uniInduction=coreFlux(scene)

  let iceLevel=0,iceStalled=false,warnedIce=false,wasSupersonic=false
  let holdTime=0,overdriveActive=false,beamTick=0
  let frostEl=null,lastFrostStr=''
  const chestOrigin=new V(),velDir=new V(),lookTarget=new V(),endPt=new V(),wavePos=new V(),upVec=new V(0,1,0)

  function syncFrostHud(){
    if(typeof document==='undefined')return
    if(!frostEl||!frostEl.isConnected)frostEl=document.getElementById('frostHud')
    if(!frostEl)return
    const hidden=iceLevel<=.01
    const str=hidden?'0':iceLevel.toFixed(3)
    if(str!==lastFrostStr){
      lastFrostStr=str
      frostEl.style.opacity=str
      frostEl.hidden=hidden
    }
  }

  function isIceResistant(kit,suitIdx){
    return !!(kit?.highAltitude||kit?.nano||kit?.rivals||kit?.hulkbuster||kit?.rescueDrones||suitIdx===27||suitIdx===30)
  }

  function hideUnibeam(){
    uniBeam.visible=false
    uniInduction.mesh.visible=false
  }

  function reset(){
    iceLevel=0;iceStalled=false;warnedIce=false;wasSupersonic=false
    holdTime=0;overdriveActive=false;beamTick=0
    aeroFx.visible=false
    hideUnibeam()
    syncFrostHud()
  }

  function deIce(amount=.45){
    iceLevel=Math.max(0,iceLevel-amount)
    if(iceLevel<.35)iceStalled=false
  }

  function addIce(amount=.22,forgeIceShield=false){
    const scale=forgeIceShield?.32:1
    iceLevel=clamp(iceLevel+amount*scale,0,1)
    if(iceLevel>.45&&!warnedIce){
      warnedIce=true
      notify?.('CRYO BUILDUP   /   Hold [F] Unibeam to thaw!',1.5)
    }
  }

  function update({
    dt,time,kit,suit,pos,vel,flying,heading,
    holdingKey1,power,drainPower,cutFlight,forgeIceShield=false
  }){
    // --- A. High-Altitude Icing ---
    const resistant=forgeIceShield||isIceResistant(kit,suit)
    if(flying&&pos.y>250&&!resistant&&!overdriveActive){
      const rate=.11+Math.min(.22,(pos.y-250)/420)
      iceLevel=clamp(iceLevel+rate*dt,0,1)
      if(iceLevel>.38&&!warnedIce){
        warnedIce=true
        voice?.('Warning: icing buildup detected at high altitude. Reduce altitude or engage thermal overdrive.')
        notify?.('HIGH-ALTITUDE ICING   /   Descend below 230 m or hold [F] Unibeam to de-ice!',1.9)
      }
      if(iceLevel>=.99&&!iceStalled){
        iceStalled=true
        cutFlight?.()
        sound?.impact?.(false)
        voice?.('Thrusters iced over! Main power offline—drop altitude to thaw!',true)
        notify?.('ICING STALL   /   Thrusters frozen! Drop altitude or fire [F] Unibeam to thaw',2.2)
      }
    }else{
      const thawRate=overdriveActive?1.1:(pos.y<225?.48:.24)
      iceLevel=clamp(iceLevel-thawRate*dt,0,1)
      if(iceLevel<.25){iceStalled=false;if(iceLevel<.05)warnedIce=false}
    }

    syncFrostHud()

    // --- B. Supersonic Prandtl-Glauert Vapor Sheath & Re-Entry Bow Plasma ---
    const speed=vel.length()
    const supersonic=flying&&speed>52
    if(supersonic&&!wasSupersonic){
      wasSupersonic=true
      wavePos.copy(pos).setY(pos.y+1)
      fx?.wave?.(wavePos,5.8)
      sound?.impact?.(false)
      onShake?.(.065,.09)
    }else if(speed<45){
      wasSupersonic=false
    }

    const machFactor=flying?clamp((speed-56)/38,0,1):0
    if(machFactor>.015){
      aeroFx.visible=true
      if(hero?.spine){
        hero.spine.getWorldPosition(aeroFx.position)
        aeroFx.position.y+=.22
      }else{
        aeroFx.position.copy(pos).setY(pos.y+1.08)
      }
      if(speed>1){
        // Orient so local -Z faces forward along velocity and +Z trails aft
        velDir.copy(vel).divideScalar(speed)
        lookTarget.copy(aeroFx.position).sub(velDir)
        aeroFx.lookAt(lookTarget)
      }
      machCone.visible=true
      machUniforms.clock.value=time
      machUniforms.strength.value=machFactor
    }else{
      aeroFx.visible=false
    }

    // --- C. Charged Unibeam Overdrive & Thermal Cutting Sweep (Hold 1) ---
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
          chestOrigin.y+=.35
          chestOrigin.addScaledVector(heading,.24)
        }else{
          chestOrigin.copy(pos).setY(pos.y+1.35).addScaledVector(heading,.24)
        }
        const maxLen=85
        const hit=trace(chestOrigin,heading,maxLen,.18,true)
        const beamLen=hit?Math.max(.8,hit.distance):maxLen
        if(hit?.point)endPt.copy(hit.point)
        else endPt.copy(chestOrigin).addScaledVector(heading,beamLen)

        const beamColor=kit?.color??0x5cecff
        const u=uniBeam.material.uniforms
        u.ink.value.set(beamColor)
        u.drive.value.set(2.8,1.18,.09)
        u.detail.value=fx?.detail??1
        const radius=.38*(1+.06*Math.sin(time*34))
        radiance.draw(uniBeam,chestOrigin,endPt,radius,time,1,-1)
        uniInduction.show(chestOrigin,heading,beamColor,.92,time,.35,beamLen,fx?.detail??1)
        fx?.pressure?.(chestOrigin,endPt,beamColor,.34,.88,0,time*1.15,2,1.2)

        beamTick-=dt
        if(beamTick<=0){
          beamTick=.075
          const dmg=18*(kit?.damage||1)
          damageArea?.(endPt,4.2,dmg,heading,'beam',true)
          if(hit){
            fx?.hit?.(endPt,hit.normal??upVec,.55,true)
            fx?.flash?.(endPt,beamColor,1.5,.07)
          }
          onShake?.(.048,.09)
        }
      }
    }else{
      holdTime=0
      overdriveActive=false
      hideUnibeam()
    }
  }

  return {
    reset,update,deIce,addIce,isIceResistant,
    get holdTime(){return holdTime},
    get iceLevel(){return iceLevel},
    get iceStalled(){return iceStalled},
    get supersonic(){return wasSupersonic},
    get unibeamOverdrive(){return overdriveActive},
    stats:()=>({iceLevel,iceStalled,supersonic:wasSupersonic,unibeamOverdrive:overdriveActive})
  }
}
