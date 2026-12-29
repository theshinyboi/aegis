// Modular Suit Forge — 3x3 Circuit Matrix & 5 Saveable Loadout Slots (Ctrl+F)
// Pure performance & combat circuit modifiers with animated SVG conduits.
// (3D armor look overrides, faceplate swaps, livery painting, and external shoulder pods removed.)

const STORAGE_KEY='aegis.suitForge.v2'

export const FORGE_MODULES=[
  {id:'A1',slot:'flight',   name:'Mach Vector Thrusters',  icon:'⚡',color:'#5cecff',desc:'+12% Top Speed & Boost Acceleration',      bonus:{flightMult:0.12}},
  {id:'A2',slot:'flight',   name:'Cryo-Stabilized Wing',   icon:'❄',color:'#80f0ff',desc:'Prevents 380m High-Altitude Ice Stall',    bonus:{iceShield:1,carveMult:0.12}},
  {id:'A3',slot:'flight',   name:'Sub-Orbital Ramjet',     icon:'🚀',color:'#ffae38',desc:'+18% Dive Recovery & Mach Surge',          bonus:{flightMult:0.18}},
  {id:'B1',slot:'weapons',  name:'Arc-Capacitor Matrix',   icon:'◎',color:'#ffcf54',desc:'+15% All Repulsor & Unibeam Damage',       bonus:{damageMult:0.15}},
  {id:'B2',slot:'weapons',  name:'Micro-Missile Rack',     icon:'✦',color:'#ff7838',desc:'+2 Simultaneous Multi-Lock Targets',       bonus:{multiLock:2,salvoMult:0.2}},
  {id:'B3',slot:'weapons',  name:'Vibro-Gauntlet Coils',   icon:'✊',color:'#ff4458',desc:'+25% Aerial Lunge & Hulkbuster Slam',      bonus:{meleeMult:0.25}},
  {id:'C1',slot:'defense',  name:'Nano-Weave Plating',     icon:'⬡',color:'#42ff9c',desc:'+25% Shield Integrity & Passive Regen',    bonus:{shieldMult:0.25,hpRegen:2.2}},
  {id:'C2',slot:'defense',  name:'Magnetic Grapple Amp',   icon:'⛓',color:'#66f0ff',desc:'+35% Environmental Car-Throw Force',       bonus:{grappleMult:0.35}},
  {id:'C3',slot:'defense',  name:'J.A.R.V.I.S. Auto-Vent', icon:'◈',color:'#c46eff',desc:'+22% Arc Recharge & Weapon Cooldowns',     bonus:{rechargeMult:0.22,fireRateMult:0.12}},
  {id:'O1',slot:'overclock',name:'Plasma Overclock',       icon:'☢',color:'#ff4e28',desc:'+35% Weapon Output / -15% Shield',         bonus:{damageMult:0.35,shieldMult:-0.15,overclock:1}},
  {id:'O2',slot:'overclock',name:'Scramjet Overdrive',     icon:'🔥',color:'#ff7a1f',desc:'+25% Top Speed / Faster Thruster Drain',   bonus:{flightMult:0.25,rechargeMult:-0.14,overclock:1}}
]

export const DEFAULT_LOADOUT_SLOTS=[
  {name:'Dogfighter',   grid:['A1','B2','A3','C3','B1',null,null,'O2',null]},
  {name:'Boss Buster',  grid:['B1','B3','O1','C1','B2','C2',null,null,null]},
  {name:'Stratosphere', grid:['A2','A3','A1','C3','C1',null,null,null,null]},
  {name:'Siege Breaker',grid:['B3','C2','C1','B1','O1','B2',null,null,null]},
  {name:'Stealth Ops',  grid:['A1','C3','A2','B1',null,null,'C1',null,null]}
]

export function findGridLinkPairs(grid=[]){
  const pairs=[]
  const seen=new Set()
  const clean=grid.map(id=>{
    if(!id||seen.has(id))return null
    seen.add(id)
    return id
  })
  const byId=id=>FORGE_MODULES.find(m=>m.id===id)
  for(let r=0;r<3;r++){
    for(let c=0;c<3;c++){
      const idx=r*3+c
      const a=byId(clean[idx])
      if(!a)continue
      if(c<2){
        const b=byId(clean[idx+1])
        if(b&&(a.slot===b.slot||a.slot==='overclock'||b.slot==='overclock')){
          pairs.push({from:idx,to:idx+1,color:a.color,sameSlot:a.slot===b.slot})
        }
      }
      if(r<2){
        const b=byId(clean[idx+3])
        if(b&&(a.slot===b.slot||a.slot==='overclock'||b.slot==='overclock')){
          pairs.push({from:idx,to:idx+3,color:a.color,sameSlot:a.slot===b.slot})
        }
      }
    }
  }
  return pairs
}

