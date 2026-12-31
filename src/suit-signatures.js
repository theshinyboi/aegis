import * as T from 'three'

const V=T.Vector3,{sin,cos,PI}=Math

// Suit-Specific Ultimates & Signatures (triggered with KeyQ on non-Model-51 suits).
// Gives iconic armors distinct cinema-grade signature abilities with unique FX & gameplay.

export const SUIT_SIGNATURE_META={
  'Mark 85':          {id:'mk85_lightning', name:'LIGHTNING SUPER-UNIBEAM', cd:9,  desc:'Absorbs ambient storm energy into a massive piercing beam.'},
  'Rescue':           {id:'rescue_pulse',   name:'NANO REPAIR PULSE WAVE',  cd:10, desc:'Expanding emerald barrier heals you (+45 HP) and repairs allies.'},
  'Starboost':        {id:'starboost_drop', name:'ORBITAL DIVE-BOMB STRIKE',cd:9,  desc:'Blasts upward then slams down with a supersonic shock ring.'},
  'Stealth':          {id:'stealth_blink',  name:'SHADOW AMBUSH BLINK',     cd:7,  desc:'Cloaks, blinks forward 28 m, and delivers a guaranteed shock crit.'},
  'Silver Centurion': {id:'cent_rail',      name:'RAIL-CANNON BARRAGE',     cd:8,  desc:'Triple synchronized armor-piercing rail shots along the reticle.'},
  'Hulkbuster':       {id:'hb_thunderclap', name:'TWIN-ARM THUNDERCLAP',    cd:7,  desc:'Colossal sonic shockwave cone staggers and blasts enemies.'},
  'default':          {id:'arc_overburst',  name:'ARC OVERBURST NOVA',      cd:8,  desc:'360° repulsor energy discharge clearing nearby hostiles.'}
}

export function getSuitSignature(title=''){
  if(!title)return SUIT_SIGNATURE_META.default
  for(const key of Object.keys(SUIT_SIGNATURE_META)){
    if(key!=='default'&&title.includes(key))return SUIT_SIGNATURE_META[key]
  }
  return SUIT_SIGNATURE_META.default
}

