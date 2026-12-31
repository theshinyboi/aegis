// Circular Arc-HUD Holographic Tool Wheel (toggle with Period . or Alt+Z).
// Gives instant one-click access to Biomes, Iconic Suits, Power Modes, Photo Mode,
// Dynamic Events, Bosses, Stark Tech Progression, and Customizable Keybinds.

const TOOL_GROUP_ICONS={
  BIOME:'i-flight',
  SUIT:'i-wing',
  POWER:'i-core',
  PATROL:'i-badge',
  BOSS:'i-fracture',
  CAMERA:'i-zoom',
  TECH:'i-stats',
  SYSTEM:'i-all'
}

function toolWedgePath(cx,cy,r0,r1,a0,a1){
  const x0=cx+Math.cos(a0)*r0,y0=cy+Math.sin(a0)*r0
  const x1=cx+Math.cos(a0)*r1,y1=cy+Math.sin(a0)*r1
  const x2=cx+Math.cos(a1)*r1,y2=cy+Math.sin(a1)*r1
  const x3=cx+Math.cos(a1)*r0,y3=cy+Math.sin(a1)*r0
  const large=a1-a0>Math.PI?1:0
  return `M${x0.toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)} A${r1},${r1} 0 ${large} 1 ${x2.toFixed(1)},${y2.toFixed(1)} L${x3.toFixed(1)},${y3.toFixed(1)} A${r0},${r0} 0 ${large} 0 ${x0.toFixed(1)},${y0.toFixed(1)} Z`
}

