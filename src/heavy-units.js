import * as T from 'three'

const V=T.Vector3,{sin,cos,PI,max,min,hypot,atan2}=Math

// Escalating City Threat Levels (1–5, Item 48) +
// Destructible Enemy Heavy Tanks / Armored APCs & Twin-Rotor Hammer Assault Gunships (Item 50)

export const THREAT_LEVELS=[
  {level:1,minHeat:0,  label:'LEVEL 1 · STREET DRONES',      color:'#5cecff',tanks:0,gunships:0},
  {level:2,minHeat:30, label:'LEVEL 2 · HAMMER SKIMMERS',    color:'#9be862',tanks:0,gunships:1},
  {level:3,minHeat:75, label:'LEVEL 3 · ARMORED APCs',       color:'#ffd85c',tanks:1,gunships:1},
  {level:4,minHeat:135,label:'LEVEL 4 · HEAVY TANKS & GUNSHIPS',color:'#ff8e3c',tanks:2,gunships:2},
  {level:5,minHeat:210,label:'LEVEL 5 · BOSS DROP-IN ALERT', color:'#ff3b48',tanks:2,gunships:2,bossAlert:true}
]

export function computeThreatLevel(heat){
  const h=Math.max(0,heat||0)
  let current=THREAT_LEVELS[0]
  for(const t of THREAT_LEVELS){
    if(h>=t.minHeat)current=t
  }
  return current
}

// Shared static geometries across spawned tanks/gunships (never disposed on unit death)
let _tankGeo=null,_gunshipGeo=null
function getTankGeo(){
  if(_tankGeo)return _tankGeo
  _tankGeo={
    lowerHull:new T.BoxGeometry(3.5,1.05,6.6),
    glacis:new T.BoxGeometry(3.2,.68,5.2),
    frontSlope:new T.BoxGeometry(3.1,.72,1.65),
    trackPod:new T.BoxGeometry(.72,1.08,6.8),
    skirt:new T.BoxGeometry(.18,.56,6.5),
    wheel:new T.CylinderGeometry(.38,.38,.52,10),
    headlamp:new T.BoxGeometry(.36,.16,.12),
    turretCore:new T.CylinderGeometry(1.18,1.55,.88,8),
    turretRear:new T.BoxGeometry(1.75,.72,1.45),
    visor:new T.BoxGeometry(.85,.18,.24),
    optic:new T.CylinderGeometry(.24,.28,.34,10),
    barrel:new T.CylinderGeometry(.11,.15,3.8,10),
    muzzle:new T.TorusGeometry(.13,.035,6,12)
  }
  return _tankGeo
}
function getGunshipGeo(){
  if(_gunshipGeo)return _gunshipGeo
  _gunshipGeo={
    fuselage:new T.BoxGeometry(2.4,1.65,7.4),
    nose:new T.ConeGeometry(1.35,2.6,4),
    canopy:new T.BoxGeometry(1.75,.78,2.5),
    tail:new T.BoxGeometry(.95,.82,4.4),
    tailFin:new T.BoxGeometry(.14,1.55,1.35),
    chinGun:new T.CylinderGeometry(.14,.16,1.65,8),
    searchCone:new T.ConeGeometry(2.6,14,12,1,true),
    blade:new T.BoxGeometry(3.4,.06,.24),
    wing:new T.BoxGeometry(3.1,.28,1.35),
    shroud:new T.TorusGeometry(1.85,.18,8,20),
    cap:new T.CylinderGeometry(.26,.32,.46,10),
    pod:new T.CylinderGeometry(.32,.36,1.8,8),
    podGlow:new T.CircleGeometry(.24,10)
  }
  return _gunshipGeo
}

