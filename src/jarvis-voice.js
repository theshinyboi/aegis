import * as T from 'three'
import {visorPersona} from './jarvis-visor.js'

const V=T.Vector3

// J.A.R.V.I.S. / F.R.I.D.A.Y. / VERONICA Voice Callouts & Dynamic Emergency Mission Alerts
// Features a soft Fresnel/exponential-fade GLSL holographic sky-beacon and clean speech cancellation.
const EMERGENCY_TEMPLATES=[
  {kind:'boss',   bossId:'hammer_drones', label:'ROGUE HAMMER DRONES', line:'Sir, Hammer Industries reconnaissance drones have breached city airspace. Marking intercept coordinates.'},
  {kind:'boss',   bossId:'whiplash',      label:'ARC ENERGY ANOMALY',  line:'High-voltage arc anomaly detected downtown. Visual matches Whiplash Mark Two.'},
  {kind:'boss',   bossId:'iron_monger',   label:'HEAVY EXO-SIGNATURE', line:'Alert: unauthorized heavy arc-reactor signature detected on the avenue. Recommend immediate intercept.'},
  {kind:'boss',   bossId:'crimson_dynamo',label:'SHOCK-ARMOR BREACH',  line:'Electromagnetic shockwave detected across the river district. Crimson Dynamo confirmed.'}
]

export function createJarvisVoice(scene,{
  land,notify,sound,isMuted,isStepping,onTriggerAlertEncounter
}={}){
  let lastSpoken='',lastSpeakAt=-20,lowHpWarned=false,fullRepairNoted=true
  let audioCtx=null

  // Holographic GLSL Emergency Beacon column + pulsing tactical ground ring
  const beacon=new T.Group()
  beacon.name='Emergency Alert Beacon'
  beacon.visible=false
  const beaconUniforms={clock:{value:0},ink:{value:new T.Color(0xffb84d)}}
  const pillarMat=new T.ShaderMaterial({
    name:'Holographic Alert Pillar',
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:beaconUniforms,
    vertexShader:`
      varying vec2 vUv;
      varying float vFacing;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vFacing=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying float vFacing;
      uniform float clock;
      uniform vec3 ink;
      void main(){
        float h=vUv.y;
        // Bright near street level, smoothly fading upward with travelling scan bands
        float vertical=exp(-h*3.2)*(1.-smoothstep(.82,1.,h))*smoothstep(0.,.03,h);
        float scan=.62+.38*sin(h*46.-clock*7.5);
        float core=pow(vFacing,1.65);
        float alpha=vertical*core*scan*.56;
        vec3 col=mix(ink,vec3(1.,.95,.82),clamp((1.-h)*.45+core*.3,0.,1.));
        gl_FragColor=vec4(col,clamp(alpha,0.,.72));
      }`
  })
  const pillar=new T.Mesh(new T.CylinderGeometry(.65,1.25,135,24,1,true),pillarMat)
  pillar.position.y=67.5

  const baseMat=new T.ShaderMaterial({
    name:'Holographic Alert Pad',
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:beaconUniforms,
    vertexShader:`
      varying vec2 vPos;
      void main(){
        vPos=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vPos;
      uniform float clock;
      uniform vec3 ink;
      void main(){
        float r=length(vPos)*2.;
        if(r>1.02)discard;
        float ringA=exp(-110.*pow(r-.88,2.));
        float pulse=fract(clock*.65);
        float ringB=exp(-95.*pow(r-pulse*.88,2.))*(1.-pulse);
        float glow=exp(-r*r*4.5)*.22;
        float alpha=ringA*.75+ringB*.65+glow;
        gl_FragColor=vec4(mix(ink,vec3(1.),clamp(ringA*.4+ringB*.5,0.,1.)),clamp(alpha,0.,.85));
      }`
  })
  const pad=new T.Mesh(new T.PlaneGeometry(15,15),baseMat)
  pad.rotation.x=-Math.PI/2
  pad.position.y=.12
  beacon.add(pillar,pad)
  if(scene)scene.add(beacon)

  let alert=null,alertTimer=42,alertCursor=0

  function stop(){
    if(typeof window!=='undefined'&&'speechSynthesis' in window){
      try{window.speechSynthesis.cancel()}catch{}
    }
  }

  function commChirp(urgent=false){
    if(isMuted?.()||isStepping?.())return
    if(sound?.playSynthTone){
      sound.playSynthTone(urgent?880:660,.055,.032,'sine','ui',0)
      sound.playSynthTone(urgent?1175:880,.075,.028,'sine','ui',.055)
      return
    }
    if(typeof window==='undefined')return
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
      g.gain.exponentialRampToValueAtTime(.035,now+.015)
      g.gain.exponentialRampToValueAtTime(.0001,now+.125)
      osc.connect(g);g.connect(audioCtx.destination)
      osc.start(now);osc.stop(now+.13)
    }catch{}
  }

  function speak(text,urgent=false,kit=null){
    if(!text)return false
    if(isMuted?.()){stop();return false}
    const now=typeof performance!=='undefined'?performance.now()*.001:0
    if(!urgent&&(now-lastSpeakAt<3.2||text===lastSpoken&&now-lastSpeakAt<10))return false
    lastSpoken=text;lastSpeakAt=now
    commChirp(urgent)

    if(!isStepping?.()&&typeof window!=='undefined'&&'speechSynthesis' in window){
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
        u.volume=.75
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
    if(isMuted?.())stop()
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
      beaconUniforms.clock.value=time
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
        alertTimer=68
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
    speak,stop,dispatchAlert,clearAlert,update,waypointTarget,
    get activeAlert(){return alert},
    stats:()=>({lastSpoken,hasAlert:!!alert,alertLabel:alert?.label||null})
  }
}
