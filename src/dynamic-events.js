import * as T from 'three'

const V=T.Vector3,{sin,cos,PI,hypot,max,min,atan2}=Math

// Dynamic Open-World Crime & Heroic Set-Piece Events 2.0 (Items 51–55, 57–58)
// Every single event builds a multi-part composite 3D set-piece with bespoke mechanics:
// 51: Real Armored Truck Heist Convoy driving along Manhattan avenues + motorcycle/drone raiders
// 52: High-Rise Rooftop Fire & Civilian Evacuation (flames, smoke plumes, stranded civilians -> Stark Plaza)
// 53: Downed Stark Cargo Jet Wreckage + glowing arc-cell crates enemy drones try to steal
// 54: Roxxon Offshore Oil Barge Spill (burning barge + spreading hazard rings extinguished by Q/cryo)
// 55: Maggia Rooftop Relay Jammer Towers (antenna tower + red laser grid)
// 57: Mid-Air Civilian Catch Event (spinning news/police heli drops falling pilot -> dive-catch mid-air!)
// 58: Time-Limited Bomb Defusal / EMP Sweeps (4–6 hidden rooftop transponders <60s with directional audio pings)

export const EVENT_CATALOG=[
  {id:'heist',   title:'ARMORED TRUCK HEIST',  color:0xffaa28, duration:95, xp:160, radius:20, pos:[-120,0,165],  brief:'Moving Stark armored convoy under attack by motorcycle & drone raiders — intercept!'},
  {id:'fire',    title:'HIGH-RISE FIRE RESCUE',color:0xff4428, duration:95, xp:180, radius:18, pos:[145,52,-120], brief:'Rooftop engulfed in flames — evacuate stranded civilians & fly them to Stark Plaza!'},
  {id:'cargo',   title:'DOWNED STARK CARGO JET',color:0x4ceeff, duration:105,xp:170, radius:22, pos:[-245,0,-210], brief:'Smoking Stark cargo fuselage down — stop thief drones stealing glowing arc-cell crates!'},
  {id:'spill',   title:'ROXXON OIL BARGE SPILL',color:0xa8ff3c, duration:100,xp:185, radius:24, pos:[290,1.2,260], brief:'Burning Roxxon barge spreading hazard rings — trigger Shockwave [Q] or Cryo to extinguish!'},
  {id:'ambush',  title:'MAGGIA RELAY JAMMER',  color:0xff2c6a, duration:90, xp:175, radius:20, pos:[-55,68,85],   brief:'Maggia rooftop jammer tower projecting red laser grid — destroy the dish & emitter!'},
  {id:'heli_catch',title:'MID-AIR CIVILIAN CATCH',color:0x66f0ff,duration:65,xp:210,radius:14, pos:[45,95,-40],   brief:'Spinning news helicopter losing altitude! Dive-catch the falling pilot mid-air!'},
  {id:'bomb_sweep',title:'EMP TRANSPONDER SWEEP',color:0xff5e42,duration:60, xp:220,radius:14, pos:[-80,48,60],   brief:'4 hidden EMP transponders armed across Midtown rooftops — follow J.A.R.V.I.S. pings & defuse <60s!'}
]

