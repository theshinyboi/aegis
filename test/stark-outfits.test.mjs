import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {
  TONY_OUTFITS,
  TONY_OUTFIT_STORAGE_KEY,
  resolveTonyOutfit,
  cycleTonyOutfit,
  loadTonyOutfitId,
  saveTonyOutfitId
} from '../src/stark-outfits.js'
import {createTonyNpc,createHall} from '../src/hall.js'
import {createPrehensileSuit} from '../src/prehensile.js'
import {suits,finishes} from '../src/suits.js'

function makeMemoryStorage(){
  const map=new Map()
  return {
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:(k,v)=>{map.set(k,String(v))}
  }
}

test('TONY_OUTFITS catalog covers Avengers 1 and Iron Man 3 outfits with unique IDs',()=>{
  assert(TONY_OUTFITS.length>=6,'expected at least 6 Tony Stark outfits')
  const ids=new Set(TONY_OUTFITS.map(o=>o.id))
  assert.equal(ids.size,TONY_OUTFITS.length,'outfit IDs must be unique')
  assert(ids.has('stark_executive'))
  assert(ids.has('avengers_sabbath'))
  assert(ids.has('avengers_blazer'))
  assert(ids.has('im3_malibu'))
  assert(ids.has('im3_mechanic'))
  assert(ids.has('im3_tennessee'))
  assert(ids.has('im3_mansion'))
  assert.equal(resolveTonyOutfit('avengers_sabbath').arcShape,'triangle')
  assert.equal(resolveTonyOutfit('im3_malibu').arcShape,'circle')
  assert.equal(resolveTonyOutfit('im3_mechanic').isMechanicModel,true)
})

test('resolveTonyOutfit, cycleTonyOutfit and storage helpers wrap and fall back safely',()=>{
  assert.equal(resolveTonyOutfit('nonexistent').id,'stark_executive')
  assert.equal(resolveTonyOutfit(-1).id,TONY_OUTFITS[TONY_OUTFITS.length-1].id)
  const second=cycleTonyOutfit('stark_executive',1)
  assert.equal(second.id,TONY_OUTFITS[1].id)
  const wrappedBack=cycleTonyOutfit('stark_executive',-1)
  assert.equal(wrappedBack.id,TONY_OUTFITS[TONY_OUTFITS.length-1].id)

  const store=makeMemoryStorage()
  assert.equal(loadTonyOutfitId(store),'stark_executive')
  assert.equal(saveTonyOutfitId('im3_tennessee',store),'im3_tennessee')
  assert.equal(store.getItem(TONY_OUTFIT_STORAGE_KEY),'im3_tennessee')
  assert.equal(loadTonyOutfitId(store),'im3_tennessee')
})

