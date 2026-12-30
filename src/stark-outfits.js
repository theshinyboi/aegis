// Playable Tony Stark civilian outfit catalog (Hall of Armor & Open-City Prehensile mode).
// Pure data + deterministic selection/storage helpers so outfits stay synced across
// Hall of Armor (src/hall.js) and open-city civilian Tony Stark (src/prehensile.js).

export const TONY_OUTFIT_STORAGE_KEY='aegis.tonyOutfit.v1'

export const TONY_OUTFITS=[
  {
    id:'stark_executive',
    name:'Tony Stark · Stealth Track Suit',
    shortName:'Stealth Suit',
    era:'Infinity War',
    summary:'Infinity War stealth track suit GLB with glowing Mark 50 Arc Reactor & 8 baked animations',
    hairStyle:0,
    wardrobeStyle:0,
    glasses:true,
    glassesLens:0x2b3d54,
    glassesRim:0x232830,
    glassesTint:false,
    look:1.2,
    coat:0x1b222f,
    upperArm:0x1b222f,
    forearm:0x1b222f,
    pants:0x1d2330,
    shoes:0x17181f,
    accent:0x111620,
    bag:0x1c222e,
    skin:0xd9a17f,
    handColor:null,
    hair:0x1a1412,
    arcShape:'circle',
    arcScale:1,
    arcVisible:true,
    arcColor:0x84f3ff,
    accessories:[],
    isTonyClaudeGlb:true
  },
  {
    id:'avengers_sabbath',
    name:'Avengers · Rock Tee',
    shortName:'Avengers Tee',
    era:'Avengers (2012)',
    summary:'Vintage graphic tee, bare forearms & Mk VII wrist bracelets',
    hairStyle:0,
    wardrobeStyle:9,
    glasses:true,
    glassesLens:0x9c5520,
    glassesRim:0x3c2d22,
    glassesTint:true,
    look:4.0,
    coat:0x1c1e24,
    upperArm:0x1c1e24,
    forearm:0xd9a17f,
    pants:0x263854,
    shoes:0x1b1d24,
    accent:0x191b20,
    bag:0x1c222e,
    skin:0xd9a17f,
    handColor:null,
    hair:0x1a1412,
    arcShape:'triangle',
    arcScale:1.05,
    arcVisible:true,
    arcColor:0x7ff5ff,
    accessories:['sabbathGraphic','shortSleeves','mk7Bracelets']
  },
  {
    id:'avengers_blazer',
    name:'Avengers · Stark Blazer',
    shortName:'Avengers Blazer',
    era:'Avengers (2012)',
    summary:'Open charcoal blazer over dark tee, amber aviators & Mk VII cuffs',
    hairStyle:0,
    wardrobeStyle:9,
    glasses:true,
    glassesLens:0xa65a22,
    glassesRim:0x3c2e24,
    glassesTint:true,
    look:4.0,
    coat:0x2b313d,
    upperArm:0x2b313d,
    forearm:0x2b313d,
    pants:0x1d212a,
    shoes:0x16161b,
    accent:0x15181e,
    bag:0x1c222e,
    skin:0xd9a17f,
    handColor:null,
    hair:0x1a1412,
    arcShape:'triangle',
    arcScale:.96,
    arcVisible:true,
    arcColor:0x80f6ff,
    accessories:['openBlazer','mk7Bracelets']
  },
  {
    id:'im3_malibu',
    name:'IM3 · Malibu Workshop',
    shortName:'IM3 Workshop',
    era:'Iron Man 3 (2013)',
    summary:'Heather charcoal henley, rolled sleeves & Mk 42 forearm implants',
    hairStyle:0,
    wardrobeStyle:9,
    glasses:false,
    glassesLens:0x2b3d54,
    glassesRim:0x232830,
    glassesTint:false,
    look:4.0,
    coat:0x3f4652,
    upperArm:0x3f4652,
    forearm:0xd9a17f,
    pants:0x2c405c,
    shoes:0x523622,
    accent:0x2a303a,
    bag:0x2a303a,
    skin:0xd9a17f,
    handColor:null,
    hair:0x1a1412,
    arcShape:'circle',
    arcScale:1.04,
    arcVisible:true,
    arcColor:0x78f3ff,
    accessories:['henleyPlacket','rolledCuffs','mk42Implants','workshopBelt']
  },
  {
    id:'im3_mechanic',
    name:'IM3 · Mechanic Thermal',
    shortName:'IM3 Mechanic',
    era:'Iron Man 3 (2013)',
    summary:'Charcoal thermal crewneck with gas-mask print, glowing Arc Reactor, pushed-up sleeves & twin cuffs',
    hairStyle:0,
    wardrobeStyle:9,
    glasses:false,
    glassesLens:0x2b3d54,
    glassesRim:0x232830,
    glassesTint:false,
    look:4.0,
    coat:0x232020,
    upperArm:0x232020,
    forearm:0xd39877,
    pants:0x1d1e22,
    shoes:0x15161a,
    accent:0xb99b5d,
    bag:0x1d1e22,
    skin:0xd39877,
    handColor:null,
    hair:0x241a15,
    arcShape:'circle',
    arcScale:1.04,
    arcVisible:true,
    arcColor:0x6ae6ff,
    accessories:['mechanicThermal'],
    isMechanicModel:true
  },
  {
    id:'im3_tennessee',
    name:'IM3 · Tennessee Parka',
    shortName:'IM3 Snow Parka',
    era:'Iron Man 3 (2013)',
    summary:'Insulated Rose Hill navy snow parka, fur collar & winter gloves',
    hairStyle:0,
    wardrobeStyle:1,
    glasses:true,
    glassesLens:0x4b647d,
    glassesRim:0x252b34,
    glassesTint:true,
    look:4.0,
    coat:0x23354a,
    upperArm:0x23354a,
    forearm:0x1e2e41,
    pants:0x2b323d,
    shoes:0x63442a,
    accent:0x1b2636,
    bag:0x23354a,
    skin:0xd9a17f,
    handColor:0x1d2129,
    hair:0x1a1412,
    arcShape:'circle',
    arcScale:.76,
    arcVisible:true,
    arcColor:0x6fe8ff,
    accessories:['parkaTrim']
  },
  {
    id:'im3_mansion',
    name:'IM3 · Mansion Tactical',
    shortName:'IM3 Tactical',
    era:'Iron Man 3 (2013)',
    summary:'DIY infiltration thermal, chest harness & improvised repulsor glove',
    hairStyle:0,
    wardrobeStyle:9,
    glasses:false,
    glassesLens:0x2b3d54,
    glassesRim:0x232830,
    glassesTint:false,
    look:4.0,
    coat:0x252930,
    upperArm:0x252930,
    forearm:0x252930,
    pants:0x22262d,
    shoes:0x1a1c22,
    accent:0x181a20,
    bag:0x181a20,
    skin:0xd9a17f,
    handColor:0x21242b,
    hair:0x1a1412,
    arcShape:'circle',
    arcScale:1,
    arcVisible:true,
    arcColor:0x84f3ff,
    accessories:['tacticalRig','diyGauntlet']
  },
  {
    id:'all_new_outfit',
    name:'all new outfit',
    shortName:'all new outfit',
    era:'Custom GLB',
    summary:'High-detail Tony Stark suit GLB with articulated walk, sprint & beckon animations',
    hairStyle:0,
    wardrobeStyle:0,
    glasses:false,
    glassesLens:0x2b3d54,
    glassesRim:0x232830,
    glassesTint:false,
    look:1.2,
    coat:0x1b222f,
    upperArm:0x1b222f,
    forearm:0x1b222f,
    pants:0x1d2330,
    shoes:0x17181f,
    accent:0x111620,
    bag:0x1c222e,
    skin:0xd9a17f,
    handColor:null,
    hair:0x1a1412,
    arcShape:'circle',
    arcScale:1,
    arcVisible:false,
    arcColor:0x84f3ff,
    accessories:[],
    isGlbOutfit:true,
    isTonyClaudeGlb:true
  }
]

