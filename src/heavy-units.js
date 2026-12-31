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

// High-craft composite 3D Enemy Heavy Tank / Armored APC
function buildHeavyTankMesh(){
  const g=new T.Group()
  g.name='Enemy Heavy Tank APC'
  const hullMat=new T.MeshStandardMaterial({color:0x363e38,metalness:.78,roughness:.36})
  const armorMat=new T.MeshStandardMaterial({color:0x4b554c,metalness:.84,roughness:.28})
  const darkMat=new T.MeshStandardMaterial({color:0x1a1e20,metalness:.65,roughness:.58})
  const glowMat=new T.MeshStandardMaterial({color:0xff6633,emissive:0xff5522,emissiveIntensity:2.6,roughness:.2})

  // Sloped lower & upper armored hull
  const lowerHull=new T.Mesh(new T.BoxGeometry(3.5,1.05,6.6),hullMat)
  lowerHull.position.y=.92
  lowerHull.castShadow=true;lowerHull.receiveShadow=true
  const glacis=new T.Mesh(new T.BoxGeometry(3.2,.68,5.2),armorMat)
  glacis.position.set(0,1.52,-.2)
  glacis.castShadow=true
  const frontSlope=new T.Mesh(new T.BoxGeometry(3.1,.72,1.65),armorMat)
  frontSlope.position.set(0,1.32,-3.05);frontSlope.rotation.x=.38
  // Twin armored track pods with bogie roadwheels
  for(const s of [-1,1]){
    const trackPod=new T.Mesh(new T.BoxGeometry(.72,1.08,6.8),darkMat)
    trackPod.position.set(s*1.82,.62,0)
    const skirt=new T.Mesh(new T.BoxGeometry(.18,.56,6.5),armorMat)
    skirt.position.set(s*2.18,.98,0)
    g.add(trackPod,skirt)
    for(let w=-2.4;w<=2.4;w+=1.2){
      const wheel=new T.Mesh(new T.CylinderGeometry(.38,.38,.52,10),hullMat)
      wheel.rotation.z=PI*.5
      wheel.position.set(s*1.82,.42,w)
      g.add(wheel)
    }
    const headlamp=new T.Mesh(new T.BoxGeometry(.36,.16,.12),glowMat)
    headlamp.position.set(s*1.15,1.25,-3.35)
    g.add(headlamp)
  }
  // Rotating armored turret + twin heavy plasma-rail barrels + commander optic dome
  const turret=new T.Group()
  turret.position.set(0,2.08,-.25)
  const turretCore=new T.Mesh(new T.CylinderGeometry(1.18,1.55,.88,8),armorMat)
  turretCore.castShadow=true
  const turretRear=new T.Mesh(new T.BoxGeometry(1.75,.72,1.45),hullMat)
  turretRear.position.set(0,.05,1.1)
  const visor=new T.Mesh(new T.BoxGeometry(.85,.18,.24),glowMat)
  visor.position.set(0,.34,-.98)
  const optic=new T.Mesh(new T.CylinderGeometry(.24,.28,.34,10),darkMat)
  optic.position.set(.55,.58,.25)
  turret.add(turretCore,turretRear,visor,optic)
  for(const s of [-.22,.22]){
    const barrel=new T.Mesh(new T.CylinderGeometry(.11,.15,3.8,10),darkMat)
    barrel.rotation.x=PI*.5
    barrel.position.set(s,.06,-2.55)
    const muzzle=new T.Mesh(new T.TorusGeometry(.13,.035,6,12),glowMat)
    muzzle.position.set(s,.06,-4.42)
    turret.add(barrel,muzzle)
  }
  g.add(lowerHull,glacis,frontSlope,turret)
  return {group:g,turret,glowMat}
}