function buildArmoredTruckSetPiece(){
  const g=new T.Group()
  const steelMat=new T.MeshStandardMaterial({color:0x2b3440,metalness:.85,roughness:.28})
  const goldMat=new T.MeshStandardMaterial({color:0xd8a842,metalness:.9,roughness:.2})
  const wheelMat=new T.MeshStandardMaterial({color:0x15181c,roughness:.8})
  const sirenMat=new T.MeshBasicMaterial({color:0xffaa28})
  // Armored Stark Reserve truck
  const truck=new T.Group()
  const cab=new T.Mesh(new T.BoxGeometry(2.6,2.1,2.4),steelMat);cab.position.set(0,1.55,-2.5)
  const vault=new T.Mesh(new T.BoxGeometry(2.7,2.45,5.2),steelMat);vault.position.set(0,1.72,1.2)
  const stripe=new T.Mesh(new T.BoxGeometry(2.76,.28,5.0),goldMat);stripe.position.set(0,1.72,1.2)
  const siren=new T.Mesh(new T.BoxGeometry(1.1,.22,.32),sirenMat);siren.position.set(0,2.72,-2.2)
  truck.add(cab,vault,stripe,siren)
  const wheelGeo=new T.CylinderGeometry(.56,.56,.34,12)
  for(const z of [-2.4,1.2,2.8]){
    for(const s of [-1,1]){
      const w=new T.Mesh(wheelGeo,wheelMat)
      w.rotation.z=PI*.5;w.position.set(s*1.38,.56,z)
      truck.add(w)
    }
  }
  g.add(truck)
  // 2 Motorcycle raiders + 2 drone raiders
  const raiders=[]
  const bikeMat=new T.MeshStandardMaterial({color:0x9e2028,metalness:.8,roughness:.3})
  const frameGeo=new T.BoxGeometry(.55,.62,1.9)
  const riderGeo=new T.CapsuleGeometry(.24,.65,4,8)
  const droneGeo=new T.OctahedronGeometry(.65,0)
  const droneRingGeo=new T.TorusGeometry(.85,.07,6,14)
  for(let i=0;i<4;i++){
    const r=new T.Group()
    if(i<2){
      const frame=new T.Mesh(frameGeo,bikeMat)
      const rider=new T.Mesh(riderGeo,steelMat);rider.position.y=.78
      r.add(frame,rider)
    }else{
      const drone=new T.Mesh(droneGeo,bikeMat)
      const ring=new T.Mesh(droneRingGeo,sirenMat);ring.rotation.x=PI*.5
      r.add(drone,ring)
    }
    g.add(r)
    raiders.push({mesh:r,isAir:i>=2,phase:i*PI*.5})
  }
  return {group:g,truck,raiders,siren}
}

function buildRooftopFireSetPiece(){
  const g=new T.Group()
  const fireMat=new T.MeshBasicMaterial({color:0xff5a1f,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false})
  const coreMat=new T.MeshBasicMaterial({color:0xffdc55,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false})
  const smokeMat=new T.MeshBasicMaterial({color:0x22262e,transparent:true,opacity:.48,depthWrite:false})
  const smokeGeo=new T.SphereGeometry(1.6,8,6)
  const flames=[],smokes=[]
  for(let i=0;i<6;i++){
    const a=(i/6)*PI*2,rad=2.5+(i%2)*2.6
    const f=new T.Mesh(new T.ConeGeometry(1.4,4.8+(i%3),8),i%2?fireMat:coreMat)
    f.position.set(cos(a)*rad,2.4,sin(a)*rad)
    g.add(f);flames.push({mesh:f,baseY:2.4,phase:i*1.1})
    const sm=new T.Mesh(smokeGeo,smokeMat)
    sm.position.set(cos(a)*rad,6+i*1.4,sin(a)*rad)
    g.add(sm);smokes.push({mesh:sm,phase:i*.9})
  }
  // 2 stranded civilians waving on rooftop edge
  const civMat=new T.MeshStandardMaterial({color:0x3f88d8,roughness:.7})
  const headMat=new T.MeshStandardMaterial({color:0xe8be98,roughness:.7})
  const bodyGeo=new T.CapsuleGeometry(.24,.88,6,10)
  const headGeo=new T.SphereGeometry(.16,8,8)
  const armGeo=new T.CylinderGeometry(.06,.06,.55,6)
  const civs=[]
  for(const s of [-1,1]){
    const c=new T.Group()
    c.position.set(s*4.8,0,-4.2)
    const body=new T.Mesh(bodyGeo,civMat);body.position.y=.92
    const head=new T.Mesh(headGeo,headMat);head.position.y=1.62
    const armL=new T.Mesh(armGeo,civMat);armL.position.set(-.26,1.45,0);armL.rotation.z=.65
    const armR=new T.Mesh(armGeo,civMat);armR.position.set(.26,1.45,0);armR.rotation.z=-.65
    c.add(body,head,armL,armR)
    g.add(c);civs.push({group:c,armL,armR})
  }
  return {group:g,flames,smokes,civs}
}

