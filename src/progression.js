// Stark Tech Progression, Suit Mastery & Unlockable Perks (persisted in localStorage).
// Pure core helpers + lightweight DOM overlay panel toggleable via Ctrl+L or the Radial Wheel.

export const PROG_STORAGE_KEY='aegis.progression.v1'

export const REACTOR_COLORS=[
  {id:'cyan',label:'Arc Cyan',hex:0x5cecff,css:'#5cecff',unlockLevel:1},
  {id:'gold',label:'Mark 42 Gold',hex:0xffcf54,css:'#ffcf54',unlockLevel:2},
  {id:'emerald',label:'Vibranium Emerald',hex:0x42ff9c,css:'#42ff9c',unlockLevel:3},
  {id:'crimson',label:'Overdrive Crimson',hex:0xff4458,css:'#ff4458',unlockLevel:4},
  {id:'violet',label:'Chronovium Violet',hex:0xc46eff,css:'#c46eff',unlockLevel:5},
  {id:'ice',label:'Cryo White-Blue',hex:0xdff8ff,css:'#dff8ff',unlockLevel:6}
]

export const STARK_PERKS=[
  {id:'fast_charge',name:'High-Density Capacitors',desc:'+18% arc reactor recharge rate',cost:1,effect:{rechargeMult:1.18}},
  {id:'heavy_salvo',name:'Twin Salvo Targeting',desc:'+20% repulsor, missile & ultimate damage',cost:1,effect:{damageMult:1.20}},
  {id:'nano_plate',name:'Gold-Titanium Matrix',desc:'+20% armor & shield durability',cost:2,effect:{armorMult:1.20}},
  {id:'thruster_boost',name:'Sub-Orbital Injectors',desc:'+12% top cruise & Mach surge speed',cost:2,effect:{flightMult:1.12}},
  {id:'high_ceiling',name:'Stratosphere Thruster Pack',desc:'+140 m max flight ceiling & icing resistance',cost:3,effect:{ceilingBonus:140,iceResist:true}}
]

export function xpForLevel(level){
  return 180+(Math.max(1,level)-1)*120
}

export function defaultProgressionState(){
  return {
    xp:0,
    level:1,
    points:1,
    reactorColor:'cyan',
    unlockedPerks:[],
    stats:{events:0,bosses:0,rescues:0,stunts:0,f1Laps:0,carThrows:0,suitUps:0},
    suitMastery:{}
  }
}

export function computePerkModifiers(state){
  const mods={rechargeMult:1,damageMult:1,armorMult:1,flightMult:1,ceilingBonus:0,iceResist:false}
  const unlocked=state?.unlockedPerks||[]
  for(const p of STARK_PERKS){
    if(!unlocked.includes(p.id))continue
    if(p.effect.rechargeMult)mods.rechargeMult*=p.effect.rechargeMult
    if(p.effect.damageMult)mods.damageMult*=p.effect.damageMult
    if(p.effect.armorMult)mods.armorMult*=p.effect.armorMult
    if(p.effect.flightMult)mods.flightMult*=p.effect.flightMult
    if(p.effect.ceilingBonus)mods.ceilingBonus+=p.effect.ceilingBonus
    if(p.effect.iceResist)mods.iceResist=true
  }
  return mods
}

export const MASTERY_TIERS=[
  {tier:1,xp:120,label:'Tier I — Tuned Capacitors',desc:'+8% arc recharge rate',rechargeMult:1.08,damageMult:1,armorMult:1,flightMult:1},
  {tier:2,xp:320,label:'Tier II — Calibrated Repulsors',desc:'+10% weapon & melee damage',rechargeMult:1.08,damageMult:1.10,armorMult:1,flightMult:1},
  {tier:3,xp:650,label:'Tier III — Mastered Exo-Frame',desc:'+8% armor durability & flight speed',rechargeMult:1.08,damageMult:1.10,armorMult:1.08,flightMult:1.08}
]

