// Holographic Scroll & Middle-Click Skill/Weapon Wheel.
// Scroll mouse wheel to cycle equipped skill, middle-click to open/close radial wheel,
// and press F to fire the currently selected skill.
// Adapts completely to all suits, Hulkbuster, Model 51, update tactical binds, and City Patrol mode.

// Pure helper: pick the nearest radial skill index from a cursor offset (dx, dy)
// relative to wheel center. Returns -1 when inside the deadzone center circle.
export function pickSkillByOffset(dx,dy,count,deadzone=64){
  if(!count||Math.hypot(dx,dy)<deadzone)return -1
  const twoRing=count>16
  const dist=Math.hypot(dx,dy)
  const ringIdx=twoRing?(dist>215?1:0):0
  const ringCount=twoRing?(ringIdx===0?Math.ceil(count/2):Math.floor(count/2)):count
  const angleOffset=twoRing&&ringIdx===1?(Math.PI/ringCount):0
  let angle=Math.atan2(dy,dx)+Math.PI/2-angleOffset
  angle=((angle%(Math.PI*2))+Math.PI*2)%(Math.PI*2)
  const posInRing=Math.round(angle/(Math.PI*2)*ringCount)%ringCount
  return twoRing?Math.min(count-1,posInRing*2+ringIdx):posInRing
}