function buildCargoJetSetPiece(){
  const g=new T.Group()
  const hullMat=new T.MeshStandardMaterial({color:0xcad4e0,metalness:.82,roughness:.28})
  const accentMat=new T.MeshStandardMaterial({color:0x9e1824,metalness:.84,roughness:.24})
  const arcMat=new T.MeshStandardMaterial({color:0x5cf0ff,emissive:0x38e4ff,emissiveIntensity:3.0})
  // Crashed Stark cargo fuselage & broken swept wings
  const fuse=new T.Mesh(new T.CylinderGeometry(1.5,1.8,13.5,12),hullMat)
  fuse.rotation.z=PI*.46;fuse.rotation.y=.25;fuse.position.set(0,1.4,0)
  const wingL=new T.Mesh(new T.BoxGeometry(7.2,.25,2.6),accentMat);wingL.position.set(-1.5,1.6,-3.8);wingL.rotation.y=.35;wingL.rotation.x=.18
  const wingR=new T.Mesh(new T.BoxGeometry(5.5,.25,2.2),hullMat);wingR.position.set(1.2,1.1,3.5);wingR.rotation.y=-.45;wingR.rotation.z=-.24
  g.add(fuse,wingL,wingR)
  // Glowing arc-cell crates & circling thief drones
  const crateGeo=new T.BoxGeometry(1.2,1.0,1.2)
  const coreGeo=new T.BoxGeometry(.7,.7,1.26)
  const thiefGeo=new T.OctahedronGeometry(.72,0)
  const crates=[],thieves=[]
  for(let i=0;i<3;i++){
    const a=i*2.1+.4
    const crate=new T.Group()
    crate.position.set(cos(a)*6.8,.55,sin(a)*6.8)
    crate.add(new T.Mesh(crateGeo,hullMat))
    crate.add(new T.Mesh(coreGeo,arcMat))
    g.add(crate);crates.push(crate)
    const d=new T.Mesh(thiefGeo,accentMat)
    g.add(d);thieves.push({mesh:d,phase:a})
  }
  return {group:g,crates,thieves}
}

function buildOilBargeSetPiece(){
  const g=new T.Group()
  const bargeMat=new T.MeshStandardMaterial({color:0x2b2d30,metalness:.65,roughness:.55})
  const tankMat=new T.MeshStandardMaterial({color:0x9b2c1d,metalness:.55,roughness:.42})
  const hazardMat=new T.MeshBasicMaterial({color:0xa8ff3c,transparent:true,opacity:.68,side:T.DoubleSide})
  const hull=new T.Mesh(new T.BoxGeometry(10.5,2.4,24),bargeMat);hull.position.y=1.1
  const bridge=new T.Mesh(new T.BoxGeometry(6.2,3.4,4.2),bargeMat);bridge.position.set(0,3.8,8.5)
  g.add(hull,bridge)
  const tankGeo=new T.CylinderGeometry(2.4,2.4,4.2,14)
  for(const z of [-6,0,5]){
    const tank=new T.Mesh(tankGeo,tankMat)
    tank.rotation.z=PI*.5;tank.position.set(0,3.1,z)
    g.add(tank)
  }
  const spillRings=[]
  for(let i=0;i<3;i++){
    const r=new T.Mesh(new T.RingGeometry(5+i*4.5,6.8+i*4.5,28),hazardMat)
    r.rotation.x=-PI*.5;r.position.y=.18+i*.02
    g.add(r);spillRings.push(r)
  }
  return {group:g,spillRings}
}

