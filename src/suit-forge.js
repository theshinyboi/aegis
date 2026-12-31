// Stark Industries Suit Forge — Interactive 10x7 Hardware Motherboard Builder (Ctrl+F)
// Single suit-wide motherboard with shared Arc Reactor power budget, rotatable multi-tile
// PCB hardware modules, Coolant / Core Extension budget modifiers, core-linked circuit
// traces, and 5 saveable loadout slots in localStorage.

const STORAGE_KEY='aegis.suitForge.v3'

export const BOARD_COLS=10
export const BOARD_ROWS=7
export const BASE_ARC_CAPACITY=300
export const CORE_CELLS=[[4,2],[5,2],[4,3],[5,3]]

export const MODULE_CATEGORIES=[
  {id:'all',       label:'All'},
  {id:'propulsion',label:'Flight'},
  {id:'weapons',   label:'Weapons'},
  {id:'defense',   label:'Armor'},
  {id:'nanotech',  label:'Nano'},
  {id:'cooling',   label:'Cooling'},
  {id:'overclock', label:'Overclock'}
]

// 20 distinct multi-tile hardware modules pushing real spatial & Arc Power trade-offs
export const FORGE_MODULES=[
  // PROPULSION
  {
    id:'M_THRUST',slot:'propulsion',name:'Mach Vector Thrusters',short:'THRUST',
    cost:45,color:'#38ecff',shape:[[0,0],[1,0]],
    desc:'+14% Top Speed & Boost Acceleration',
    bonus:{flightMult:0.14}
  },
  {
    id:'M_CRYO',slot:'propulsion',name:'Cryo-Stabilized Fin',short:'CRYO',
    cost:35,color:'#7bf3ff',shape:[[0,0],[0,1]],
    desc:'Eliminates High-Altitude Ice Stall & +14% Turn Carve',
    bonus:{iceShield:1,carveMult:0.14}
  },
  {
    id:'M_RAMJET',slot:'propulsion',name:'Sub-Orbital Ramjet',short:'RAMJET',
    cost:65,color:'#ffae38',shape:[[0,0],[1,0],[2,0]],
    desc:'+22% Mach Surge & Dive Recovery Thrust',
    bonus:{flightMult:0.22,carveMult:0.08}
  },
  {
    id:'M_STAB',slot:'propulsion',name:'Gyro Aero Stabilizer',short:'GYRO',
    cost:30,color:'#4fd8ff',shape:[[0,0]],
    desc:'+16% Air Maneuverability & Hover Control',
    bonus:{carveMult:0.16,flightMult:0.05}
  },

  // WEAPONS
  {
    id:'M_ARCCAP',slot:'weapons',name:'Arc-Capacitor Bank',short:'ARC-CAP',
    cost:55,color:'#ffcf54',shape:[[0,0],[1,0],[0,1]],
    desc:'+18% Repulsor, Wrist Laser & Unibeam Damage',
    bonus:{damageMult:0.18}
  },
  {
    id:'M_HOMING',slot:'weapons',name:'Homing Plasma Bus',short:'HOMING',
    cost:65,color:'#ff8438',shape:[[0,0],[1,0],[2,0],[1,1]],
    desc:'+3 Simultaneous Missile Locks & +24% Salvo Yield',
    bonus:{multiLock:3,salvoMult:0.24}
  },
  {
    id:'M_FLAME',slot:'weapons',name:'Pyro-Catalyst Rail',short:'PYRO',
    cost:40,color:'#ff6828',shape:[[0,0],[1,0]],
    desc:'+22% Fire Rate & Wrist Flamethrower Output',
    bonus:{fireRateMult:0.22,damageMult:0.08}
  },
  {
    id:'M_VIBRO',slot:'weapons',name:'Vibro-Gauntlet Coils',short:'VIBRO',
    cost:45,color:'#ff4458',shape:[[0,0],[0,1],[1,1]],
    desc:'+32% Melee Lunge, Slam & Close-Quarters Impact',
    bonus:{meleeMult:0.32}
  },
  {
    id:'M_TARGET',slot:'weapons',name:'Optical Target Matrix',short:'OPTIC',
    cost:35,color:'#ffe066',shape:[[0,0],[1,0]],
    desc:'+2 Multi-Lock Targets & +10% Weapon Accuracy',
    bonus:{multiLock:2,damageMult:0.08}
  },

  // ARMOR & DEFENSE
  {
    id:'M_TITAN',slot:'defense',name:'Gold-Titanium Alloy Rib',short:'ALLOY',
    cost:50,color:'#42ff9c',shape:[[0,0],[1,0],[0,1],[1,1]],
    desc:'+28% Shield Integrity & +35% Limb Tear Resistance',
    bonus:{shieldMult:0.28,limbArmorMult:0.35}
  },
  {
    id:'M_ACTUATOR',slot:'defense',name:'Limb Actuator Braces',short:'BRACES',
    cost:35,color:'#52f2b0',shape:[[0,0],[1,0]],
    desc:'+40% Leg & Arm Structural Integrity Against Tearing',
    bonus:{limbArmorMult:0.40,shieldMult:0.10}
  },
  {
    id:'M_GRAPPLE',slot:'defense',name:'Magnetic Grapple Amp',short:'GRAPPLE',
    cost:30,color:'#66f0ff',shape:[[0,0],[0,1]],
    desc:'+40% Car-Throw Force & Kinetic Knockback',
    bonus:{grappleMult:0.40}
  },
  {
    id:'M_WELD',slot:'defense',name:'Field Welder Micro-Rig',short:'WELDER',
    cost:30,color:'#6effa8',shape:[[0,0]],
    desc:'+55% Hold-[R] Emergency Field Repair Speed',
    bonus:{repairSpeedMult:0.55}
  },

  // NANOTECH
  {
    id:'M_NANOHIVE',slot:'nanotech',name:'Nano-Weave Housing',short:'NANO',
    cost:55,color:'#3ef5ff',shape:[[0,0],[1,0],[1,1]],
    desc:'+3.0 HP/s Passive Regen & +45% Nano Particle Repair',
    bonus:{hpRegen:3.0,nanoRegenMult:0.45}
  },
  {
    id:'M_NANOBUS',slot:'nanotech',name:'Neural Mass Conduit',short:'CONDUIT',
    cost:40,color:'#72e4ff',shape:[[0,0],[1,0]],
    desc:'Faster Nanotech Limb Redistribution & +18% Recharge',
    bonus:{nanoRegenMult:0.35,rechargeMult:0.18}
  },

  // COOLING & POWER BUDGET
  {
    id:'M_COOLANT',slot:'cooling',name:'Cryo Coolant Loop',short:'COOLANT',
    cost:-50,color:'#3ce0c8',shape:[[0,0],[1,0],[2,0]],
    desc:'-50 Arc Power Draw (Frees Budget) & +15% Recharge',
    bonus:{rechargeMult:0.15}
  },
  {
    id:'M_SINK',slot:'cooling',name:'Thermal Vent Heatsink',short:'VENT',
    cost:-30,color:'#58d8ff',shape:[[0,0],[0,1]],
    desc:'-30 Arc Power Draw & +14% Weapon Cooling Rate',
    bonus:{fireRateMult:0.14,rechargeMult:0.10}
  },
  {
    id:'M_COREEXT',slot:'cooling',name:'Arc Core Extension Bus',short:'CORE-EXT',
    cost:15,color:'#b47aff',shape:[[0,0],[1,0],[2,0]],
    desc:'+60 Max Arc Power Capacity & Bridges Core Links',
    bonus:{arcCapacityBonus:60,rechargeMult:0.08}
  },

  // HIGH-DRAW OVERCLOCKS (TRADE-OFFS)
  {
    id:'M_PLASMA_OC',slot:'overclock',name:'Plasma Overclock Core',short:'PLASMA+',
    cost:85,color:'#ff4e28',shape:[[0,0],[1,0],[0,1],[1,1]],
    desc:'+38% Weapon Output / -14% Shield Integrity',
    bonus:{damageMult:0.38,shieldMult:-0.14,overclock:1}
  },
  {
    id:'M_SCRAM_OC',slot:'overclock',name:'Scramjet Overdrive',short:'SCRAM+',
    cost:75,color:'#ff7a1f',shape:[[0,0],[1,0],[2,0]],
    desc:'+28% Top Speed / -12% Arc Recharge Rate',
    bonus:{flightMult:0.28,rechargeMult:-0.12,overclock:1}
  }
]

