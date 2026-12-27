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
  }else if(kit?.rivalsEndgameModel||kit?.rivalsOnly){
    // Mark 86 (Marvel Rivals Endgame model) uses the bottom combat bar & direct bindings only.
    return []
  }else if(kit?.model51){
    list.push(
      {id:'m51_missiles', label:'Hex-Swarm',      short:'SWM',  color:'#5cf2ff', desc:'8 seeking Chronovium missiles'},
      {id:'m51_drones',   label:'Hex-Drones',     short:'DRN',  color:'#46ffcb', desc:'4 orbiting zap & repair satellites'},
      {id:'m51_mode',     label:'Morph Mode',     short:'MOD',  color:'#ffd166', desc:'Cycle Assault / Samurai / Stealth [R]'},
      {id:'m51_katana',   label:'Zero Katana',    short:'KAT',  color:'#ffd166', desc:'Chronovium dash cleave & plasma wave'},
      {id:'m51_beam',     label:'Mode Special',   short:'SPEC', color:'#a68cff', desc:'Hex-Beam / Zero Vortex / EMP Lance'},
      {id:'m51_overdrive',label:'Overdrive',      short:'OVD',  color:'#ff4458', desc:'+60 Shield, infinite core & +35% dmg'},
      {id:'m51_shield',   label:'Chrono Shield',  short:'SHLD', color:'#6ce8ff', desc:'Chronovium nanoshield barrier'},
      {id:'m51_skin',     label:'Cycle Skin',     short:'SKIN', color:'#8ef8ff', desc:'Swap Model 51 visual skin'},
      {id:'m51_ult',      label:'Singularity',    short:'ULT',  color:'#c46eff', desc:'Prime Singularity gravity implosion'}
    )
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

  function ensureBadge(){
    if(badge||typeof document==='undefined')return
    badge=document.createElement('div')
    badge.id='equippedSkillChip'
    badge.hidden=true
    badge.style.cssText="position:fixed;right:3.5%;bottom:4.5%;z-index:26;display:none;opacity:0;align-items:center;gap:10px;padding:9px 14px;border-radius:12px;background:linear-gradient(135deg,rgba(7,15,28,.86),rgba(10,20,36,.82));border:1px solid rgba(92,236,255,.36);backdrop-filter:blur(8px);color:#eef8ff;font-family:Type,'JetBrains Mono',monospace;pointer-events:none;box-shadow:0 8px 28px rgba(0,0,0,.45);transition:transform .14s ease,border-color .14s ease,opacity .16s ease;"
    badge.innerHTML=`
      <span data-dot style="width:10px;height:10px;border-radius:50%;background:#5cecff;box-shadow:0 0 10px #5cecff;flex:none;"></span>
      <span style="display:flex;flex-direction:column;line-height:1.12;min-width:124px;">
        <strong data-name style="font-size:13px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;">UNIBEAM</strong>
        <small data-cd style="font-size:10px;color:#8cc8e8;letter-spacing:.1em;text-transform:uppercase;">READY</small>
      </span>
      <kbd style="min-width:26px;height:26px;display:grid;place-items:center;border-radius:6px;background:rgba(92,236,255,.16);border:1px solid rgba(92,236,255,.55);color:#e5feff;font-size:12px;font-weight:900;">F</kbd>
    `
    document.body.appendChild(badge)
  }

  function ensureWheel(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='skillWheelOverlay'
    el.hidden=true
    el.style.cssText="position:fixed;inset:0;z-index:88;display:none;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(5,12,24,.5),rgba(2,6,14,.8));backdrop-filter:blur(5px);font-family:Type,'JetBrains Mono',monospace;user-select:none;"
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
    const dot=badge.querySelector('[data-dot]')
    const name=badge.querySelector('[data-name]')
    const cdEl=badge.querySelector('[data-cd]')
    const cd=Math.max(0,Number(getCooldown?.(item.id)||0))
    if(dot){
      dot.style.background=item.color||'#5cecff'
      dot.style.boxShadow=`0 0 12px ${item.color||'#5cecff'}`
    }
    if(name)name.textContent=item.label
    if(cdEl){
      cdEl.textContent=cd>0.05?`RECHARGING ${cd.toFixed(1)}S`:`READY · ${selectedIdx+1}/${list.length}`
      cdEl.style.color=cd>0.05?'#ffb84d':'#8cc8e8'
    }
    badge.style.borderColor=cd>0.05?'rgba(255,184,77,.42)':(item.color||'#5cecff')+'88'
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
    const innerR=n>14?168:148
    const outerR=n>14?262:212
    const activeItem=list[hoveredIdx>=0?hoveredIdx:selectedIdx]||list[0]
    const activeCd=Math.max(0,Number(getCooldown?.(activeItem.id)||0))

    // Use two clean concentric rings if there are many skills so labels NEVER overlap!
    const segs=list.map((it,i)=>{
      const twoRing=n>16
      const ringIdx=twoRing?(i%2):0
      const ringCount=twoRing?(ringIdx===0?Math.ceil(n/2):Math.floor(n/2)):n
      const posInRing=twoRing?Math.floor(i/2):i
      const R=twoRing?(ringIdx===0?innerR:outerR):(n>12?196:168)
      const angleOffset=twoRing&&ringIdx===1?(Math.PI/ringCount):0
      const a=-Math.PI/2+angleOffset+(posInRing/ringCount)*Math.PI*2
      const x=Math.cos(a)*R,y=Math.sin(a)*R
      const isSel=i===selectedIdx
      const isHov=i===hoveredIdx
      const cd=Math.max(0,Number(getCooldown?.(it.id)||0))
      const border=isHov?'#fff':isSel?(it.color||'#5cecff'):'rgba(255,255,255,.16)'
      const bg=isHov||isSel?`linear-gradient(135deg,${it.color||'#5cecff'}3a,rgba(10,18,32,.95))`:'rgba(9,16,29,.9)'
      return `
        <button data-skill-idx="${i}" type="button" style="
          position:absolute;left:50%;top:50%;width:${twoRing?98:112}px;padding:6px 6px;
          transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px)) scale(${isHov?1.12:isSel?1.05:1});
          border-radius:10px;border:1.5px solid ${border};background:${bg};
          color:#f0f8ff;cursor:pointer;text-align:center;
          box-shadow:${isSel||isHov?`0 0 22px ${it.color||'#5cecff'}55`:'0 6px 18px rgba(0,0,0,.45)'};
          transition:transform .1s ease,border-color .1s ease;">
          <div style="font-size:9px;font-weight:900;letter-spacing:.12em;color:${it.color||'#5cecff'};">${it.short}</div>
          <div style="font-size:10.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.label}</div>
          ${cd>0.05?`<div style="font-size:9px;color:#ffbf5a;font-weight:800;">${cd.toFixed(1)}s</div>`:''}
        </button>
      `
    }).join('')

    const maxR=n>16?outerR:n>12?196:168
    el.innerHTML=`
      <div style="position:relative;width:${maxR*2+130}px;height:${maxR*2+130}px;max-width:98vw;max-height:94vh;">
        <div style="position:absolute;left:50%;top:50%;width:${maxR*2}px;height:${maxR*2}px;transform:translate(-50%,-50%);border-radius:50%;border:1px solid rgba(92,236,255,.22);box-shadow:inset 0 0 60px rgba(92,236,255,.08);"></div>
        <div style="position:absolute;left:50%;top:50%;width:148px;height:148px;transform:translate(-50%,-50%);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:10px;background:radial-gradient(circle,rgba(14,28,48,.96),rgba(6,12,22,.96));border:2px solid ${activeItem.color||'#5cecff'};box-shadow:0 0 36px ${activeItem.color||'#5cecff'}44;">
          <div style="font-size:10px;letter-spacing:.18em;color:${activeItem.color||'#5cecff'};font-weight:900;">${activeItem.short}</div>
          <div style="font-size:13.5px;font-weight:800;color:#fff;margin-top:2px;">${activeItem.label}</div>
          <div style="font-size:10px;color:#9cc4dc;margin-top:3px;line-height:1.25;">${activeItem.desc||''}</div>
          <div style="font-size:9px;letter-spacing:.12em;color:${activeCd>0.05?'#ffbf5a':'#5cecff'};margin-top:5px;font-weight:800;">${activeCd>0.05?activeCd.toFixed(1)+'S CD':'CLICK / F TO USE'}</div>
          <div style="font-size:8px;letter-spacing:.14em;color:#7fb8d4;margin-top:4px;opacity:.85;">0.25× TACTICAL SLOW</div>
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
