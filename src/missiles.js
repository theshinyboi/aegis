import * as T from 'three'

// A small, independent pool for guided nanotech missiles. Missiles use the
// game's authoritative trace function and report one radial impact to both
// combat managers through the supplied callback.
export function guidedMissiles(scene, trace, impact, {capacity=8,speed=155,turnRate=2.35}={}){
  const root=new T.Group();root.name='Nanotech guided missiles';scene.add(root)
  const bodyMat=new T.MeshStandardMaterial({color:0x343a42,metalness:.82,roughness:.26})
  const noseMat=new T.MeshStandardMaterial({color:0xc6a15d,metalness:.88,roughness:.2})
  const glowMat=new T.MeshBasicMaterial({color:0xff9b42})
  const bodyGeo=new T.CylinderGeometry(.055,.072,.43,9)
  const noseGeo=new T.ConeGeometry(.057,.17,9)
  const flameGeo=new T.ConeGeometry(.043,.23,8)
  const haloGeo=new T.SphereGeometry(.09,8,6)
  const pool=Array.from({length:capacity},(_,i)=>{
    const mesh=new T.Group();mesh.name='Nanotech missile '+i
    const body=new T.Mesh(bodyGeo,bodyMat);body.rotation.x=-Math.PI/2;mesh.add(body)
    const nose=new T.Mesh(noseGeo,noseMat);nose.rotation.x=-Math.PI/2;nose.position.z=-.29;mesh.add(nose)
    const flame=new T.Mesh(flameGeo,glowMat);flame.rotation.x=Math.PI/2;flame.position.z=.31;mesh.add(flame)
    const halo=new T.Mesh(haloGeo,glowMat);halo.position.z=.26;mesh.add(halo)
    root.add(mesh);mesh.visible=false
    return {mesh,p:new T.Vector3(),v:new T.Vector3(),target:new T.Vector3(),age:0,damage:1,active:false}
  })
  const dir=new T.Vector3(),next=new T.Vector3(),desired=new T.Vector3(),q=new T.Quaternion()
  const fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0),velDir=new T.Vector3()
  let launched=0,impacts=0
  function launch(origin,target,damage=1){
    const m=pool.find(x=>!x.active);if(!m)return false
    m.p.copy(origin);m.target.copy(target);dir.subVectors(target,origin).normalize()
    if(dir.lengthSq()<.5)return false
    m.v.copy(dir).multiplyScalar(speed);m.age=0;m.damage=damage;m.active=true;m.mesh.visible=true
    m.mesh.position.copy(origin);m.mesh.quaternion.setFromUnitVectors(fwd,dir)
    launched++;return true
  }
  function explode(m,hit,axis){
    m.active=false;m.mesh.visible=false;impacts++
    impact(hit?.point??m.p,axis,m.damage,hit)
  }
  function update(dt){
    if(!(dt>0))return
    for(const m of pool){
      if(!m.active)continue
      let left=dt
      while(left>1e-6&&m.active){
        const h=Math.min(left,1/60);left-=h;m.age+=h
        desired.subVectors(m.target,m.p)
        if(desired.lengthSq()>.01){
          desired.normalize();dir.copy(m.v).normalize()
          const angle=dir.angleTo(desired),blend=Math.min(1,turnRate*h/Math.max(angle,1e-5))
          dir.lerp(desired,blend).normalize();m.v.copy(dir).multiplyScalar(speed)
        }
        next.copy(m.p).addScaledVector(m.v,h)
        dir.subVectors(next,m.p);const length=dir.length()
        const hit=length>1e-5?trace(m.p,dir.normalize(),length,.16,true,true):null
        if(hit||m.age>9||next.y< -12){
          velDir.copy(m.v).normalize()
          if(hit){m.p.copy(hit.point);explode(m,hit,velDir)}
          else if(m.age>9){const miss={point:m.p.clone(),normal:up.clone()};explode(m,miss,velDir)}
          else {m.active=false;m.mesh.visible=false}
        }else m.p.copy(next)
      }
      if(m.active){
        velDir.copy(m.v).normalize()
        m.mesh.position.copy(m.p);q.setFromUnitVectors(fwd,velDir);m.mesh.quaternion.copy(q)
      }
    }
  }
  function clear(){for(const m of pool){m.active=false;m.mesh.visible=false;m.age=0}launched=impacts=0}
  function dispose(){clear();scene.remove(root);bodyGeo.dispose();noseGeo.dispose();flameGeo.dispose();haloGeo.dispose();bodyMat.dispose();noseMat.dispose();glowMat.dispose()}
  return {launch,update,clear,dispose,stats:()=>({launched,impacts,active:pool.filter(m=>m.active).length})}
}