function buildJammerTowerSetPiece(){
  const g=new T.Group()
  const towerMat=new T.MeshStandardMaterial({color:0x232630,metalness:.88,roughness:.28})
  const laserMat=new T.MeshBasicMaterial({color:0xff2052,transparent:true,opacity:.82,blending:T.AdditiveBlending,depthWrite:false})
  const mast=new T.Mesh(new T.CylinderGeometry(.35,.95,11.5,6),towerMat);mast.position.y=5.75
  const dish=new T.Mesh(new T.CylinderGeometry(2.6,.4,.9,14),towerMat);dish.position.set(0,11.6,0);dish.rotation.x=.42
  const emitter=new T.Mesh(new T.SphereGeometry(.75,10,8),laserMat);emitter.position.set(0,12.1,0)
  g.add(mast,dish,emitter)
  const laserGeo=new T.CylinderGeometry(.09,.09,18,6)
  const lasers=[]
  for(let i=0;i<6;i++){
    const a=(i/6)*PI*2
    const beam=new T.Mesh(laserGeo,laserMat)
    beam.position.set(cos(a)*9,8.5,sin(a)*9)
    beam.rotation.z=PI*.5;beam.rotation.y=-a
    g.add(beam);lasers.push(beam)
  }
  return {group:g,dish,emitter,lasers}
}

function buildSpinningHeliSetPiece(){
  const g=new T.Group()
  const bodyMat=new T.MeshStandardMaterial({color:0x1f4e8c,metalness:.75,roughness:.3})
  const stripeMat=new T.MeshStandardMaterial({color:0xffffff,metalness:.4,roughness:.4})
  const heli=new T.Group()
  const cab=new T.Mesh(new T.BoxGeometry(2.1,1.6,4.2),bodyMat)
  const tail=new T.Mesh(new T.BoxGeometry(.45,.45,4.6),stripeMat);tail.position.set(0,.25,4.1)
  const rotor=new T.Mesh(new T.BoxGeometry(8.2,.08,.36),stripeMat);rotor.position.y=1.18
  heli.add(cab,tail,rotor)
  heli.position.y=16
  g.add(heli)
  // Falling civilian pilot with bright orange flight suit & safety flare beacon
  const pilot=new T.Group()
  const pSuit=new T.Mesh(new T.CapsuleGeometry(.28,.95,6,10),new T.MeshStandardMaterial({color:0xff7722,emissive:0xff4400,emissiveIntensity:.6}))
  const pHead=new T.Mesh(new T.SphereGeometry(.18,8,8),new T.MeshStandardMaterial({color:0xffffff,roughness:.2}))
  pHead.position.y=.72
  const pRing=new T.Mesh(new T.TorusGeometry(1.15,.08,8,20),new T.MeshBasicMaterial({color:0x66f0ff}))
  pilot.add(pSuit,pHead,pRing)
  pilot.position.set(0,12,0)
  g.add(pilot)
  return {group:g,heli,rotor,pilot,pRing}
}

let _transponderGeo=null,_transponderMat=null
function buildBombTransponderMesh(){
  if(!_transponderGeo){
    _transponderGeo={
      box:new T.BoxGeometry(.95,.62,.95),
      core:new T.SphereGeometry(.32,10,8),
      pulse:new T.TorusGeometry(1.6,.09,8,20)
    }
    _transponderMat={
      box:new T.MeshStandardMaterial({color:0x1b2028,metalness:.85,roughness:.3}),
      core:new T.MeshStandardMaterial({color:0xff3322,emissive:0xff2211,emissiveIntensity:3.4}),
      pulse:new T.MeshBasicMaterial({color:0xff5533,transparent:true,opacity:.8})
    }
  }
  const g=new T.Group()
  const box=new T.Mesh(_transponderGeo.box,_transponderMat.box)
  const core=new T.Mesh(_transponderGeo.core,_transponderMat.core)
  core.position.y=.48
  const pulse=new T.Mesh(_transponderGeo.pulse,_transponderMat.pulse)
  pulse.rotation.x=PI*.5;pulse.position.y=.12
  g.add(box,core,pulse)
  g.userData.sharedAssets=true
  return {group:g,pulse}
}