export function createSuitSignatures({scene,fx,sound,notify,damageArea,heal,setPower,onShake,veronica}={}){
  const root=new T.Group()
  root.name='Suit Signature VFX'
  scene?.add?.(root)

  const plateGeo=new T.BoxGeometry(.42,.22,.68)
  const plateMat=new T.MeshStandardMaterial({color:0xd8b25a,emissive:0xff5522,emissiveIntensity:1.1,metalness:.88,roughness:.22})
  const swarm=[]
  for(let i=0;i<8;i++){
    const m=new T.Mesh(plateGeo,plateMat)
    m.visible=false
    root.add(m)
    swarm.push({mesh:m,active:false,t:0,angle:i*PI*2/8,origin:new V(),dir:new V()})
  }

  let cooldown=0
  let swarmActive=false

  function trigger({kit,pos,vel,heading,camPos,camDir,stormActive=false,trace}={}){
    if(cooldown>0){
      notify?.(`Signature recharging   /   ${cooldown.toFixed(1)}s`,.8)
      return false
    }
    const meta=getSuitSignature(kit?.title)
    cooldown=meta.cd
    const origin=pos.clone().setY(pos.y+1.35)
    const aimOrig=camPos?camPos.clone():origin
    const dir=(camDir||heading).clone().normalize()

    if(veronica?.active||meta.id==='hb_thunderclap'){
      if(veronica?.active&&veronica.thunderclap){
        veronica.thunderclap(pos,dir)
        return true
      }
      damageArea?.(origin.clone().addScaledVector(dir,7),18,120,dir,'shock',true)
      fx?.wave?.(origin.clone().addScaledVector(dir,5),20)
      sound?.thunderclap?.()
      onShake?.(.2,.26)
      notify?.(`SIGNATURE: ${meta.name}!`,1.5)
      return true
    }

    if(meta.id==='mk85_lightning'){
      const stormMult=stormActive?1.55:1.0
      const end=trace?.(aimOrig,dir,120,0.4,true)?.point??aimOrig.clone().addScaledVector(dir,120)
      const fireDir=end.clone().sub(origin).normalize()
      fx?.beam?.(origin,end,stormActive?0x9ef6ff:0x4ceeff,stormActive?3.2:2.2)
      fx?.wave?.(end,stormActive?24:18)
      fx?.flash?.(origin,0x8ef8ff,stormActive?4.2:2.8,.28)
      damageArea?.(end,stormActive?20:15,155*stormMult,fireDir,'beam',true)
      sound?.lightning?.()
      sound?.impact?.(true)
      onShake?.(.18,.24)
      notify?.(`${meta.name}${stormActive?' · STORM OVERCHARGED (1.55×)!':''}`,1.8)
      return true
    }

    if(meta.id==='mk42_swarm'){
      swarmActive=true
      for(const s of swarm){
        s.active=true;s.t=0;s.origin.copy(origin);s.dir.copy(dir);s.mesh.visible=true
      }
      sound?.trick?.('dash')
      const focus=trace?.(aimOrig,dir,85,0.4,true)?.point??origin.clone().addScaledVector(dir,12)
      damageArea?.(origin.clone().lerp(focus,Math.min(1,16/Math.max(1,origin.distanceTo(focus)))),14,95,dir,'pulse',true)
      notify?.('MARK 42   /   Prehensile Armor Swarm deployed!',1.5)
      return true
    }

    if(meta.id==='rescue_pulse'){
      heal?.(45)
      setPower?.(1)
      fx?.wave?.(origin,26)
      fx?.flash?.(origin,0x42ffa8,3.2,.24)
      damageArea?.(origin,22,70,new V(0,1,0),'shock',true)
      sound?.prime?.(1)
      notify?.('RESCUE   /   +45 HP Nano Repair Pulse & Full Arc Energy!',1.7)
      return true
    }

    if(meta.id==='starboost_drop'){
      vel?.addScaledVector(new V(0,1,0),22)
      vel?.addScaledVector(dir,36)
      fx?.wave?.(origin,22)
      fx?.hit?.(origin,new V(0,1,0),2.6)
      damageArea?.(origin,18,125,dir,'shock',true)
      sound?.sonicBoom?.()
      onShake?.(.2,.22)
      notify?.('STARBOOST   /   Orbital Velocity Surge Strike!',1.6)
      return true
    }

    if(meta.id==='stealth_blink'){
      const hit=trace?.(origin,dir,28,0.4,true)
      const moveDist=hit?Math.max(0,hit.distance-2.2):28
      pos.addScaledVector(dir,moveDist)
      fx?.flash?.(pos.clone().setY(pos.y+1.2),0x5cecff,2.4,.18)
      fx?.wave?.(pos.clone().setY(pos.y+1.2),14)
      damageArea?.(pos.clone().setY(pos.y+1.2),12,135,dir,'shock',true)
      sound?.trick?.('dash')
      notify?.('STEALTH   /   Shadow Ambush Blink!',1.4)
      return true
    }

    if(meta.id==='cent_rail'){
      const right=new V(dir.z,0,-dir.x)
      if(right.lengthSq()<1e-6)right.set(1,0,0)
      else right.normalize()
      for(let i=-1;i<=1;i++){
        const spread=right.clone().multiplyScalar(i*0.045)
        const d=dir.clone().add(spread).normalize()
        const end=trace?.(aimOrig,d,130,0.2,true)?.point??aimOrig.clone().addScaledVector(d,130)
        const fireDir=end.clone().sub(origin).normalize()
        fx?.beam?.(origin,end,0xffdf6a,1.2)
        damageArea?.(end,10,65,fireDir,'pulse',true)
      }
      sound?.sonicBoom?.()
      onShake?.(.14,.18)
      notify?.('SILVER CENTURION   /   Triple Rail-Cannon Volley!',1.5)
      return true
    }

    // Default Arc Overburst Nova
    fx?.wave?.(origin,20)
    fx?.flash?.(origin,kit?.color??0x5cecff,3.0,.2)
    damageArea?.(origin,18,105,dir,'shock',true)
    sound?.impact?.(true)
    onShake?.(.15,.2)
    notify?.(`${meta.name}!`,1.3)
    return true
  }

  function update(dt,time,playerPos){
    cooldown=Math.max(0,cooldown-dt)
    if(!swarmActive)return
    let any=false
    for(const s of swarm){
      if(!s.active)continue
      s.t+=dt
      const u=s.t/1.45
      if(u>=1){
        s.active=false;s.mesh.visible=false;continue
      }
      any=true
      // Outbound boomerang arc to target zone, then whip back into suit!
      const outDist=Math.sin(u*PI)*24
      const orbitR=3.2+Math.sin(u*PI)*4.5
      const a=s.angle+time*7.5
      s.mesh.position.copy(playerPos).addScaledVector(s.dir,outDist)
      s.mesh.position.x+=cos(a)*orbitR
      s.mesh.position.y+=1.4+sin(a*2)*.9
      s.mesh.position.z+=sin(a)*orbitR
      s.mesh.rotation.set(time*12,a,time*6)
    }
    if(!any)swarmActive=false
  }

  function reset(){
    cooldown=0;swarmActive=false
    for(const s of swarm){s.active=false;s.mesh.visible=false}
  }

  return {
    root,trigger,update,reset,
    get cooldown(){return cooldown}
  }
}
