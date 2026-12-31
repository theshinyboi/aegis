import * as T from 'three'

const {sin,cos,PI,max,min}=Math
const _mat=new T.Matrix4()
const _pos=new T.Vector3()
const _quat=new T.Quaternion()
const _scale=new T.Vector3()
const _col=new T.Color()
const _euler=new T.Euler()

// Local-space anchor coordinates (relative to hero root) for each of the 5 armor zones
export const ZONE_LOCAL_ANCHORS={
  torso:    [ 0.00, 1.24,  0.00],
  shoulders:[ 0.00, 1.48,  0.00],
  leftArm:  [-0.30, 1.12, -0.02],
  rightArm: [ 0.30, 1.12, -0.02],
  legs:     [ 0.00, 0.48,  0.00]
}

const ZONES=['torso','shoulders','leftArm','rightArm','legs']

// Instanced luminous nanotech particle swarm mounted on the hero rig.
// 1) Passive repair swarm orbits damaged armor zones on nanotech suits.
// 2) Active redistribution streams visible glowing nano-particles from an intact
//    donor zone to a torn target zone when the player uses a skill or flight.
export function createNanoParticleSwarm(heroRoot){
  const COUNT=48
  const geo=new T.OctahedronGeometry(0.014,0)
  const mat=new T.MeshBasicMaterial({
    color:0xffffff,
    transparent:true,
    opacity:0.56,
    blending:T.AdditiveBlending,
    depthWrite:false,
    toneMapped:false
  })
  const mesh=new T.InstancedMesh(geo,mat,COUNT)
  mesh.name='Nanotech Repair & Redistribution Swarm'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.count=0
  if(heroRoot)heroRoot.add(mesh)

  const seeds=Array.from({length:COUNT},(_,i)=>({
    phase:(i*2.39996)%(PI*2),
    speed:2.8+(i%9)*0.42,
    radius:0.12+(i%7)*0.032,
    jitter:((i*37)%100)/100
  }))

  const transfers=[]
  const repairingNames=new Array(ZONES.length)
  const repairingDmg=new Float32Array(ZONES.length)

  function triggerTransfer(fromZone,toZone,duration=0.85){
    if(!ZONE_LOCAL_ANCHORS[fromZone]||!ZONE_LOCAL_ANCHORS[toZone])return
    transfers.push({from:fromZone,to:toZone,t:0,duration:max(0.35,duration)})
    if(transfers.length>4)transfers.shift()
  }

  function clear(){
    transfers.length=0
    mesh.count=0
    mesh.visible=false
  }

  function update(dt=0.016,{active=false,limbState=null,time=0,accentHex=0x5cecff,shellHex=0xd63638}={}){
    const safeDt=min(max(dt,0),0.05)
    for(let i=transfers.length-1;i>=0;i--){
      transfers[i].t+=safeDt/transfers[i].duration
      if(transfers[i].t>=1)transfers.splice(i,1)
    }

    if(!active||!limbState){
      mesh.count=0
      mesh.visible=false
      return
    }

    let repCount=0
    const zones=limbState.zones
    for(let zi=0;zi<ZONES.length;zi++){
      const z=ZONES[zi]
      const val=zones?.[z]??1
      if(val<0.995){
        repairingNames[repCount]=z
        repairingDmg[repCount]=1-val
        repCount++
      }
    }

    if(!repCount&&!transfers.length){
      mesh.count=0
      mesh.visible=false
      return
    }

    mesh.visible=true
    let idx=0

    // 1. Render subtle limb-to-limb redistribution streams (up to 24 particles)
    if(transfers.length){
      const perStream=Math.floor(24/transfers.length)
      for(let ti=0;ti<transfers.length;ti++){
        const tr=transfers[ti]
        const a=ZONE_LOCAL_ANCHORS[tr.from]
        const b=ZONE_LOCAL_ANCHORS[tr.to]
        for(let k=0;k<perStream&&idx<COUNT;k++,idx++){
          const s=seeds[idx]
          const u=T.MathUtils.clamp((tr.t*1.45)-(k/perStream)*0.55,0,1)
          const arc=sin(u*PI)*0.14
          const ang=s.phase+time*8+u*6
          const spread=(1-Math.abs(u*2-1))*0.06+0.015
          _pos.set(
            a[0]+(b[0]-a[0])*u+cos(ang)*spread,
            a[1]+(b[1]-a[1])*u+arc+sin(ang*1.3)*spread*0.5,
            a[2]+(b[2]-a[2])*u-0.05*sin(u*PI)+sin(ang)*spread
          )
          const sc=u>0.03&&u<0.97?(0.42+sin(u*PI)*0.48):0.001
          _euler.set(time*6+s.phase,time*7,s.phase)
          _quat.setFromEuler(_euler)
          _scale.setScalar(sc)
          _mat.compose(_pos,_quat,_scale)
          mesh.setMatrixAt(idx,_mat)
          _col.setHex(k%3===0?0xffffff:(k%3===1?accentHex:shellHex))
          mesh.setColorAt(idx,_col)
        }
      }
    }

    // 2. Render restrained micro-particles orbiting damaged zones
    if(repCount){
      const remaining=COUNT-idx
      const perZone=Math.max(1,Math.floor(remaining/repCount))
      for(let ri=0;ri<repCount;ri++){
        const zName=repairingNames[ri]
        const zDmg=repairingDmg[ri]
        const anchor=ZONE_LOCAL_ANCHORS[zName]
        const countForZone=Math.min(6,Math.max(2,Math.round(perZone*Math.min(1,0.3+zDmg*0.7))))
        for(let k=0;k<countForZone&&idx<COUNT;k++,idx++){
          const s=seeds[idx]
          const ang=s.phase+time*(s.speed*0.75)
          const rad=s.radius*(0.45+0.4*zDmg)
          const yOff=sin(time*3.2+s.phase*2.1)*(zName==='legs'?0.22:0.12)
          _pos.set(
            anchor[0]+cos(ang)*rad,
            anchor[1]+yOff,
            anchor[2]+sin(ang)*rad
          )
          const pulse=0.45+0.35*sin(time*10+s.phase*3)
          _euler.set(time*4+s.phase,ang,s.phase)
          _quat.setFromEuler(_euler)
          _scale.setScalar(0.36+pulse*0.42)
          _mat.compose(_pos,_quat,_scale)
          mesh.setMatrixAt(idx,_mat)
          _col.setHex(k%4===0?0xffffff:(k%2===0?accentHex:shellHex))
          mesh.setColorAt(idx,_col)
        }
      }
    }

    mesh.count=idx
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor){
      mesh.instanceColor.setUsage?.(T.DynamicDrawUsage)
      mesh.instanceColor.needsUpdate=true
    }
  }

  return {
    mesh,
    triggerTransfer,
    clear,
    update,
    get activeTransfers(){return transfers.length}
  }
}