const MODULE_BY_ID=new Map(FORGE_MODULES.map(m=>[m.id,m]))

// Rotate a polyomino shape 90deg clockwise `rot` times and normalize to (0,0) top-left.
export function rotateModuleShape(shape,rot=0){
  const steps=((rot%4)+4)%4
  let pts=shape.map(([c,r])=>[c,r])
  for(let i=0;i<steps;i++){
    pts=pts.map(([c,r])=>[-r,c])
  }
  let minC=Infinity,minR=Infinity
  for(const [c,r] of pts){
    if(c<minC)minC=c
    if(r<minR)minR=r
  }
  return pts.map(([c,r])=>[c-minC,r-minR])
}

export function getModuleDims(modOrId,rotation=0){
  const mod=typeof modOrId==='string'?MODULE_BY_ID.get(modOrId):modOrId
  if(!mod?.shape)return {w:1,h:1}
  const pts=rotateModuleShape(mod.shape,rotation)
  let maxC=0,maxR=0
  for(const [c,r] of pts){if(c>maxC)maxC=c;if(r>maxR)maxR=r}
  return {w:maxC+1,h:maxR+1}
}

export function getModuleCells(modId,col,row,rotation=0){
  const mod=MODULE_BY_ID.get(modId)
  if(!mod)return []
  return rotateModuleShape(mod.shape,rotation).map(([dc,dr])=>[col+dc,row+dr])
}

function cellKey(c,r){return `${c},${r}`}

const CORE_KEY_SET=new Set(CORE_CELLS.map(([c,r])=>cellKey(c,r)))

export function computeArcBudget(placements=[]){
  let used=0,capacity=BASE_ARC_CAPACITY
  const seenMod=new Set()
  for(const p of placements){
    const mod=MODULE_BY_ID.get(p?.modId)
    if(!mod)continue
    if(seenMod.has(mod.id))continue
    seenMod.add(mod.id)
    used+=mod.cost
    if(mod.bonus?.arcCapacityBonus)capacity+=mod.bonus.arcCapacityBonus
  }
  return {
    arcUsed:Math.max(0,used),
    rawDraw:used,
    arcCapacity:capacity,
    remaining:capacity-Math.max(0,used)
  }
}

