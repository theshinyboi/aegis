import * as T from 'three'

// Cinematic Photo Mode & Slow-Mo Replay (toggle with Ctrl+P or the Radial Wheel).
// Freezes simulation (or runs 0.2× slow-motion), unlocks free-fly camera with FOV slider,
// 5 cinema color filters, and direct PNG snapshot download.

export const PHOTO_FILTERS=[
  {id:'cinema', label:'Cinema',       css:'none'},
  {id:'gold',   label:'Stark Gold',   css:'contrast(1.12) saturate(1.22) sepia(.18)'},
  {id:'blue',   label:'Arc Blue',     css:'contrast(1.15) saturate(1.08) hue-rotate(-14deg) brightness(1.04)'},
  {id:'sunset', label:'Warm Sunset',  css:'contrast(1.1) saturate(1.32) sepia(.24) hue-rotate(-12deg)'},
  {id:'noir',   label:'Noir',         css:'grayscale(1) contrast(1.32) brightness(.96)'}
]

export const PHOTO_POSES=[
  {id:'live',label:'Live Frame'},
  {id:'hover',label:'Hover Ready'},
  {id:'landing',label:'Hero Landing'},
  {id:'unibeam',label:'Unibeam Aim'},
  {id:'mach',label:'Mach Dive'},
  {id:'victory',label:'Victory Pose'}
]