export function computeForgeModifiers(grid=[]){
  let flightMult=1,carveMult=1,damageMult=1,salvoMult=1,meleeMult=1
  let shieldMult=1,hpRegen=0,grappleMult=1,rechargeMult=1,fireRateMult=1
  let multiLockCap=4,iceShield=false,overclockCount=0

  const seen=new Set()
  for(const id of grid){
    if(!id||seen.has(id))continue
    seen.add(id)
    const mod=FORGE_MODULES.find(m=>m.id===id)
    if(!mod)continue
    const b=mod.bonus
    if(b.flightMult)flightMult+=b.flightMult
    if(b.carveMult)carveMult+=b.carveMult
    if(b.damageMult)damageMult+=b.damageMult
    if(b.salvoMult)salvoMult+=b.salvoMult
    if(b.meleeMult)meleeMult+=b.meleeMult
    if(b.shieldMult)shieldMult+=b.shieldMult
    if(b.hpRegen)hpRegen+=b.hpRegen
    if(b.grappleMult)grappleMult+=b.grappleMult
    if(b.rechargeMult)rechargeMult+=b.rechargeMult
    if(b.fireRateMult)fireRateMult+=b.fireRateMult
    if(b.multiLock)multiLockCap+=b.multiLock
    if(b.iceShield)iceShield=true
    if(b.overclock)overclockCount++
  }

  const links=findGridLinkPairs(grid)
  const synergyBonus=links.length*0.08
  flightMult+=synergyBonus*0.5
  damageMult+=synergyBonus*0.5
  rechargeMult+=synergyBonus*0.5

  return {
    flightMult,carveMult,damageMult,salvoMult,meleeMult,
    shieldMult:Math.max(0.55,shieldMult),
    hpRegen,grappleMult,
    rechargeMult:Math.max(0.65,rechargeMult),
    fireRateMult,
    multiLockCap:Math.min(9,multiLockCap),
    iceShield,overclockCount,synergyLinks:links.length
  }
}

function defaultState(){
  return {
    activeSlot:0,
    slots:DEFAULT_LOADOUT_SLOTS.map(s=>({...s,grid:[...s.grid]}))
  }
}