test('createTonyNpc switches 3D accessories and Arc Reactor shapes per outfit',()=>{
  const scene=new Scene()
  const tony=createTonyNpc(scene,'stark_executive')
  const circleArc=tony.group.getObjectByName('Tony · Circle Arc Reactor')
  const triArc=tony.group.getObjectByName('Tony · Triangle Arc Reactor')
  const sabbath=tony.group.getObjectByName('Tony · Outfit sabbathGraphic')
  const blazer=tony.group.getObjectByName('Tony · Outfit openBlazer')
  const henley=tony.group.getObjectByName('Tony · Outfit henleyPlacket')
  const parka=tony.group.getObjectByName('Tony · Outfit parkaTrim')
  const tac=tony.group.getObjectByName('Tony · Outfit tacticalRig')
  const mk7=tony.group.getObjectByName('Tony · MkVII Bracelet 1')
  const mk42=tony.group.getObjectByName('Tony · Mk42 Forearm Implants')
  const diy=tony.group.getObjectByName('Tony · IM3 DIY Repulsor Gauntlet')
  const aviators=tony.group.getObjectByName('Tony · Tinted Aviators')
  const mechModel=tony.group.getObjectByName('Tony · IM3 Mechanic Model')
  const mechArc=tony.group.getObjectByName('Tony · Mechanic Arc Reactor')
  const humanRig=tony.group.getObjectByName('Tony · Sculpted Human Rig')

  assert.equal(circleArc.visible,true)
  assert.equal(triArc.visible,false)
  assert.equal(sabbath.visible,false)
  assert.equal(mechModel.visible,false)

  tony.setOutfit('avengers_sabbath')
  assert.equal(tony.outfit.id,'avengers_sabbath')
  assert.equal(triArc.visible,true,'Avengers 1 rock tee should show triangular Arc Reactor')
  assert.equal(circleArc.visible,false)
  assert.equal(sabbath.visible,true,'Avengers 1 rock tee graphic should be visible')
  assert.equal(mk7.visible,true,'Avengers 1 rock tee should show Mark VII wrist bracelets')
  assert.equal(aviators.visible,true,'Avengers 1 rock tee should show tinted aviators')
  assert.equal(parka.visible,false)

  tony.setOutfit('avengers_blazer')
  assert.equal(triArc.visible,true)
  assert.equal(blazer.visible,true)
  assert.equal(mk7.visible,true)
  assert.equal(sabbath.visible,false)

  tony.setOutfit('im3_malibu')
  assert.equal(circleArc.visible,true)
  assert.equal(triArc.visible,false)
  assert.equal(henley.visible,true)
  assert.equal(mk42.visible,true)
  assert.equal(aviators.visible,false)

  tony.setOutfit('im3_mechanic')
  assert.equal(tony.outfit.id,'im3_mechanic')
  assert.equal(mechModel.visible,true,'IM3 Mechanic should display its dedicated sculpted model')
  assert.equal(mechArc.visible,true,'IM3 Mechanic should display its segmented glowing Arc Reactor')
  assert.equal(humanRig.visible,false,'IM3 Mechanic should hide the base Tony human rig')

  tony.setOutfit('im3_tennessee')
  assert.equal(mechModel.visible,false)
  assert.equal(humanRig.visible,true)
  assert.equal(parka.visible,true)
  assert.equal(henley.visible,false)

  tony.setOutfit('im3_mansion')
  assert.equal(tac.visible,true)
  assert.equal(diy.visible,true)
  assert.equal(parka.visible,false)
})

test('Hall of Armor and Open-City Prehensile Tony support outfit switching and KeyC cycling',()=>{
  const listeners=new Map()
  const prevWin=globalThis.window
  globalThis.window={
    addEventListener(type,fn){listeners.set(type,fn)},
    removeEventListener(type){listeners.delete(type)}
  }
  let syncedId=null
  const hall=createHall({
    suits,finishes,
    onEquip(){},onLaunch(){},onExit(){},
    onOutfitChange:o=>{syncedId=o.id}
  })
  try{
    hall.enter(0)
    hall.setOutfit('avengers_sabbath',{persist:false})
    assert.equal(hall.outfit.id,'avengers_sabbath')
    assert.equal(hall.stats().outfit,'avengers_sabbath')
    assert.equal(syncedId,'avengers_sabbath')

    // KeyC cycles to the next outfit (avengers_blazer)
    listeners.get('keydown')?.({code:'KeyC',shiftKey:false,repeat:false,preventDefault(){},stopImmediatePropagation(){}})
    assert.equal(hall.outfit.id,'avengers_blazer')

    // Stepping into armor and picking an outfit steps back out so Tony is visible in the outfit
    hall.triggerSuitUp(0)
    assert.equal(hall.wearingSuit,true)
    hall.setOutfit('im3_malibu',{persist:false})
    assert.equal(hall.wearingSuit,false)
    assert.equal(hall.outfit.id,'im3_malibu')
  }finally{
    hall.exit()
    hall.dispose()
    if(prevWin===undefined)delete globalThis.window
    else globalThis.window=prevWin
  }

  const prehensile=createPrehensileSuit(new Scene(),{
    suits,finishes,land:{ground:()=>0},trace:()=>null
  })
  const pos=new Vector3(0,0,0),vel=new Vector3()
  prehensile.stepOut({suit:0,pos,vel,yaw:0})
  prehensile.setOutfit('im3_mansion',{persist:false,silent:true})
  assert.equal(prehensile.outfit.id,'im3_mansion')
  assert.equal(prehensile.stats().outfit,'im3_mansion')
  prehensile.cycleOutfit(1)
  assert.equal(prehensile.outfit.id,'all_new_outfit')
  prehensile.cycleOutfit(1)
  assert.equal(prehensile.outfit.id,'stark_executive')
  prehensile.reset()
})
