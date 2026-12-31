import * as T from 'three'

const V=T.Vector3,{sin,cos,PI}=Math

// Damage Control Reconstruction Drones (Item 68):
// Toggleable "Auto-Repair City" mode deploying composite 3D yellow utility drones
// with welding beams that fly to damaged billboards/turbines/masts and restore them.

let _dcAssets=null
function getDroneAssets(){
  if(_dcAssets)return _dcAssets
  _dcAssets={
    yellowMat:new T.MeshStandardMaterial({color:0xf2bc28,metalness:.65,roughness:.32}),
    darkMat:new T.MeshStandardMaterial({color:0x1e242c,metalness:.82,roughness:.36}),
    cyanMat:new T.MeshBasicMaterial({color:0x5cecff}),
    beaconMat:new T.MeshBasicMaterial({color:0xff8822}),
    beamMat:new T.MeshBasicMaterial({color:0x66f0ff,transparent:true,opacity:.62,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),
    hullGeo:new T.BoxGeometry(1.15,.72,1.35),
    visorGeo:new T.BoxGeometry(.85,.28,.16),
    ringGeo:new T.TorusGeometry(.95,.07,8,18),
    beaconGeo:new T.SphereGeometry(.18,8,6),
    beamGeo:new T.ConeGeometry(.24,6.5,8,1,true)
  }
  return _dcAssets
}

function buildDamageControlDrone(){
  const a=getDroneAssets()
  const g=new T.Group()
  const hull=new T.Mesh(a.hullGeo,a.yellowMat)
  const visor=new T.Mesh(a.visorGeo,a.cyanMat);visor.position.set(0,.08,-.68)
  const ring=new T.Mesh(a.ringGeo,a.darkMat);ring.rotation.x=PI*.5
  const beacon=new T.Mesh(a.beaconGeo,a.beaconMat);beacon.position.y=.48
  const weldBeam=new T.Mesh(a.beamGeo,a.beamMat)
  weldBeam.position.set(0,-3.25,-.2)
  weldBeam.visible=false
  g.add(hull,visor,ring,beacon,weldBeam)
  return {group:g,ring,weldBeam}
}

export function createDamageControlSystem(scene,{landmarks,fx,notify}){
  const root=new T.Group()
  root.name='Damage Control Reconstruction Drones'
  scene.add(root)

  let enabled=true
  const drones=[]
  for(let i=0;i<3;i++){
    const built=buildDamageControlDrone()
    built.group.position.set(-40+i*40,55,40)
    built.group.visible=false
    root.add(built.group)
    drones.push({
      ...built,
      pos:built.group.position.clone(),
      targetId:null,
      weldProgress:0,
      phase:i*2.1
    })
  }
  const _goal=new V()
  const repairedThisFrame=new Set()

  function setEnabled(on){
    enabled=!!on
    root.visible=enabled
    notify?.(`DAMAGE CONTROL AUTO-REPAIR   /   ${enabled?'ONLINE':'PAUSED'}`,1.5)
    return enabled
  }

  function update(dt,time){
    root.visible=enabled
    if(!enabled||!landmarks)return
    const damaged=landmarks.getDamagedList?.()||[]
    repairedThisFrame.clear()
    for(let i=0;i<drones.length;i++){
      const d=drones[i]
      if(!damaged.length){
        d.group.visible=false
        d.targetId=null
        d.weldProgress=0
        d.weldBeam.visible=false
        continue
      }
      d.group.visible=true
      d.ring.rotation.z=time*6+d.phase
      let target=damaged.find(x=>x.id===d.targetId&&!repairedThisFrame.has(x.id))
      if(!target){
        target=damaged.find(x=>!repairedThisFrame.has(x.id))||damaged[i%damaged.length]
      }
      if(!target||repairedThisFrame.has(target.id)){
        d.weldBeam.visible=false
        d.weldProgress=0
        d.targetId=null
        continue
      }
      if(d.targetId!==target.id){
        d.targetId=target.id
        d.weldProgress=0
      }
      _goal.set(target.pos.x+cos(time+d.phase)*4.5,target.pos.y+6.2,target.pos.z+sin(time+d.phase)*4.5)
      const dist=d.pos.distanceTo(_goal)
      if(dist>2.5){
        d.pos.lerp(_goal,1-Math.exp(-dt*2.4))
        d.weldBeam.visible=false
      }else{
        d.weldBeam.visible=true
        d.weldProgress+=dt*.22
        if(Math.random()<.12)fx?.flash?.(target.pos,0x66f0ff,1.6,.08)
        if(d.weldProgress>=1){
          d.weldProgress=0
          repairedThisFrame.add(target.id)
          landmarks.repairTarget?.(target.id)
          fx?.wave?.(target.pos,8)
          notify?.(`DAMAGE CONTROL   /   ${target.name} reconstructed!`,1.8)
          d.targetId=null
        }
      }
      d.group.position.copy(d.pos)
      d.group.lookAt(target.pos)
    }
  }

  return {
    setEnabled,update,
    get enabled(){return enabled},
    get activeCount(){return drones.filter(d=>d.group.visible).length}
  }
}
