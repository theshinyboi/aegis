// Pure zero-dependency Model 51 skin & morph-mode metadata shared by hero.js,
// gear30.js, Motion Lab, Sky Relay starter kit, and the full Model 51 combat system.

export const MODEL51_SKIN_STORAGE_KEY='aegis.model51.skin'

// 12-slot finishes aligned with hero.js armorMaterial():
// [rubber, dark, shell, edge, accent, ceramic, vent, strip, light, brass, gold, alloy]
export const MODEL51_SKINS=[
  {
    id:'classic',
    name:'Classic Prime',
    short:'CLASSIC',
    subtitle:'Original Model-Prime scarlet, champagne gold & Chronovium cyan',
    swatch:['#c91e28','#f0c154','#5cf2ff'],
    palette:[0x090b12,0x1d222c,0xc91e28,0xf0c154,0xffdc7a,0x691019,0x060911,0x5cf2ff,0xf3ffff,0xd49d3b,0xffe89e,0x60492b],
    gearColors:{shell:0xc91e28,trim:0xf2c45a,carbon:0x1b2029,energy:0x5cf2ff,emissive:0x1fb8e8}
  },
  {
    id:'hex_obsidian',
    name:'Hex-Prime Obsidian',
    short:'OBSIDIAN',
    subtitle:'Stealth carbon plating, crimson hex seams & plasma mint reactor',
    swatch:['#191d26','#df3b4e','#46ffcb'],
    palette:[0x050609,0x141821,0x1b202b,0xd4384a,0xff566a,0x0d1018,0x030407,0x46ffcb,0xe6fff8,0x8e2736,0x46ffcb,0x2a3140],
    gearColors:{shell:0x1b202b,trim:0xd4384a,carbon:0x0c0f15,energy:0x46ffcb,emissive:0x14d49e}
  },
  {
    id:'samurai_crimson',
    name:'Samurai Oni-Prime',
    short:'SAMURAI',
    subtitle:'Imperial scarlet lacquer, midnight ink plates & forged gold crests',
    swatch:['#a6111c','#ffd166','#5bffa6'],
    palette:[0x08070b,0x181a24,0xa6111c,0xffd166,0xffe89e,0x161822,0x050508,0x5bffa6,0xf2fff8,0xc98b2c,0xffdd78,0x543e20],
    gearColors:{shell:0xa6111c,trim:0xffd166,carbon:0x141620,energy:0x5bffa6,emissive:0x22cc74}
  },
  {
    id:'chrono_spectre',
    name:'Chrono-Spectre',
    short:'SPECTRE',
    subtitle:'Arctic pearl titanium, cosmic indigo core & ultraviolet prisms',
    swatch:['#e6eef8','#7c8aff','#9cf6ff'],
    palette:[0x0b0d1a,0x1f2540,0xe6eef8,0x8aa2ff,0xc2d1ff,0x333c66,0x070812,0x9cf6ff,0xf7feff,0x6778c7,0xb8f4ff,0x57679e],
    gearColors:{shell:0xe6eef8,trim:0x8aa2ff,carbon:0x1f2540,energy:0x9cf6ff,emissive:0x5c7eff}
  }
]

export const MODEL51_MODES={
  assault:{
    id:'assault',
    label:'ASSAULT',
    short:'ASSAULT',
    lmb:'TRI-PULSE',
    rmb:'HEX-BEAM',
    colorHex:'#5cf2ff',
    hex:0x5cf2ff,
    desc:'Tri-Repulsor scatter & Prismatic Hex-Beam'
  },
  samurai:{
    id:'samurai',
    label:'SAMURAI',
    short:'SAMURAI',
    lmb:'KATANA WAVE',
    rmb:'ZERO VORTEX',
    colorHex:'#ffd166',
    hex:0xffd166,
    desc:'Twin Katana plasma waves & 360° Zero-Point Vortex'
  },
  stealth:{
    id:'stealth',
    label:'STEALTH',
    short:'STEALTH',
    lmb:'RAIL DART',
    rmb:'EMP LANCE',
    colorHex:'#a68cff',
    hex:0xa68cff,
    desc:'High-velocity Rail-Dart & Cloak-triggering EMP Lance'
  }
}

export const MODEL51_MODE_ORDER=['assault','samurai','stealth']

export const MODEL51_BLOCKED_KEYS=new Set([
  'Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit0',
  'KeyX','KeyI'
])

export function getModel51Skin(id){
  return MODEL51_SKINS.find(s=>s.id===id)||MODEL51_SKINS[0]
}

export function cycleModel51Skin(currentId,dir=1){
  const idx=Math.max(0,MODEL51_SKINS.findIndex(s=>s.id===currentId))
  const next=(idx+(dir>=0?1:-1)+MODEL51_SKINS.length)%MODEL51_SKINS.length
  return MODEL51_SKINS[next]
}

export function readModel51Skin(storage=globalThis?.localStorage){
  try{
    const saved=storage?.getItem?.(MODEL51_SKIN_STORAGE_KEY)
    if(saved&&MODEL51_SKINS.some(s=>s.id===saved))return saved
  }catch{}
  return MODEL51_SKINS[0].id
}

export function saveModel51Skin(id,storage=globalThis?.localStorage){
  const valid=getModel51Skin(id).id
  try{storage?.setItem?.(MODEL51_SKIN_STORAGE_KEY,valid)}catch{}
  return valid
}

export const MODEL51_MODE_SKIN=Object.freeze({
  assault:'classic',
  samurai:'samurai_crimson',
  stealth:'hex_obsidian'
})

export function getModel51SkinForMode(modeId){
  return MODEL51_MODE_SKIN[modeId]||MODEL51_MODE_SKIN.assault
}

export function getModel51Mode(id){
  return MODEL51_MODES[id]||MODEL51_MODES.assault
}

export function nextModel51Mode(currentId,dir=1){
  const idx=Math.max(0,MODEL51_MODE_ORDER.indexOf(currentId))
  const next=(idx+(dir>=0?1:-1)+MODEL51_MODE_ORDER.length)%MODEL51_MODE_ORDER.length
  return MODEL51_MODE_ORDER[next]
}