export function createRadialWheel({actions=[],sound}={}){
  let el=null
  let isOpen=false
  let hoveredIdx=-1

  function close(){
    isOpen=false
    hoveredIdx=-1
    if(el){el.hidden=true;el.style.display='none'}
  }

  function render(){
    if(!el)return
    const count=Math.max(1,actions.length)
    const size=510,cx=size/2,cy=size/2
    const radius=186
    const step=(Math.PI*2)/count
    const pad=Math.min(0.045,step*0.09)
    const activeItem=hoveredIdx>=0?actions[hoveredIdx]:null
    const activeAccent=activeItem?.color||'#5cecff'

    const wedges=actions.map((item,i)=>{
      const a=i*step-Math.PI/2
      const hov=i===hoveredIdx
      const col=item.color||'#5cecff'
      const fill=hov?`${col}40`:'rgba(10,40,80,0.34)'
      const stroke=hov?'rgba(235,254,255,0.88)':'rgba(110,238,255,0.24)'
      return `<path d="${toolWedgePath(cx,cy,84,226,a-step/2+pad,a+step/2-pad)}" fill="${fill}" stroke="${stroke}" stroke-width="${hov?1.8:1.1}"/>`
    }).join('')

    el.innerHTML=`
      <div style="position:relative;width:${size}px;height:${size}px;max-width:94vw;max-height:94vw;display:flex;align-items:center;justify-content:center;font-family:'JetBrains Mono',Type,system-ui,sans-serif;user-select:none;">
        <svg viewBox="0 0 ${size} ${size}" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;filter:drop-shadow(0 0 22px rgba(56,220,255,.22));">
          <circle cx="${cx}" cy="${cy}" r="232" fill="rgba(6,24,52,.42)" stroke="rgba(110,238,255,.32)" stroke-width="1.3"/>
          <circle cx="${cx}" cy="${cy}" r="224" fill="none" stroke="rgba(110,238,255,.16)" stroke-width="1" stroke-dasharray="6 6"/>
          ${wedges}
          <circle cx="${cx}" cy="${cy}" r="82" fill="none" stroke="rgba(130,244,255,.38)" stroke-width="1.2"/>
        </svg>
        <button id="rwCenter" style="position:relative;z-index:2;width:138px;height:138px;border-radius:50%;border:2px solid ${activeAccent};background:repeating-linear-gradient(0deg,rgba(145,248,255,.04) 0 1px,transparent 1px 4px),radial-gradient(circle,rgba(18,66,120,.94),rgba(5,18,38,.96));color:#eaf9ff;font-family:'JetBrains Mono',Type,system-ui,sans-serif;font-weight:800;font-size:12px;letter-spacing:.12em;cursor:pointer;box-shadow:inset 0 1px 0 rgba(235,254,255,.62),0 0 34px ${activeAccent}55;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;line-height:1.15;padding:10px;text-align:center;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${activeAccent}" stroke-width="1.9" aria-hidden="true"><use href="#${TOOL_GROUP_ICONS[activeItem?.group]||'i-wing'}"/></svg>
          <span style="font-size:9px;letter-spacing:.16em;color:${activeAccent};">${activeItem?activeItem.group:'J.A.R.V.I.S.'}</span>
          <span style="font-size:12px;color:#ffffff;">${activeItem?activeItem.label:'TOOL WHEEL'}</span>
          <span style="font-size:9px;opacity:.75;font-weight:600;letter-spacing:.1em;color:#8ee4ff;">${activeItem?'CLICK TO RUN':'[. / ALT+Z / ESC]'}</span>
        </button>
        ${actions.map((item,i)=>{
          const angle=(i/count)*Math.PI*2-Math.PI/2
          const x=Math.cos(angle)*radius
          const y=Math.sin(angle)*radius
          const hov=i===hoveredIdx
          const accent=item.color||'#5cecff'
          const iconId=TOOL_GROUP_ICONS[item.group]||'i-all'
          return `<button data-rw="${i}" class="rw-item" style="position:absolute;left:50%;top:50%;transform:translate(calc(-50% + ${x.toFixed(1)}px),calc(-50% + ${y.toFixed(1)}px)) scale(${hov?1.09:1});min-width:128px;padding:8px 12px;border-radius:10px;border:1.5px solid ${hov?'#eefcff':accent+'88'};background:${hov?`linear-gradient(138deg,${accent}52,rgba(14,58,108,.92))`:'linear-gradient(145deg,rgba(14,54,102,.76),rgba(4,18,40,.86))'};color:#eef8ff;font-family:'JetBrains Mono',Type,system-ui,sans-serif;font-size:11px;font-weight:700;cursor:pointer;box-shadow:inset 0 1px 0 rgba(235,254,255,${hov?.72:.42}),${hov?`0 0 24px ${accent}66`:'0 10px 24px rgba(0,8,24,.48)'};transition:transform .12s,background .12s,border-color .12s;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;line-height:1.15;text-align:center;">
            <span style="display:flex;align-items:center;gap:5px;color:${accent};font-size:9px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${accent}" stroke-width="2" aria-hidden="true"><use href="#${iconId}"/></svg>
              ${item.group||''}
            </span>
            <span style="white-space:nowrap;">${item.label}</span>
          </button>`
        }).join('')}
      </div>
    `
    el.querySelector('#rwCenter')?.addEventListener('click',close)
    el.querySelectorAll('[data-rw]').forEach(btn=>{
      const idx=Number(btn.dataset.rw)
      btn.addEventListener('pointerenter',()=>{
        if(hoveredIdx!==idx){hoveredIdx=idx;render()}
      })
      btn.addEventListener('click',()=>{
        const item=actions[idx]
        close()
        sound?.click?.()
        item?.run?.()
      })
    })
  }

  function ensureDom(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='radialWheelOverlay'
    el.hidden=true
    el.style.cssText='position:fixed;inset:0;z-index:86;display:none;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 50%,rgba(8,38,76,.62),rgba(2,8,20,.86));backdrop-filter:blur(10px) saturate(145%);-webkit-backdrop-filter:blur(10px) saturate(145%);'
    el.addEventListener('click',e=>{if(e.target===el)close()})
    document.body.appendChild(el)
  }

  function open(){
    ensureDom()
    if(!el)return
    isOpen=true
    hoveredIdx=-1
    el.hidden=false
    el.style.display='flex'
    render()
    if(document.pointerLockElement)document.exitPointerLock?.()
  }

  function toggle(){if(isOpen)close();else open()}

  return {
    open,close,toggle,
    get isOpen(){return isOpen}
  }
}
