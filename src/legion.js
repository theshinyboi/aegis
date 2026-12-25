import * as T from 'three'

const V=T.Vector3

// Idea 1: House Party Protocol (Shift + H)
// Summons 3 autonomous AI Iron Legion wingmen from the Hall of Armor roster.
// They drop in from Stark Tower airspace, fly flanked V-formation around the
// pilot, break off to orbit and engage nearby hostiles/bosses with repulsor
// fire, and draw a portion of incoming enemy fire.
export function createHouseParty(scene,{
  suits,finishes,statue,fx,sound,notify,voice,getHostiles,damageTarget
}){
  const root=new T.Group()
  root.name='House Party Legion'
  scene.add(root)

  const plumeGeo=new T.ConeGeometry(.11,.52,8)
  plumeGeo.translate(0,-.26,0)
  const units=[]
  let active=false

  const rosterPool=[35,31,33,29,30,27,36,25,14]

  function makeWingmanMesh(suitIdx){
    const g=new T.Group()
    const built=statue?.(suitIdx)
    if(built){
      g.add(built)
    }else{
      const pal=finishes?.[suitIdx]||[0,0,0xa51d28,0,0xf0ca72,0,0,0x55dfff]
      const body=new T.Mesh(
        new T.BoxGeometry(.48,1.55,.28),
        new T.MeshStandardMaterial({color:pal[2],metalness:.84,roughness:.22})
      )
      body.position.y=.92
      g.add(body)
    }
    const tint=suits[suitIdx]?.color??0x66e6ff
    const plumeMat=new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.78,blending:T.AdditiveBlending,depthWrite:false})
    const jets=[]
    for(const s of [-1,1]){
      const bootJet=new T.Mesh(plumeGeo,plumeMat)
      bootJet.position.set(s*.14,.04,.02)
      g.add(bootJet)
      jets.push(bootJet)
    }
    return {group:g,jets}
  }

  function clear(){
    active=false
    while(units.length){
      const u=units.pop()
      root.remove(u.group)
    }
  }

  function summon(currentSuit,playerPos,yaw){
    clear()
    active=true
    const picks=[]
    for(const id of rosterPool){
      if(id<suits.length&&id!==currentSuit&&!picks.includes(id))picks.push(id)
      if(picks.length===3)break
    }
    while(picks.length<3){
      const next=(currentSuit+picks.length+1)%suits.length
      if(!picks.includes(next))picks.push(next)
      else picks.push((next+1)%suits.length)
    }
    const offsets=[[-4.4,1.8,3.6],[4.4,1.8,3.6],[0,3.4,5.8]]
    const sy=Math.sin(yaw),cy=Math.cos(yaw)
    picks.forEach((suitIdx,i)=>{
      const {group,jets}=makeWingmanMesh(suitIdx)
      const [ox,oy,oz]=offsets[i]
      const spawn=new V(
        playerPos.x+cy*ox+sy*(oz+18),
        playerPos.y+42+i*9,
        playerPos.z-sy*ox+cy*(oz+18)
      )
      group.position.copy(spawn)
      group.rotation.y=yaw
      root.add(group)
      units.push({
        suitIdx,
        title:suits[suitIdx]?.title||('Legion '+(i+1)),
        group,jets,
        pos:spawn,
        vel:new V(0,-18,0),
        slotOffset:new V(ox,oy,oz),
        shotCD:.35+i*.26,
        phase:i*2.1
      })
    })
    sound?.click?.()
    voice?.('House Party Protocol initiated. Iron Legion wingmen inbound.',true)
    notify?.(`HOUSE PARTY PROTOCOL   /   ${units.map(u=>u.title).join(' · ')} deployed`,2.0)
    return true
  }

  function dismiss(){
    if(!active)return false
    clear()
    sound?.click?.()
    voice?.('Iron Legion standing down. Returning to Hall of Armor.')
    notify?.('House Party Protocol   /   Iron Legion recalled',1.3)
    return false
  }

  function toggle(currentSuit,playerPos,yaw){
    return active?dismiss():summon(currentSuit,playerPos,yaw)
  }

  const desired=new V(),diff=new V(),aimVec=new V(),chestFrom=new V()

  function update(dt,time,playerPos,playerVel,yaw){
    if(!active||!units.length)return
    const foes=getHostiles?.()||[]
    const sy=Math.sin(yaw),cy=Math.cos(yaw)

    for(let i=0;i<units.length;i++){
      const u=units[i]
      u.shotCD=Math.max(0,u.shotCD-dt)

      // Pick nearest hostile within 135 m
      let target=null,bestD=135
      for(let f=0;f<foes.length;f++){
        const cand=foes[(f+i)%foes.length]
        const d=Math.hypot(cand.pos[0]-playerPos.x,cand.pos[1]-playerPos.y,cand.pos[2]-playerPos.z)
        if(d<bestD){bestD=d;target=cand}
      }

      if(target){
        const orbitAngle=time*1.35+u.phase
        desired.set(
          target.pos[0]+Math.cos(orbitAngle)*(9.5+i*2.2),
          Math.max(target.pos[1]+3.8+i*1.4,playerPos.y*.3+target.pos[1]*.7+3.5),
          target.pos[2]+Math.sin(orbitAngle)*(9.5+i*2.2)
        )
      }else{
        const ox=u.slotOffset.x,oy=u.slotOffset.y+Math.sin(time*2.2+u.phase)*.38,oz=u.slotOffset.z
        desired.set(
          playerPos.x+cy*ox+sy*oz,
          Math.max(2.4,playerPos.y+oy),
          playerPos.z-sy*ox+cy*oz
        )
      }

      diff.subVectors(desired,u.pos)
      const dist=diff.length()
      const maxSpd=Math.max(48,playerVel.length()*1.28+24)
      if(dist>.05){
        diff.multiplyScalar(Math.min(maxSpd,dist*5.2)/dist)
      }
      u.vel.lerp(diff,1-Math.exp(-dt*6.5))
      u.pos.addScaledVector(u.vel,dt)
      u.group.position.copy(u.pos)

      // Orient & bank the wingman suit naturally
      if(target){
        aimVec.set(target.pos[0]-u.pos.x,target.pos[1]+1-u.pos.y,target.pos[2]-u.pos.z)
      }else if(u.vel.lengthSq()>2.5){
        aimVec.copy(u.vel)
      }else{
        aimVec.set(-sy,0,-cy)
      }
      const targetYaw=Math.atan2(-aimVec.x,-aimVec.z)
      const dyaw=Math.atan2(Math.sin(targetYaw-u.group.rotation.y),Math.cos(targetYaw-u.group.rotation.y))
      u.group.rotation.y+=dyaw*(1-Math.exp(-dt*9))
      const spd=Math.hypot(u.vel.x,u.vel.z)
      const pitchLean=target?-.22:-Math.min(.78,spd/46)
      u.group.rotation.x+=(pitchLean-u.group.rotation.x)*(1-Math.exp(-dt*7))
      u.group.rotation.z=T.MathUtils.clamp(-dyaw*.55,-.55,.55)

      const thrustScale=.75+Math.min(1.1,u.vel.length()/32)+.14*Math.sin(time*26+i)
      for(const j of u.jets)j.scale.set(1,thrustScale,1)

      // Engage acquired target with repulsor / chest bursts
      if(target&&u.shotCD<=0){
        const range=Math.hypot(target.pos[0]-u.pos.x,target.pos[1]-u.pos.y,target.pos[2]-u.pos.z)
        if(range<115){
          u.shotCD=.62+(i%2)*.18
          chestFrom.copy(u.pos).setY(u.pos.y+1.25)
          const hitPt=new V(target.pos[0],target.pos[1]+1.05,target.pos[2])
          fx?.shot?.(chestFrom,hitPt,i===1)
          const dir=hitPt.clone().sub(chestFrom).normalize()
          damageTarget?.(target,hitPt,22*(suits[u.suitIdx]?.damage||1),dir)
        }
      }
    }
  }

  // Wingmen draw ~28% of incoming enemy shots off the player while deployed
  function interceptIncoming(){
    return active&&units.length>0&&Math.random()<.28
  }

  return {
    summon,dismiss,toggle,clear,update,interceptIncoming,
    get active(){return active},
    get count(){return units.length},
    stats:()=>({active,count:units.length,suits:units.map(u=>u.title)})
  }
}
