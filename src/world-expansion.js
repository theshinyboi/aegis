import * as T from 'three'
import {buildProceduralInstancing} from './procedural-instancing.js'
import {STARK_GARAGE,createStarkGarage} from './stark-garage.js'
import {buildStarkTower} from './stark-tower.js'

const V=T.Vector3,{sin,cos,PI,hypot,max,min,abs}=Math

// Open-World Expansion:
// 1. Iconic Stark Tower Skyscraper in East River bay (x: 52, z: 0):
//    - Waterfront Plaza Island & Walk-In Plaza Lobby (y = 1.2)
//    - Sculpted Faceted Glass & Titanium Tower (y = 0 -> 156 -> 236) with illuminated STARK signs
//    - Interactive Stark Penthouse (y = 156) with Cantilevered South Balcony Launch,
//      Holo-Table, Stark Bar, Command Desk, Dum-E Arm, and Glass Elevator
//    - Sub-Level B1 Stark Garage & Hall of Armor (y = -42)
// 3. High-Altitude Stratosphere (y > 260 m) with fading starfield dome

export const WORLD_LANDMARKS={
  penthouse:{x:52,y:188,z:144,radius:42},
  hangarY:146,
  stratosphere:{altMin:260,satelliteY:420},
  turbine:{x:-120,y:178,z:-240,radius:28}
}

export function biomeAt(pos){
  if(!pos)return {id:'city',label:'MANHATTAN SKYLINE'}
  const ph=WORLD_LANDMARKS.penthouse
  const hgY=WORLD_LANDMARKS.hangarY||146
  if(pos.y>=hgY-4&&pos.y<=hgY+18&&hypot(pos.x-ph.x,pos.z-ph.z)<33){
    return {id:'hangar',label:'STARK TOWER · HANGAR & GARAGE'}
  }
  if(pos.y>=ph.y-8&&pos.y<=ph.y+28&&hypot(pos.x-ph.x,pos.z-ph.z)<ph.radius){
    return {id:'penthouse',label:'STARK TOWER PENTHOUSE'}
  }
  if(pos.y>=WORLD_LANDMARKS.stratosphere.altMin){
    return {id:'stratosphere',label:'STRATOSPHERE · ORBITAL EDGE'}
  }
  return {id:'city',label:'MANHATTAN SKYLINE'}
}

// Kept as a no-op export for backwards compatibility after Arctic Outpost removal.
export function arcticTerrainHeight(){return 0}

export function worldExpansionGroundAt(x,z,y=0){
  const ph=WORLD_LANDMARKS.penthouse
  const hgY=WORLD_LANDMARKS.hangarY||146
  const dx=x-ph.x,dz=z-ph.z
  // Upper crown roof deck
  if(y>=ph.y+94&&abs(dx)<=26.0&&dz>=-24&&dz<=19){
    return ph.y+98.0
  }
  // Penthouse interior deck & cantilevered south launch balcony
  if(y>=ph.y-6&&y<=ph.y+22){
    if(abs(dx)<=28.5&&abs(dz)<=23.0)return ph.y
    if(abs(dx)<=9.0&&dz>=12&&dz<=32.8)return ph.y
  }
  // Fused 64m Launch Hangar, Garage, Suit-Up Gantry Dais & Sole Physical Launch Runway
  if(y>=hgY-4&&y<=hgY+18){
    if(hypot(dx,dz+21.5)<=6.0)return hgY+.24
    if(abs(dx)<=6.2&&dz>=-19.0&&dz<=32.2)return hgY+.17
    if(abs(dx)<=30.2&&abs(dz)<=30.2)return hgY
  }
  // Dry-land Stark Plaza & walk-in Plaza Lobby floor (block 52, 144)
  if(y<15.5&&abs(dx)<=41.2&&abs(dz)<=41.2){
    return 1.28
  }
  return null
}

