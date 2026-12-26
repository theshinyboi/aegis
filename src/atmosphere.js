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

  // Open flared aerodynamic vapor collar aligned along local +Z (flight direction is -Z after lookAt,
  // so local -Z points forward along velocity and +Z trails aft behind the shoulders).
  const machGeo=new T.CylinderGeometry(.42,1.95,2.7,36,12,true)
  machGeo.rotateX(Math.PI/2)
  machGeo.translate(0,0,.55)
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
        float flutter=.035*sin(uv.x*37.699+clock*34.)*axial;
        vec3 displaced=position+normal*flutter*(.4+.6*strength);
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
        // Soft bell-curve envelope along axis: zero hard front/back rim cutoffs!
        float u=vUv.y;
        float bell=exp(-pow((u-.44)*3.6,2.))*smoothstep(0.,.18,u)*(1.-smoothstep(.78,1.,u));
        float secondWave=exp(-pow((u-.72)*7.5,2.))*.42*smoothstep(.5,1.,u);
        // Grazing-angle Fresnel fade so looking straight down the flight axis never blocks the pilot
        float fresnel=pow(1.-clamp(vFacing,0.,1.),1.55)*smoothstep(.02,.24,vFacing+.12);
        float angle=vUv.x*6.2831853;
        float streaks=.68+.32*sin(angle*9.+clock*22.+sin(angle*4.-clock*15.)*1.7);
        float density=(bell+secondWave)*fresnel*streaks*strength;
        vec3 vapor=mix(vec3(.62,.88,1.),vec3(1.),clamp(bell*.75,0.,1.));
        gl_FragColor=vec4(vapor,clamp(density*.62,0.,.68));
      }`
  })
  const machCone=new T.Mesh(machGeo,machMat)

  // Re-entry thermal bow-shock plasma sheath (hottest near forward stagnation crown, streaming aft)
  const plasmaGeo=new T.CylinderGeometry(.28,1.52,3.2,32,12,true)
  plasmaGeo.rotateX(Math.PI/2)
  plasmaGeo.translate(0,0,.62)
  const plasmaUniforms={clock:{value:0},strength:{value:0}}
  const plasmaMat=new T.ShaderMaterial({
    name:'Re-entry bow plasma',
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:plasmaUniforms,
    vertexShader:`
      varying vec2 vUv;
      varying float vFacing;
      uniform float clock;
      void main(){
        vUv=uv;
        float ripple=.028*sin(uv.y*18.-clock*42.+uv.x*25.13);
        vec4 mv=modelViewMatrix*vec4(position+normal*ripple*uv.y,1.);
        vFacing=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float vFacing;
      uniform float clock,strength;
      void main(){
        float u=vUv.y;
        float envelope=smoothstep(0.,.14,u)*exp(-pow((u-.28)*2.45,2.))*(1.-smoothstep(.82,1.,u));
        float rim=pow(1.-clamp(vFacing,0.,1.),1.35);
        float a=vUv.x*6.2831853;
        float filaments=.64+.36*sin(a*11.-clock*31.+u*14.);
        float heat=envelope*(.32+.88*rim)*filaments*strength;
        vec3 col=mix(vec3(1.,.26,.04),vec3(1.,.86,.48),clamp((1.-u)*.8+rim*.35,0.,1.));
        gl_FragColor=vec4(col,clamp(heat*.78,0.,.82));
      }`
  })
  const plasmaCone=new T.Mesh(plasmaGeo,plasmaMat)
  aeroFx.add(machCone,plasmaCone)

  // 2. Charged Unibeam Overdrive built on AEGIS's fx32 Conduit + CoreFlux shaders
  const radiance=beamFactory(scene)
  const uniBeam=radiance.make('Unibeam Overdrive Conduit')
  const uniInduction=coreFlux(scene)

  let iceLevel=0,iceStalled=false,warnedIce=false,wasSupersonic=false
  let holdTime=0,overdriveActive=false,beamTick=0
  const chestOrigin=new V(),velDir=new V(),lookTarget=new V(),endPt=new V()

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
    // --- A. High-Altitude Icing ---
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

    // --- B. Supersonic Prandtl-Glauert Vapor Sheath & Re-Entry Bow Plasma ---
    const speed=vel.length()
    const supersonic=flying&&speed>52
    if(supersonic&&!wasSupersonic){
      wasSupersonic=true
      fx?.wave?.(pos.clone().setY(pos.y+1),9.5)
      sound?.impact?.(false)
      onShake?.(.12,.18)
    }else if(speed<45){
      wasSupersonic=false
    }

    const machFactor=flying?clamp((speed-50)/22,0,1):0
    const reentryFactor=flying&&pos.y>95&&vel.y<-28?clamp((-vel.y-28)/22,0,1):0
    if(machFactor>.015||reentryFactor>.015){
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
      machCone.visible=machFactor>.015
      machUniforms.clock.value=time
      machUniforms.strength.value=machFactor

      plasmaCone.visible=reentryFactor>.015
      plasmaUniforms.clock.value=time
      plasmaUniforms.strength.value=reentryFactor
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
            fx?.hit?.(endPt,hit.normal??new V(0,1,0),.55,true)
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
    reset,update,deIce,isIceResistant,
    get holdTime(){return holdTime},
    get iceLevel(){return iceLevel},
    get iceStalled(){return iceStalled},
    get supersonic(){return wasSupersonic},
    get unibeamOverdrive(){return overdriveActive},
    stats:()=>({iceLevel,iceStalled,supersonic:wasSupersonic,unibeamOverdrive:overdriveActive})
  }
}