export function canPlaceModule(placements,modId,col,row,rotation=0){
  const mod=MODULE_BY_ID.get(modId)
  if(!mod)return {ok:false,reason:'Unknown module'}
  if(placements.some(p=>p.modId===modId)){
    return {ok:false,reason:'Module already installed'}
  }
  const cells=getModuleCells(modId,col,row,rotation)
  if(!cells.length)return {ok:false,reason:'Invalid footprint'}

  const occupied=new Set(CORE_KEY_SET)
  for(const p of placements){
    for(const [pc,pr] of getModuleCells(p.modId,p.col,p.row,p.rotation)){
      occupied.add(cellKey(pc,pr))
    }
  }
  for(const [c,r] of cells){
    if(c<0||c>=BOARD_COLS||r<0||r>=BOARD_ROWS){
      return {ok:false,reason:'Out of motherboard bounds'}
    }
    if(occupied.has(cellKey(c,r))){
      return {ok:false,reason:'Socket occupied'}
    }
  }
  const nextBudget=computeArcBudget([...placements,{modId,col,row,rotation}])
  if(nextBudget.arcUsed>nextBudget.arcCapacity){
    return {ok:false,reason:`Exceeds Arc Power (${nextBudget.arcUsed}/${nextBudget.arcCapacity})`}
  }
  return {ok:true,cells,budget:nextBudget}
}

// BFS from central 2x2 Arc Core to determine which installed modules have active circuit traces.
export function computeCoreConnectedSet(placements=[]){
  const ownerAt=new Map()
  placements.forEach((p,idx)=>{
    for(const [c,r] of getModuleCells(p.modId,p.col,p.row,p.rotation)){
      ownerAt.set(cellKey(c,r),idx)
    }
  })
  const connected=new Set()
  const queue=[...CORE_CELLS]
  const visited=new Set(CORE_CELLS.map(([c,r])=>cellKey(c,r)))
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]]

  while(queue.length){
    const [c,r]=queue.shift()
    for(const [dc,dr] of dirs){
      const nc=c+dc,nr=r+dr
      if(nc<0||nc>=BOARD_COLS||nr<0||nr>=BOARD_ROWS)continue
      const k=cellKey(nc,nr)
      if(visited.has(k))continue
      if(ownerAt.has(k)){
        visited.add(k)
        const pIdx=ownerAt.get(k)
        if(!connected.has(pIdx)){
          connected.add(pIdx)
          const p=placements[pIdx]
          for(const [pc,pr] of getModuleCells(p.modId,p.col,p.row,p.rotation)){
            const pk=cellKey(pc,pr)
            if(!visited.has(pk))visited.add(pk)
            queue.push([pc,pr])
          }
        }
      }
    }
  }
  return connected
}

// Compute live gameplay modifiers from a motherboard placement array.
export function computeMotherboardModifiers(placements=[]){
  const out={
    flightMult:1,
    carveMult:1,
    damageMult:1,
    fireRateMult:1,
    salvoMult:1,
    meleeMult:1,
    shieldMult:1,
    limbArmorMult:1,
    grappleMult:1,
    rechargeMult:1,
    nanoRegenMult:1,
    repairSpeedMult:1,
    hpRegen:0,
    multiLockCap:4,
    iceShield:false,
    overclockCount:0,
    connectedCount:0,
    linkCount:0,
    arcUsed:0,
    arcCapacity:BASE_ARC_CAPACITY
  }
  const budget=computeArcBudget(placements)
  out.arcUsed=budget.arcUsed
  out.arcCapacity=budget.arcCapacity

  const connected=computeCoreConnectedSet(placements)
  out.connectedCount=connected.size
  out.coreLinkedCount=connected.size
  out.linkCount=connected.size

  const seen=new Set()
  placements.forEach((p,idx)=>{
    const mod=MODULE_BY_ID.get(p?.modId)
    if(!mod||seen.has(mod.id))return
    seen.add(mod.id)
    // Modules linked by PCB traces to the central Arc Core receive +15% output bonus!
    const traceScale=connected.has(idx)?1.15:1.0
    const b=mod.bonus||{}
    if(b.flightMult)out.flightMult+=b.flightMult*(b.flightMult>0?traceScale:1)
    if(b.carveMult)out.carveMult+=b.carveMult*traceScale
    if(b.damageMult)out.damageMult+=b.damageMult*(b.damageMult>0?traceScale:1)
    if(b.fireRateMult)out.fireRateMult+=b.fireRateMult*traceScale
    if(b.salvoMult)out.salvoMult+=b.salvoMult*traceScale
    if(b.meleeMult)out.meleeMult+=b.meleeMult*traceScale
    if(b.shieldMult)out.shieldMult+=b.shieldMult*(b.shieldMult>0?traceScale:1)
    if(b.limbArmorMult)out.limbArmorMult+=b.limbArmorMult*traceScale
    if(b.grappleMult)out.grappleMult+=b.grappleMult*traceScale
    if(b.rechargeMult)out.rechargeMult+=b.rechargeMult*(b.rechargeMult>0?traceScale:1)
    if(b.nanoRegenMult)out.nanoRegenMult+=b.nanoRegenMult*traceScale
    if(b.repairSpeedMult)out.repairSpeedMult+=b.repairSpeedMult*traceScale
    if(b.hpRegen)out.hpRegen+=b.hpRegen*traceScale
    if(b.multiLock)out.multiLockCap+=b.multiLock
    if(b.iceShield)out.iceShield=true
    if(b.overclock)out.overclockCount+=b.overclock
  })

  out.shieldMult=Math.max(0.55,out.shieldMult)
  out.rechargeMult=Math.max(0.55,out.rechargeMult)
  return out
}