export function createPhotoMode({camera,canvas,notify,sound,onSunAngle,onPose}={}){
  let active=false
  let slowMo=false
  let filterIdx=0
  let dofBlur=0
  let sunAngle=38
  let poseIdx=0
  let savedPos=new T.Vector3()
  let savedQuat=new T.Quaternion()
  let savedFov=61
  let yaw=0,pitch=0
  let dragging=false,lastX=0,lastY=0
  const held=new Set()
  let el=null

  function applyFilter(){
    if(!canvas)return
    const base=PHOTO_FILTERS[filterIdx].css
    const blurPart=dofBlur>.05?` blur(${dofBlur.toFixed(1)}px)`:''
    canvas.style.filter=(base==='none'?'':base)+blurPart||'none'
  }

  function capturePng(){
    if(!canvas)return
    try{
      const url=canvas.toDataURL('image/png')
      const a=document.createElement('a')
      a.href=url
      a.download=`aegis-photo-${Date.now()}.png`
      a.click()
      sound?.click?.()
      notify?.('Photo saved to Downloads!',1.4)
    }catch{
      notify?.('Screenshot blocked by browser',1.4)
    }
  }

  function renderBar(){
    if(!el)return
    el.innerHTML=`
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:9px;padding:10px 14px;border-radius:12px;background:rgba(7,13,24,.92);border:1px solid rgba(92,236,255,.4);color:#eef8ff;font-family:Type,'JetBrains Mono',monospace;font-size:12px;box-shadow:0 14px 40px rgba(0,0,0,.55);">
        <span style="color:#5cecff;font-weight:800;letter-spacing:.12em;">PHOTO MODE 2.0</span>
        <label style="display:flex;align-items:center;gap:4px;">FOV
          <input id="pmFov" type="range" min="25" max="95" value="${Math.round(camera?.fov||61)}" style="width:74px;">
        </label>
        <label style="display:flex;align-items:center;gap:4px;">DoF
          <input id="pmDof" type="range" min="0" max="4" step="0.2" value="${dofBlur}" style="width:62px;">
        </label>
        <label style="display:flex;align-items:center;gap:4px;">Sun
          <input id="pmSun" type="range" min="0" max="180" value="${sunAngle}" style="width:72px;">
        </label>
        <button id="pmPose" style="padding:5px 9px;border-radius:7px;border:1px solid rgba(92,236,255,.35);background:rgba(92,236,255,.12);color:#fff;cursor:pointer;font-weight:700;">Pose: ${PHOTO_POSES[poseIdx].label}</button>
        <button id="pmSlow" style="padding:5px 9px;border-radius:7px;border:1px solid ${slowMo?'#ffcf54':'rgba(255,255,255,.2)'};background:${slowMo?'rgba(255,207,84,.2)':'rgba(255,255,255,.07)'};color:#fff;cursor:pointer;font-weight:700;">${slowMo?'0.2× Slow-Mo':'Frozen'}</button>
        <button id="pmFilter" style="padding:5px 9px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;cursor:pointer;font-weight:700;">${PHOTO_FILTERS[filterIdx].label}</button>
        <button id="pmSnap" style="padding:5px 11px;border-radius:7px;border:none;background:#5cecff;color:#05131f;cursor:pointer;font-weight:800;">Save PNG</button>
        <button id="pmExit" style="padding:5px 9px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;cursor:pointer;font-weight:700;">Exit</button>
      </div>
    `
    el.querySelector('#pmFov')?.addEventListener('input',e=>{
      if(!camera)return
      camera.fov=Number(e.target.value)
      camera.updateProjectionMatrix()
    })
    el.querySelector('#pmDof')?.addEventListener('input',e=>{
      dofBlur=Number(e.target.value)||0
      applyFilter()
    })
    el.querySelector('#pmSun')?.addEventListener('input',e=>{
      sunAngle=Number(e.target.value)||38
      onSunAngle?.(sunAngle)
    })
    el.querySelector('#pmPose')?.addEventListener('click',()=>{
      poseIdx=(poseIdx+1)%PHOTO_POSES.length
      onPose?.(PHOTO_POSES[poseIdx].id)
      renderBar()
    })
    el.querySelector('#pmSlow')?.addEventListener('click',()=>{slowMo=!slowMo;renderBar()})
    el.querySelector('#pmFilter')?.addEventListener('click',()=>{
      filterIdx=(filterIdx+1)%PHOTO_FILTERS.length
      applyFilter();renderBar()
    })
    el.querySelector('#pmSnap')?.addEventListener('click',capturePng)
    el.querySelector('#pmExit')?.addEventListener('click',close)
  }

  function onDown(e){if(!active)return;if(e.target.closest?.('#photoModeBar'))return;dragging=true;lastX=e.clientX;lastY=e.clientY}
  function onMove(e){
    if(!active||!dragging)return
    yaw-=(e.clientX-lastX)*.0045
    pitch=T.MathUtils.clamp(pitch-(e.clientY-lastY)*.0045,-1.45,1.45)
    lastX=e.clientX;lastY=e.clientY
  }
  function onUp(){dragging=false}
  function onKeyD(e){
    if(!active)return
    if(e.code==='Escape'){e.preventDefault();close();return}
    held.add(e.code)
  }
  function onKeyU(e){held.delete(e.code)}

  function ensureDom(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='photoModeBar'
    el.hidden=true
    el.style.cssText='position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:90;display:none;'
    document.body.appendChild(el)
  }

  function open(){
    if(!camera||active)return
    ensureDom()
    active=true
    savedPos.copy(camera.position)
    savedQuat.copy(camera.quaternion)
    savedFov=camera.fov
    const eul=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ')
    yaw=eul.y;pitch=eul.x
    held.clear()
    if(el){el.hidden=false;el.style.display='block';renderBar()}
    window.addEventListener('pointerdown',onDown)
    window.addEventListener('pointermove',onMove)
    window.addEventListener('pointerup',onUp)
    window.addEventListener('keydown',onKeyD,true)
    window.addEventListener('keyup',onKeyU,true)
    if(document.pointerLockElement)document.exitPointerLock?.()
    sound?.click?.()
  }

  function close(){
    if(!active)return
    active=false;dragging=false;held.clear()
    if(camera){
      camera.position.copy(savedPos)
      camera.quaternion.copy(savedQuat)
      camera.fov=savedFov
      camera.updateProjectionMatrix()
    }
    if(canvas)canvas.style.filter='none'
    if(el){el.hidden=true;el.style.display='none'}
    window.removeEventListener('pointerdown',onDown)
    window.removeEventListener('pointermove',onMove)
    window.removeEventListener('pointerup',onUp)
    window.removeEventListener('keydown',onKeyD,true)
    window.removeEventListener('keyup',onKeyU,true)
  }

  function toggle(){if(active)close();else open()}

  const _pmQ=new T.Quaternion(),_pmE=new T.Euler(0,0,0,'YXZ'),_pmFwd=new T.Vector3(),_pmRight=new T.Vector3()
  function update(dt){
    if(!active||!camera)return
    const spd=22*dt
    _pmQ.setFromEuler(_pmE.set(pitch,yaw,0,'YXZ'))
    camera.quaternion.copy(_pmQ)
    _pmFwd.set(0,0,-1).applyQuaternion(_pmQ)
    _pmRight.set(1,0,0).applyQuaternion(_pmQ)
    if(held.has('KeyW'))camera.position.addScaledVector(_pmFwd,spd)
    if(held.has('KeyS'))camera.position.addScaledVector(_pmFwd,-spd)
    if(held.has('KeyD'))camera.position.addScaledVector(_pmRight,spd)
    if(held.has('KeyA'))camera.position.addScaledVector(_pmRight,-spd)
    if(held.has('Space'))camera.position.y+=spd
    if(held.has('KeyC'))camera.position.y-=spd
  }

  return {
    open,close,toggle,update,
    get active(){return active},
    get slowMo(){return slowMo},
    get timeScale(){return active?(slowMo?.2:0):1}
  }
}
