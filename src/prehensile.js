import * as T from 'three'
import {createTonyNpc} from './hall.js'

const V=T.Vector3,{sin,cos,PI,max,min}=Math

// Idea 2: Open-City Civilian Tony Stark & Mark 42 Prehensile Remote Suit-Up (Shift + X)
// Lets Tony step out of his armor anywhere in the city (leaving his suit standing sentry),
// walk/sprint/jump on foot using the people21 NPC rig, and call 8 propulsion-driven
// armor modules flying across the city sky onto his body—even mid-air off Stark Tower!
const PART_DEFS=[
  {name:'Left Boot',    target:[ -.13, .22,  0 ], size:[.17,.36,.22], slot:2, delay:.00},
  {name:'Right Boot',   target:[  .13, .22,  0 ], size:[.17,.36,.22], slot:2, delay:.07},
  {name:'Left Greave',  target:[ -.14, .64,  0 ], size:[.18,.40,.20], slot:4, delay:.14},
  {name:'Right Greave', target:[  .14, .64,  0 ], size:[.18,.40,.20], slot:4, delay:.20},
  {name:'Left Gauntlet',target:[ -.32,1.15,  0 ], size:[.15,.44,.16], slot:2, delay:.27},
  {name:'Right Gauntlet',target:[ .32,1.15,  0 ], size:[.15,.44,.16], slot:2, delay:.33},
  {name:'Chestplate',   target:[    0,1.28,  0 ], size:[.46,.54,.28], slot:2, delay:.41, reactor:true},
  {name:'Helmet',       target:[    0,1.72,  0 ], size:[.24,.27,.25], slot:4, delay:.50}
]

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
  let sentryYaw=0,suitIndex=0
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
  }

  function stepOut({suit,pos,vel,yaw,onStepOut}){
    if(active)return false
    active=true
    calling=false;callTime=0;latchCount=0
    suitIndex=suit
    walkPhase=0;walkWeight=0;runBlend=0;bodyOffsetYaw=0;turnRate=0
    clearPieces()

    // Park the empty sentry armor slightly behind/beside Tony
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
      const box=new T.Mesh(new T.BoxGeometry(.48,1.72,.28),new T.MeshStandardMaterial({color:pal[2],metalness:.82,roughness:.22}))
      box.position.y=.86
      sentryHolder.add(box)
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
    const shellMat=new T.MeshStandardMaterial({color:pal[2],metalness:.86,roughness:.2})
    const accentMat=new T.MeshStandardMaterial({color:pal[4],metalness:.88,roughness:.18})
    const glowMat=new T.MeshBasicMaterial({color:suits[suitIndex]?.color??0x68e8ff})
    const plumeGeo=new T.ConeGeometry(.075,.34,7)
    plumeGeo.rotateX(PI*.5)
    plumeGeo.translate(0,0,.21)

    // If Tony walked very close to the parked suit, launch pieces from dramatic wide aerial vectors too!
    const distToSentry=sentryPos.distanceTo(playerPos)
    const sy=sin(yaw),cy=cos(yaw)
    PART_DEFS.forEach((def,idx)=>{
      const g=new T.Group()
      const piece=new T.Mesh(new T.BoxGeometry(...def.size),def.slot===4?accentMat:shellMat)
      g.add(piece)
      if(def.reactor){
        const core=new T.Mesh(new T.CylinderGeometry(.065,.065,.04,12),glowMat)
        core.rotation.x=PI*.5;core.position.z=-def.size[2]*.52
        g.add(core)
      }
      const plume=new T.Mesh(plumeGeo,glowMat)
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

  function update({dt,time,pos,vel,yaw,pitch,pressed}){
    if(!active)return false
    if(hero?.root)hero.root.visible=false

    // Civilian Tony ground / free-fall movement in the open city
    const fwd=(+pressed('KeyW','ArrowUp'))-(+pressed('KeyS','ArrowDown'))
    const str=(+pressed('KeyD'))-(+pressed('KeyA'))
    const sprinting=pressed('ShiftLeft','ShiftRight')
    const walkSpd=sprinting?6.8:3.3
    const len=Math.hypot(fwd,str)
    const sy=sin(yaw),cy=cos(yaw)

    if(len>0){
      const nf=fwd/len,ns=str/len
      const vx=(-sy*nf+cy*ns)*walkSpd
      const vz=(-cy*nf-sy*ns)*walkSpd
      // Horizontal wall check so civilian Tony doesn't walk through buildings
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

    // Gravity + rooftop/ground support + Space jump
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

    // Advance flying Mark 42 armor pieces along quadratic homing curves onto Tony!
    if(calling){
      callTime+=dt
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
          // Quadratic Bezier homing curve toward Tony's live moving limb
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
            if(latchCount%2===0)fx?.wave?.(targetWorld,2.8)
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