// Backwards-compatible helper for legacy 3x3 unit tests
export function findGridLinkPairs(grid){
  const pairs=[]
  if(!Array.isArray(grid))return pairs
  for(let i=0;i<9;i++){
    if(!grid[i])continue
    const r=Math.floor(i/3),c=i%3
    if(c<2&&grid[i+1])pairs.push([i,i+1])
    if(r<2&&grid[i+3])pairs.push([i,i+3])
  }
  return pairs
}

const LEGACY_3X3_BONUSES={
  A1:{flightMult:0.16},
  A2:{flightMult:0.10,carveMult:0.12},
  A3:{iceShield:1,carveMult:0.10},
  P1:{flightMult:0.16},
  P2:{flightMult:0.10,carveMult:0.12},
  P3:{iceShield:1,carveMult:0.10},
  O1:{damageMult:0.22},
  O2:{multiLock:2,salvoMult:0.16},
  O3:{fireRateMult:0.20},
  B1:{shieldMult:0.22},
  B2:{hpRegen:2.2,nanoRegenMult:0.35,multiLock:2,salvoMult:0.16},
  B3:{grappleMult:0.35},
  C1:{shieldMult:0.20,damageMult:0.06},
  C2:{grappleMult:0.35},
  C3:{hpRegen:2.0}
}

// Backwards-compatible alias accepting either motherboard placement objects or legacy 3x3 ID arrays
export function computeForgeModifiers(placementsOrGrid){
  if(Array.isArray(placementsOrGrid)&&placementsOrGrid.some(v=>typeof v==='string')){
    const out=computeMotherboardModifiers([])
    const links=findGridLinkPairs(placementsOrGrid).length
    out.linkCount=links
    out.connectedCount=links
    for(const id of placementsOrGrid){
      const b=LEGACY_3X3_BONUSES[id]
      if(!b)continue
      if(b.flightMult)out.flightMult+=b.flightMult
      if(b.carveMult)out.carveMult+=b.carveMult
      if(b.damageMult)out.damageMult+=b.damageMult
      if(b.fireRateMult)out.fireRateMult+=b.fireRateMult
      if(b.salvoMult)out.salvoMult+=b.salvoMult
      if(b.shieldMult)out.shieldMult+=b.shieldMult
      if(b.grappleMult)out.grappleMult+=b.grappleMult
      if(b.hpRegen)out.hpRegen+=b.hpRegen
      if(b.nanoRegenMult)out.nanoRegenMult+=b.nanoRegenMult
      if(b.multiLock)out.multiLockCap+=b.multiLock
      if(b.iceShield)out.iceShield=true
    }
    if(links>0){
      out.rechargeMult+=links*0.04
      out.damageMult+=links*0.02
    }
    return out
  }
  return computeMotherboardModifiers(Array.isArray(placementsOrGrid)?placementsOrGrid:[])
}

export const DEFAULT_LOADOUT_SLOTS=[
  {
    name:'Mark LXXXV · Balanced PCB',
    placements:[
      {modId:'M_THRUST',  col:2,row:2,rotation:0},
      {modId:'M_ARCCAP',  col:6,row:2,rotation:0},
      {modId:'M_ACTUATOR',col:4,row:1,rotation:0},
      {modId:'M_NANOBUS', col:4,row:4,rotation:0},
      {modId:'M_COOLANT', col:1,row:4,rotation:0},
      {modId:'M_TARGET',  col:6,row:4,rotation:0}
    ]
  },
  {
    name:'Mach-10 Interceptor',
    placements:[
      {modId:'M_RAMJET',  col:1,row:2,rotation:0},
      {modId:'M_THRUST',  col:6,row:2,rotation:0},
      {modId:'M_CRYO',    col:3,row:3,rotation:0},
      {modId:'M_STAB',    col:4,row:1,rotation:0},
      {modId:'M_SCRAM_OC',col:6,row:3,rotation:0},
      {modId:'M_COOLANT', col:4,row:4,rotation:0}
    ]
  },
  {
    name:'Heavy Ordinance Warhead',
    placements:[
      {modId:'M_HOMING',   col:6,row:2,rotation:0},
      {modId:'M_ARCCAP',   col:2,row:2,rotation:0},
      {modId:'M_FLAME',    col:4,row:1,rotation:0},
      {modId:'M_PLASMA_OC',col:4,row:4,rotation:0},
      {modId:'M_COOLANT',  col:1,row:4,rotation:0},
      {modId:'M_COREEXT',  col:6,row:4,rotation:0}
    ]
  },
  {
    name:'Titan Nanotech Tank',
    placements:[
      {modId:'M_TITAN',   col:2,row:2,rotation:0},
      {modId:'M_NANOHIVE',col:6,row:2,rotation:0},
      {modId:'M_ACTUATOR',col:4,row:1,rotation:0},
      {modId:'M_NANOBUS', col:4,row:4,rotation:0},
      {modId:'M_WELD',    col:3,row:4,rotation:0},
      {modId:'M_GRAPPLE', col:8,row:2,rotation:0}
    ]
  },
  {
    name:'Brawler Close-Quarters',
    placements:[
      {modId:'M_VIBRO',   col:6,row:2,rotation:0},
      {modId:'M_TITAN',   col:2,row:2,rotation:0},
      {modId:'M_FLAME',   col:4,row:1,rotation:0},
      {modId:'M_GRAPPLE', col:8,row:2,rotation:0},
      {modId:'M_WELD',    col:4,row:4,rotation:0},
      {modId:'M_SINK',    col:5,row:4,rotation:0}
    ]
  }
]

