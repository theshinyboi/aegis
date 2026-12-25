import * as T from 'three'

const V=T.Vector3,{sin,cos,PI,max,min,hypot}=Math

// Idea 8: Multi-Phase Armored Boss Encounters (Shift + B / Hall Console [7] / Emergency Alerts)
// Roster:
//   0. Iron Monger (Obadiah Stane) — 3.4m heavy industrial exo-suit, rotary chain-gun & jump-jet seismic slam
//   1. Whiplash Mk II (Ivan Vanko) — twin crackling electric plasma whips, wide arc lash & overload dome
//   2. Hammer Drone Vanguard — heavy military command war-drone + 2 orbiting assault escort drones
//   3. Crimson Dynamo — heavy Soviet shock-armor with Phase II electromagnetic barrier & arc-lightning lances
export const BOSS_ROSTER=[
  {id:'iron_monger',   title:'IRON MONGER',           hp:920, scale:1.85, color:0xff8e3c, callout:'Massive arc-reactor signature detected. Iron Monger engaging!'},
  {id:'whiplash',      title:'WHIPLASH MK II',        hp:780, scale:1.45, color:0x5ceeff, callout:'High-voltage plasma whips detected. Whiplash Mark Two inbound!'},
  {id:'hammer_drones', title:'HAMMER DRONE VANGUARD', hp:840, scale:1.50, color:0xffb84d, callout:'Hammer Industries military drone squadron locking onto your signal!'},
  {id:'crimson_dynamo',title:'CRIMSON DYNAMO',        hp:980, scale:1.78, color:0xff4438, callout:'Heavy electromagnetic shock-armor detected. Crimson Dynamo online!'}
]

