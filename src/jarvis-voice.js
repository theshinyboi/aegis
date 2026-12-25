import * as T from 'three'
import {visorPersona} from './jarvis-visor.js'

const V=T.Vector3

// Idea 9: J.A.R.V.I.S. / F.R.I.D.A.Y. / VERONICA Voice Callouts & Dynamic Emergency Mission Alerts
// - Synthesizes tactical radio callouts via Web Speech API (tuned to J.A.R.V.I.S. or F.R.I.D.A.Y.
//   based on equipped suit) + procedural Web Audio comm-chirp so feedback works everywhere.
// - Dispatches live City Emergency Mission Alerts (Shift + M or periodic free-roam dispatch) with
//   a 3D glowing sky beacon and visor waypoint.
const EMERGENCY_TEMPLATES=[
  {kind:'boss',   bossId:'hammer_drones', label:'ROGUE HAMMER DRONES', line:'Sir, Hammer Industries reconnaissance drones have breached city airspace. Marking intercept coordinates.'},
  {kind:'boss',   bossId:'whiplash',      label:'ARC ENERGY ANOMALY',  line:'High-voltage arc anomaly detected downtown. Visual matches Whiplash Mark Two.'},
  {kind:'boss',   bossId:'iron_monger',   label:'HEAVY EXO-SIGNATURE', line:'Alert: unauthorized heavy arc-reactor signature detected on the avenue. Recommend immediate intercept.'},
  {kind:'boss',   bossId:'crimson_dynamo',label:'SHOCK-ARMOR BREACH',  line:'Electromagnetic shockwave detected across the river district. Crimson Dynamo confirmed.'}
]

export function createJarvisVoice(scene,{
  land,notify,isMuted,isStepping,onTriggerAlertEncounter
}={}){
  let lastSpoken='',lastSpeakAt=-20,lowHpWarned=false,fullRepairNoted=true
  let audioCtx=null

  // 3D Emergency Beacon column in the city for active dynamic alerts
  const beacon=new T.Group()
  beacon.visible=false
  const pillar=new T.Mesh(
    new T.CylinderGeometry(.45,.45,140,14,1,true),
    new T.MeshBasicMaterial({color:0xffb84d,transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  )
  pillar.position.y=70
  const ring=new T.Mesh(
    new T.TorusGeometry(6.5,.18,8,32),
    new T.MeshBasicMaterial({color:0xffcf6e,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending})
  )
  ring.rotation.x=Math.PI/2;ring.position.y=1.2
  beacon.add(pillar,ring)
  if(scene)scene.add(beacon)

  let alert=null,alertTimer=38,alertCursor=0

  function commChirp(urgent=false){
    if(isMuted?.()||isStepping?.()||typeof window==='undefined')return
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC)return
    try{
      audioCtx??=new AC()
      if(audioCtx.state==='suspended')return
      const now=audioCtx.currentTime
      const osc=audioCtx.createOscillator()
      const g=audioCtx.createGain()
      osc.type='sine'
      osc.frequency.setValueAtTime(urgent?880:660,now)
      osc.frequency.setValueAtTime(urgent?1175:880,now+.055)
      g.gain.setValueAtTime(.0001,now)
      g.gain.exponentialRampToValueAtTime(.045,now+.015)
      g.gain.exponentialRampToValueAtTime(.0001,now+.125)
      osc.connect(g);g.connect(audioCtx.destination)
      osc.start(now);osc.stop(now+.13)
    }catch{}
  }

  function speak(text,urgent=false,kit=null){
    if(!text)return false
    const now=typeof performance!=='undefined'?performance.now()*.001:0
    if(!urgent&&(now-lastSpeakAt<3.2||text===lastSpoken&&now-lastSpeakAt<10))return false
    lastSpoken=text;lastSpeakAt=now
    commChirp(urgent)

    if(!isMuted?.()&&!isStepping?.()&&typeof window!=='undefined'&&'speechSynthesis' in window){
      try{
        const synth=window.speechSynthesis
        if(urgent)synth.cancel()
        const u=new SpeechSynthesisUtterance(text)
        const persona=visorPersona(kit)
        const isFriday=persona.startsWith('F.R.I.D.A.Y.')
        const voices=synth.getVoices?.()||[]
        const enVoices=voices.filter(v=>/^en/i.test(v.lang))
        if(enVoices.length){
          const pick=isFriday
            ?enVoices.find(v=>/female|zira|hazel|samantha|libby|sonia|aria/i.test(v.name))||enVoices[0]
            :enVoices.find(v=>/uk|british|daniel|ryan|george|david|male/i.test(v.name))||enVoices[0]
          if(pick)u.voice=pick
        }
        u.rate=isFriday?1.06:1.01
        u.pitch=isFriday?1.12:.92
        u.volume=.78
        synth.speak(u)
      }catch{}
    }
    return true
  }

  function clearAlert(){
    alert=null
    beacon.visible=false
  }

  function dispatchAlert(playerPos,kit){
    const tpl=EMERGENCY_TEMPLATES[alertCursor++%EMERGENCY_TEMPLATES.length]
    const angle=(alertCursor*2.17)%(Math.PI*2)
    const dist=135
    const ax=T.MathUtils.clamp(playerPos.x+Math.cos(angle)*dist,-520,520)
    const az=T.MathUtils.clamp(playerPos.z+Math.sin(angle)*dist,-520,520)
    const ay=Math.max(0,land?.ground?.(ax,az)??0)
    alert={...tpl,pos:new V(ax,ay,az),age:0}
    beacon.position.copy(alert.pos)
    beacon.visible=true
    const ai=visorPersona(kit).split(' ')[0]
    speak(tpl.line,true,kit)
    notify?.(`${ai} ALERT   /   ${tpl.label} · Fly to beacon (${Math.round(playerPos.distanceTo(alert.pos))} m)`,3.2)
    return alert
  }

  function update({dt,time,kit,pos,hp,freeRoam}){
    // Reactive Hull Integrity voice callouts
    if(hp<=32&&hp>0&&!lowHpWarned){
      lowHpWarned=true
      fullRepairNoted=false
      speak('Warning: hull integrity critical. Recommend immediate Stark Tower gantry repair.',true,kit)
    }else if(hp>=98&&!fullRepairNoted){
      fullRepairNoted=true
      lowHpWarned=false
      speak('Armor integrity restored to one hundred percent.',false,kit)
    }else if(hp>45){
      lowHpWarned=false
    }

    if(alert&&!freeRoam)clearAlert()
    if(alert){
      alert.age+=dt
      ring.scale.setScalar(1+.18*Math.sin(time*5))
      pillar.material.opacity=.18+.09*Math.sin(time*4)
      if(pos.distanceTo(alert.pos)<44){
        const triggered=alert
        clearAlert()
        onTriggerAlertEncounter?.(triggered)
      }else if(alert.age>75){
        clearAlert()
      }
    }else if(freeRoam){
      alertTimer-=dt
      if(alertTimer<=0){
        alertTimer=62
        dispatchAlert(pos,kit)
      }
    }
  }

  function waypointTarget(){
    if(!alert)return null
    return {
      x:alert.pos.x,y:alert.pos.y+8,z:alert.pos.z,
      label:alert.label,
      kind:'relay'
    }
  }

  return {
    speak,dispatchAlert,clearAlert,update,waypointTarget,
    get activeAlert(){return alert},
    stats:()=>({lastSpoken,hasAlert:!!alert,alertLabel:alert?.label||null})
  }
}