const outfitMap=new Map(TONY_OUTFITS.map(o=>[o.id,o]))

export function resolveTonyOutfit(idOrIndex){
  if(typeof idOrIndex==='number'&&Number.isFinite(idOrIndex)){
    const len=TONY_OUTFITS.length
    return TONY_OUTFITS[((Math.trunc(idOrIndex)%len)+len)%len]
  }
  if(typeof idOrIndex==='string'&&outfitMap.has(idOrIndex)){
    return outfitMap.get(idOrIndex)
  }
  return TONY_OUTFITS[0]
}

export function cycleTonyOutfit(currentId,delta=1){
  const cur=resolveTonyOutfit(currentId)
  const idx=TONY_OUTFITS.findIndex(o=>o.id===cur.id)
  const len=TONY_OUTFITS.length
  return TONY_OUTFITS[(((idx+delta)%len)+len)%len]
}

export function loadTonyOutfitId(storage){
  try{
    const store=storage??(typeof localStorage!=='undefined'?localStorage:null)
    const saved=store?.getItem?.(TONY_OUTFIT_STORAGE_KEY)
    return resolveTonyOutfit(saved).id
  }catch{
    return TONY_OUTFITS[0].id
  }
}

export function saveTonyOutfitId(id,storage){
  const resolved=resolveTonyOutfit(id)
  try{
    const store=storage??(typeof localStorage!=='undefined'?localStorage:null)
    store?.setItem?.(TONY_OUTFIT_STORAGE_KEY,resolved.id)
  }catch{}
  return resolved.id
}