// High-craft composite 3D Twin-Rotor Hammer Assault Gunship
function buildHammerGunshipMesh(){
  const g=new T.Group()
  g.name='Twin-Rotor Hammer Assault Gunship'
  const bodyMat=new T.MeshStandardMaterial({color:0x2b333b,metalness:.85,roughness:.26})
  const trimMat=new T.MeshStandardMaterial({color:0x7e8a98,metalness:.88,roughness:.22})
  const glassMat=new T.MeshStandardMaterial({color:0x111a26,metalness:.94,roughness:.10,emissive:0xff6b2c,emissiveIntensity:.35})
  const glowMat=new T.MeshStandardMaterial({color:0xffaa38,emissive:0xff8822,emissiveIntensity:2.8,roughness:.18})

  // Stealth fuselage + armored cockpit canopy + swept tail boom & stabilizers
  const fuselage=new T.Mesh(new T.BoxGeometry(2.4,1.65,7.4),bodyMat)
  fuselage.castShadow=true
  const nose=new T.Mesh(new T.ConeGeometry(1.35,2.6,4),bodyMat)
  nose.rotation.x=-PI*.5;nose.rotation.z=PI*.25;nose.position.set(0,-.08,-4.9)
  const canopy=new T.Mesh(new T.BoxGeometry(1.75,.78,2.5),glassMat)
  canopy.position.set(0,.78,-2.2);canopy.rotation.x=.22
  const tail=new T.Mesh(new T.BoxGeometry(.95,.82,4.4),bodyMat)
  tail.position.set(0,.42,5.4)
  const tailFinL=new T.Mesh(new T.BoxGeometry(.14,1.55,1.35),trimMat)
  tailFinL.position.set(-.78,1.08,7.1);tailFinL.rotation.z=.28
  const tailFinR=new T.Mesh(new T.BoxGeometry(.14,1.55,1.35),trimMat)
  tailFinR.position.set(.78,1.08,7.1);tailFinR.rotation.z=-.28
  // Chin rotary cannon
  const chinGun=new T.Mesh(new T.CylinderGeometry(.14,.16,1.65,8),trimMat)
  chinGun.rotation.x=PI*.5;chinGun.position.set(0,-.88,-4.1)
  const searchCone=new T.Mesh(
    new T.ConeGeometry(2.6,14,12,1,true),
    new T.MeshBasicMaterial({color:0xffcc88,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  )
  searchCone.position.set(0,-7.6,-3.8)
  g.add(fuselage,nose,canopy,tail,tailFinL,tailFinR,chinGun,searchCone)

  // Twin outboard wing pylons + shrouded tilt-rotors + side rocket pods
  const rotors=[]
  const bladeGeo=new T.BoxGeometry(3.4,.06,.24)
  for(const s of [-1,1]){
    const wing=new T.Mesh(new T.BoxGeometry(3.1,.28,1.35),bodyMat)
    wing.position.set(s*2.5,.35,-.4)
    const shroud=new T.Mesh(new T.TorusGeometry(1.85,.18,8,20),trimMat)
    shroud.rotation.x=PI*.5;shroud.position.set(s*4.1,.52,-.4)
    const hub=new T.Group()
    hub.position.set(s*4.1,.52,-.4)
    const cap=new T.Mesh(new T.CylinderGeometry(.26,.32,.46,10),glowMat)
    const b1=new T.Mesh(bladeGeo,trimMat)
    const b2=new T.Mesh(bladeGeo,trimMat);b2.rotation.y=PI*.5
    hub.add(cap,b1,b2)
    rotors.push(hub)
    const pod=new T.Mesh(new T.CylinderGeometry(.32,.36,1.8,8),trimMat)
    pod.rotation.x=PI*.5;pod.position.set(s*1.9,-.38,-1.1)
    const podGlow=new T.Mesh(new T.CircleGeometry(.24,10),glowMat)
    podGlow.position.set(s*1.9,-.38,-2.02);podGlow.rotation.y=PI
    g.add(wing,shroud,hub,pod,podGlow)
  }
  return {group:g,rotors,glowMat}
}

export function createHeavyUnitsSystem(scene,{land,fx,sound,notify,hitPlayer,onUnitDestroyed,onThreatEscalated}){
  const root=new T.Group()
  root.name='Enemy Heavy Tanks & Hammer Gunships'
  scene.add(root)

  const units=[]
  let heat=0
  let lastLevel=1
  let bossTriggeredAt5=false
  let hudEl=null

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
    if(heat<=1&&units.length===0){hudEl.hidden=true;return}
    const info=computeThreatLevel(heat)
    hudEl.hidden=false
    hudEl.style.borderColor=info.color
    hudEl.innerHTML=`<span style="color:${info.color};">THREAT ${info.level}/5</span> · ${info.label.replace(/^LEVEL \d · /,'')}`
  }

  function spawnTank(playerPos){
    const built=buildHeavyTankMesh()
    const ang=Math.random()*PI*2
    const dist=54+Math.random()*28
    const x=playerPos.x+cos(ang)*dist
    const z=playerPos.z+sin(ang)*dist
    const y=max(0,land?.ground?.(x,z)??0)+.04
    built.group.position.set(x,y,z)
    root.add(built.group)
    const unit={
      kind:'tank',title:'Hammer Heavy Tank',
      mesh:built.group,turret:built.turret,rotors:null,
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
      mesh:built.group,turret:null,rotors:built.rotors,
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
    units.splice(idx,1)
    const p=u.pos.clone().setY(u.pos.y+1.6)
    fx?.wave?.(p,u.kind==='gunship'?18:14)
    fx?.hit?.(p,new V(0,1,0),2.2)
    sound?.impact?.(true)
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
        fx?.flash?.(u.pos.clone().setY(u.pos.y+1.4),0xff8833,1.8,.10)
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
      if(tmpClosest.distanceToSquared(new V(u.pos.x,cy,u.pos.z))<=rad*rad){
        const dist=max(0,t-u.radius*.5)
        if(!best||dist<best.distance){
          best={distance:dist,point:origin.clone().addScaledVector(dir,dist),normal:dir.clone().negate(),heavyUnit:u}
        }
      }
    }
    return best
  }

  function update(dt,time,playerPos){
    if(heat>0&&units.length===0){
      heat=max(0,heat-dt*1.6)
      const info=computeThreatLevel(heat)
      if(info.level<lastLevel)lastLevel=info.level
      syncHud()
    }
    for(const u of units){
      const dx=playerPos.x-u.pos.x,dz=playerPos.z-u.pos.z
      const dist=hypot(dx,dz)
      const aimYaw=atan2(-dx,-dz)
      if(u.kind==='tank'){
        if(dist>28&&dist<240){
          const spd=6.8
          u.pos.x+=(dx/dist)*spd*dt
          u.pos.z+=(dz/dist)*spd*dt
          u.yaw=aimYaw
        }
        u.pos.y=max(0,land?.ground?.(u.pos.x,u.pos.z)??0)+.04
        u.mesh.position.copy(u.pos)
        u.mesh.rotation.y=u.yaw
        if(u.turret)u.turret.rotation.y=aimYaw-u.yaw
      }else{
        // Twin-rotor gunship strafing circle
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
        const from=u.pos.clone().setY(u.pos.y+u.height*.75)
        const to=playerPos.clone().setY(playerPos.y+1.1)
        fx?.shot?.(from,to,true)
        sound?.combat?.('hostile')
        if(Math.random()<.42){
          const dir=to.clone().sub(from).normalize()
          hitPlayer?.(u.kind==='gunship'?9:12,dir)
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
      root.remove(units.pop().mesh)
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