function cloneDefaultSlots(){
  return DEFAULT_LOADOUT_SLOTS.map(s=>({
    name:s.name,
    placements:s.placements.map(p=>({...p}))
  }))
}

function loadState(){
  try{
    const raw=localStorage.getItem(STORAGE_KEY)
    if(!raw)return {activeSlot:0,slots:cloneDefaultSlots()}
    const parsed=JSON.parse(raw)
    if(!Array.isArray(parsed.slots)||parsed.slots.length!==5){
      return {activeSlot:0,slots:cloneDefaultSlots()}
    }
    const slots=parsed.slots.map((s,i)=>{
      const def=DEFAULT_LOADOUT_SLOTS[i]
      const placements=Array.isArray(s?.placements)
        ?s.placements.filter(p=>p&&MODULE_BY_ID.has(p.modId)&&Number.isInteger(p.col)&&Number.isInteger(p.row))
          .map(p=>({modId:p.modId,col:p.col,row:p.row,rotation:((p.rotation||0)%4+4)%4}))
        :def.placements.map(p=>({...p}))
      return {name:typeof s?.name==='string'&&s.name.trim()?s.name.trim():def.name,placements}
    })
    const activeSlot=Math.max(0,Math.min(4,Number(parsed.activeSlot)||0))
    return {activeSlot,slots}
  }catch{
    return {activeSlot:0,slots:cloneDefaultSlots()}
  }
}

function saveState(st){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(st))}catch{}
}

