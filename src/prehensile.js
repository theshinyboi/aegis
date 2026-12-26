import * as T from 'three'
import {createTonyNpc} from './hall.js'

const V=T.Vector3,{sin,cos,PI,max,min}=Math

// Open-City Civilian Tony Stark & Mark 42 Prehensile Remote Suit-Up (Shift + X)
// Sculpted contoured armor modules (boots, greaves, gauntlets, chestplate, helmet)
// propelled by additive GLSL micro-thruster plumes along quadratic homing curves.
const PART_DEFS=[
  {name:'Left Boot',     kind:'boot',   target:[ -.13, .22, 0 ], slot:2, delay:.00},
  {name:'Right Boot',    kind:'boot',   target:[  .13, .22, 0 ], slot:2, delay:.07},
  {name:'Left Greave',   kind:'limb',   target:[ -.14, .64, 0 ], slot:4, delay:.14},
  {name:'Right Greave',  kind:'limb',   target:[  .14, .64, 0 ], slot:4, delay:.20},
  {name:'Left Gauntlet', kind:'cuff',   target:[ -.32,1.15, 0 ], slot:2, delay:.27},
  {name:'Right Gauntlet',kind:'cuff',   target:[  .32,1.15, 0 ], slot:2, delay:.33},
  {name:'Chestplate',    kind:'chest',  target:[    0,1.28, 0 ], slot:2, delay:.41, reactor:true},
  {name:'Helmet',        kind:'helmet', target:[    0,1.72, 0 ], slot:4, delay:.50}
]

function makePrehensilePlumeMat(hex){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{ink:{value:new T.Color(hex)},clock:{value:0}},
    vertexShader:`
      varying vec2 vUv;
      varying float vRim;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vRim=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float vRim;
      uniform vec3 ink;
      uniform float clock;
      void main(){
        float along=clamp(1.-vUv.y,0.,1.);
        float pulse=.75+.25*cos(along*18.-clock*30.);
        float core=exp(-along*3.2)*pow(vRim,1.2)*pulse;
        vec3 col=mix(ink,vec3(1.),clamp(core*1.1,0.,1.));
        gl_FragColor=vec4(col,clamp((core+.35*(1.-along)*vRim),0.,.9));
      }`
  })
}

function buildModuleGeometry(kind){
  if(kind==='helmet'){
    const g=new T.SphereGeometry(.135,16,12)
    g.scale(.92,1.08,1.02)
    return g
  }
  if(kind==='chest'){
    const s=new T.Shape()
    s.moveTo(0,.26);s.lineTo(.22,.18);s.lineTo(.19,-.14);s.lineTo(.09,-.25)
    s.lineTo(-.09,-.25);s.lineTo(-.19,-.14);s.lineTo(-.22,.18);s.closePath()
    const g=new T.ExtrudeGeometry(s,{depth:.16,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.022,bevelThickness:.02})
    g.translate(0,0,-.08)
    return g
  }
  if(kind==='boot'){
    const g=new T.CylinderGeometry(.078,.092,.32,12)
    return g
  }
  return new T.CylinderGeometry(.082,.068,.38,12)
}

