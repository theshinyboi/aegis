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

export function createSuitSignatures({scene,fx,sound,notify,damageArea,heal,setPower,onShake,veronica,onCloak,groundHeight}={}){
  const root=new T.Group()
  root.name='Suit Signature VFX'
  scene?.add?.(root)

  let cooldown=0
  let dropSlamTimer=0
  const _tmp=new V(),_aimOrig=new V(),_dir=new V(),_end=new V(),_fireDir=new V(),_right=new V(),_spread=new V(),_d=new V(),_up=new V(0,1,0)

  function trigger({kit,pos,vel,heading,camPos,camDir,stormActive=false,trace}={}){
    if(cooldown>0){
      notify?.(`Signature recharging   /   ${cooldown.toFixed(1)}s`,.8)
      return false
    }
    const meta=getSuitSignature(kit?.title)
    _tmp.copy(pos).setY(pos.y+1.35)
    if(camPos)_aimOrig.copy(camPos)
    else _aimOrig.copy(_tmp)
    _dir.copy(camDir||heading).normalize()

    if(veronica?.active||meta.id==='hb_thunderclap'){
      if(veronica?.active&&veronica.thunderclap){
        if(!veronica.thunderclap(pos,_dir))return false
        cooldown=meta.cd
        return true
      }
      cooldown=meta.cd
      _end.copy(_tmp).addScaledVector(_dir,7)
      damageArea?.(_end,18,120,_dir,'shock',true)
      _end.copy(_tmp).addScaledVector(_dir,5)
      fx?.wave?.(_end,20)
      sound?.thunderclap?.()
      onShake?.(.2,.26)
      notify?.(`SIGNATURE: ${meta.name}!`,1.5)
      return true
    }

    cooldown=meta.cd

    if(meta.id==='mk85_lightning'){
      const stormMult=stormActive?1.55:1.0
      const hit=trace?.(_aimOrig,_dir,120,0.4,true)
      if(hit?.point)_end.copy(hit.point)
      else _end.copy(_aimOrig).addScaledVector(_dir,120)
      _fireDir.subVectors(_end,_tmp).normalize()
      fx?.beam?.(_tmp,_end,stormActive?0x9ef6ff:0x4ceeff,stormActive?3.2:2.2)
      fx?.wave?.(_end,stormActive?24:18)
      fx?.flash?.(_tmp,0x8ef8ff,stormActive?4.2:2.8,.28)
      damageArea?.(_end,stormActive?20:15,155*stormMult,_fireDir,'beam',true)
      sound?.lightning?.()
      sound?.impact?.(true)
      onShake?.(.18,.24)
      notify?.(`${meta.name}${stormActive?' · STORM OVERCHARGED (1.55×)!':''}`,1.8)
      return true
    }

    if(meta.id==='rescue_pulse'){
      heal?.(45)
      setPower?.(1)
      fx?.wave?.(_tmp,26)
      fx?.flash?.(_tmp,0x42ffa8,3.2,.24)
      damageArea?.(_tmp,22,70,_up,'shock',true)
      sound?.prime?.(1)
      notify?.('RESCUE   /   +45 HP Nano Repair Pulse & Full Arc Energy!',1.7)
      return true
    }

    if(meta.id==='starboost_drop'){
      vel?.addScaledVector(_up,26)
      vel?.addScaledVector(_dir,34)
      dropSlamTimer=0.95
      fx?.wave?.(_tmp,22)
      fx?.hit?.(_tmp,_up,2.6)
      damageArea?.(_tmp,18,125,_dir,'shock',true)
      sound?.sonicBoom?.()
      onShake?.(.2,.22)
      notify?.('STARBOOST   /   Orbital Dive-Bomb Surge!',1.6)
      return true
    }

    if(meta.id==='stealth_blink'){
      const hit=trace?.(_tmp,_dir,28,0.4,true)
      const moveDist=hit?Math.max(0,hit.distance-2.2):28
      pos.addScaledVector(_dir,moveDist)
      if(typeof groundHeight==='function'){
        const floor=groundHeight(pos.x,pos.z)
        if(Number.isFinite(floor)&&pos.y<floor+0.2)pos.y=floor+0.2
      }else if(pos.y<0.2){
        pos.y=0.2
      }
      onCloak?.(1.8)
      _tmp.copy(pos).setY(pos.y+1.2)
      fx?.flash?.(_tmp,0x5cecff,2.4,.18)
      fx?.wave?.(_tmp,14)
      damageArea?.(_tmp,12,135,_dir,'shock',true)
      sound?.trick?.('dash')
      notify?.('STEALTH   /   Shadow Ambush Blink!',1.4)
      return true
    }

    if(meta.id==='cent_rail'){
      _right.set(_dir.z,0,-_dir.x)
      if(_right.lengthSq()<1e-6)_right.set(1,0,0)
      else _right.normalize()
      for(let i=-1;i<=1;i++){
        _spread.copy(_right).multiplyScalar(i*0.045)
        _d.copy(_dir).add(_spread).normalize()
        const hit=trace?.(_aimOrig,_d,130,0.2,true)
        if(hit?.point)_end.copy(hit.point)
        else _end.copy(_aimOrig).addScaledVector(_d,130)
        _fireDir.subVectors(_end,_tmp).normalize()
        fx?.beam?.(_tmp,_end,0xffdf6a,1.2)
        damageArea?.(_end,10,65,_fireDir,'pulse',true)
      }
      sound?.sonicBoom?.()
      onShake?.(.14,.18)
      notify?.('SILVER CENTURION   /   Triple Rail-Cannon Volley!',1.5)
      return true
    }

    // Default Arc Overburst Nova
    fx?.wave?.(_tmp,20)
    fx?.flash?.(_tmp,kit?.color??0x5cecff,3.0,.2)
    damageArea?.(_tmp,18,105,_dir,'shock',true)
    sound?.impact?.(true)
    onShake?.(.15,.2)
    notify?.(`${meta.name}!`,1.3)
    return true
  }

  function update(dt,_time,playerPos,vel){
    cooldown=Math.max(0,cooldown-dt)
    if(dropSlamTimer>0){
      const prev=dropSlamTimer
      dropSlamTimer=Math.max(0,dropSlamTimer-dt)
      if(prev>0.38&&dropSlamTimer<=0.38&&vel){
        vel.y=Math.min(vel.y,-46)
      }
      const floor=typeof groundHeight==='function'?groundHeight(playerPos.x,playerPos.z):0
      const grounded=playerPos&&playerPos.y<=(Number.isFinite(floor)?floor:0)+1.6
      if(dropSlamTimer<=0||grounded){
        dropSlamTimer=0
        if(playerPos){
          _tmp.copy(playerPos).setY(playerPos.y+0.5)
          fx?.wave?.(_tmp,24)
          fx?.hit?.(_tmp,_up,2.8)
          damageArea?.(_tmp,20,145,_up,'slam',true)
          sound?.impact?.(true)
          onShake?.(.28,.36)
        }
      }
    }
  }

  function reset(){
    cooldown=0
    dropSlamTimer=0
  }

  return {
    root,trigger,update,reset,
    get cooldown(){return cooldown}
  }
}
