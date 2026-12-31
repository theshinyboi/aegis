// Playable Tony Stark civilian outfit catalog (Hall of Armor, Stark Tower & Open-City Prehensile mode).
// Unified on the canonical Claude Stealth Track Suit GLB (aegis_tony_claude.glb) with glowing Mark 50 Arc Reactor.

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

export function cycleTonyOutfit(){
  return TONY_OUTFITS[0]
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