export function createBossSystem(scene,{
  land,fx,sound,notify,voice,hitPlayer,onDefeat
}){
  const root=new T.Group()
  root.name='Stark Rival Bosses'
  scene.add(root)

  let boss=null,rosterCursor=0

  function buildBossRig(def){
    const g=new T.Group()
    const isMonger=def.id==='iron_monger'
    const isWhiplash=def.id==='whiplash'
    const isHammer=def.id==='hammer_drones'
    const isDynamo=def.id==='crimson_dynamo'

    const primaryHex=isMonger?0x485260:isWhiplash?0x2b313a:isHammer?0x3a4638:0x9e1620
    const trimHex=isMonger?0x232830:isWhiplash?0x687382:isHammer?0x6b7566:0xd4dce6
    const primary=new T.MeshStandardMaterial({color:primaryHex,metalness:.86,roughness:.24})
    const trim=new T.MeshStandardMaterial({color:trimHex,metalness:.82,roughness:.28})
    const glow=new T.MeshBasicMaterial({color:def.color})

    const body=new T.Group()
    g.add(body)

    const torso=new T.Mesh(new T.BoxGeometry(.82*def.scale,.95*def.scale,.54*def.scale),primary)
    torso.position.y=1.45*def.scale
    body.add(torso)

    const core=new T.Mesh(new T.CylinderGeometry(.15*def.scale,.15*def.scale,.08*def.scale,16),glow)
    core.rotation.x=PI/2
    core.position.set(0,1.52*def.scale,-.28*def.scale)
    body.add(core)

    const head=new T.Mesh(
      isMonger?new T.SphereGeometry(.26*def.scale,14,10):new T.BoxGeometry(.34*def.scale,.36*def.scale,.34*def.scale),
      isDynamo?trim:primary
    )
    head.position.y=2.06*def.scale
    body.add(head)
    const visor=new T.Mesh(new T.BoxGeometry(.24*def.scale,.07*def.scale,.06*def.scale),glow)
    visor.position.set(0,2.08*def.scale,-.18*def.scale)
    body.add(visor)

    const armL=new T.Group(),armR=new T.Group(),legL=new T.Group(),legR=new T.Group()
    armL.position.set(-.58*def.scale,1.76*def.scale,0)
    armR.position.set( .58*def.scale,1.76*def.scale,0)
    legL.position.set(-.24*def.scale,.95*def.scale,0)
    legR.position.set( .24*def.scale,.95*def.scale,0)
    body.add(armL,armR,legL,legR)

    for(const [arm,s] of [[armL,-1],[armR,1]]){
      const pauldron=new T.Mesh(new T.BoxGeometry(.34*def.scale,.30*def.scale,.42*def.scale),trim)
      pauldron.position.y=.05*def.scale;arm.add(pauldron)
      const limb=new T.Mesh(new T.BoxGeometry(.24*def.scale,.78*def.scale,.26*def.scale),primary)
      limb.position.y=-.38*def.scale;arm.add(limb)
      if(isMonger&&s>0){
        const gatling=new T.Mesh(new T.CylinderGeometry(.09*def.scale,.09*def.scale,.62*def.scale,10),trim)
        gatling.rotation.x=PI/2;gatling.position.set(.08*def.scale,-.52*def.scale,-.32*def.scale)
        arm.add(gatling)
      }
    }
    for(const leg of [legL,legR]){
      const greave=new T.Mesh(new T.BoxGeometry(.30*def.scale,.95*def.scale,.34*def.scale),primary)
      greave.position.y=-.47*def.scale;leg.add(greave)
    }

    const whips=[]
    if(isWhiplash){
      const whipMat=new T.MeshBasicMaterial({color:0x68f4ff})
      for(const [arm,s] of [[armL,-1],[armR,1]]){
        const whip=new T.Group()
        whip.position.set(0,-.76*def.scale,-.1*def.scale)
        for(let seg=0;seg<5;seg++){
          const bar=new T.Mesh(new T.CylinderGeometry(.032,.024,.85,8),whipMat)
          bar.rotation.x=PI/2
          bar.position.set(s*seg*.18,-.06*seg,-.42-seg*.78)
          whip.add(bar)
        }
        arm.add(whip)
        whips.push(whip)
      }
    }

    const escorts=[]
    if(isHammer){
      for(const s of [-1,1]){
        const d=new T.Group()
        const hull=new T.Mesh(new T.BoxGeometry(.75,.95,.55),primary)
        const eye=new T.Mesh(new T.BoxGeometry(.32,.1,.08),glow)
        eye.position.set(0,.22,-.29)
        d.add(hull,eye)
        g.add(d)
        escorts.push({mesh:d,side:s,alive:true,hp:180})
      }
    }

    const barrier=new T.Mesh(
      new T.SphereGeometry(1.65*def.scale,18,14),
      new T.MeshBasicMaterial({color:0xff5640,wireframe:true,transparent:true,opacity:.35})
    )
    barrier.position.y=1.25*def.scale
    barrier.visible=false
    g.add(barrier)

    const telegraph=new T.Mesh(
      new T.RingGeometry(1.2,10.5,36),
      new T.MeshBasicMaterial({color:def.color,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false})
    )
    telegraph.rotation.x=-PI/2;telegraph.position.y=.08
    g.add(telegraph)

    return {group:g,body,armL,armR,legL,legR,whips,escorts,barrier,telegraph}
  }

  function syncHud(){
    if(typeof document==='undefined')return
    const hud=document.getElementById('bossHud')
    if(!hud)return
    if(!boss){hud.hidden=true;return}
    hud.hidden=false
    const titleEl=document.getElementById('bossTitle')
    const phaseEl=document.getElementById('bossPhase')
    const barEl=document.getElementById('bossBar')
    if(titleEl)titleEl.textContent=boss.def.title
    const escortCount=boss.rig.escorts.filter(e=>e.alive).length
    const phaseText=boss.barrierHp>0
      ?`EM BARRIER (${Math.ceil(boss.barrierHp)})`
      :escortCount>0
        ?`PHASE ${boss.phase} · ${escortCount} ESCORTS`
        :boss.phase===2?'PHASE II · OVERDRIVE':'PHASE I'
    if(phaseEl)phaseEl.textContent=phaseText
    if(barEl)barEl.style.width=(max(0,boss.hp/boss.maxHp)*100).toFixed(1)+'%'
  }

  function disposeRig(group){
    const geometries=new Set(),materials=new Set()
    group.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry)
      if(object.material){
        for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material)
      }
    })
    for(const geometry of geometries)geometry.dispose()
    for(const material of materials)material.dispose()
  }

  function clear(){
    if(boss){
      root.remove(boss.rig.group)
      disposeRig(boss.rig.group)
      boss=null
    }
    syncHud()
  }

  function spawn(which,playerPos,yaw){
    clear()
    let def
    if(typeof which==='string'){
      def=BOSS_ROSTER.find(b=>b.id===which)||BOSS_ROSTER[0]
    }else if(typeof which==='number'){
      def=BOSS_ROSTER[((which%BOSS_ROSTER.length)+BOSS_ROSTER.length)%BOSS_ROSTER.length]
    }else{
      def=BOSS_ROSTER[rosterCursor%BOSS_ROSTER.length]
      rosterCursor++
    }
    const sy=sin(yaw),cy=cos(yaw)
    const bx=playerPos.x-sy*32,bz=playerPos.z-cy*32
    const by=max(0,land?.ground?.(bx,bz)??0)+.03
    const rig=buildBossRig(def)
    rig.group.position.set(bx,by,bz)
    rig.group.rotation.y=yaw+PI
    root.add(rig.group)

    boss={
      def,rig,
      pos:new V(bx,by,bz),
      vel:new V(),
      hp:def.hp,
      maxHp:def.hp,
      phase:1,
      barrierHp:0,
      attackCD:1.8,
      telegraphTimer:0,
      stride:0,
      flash:0,
      radius:1.15*def.scale,
      height:2.35*def.scale
    }
    fx?.wave?.(boss.pos.clone().setY(by+1.2),14)
    sound?.impact?.(true)
    voice?.(def.callout,true)
    notify?.(`BOSS ENCOUNTER   /   ${def.title} engaged!`,2.2)
    syncHud()
    return boss
  }

  function hurtBoss(amount){
    if(!boss||amount<=0)return 0
    const liveEscort=boss.rig.escorts.find(e=>e.alive)
    if(liveEscort){
      liveEscort.hp-=amount*.65
      amount*=.55
      if(liveEscort.hp<=0){
        liveEscort.alive=false
        liveEscort.mesh.visible=false
        fx?.wave?.(boss.pos.clone().setY(boss.pos.y+3),7)
        notify?.('Hammer Escort Drone destroyed!',1.0)
      }
    }
    if(boss.barrierHp>0){
      const absorbed=min(boss.barrierHp,amount)
      boss.barrierHp-=absorbed
      amount-=absorbed
      if(boss.barrierHp<=0){
        boss.rig.barrier.visible=false
        fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.8),10)
        notify?.(`${boss.def.title}   /   EM Barrier shattered!`,1.2)
      }
    }
    boss.hp=max(0,boss.hp-amount)
    boss.flash=.16
    if(boss.phase===1&&boss.hp>0&&boss.hp<=boss.maxHp*.5){
      boss.phase=2
      if(boss.def.id==='crimson_dynamo'){
        boss.barrierHp=220
        boss.rig.barrier.visible=true
      }
      fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.5),16)
      sound?.impact?.(true)
      voice?.(`${boss.def.title} entering Phase Two overdrive! Watch for heavy attacks!`,true)
      notify?.(`${boss.def.title}   /   PHASE II OVERDRIVE!`,1.7)
    }
    if(boss.hp<=0){
      const defeatedTitle=boss.def.title
      const defeatedPos=boss.pos.clone().setY(boss.pos.y+1.5)
      clear()
      fx?.wave?.(defeatedPos,24)
      sound?.impact?.(true)
      voice?.(`${defeatedTitle} neutralized. Outstanding work, sir.`,true)
      notify?.(`VICTORY   /   ${defeatedTitle} defeated!`,2.4)
      onDefeat?.(defeatedTitle,defeatedPos)
      return 1
    }
    syncHud()
    return 1
  }

  const toCenter=new V(),closestPt=new V()
  function clampVal(x,a,b){return max(a,min(b,x))}
  function ray(origin,dir,maxDist,r=0){
    if(!boss)return null
    const centerY=boss.pos.y+boss.height*.52
    toCenter.set(boss.pos.x-origin.x,centerY-origin.y,boss.pos.z-origin.z)
    const t=toCenter.dot(dir)
    if(t<0||t>maxDist+boss.radius)return null
    closestPt.copy(origin).addScaledVector(dir,clampVal(t,0,maxDist))
    const rad=boss.radius+r+.25
    const dx=closestPt.x-boss.pos.x,dy=closestPt.y-centerY,dz=closestPt.z-boss.pos.z
    if(dx*dx+dy*dy*.55+dz*dz>rad*rad)return null
    const dist=max(0,t-boss.radius*.6)
    return {
      distance:dist,
      point:origin.clone().addScaledVector(dir,dist),
      normal:dir.clone().negate(),
      boss:true
    }
  }

  function damage(center,radius,amount){
    if(!boss||amount<=0)return 0
    const cy=boss.pos.y+boss.height*.5
    const d=hypot(center.x-boss.pos.x,center.y-cy,center.z-boss.pos.z)
    if(d>radius+boss.radius+.4)return 0
    const falloff=1-min(.55,max(0,d-boss.radius)/max(1,radius))
    return hurtBoss(amount*falloff)
  }

  const attackFrom=new V(),attackTo=new V(),attackDir=new V()

  function update(dt,time,playerPos){
    if(!boss)return
    const {def,rig}=boss
    const dx=playerPos.x-boss.pos.x,dz=playerPos.z-boss.pos.z
    const dist=hypot(dx,dz),dist3=hypot(dx,playerPos.y-boss.pos.y,dz)
    const targetYaw=Math.atan2(-dx,-dz)
    const dyaw=Math.atan2(sin(targetYaw-rig.group.rotation.y),cos(targetYaw-rig.group.rotation.y))
    rig.group.rotation.y+=dyaw*(1-Math.exp(-dt*5.5))

    const moveSpd=(boss.phase===2?9.4:6.6)*(def.id==='whiplash'?1.15:1)
    if(dist>11&&boss.telegraphTimer<=0){
      boss.pos.x+=(dx/dist)*moveSpd*dt
      boss.pos.z+=(dz/dist)*moveSpd*dt
      boss.stride+=dt*moveSpd*1.7
    }
    const groundY=max(0,land?.ground?.(boss.pos.x,boss.pos.z)??0)+.03
    if(def.id==='hammer_drones'){
      const desiredY=max(groundY+3.5,min(playerPos.y+.5,groundY+26))+sin(time*2.2)*.6
      boss.pos.y+=(desiredY-boss.pos.y)*(1-Math.exp(-dt*3.5))
    }else{
      boss.pos.y+=(groundY-boss.pos.y)*(1-Math.exp(-dt*9))
    }
    rig.group.position.copy(boss.pos)

    const swing=dist>11?sin(boss.stride)*.48:sin(time*2.2)*.06
    rig.legL.rotation.x=swing;rig.legR.rotation.x=-swing
    rig.armL.rotation.x=-.45-swing*.5;rig.armR.rotation.x=-.45+swing*.5
    if(rig.whips.length){
      rig.whips[0].rotation.z=.35+sin(time*8)*.42
      rig.whips[1].rotation.z=-.35-cos(time*8)*.42
    }
    for(const e of rig.escorts){
      if(!e.alive)continue
      const a=time*1.9+(e.side>0?0:PI)
      e.mesh.position.set(cos(a)*4.2,2.4+sin(time*3+e.side)*.4,sin(a)*4.2)
      e.mesh.lookAt(playerPos.x-boss.pos.x,1.8,playerPos.z-boss.pos.z)
    }
    if(rig.barrier.visible)rig.barrier.rotation.y+=dt*2.4

    if(boss.telegraphTimer>0){
      boss.telegraphTimer=max(0,boss.telegraphTimer-dt)
      const u=1-boss.telegraphTimer/.85
      rig.telegraph.material.opacity=.18+.48*u
      rig.telegraph.scale.setScalar(.45+.65*u)
      rig.armL.rotation.x=rig.armR.rotation.x=-1.65*u
      if(boss.telegraphTimer===0){
        rig.telegraph.material.opacity=0
        const slamR=def.id==='whiplash'?14.5:12.5
        fx?.wave?.(boss.pos.clone().setY(boss.pos.y+1.1),slamR)
        sound?.impact?.(true)
        if(dist3<slamR){
          attackDir.set(dx,playerPos.y-boss.pos.y,dz).normalize()
          hitPlayer?.(boss.phase===2?26:18,attackDir)
        }
      }
      return
    }

    boss.attackCD-=dt*(boss.phase===2?1.38:1)
    if(boss.attackCD<=0&&dist3<135){
      if(dist3<15.5){
        boss.telegraphTimer=.85
        boss.attackCD=2.6
        notify?.(`${def.title}   /   Heavy attack incoming — Guard [K] or Dodge [L]!`,1.0)
      }else{
        boss.attackCD=def.id==='iron_monger'?.55:def.id==='hammer_drones'?.75:1.15
        attackFrom.copy(boss.pos).setY(boss.pos.y+boss.height*.68)
        attackTo.copy(playerPos).setY(playerPos.y+1.05)
        fx?.shot?.(attackFrom,attackTo,def.id==='crimson_dynamo'||boss.phase===2)
        sound?.combat?.('hostile')
        if(Math.random()<(boss.phase===2?.62:.48)){
          attackDir.subVectors(attackTo,attackFrom).normalize()
          hitPlayer?.(def.id==='iron_monger'?8:11,attackDir)
        }
      }
    }
  }

  function hostiles(){
    if(!boss)return []
    return [{
      pos:[boss.pos.x,boss.pos.y+.4,boss.pos.z],
      type:boss.def.title,
      kind:'capital',
      isBoss:true
    }]
  }

  return {
    spawn,clear,ray,damage,hurtBoss,update,hostiles,
    get active(){return !!boss},
    get current(){return boss},
    stats:()=>boss?{
      active:true,id:boss.def.id,title:boss.def.title,
      hp:Math.ceil(boss.hp),maxHp:boss.maxHp,phase:boss.phase,barrierHp:Math.ceil(boss.barrierHp),
      pos:boss.pos.toArray()
    }:{active:false}
  }
}
