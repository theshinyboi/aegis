import * as T from 'three'

const V=T.Vector3,{sin,cos,PI}=Math

// Environmental Weaponization & Repulsor Grapple (Digit6)
// Grabs nearby taxi cab / Roxxon fuel tanker / steel I-beam / Arctic cryo canister
// with a glowing cyan repulsor tether, levitates it ahead while flying, and hurls it at 118 m/s!

const PROP_KINDS=[
  {id:'taxi',      label:'Yellow Cab',          color:0xf4c430,size:[1.9,1.25,4.1],damage:125,radius:11},
  {id:'container', label:'Shipping Container',  color:0xb83828,size:[2.35,2.35,5.4],damage:175,radius:14},
  {id:'drone',     label:'Stunned Drone',       color:0x36485e,size:[1.1,1.6,1.1], damage:145,radius:12},
  {id:'tanker',    label:'Roxxon Fuel Tank',    color:0xd93829,size:[2.1,2.0,4.8], damage:165,radius:15},
  {id:'girder',    label:'Steel I-Beam',        color:0x788799,size:[.65,.65,5.8], damage:135,radius:10},
  {id:'cryo',      label:'Cryo Canister',       color:0x66e3ff,size:[1.3,1.3,3.2], damage:145,radius:13},
  {id:'pillar',    label:'Concrete Pillar',     color:0x868c94,size:[1.15,1.15,5.6],damage:195,radius:15}
]