function renderMiniShapeSvg(shape,color,rotation=0){
  const pts=rotateModuleShape(shape,rotation)
  const maxC=Math.max(...pts.map(([c])=>c))
  const maxR=Math.max(...pts.map(([,r])=>r))
  const cell=11,gap=2
  const w=(maxC+1)*cell+maxC*gap+2
  const h=(maxR+1)*cell+maxR*gap+2
  const rects=pts.map(([c,r])=>`<rect x="${1+c*(cell+gap)}" y="${1+r*(cell+gap)}" width="${cell}" height="${cell}" rx="2" fill="${color}" fill-opacity="0.82" stroke="#ffffff" stroke-opacity="0.45" stroke-width="0.7"/>`).join('')
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${rects}</svg>`
}

export function mountSuitForge({
  dialog=typeof document!=='undefined'?document.getElementById('suitForge'):null,
  closeButton=typeof document!=='undefined'?document.getElementById('forgeClose'):null,
  sound=null,
  onChange,
  onOpenChange
}={}){
  const state=loadState()
  const clickSfx=()=>sound?.click?.()
  let activeCategory='all'
  let selectedModId='M_THRUST'
  let rotation=0
  let hoverCell=null
  let statusMsg='Select a hardware chip on the left, press [R] to rotate, then click any open motherboard socket.'
  let statusKind='info'

  let liveMods=computeMotherboardModifiers(state.slots[state.activeSlot].placements)

  function activeSlotObj(){return state.slots[state.activeSlot]}

  function notify(){
    liveMods=computeMotherboardModifiers(activeSlotObj().placements)
    saveState(state)
    onChange?.(liveMods,activeSlotObj())
  }

  function setStatus(msg,kind='info'){
    statusMsg=msg
    statusKind=kind
  }

  function buildBoardMetrics(){
    const slot=activeSlotObj()
    const connected=computeCoreConnectedSet(slot.placements)
    const cellOwner=new Map()
    slot.placements.forEach((p,idx)=>{
      const mod=MODULE_BY_ID.get(p.modId)
      for(const [c,r] of getModuleCells(p.modId,p.col,p.row,p.rotation)){
        cellOwner.set(cellKey(c,r),{placement:p,idx,mod,connected:connected.has(idx)})
      }
    })
    return {slot,connected,cellOwner}
  }

  function render(){
    const body=dialog?.querySelector('.forge-body')
    if(!body)return
    const {slot,connected,cellOwner}=buildBoardMetrics()
    const mods=computeMotherboardModifiers(slot.placements)
    const installedIds=new Set(slot.placements.map(p=>p.modId))
    const selectedMod=MODULE_BY_ID.get(selectedModId)||FORGE_MODULES[0]
    const costPct=Math.min(100,Math.round((mods.arcUsed/Math.max(1,mods.arcCapacity))*100))
    const costWarn=costPct>=92?'hot':(costPct>=72?'mid':'ok')

    // Compute hover preview footprint if hovering board with a non-installed selected module
    const previewCells=new Map()
    let previewValid=false
    if(hoverCell&&selectedMod&&!installedIds.has(selectedMod.id)){
      const check=canPlaceModule(slot.placements,selectedMod.id,hoverCell.col,hoverCell.row,rotation)
      previewValid=check.ok
      for(const [c,r] of getModuleCells(selectedMod.id,hoverCell.col,hoverCell.row,rotation)){
        if(c>=0&&c<BOARD_COLS&&r>=0&&r<BOARD_ROWS){
          previewCells.set(cellKey(c,r),check.ok?'valid':'invalid')
        }
      }
    }

    const filteredMods=activeCategory==='all'
      ?FORGE_MODULES
      :FORGE_MODULES.filter(m=>m.slot===activeCategory)

    const pct=v=>{
      const d=Math.round((v-1)*100)
      return d>0?`+${d}%`:`${d}%`
    }

    // Build 10x7 motherboard grid cells
    let gridHtml=''
    for(let r=0;r<BOARD_ROWS;r++){
      for(let c=0;c<BOARD_COLS;c++){
        const k=cellKey(c,r)
        if(CORE_KEY_SET.has(k)){
          if(c===4&&r===2){
            gridHtml+=`<div class="sf-core-socket" style="grid-column:5 / span 2;grid-row:3 / span 2" title="Arc Reactor Central Core — Adjacent hardware gains +15% circuit link output">
              <div class="sf-core-ring"></div>
              <div class="sf-core-inner"></div>
              <span>ARC CORE</span>
            </div>`
          }
          continue
        }
        const owner=cellOwner.get(k)
        const pv=previewCells.get(k)
        if(owner){
          const isAnchor=owner.placement.col===c&&owner.placement.row===r
          gridHtml+=`<button type="button" class="sf-cell occupied ${owner.connected?'linked':''} ${pv?'preview-bad':''}"
            data-sf-cell="${c},${r}" data-sf-remove="${owner.placement.modId}"
            style="grid-column:${c+1};grid-row:${r+1};--mod-col:${owner.mod.color}"
            title="${owner.mod.name} (${owner.mod.cost>0?owner.mod.cost+'⚡':owner.mod.cost+'⚡'}) — Click to uninstall">
            <span class="sf-chip-led"></span>
            ${isAnchor?`<strong class="sf-chip-tag">${owner.mod.short}</strong>`:`<i class="sf-chip-pin"></i>`}
          </button>`
        }else{
          gridHtml+=`<button type="button" class="sf-cell empty ${pv==='valid'?'preview-ok':''} ${pv==='invalid'?'preview-bad':''}"
            data-sf-cell="${c},${r}"
            style="grid-column:${c+1};grid-row:${r+1}"
            aria-label="Socket column ${c+1} row ${r+1}">
            <i class="sf-via"></i>
          </button>`
        }
      }
    }

    body.innerHTML=`
      <div class="sf-top-bar">
        <div class="sf-slots" role="tablist" aria-label="Loadout slots">
          ${state.slots.map((s,i)=>`<button type="button" role="tab" class="sf-slot-btn ${i===state.activeSlot?'active':''}" data-sf-slot="${i}" aria-selected="${i===state.activeSlot}">
            <em>SLOT 0${i+1}</em><strong>${s.name}</strong>
          </button>`).join('')}
        </div>
        <div class="sf-budget ${costWarn}">
          <div class="sf-budget-head">
            <span>ARC REACTOR POWER BUDGET</span>
            <strong id="sfCostText">${mods.arcUsed} / ${mods.arcCapacity} ⚡</strong>
          </div>
          <div class="sf-budget-track"><div class="sf-budget-fill" style="width:${costPct}%"></div></div>
          <div class="sf-budget-meta">
            <span>INSTALLED: <b>${slot.placements.length}</b></span>
            <span>CORE-LINKED (+15%): <b>${connected.size}</b></span>
            <span>FREE BUDGET: <b>${Math.max(0,mods.arcCapacity-mods.arcUsed)} ⚡</b></span>
          </div>
        </div>
      </div>

      <div class="sf-workspace">
        <!-- LEFT: HARDWARE COMPONENT CATALOG -->
        <aside class="sf-catalog">
          <div class="sf-cats" role="tablist" aria-label="Hardware categories">
            ${MODULE_CATEGORIES.map(cat=>`<button type="button" class="sf-cat-btn ${cat.id===activeCategory?'active':''}" data-sf-cat="${cat.id}">${cat.label}</button>`).join('')}
          </div>
          <div class="sf-mod-list">
            ${filteredMods.map(m=>{
              const installed=installedIds.has(m.id)
              const selected=m.id===selectedModId
              const costLabel=m.cost<0?`${m.cost} ⚡`:`${m.cost} ⚡`
              return `<button type="button" class="sf-mod-card ${selected?'selected':''} ${installed?'installed':''}" data-sf-mod="${m.id}" style="--mod-col:${m.color}">
                <div class="sf-mod-shape">${renderMiniShapeSvg(m.shape,m.color,selected?rotation:0)}</div>
                <div class="sf-mod-copy">
                  <div class="sf-mod-head"><strong>${m.name}</strong><span class="sf-cost-tag ${m.cost<0?'cool':(m.bonus?.overclock?'oc':'')}">${costLabel}</span></div>
                  <small>${m.desc}</small>
                </div>
                ${installed?'<span class="sf-inst-badge">INSTALLED</span>':''}
              </button>`
            }).join('')}
          </div>
        </aside>

        <!-- CENTER: 10x7 HARDWARE MOTHERBOARD -->
        <section class="sf-board-panel">
          <div class="sf-board-toolbar">
            <div class="sf-sel-readout">
              <span class="sf-sel-dot" style="background:${selectedMod.color}"></span>
              <strong>${selectedMod.name}</strong>
              <small>${installedIds.has(selectedMod.id)?'Installed (click chip on board to remove)':`Cost ${selectedMod.cost} ⚡ · ${selectedMod.shape.length} cells`}</small>
            </div>
            <div class="sf-board-actions">
              <button type="button" class="sf-act-btn" id="sfRotateBtn" title="Rotate selected module 90° [R]">Rotate [R] (${rotation*90}°)</button>
              <button type="button" class="sf-act-btn" id="sfClearBtn" title="Remove all modules from this slot">Clear</button>
              <button type="button" class="sf-act-btn" id="sfResetBtn" title="Restore default preset for this slot">Default</button>
            </div>
          </div>
          <div class="sf-pcb-frame">
            <div class="sf-board" id="sfBoard" style="grid-template-columns:repeat(${BOARD_COLS},1fr);grid-template-rows:repeat(${BOARD_ROWS},1fr)">
              ${gridHtml}
            </div>
          </div>
          <div class="sf-status ${statusKind}">${statusMsg}</div>
        </section>

        <!-- RIGHT: LIVE SUIT TELEMETRY & INSTALLED CHIPS -->
        <aside class="sf-telemetry">
          <h4>LIVE SUIT MODIFIERS</h4>
          <dl class="sf-metrics">
            <div><dt>Flight Speed</dt><dd>${pct(mods.flightMult)}</dd></div>
            <div><dt>Turn Carve</dt><dd>${pct(mods.carveMult)}</dd></div>
            <div><dt>Weapon Power</dt><dd>${pct(mods.damageMult)}</dd></div>
            <div><dt>Fire Rate</dt><dd>${pct(mods.fireRateMult)}</dd></div>
            <div><dt>Shield Armor</dt><dd>${pct(mods.shieldMult)}</dd></div>
            <div><dt>Limb Strength</dt><dd>${pct(mods.limbArmorMult)}</dd></div>
            <div><dt>Arc Recharge</dt><dd>${pct(mods.rechargeMult)}</dd></div>
            <div><dt>Missile Locks</dt><dd>${mods.multiLockCap} TGT</dd></div>
            <div><dt>Nano Regen</dt><dd>${mods.hpRegen>0?`+${mods.hpRegen.toFixed(1)}/s`:pct(mods.nanoRegenMult)}</dd></div>
            <div><dt>Field Repair</dt><dd>${pct(mods.repairSpeedMult)}</dd></div>
            <div><dt>Melee / Throw</dt><dd>${pct(mods.meleeMult)} / ${pct(mods.grappleMult)}</dd></div>
            <div><dt>Ice Shield</dt><dd>${mods.iceShield?'ACTIVE':'OFF'}</dd></div>
          </dl>
          <h4>INSTALLED HARDWARE (${slot.placements.length})</h4>
          <div class="sf-installed-tags">
            ${slot.placements.length
              ?slot.placements.map((p,idx)=>{
                const m=MODULE_BY_ID.get(p.modId)
                if(!m)return ''
                const isLinked=connected.has(idx)
                return `<button type="button" class="sf-inst-chip ${isLinked?'linked':''}" data-sf-uninstall="${m.id}" style="--mod-col:${m.color}" title="Click to uninstall ${m.name}">
                  <span>${m.short}</span><small>${isLinked?'+15%':`${m.cost}⚡`}</small><i>×</i>
                </button>`
              }).join('')
              :'<div class="sf-empty-tags">No hardware installed on motherboard.</div>'}
          </div>
        </aside>
      </div>
    `

    // Wire slot buttons
    body.querySelectorAll('[data-sf-slot]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        state.activeSlot=Number(btn.dataset.sfSlot)||0
        hoverCell=null
        setStatus(`Loaded ${activeSlotObj().name}.`,'info')
        notify()
        render()
      })
    })
    // Wire category filter buttons
    body.querySelectorAll('[data-sf-cat]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        activeCategory=btn.dataset.sfCat
        render()
      })
    })
    // Wire module catalog cards
    body.querySelectorAll('[data-sf-mod]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const id=btn.dataset.sfMod
        selectedModId=id
        const m=MODULE_BY_ID.get(id)
        if(m)setStatus(`Selected ${m.name} (${m.cost} ⚡). Click an open socket to install or press [R] to rotate.`,'info')
        render()
      })
    })
    // Wire toolbar actions
    body.querySelector('#sfRotateBtn')?.addEventListener('click',()=>{
      rotation=(rotation+1)%4
      setStatus(`Rotated footprint to ${rotation*90}°.`,'info')
      render()
    })
    body.querySelector('#sfClearBtn')?.addEventListener('click',()=>{
      activeSlotObj().placements=[]
      setStatus('Cleared all hardware modules from motherboard.','info')
      notify()
      render()
    })
    body.querySelector('#sfResetBtn')?.addEventListener('click',()=>{
      activeSlotObj().placements=DEFAULT_LOADOUT_SLOTS[state.activeSlot].placements.map(p=>({...p}))
      setStatus(`Restored default ${activeSlotObj().name} configuration.`,'ok')
      notify()
      render()
    })
    // Wire installed chip quick-remove
    body.querySelectorAll('[data-sf-uninstall]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const id=btn.dataset.sfUninstall
        const slotObj=activeSlotObj()
        slotObj.placements=slotObj.placements.filter(p=>p.modId!==id)
        const m=MODULE_BY_ID.get(id)
        setStatus(`Removed ${m?.name||id} from motherboard.`,'info')
        notify()
        render()
      })
    })
    // Wire 10x7 board cells
    const boardEl=body.querySelector('#sfBoard')
    boardEl?.addEventListener('mouseleave',()=>{
      if(hoverCell){hoverCell=null;render()}
    })
    body.querySelectorAll('[data-sf-cell]').forEach(cellBtn=>{
      const [c,r]=cellBtn.dataset.sfCell.split(',').map(Number)
      cellBtn.addEventListener('mouseenter',()=>{
        if(!hoverCell||hoverCell.col!==c||hoverCell.row!==r){
          hoverCell={col:c,row:r}
          updateBoardPreview(boardEl,slot,installedIds,selectedMod)
        }
      })
      cellBtn.addEventListener('click',()=>{
        const removeId=cellBtn.dataset.sfRemove
        if(removeId){
          activeSlotObj().placements=activeSlotObj().placements.filter(p=>p.modId!==removeId)
          selectedModId=removeId
          const m=MODULE_BY_ID.get(removeId)
          setStatus(`Uninstalled ${m?.name||removeId}. Click another socket to relocate.`,'info')
          notify()
          render()
          return
        }
        const check=canPlaceModule(activeSlotObj().placements,selectedModId,c,r,rotation)
        if(!check.ok){
          setStatus(`Cannot install: ${check.reason}`,'err')
          render()
          return
        }
        activeSlotObj().placements.push({modId:selectedModId,col:c,row:r,rotation})
        const m=MODULE_BY_ID.get(selectedModId)
        setStatus(`Installed ${m?.name||selectedModId} (${m?.cost} ⚡).`,'ok')
        notify()
        render()
      })
    })
  }

  // Fast DOM-only hover footprint preview update without rebuilding innerHTML
  function updateBoardPreview(boardEl,slot,installedIds,selectedMod){
    if(!boardEl)return
    boardEl.querySelectorAll('.preview-ok,.preview-bad').forEach(el=>{
      el.classList.remove('preview-ok','preview-bad')
    })
    if(!hoverCell||!selectedMod||installedIds.has(selectedMod.id))return
    const check=canPlaceModule(slot.placements,selectedMod.id,hoverCell.col,hoverCell.row,rotation)
    const cls=check.ok?'preview-ok':'preview-bad'
    for(const [c,r] of getModuleCells(selectedMod.id,hoverCell.col,hoverCell.row,rotation)){
      if(c<0||c>=BOARD_COLS||r<0||r>=BOARD_ROWS)continue
      const target=boardEl.querySelector(`[data-sf-cell="${c},${r}"]`)
      if(target)target.classList.add(cls)
    }
  }

  function onKeyDown(e){
    if(!dialog?.open)return
    if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault()
      rotation=(rotation+1)%4
      clickSfx()
      setStatus(`Rotated footprint to ${rotation*90}°.`,'info')
      render()
    }
  }

  function open(){
    if(!dialog)return
    clickSfx()
    dialog.hidden=false
    render()
    if(!dialog.open&&typeof dialog.showModal==='function'){
      try{dialog.showModal()}catch{dialog.setAttribute('open','')}
    }else if(!dialog.open){
      dialog.setAttribute('open','')
    }
    window.addEventListener('keydown',onKeyDown)
    onOpenChange?.(true)
  }

  function close(){
    if(!dialog)return
    window.removeEventListener('keydown',onKeyDown)
    if(dialog.open&&typeof dialog.close==='function')dialog.close()
    else dialog.removeAttribute('open')
    dialog.hidden=true
    onOpenChange?.(false)
  }

  closeButton?.addEventListener('click',close)
  dialog?.addEventListener('cancel',e=>{e.preventDefault();close()})
  dialog?.addEventListener('click',e=>{if(e.target===dialog)close()})

  return {
    open,
    close,
    render,
    get isOpen(){return !!dialog?.open},
    get modifiers(){return liveMods},
    get activeSlot(){return state.activeSlot},
    get placements(){return activeSlotObj().placements},
    selectSlot(i){
      state.activeSlot=Math.max(0,Math.min(4,Number(i)||0))
      notify()
      if(dialog?.open)render()
    }
  }
}