export function buildSkillList(kit,{hulkbuster=false,inPatrol=false}={}){
  const list=[]
  if(hulkbuster){
    list.push(
      {id:'hb_clap',    label:'Thunderclap',    short:'CLAP',  color:'#ffcf54', desc:'Sonic twin-arm shockwave'},
      {id:'hb_slam',    label:'Seismic Slam',   short:'SLAM',  color:'#ff8a32', desc:'Heavy ground-shatter impact'},
      {id:'hb_ram',     label:'Jet-Ram Charge', short:'RAM',   color:'#ff5838', desc:'Full-thruster bull rush'},
      {id:'hb_lift',    label:'Lift / Throw',   short:'LIFT',  color:'#5cecff', desc:'Hoist and hurl vehicles'},
      {id:'hb_repair',  label:'Repair Pod',     short:'HEAL',  color:'#42ff9c', desc:'Deploy Veronica repair drone'},
      {id:'hb_breaker', label:'Seismic Breaker',short:'BRK',   color:'#ff4458', desc:'Overcharged radial shock'},
      {id:'hb_eject',   label:'Eject Suit',     short:'EXIT',  color:'#d8e8ff', desc:'Return to standard armor'}
    )
  }else if(kit?.rivalsEndgameModel||kit?.rivalsOnly||kit?.model51){
    // Mark 86 and Model 51 use their dedicated on-screen combat skill bars & direct bindings only.
    return []
  }else if(kit?.rivals){
    list.push(
      {id:'rv_missiles', label:'Micro-Missiles', short:'MSL',  color:'#ffcf54', desc:'Volley of homing rockets'},
      {id:'rv_blade',    label:'Chrono Blade',   short:'BLD',  color:'#5cecff', desc:'Close-range nano slash'},
      {id:'rv_unibeam',  label:'Unibeam',        short:'BEAM', color:'#ff9e42', desc:'Heavy chest energy beam'},
      {id:'rv_shield',   label:'Nano Shield',    short:'SHLD', color:'#6ce8ff', desc:'Chronovium barrier'},
      {id:'rv_overdrive',label:'Overdrive',      short:'OVD',  color:'#ff4458', desc:'Infinite core overclock'},
      {id:'rv_lift',     label:'Lift / Throw',   short:'LIFT', color:'#8ef8ff', desc:'Hoist & throw cars'},
      {id:'rv_ult',      label:'Maximum Pulse',  short:'ULT',  color:'#ffbe32', desc:'Catastrophic arc blast'}
    )
  }else{
    list.push(
      {id:'unibeam',  label:'Unibeam',        short:'BEAM', color:'#5cecff', desc:'Focused chest beam'},
      {id:'wrist_laser',label:'Wrist Laser',  short:'LSR',  color:'#ff3b5c', desc:'High-heat forearm cutting beam'},
      {id:'salvo',    label:'Shoulder Salvo', short:'MSL',  color:'#ffcf54', desc:'Tracking missile barrage'},
      {id:'fire',     label:'Fire Jets',      short:'BURN', color:'#ff7432', desc:'Sustained thruster flame'},
      {id:'sweep',    label:'Solar Sweep',    short:'SWP',  color:'#ffaa32', desc:'Sweeping plasma arc'},
      {id:'shield',   label:'Aegis Shield',   short:'SHLD', color:'#6ce8ff', desc:'Deployable energy shield'},
      {id:'tether',   label:'Flux Grapple',   short:'GRPL', color:'#8ef8ff', desc:'Grab & hurl objects'},
      {id:'shock',    label:'Shock Wave',     short:'SHK',  color:'#5cecff', desc:'360° repulsor blast'},
      {id:'signature',label:'Suit Signature', short:'SIG',  color:'#c46eff', desc:'Unique armor ultimate'},
      {id:'fracture', label:'Fracture Rift',  short:'RIFT', color:'#ff4468', desc:'Seismic energy fissure'}
    )
    if(kit?.nano||kit?.rotaryGun)list.push({id:'rotary',label:'Rotary Gun',short:'GUN',color:'#ffcf54',desc:'Rapid-fire forearm cannon'})
    if(kit?.nano||kit?.modularPod)list.push({id:'rockets',label:'Rocket Pods',short:'POD',color:'#ff8e38',desc:'High-yield rocket salvo'})
    if(kit?.nano||kit?.blades)list.push({id:'blades',label:'Nanoblades',short:'BLD',color:'#7be9ff',desc:'Twin forearm blade slash'})
    if(kit?.nano||kit?.heavySlam)list.push({id:'hammer',label:kit?.heavySlam?'Seismic Slam':'Nanohammer',short:'HAM',color:'#ffb347',desc:'Heavy shock impact'})
    if(kit?.rescueDrones)list.push({id:'drones',label:'Drone Halo',short:'DRN',color:'#42ff9c',desc:'Autonomous escort drones'})
    else if(kit?.autoTurret)list.push({id:'turret',label:'Auto-Gatling',short:'TUR',color:'#d8e8ff',desc:'Shoulder tracking turret'})
    else if(kit?.nano)list.push({id:'crab',label:'Crab Cannon',short:'CRB',color:'#5cecff',desc:'Quad-barrel nano array'})
    if(kit?.nano)list.push({id:'displacer',label:'Displacer',short:'DSP',color:'#6cf2ff',desc:'Energy displacer cannon'})
    if(kit?.stealthCamo)list.push({id:'camo',label:'Stealth Cloak',short:'CLK',color:'#80b8ff',desc:'Optical camouflage'})
  }

  // Tactical update keybinds adapted into the wheel (available on all suits)
  list.push(
    {id:'forge',     label:'Suit Forge',     short:'FRG',  color:'#ffb84d', desc:'Open modular circuit forge'}
  )

  // City Patrol-EXCLUSIVE encounter & event controls (hidden in Free Flight!)
  if(inPatrol){
    list.push(
      {id:'pt_event',   label:'Spawn Event',  short:'EVT', color:'#ffaa28', desc:'Trigger live city crime'},
      {id:'pt_boss',    label:'Call Boss',    short:'BOSS',color:'#ff4458', desc:'Summon rogues gallery boss'},
      {id:'pt_ultron',  label:'Ultron Prime', short:'ULTN',color:'#ff2c6a', desc:'Trigger Ultron boss fight'},
      {id:'pt_turbine', label:'Turbine Alert',short:'RSQ', color:'#42ff9c', desc:'Meridian rescue beacon'}
    )
  }
  return list
}