export function createGrappleWeapons(scene,{
  fx,sound,notify,damageArea,onShake,biomeAt,getHostiles
}={}){
  const holder=new T.Group()
  holder.name='Repulsor Grapple Payload'
  holder.visible=false
  scene.add(holder)

  // Glowing cyan magnetic repulsor tether beam + travelling energy rings
  const tetherGeo=new T.CylinderGeometry(.065,.095,1,10,1,true)
  tetherGeo.rotateX(PI/2)
  const tetherMat=new T.MeshBasicMaterial({color:0x5cecff,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false})
  const tether=new T.Mesh(tetherGeo,tetherMat)
  tether.visible=false
  scene.add(tether)

  const rings=[]
  const ringGeo=new T.TorusGeometry(.34,.025,6,18)
  for(let i=0;i<3;i++){
    const r=new T.Mesh(ringGeo,tetherMat)
    r.visible=false
    scene.add(r)
    rings.push(r)
  }

  let state='idle' // 'idle' | 'held' | 'thrown'
  let currentKind=PROP_KINDS[0]
  let payloadMesh=null
  let throwTimer=0
  const pos=new V(),vel=new V(),mid=new V()
  const _anchor=new V(),_desired=new V(),_dir=new V(),_up=new V(0,1,0)

  function disposePayload(){
    if(!payloadMesh)return
    const geos=new Set(),mats=new Set()
    payloadMesh.traverse(o=>{
      if(o.geometry)geos.add(o.geometry)
      if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)
    })
    for(const g of geos)g.dispose?.()
    for(const m of mats)m.dispose?.()
    holder.remove(payloadMesh)
    payloadMesh=null
  }

  function buildPayload(kind){
    disposePayload()
    const g=new T.Group()
    const mat=new T.MeshStandardMaterial({color:kind.color,metalness:.68,roughness:.32})
    const dark=new T.MeshStandardMaterial({color:0x1b2028,metalness:.55,roughness:.45})
    const glass=new T.MeshStandardMaterial({color:0x5288aa,metalness:.88,roughness:.14})
    const glow=new T.MeshBasicMaterial({color:0xff4438,toneMapped:false})
    const [sx,sy,sz]=kind.size
    if(kind.id==='taxi'){
      const body=new T.Mesh(new T.BoxGeometry(sx,sy*.55,sz),mat)
      g.add(body)
      const cab=new T.Mesh(new T.BoxGeometry(sx*.82,sy*.48,sz*.48),glass)
      cab.position.set(0,sy*.5,-.15);g.add(cab)
      const roof=new T.Mesh(new T.BoxGeometry(sx*.76,.08,sz*.38),mat)
      roof.position.set(0,sy*.76,-.15);g.add(roof)
      const wheelGeo=new T.CylinderGeometry(.32,.32,.22,12);wheelGeo.rotateZ(PI/2)
      for(const wx of [-sx*.48,sx*.48])for(const wz of [-sz*.3,sz*.3]){
        const w=new T.Mesh(wheelGeo,dark);w.position.set(wx,-sy*.25,wz);g.add(w)
      }
    }else if(kind.id==='container'){
      const box=new T.Mesh(new T.BoxGeometry(sx,sy,sz),mat)
      g.add(box)
      const ribGeo=new T.BoxGeometry(sx+.08,sy*.94,.14)
      for(let i=-4;i<=4;i++){
        const rib=new T.Mesh(ribGeo,dark)
        rib.position.z=i*.58;g.add(rib)
      }
    }else if(kind.id==='drone'){
      const hull=new T.Mesh(new T.CylinderGeometry(.42,.34,1.25,10),dark)
      g.add(hull)
      const head=new T.Mesh(new T.SphereGeometry(.26,10,8),mat)
      head.position.y=.78;g.add(head)
      const visor=new T.Mesh(new T.BoxGeometry(.3,.08,.18),glow)
      visor.position.set(0,.78,.2);g.add(visor)
      const wingGeo=new T.BoxGeometry(.72,.14,.34)
      for(const s of [-1,1]){
        const wing=new T.Mesh(wingGeo,mat)
        wing.position.set(s*.58,.25,-.14);wing.rotation.z=-s*.25;g.add(wing)
      }
    }else if(kind.id==='tanker'||kind.id==='cryo'){
      const cyl=new T.Mesh(new T.CylinderGeometry(sx*.48,sx*.48,sz*.95,12),mat)
      cyl.rotation.x=PI/2;g.add(cyl)
      const band=new T.Mesh(new T.TorusGeometry(sx*.5,.06,8,18),dark)
      g.add(band)
    }else if(kind.id==='pillar'){
      const col=new T.Mesh(new T.CylinderGeometry(sx*.52,sx*.58,sz,10),mat)
      col.rotation.x=PI/2;g.add(col)
      const capGeo=new T.BoxGeometry(sx*1.1,sx*1.1,.28)
      for(const z of [-sz*.48,sz*.48]){
        const cap=new T.Mesh(capGeo,dark)
        cap.position.z=z;g.add(cap)
      }
    }else{
      const body=new T.Mesh(new T.BoxGeometry(sx,sy,sz),mat)
      g.add(body)
      const cap=new T.Mesh(new T.BoxGeometry(sx*1.3,.14,sz),dark)
      cap.position.y=sy*.5;g.add(cap)
    }
    payloadMesh=g
    holder.add(g)
  }

  function pickKindForBiome(playerPos,heavyLift=false){
    if(heavyLift)return PROP_KINDS.find(k=>k.id==='pillar')||PROP_KINDS[1]
    const list=getHostiles?.()||[]
    const nearDrone=list.find(h=>{
      const hp=Array.isArray(h.pos)?h.pos:[h.pos?.x||0,h.pos?.y||0,h.pos?.z||0]
      return !h.isBoss&&Math.hypot(hp[0]-playerPos.x,hp[2]-playerPos.z)<24
    })
    if(nearDrone)return PROP_KINDS.find(k=>k.id==='drone')
    const b=biomeAt?.(playerPos)?.id||'city'
    if(b==='arctic')return PROP_KINDS.find(k=>k.id==='cryo')
    if(b==='roxxon')return PROP_KINDS.find(k=>k.id==='tanker')
    if(playerPos.z<-200||Math.abs(playerPos.x)>210)return PROP_KINDS.find(k=>k.id==='container')
    return Math.random()<.55?PROP_KINDS[0]:PROP_KINDS[1]
  }

  function grab(playerPos,heading,heavyLift=false){
    currentKind=pickKindForBiome(playerPos,heavyLift)
    buildPayload(currentKind)
    state='held'
    holder.visible=true
    tether.visible=true
    for(const r of rings)r.visible=true
    pos.copy(playerPos).addScaledVector(heading,7.5)
    pos.y+=1.4
    holder.position.copy(pos)
    sound?.prime?.(0)
    fx?.flash?.(pos,0x5cecff,1.5,.1)
    notify?.(`MAGNETIC GRAPPLE   /   ${currentKind.label} tethered — Press [LMB] or [6] to hurl!`,1.8)
    return true
  }

  function hurl(heading,grappleMult=1){
    if(state!=='held')return false
    const mult=Math.max(.75,grappleMult||1)
    state='thrown'
    tether.visible=false
    for(const r of rings)r.visible=false
    throwTimer=2.6
    vel.copy(heading).normalize().multiplyScalar(118*Math.sqrt(mult))
    holder.userData.grappleMult=mult
    sound?.impact?.(false)
    fx?.flash?.(pos,0x5cecff,1.9,.1)
    notify?.(`HURLING ${currentKind.label.toUpperCase()} (${Math.round(mult*100)}% FORCE)!`,1.1)
    return true
  }

  function toggleOrThrow(playerPos,heading,grappleMult=1,heavyLift=false){
    if(state==='held')return hurl(heading,grappleMult)
    if(state==='idle')return grab(playerPos,heading,heavyLift)
    return false
  }

  function detonate(impactPos){
    const mult=holder.userData.grappleMult||1
    const dmg=currentKind.damage*mult
    const rad=currentKind.radius*Math.min(1.5,0.85+mult*0.18)
    state='idle'
    holder.visible=false
    tether.visible=false
    for(const r of rings)r.visible=false
    disposePayload()
    fx?.wave?.(impactPos,rad)
    fx?.hit?.(impactPos,_up,2.4)
    fx?.flash?.(impactPos,currentKind.color,2.4,.14)
    sound?.impact?.(true)
    onShake?.(.15,.22)
    _dir.copy(vel).normalize()
    damageArea?.(impactPos,rad,dmg,_dir,'shock',true)
  }

  function update(dt,time,playerPos,heading,trace,land){
    if(state==='held'){
      _anchor.set(playerPos.x,playerPos.y+1.35,playerPos.z)
      _desired.copy(_anchor).addScaledVector(heading,7.2)
      _desired.y+=sin(time*4.5)*.28
      pos.lerp(_desired,1-Math.exp(-dt*14))
      holder.position.copy(pos)
      holder.rotation.set(sin(time*2.1)*.25,time*1.6,cos(time*1.8)*.2)

      mid.addVectors(_anchor,pos).multiplyScalar(.5)
      tether.position.copy(mid)
      tether.lookAt(pos)
      const dist=Math.max(.4,_anchor.distanceTo(pos))
      tether.scale.set(1,1,dist)
      for(let i=0;i<rings.length;i++){
        const u=((time*1.5+i/rings.length)%1)
        rings[i].position.lerpVectors(_anchor,pos,u)
        rings[i].lookAt(pos)
      }
      return
    }
    if(state==='thrown'){
      throwTimer-=dt
      const stepDist=vel.length()*dt
      _dir.copy(vel).normalize()
      const hit=trace?.(pos,_dir,stepDist+1.4,.85,true)
      if(hit?.point){
        detonate(hit.point)
        return
      }
      pos.addScaledVector(vel,dt)
      vel.y-=14*dt
      holder.position.copy(pos)
      holder.rotation.x+=dt*9
      holder.rotation.y+=dt*6
      const groundY=land?.ground?.(pos.x,pos.z)??0
      if(pos.y<=groundY+.8||throwTimer<=0){
        detonate(pos)
      }
    }
  }

  function reset(){
    state='idle';holder.visible=false;tether.visible=false
    for(const r of rings)r.visible=false
    disposePayload()
  }

  return {
    grab,hurl,toggleOrThrow,update,reset,
    get holding(){return state==='held'},
    get active(){return state!=='idle'},
    get label(){return state==='held'?currentKind.label:''}
  }
}