// High-craft composite 3D Enemy Heavy Tank / Armored APC
function buildHeavyTankMesh(){
  const geo=getTankGeo()
  const g=new T.Group()
  g.name='Enemy Heavy Tank APC'
  const hullMat=new T.MeshStandardMaterial({color:0x363e38,metalness:.78,roughness:.36})
  const armorMat=new T.MeshStandardMaterial({color:0x4b554c,metalness:.84,roughness:.28})
  const darkMat=new T.MeshStandardMaterial({color:0x1a1e20,metalness:.65,roughness:.58})
  const glowMat=new T.MeshStandardMaterial({color:0xff6633,emissive:0xff5522,emissiveIntensity:2.6,roughness:.2})

  const lowerHull=new T.Mesh(geo.lowerHull,hullMat)
  lowerHull.position.y=.92
  lowerHull.castShadow=true;lowerHull.receiveShadow=true
  const glacis=new T.Mesh(geo.glacis,armorMat)
  glacis.position.set(0,1.52,-.2)
  glacis.castShadow=true
  const frontSlope=new T.Mesh(geo.frontSlope,armorMat)
  frontSlope.position.set(0,1.32,-3.05);frontSlope.rotation.x=.38
  for(const s of [-1,1]){
    const trackPod=new T.Mesh(geo.trackPod,darkMat)
    trackPod.position.set(s*1.82,.62,0)
    const skirt=new T.Mesh(geo.skirt,armorMat)
    skirt.position.set(s*2.18,.98,0)
    g.add(trackPod,skirt)
    for(let w=-2.4;w<=2.4;w+=1.2){
      const wheel=new T.Mesh(geo.wheel,hullMat)
      wheel.rotation.z=PI*.5
      wheel.position.set(s*1.82,.42,w)
      g.add(wheel)
    }
    const headlamp=new T.Mesh(geo.headlamp,glowMat)
    headlamp.position.set(s*1.15,1.25,-3.35)
    g.add(headlamp)
  }
  const turret=new T.Group()
  turret.position.set(0,2.08,-.25)
  const turretCore=new T.Mesh(geo.turretCore,armorMat)
  turretCore.castShadow=true
  const turretRear=new T.Mesh(geo.turretRear,hullMat)
  turretRear.position.set(0,.05,1.1)
  const visor=new T.Mesh(geo.visor,glowMat)
  visor.position.set(0,.34,-.98)
  const optic=new T.Mesh(geo.optic,darkMat)
  optic.position.set(.55,.58,.25)
  turret.add(turretCore,turretRear,visor,optic)
  for(const s of [-.22,.22]){
    const barrel=new T.Mesh(geo.barrel,darkMat)
    barrel.rotation.x=PI*.5
    barrel.position.set(s,.06,-2.55)
    const muzzle=new T.Mesh(geo.muzzle,glowMat)
    muzzle.position.set(s,.06,-4.42)
    turret.add(barrel,muzzle)
  }
  g.add(lowerHull,glacis,frontSlope,turret)
  return {group:g,turret,glowMat,mats:[hullMat,armorMat,darkMat,glowMat]}
}

// High-craft composite 3D Twin-Rotor Hammer Assault Gunship
function buildHammerGunshipMesh(){
  const geo=getGunshipGeo()
  const g=new T.Group()
  g.name='Twin-Rotor Hammer Assault Gunship'
  const bodyMat=new T.MeshStandardMaterial({color:0x2b333b,metalness:.85,roughness:.26})
  const trimMat=new T.MeshStandardMaterial({color:0x7e8a98,metalness:.88,roughness:.22})
  const glassMat=new T.MeshStandardMaterial({color:0x111a26,metalness:.94,roughness:.10,emissive:0xff6b2c,emissiveIntensity:.35})
  const glowMat=new T.MeshStandardMaterial({color:0xffaa38,emissive:0xff8822,emissiveIntensity:2.8,roughness:.18})
  const coneMat=new T.MeshBasicMaterial({color:0xffcc88,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})

  const fuselage=new T.Mesh(geo.fuselage,bodyMat)
  fuselage.castShadow=true
  const nose=new T.Mesh(geo.nose,bodyMat)
  nose.rotation.x=-PI*.5;nose.rotation.z=PI*.25;nose.position.set(0,-.08,-4.9)
  const canopy=new T.Mesh(geo.canopy,glassMat)
  canopy.position.set(0,.78,-2.2);canopy.rotation.x=.22
  const tail=new T.Mesh(geo.tail,bodyMat)
  tail.position.set(0,.42,5.4)
  const tailFinL=new T.Mesh(geo.tailFin,trimMat)
  tailFinL.position.set(-.78,1.08,7.1);tailFinL.rotation.z=.28
  const tailFinR=new T.Mesh(geo.tailFin,trimMat)
  tailFinR.position.set(.78,1.08,7.1);tailFinR.rotation.z=-.28
  const chinGun=new T.Mesh(geo.chinGun,trimMat)
  chinGun.rotation.x=PI*.5;chinGun.position.set(0,-.88,-4.1)
  const searchCone=new T.Mesh(geo.searchCone,coneMat)
  searchCone.position.set(0,-7.6,-3.8)
  g.add(fuselage,nose,canopy,tail,tailFinL,tailFinR,chinGun,searchCone)

  const rotors=[]
  for(const s of [-1,1]){
    const wing=new T.Mesh(geo.wing,bodyMat)
    wing.position.set(s*2.5,.35,-.4)
    const shroud=new T.Mesh(geo.shroud,trimMat)
    shroud.rotation.x=PI*.5;shroud.position.set(s*4.1,.52,-.4)
    const hub=new T.Group()
    hub.position.set(s*4.1,.52,-.4)
    const cap=new T.Mesh(geo.cap,glowMat)
    const b1=new T.Mesh(geo.blade,trimMat)
    const b2=new T.Mesh(geo.blade,trimMat);b2.rotation.y=PI*.5
    hub.add(cap,b1,b2)
    rotors.push(hub)
    const pod=new T.Mesh(geo.pod,trimMat)
    pod.rotation.x=PI*.5;pod.position.set(s*1.9,-.38,-1.1)
    const podGlow=new T.Mesh(geo.podGlow,glowMat)
    podGlow.position.set(s*1.9,-.38,-2.02);podGlow.rotation.y=PI
    g.add(wing,shroud,hub,pod,podGlow)
  }
  return {group:g,rotors,glowMat,mats:[bodyMat,trimMat,glassMat,glowMat,coneMat]}
}