export function createSuitForge({sound,notify,onUpdate,onChange}={}){
  const cbUpdate=onUpdate||onChange
  let data=defaultState()
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null')
    if(saved&&Array.isArray(saved.slots)&&saved.slots.length===5){
      data={
        activeSlot:Math.max(0,Math.min(4,saved.activeSlot|0)),
        slots:saved.slots.map((s,i)=>({
          ...DEFAULT_LOADOUT_SLOTS[i],
          ...s,
          grid:Array.isArray(s.grid)&&s.grid.length===9?[...s.grid]:[...DEFAULT_LOADOUT_SLOTS[i].grid]
        }))
      }
    }
  }catch{}

  let selectedModId=FORGE_MODULES[0].id
  let el=null
  let isOpen=false

  function currentSlot(){return data.slots[data.activeSlot]||data.slots[0]}
  let modifiers=computeForgeModifiers(currentSlot().grid)

  function save(){
    const s=currentSlot()
    modifiers=computeForgeModifiers(s.grid)
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data))}catch{}
    cbUpdate?.(modifiers)
  }

  function loadSlot(idx){
    const i=((idx%5)+5)%5
    data.activeSlot=i
    save()
    if(isOpen)render()
    notify?.(`FORGE LOADOUT   /   Slot ${i+1}: ${data.slots[i].name}`,1.2)
    return data.slots[i]
  }

  function renameSlot(idx,name){
    if(!data.slots[idx])return
    data.slots[idx].name=String(name||`Loadout ${idx+1}`).slice(0,22)
    save()
  }

  function exportConfig(){
    return JSON.parse(JSON.stringify(data))
  }

  function importConfig(obj){
    if(!obj||!Array.isArray(obj.slots)||obj.slots.length!==5)return false
    data={
      activeSlot:Math.max(0,Math.min(4,obj.activeSlot|0)),
      slots:obj.slots.map((s,i)=>({
        ...DEFAULT_LOADOUT_SLOTS[i],
        ...s,
        grid:Array.isArray(s.grid)&&s.grid.length===9?[...s.grid]:[...DEFAULT_LOADOUT_SLOTS[i].grid]
      }))
    }
    save()
    if(isOpen)render()
    return true
  }

  function cellCenterPct(idx){
    const r=Math.floor(idx/3),c=idx%3
    return {x:c*33.33+16.66,y:r*33.33+16.66}
  }

  function render(){
    if(!el)return
    const slot=currentSlot()
    modifiers=computeForgeModifiers(slot.grid)
    const links=findGridLinkPairs(slot.grid)

    const svgLines=links.map(l=>{
      const a=cellCenterPct(l.from),b=cellCenterPct(l.to)
      const stroke=l.sameSlot?l.color:'#ff9944'
      const glowW=l.sameSlot?5:3.5
      return `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="${stroke}" stroke-opacity="0.35" stroke-width="${glowW+4}" stroke-linecap="round"/>
      <line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%" stroke="${stroke}" stroke-width="${glowW}" stroke-dasharray="8 6" stroke-linecap="round">
        <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.1s" repeatCount="indefinite"/>
      </line>`
    }).join('')

    const slotTabs=data.slots.map((s,i)=>`
      <button data-slot="${i}" type="button" style="padding:6px 10px;border-radius:2px;border:1px solid ${i===data.activeSlot?'#38ecff':'rgba(92,240,255,.28)'};background:${i===data.activeSlot?'rgba(56,236,255,.26)':'rgba(6,32,62,.45)'};color:${i===data.activeSlot?'#ecfbff':'#9fdbf0'};font-size:11px;font-weight:700;cursor:pointer;font-family:'JetBrains Mono',ui-monospace,monospace;">
        ${i+1}. ${s.name}
      </button>
    `).join('')

    el.innerHTML=`
      <div style="width:min(1040px,96vw);max-height:92vh;overflow:auto;background:linear-gradient(155deg,rgba(7,36,70,.95),rgba(3,16,36,.97));border:1.5px solid #38ecff;border-left:6px solid #38ecff;border-radius:2px;padding:18px 20px;color:#ecfbff;font-family:'JetBrains Mono',Type,ui-monospace,monospace;box-shadow:inset 0 1px 0 rgba(215,252,255,.42),0 0 42px rgba(0,165,255,.32),10px 10px 0 rgba(1,14,32,.85);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:10px;letter-spacing:.2em;color:#38ecff;text-transform:uppercase;">STARK INDUSTRIES · SUIT FORGE</div>
            <h2 style="margin:2px 0 0;font-size:19px;text-shadow:0 0 14px rgba(56,236,255,.55);">3×3 CIRCUIT MATRIX &amp; LOADOUT SLOTS</h2>
          </div>
          <button id="forgeCloseBtn" type="button" style="padding:7px 14px;border-radius:2px;border:1.5px solid #8bf8ff;background:rgba(56,236,255,.22);color:#ecfbff;font-size:11px;font-weight:800;cursor:pointer;font-family:'JetBrains Mono',ui-monospace,monospace;">Close [ESC]</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">${slotTabs}</div>
        <div style="display:grid;grid-template-columns:258px minmax(0,1fr) 206px;gap:14px;align-items:start;">
          <div>
            <div style="font-size:10px;letter-spacing:.16em;color:#cfd8e3;margin-bottom:6px;text-transform:uppercase;">3×3 Circuit Matrix (${links.length} Active Conduits)</div>
            <div style="position:relative;width:254px;height:254px;">
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1;">${svgLines}</svg>
              <div style="position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:9px;width:100%;height:100%;">
                ${slot.grid.map((id,idx)=>{
                  const mod=FORGE_MODULES.find(m=>m.id===id)
                  return `<button data-cell="${idx}" type="button" style="border-radius:6px;border:2px solid ${mod?mod.color:'rgba(255,255,255,.2)'};background:${mod?`linear-gradient(145deg,${mod.color}30,rgba(14,14,18,.94))`:'rgba(14,14,18,.82)'};color:#eef8ff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:5px;text-align:center;">
                    <span style="font-size:20px;line-height:1;">${mod?mod.icon:'+'}</span>
                    <span style="font-size:9px;font-weight:800;letter-spacing:.04em;color:${mod?'#fff':'#7d8a98'};">${mod?mod.name.split(' ')[0]:'EMPTY'}</span>
                  </button>`
                }).join('')}
              </div>
            </div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button id="forgeClearBtn" type="button" style="flex:1;padding:6px;border-radius:4px;border:1px solid rgba(255,96,96,.55);background:rgba(230,0,18,.18);color:#ffd2d2;font-size:10.5px;font-weight:700;cursor:pointer;">Clear Grid</button>
              <button id="forgeRenameBtn" type="button" style="flex:1;padding:6px;border-radius:4px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;font-size:10.5px;font-weight:700;cursor:pointer;">Save Slot</button>
            </div>
          </div>

          <div style="min-width:0;max-height:336px;overflow-y:auto;padding-right:4px;">
            <div style="font-size:10px;letter-spacing:.16em;color:#cfd8e3;margin-bottom:6px;text-transform:uppercase;">Circuit &amp; Overclock Nodes</div>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
              ${FORGE_MODULES.map(m=>{
                const active=m.id===selectedModId
                const placed=slot.grid.includes(m.id)
                return `<button data-mod="${m.id}" type="button" style="display:flex;align-items:center;gap:7px;padding:6px 8px;border-radius:5px;border:1px solid ${active?m.color:'rgba(255,255,255,.14)'};background:${active?`${m.color}28`:'rgba(255,255,255,.03)'};color:#eef8ff;cursor:pointer;text-align:left;">
                  <span style="font-size:16px;width:22px;text-align:center;">${m.icon}</span>
                  <span style="min-width:0;flex:1;">
                    <div style="font-size:10.5px;font-weight:800;color:${m.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.name} ${placed?'✓':''}</div>
                    <div style="font-size:9.5px;color:#b4c4d4;line-height:1.2;">${m.desc}</div>
                  </span>
                </button>`
              }).join('')}
            </div>
          </div>

          <div style="background:rgba(4,20,42,.84);border:1px solid rgba(92,240,255,.32);border-radius:2px;padding:10px;">
            <div style="font-size:10px;letter-spacing:.16em;color:#38ecff;margin-bottom:6px;text-transform:uppercase;">Live Modifiers</div>
            <div style="display:grid;gap:5px;font-size:11px;font-variant-numeric:tabular-nums;">
              <div>Flight Thrust: <strong style="color:#5cecff;">${Math.round(modifiers.flightMult*100)}%</strong></div>
              <div>Weapon Output: <strong style="color:#ffcf54;">${Math.round(modifiers.damageMult*100)}%</strong></div>
              <div>Shield Integrity: <strong style="color:${modifiers.shieldMult<1?'#ff705c':'#42ff9c'};">${Math.round(modifiers.shieldMult*100)}%</strong></div>
              <div>Multi-Lock Cap: <strong style="color:#ff9e42;">${modifiers.multiLockCap} targets</strong></div>
              <div>Grapple Force: <strong style="color:#66f0ff;">${Math.round(modifiers.grappleMult*100)}%</strong></div>
              <div>Melee / Slam: <strong style="color:#ff6e78;">${Math.round(modifiers.meleeMult*100)}%</strong></div>
              <div>Arc Recharge: <strong style="color:#c46eff;">${Math.round(modifiers.rechargeMult*100)}%</strong></div>
              <div>Conduit Links: <strong style="color:#5cecff;">+${modifiers.synergyLinks*8}%</strong></div>
            </div>
          </div>
        </div>
      </div>
    `

    el.querySelector('#forgeCloseBtn')?.addEventListener('click',close)
    el.querySelectorAll('[data-slot]').forEach(btn=>btn.addEventListener('click',()=>{
      sound?.click?.();loadSlot(Number(btn.dataset.slot))
    }))
    el.querySelectorAll('[data-mod]').forEach(btn=>btn.addEventListener('click',()=>{
      selectedModId=btn.dataset.mod;sound?.click?.();render()
    }))
    el.querySelectorAll('[data-cell]').forEach(btn=>btn.addEventListener('click',()=>{
      const idx=Number(btn.dataset.cell)
      if(slot.grid[idx]===selectedModId)slot.grid[idx]=null
      else slot.grid[idx]=selectedModId
      sound?.click?.();save();render()
    }))
    el.querySelector('#forgeClearBtn')?.addEventListener('click',()=>{
      slot.grid.fill(null);sound?.click?.();save();render()
    })
    el.querySelector('#forgeRenameBtn')?.addEventListener('click',()=>{
      sound?.click?.();save();notify?.(`LOADOUT SAVED   /   Slot ${data.activeSlot+1}: ${slot.name}`,1.1)
    })
  }

  function ensureDom(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='suitForgeOverlay'
    el.hidden=true
    el.style.cssText='position:fixed;inset:0;z-index:88;display:none;align-items:center;justify-content:center;background:rgba(6,6,10,.82);'
    el.addEventListener('click',e=>{if(e.target===el)close()})
    document.body.appendChild(el)
  }

  function open(){
    ensureDom()
    if(!el)return
    isOpen=true
    el.hidden=false
    el.style.display='flex'
    render()
    if(document.pointerLockElement)document.exitPointerLock?.()
  }

  function close(){
    isOpen=false
    if(el){el.hidden=true;el.style.display='none'}
  }

  function toggle(){if(isOpen)close();else open()}

  return {
    open,close,toggle,loadSlot,renameSlot,exportConfig,importConfig,
    get isOpen(){return isOpen},
    get modifiers(){return modifiers},
    get activeSlot(){return data.activeSlot},
    get slots(){return data.slots},
    get grid(){return [...currentSlot().grid]}
  }
}

export const mountSuitForge=createSuitForge