export function createPrehensileSuit(scene,{
  suits,finishes,statue,hero,land,trace,fx,sound,notify,voice,onComplete
}){
  const root=new T.Group()
  root.name='Open-City Tony & Mark 42 Prehensile'
  root.visible=false
  scene.add(root)

  const tonyHolder=new T.Group()
  const tony=createTonyNpc(tonyHolder)
  const sentryHolder=new T.Group()
  const piecesGroup=new T.Group()
  root.add(tonyHolder,sentryHolder,piecesGroup)

  let active=false,calling=false,callTime=0,latchCount=0
  let walkPhase=0,walkWeight=0,runBlend=0,bodyOffsetYaw=0,turnRate=0
  const sentryPos=new V()
  let sentryYaw=0,suitIndex=0,activePlumeMat=null
  const flyingPieces=[]
  const down=new V(0,-1,0)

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
    activePlumeMat=null
  }

  function stepOut({suit,pos,vel,yaw,onStepOut}){
    if(active)return false
    active=true
    calling=false;callTime=0;latchCount=0
    suitIndex=suit
    walkPhase=0;walkWeight=0;runBlend=0;bodyOffsetYaw=0;turnRate=0
    clearPieces()

    const sy=sin(yaw),cy=cos(yaw)
    sentryPos.set(pos.x+sy*1.35+cy*.55,pos.y,pos.z+cy*1.35-sy*.55)
    const floorHit=trace(sentryPos.clone().setY(sentryPos.y+1.4),down,4,.15,true)
    if(floorHit)sentryPos.y=floorHit.point.y+.02
    sentryYaw=yaw

    sentryHolder.clear()
    const built=statue?.(suit)
    if(built){
      sentryHolder.add(built)
    }else{
      const pal=finishes[suit]||finishes[0]
      const capsule=new T.Mesh(new T.CapsuleGeometry(.22,1.2,6,12),new T.MeshStandardMaterial({color:pal[2],metalness:.84,roughness:.22}))
      capsule.position.y=.88
      sentryHolder.add(capsule)
    }
    sentryHolder.position.copy(sentryPos)
    sentryHolder.rotation.set(0,sentryYaw,0)
    sentryHolder.visible=true

    tonyHolder.position.copy(pos)
    tonyHolder.rotation.set(0,yaw,0)
    tony.pose({phase:0,weight:0,run:0,time:0,bodyYaw:PI})
    root.visible=true
    if(hero?.root)hero.root.visible=false
    vel.set(0,0,0)
    onStepOut?.()
    sound?.latch?.(1)
    voice?.('Stepped out of armor. Sentry protocol active. Press E to summon prehensile pieces.')
    notify?.('Tony Stark (Civilian)   /   Walk with WASD · Press E or Enter for Mark 42 Remote Suit-Up',2.2)
    return true
  }

  function callArmor(playerPos,yaw){
    if(!active||calling)return false
    calling=true
    callTime=0
    latchCount=0
    sentryHolder.visible=false
    clearPieces()

    const pal=finishes[suitIndex]||finishes[0]
    const tintHex=suits[suitIndex]?.color??0x68e8ff
    const shellMat=new T.MeshStandardMaterial({color:pal[2],metalness:.88,roughness:.19})
    const accentMat=new T.MeshStandardMaterial({color:pal[4],metalness:.9,roughness:.17})
    const glowMat=new T.MeshStandardMaterial({color:tintHex,emissive:tintHex,emissiveIntensity:2.4,metalness:.2,roughness:.15})
    activePlumeMat=makePrehensilePlumeMat(tintHex)
    const plumeGeo=new T.CylinderGeometry(.018,.068,.42,10,1,true)
    plumeGeo.rotateX(PI*.5)
    plumeGeo.translate(0,0,.24)

    const distToSentry=sentryPos.distanceTo(playerPos)
    const sy=sin(yaw),cy=cos(yaw)
    PART_DEFS.forEach((def,idx)=>{
      const g=new T.Group()
      const piece=new T.Mesh(buildModuleGeometry(def.kind),def.slot===4?accentMat:shellMat)
      piece.castShadow=true
      g.add(piece)
      if(def.reactor){
        const core=new T.Mesh(new T.CylinderGeometry(.058,.058,.03,16),glowMat)
        core.rotation.x=PI*.5;core.position.z=-.105
        g.add(core)
      }
      if(def.kind==='helmet'){
        const visor=new T.Mesh(new T.TorusGeometry(.088,.014,6,14,PI*.75),glowMat)
        visor.position.set(0,.02,-.095);visor.rotation.z=PI*.125
        g.add(visor)
      }
      const plume=new T.Mesh(plumeGeo,activePlumeMat)
      g.add(plume)

      const start=distToSentry>4.5
        ?sentryPos.clone().add(new V(def.target[0]*1.5,def.target[1]+.4,def.target[2]))
        :new V(
          playerPos.x+sy*(16+idx*2.4)+cy*((idx%2?1:-1)*(5+idx*.7)),
          playerPos.y+6+idx*1.8,
          playerPos.z+cy*(16+idx*2.4)-sy*((idx%2?1:-1)*(5+idx*.7))
        )
      const apex=new V(
        (start.x+playerPos.x)*.5+((idx%2?1:-1)*(3.4+idx*.45)),
        max(start.y,playerPos.y)+3.2+(idx%3)*1.4,
        (start.z+playerPos.z)*.5
      )
      g.position.copy(start)
      piecesGroup.add(g)
      flyingPieces.push({
        def,mesh:g,plume,
        start,apex,
        latched:false
      })
    })

    sound?.click?.()
    voice?.('Prehensile propulsion online. Deploying Mark 42 remote armor modules.',true)
    notify?.(`Prehensile Suit-Up   /   Summoning ${suits[suitIndex]?.title||'Armor'} modules!`,1.7)
    return true
  }

  function reset(){
    if(!active)return
    active=false;calling=false;callTime=0
    clearPieces()
    root.visible=false
    if(hero?.root)hero.root.visible=true
  }

  const targetWorld=new V(),curvePt=new V(),fwdVec=new V()

  function update({dt,time,pos,vel,yaw,pitch,pressed,analogForward=0,analogSide=0}){
    if(!active)return false
    if(hero?.root)hero.root.visible=false

    const fwd=(analogForward||(+pressed('KeyW'))-(+pressed('KeyS')))
    const str=(analogSide||(+pressed('KeyD'))-(+pressed('KeyA')))
    const sprinting=pressed('ShiftLeft','ShiftRight')
    const walkSpd=sprinting?6.8:3.3
    const len=Math.hypot(fwd,str)
    const sy=sin(yaw),cy=cos(yaw)

    if(len>0){
      const nf=fwd/len,ns=str/len
      const vx=(-sy*nf+cy*ns)*walkSpd
      const vz=(-cy*nf-sy*ns)*walkSpd
      fwdVec.set(vx,0,vz).normalize()
      const wall=trace(pos.clone().setY(pos.y+.95),fwdVec,Math.hypot(vx,vz)*dt+.18,.18,false)
      if(!wall){
        vel.x=vx;vel.z=vz
      }else{
        vel.x=0;vel.z=0
      }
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
    const downHit=trace(pos.clone().setY(pos.y+1.15),down,1.35-min(0,vel.y)*dt,.14,true)
    const floorY=downHit?max(groundY,downHit.point.y+.021):groundY
    const onGround=pos.y<=floorY+.06&&vel.y<=.1
    if(onGround){
      pos.y=floorY
      vel.y=pressed('Space')?7.8:0
    }else{
      vel.y=max(-44,vel.y-26*dt)
      pos.y=max(groundY,pos.y+vel.y*dt)
    }
    pos.x+=vel.x*dt;pos.z+=vel.z*dt

    const horizSpd=Math.hypot(vel.x,vel.z)
    walkWeight+=((horizSpd>.2&&onGround?1:0)-walkWeight)*(1-Math.exp(-dt*10))
    if(walkWeight<.003&&horizSpd<=.2)walkWeight=0
    runBlend+=((sprinting&&horizSpd>.2&&onGround?1:0)-runBlend)*(1-Math.exp(-dt*8))
    if(horizSpd>.1&&onGround){
      walkPhase=(walkPhase+(horizSpd*dt)/(1.38+1.15*runBlend))%1
    }

    tonyHolder.position.copy(pos)
    tonyHolder.rotation.set(0,yaw,0)
    tony.pose({
      phase:walkPhase,
      weight:walkWeight,
      run:runBlend,
      time,
      bodyYaw:PI+bodyOffsetYaw,
      lookYaw:-bodyOffsetYaw*.65,
      lookPitch:pitch,
      turnRate,
      callArm:calling?min(1,callTime*5):0
    })

    if(calling){
      callTime+=dt
      if(activePlumeMat)activePlumeMat.uniforms.clock.value=time
      const flightDur=.68
      let allLatched=true
      for(let i=0;i<flyingPieces.length;i++){
        const p=flyingPieces[i]
        const [tx,ty,tz]=p.def.target
        targetWorld.set(
          pos.x+cy*tx+sy*tz,
          pos.y+ty,
          pos.z-sy*tx+cy*tz
        )
        const u=T.MathUtils.clamp((callTime-p.def.delay)/flightDur,0,1)
        if(u<1){
          allLatched=false
          const inv=1-u
          curvePt.set(
            inv*inv*p.start.x+2*inv*u*p.apex.x+u*u*targetWorld.x,
            inv*inv*p.start.y+2*inv*u*p.apex.y+u*u*targetWorld.y,
            inv*inv*p.start.z+2*inv*u*p.apex.z+u*u*targetWorld.z
          )
          p.mesh.position.copy(curvePt)
          p.mesh.lookAt(targetWorld)
          p.plume.visible=u>0
        }else{
          p.mesh.position.copy(targetWorld)
          p.mesh.rotation.set(0,yaw+bodyOffsetYaw,0)
          p.plume.visible=false
          if(!p.latched){
            p.latched=true
            latchCount++
            sound?.latch?.(latchCount%4)
            fx?.flash?.(targetWorld,suits[suitIndex]?.color??0x68e8ff,.95,.07)
            if(latchCount%2===0)fx?.wave?.(targetWorld,2.6)
          }
        }
      }
      if(allLatched&&callTime>=1.22){
        active=false;calling=false
        clearPieces()
        root.visible=false
        if(hero?.root)hero.root.visible=true
        fx?.wave?.(pos.clone().setY(pos.y+1.1),6.5)
        sound?.impact?.(false)
        onComplete?.(!onGround)
        notify?.(`${suits[suitIndex]?.title||'Armor'}   /   Prehensile assembly complete!`,1.4)
      }
    }
    return true
  }

  return {
    stepOut,callArmor,reset,update,
    get active(){return active},
    get calling(){return calling},
    get latchedPieces(){return latchCount},
    stats:()=>({active,calling,latchedPieces:latchCount,walkPhase,walkWeight})
  }
}
