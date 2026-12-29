import * as T from 'three'

// Lightweight physical rounds for the Mark 50 rotary cannon. Collision is
// swept per simulation step so fast rounds cannot tunnel through targets.
export function ballisticRounds(scene,trace,impact,{capacity=64,speed=285,gravity=7}={}){
  const root=new T.Group();root.name='Mark 50 ballistic rounds';scene.add(root)
  const geometry=new T.CylinderGeometry(.012,.018,.19,6).rotateX(-Math.PI/2)
  const material=new T.MeshBasicMaterial({color:0xffd28b})
  const pool=Array.from({length:capacity},(_,i)=>{
    const mesh=new T.Mesh(geometry,material);mesh.name='Ballistic tracer '+i;mesh.visible=false;root.add(mesh)
    return {mesh,p:new T.Vector3(),v:new T.Vector3(),age:0,active:false,damage:1}
  })
  const next=new T.Vector3(),axis=new T.Vector3(),forward=new T.Vector3(0,0,-1)
  let fired=0,hits=0
  function launch(origin,target,damage=1,spread=0){
    const b=pool.find(x=>!x.active);if(!b)return false
    axis.subVectors(target,origin).normalize()
    if(spread){const n=fired+1;axis.x+=Math.sin(n*12.9898)*spread;axis.y+=Math.sin(n*78.233)*spread;axis.z+=Math.sin(n*39.425)*spread;axis.normalize()}
    b.p.copy(origin);b.v.copy(axis).multiplyScalar(speed);b.age=0;b.damage=damage;b.active=true;b.mesh.visible=true;b.mesh.position.copy(origin)
    b.mesh.quaternion.setFromUnitVectors(forward,axis);fired++;return true
  }
  function update(dt){
    if(!(dt>0))return
    for(const b of pool){if(!b.active)continue
      let left=dt
      while(left>1e-6&&b.active){
        const h=Math.min(left,1/120);left-=h;b.age+=h
        b.v.y-=gravity*h;next.copy(b.p).addScaledVector(b.v,h);axis.subVectors(next,b.p);const length=axis.length()
        const hit=length>1e-5?trace(b.p,axis.divideScalar(length),length,.035,true,true):null
        if(hit){b.p.copy(hit.point);b.active=false;b.mesh.visible=false;hits++;impact(hit,axis.copy(b.v).normalize(),b.damage)}
        else if(b.age>1.6||next.y< -10){b.active=false;b.mesh.visible=false}
        else b.p.copy(next)
      }
      if(b.active){
        b.mesh.position.copy(b.p)
        b.mesh.quaternion.setFromUnitVectors(forward,axis.copy(b.v).normalize())
      }
    }
  }
  function clear(){for(const b of pool){b.active=false;b.mesh.visible=false;b.age=0}fired=hits=0}
  function dispose(){clear();scene.remove(root);geometry.dispose();material.dispose()}
  return {launch,update,clear,dispose,stats:()=>({fired,hits,active:pool.filter(b=>b.active).length})}
}