export function createWorldExpansion(scene,{
  fx,sound,notify,voice,statue,onStratosphere,onBalconyJump
}={}){
  const root=new T.Group()
  root.name='AEGIS Global World Expansion'
  scene.add(root)

  const cityGroup=new T.Group()
  cityGroup.name='Stark Tower & Harbor'
  root.add(cityGroup)

  const ph=WORLD_LANDMARKS.penthouse
  const phX=ph.x,phY=ph.y,phZ=ph.z
  const hangarY=WORLD_LANDMARKS.hangarY||146

  // =========================================================================
  // 1. ICONIC STARK TOWER SKYSCRAPER, PLAZA LOBBY, HANGAR & PENTHOUSE (x:52, z:0)
  // =========================================================================
  const starkBuilt=buildStarkTower({phX,phY,hangarY,phZ,statue})
  const {tower,structParts,elevX,elevZ}=starkBuilt
  cityGroup.add(tower)

  // --- Sub-Level B1 Stark Garage & Hall of Armor (hidden until entered) ---
  const garage=createStarkGarage(scene,{statue})
  if(garage?.root)garage.root.visible=false

  // =========================================================================
  // 3. HIGH-ALTITUDE STRATOSPHERE (Starfield dome)
  // =========================================================================
  const starCount=360
  const starPos=new Float32Array(starCount*3)
  for(let i=0;i<starCount;i++){
    const th=Math.random()*PI*2,phi=Math.random()*PI*.45
    const r=1400
    starPos[i*3]=r*Math.sin(phi)*cos(th)
    starPos[i*3+1]=340+r*Math.cos(phi)*.6
    starPos[i*3+2]=r*Math.sin(phi)*sin(th)
  }
  const starGeo=new T.BufferGeometry()
  starGeo.setAttribute('position',new T.BufferAttribute(starPos,3))
  const starMat=new T.PointsMaterial({color:0xeaf6ff,size:3.6,transparent:true,opacity:0,depthWrite:false})
  const stars=new T.Points(starGeo,starMat)
  root.add(stars)

  // =========================================================================
  // INTERACTIVE STATIONS, COLLISION & LIFECYCLE
  // =========================================================================
  const stations=[
    {id:'holo',x:phX,y:phY,z:phZ-4.0,r:4.8,prompt:'[G] Holo-Table · Suit Forge & Full Repair'},
    {id:'arcade',x:phX-14.8,y:phY,z:phZ-10.5,r:4.8,prompt:'[G] Stark Arcade Cabinet · Play Tetris & Arc Breaker'},
    {id:'chess',x:phX+6.8,y:phY,z:phZ+2.2,r:4.8,prompt:'[G] Stark Chess Lounge · Play vs Adjustable ELO Bot'},
    {id:'sofa',x:phX-14.0,y:phY,z:phZ+2.0,r:5.2,prompt:'[G] Luxury Lounge Sofa · Sit & Enjoy Manhattan Skyline'},
    {id:'bar',x:phX+13.5,y:phY,z:phZ-5.5,r:5.2,prompt:'[G] Stark Wet Bar · Pour Signature Drink (+45 HP & Energy)'},
    {id:'jukebox',x:phX+14.5,y:phY,z:phZ+7.5,r:4.8,prompt:'[G] Vinyl Jukebox · Cycle Lounge Audio & Mood Lights'},
    {id:'telescope',x:phX-16.5,y:phY,z:phZ+13.5,r:4.6,prompt:'[G] Skyline Telescope · Toggle Panoramic Harbor Zoom'},
    {id:'weather_wall',x:phX,y:phY,z:phZ-17.5,r:5.0,prompt:'[G] Sky & Weather Console · Cycle Manhattan Time & Weather'},
    {id:'desk',x:phX-9.6,y:phY,z:phZ+9.8,r:4.6,prompt:'[G] Command Desk · Launch Off Balcony'},
    {id:'elev_ph',x:phX+elevX,y:phY,z:phZ+elevZ,r:4.8,prompt:'[G] Stark Glass Elevator · Choose Floor (PH / HG / L)'},
    {id:'elev_hangar',x:phX+elevX,y:hangarY,z:phZ+elevZ,r:4.8,prompt:'[G] Stark Glass Elevator · Choose Floor (PH / HG / L)'},
    {id:'elev_lobby',x:phX+elevX,y:1.2,z:phZ+elevZ,r:4.8,prompt:'[G] Stark Glass Elevator · Choose Floor (PH / HG / L)'},
    {id:'hangar_forge',x:phX-16.8,y:hangarY,z:phZ-4.5,r:5.2,prompt:'[G] Suit Forge Holo-Desk · Open Suit Forge Motherboard & Full Repair'},
    {id:'hangar_tech',x:phX-17.5,y:hangarY,z:phZ+10.5,r:4.6,prompt:'[G] Stark Tech Terminal · Upgrade Armor Systems'},
    {id:'hangar_diag',x:phX+14.5,y:hangarY,z:phZ-17.5,r:4.8,prompt:'[G] Diagnostic Rig · Full Armor, Limb & Arc Restoration'},
    {id:'hangar_hall',x:phX+23.0,y:hangarY,z:phZ-1.0,r:7.0,prompt:'[G] Hall of Armor Bays · Enter Showcase Gallery'},
    {id:'hangar_cars',x:phX+17.0,y:hangarY,z:phZ+20.5,r:5.6,prompt:'[G] Supercar Bay · Test-Drive on Grand Prix Circuit'},
    {id:'hangar_launch',x:phX,y:hangarY,z:phZ+12.0,r:6.8,prompt:'[W + SHIFT] Launch Pad Runway · Catapult Out to Manhattan ([G] Launch Now)'}
  ]

  function nearestStation(p){
    if(!p||activeMap!=='city')return null
    if(abs(p.x-phX)>52||abs(p.z-phZ)>52)return null
    let best=null,bestD=Infinity
    for(const st of stations){
      if(abs(p.y-st.y)>5.5)continue
      const d=hypot(p.x-st.x,p.z-st.z)
      if(d<=st.r&&d<bestD){best=st;bestD=d}
    }
    return best
  }

  function prompt(p){
    if(!p||activeMap!=='city')return null
    const st=nearestStation(p)
    return st?st.prompt:null
  }

  let barDrinkIdx=0
  const BAR_DRINKS=[
    'ARC REACTOR ESPRESSO · +45 HP & Full Energy',
    'PALLADIUM CITRUS TONIC · +45 HP & Full Energy',
    'MALIBU RESERVE · +45 HP & Full Energy'
  ]

  function interact(p,handlers={}){
    if(!p||activeMap!=='city')return false
    const st=nearestStation(p)
    if(!st)return false
    if(st.id==='holo'||st.id==='hangar_forge'){
      handlers.onReleaseLock?.()
      handlers.heal?.(100)
      handlers.restoreLimbs?.()
      handlers.setPower?.(1)
      handlers.openForge?.()
      sound?.click?.()
      notify?.('SUIT FORGE MOTHERBOARD   /   Armor repaired & PCB online',2.2)
      return true
    }
    if(st.id==='hangar_tech'){
      handlers.onReleaseLock?.()
      handlers.openTech?.()
      sound?.click?.()
      return true
    }
    if(st.id==='hangar_diag'){
      handlers.heal?.(100)
      handlers.restoreLimbs?.()
      handlers.setPower?.(1)
      sound?.click?.()
      notify?.('DIAGNOSTIC RIG   /   All armor plates, limbs & Arc Power restored to 100%',2.2)
      return true
    }
    if(st.id==='hangar_cars'){
      handlers.launchCars?.()
      sound?.click?.()
      return true
    }
    if(st.id==='arcade'){
      handlers.onReleaseLock?.()
      handlers.openArcade?.('tetris')
      sound?.click?.()
      return true
    }
    if(st.id==='chess'){
      handlers.onReleaseLock?.()
      handlers.openChess?.()
      sound?.click?.()
      return true
    }
    if(st.id==='sofa'){
      handlers.toggleLoungeSofa?.({x:phX-14.2,y:phY,z:phZ+2.0})
      sound?.click?.()
      return true
    }
    if(st.id==='jukebox'){
      const mood=starkBuilt.setPenthouseMood?.((starkBuilt.penthouseMoodIndex??0)+1)
      handlers.cycleJukebox?.(mood)
      sound?.click?.()
      return true
    }
    if(st.id==='telescope'){
      handlers.toggleTelescope?.({x:phX-16.5,y:phY+1.65,z:phZ+13.5})
      sound?.click?.()
      return true
    }
    if(st.id==='weather_wall'){
      handlers.cyclePenthouseWeather?.()
      sound?.click?.()
      return true
    }
    if(st.id==='hangar_hall'){
      handlers.openHall?.()||handlers.openGantry?.()
      sound?.click?.()
      return true
    }
    if(st.id==='bar'){
      const drink=BAR_DRINKS[barDrinkIdx%BAR_DRINKS.length]
      barDrinkIdx++
      handlers.heal?.(45)
      handlers.setPower?.(1)
      sound?.click?.()
      notify?.(`STARK WET BAR   /   ${drink}`,2.1)
      return true
    }
    if(st.id==='desk'){
      handlers.launchBalcony?.()
      sound?.click?.()
      return true
    }
    if(st.id==='hangar_launch'){
      handlers.launchHangar?.()||handlers.launchExit?.()
      sound?.click?.()
      return true
    }
    if(st.id==='elev_ph'||st.id==='elev_hangar'||st.id==='elev_lobby'){
      const cur=st.id==='elev_ph'?'penthouse':st.id==='elev_hangar'?'hangar':'lobby'
      garage?.openElevator?.(cur,handlers.onFloorSelect||handlers.onSelectFloor,{
        onReleaseLock:handlers.onReleaseLock,
        onClose:handlers.onCloseOverlay
      })
      return true
    }
    return false
  }

  let activeMap='city'
  let stratoTriggered=false,balconyLatch=false

  function setActiveMap(){
    activeMap='city'
    cityGroup.visible=true
    return activeMap
  }

  function triggerTurbineRescue(){return null}

  function groundAt(x,z,y=0,mapOverride=activeMap){
    if(mapOverride==='city'&&garage?.root?.visible&&y<-18){
      const gh=garage.groundAt(x,z,y)
      if(gh!==null)return gh
    }
    return worldExpansionGroundAt(x,z,y,mapOverride)
  }

  // Fast spatial-guarded AABB separation (zero work outside 64m of Stark Tower!)
  function separate(p,vel,r=0.45){
    if(!p||activeMap!=='city')return false
    if(abs(p.x-phX)>64||abs(p.z-phZ)>64)return false
    if(p.y<-18&&garage?.separate)return garage.separate(p,vel,r)
    let hit=false
    const py0=p.y,py1=p.y+1.75
    for(let i=0;i<structParts.length;i++){
      const b=structParts[i]
      if(py1<=b.minY||py0>=b.maxY)continue
      if(p.x+r<=b.minX||p.x-r>=b.maxX||p.z+r<=b.minZ||p.z-r>=b.maxZ)continue
      const ox1=(b.maxX+r)-p.x,ox2=p.x-(b.minX-r)
      const oz1=(b.maxZ+r)-p.z,oz2=p.z-(b.minZ-r)
      const oy1=b.maxY-py0,oy2=py1-b.minY
      const minO=min(ox1,ox2,oz1,oz2,oy1,oy2)
      if(minO===oy1&&vel){p.y=b.maxY;if(vel.y<0)vel.y=0}
      else if(minO===oy2&&vel){p.y=b.minY-1.75;if(vel.y>0)vel.y=0}
      else if(minO===ox1){p.x=b.maxX+r;if(vel&&vel.x<0)vel.x=0}
      else if(minO===ox2){p.x=b.minX-r;if(vel&&vel.x>0)vel.x=0}
      else if(minO===oz1){p.z=b.maxZ+r;if(vel&&vel.z<0)vel.z=0}
      else{p.z=b.minZ-r;if(vel&&vel.z>0)vel.z=0}
      hit=true
    }
    return hit
  }

  // Fast spatial-guarded raycast against Stark Tower AABBs
  function ray(origin,dir,maxDist=100){
    if(!origin||!dir||activeMap!=='city')return null
    // Coarse bounding sphere reject around Stark Tower (52, 168, 0), radius 225m
    const toX=phX-origin.x,toY=168-origin.y,toZ=phZ-origin.z
    const proj=toX*dir.x+toY*dir.y+toZ*dir.z
    if(proj<-225||proj>maxDist+225)return null
    let best=maxDist,hitNormal=null
    const invX=abs(dir.x)>1e-7?1/dir.x:1e9
    const invY=abs(dir.y)>1e-7?1/dir.y:1e9
    const invZ=abs(dir.z)>1e-7?1/dir.z:1e9
    for(let i=0;i<structParts.length;i++){
      const b=structParts[i]
      const tx1=(b.minX-origin.x)*invX,tx2=(b.maxX-origin.x)*invX
      const tminX=min(tx1,tx2),tmaxX=max(tx1,tx2)
      const ty1=(b.minY-origin.y)*invY,ty2=(b.maxY-origin.y)*invY
      const tminY=min(ty1,ty2),tmaxY=max(ty1,ty2)
      const tz1=(b.minZ-origin.z)*invZ,tz2=(b.maxZ-origin.z)*invZ
      const tminZ=min(tz1,tz2),tmaxZ=max(tz1,tz2)
      const tEnter=max(tminX,tminY,tminZ)
      const tExit=min(tmaxX,tmaxY,tmaxZ)
      if(tExit>=max(0,tEnter)&&tEnter>=0&&tEnter<best){
        best=tEnter
        if(tEnter===tminX)hitNormal=new V(dir.x>0?-1:1,0,0)
        else if(tEnter===tminY)hitNormal=new V(0,dir.y>0?-1:1,0)
        else hitNormal=new V(0,0,dir.z>0?-1:1)
      }
    }
    if(!hitNormal)return null
    return {
      distance:best,
      point:origin.clone().addScaledVector(dir,best),
      normal:hitNormal
    }
  }

  function damage(){return 0}
  function target(){return null}
  function hostiles(){return []}
  function syncCrimeBlips(){}
  function updateBiomeProps(){}

  let hangarArmorsReady=false
  function update(dt,time,playerPos,flying=false){
    if(!playerPos)return
    instancing.update(time,false)

    // Subtle Stark Tower animations (holo-table, Dum-E, elevator, beacons — zero allocations)
    if(activeMap==='city'){
      if(!hangarArmorsReady&&typeof statue==='function'&&playerPos.y>hangarY-25){
        const placed=starkBuilt.populateHangarArmors?.(statue,1)||0
        if(placed===0)hangarArmorsReady=true
      }
      starkBuilt.update(time,playerPos)
      if(garage?.root?.visible)garage.update?.(dt,time,playerPos)

      // Trigger balcony launch callout when stepping/leaping off the south runway
      const overBalconyEdge=abs(playerPos.x-phX)<9.5&&playerPos.z>phZ+30.5&&playerPos.z<phZ+38&&playerPos.y>phY-8&&playerPos.y<phY+8
      if(overBalconyEdge&&!balconyLatch&&!flying){
        balconyLatch=true
        onBalconyJump?.()
      }else if(!overBalconyEdge&&playerPos.z<phZ+28){
        balconyLatch=false
      }
    }

    const starAlpha=max(0,min(1,(playerPos.y-220)/120))
    starMat.opacity=starAlpha
    stars.visible=starAlpha>.01
    if(playerPos.y>=WORLD_LANDMARKS.stratosphere.altMin&&!stratoTriggered){
      stratoTriggered=true
      onStratosphere?.()
    }else if(playerPos.y<200){
      stratoTriggered=false
    }

  }

  function reset(){
    stratoTriggered=false;balconyLatch=false
  }

  const instancing=buildProceduralInstancing({
    cityGroup,
    phX,phZ,includeStarkTower:true
  })

  const batchStats={
    savedDraws:0,
    batchedMeshes:0,
    bytesSaved:instancing.quantizedBytesSaved||0
  }

  return {
    update,updateBiomeProps,syncCrimeBlips,ray,separate,groundAt,damage,target,hostiles,reset,triggerTurbineRescue,setActiveMap,interact,prompt,
    instancing,batchStats,garage,
    starkTower:starkBuilt,
    setLaunchWave:starkBuilt.setLaunchWave,
    populateHangarArmors:starkBuilt.populateHangarArmors,
    get structParts(){return structParts},
    get activeMap(){return activeMap},
    get cityGroup(){return cityGroup},
    get tower(){return tower},
    get hangarY(){return hangarY},
    get hangarPos(){return new V(phX,hangarY+.19,phZ-11.5)},
    get penthousePos(){return new V(phX,phY+.02,phZ+4.5)},
    get garagePos(){return new V(phX,hangarY+.19,phZ-11.5)},
    get garageGantryPos(){return new V(STARK_GARAGE.x+STARK_GARAGE.gantryLocalX,STARK_GARAGE.y+.24,STARK_GARAGE.z+STARK_GARAGE.gantryLocalZ)},
    get turbineActive(){return false},
    STARK_GARAGE
  }
}
