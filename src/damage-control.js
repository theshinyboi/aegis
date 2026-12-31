import * as T from 'three'

const V=T.Vector3,{sin,cos,PI}=Math

// Damage Control Reconstruction Drones (Item 68):
// Toggleable "Auto-Repair City" mode deploying composite 3D yellow utility drones
// with welding beams that fly to damaged billboards/turbines/masts and restore them.

function buildDamageControlDrone(){
  const g=new T.Group()
  const yellowMat=new T.MeshStandardMaterial({color:0xf2bc28,metalness:.65,roughness:.32})
  const darkMat=new T.MeshStandardMaterial({color:0x1e242c,metalness:.82,roughness:.36})
  const cyanMat=new T.MeshBasicMaterial({color:0x5cecff})

  const hull=new T.Mesh(new T.BoxGeometry(1.15,.72,1.35),yellowMat)
  const visor=new T.Mesh(new T.BoxGeometry(.85,.28,.16),cyanMat);visor.position.set(0,.08,-.68)
  const ring=new T.Mesh(new T.TorusGeometry(.95,.07,8,18),darkMat);ring.rotation.x=PI*.5
  const beacon=new T.Mesh(new T.SphereGeometry(.18,8,6),new T.MeshBasicMaterial({color:0xff8822}));beacon.position.y=.48
  const weldBeam=new T.Mesh(
    new T.ConeGeometry(.24,6.5,8,1,true),
    new T.MeshBasicMaterial({color:0x66f0ff,transparent:true,opacity:.62,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  )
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
    for(let i=0;i<drones.length;i++){
      const d=drones[i]
      if(!damaged.length){
        d.group.visible=false
        d.targetId=null
        d.weldBeam.visible=false
        continue
      }
      d.group.visible=true
      d.ring.rotation.z=time*6+d.phase
      let target=damaged.find(x=>x.id===d.targetId)||damaged[i%damaged.length]
      d.targetId=target.id
      const goal=new V(target.pos.x+cos(time+d.phase)*4.5,target.pos.y+6.2,target.pos.z+sin(time+d.phase)*4.5)
      const dist=d.pos.distanceTo(goal)
      if(dist>2.5){
        d.pos.lerp(goal,1-Math.exp(-dt*2.4))
        d.weldBeam.visible=false
      }else{
        d.weldBeam.visible=true
        d.weldProgress+=dt*.22
        if(Math.random()<.12)fx?.flash?.(target.pos,0x66f0ff,1.6,.08)
        if(d.weldProgress>=1){
          d.weldProgress=0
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