export function getSuitMasteryInfo(state,suitKey){
  const entry=state?.suitMastery?.[suitKey]
  const xp=typeof entry==='number'?entry:Math.round(entry?.xp||0)
  const distance=typeof entry==='object'?Math.round(entry?.distance||0):0
  const kills=typeof entry==='object'?Math.round(entry?.kills||0):0
  let tier=0,nextXp=MASTERY_TIERS[0].xp
  for(const t of MASTERY_TIERS){
    if(xp>=t.xp)tier=t.tier
    else {nextXp=t.xp;break}
  }
  if(tier>=3)nextXp=MASTERY_TIERS[2].xp
  const activeTier=tier>0?MASTERY_TIERS[tier-1]:null
  return {
    suitKey,xp,distance,kills,tier,nextXp,
    label:activeTier?activeTier.label:'Tier 0 — Unranked',
    bonuses:{
      rechargeMult:activeTier?.rechargeMult||1,
      damageMult:activeTier?.damageMult||1,
      armorMult:activeTier?.armorMult||1,
      flightMult:activeTier?.flightMult||1
    }
  }
}

export function recordSuitUsagePure(state,suitKey,{distance=0,kills=0,damage=0,xpBonus=0}={}){
  if(!suitKey)return {tierUp:false,tier:0,xp:0}
  state.suitMastery=state.suitMastery||{}
  const prevRaw=state.suitMastery[suitKey]
  const prev=typeof prevRaw==='number'?{xp:prevRaw,distance:0,kills:0}:(prevRaw||{xp:0,distance:0,kills:0})
  const oldTier=getSuitMasteryInfo(state,suitKey).tier
  const xpGain=Math.max(0,Math.round(distance*.06+kills*22+damage*.18+xpBonus))
  const next={
    xp:(prev.xp||0)+xpGain,
    distance:(prev.distance||0)+Math.max(0,distance),
    kills:(prev.kills||0)+Math.max(0,kills)
  }
  state.suitMastery[suitKey]=next
  const info=getSuitMasteryInfo(state,suitKey)
  return {tierUp:info.tier>oldTier,tier:info.tier,xp:info.xp,info}
}

export function computeSuitMasteryBonuses(state,suitKey){
  const base=computePerkModifiers(state)
  if(!suitKey)return base
  const m=getSuitMasteryInfo(state,suitKey).bonuses
  return {
    ...base,
    rechargeMult:base.rechargeMult*m.rechargeMult,
    damageMult:base.damageMult*m.damageMult,
    armorMult:base.armorMult*m.armorMult,
    flightMult:base.flightMult*m.flightMult
  }
}

export function addXpPure(state,amount,reason='',suitKey=''){
  const gain=Math.max(0,Math.round(amount||0))
  state.xp=(state.xp||0)+gain
  if(suitKey){
    recordSuitUsagePure(state,suitKey,{xpBonus:gain})
  }
  let leveledUp=false
  while(state.xp>=xpForLevel(state.level)){
    state.xp-=xpForLevel(state.level)
    state.level++
    state.points=(state.points||0)+1
    leveledUp=true
  }
  if(reason&&state.stats&&reason in state.stats){
    state.stats[reason]=(state.stats[reason]||0)+1
  }
  return {leveledUp,level:state.level,gain}
}