function disposeUnit(u){
  if(!u?.mats)return
  for(const m of u.mats)m?.dispose?.()
  u.mats=null
}

export function createHeavyUnitsSystem(scene,{land,blocks,fx,sound,notify,hitPlayer,onUnitDestroyed,onThreatEscalated,progression}){
  const root=new T.Group()
  root.name='Enemy Heavy Tanks & Hammer Gunships'
  scene.add(root)

  const units=[]
  let heat=0
  let lastLevel=1
  let bossTriggeredAt5=false
  let hudEl=null
  let lastHudKey=''
  const _unitCenter=new V(),_from=new V(),_to=new V(),_dir=new V(),_rayOrigin=new V(),_rayDir=new V(),_up=new V(0,1,0)

  function isBlockedTankSpot(x,z,py){
    if(land?.ground?.isWater?.(x,z))return true
    if(blocks?.solid){
      const hit=blocks.solid(x,py+1.2,z,3.4)
      if(hit)return true
    }else if(blocks?.ray){
      _rayOrigin.set(x,py+45,z)
      _rayDir.set(0,-1,0)
      const h=blocks.ray(_rayOrigin,_rayDir,42,.5)
      if(h&&h.point&&h.point.y>py+1.8)return true
    }
    return false
  }

  function ensureHud(){
    if(hudEl||typeof document==='undefined')return
    hudEl=document.createElement('div')
    hudEl.id='threatLevelHud'
    hudEl.hidden=true
    hudEl.style.cssText='position:fixed;top:128px;right:18px;z-index:42;padding:6px 11px;border-radius:8px;background:rgba(8,14,24,.84);border:1px solid rgba(255,255,255,.18);font:700 11px/1.35 Type,"JetBrains Mono",monospace;color:#e6f2ff;pointer-events:none;font-variant-numeric:tabular-nums;'
    document.body.appendChild(hudEl)
  }

  function syncHud(){
    if(!hudEl)return
    if(heat<=1&&units.length===0){
      if(lastHudKey!=='hidden'){hudEl.hidden=true;lastHudKey='hidden'}
      return
    }
    const info=computeThreatLevel(heat)
    const key=`${info.level}:${info.label}`
    if(key===lastHudKey)return
    lastHudKey=key
    hudEl.hidden=false
    hudEl.style.borderColor=info.color
    hudEl.innerHTML=`<span style="color:${info.color};">THREAT ${info.level}/5</span> · ${info.label.replace(/^LEVEL \d · /,'')}`
  }

  function spawnTank(playerPos){
    const built=buildHeavyTankMesh()
    let x=playerPos.x,z=playerPos.z,y=max(0,land?.ground?.(x,z)??0)+.04,ang=Math.random()*PI*2
    for(let attempt=0;attempt<12;attempt++){
      const candAng=ang+attempt*(PI*2/12)
      const dist=54+Math.random()*28
      const cx=playerPos.x+cos(candAng)*dist
      const cz=playerPos.z+sin(candAng)*dist
      const cy=max(0,land?.ground?.(cx,cz)??0)
      if(!isBlockedTankSpot(cx,cz,cy)){
        x=cx;z=cz;y=cy+.04;ang=candAng
        break
      }
      if(attempt===11){x=cx;z=cz;y=cy+.04;ang=candAng}
    }
    built.group.position.set(x,y,z)
    root.add(built.group)
    const unit={
      kind:'tank',title:'Hammer Heavy Tank',
      mesh:built.group,turret:built.turret,rotors:null,mats:built.mats,
      pos:new V(x,y,z),hp:260,maxHp:260,radius:3.1,height:2.8,
      fireCd:2.2+Math.random(),yaw:ang+PI
    }
    units.push(unit)
    return unit
  }

  function spawnGunship(playerPos){
    const built=buildHammerGunshipMesh()
    const ang=Math.random()*PI*2
    const dist=66+Math.random()*32
    const x=playerPos.x+cos(ang)*dist
    const z=playerPos.z+sin(ang)*dist
    const gy=max(0,land?.ground?.(x,z)??0)
    const y=max(gy+26,playerPos.y+12)
    built.group.position.set(x,y,z)
    root.add(built.group)
    const unit={
      kind:'gunship',title:'Hammer Twin-Rotor Gunship',
      mesh:built.group,turret:null,rotors:built.rotors,mats:built.mats,
      pos:new V(x,y,z),hp:290,maxHp:290,radius:4.2,height:3.0,
      fireCd:1.9+Math.random(),orbitDir:Math.random()<.5?1:-1,yaw:0
    }
    units.push(unit)
    return unit
  }

  function addHeat(delta,playerPos){
    ensureHud()
    heat=Math.max(0,Math.min(260,heat+delta))
    const info=computeThreatLevel(heat)
    if(info.level>lastLevel){
      lastLevel=info.level
      notify?.(`CITY THREAT ESCALATED   /   ${info.label}`,2.2)
      onThreatEscalated?.(info)
      if(playerPos){
        const curTanks=units.filter(u=>u.kind==='tank').length
        const curShips=units.filter(u=>u.kind==='gunship').length
        for(let i=curTanks;i<info.tanks;i++)spawnTank(playerPos)
        for(let i=curShips;i<info.gunships;i++)spawnGunship(playerPos)
      }
      if(info.bossAlert&&!bossTriggeredAt5){
        bossTriggeredAt5=true
        onThreatEscalated?.({...info,triggerBoss:true})
      }
    }
    syncHud()
    return info
  }

  function deployForce(playerPos,{tanks=1,gunships=1}={}){
    ensureHud()
    for(let i=0;i<tanks;i++)spawnTank(playerPos)
    for(let i=0;i<gunships;i++)spawnGunship(playerPos)
    notify?.(`HEAVY ASSAULT DETECTED   /   ${tanks} Heavy Tank${tanks===1?'':'s'} & ${gunships} Twin-Rotor Gunship${gunships===1?'':'s'}`,2.2)
    syncHud()
  }

  function destroyUnit(idx){
    const u=units[idx]
    root.remove(u.mesh)
    disposeUnit(u)
    units.splice(idx,1)
    _from.set(u.pos.x,u.pos.y+1.6,u.pos.z)
    fx?.wave?.(_from,u.kind==='gunship'?18:14)
    fx?.hit?.(_from,_up,2.2)
    sound?.impact?.(true)
    progression?.award?.(u.kind==='gunship'?140:115,'events')
    notify?.(`${u.title.toUpperCase()} DESTROYED!`,1.6)
    onUnitDestroyed?.(u)
    syncHud()
  }

  function damage(center,radius,amount){
    let hits=0
    for(let i=units.length-1;i>=0;i--){
      const u=units[i]
      const d=hypot(center.x-u.pos.x,center.y-(u.pos.y+u.height*.5),center.z-u.pos.z)
      if(d<=radius+u.radius){
        u.hp-=amount
        hits++
        _from.set(u.pos.x,u.pos.y+1.4,u.pos.z)
        fx?.flash?.(_from,0xff8833,1.8,.10)
        if(u.hp<=0)destroyUnit(i)
      }
    }
    return hits
  }

  const tmpTo=new V(),tmpClosest=new V()
  function ray(origin,dir,maxDist,r=0){
    let best=null
    for(const u of units){
      const cy=u.pos.y+u.height*.5
      tmpTo.set(u.pos.x-origin.x,cy-origin.y,u.pos.z-origin.z)
      const t=tmpTo.dot(dir)
      if(t<0||t>maxDist+u.radius)continue
      tmpClosest.copy(origin).addScaledVector(dir,Math.max(0,Math.min(maxDist,t)))
      const rad=u.radius+r
      _unitCenter.set(u.pos.x,cy,u.pos.z)
      if(tmpClosest.distanceToSquared(_unitCenter)<=rad*rad){
        const dist=max(0,t-u.radius*.5)
        if(!best||dist<best.distance){
          best={distance:dist,point:origin.clone().addScaledVector(dir,dist),normal:dir.clone().negate(),heavyUnit:u}
        }
      }
    }
    return best
  }

  function update(dt,time,playerPos,inPatrol=true){
    if(!inPatrol){
      if(units.length||heat>0)clear()
      return
    }
    if(heat>0&&units.length===0){
      heat=max(0,heat-dt*1.6)
      const info=computeThreatLevel(heat)
      if(info.level<lastLevel)lastLevel=info.level
      if(info.level<3)bossTriggeredAt5=false
      syncHud()
    }
    for(const u of units){
      const dx=playerPos.x-u.pos.x,dz=playerPos.z-u.pos.z
      const dist=hypot(dx,dz)
      const aimYaw=atan2(-dx,-dz)
      if(u.kind==='tank'){
        if(dist>28&&dist<240){
          const spd=6.8
          let nx=u.pos.x+(dx/dist)*spd*dt
          let nz=u.pos.z+(dz/dist)*spd*dt
          if(isBlockedTankSpot(nx,nz,u.pos.y)){
            // Steer tangentially around water/building obstacles
            const tx=-dz/dist,tz=dx/dist
            const alt1x=u.pos.x+tx*spd*dt,alt1z=u.pos.z+tz*spd*dt
            const alt2x=u.pos.x-tx*spd*dt,alt2z=u.pos.z-tz*spd*dt
            if(!isBlockedTankSpot(alt1x,alt1z,u.pos.y)){nx=alt1x;nz=alt1z;u.yaw=atan2(-tx,-tz)}
            else if(!isBlockedTankSpot(alt2x,alt2z,u.pos.y)){nx=alt2x;nz=alt2z;u.yaw=atan2(tx,tz)}
            else{nx=u.pos.x;nz=u.pos.z}
          }else{
            u.yaw=aimYaw
          }
          u.pos.x=nx;u.pos.z=nz
        }
        u.pos.y=max(0,land?.ground?.(u.pos.x,u.pos.z)??0)+.04
        u.mesh.position.copy(u.pos)
        u.mesh.rotation.y=u.yaw
        if(u.turret)u.turret.rotation.y=aimYaw-u.yaw
      }else{
        for(const r of u.rotors)r.rotation.y+=dt*28
        const orbitSpd=14.5
        if(dist>44){
          u.pos.x+=(dx/dist)*orbitSpd*dt
          u.pos.z+=(dz/dist)*orbitSpd*dt
        }else{
          u.pos.x+=(-dz/max(1,dist))*orbitSpd*u.orbitDir*dt
          u.pos.z+=(dx/max(1,dist))*orbitSpd*u.orbitDir*dt
        }
        const gy=max(0,land?.ground?.(u.pos.x,u.pos.z)??0)
        const targetY=max(gy+22,playerPos.y+10)+sin(time*1.8)*1.4
        u.pos.y+=(targetY-u.pos.y)*(1-Math.exp(-dt*2.4))
        u.mesh.position.copy(u.pos)
        u.mesh.rotation.set(.08,aimYaw,u.orbitDir*.18)
      }

      u.fireCd-=dt
      if(u.fireCd<=0&&dist<155){
        u.fireCd=u.kind==='gunship'?1.75:2.35
        _from.set(u.pos.x,u.pos.y+u.height*.75,u.pos.z)
        _to.set(playerPos.x,playerPos.y+1.1,playerPos.z)
        fx?.shot?.(_from,_to,true)
        sound?.combat?.('hostile')
        if(Math.random()<.42){
          _dir.subVectors(_to,_from).normalize()
          hitPlayer?.(u.kind==='gunship'?9:12,_dir)
        }
      }
    }
  }

  function hostiles(){
    return units.map(u=>({
      pos:[u.pos.x,u.pos.y+u.height*.5,u.pos.z],
      type:u.title,
      kind:u.kind==='gunship'?'air':'ground',
      hp:u.hp
    }))
  }

  function clear(){
    while(units.length){
      const u=units.pop()
      root.remove(u.mesh)
      disposeUnit(u)
    }
    heat=0;lastLevel=1;bossTriggeredAt5=false
    syncHud()
  }

  return {
    addHeat,deployForce,spawnTank,spawnGunship,damage,ray,update,hostiles,getHostiles:hostiles,clear,
    get heat(){return heat},
    get threatLevel(){return computeThreatLevel(heat)},
    get count(){return units.length}
  }
}