export function createSkillWheel({sound,onTrigger,onSelect,getSkills,getCooldown,onOpenChange}={}){
  let el=null
  let badge=null
  let open=false
  let selectedIdx=0
  let hoveredIdx=-1
  let lastListKey=''
  let toastTimer=0

  function currentList(){
    const list=getSkills?.()||[]
    if(!list.length)return []
    const key=list.map(s=>s.id).join('|')
    if(key!==lastListKey){
      lastListKey=key
      if(selectedIdx>=list.length)selectedIdx=0
    }
    return list
  }

  const SKILL_ICON_IDS={
    unibeam:'i-core',wrist_laser:'i-core',rv_unibeam:'i-core',displacer:'i-core',
    salvo:'i-rockets',rv_missiles:'i-rockets',rockets:'i-rockets',
    fire:'i-fire',sweep:'i-sweep',
    shield:'i-field',rv_shield:'i-field',nanoShield:'i-field',
    tether:'i-tether',
    shock:'i-shock',hb_clap:'i-shock',hb_slam:'i-shock',hb_breaker:'i-shock',hammer:'i-shock',
    signature:'i-wing',hb_eject:'i-wing',
    fracture:'i-fracture',
    rotary:'i-gun',turret:'i-gun',crab:'i-gun',
    blades:'i-blades',rv_blade:'i-blades',
    drones:'i-swarm',hb_lift:'i-swarm',rv_lift:'i-swarm',
    camo:'i-badge',
    hb_ram:'i-flight',hb_repair:'i-stats',rv_overdrive:'i-pulse',rv_ult:'i-core',
    forge:'i-stats',pt_event:'i-badge',pt_boss:'i-fracture',pt_ultron:'i-fracture',pt_turbine:'i-wing'
  }

  function svgAnnularWedge(cx,cy,r0,r1,a0,a1,fill,stroke,strokeWidth=1.2){
    const x0=cx+Math.cos(a0)*r0,y0=cy+Math.sin(a0)*r0
    const x1=cx+Math.cos(a0)*r1,y1=cy+Math.sin(a0)*r1
    const x2=cx+Math.cos(a1)*r1,y2=cy+Math.sin(a1)*r1
    const x3=cx+Math.cos(a1)*r0,y3=cy+Math.sin(a1)*r0
    const large=a1-a0>Math.PI?1:0
    const d=`M${x0.toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)} A${r1},${r1} 0 ${large} 1 ${x2.toFixed(1)},${y2.toFixed(1)} L${x3.toFixed(1)},${y3.toFixed(1)} A${r0},${r0} 0 ${large} 0 ${x0.toFixed(1)},${y0.toFixed(1)} Z`
    return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
  }

  let badgeDot=null,badgeName=null,badgeCd=null,lastBadgeState=''
  function ensureBadge(){
    if(badge||typeof document==='undefined')return
    badge=document.createElement('div')
    badge.id='equippedSkillChip'
    badge.hidden=true
    badge.style.cssText="position:fixed;right:3.5%;bottom:4.5%;z-index:26;display:none;opacity:0;align-items:center;gap:10px;padding:9px 14px;border:1px solid rgba(110,238,255,.46);color:#eaf8ff;font-family:Type,'JetBrains Mono',monospace;pointer-events:none;transition:transform .14s ease,border-color .14s ease,opacity .16s ease;"
    badge.innerHTML=`
      <span data-dot style="width:10px;height:10px;border-radius:50%;background:#5cecff;box-shadow:0 0 10px #5cecff;flex:none;"></span>
      <span style="display:flex;flex-direction:column;line-height:1.12;min-width:124px;">
        <strong data-name style="font-size:13px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;text-shadow:0 0 10px rgba(92,240,255,.4);">UNIBEAM</strong>
        <small data-cd style="font-size:10px;color:#8ee4ff;letter-spacing:.1em;text-transform:uppercase;">READY</small>
      </span>
      <kbd style="min-width:26px;height:26px;display:grid;place-items:center;border-radius:6px;background:rgba(92,236,255,.2);border:1px solid rgba(130,242,255,.65);color:#e5feff;font-size:12px;font-weight:900;box-shadow:0 0 10px rgba(92,236,255,.3);">F</kbd>
    `
    badgeDot=badge.querySelector('[data-dot]')
    badgeName=badge.querySelector('[data-name]')
    badgeCd=badge.querySelector('[data-cd]')
    document.body.appendChild(badge)
  }

  function ensureWheel(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='skillWheelOverlay'
    el.hidden=true
    el.style.cssText="position:fixed;inset:0;z-index:88;display:none;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 50%,rgba(8,38,76,.62),rgba(2,8,20,.86));backdrop-filter:blur(10px) saturate(145%);-webkit-backdrop-filter:blur(10px) saturate(145%);font-family:Type,'JetBrains Mono',monospace;user-select:none;"
    document.body.appendChild(el)
    el.addEventListener('pointerdown',e=>{
      if(e.button===1){e.preventDefault();close(true);return}
      const btn=e.target.closest?.('[data-skill-idx]')
      if(btn){
        selectedIdx=Number(btn.dataset.skillIdx)
        hoveredIdx=selectedIdx
        const list=currentList()
        if(list[selectedIdx])onSelect?.(list[selectedIdx])
        sound?.click?.()
        updateBadge()
        close(true)
        return
      }
      if(e.target===el)close(true)
    })
    el.addEventListener('pointermove',e=>{
      if(!open||e.target.closest?.('[data-skill-idx]'))return
      const list=currentList()
      if(!list.length)return
      const rect=el.getBoundingClientRect()
      const idx=pickSkillByOffset(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2,list.length,68)
      if(idx>=0&&idx!==hoveredIdx){
        hoveredIdx=idx
        renderWheel()
      }
    })
  }

  function updateBadge(flash=false){
    if(typeof document==='undefined')return
    if(!badge&&!flash)return
    ensureBadge()
    const list=currentList()
    const item=list[selectedIdx]
    if(!item||!badge)return
    const cd=Math.max(0,Number(getCooldown?.(item.id)||0))
    const col=item.color||'#5cecff'
    const onCd=cd>0.05
    const cdText=onCd?`RECHARGING ${cd.toFixed(1)}S`:`READY · ${selectedIdx+1}/${list.length}`
    const stateKey=`${item.id}|${col}|${cdText}|${onCd}`
    if(stateKey!==lastBadgeState){
      lastBadgeState=stateKey
      if(badgeDot){
        badgeDot.style.background=col
        badgeDot.style.boxShadow=`0 0 12px ${col}`
      }
      if(badgeName&&badgeName.textContent!==item.label)badgeName.textContent=item.label
      if(badgeCd){
        badgeCd.textContent=cdText
        badgeCd.style.color=onCd?'#ffb84d':'#8cc8e8'
      }
      badge.style.borderColor=onCd?'rgba(255,184,77,.42)':col+'88'
    }
    if(flash){
      toastTimer=.2
      badge.style.transform='scale(1.06)'
    }
  }

  function renderWheel(){
    if(!el)return
    const list=currentList()
    const n=list.length
    if(!n)return
    const twoRing=n>16
    const innerR=n>14?168:148
    const outerR=n>14?264:212
    const maxR=twoRing?outerR:(n>12?198:172)
    const size=maxR*2+142
    const cx=size/2,cy=size/2
    const activeItem=list[hoveredIdx>=0?hoveredIdx:selectedIdx]||list[0]
    const activeCd=Math.max(0,Number(getCooldown?.(activeItem.id)||0))
    const activeColor=activeItem.color||'#5cecff'
    const activeIcon=SKILL_ICON_IDS[activeItem.id]||'i-core'

    // Concentric holographic SVG radial wedge sectors + calibration rings
    const wedges=list.map((it,i)=>{
      const ringIdx=twoRing?(i%2):0
      const ringCount=twoRing?(ringIdx===0?Math.ceil(n/2):Math.floor(n/2)):n
      const posInRing=twoRing?Math.floor(i/2):i
      const rMid=twoRing?(ringIdx===0?innerR:outerR):maxR
      const r0=twoRing?(ringIdx===0?86:innerR+36):84
      const r1=rMid+34
      const step=(Math.PI*2)/ringCount
      const angleOffset=twoRing&&ringIdx===1?(Math.PI/ringCount):0
      const centerAngle=-Math.PI/2+angleOffset+posInRing*step
      const pad=Math.min(0.045,step*0.08)
      const isSel=i===selectedIdx
      const isHov=i===hoveredIdx
      const col=it.color||'#5cecff'
      const fill=isHov?`${col}42`:isSel?`${col}28`:'rgba(10,38,76,0.34)'
      const stroke=isHov?'rgba(236,253,255,0.88)':isSel?`${col}cc`:'rgba(110,238,255,0.22)'
      return svgAnnularWedge(cx,cy,r0,r1,centerAngle-step/2+pad,centerAngle+step/2-pad,fill,stroke,isHov?1.8:1.1)
    }).join('')

    // Segment interactive holographic glass medallions with vector icons
    const segs=list.map((it,i)=>{
      const ringIdx=twoRing?(i%2):0
      const ringCount=twoRing?(ringIdx===0?Math.ceil(n/2):Math.floor(n/2)):n
      const posInRing=twoRing?Math.floor(i/2):i
      const R=twoRing?(ringIdx===0?innerR:outerR):maxR
      const angleOffset=twoRing&&ringIdx===1?(Math.PI/ringCount):0
      const a=-Math.PI/2+angleOffset+(posInRing/ringCount)*Math.PI*2
      const x=Math.cos(a)*R,y=Math.sin(a)*R
      const isSel=i===selectedIdx
      const isHov=i===hoveredIdx
      const cd=Math.max(0,Number(getCooldown?.(it.id)||0))
      const col=it.color||'#5cecff'
      const iconId=SKILL_ICON_IDS[it.id]||'i-core'
      const border=isHov?'#eefcff':isSel?col:'rgba(120,236,255,.38)'
      const bg=isHov
        ?`linear-gradient(138deg,${col}58,rgba(14,58,108,.92))`
        :isSel
          ?`linear-gradient(138deg,${col}3a,rgba(8,36,72,.88))`
          :'linear-gradient(145deg,rgba(14,52,96,.72),rgba(4,18,38,.82))'
      return `
        <button data-skill-idx="${i}" type="button" style="
          position:absolute;left:50%;top:50%;width:${twoRing?104:118}px;padding:6px 7px;
          transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px)) scale(${isHov?1.12:isSel?1.05:1});
          border-radius:10px;border:1.5px solid ${border};background:${bg};
          color:#f0faff;cursor:pointer;text-align:center;display:flex;flex-direction:column;align-items:center;gap:2px;
          box-shadow:inset 0 1px 0 rgba(232,254,255,${isHov?.75:.42}),${isSel||isHov?`0 0 24px ${col}66`:'0 6px 18px rgba(0,8,24,.48)'};
          transition:transform .11s ease,border-color .11s ease,box-shadow .11s ease;">
          <div style="display:flex;align-items:center;gap:4px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="1.9" aria-hidden="true"><use href="#${iconId}"/></svg>
            <span style="font-size:9px;font-weight:900;letter-spacing:.12em;color:${col};">${it.short}</span>
          </div>
          <div style="width:100%;font-size:10.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.label}</div>
          ${cd>0.05?`<div style="font-size:9px;color:#ffbf5a;font-weight:800;">${cd.toFixed(1)}s</div>`:''}
        </button>
      `
    }).join('')

    el.innerHTML=`
      <div style="position:relative;width:${size}px;height:${size}px;max-width:98vw;max-height:94vh;">
        <svg viewBox="0 0 ${size} ${size}" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;filter:drop-shadow(0 0 18px rgba(56,220,255,.18));">
          <circle cx="${cx}" cy="${cy}" r="${maxR+40}" fill="rgba(6,24,52,.36)" stroke="rgba(110,238,255,.28)" stroke-width="1.2"/>
          <circle cx="${cx}" cy="${cy}" r="${maxR+34}" fill="none" stroke="rgba(110,238,255,.16)" stroke-width="1" stroke-dasharray="6 6"/>
          ${wedges}
          <circle cx="${cx}" cy="${cy}" r="82" fill="none" stroke="rgba(130,244,255,.35)" stroke-width="1.2"/>
        </svg>
        <div style="position:absolute;left:50%;top:50%;width:154px;height:154px;transform:translate(-50%,-50%);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px;background:repeating-linear-gradient(0deg,rgba(145,248,255,.04) 0 1px,transparent 1px 4px),radial-gradient(circle,rgba(18,64,116,.94),rgba(5,18,38,.96));border:2px solid ${activeColor};box-shadow:inset 0 1px 0 rgba(235,254,255,.65),0 0 40px ${activeColor}55;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${activeColor}" stroke-width="1.8" aria-hidden="true" style="filter:drop-shadow(0 0 6px ${activeColor});margin-bottom:2px;"><use href="#${activeIcon}"/></svg>
          <div style="font-size:9.5px;letter-spacing:.18em;color:${activeColor};font-weight:900;">${activeItem.short}</div>
          <div style="font-size:13px;font-weight:800;color:#fff;margin-top:1px;line-height:1.15;">${activeItem.label}</div>
          <div style="font-size:9.5px;color:#a9dcf4;margin-top:3px;line-height:1.2;">${activeItem.desc||''}</div>
          <div style="font-size:9px;letter-spacing:.12em;color:${activeCd>0.05?'#ffbf5a':'#78f2ff'};margin-top:4px;font-weight:800;">${activeCd>0.05?activeCd.toFixed(1)+'S CD':'CLICK / F TO USE'}</div>
          <div style="font-size:7.5px;letter-spacing:.14em;color:#82c9e8;margin-top:2px;opacity:.85;">0.25× TACTICAL SLOW</div>
        </div>
        ${segs}
      </div>
    `
    el.querySelectorAll('[data-skill-idx]').forEach(btn=>{
      btn.addEventListener('pointerenter',()=>{
        hoveredIdx=Number(btn.dataset.skillIdx)
        renderWheel()
      })
    })
  }

  function show(){
    const list=currentList()
    if(!list.length)return
    ensureWheel()
    open=true
    hoveredIdx=selectedIdx
    if(el){el.hidden=false;el.style.display='flex';renderWheel()}
    sound?.click?.()
    onOpenChange?.(true)
  }

  function close(commit=false){
    if(!open)return
    if(commit&&hoveredIdx>=0){
      const list=currentList()
      if(list[hoveredIdx]){
        selectedIdx=hoveredIdx
        onSelect?.(list[selectedIdx])
      }
    }
    open=false
    hoveredIdx=-1
    if(el){el.hidden=true;el.style.display='none'}
    updateBadge(true)
    onOpenChange?.(false)
  }

  function hide(){
    close(false)
    if(badge){badge.hidden=true;badge.style.display='none';badge.style.opacity='0'}
  }

  function toggle(){if(open)close(true);else show()}

  function cycle(dir=1){
    const list=currentList()
    if(!list.length)return null
    const step=dir>=0?1:-1
    selectedIdx=(selectedIdx+step+list.length)%list.length
    hoveredIdx=selectedIdx
    sound?.click?.()
    onSelect?.(list[selectedIdx])
    if(open)renderWheel()
    updateBadge(true)
    return list[selectedIdx]
  }

  function triggerActive(){
    const list=currentList()
    const item=list[selectedIdx]
    if(!item)return false
    const ok=onTrigger?.(item)
    updateBadge(true)
    return !!ok
  }

  function update(dt,visible=false){
    if(!visible){
      if(badge){badge.hidden=true;badge.style.display='none';badge.style.opacity='0'}
      return
    }
    ensureBadge()
    if(badge){
      badge.hidden=false
      badge.style.display='flex'
      badge.style.opacity='1'
      if(toastTimer>0){
        toastTimer=Math.max(0,toastTimer-dt)
        if(toastTimer<=0)badge.style.transform='scale(1)'
      }
      updateBadge(false)
    }
  }

  function getActive(){
    const list=currentList()
    return list[selectedIdx]||null
  }

  return {
    show,close,hide,toggle,cycle,triggerActive,update,getActive,currentList,
    get isOpen(){return open},
    get selectedIndex(){return selectedIdx},
    setSelectedIndex(i){
      const list=currentList()
      if(!list.length)return
      selectedIdx=((i%list.length)+list.length)%list.length
      updateBadge(true)
    }
  }
}