export function createProgression({storage=globalThis.localStorage,notify,sound,onChange,suits=null}={}){
  let state=defaultProgressionState()
  try{
    const raw=storage?.getItem?.(PROG_STORAGE_KEY)
    if(raw){
      const parsed=JSON.parse(raw)
      if(parsed&&typeof parsed==='object'){
        state={
          ...defaultProgressionState(),
          ...parsed,
          stats:{...defaultProgressionState().stats,...(parsed.stats||{})},
          unlockedPerks:Array.isArray(parsed.unlockedPerks)?parsed.unlockedPerks:[],
          suitMastery:parsed.suitMastery&&typeof parsed.suitMastery==='object'?parsed.suitMastery:{}
        }
      }
    }
  }catch{}

  function save(){
    try{storage?.setItem?.(PROG_STORAGE_KEY,JSON.stringify(state))}catch{}
  }

  let el=null
  let isOpen=false
  let currentSuitKey='Mark 50'

  function applyReactorColor(id){
    const found=REACTOR_COLORS.find(c=>c.id===id)
    if(!found||state.level<found.unlockLevel)return false
    state.reactorColor=found.id
    save()
    sound?.click?.()
    onChange?.(state,computeSuitMasteryBonuses(state,currentSuitKey),found)
    renderPanel()
    return true
  }

  function unlockPerk(id){
    const perk=STARK_PERKS.find(p=>p.id===id)
    if(!perk||state.unlockedPerks.includes(id)||state.points<perk.cost)return false
    state.points-=perk.cost
    state.unlockedPerks.push(id)
    save()
    sound?.prime?.(1)
    notify?.(`STARK TECH UNLOCKED   /   ${perk.name}`,1.8)
    onChange?.(state,computeSuitMasteryBonuses(state,currentSuitKey),activeReactorColor())
    renderPanel()
    return true
  }

  function activeReactorColor(){
    return REACTOR_COLORS.find(c=>c.id===state.reactorColor)||REACTOR_COLORS[0]
  }

  function award(amount,reason='',suitKey=''){
    if(suitKey)currentSuitKey=suitKey
    const res=addXpPure(state,amount,reason,suitKey||currentSuitKey)
    save()
    if(res.leveledUp){
      sound?.prime?.(0)
      notify?.(`STARK TECH LEVEL ${res.level}   /   +1 Tech Point · New Arc Reactor Colors Check [Ctrl+L]`,2.6)
      onChange?.(state,computeSuitMasteryBonuses(state,currentSuitKey),activeReactorColor())
    }
    if(isOpen)renderPanel()
    return res
  }

  function resolveSuitKey(suitKey){
    if(typeof suitKey==='number'&&Number.isInteger(suitKey)){
      return suits?.[suitKey]?.title||`Suit ${suitKey}`
    }
    if(typeof suitKey==='string'&&suitKey.trim())return suitKey
    return currentSuitKey
  }

  function recordSuitUsage(suitKey,metrics={}){
    const key=resolveSuitKey(suitKey)
    const m=typeof metrics==='number'?{xpBonus:metrics}:(metrics||{})
    currentSuitKey=key
    const res=recordSuitUsagePure(state,key,m)
    if(res.tierUp){
      save()
      sound?.prime?.(1)
      notify?.(`SUIT MASTERY TIER ${res.tier}   /   ${key}: ${res.info.label}`,2.8)
      onChange?.(state,computeSuitMasteryBonuses(state,currentSuitKey),activeReactorColor())
    }else if((m.kills||0)>0||(m.xpBonus||0)>0){
      save()
    }
    if(isOpen)renderPanel()
    return res
  }

  function setCurrentSuit(suitKey){
    currentSuitKey=resolveSuitKey(suitKey)
  }

  function getSuitMastery(suitKey=currentSuitKey){
    return getSuitMasteryInfo(state,resolveSuitKey(suitKey))
  }

  function exportState(){
    return JSON.parse(JSON.stringify(state))
  }

  function importState(raw){
    if(!raw||typeof raw!=='object')return false
    state={
      ...defaultProgressionState(),
      ...raw,
      stats:{...defaultProgressionState().stats,...(raw.stats||{})},
      unlockedPerks:Array.isArray(raw.unlockedPerks)?raw.unlockedPerks:[],
      suitMastery:raw.suitMastery&&typeof raw.suitMastery==='object'?raw.suitMastery:{}
    }
    save()
    onChange?.(state,computeSuitMasteryBonuses(state,currentSuitKey),activeReactorColor())
    if(isOpen)renderPanel()
    return true
  }

  function renderPanel(){
    if(!el)return
    const need=xpForLevel(state.level)
    const pct=Math.min(100,Math.round((state.xp/need)*100))
    const col=activeReactorColor()
    const activeMastery=getSuitMasteryInfo(state,currentSuitKey)
    const mPct=Math.min(100,Math.round((activeMastery.xp/Math.max(1,activeMastery.nextXp))*100))
    const topSuits=Object.keys(state.suitMastery||{}).map(k=>getSuitMasteryInfo(state,k)).sort((a,b)=>b.xp-a.xp).slice(0,6)
    el.innerHTML=`
      <div style="width:min(740px,93vw);max-height:87vh;overflow:auto;background:repeating-linear-gradient(0deg,rgba(145,248,255,.04) 0 1px,transparent 1px 4px),linear-gradient(148deg,rgba(12,48,92,.9),rgba(4,16,36,.94));border:1px solid color-mix(in srgb,${col.css} 68%,rgba(220,252,255,.3));border-radius:14px;padding:22px 24px;color:#edf8ff;font-family:Type,'JetBrains Mono',monospace;box-shadow:inset 0 1px 0 rgba(235,254,255,.55),0 0 42px color-mix(in srgb,${col.css} 26%,transparent),0 24px 64px rgba(0,8,24,.75);clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:1px solid rgba(110,238,255,.22);padding-bottom:12px;">
          <div>
            <div style="font-size:11px;letter-spacing:.18em;color:${col.css};font-weight:800;text-shadow:0 0 10px ${col.css}66;">STARK TECH SKILL TAB &amp; SUIT MASTERY</div>
            <div style="font-size:22px;font-weight:800;letter-spacing:.03em;text-shadow:0 0 14px rgba(92,236,255,.38);">Level ${state.level} · ${state.points} Tech Point${state.points===1?'':'s'}</div>
          </div>
          <button id="progClose" style="background:linear-gradient(135deg,rgba(78,238,255,.2),rgba(20,118,210,.28));color:#e8fbff;border:1px solid rgba(130,242,255,.5);border-radius:8px;padding:7px 14px;cursor:pointer;font-weight:800;letter-spacing:.08em;box-shadow:inset 0 1px 0 rgba(235,254,255,.45);">Close [Esc]</button>
        </div>
        <div style="height:8px;background:rgba(4,16,34,.85);border:1px solid rgba(110,238,255,.3);border-radius:999px;overflow:hidden;margin-bottom:6px;">
          <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#1296ff,${col.css},#e6fcff);box-shadow:0 0 12px ${col.css};transition:width .25s;"></div>
        </div>
        <div style="font-size:12px;color:#a8d8f0;margin-bottom:14px;">${state.xp} / ${need} XP · Events ${state.stats.events} · Bosses ${state.stats.bosses} · Rescues ${state.stats.rescues} · F1 Laps ${state.stats.f1Laps} · Car Throws ${state.stats.carThrows}</div>
        <div style="padding:11px 14px;border-radius:10px;background:linear-gradient(140deg,rgba(16,58,108,.48),rgba(6,22,46,.62));border:1px solid rgba(110,238,255,.28);box-shadow:inset 0 1px 0 rgba(230,254,255,.3);margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-size:11px;letter-spacing:.14em;color:#ffd86a;font-weight:800;">ACTIVE SUIT MASTERY · ${activeMastery.suitKey}</span>
            <span style="font-size:12px;font-weight:800;color:${col.css};">${activeMastery.label}</span>
          </div>
          <div style="height:6px;background:rgba(4,16,34,.85);border-radius:999px;overflow:hidden;margin-bottom:6px;">
            <div style="height:100%;width:${mPct}%;background:linear-gradient(90deg,#ff942a,#ffd86a);box-shadow:0 0 10px rgba(255,216,106,.55);"></div>
          </div>
          <div style="font-size:11px;color:#a6d4ec;">${activeMastery.xp} / ${activeMastery.nextXp} Mastery XP · ${activeMastery.distance} m flown · ${activeMastery.kills} defeats · T1 +8% Chg · T2 +10% Dmg · T3 +8% Armor/Spd</div>
          ${topSuits.length?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">${topSuits.map(s=>`<span style="font-size:11px;padding:3px 8px;border-radius:6px;background:rgba(78,238,255,.12);border:1px solid rgba(110,238,255,.28);color:#d8f4ff;">${s.suitKey}: <b>T${s.tier}</b> (${s.xp} XP)</span>`).join('')}</div>`:''}
        </div>
        <div style="font-size:11px;letter-spacing:.16em;color:#9ed4f0;font-weight:800;margin-bottom:8px;">ARC REACTOR CORE COLOR</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px;">
          ${REACTOR_COLORS.map(c=>{
            const locked=state.level<c.unlockLevel
            const active=state.reactorColor===c.id
            return `<button data-rcolor="${c.id}" ${locked?'disabled':''} style="display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:9px;border:1px solid ${active?c.css:'rgba(110,238,255,.24)'};background:${active?`linear-gradient(135deg,${c.css}2a,rgba(14,52,94,.78))`:'rgba(10,36,70,.45)'};color:${locked?'#678': '#eef8ff'};cursor:${locked?'not-allowed':'pointer'};font-size:12px;font-weight:700;box-shadow:${active?`0 0 14px ${c.css}44`:'inset 0 1px 0 rgba(220,252,255,.18)'};">
              <span style="width:10px;height:10px;border-radius:50%;background:${c.css};box-shadow:0 0 8px ${c.css};opacity:${locked?.35:1};display:inline-block;"></span>
              ${c.label}${locked?` (Lv ${c.unlockLevel})`:''}
            </button>`
          }).join('')}
        </div>
        <div style="font-size:11px;letter-spacing:.16em;color:#9ed4f0;font-weight:800;margin-bottom:8px;">UPGRADE PERKS</div>
        <div style="display:grid;gap:8px;">
          ${STARK_PERKS.map(p=>{
            const own=state.unlockedPerks.includes(p.id)
            const afford=!own&&state.points>=p.cost
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 13px;border-radius:10px;background:linear-gradient(140deg,rgba(14,52,96,.52),rgba(5,20,42,.68));border:1px solid ${own?col.css+'88':'rgba(110,238,255,.24)'};box-shadow:inset 0 1px 0 rgba(230,254,255,.25);">
              <div>
                <div style="font-weight:800;font-size:14px;color:#f2fbff;">${p.name}</div>
                <div style="font-size:12px;color:#a4d4ee;">${p.desc}</div>
              </div>
              <button data-perk="${p.id}" ${own||!afford?'disabled':''} style="padding:7px 13px;border-radius:8px;border:1px solid ${own?'rgba(86,255,174,.6)':afford?'#e6fcff':'rgba(110,238,255,.2)'};font-weight:800;font-size:12px;letter-spacing:.06em;cursor:${afford?'pointer':'default'};background:${own?'linear-gradient(135deg,rgba(32,126,92,.72),rgba(14,68,52,.82))':afford?`linear-gradient(135deg,${col.css},#d8fbff)`:'rgba(14,44,78,.5)'};color:${afford?'#031a2c':'#dff6ff'};">
                ${own?'ACTIVE':`UNLOCK (${p.cost})`}
              </button>
            </div>`
          }).join('')}
        </div>
      </div>
    `
    el.querySelector('#progClose')?.addEventListener('click',close)
    el.querySelectorAll('[data-rcolor]').forEach(btn=>{
      btn.addEventListener('click',()=>applyReactorColor(btn.dataset.rcolor))
    })
    el.querySelectorAll('[data-perk]').forEach(btn=>{
      btn.addEventListener('click',()=>unlockPerk(btn.dataset.perk))
    })
  }

  function ensureDom(){
    if(el||typeof document==='undefined')return
    el=document.createElement('div')
    el.id='progressionOverlay'
    el.hidden=true
    el.style.cssText='position:fixed;inset:0;z-index:88;display:none;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,rgba(8,38,76,.62),rgba(2,8,20,.86));backdrop-filter:blur(10px) saturate(145%);-webkit-backdrop-filter:blur(10px) saturate(145%);'
    el.addEventListener('click',e=>{if(e.target===el)close()})
    document.body.appendChild(el)
  }

  function open(){
    ensureDom()
    if(!el)return
    isOpen=true
    el.hidden=false
    el.style.display='flex'
    renderPanel()
    if(document.pointerLockElement)document.exitPointerLock?.()
  }

  function close(){
    isOpen=false
    if(el){el.hidden=true;el.style.display='none'}
  }

  function toggle(){if(isOpen)close();else open()}

  function getMasteryBonuses(suitKey=currentSuitKey){
    const b=computeSuitMasteryBonuses(state,resolveSuitKey(suitKey))
    return {...b,speedMult:b.flightMult}
  }

  return {
    award,recordSuitUsage,setCurrentSuit,getSuitMastery,getMasteryBonuses,exportState,importState,
    open,close,toggle,unlockPerk,applyReactorColor,activeReactorColor,
    get isOpen(){return isOpen},
    get state(){return state},
    get modifiers(){return computeSuitMasteryBonuses(state,currentSuitKey)}
  }
}