export function createDynamicEvents({scene,land,notify,sound,fx,progression,voice}={}){
  const root=new T.Group()
  root.name='Dynamic Open-World Events'
  scene?.add?.(root)

  const beaconGeo=new T.CylinderGeometry(.85,2.2,175,14,1,true)
  const ringGeo=new T.TorusGeometry(11,.45,10,36)
  const _tmpA=new V(),_up=new V(0,1,0)

  const activeEvents=[]
  let nextSpawnTimer=18
  let eventSeq=0

  function disposeEventVisual(vis){
    if(!vis?.group)return
    const geos=new Set(),mats=new Set()
    vis.group.traverse(obj=>{
      let shared=false
      let p=obj
      while(p){if(p.userData?.sharedAssets){shared=true;break}p=p.parent}
      if(shared)return
      if(obj.geometry&&obj.geometry!==beaconGeo&&obj.geometry!==ringGeo)geos.add(obj.geometry)
      if(obj.material){
        for(const m of Array.isArray(obj.material)?obj.material:[obj.material])mats.add(m)
      }
    })
    for(const g of geos)g.dispose?.()
    for(const m of mats)m.dispose?.()
  }

  function makeEventVisual(def,p){
    const g=new T.Group()
    g.position.set(p[0],p[1],p[2])
    const mat=new T.MeshBasicMaterial({color:def.color,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false})
    const beam=new T.Mesh(beaconGeo,mat)
    beam.position.y=88
    g.add(beam)

    const ringMat=new T.MeshBasicMaterial({color:def.color,transparent:true,opacity:.78})
    const ring=new T.Mesh(ringGeo,ringMat)
    ring.rotation.x=PI*.5
    ring.position.y=.8
    g.add(ring)

    let piece=null
    if(def.id==='heist')piece=buildArmoredTruckSetPiece()
    else if(def.id==='fire')piece=buildRooftopFireSetPiece()
    else if(def.id==='cargo')piece=buildCargoJetSetPiece()
    else if(def.id==='spill')piece=buildOilBargeSetPiece()
    else if(def.id==='ambush')piece=buildJammerTowerSetPiece()
    else if(def.id==='heli_catch')piece=buildSpinningHeliSetPiece()

    if(piece)g.add(piece.group)

    // Item 58: 4 Rooftop EMP Transponders
    const transponders=[]
    if(def.id==='bomb_sweep'){
      const offsets=[[0,0,0],[46,4,-34],[-42,6,-50],[28,-2,48]]
      for(const off of offsets){
        const bm=buildBombTransponderMesh()
        const tx=p[0]+off[0],tz=p[2]+off[2]
        const ty=max(p[1]+off[1],(land?.ground?.(tx,tz)??0)+.2)
        bm.group.position.set(tx-p[0],ty-p[1],tz-p[2])
        g.add(bm.group)
        transponders.push({mesh:bm.group,pulse:bm.pulse,worldPos:new V(tx,ty,tz),defused:false})
      }
    }

    root.add(g)
    return {group:g,beam,beamMat:mat,ring,piece,transponders}
  }

  function spawn(forcedId=null){
    if(activeEvents.length>=2)return activeEvents[0]
    const candidates=EVENT_CATALOG.filter(c=>!activeEvents.some(e=>e.def.id===c.id))
    if(!candidates.length)return null
    const def=(forcedId&&EVENT_CATALOG.find(c=>c.id===forcedId))||candidates[Math.floor(Math.random()*candidates.length)]
    const jitterX=forcedId?0:(Math.random()-.5)*24
    const jitterZ=forcedId?0:(Math.random()-.5)*24
    const px=def.pos[0]+jitterX,pz=def.pos[2]+jitterZ
    const py=def.pos[1]>2?def.pos[1]:max(def.pos[1],land?.ground?.(px,pz)??0)
    const pos=new V(px,py,pz)
    const vis=makeEventVisual(def,[pos.x,pos.y,pos.z])
    const ev={
      uid:++eventSeq,
      def,
      pos,
      originPos:pos.clone(),
      angle:0,
      centerX:px-42,
      centerZ:pz,
      timeLeft:def.duration,
      progress:0,
      hp:100,
      carryingCiv:false,
      pilotCaught:false,
      pilotY:py+12,
      pingTimer:0,
      vis
    }
    activeEvents.push(ev)
    sound?.click?.()
    notify?.(`ALERT: ${def.title}   /   ${def.brief}`,3.4)
    voice?.(`${def.title}. Coordinates locked on your HUD.`,true)
    return ev
  }

  function resolveEvent(idx,success){
    const ev=activeEvents[idx]
    if(!ev)return
    root.remove(ev.vis.group)
    disposeEventVisual(ev.vis)
    activeEvents.splice(idx,1)
    if(success){
      _tmpA.set(ev.pos.x,ev.pos.y+3,ev.pos.z)
      fx?.wave?.(_tmpA,22)
      _tmpA.y+=1
      fx?.flash?.(_tmpA,ev.def.color,2.8,.22)
      sound?.prime?.(1)
      progression?.award?.(ev.def.xp,'events')
      if(ev.def.id==='fire'||ev.def.id==='cargo'||ev.def.id==='heli_catch')progression?.award?.(45,'rescues')
      notify?.(`RESOLVED: ${ev.def.title}   /   +${ev.def.xp} XP`,2.4)
      voice?.(`${ev.def.title} resolved. Outstanding work, sir.`,true)
    }else{
      notify?.(`EVENT EXPIRED: ${ev.def.title}`,1.8)
    }
  }

  function damage(point,radius,amount,kind='beam'){
    let hits=0
    for(let i=activeEvents.length-1;i>=0;i--){
      const ev=activeEvents[i]
      if(ev.def.id==='heli_catch')continue
      if(ev.def.id==='bomb_sweep'){
        for(const tp of ev.vis.transponders){
          if(!tp.defused&&tp.worldPos.distanceTo(point)<=radius+5){
            tp.defused=true;tp.mesh.visible=false;hits++
            fx?.flash?.(tp.worldPos,0x5cecff,2.2,.14)
            sound?.prime?.(0)
            const rem=ev.vis.transponders.filter(t=>!t.defused).length
            ev.progress=((ev.vis.transponders.length-rem)/ev.vis.transponders.length)*100
            notify?.(rem>0?`EMP TRANSPONDER DEFUSED   /   ${rem} remaining!`:'ALL EMP TRANSPONDERS DEFUSED!',1.8)
            if(rem===0){resolveEvent(i,true);break}
          }
        }
        continue
      }
      if(hypot(point.x-ev.pos.x,point.z-ev.pos.z)<=ev.def.radius+radius&&Math.abs(point.y-(ev.pos.y+5))<=22+radius){
        const mult=(ev.def.id==='spill'&&(kind==='shock'||kind==='cryo'))?2.2:1
        ev.hp-=amount*.55*mult
        ev.progress=min(100,ev.progress+amount*.6*mult)
        _tmpA.set(ev.pos.x,ev.pos.y+5,ev.pos.z)
        fx?.hit?.(_tmpA,_up,1.4)
        hits++
        if(ev.hp<=0||ev.progress>=100)resolveEvent(i,true)
      }
    }
    return hits
  }

  function update(dt,time,playerPos,activeMap='city',inPatrol=false){
    const allowed=activeMap==='city'&&inPatrol
    root.visible=allowed
    if(!allowed){
      if(activeEvents.length>0)clear()
      return
    }

    nextSpawnTimer-=dt
    if(nextSpawnTimer<=0&&activeEvents.length<1){
      spawn()
      nextSpawnTimer=48+Math.random()*28
    }

    for(let i=activeEvents.length-1;i>=0;i--){
      const ev=activeEvents[i]
      ev.timeLeft-=dt
      ev.vis.ring.rotation.z=time*1.3
      ev.vis.ring.scale.setScalar(1+.12*sin(time*4.5+ev.uid))
      ev.vis.beamMat.opacity=.14+.06*sin(time*5.2)

      // Animate bespoke set-pieces
      const piece=ev.vis.piece
      if(ev.def.id==='heist'&&piece){
        // Convoy drives continuously from its spawn point along an avenue loop (zero frame-1 teleport)
        ev.angle+=dt*.18
        const nx=ev.centerX+cos(ev.angle)*42
        const nz=ev.centerZ+sin(ev.angle)*42
        const ny=max(0,land?.ground?.(nx,nz)??0)
        const prevX=ev.pos.x,prevZ=ev.pos.z
        ev.pos.set(nx,ny,nz)
        ev.vis.group.position.copy(ev.pos)
        if(hypot(prevX-nx,prevZ-nz)>1e-4)piece.truck.rotation.y=atan2(prevX-nx,prevZ-nz)
        for(const r of piece.raiders){
          const a=time*2.2+r.phase
          r.mesh.position.set(cos(a)*8.5,r.isAir?5.2+sin(a*2)*.9:.45,sin(a)*8.5)
          r.mesh.rotation.y=-a
        }
      }else if(ev.def.id==='fire'&&piece){
        for(const f of piece.flames){
          f.mesh.scale.set(1+.18*sin(time*9+f.phase),1+.28*sin(time*12+f.phase),1+.18*cos(time*8+f.phase))
        }
        for(const sm of piece.smokes){
          sm.mesh.position.y=6+((time*2.5+sm.phase)%10)
        }
        for(const c of piece.civs){
          c.armL.rotation.z=.65+.35*sin(time*9)
          c.armR.rotation.z=-.65-.35*sin(time*9)
        }
        if(playerPos){
          if(!ev.carryingCiv){
            const d=hypot(playerPos.x-ev.pos.x,playerPos.z-ev.pos.z)
            if(d<ev.def.radius&&Math.abs(playerPos.y-(ev.pos.y+3))<18){
              ev.carryingCiv=true
              ev.progress=max(ev.progress,55)
              for(const c of piece.civs)c.group.visible=false
              sound?.prime?.(0)
              notify?.('CIVILIANS ABOARD!   /   Fly to Stark Plaza or touch down safely at street level!',2.8)
            }
          }else{
            const gy=max(0,land?.ground?.(playerPos.x,playerPos.z)??0)
            const atPlaza=hypot(playerPos.x-52,playerPos.z)<42&&playerPos.y<gy+28
            const landedStreet=playerPos.y<=gy+3.2&&gy<8
            if(atPlaza||landedStreet){
              ev.progress=100
              resolveEvent(i,true);continue
            }
          }
        }
      }else if(ev.def.id==='cargo'&&piece){
        for(const th of piece.thieves){
          const a=time*2.0+th.phase
          th.mesh.position.set(cos(a)*7.5,2.6+sin(a*2.4)*1.1,sin(a)*7.5)
          th.mesh.rotation.y=time*3
        }
      }else if(ev.def.id==='spill'&&piece){
        for(let s=0;s<piece.spillRings.length;s++){
          const r=piece.spillRings[s]
          r.scale.setScalar(1+.16*sin(time*2.5+s*1.5))
        }
      }else if(ev.def.id==='ambush'&&piece){
        piece.dish.rotation.y=time*1.6
        piece.emitter.scale.setScalar(1+.22*sin(time*10))
        for(let l=0;l<piece.lasers.length;l++){
          piece.lasers[l].visible=(Math.floor(time*6+l)%3)!==0
        }
      }else if(ev.def.id==='heli_catch'&&piece){
        piece.heli.rotation.y+=dt*4.5
        piece.rotor.rotation.y+=dt*32
        if(!ev.pilotCaught){
          ev.pilotY=max(2,ev.pilotY-dt*5.5)
          piece.pilot.position.y=ev.pilotY-ev.pos.y
          piece.pRing.rotation.y=time*4
          if(playerPos){
            _tmpA.set(ev.pos.x,ev.pilotY,ev.pos.z)
            if(playerPos.distanceTo(_tmpA)<8.5){
              ev.pilotCaught=true
              piece.pilot.visible=false
              ev.progress=60
              sound?.prime?.(0)
              notify?.('CIVILIAN CAUGHT MID-AIR!   /   Touch down safely on any roof or street!',2.6)
            }
          }
          if(ev.pilotY<=2.1){resolveEvent(i,false);continue}
        }else if(playerPos){
          const gy=max(0,land?.ground?.(playerPos.x,playerPos.z)??0)
          if(playerPos.y<=gy+3.2||ev.progress>=100){
            resolveEvent(i,true);continue
          }
        }
      }else if(ev.def.id==='bomb_sweep'){
        let nearest=null,bestD=1e9
        for(const tp of ev.vis.transponders){
          if(tp.defused)continue
          tp.pulse.scale.setScalar(1+.35*sin(time*8))
          if(playerPos){
            const d=playerPos.distanceTo(tp.worldPos)
            if(d<bestD){bestD=d;nearest=tp}
            if(d<5.2){
              tp.defused=true;tp.mesh.visible=false
              fx?.flash?.(tp.worldPos,0x5cecff,2.4,.14)
              sound?.prime?.(0)
              const rem=ev.vis.transponders.filter(t=>!t.defused).length
              ev.progress=((ev.vis.transponders.length-rem)/ev.vis.transponders.length)*100
              notify?.(rem>0?`EMP TRANSPONDER DEFUSED   /   ${rem} remaining!`:'ALL EMP TRANSPONDERS DEFUSED!',1.8)
              if(rem===0){resolveEvent(i,true);break}
            }
          }
        }
        if(nearest&&activeEvents[i]===ev){
          ev.pingTimer-=dt
          if(ev.pingTimer<=0){
            ev.pingTimer=max(.28,min(1.6,bestD/55))
            sound?.click?.()
          }
        }
      }

      // Proximity heroic containment for standard events (fire uses rescue pickup/drop-off)
      if(activeEvents[i]===ev&&playerPos&&ev.def.id!=='heli_catch'&&ev.def.id!=='bomb_sweep'&&ev.def.id!=='fire'){
        const d=hypot(playerPos.x-ev.pos.x,playerPos.z-ev.pos.z)
        const dy=Math.abs(playerPos.y-(ev.pos.y+4))
        if(d<ev.def.radius&&dy<24){
          ev.progress=min(100,ev.progress+dt*36)
          if(ev.progress>=100){resolveEvent(i,true);continue}
        }
      }
      if(activeEvents[i]===ev&&ev.timeLeft<=0){resolveEvent(i,false)}
    }
  }

  function clear(){
    while(activeEvents.length){
      const ev=activeEvents.pop()
      root.remove(ev.vis.group)
      disposeEventVisual(ev.vis)
    }
    nextSpawnTimer=18
  }

  function listBlips(){
    return activeEvents.map(ev=>({
      id:ev.def.id,
      title:ev.def.title,
      x:ev.pos.x,
      y:ev.pos.y,
      z:ev.pos.z,
      color:ev.def.color,
      timeLeft:Math.max(0,Math.ceil(ev.timeLeft)),
      progress:Math.round(ev.progress)
    }))
  }

  function hudSummary(){
    if(!activeEvents.length)return ''
    const ev=activeEvents[0]
    if(ev.def.id==='heli_catch'&&ev.pilotCaught)return `CIVILIAN CAUGHT · LAND SAFELY · ${Math.max(0,Math.ceil(ev.timeLeft))}s`
    return `${ev.def.title} · ${Math.max(0,Math.ceil(ev.timeLeft))}s · ${Math.round(ev.progress)}%`
  }

  return {
    root,spawn,damage,update,clear,listBlips,hudSummary,
    get activeCount(){return activeEvents.length}
  }
}
