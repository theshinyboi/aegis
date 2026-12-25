import * as T from 'three'

const cardinals=['N','NE','E','SE','S','SW','W','NW']

export function visorPersona(kit,mode='fpv'){
  const suffix=mode==='third'?'TACTICAL HUD':'HELMET HUD'
  if(kit?.rivals)return `F.R.I.D.A.Y. // ${mode==='third'?'CHRONOVIUM HUD':'CHRONOVIUM OS'}`
  if(kit?.hulkbuster)return mode==='third'?'VERONICA // EXO-HUD':'VERONICA // EXO-LINK'
  if(kit?.nano||kit?.rescueDrones||kit?.title==='Mark 47')return `F.R.I.D.A.Y. // ${mode==='third'?'TACTICAL HUD':'TACTICAL OS'}`
  return `J.A.R.V.I.S. // ${suffix}`
}

export function compassHeading(yaw){
  // Pilot faces (-sin(yaw), 0, -cos(yaw)); yaw=0 is North (-Z), yaw=-PI/2 is East (+X).
  const deg=((Math.round(-yaw*180/Math.PI)%360)+360)%360
  const dir=cardinals[Math.round(deg/45)%8]
  return {deg,dir,label:`${String(deg).padStart(3,'0')}° ${dir}`}
}

export function createJarvisVisor({camera,sound,notify}={}){
  // viewMode is 'off' | 'fpv' | 'third'
  let viewMode='off'
  const proj=new T.Vector3(),camDir=new T.Vector3(),delta=new T.Vector3()
  let root=null,personaEl=null,headingEl=null,telemetryEl=null,ladderEl=null,systemEl=null
  let leftWingEl=null,rightWingEl=null,haloEl=null,haloTagEl=null
  const boxes=[]

  function mount(){
    if(root||typeof document==='undefined')return
    const host=document.getElementById('hud')||document.body
    root=document.createElement('div')
    root.id='visorHud'
    root.hidden=true
    root.innerHTML=`
      <div class="visor-frame"></div>
      <div class="visor-corners"><i></i><i></i><i></i><i></i></div>
      <div class="visor-top">
        <span class="visor-ai" id="visorPersona">J.A.R.V.I.S. // HELMET HUD</span>
        <span class="visor-compass" id="visorHeading">000° N</span>
        <span class="visor-sys" id="visorSystem">OPTICS NOMINAL</span>
      </div>
      <div class="visor-wing visor-wing-l" id="visorWingL"></div>
      <div class="visor-wing visor-wing-r" id="visorWingR"></div>
      <div class="visor-halo" id="visorHalo" hidden><span id="visorHaloTag"></span></div>
      <div class="visor-ladder" id="visorLadder">
        <i></i><i></i><i></i>
      </div>
      <div class="visor-telemetry" id="visorTelemetry">MACH 0.00 · G 1.0 · THREATS 0</div>
      <div class="visor-locks" id="visorLocks"></div>
    `
    host.prepend(root)
    personaEl=root.querySelector('#visorPersona')
    headingEl=root.querySelector('#visorHeading')
    systemEl=root.querySelector('#visorSystem')
    leftWingEl=root.querySelector('#visorWingL')
    rightWingEl=root.querySelector('#visorWingR')
    haloEl=root.querySelector('#visorHalo')
    haloTagEl=root.querySelector('#visorHaloTag')
    ladderEl=root.querySelector('#visorLadder')
    telemetryEl=root.querySelector('#visorTelemetry')
    const locks=root.querySelector('#visorLocks')
    for(let i=0;i<8;i++){
      const b=document.createElement('div')
      b.className='visor-lock'
      b.hidden=true
      b.innerHTML='<b></b><small></small>'
      locks.append(b)
      boxes.push({el:b,title:b.firstElementChild,dist:b.lastElementChild})
    }
  }

  function applyMode(next,silent=false,kit=null){
    viewMode=next==='fpv'||next==='third'?next:'off'
    mount()
    if(root){
      root.hidden=viewMode==='off'
      root.dataset.view=viewMode
    }
    if(typeof document!=='undefined'){
      document.body.classList.toggle('visor-fpv',viewMode==='fpv')
      document.body.classList.toggle('visor-tp',viewMode==='third')
    }
    if(!silent){
      sound?.click?.()
      const ai=visorPersona(kit,viewMode==='third'?'third':'fpv').split(' ')[0]
      const label=viewMode==='fpv'?'First-person helmet visor':viewMode==='third'?'Third-person tactical HUD':'HUD overlay off'
      notify?.(`${ai} tactical link   /   ${label}`,1.1)
    }
    return viewMode!=='off'
  }

  function set(on,silent=false,kit=null){
    return applyMode(on?'fpv':'off',silent,kit)
  }

  function setThird(on,silent=false,kit=null){
    return applyMode(on?'third':'off',silent,kit)
  }

  function toggle(kit=null){
    return applyMode(viewMode==='fpv'?'off':'fpv',false,kit)
  }

  function toggleThird(kit=null){
    return applyMode(viewMode==='third'?'off':'third',false,kit)
  }

  function applyCamera(pos,heading,lateral,up,yaw,pitch,roll,boost,aim,vibX,vibY){
    if(viewMode!=='fpv'||!camera)return false
    const desiredFov=74+boost*9-aim*16
    camera.fov+=(desiredFov-camera.fov)*.22
    camera.position.copy(pos).addScaledVector(up,1.56).addScaledVector(heading,.16)
    camera.position.addScaledVector(lateral,vibX*.4).addScaledVector(up,vibY*.4)
    camera.rotation.set(pitch+vibY*.4,yaw+vibX*.4,roll*.85,'YXZ')
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return true
  }

  function update({kit,pos,yaw,pitch,roll=0,speed=0,accel=0,hp=100,power=1,flying=false,camo=false,drones=false,turret=false,targets=[]}){
    if(viewMode==='off')return
    mount()
    if(!root)return
    const hex='#'+new T.Color(kit?.color??0x7ae2ff).getHexString()
    if(root.dataset.tint!==hex){
      root.dataset.tint=hex
      root.style.setProperty('--visor-tint',hex)
    }
    const ai=visorPersona(kit,viewMode)
    if(personaEl.textContent!==ai)personaEl.textContent=ai
    const hdg=compassHeading(yaw).label
    if(headingEl.textContent!==hdg)headingEl.textContent=hdg

    const sys=camo?'STEALTH CLOAK ACTIVE':drones?'RESCUE DRONES ORBITING':turret?'AUTO-GATLING TRACKING':kit?.highAltitude&&pos.y>120?'SUB-ORBITAL RECHARGE':flying?'THRUSTERS ONLINE':'OPTICS NOMINAL'
    if(systemEl.textContent!==sys)systemEl.textContent=sys

    const mach=(speed/343).toFixed(2)
    const kmh=Math.round(speed*3.6)
    const gLoad=(1+Math.abs(accel)/9.81).toFixed(1)
    const pitchDeg=Math.round(pitch*180/Math.PI)
    const alt=Math.max(0,Math.round(pos?.y??0))
    const telem=`PITCH ${pitchDeg>=0?'+'+pitchDeg:pitchDeg}°   ·   MACH ${mach}   ·   ${gLoad} G   ·   CONTACTS ${targets.length}`
    if(telemetryEl.textContent!==telem)telemetryEl.textContent=telem

    if(viewMode==='third'){
      const suitTitle=(kit?.title||'AEGIS').toUpperCase()
      const hpPct=Math.max(0,Math.round(hp))
      const pwrPct=Math.max(0,Math.round(power*100))
      const leftText=`${suitTitle}\nHULL INTEGRITY ${hpPct}%\nARC OUTPUT ${pwrPct}%\nALTITUDE ${alt} M`
      if(leftWingEl.textContent!==leftText)leftWingEl.textContent=leftText
      let nearest=0
      if(pos&&targets.length){
        let best=Infinity
        for(const t of targets){
          const d=Math.hypot(t.x-pos.x,t.y-pos.y,t.z-pos.z)
          if(d<best)best=d
        }
        if(Number.isFinite(best))nearest=Math.round(best)
      }
      const rightText=`AIRSPEED ${kmh} KM/H\nMACH ${mach} · ${gLoad} G\nFLIGHT ${flying?'AIRBORNE':'GROUNDED'}\n${targets.length?`NEAREST ${nearest} M`:'SECTOR CLEAR'}`
      if(rightWingEl.textContent!==rightText)rightWingEl.textContent=rightText
    }

    const shiftY=T.MathUtils.clamp(pitch*110,-68,68)
    const rotDeg=(-roll*180/Math.PI).toFixed(1)
    ladderEl.style.transform=`translate(-50%,calc(-50% + ${shiftY.toFixed(1)}px)) rotate(${rotDeg}deg)`

    if(!camera)return
    camera.getWorldDirection(camDir)

    if(haloEl){
      if(viewMode==='third'&&pos){
        proj.set(pos.x,pos.y+1.05,pos.z).project(camera)
        const onScreen=proj.z<1&&Math.abs(proj.x)<.92&&Math.abs(proj.y)<.88
        haloEl.hidden=!onScreen
        if(onScreen){
          haloEl.style.left=((proj.x*.5+.5)*100).toFixed(2)+'%'
          haloEl.style.top=((-proj.y*.5+.5)*100).toFixed(2)+'%'
          haloEl.style.transform=`translate(-50%,-50%) rotate(${(-roll*45).toFixed(1)}deg)`
          const tag=`ARC ${Math.round(power*100)}% · ${alt}M`
          if(haloTagEl.textContent!==tag)haloTagEl.textContent=tag
        }
      }else{
        haloEl.hidden=true
      }
    }

    let shown=0
    for(let i=0;i<targets.length&&shown<boxes.length;i++){
      const t=targets[i]
      delta.set(t.x-camera.position.x,t.y-camera.position.y,t.z-camera.position.z)
      const dist=delta.length()
      if(dist<1.5||dist>1450||delta.dot(camDir)<=0)continue
      proj.set(t.x,t.y,t.z).project(camera)
      if(proj.z>1||Math.abs(proj.x)>.93||Math.abs(proj.y)>.88)continue
      const box=boxes[shown++]
      box.el.hidden=false
      box.el.dataset.kind=t.kind||'hostile'
      box.el.style.left=((proj.x*.5+.5)*100).toFixed(2)+'%'
      box.el.style.top=((-proj.y*.5+.5)*100).toFixed(2)+'%'
      if(box.title.textContent!==t.label)box.title.textContent=t.label
      const dText=Math.round(dist)+' M'
      if(box.dist.textContent!==dText)box.dist.textContent=dText
    }
    for(let i=shown;i<boxes.length;i++)boxes[i].el.hidden=true
  }

  return {
    set,setThird,toggle,toggleThird,applyCamera,update,
    get active(){return viewMode!=='off'},
    get fpv(){return viewMode==='fpv'},
    get thirdPerson(){return viewMode==='third'},
    get mode(){return viewMode}
  }
}
