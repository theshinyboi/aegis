import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {newGamePage} from './game-page.mjs'

const executable=[process.env.STEEL_BROWSER,'/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const browser=await chromium.launch({headless:true,executablePath:executable,args:['--enable-webgl']})
const errors=[]
try{
  const page=await newGamePage(browser,{viewport:{width:1280,height:720}})
  await page.addInitScript(()=>{
    try{
      localStorage.setItem('aegis.settings.32',JSON.stringify({
        video:{preset:'low',resolution:50,shadows:0,aa:0,reflections:0,clouds:0,occlusion:false,bloom:false,adaptive:true,meter:false}
      }))
    }catch{}
  })
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',msg=>{
    const text=msg.text()
    if(msg.type()==='error'||/THREE\.WebGLProgram|Shader Error|GL_INVALID_|GL_OUT_OF_MEMORY/.test(text))
      errors.push(text.slice(0,320))
  })
  await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href+'#capture')
  await page.waitForFunction(()=>window.pilot!==undefined,null,{timeout:60000})
  await page.evaluate(()=>document.getElementById('start').click())
  await page.waitForFunction(()=>window.pilot?.state().mode==='play')

  const bossDamage=await page.evaluate(()=>{
    const p=window.pilot
    p.bosses.spawn('iron_monger',p.pos,p.state().yaw)
    const boss=p.bosses.current
    const center=boss.pos.clone().setY(boss.pos.y+boss.height*.5)
    const before=boss.hp
    p.damageAll(center,5,50,p.pos.clone().set(0,0,-1),'beam',true)
    return {before,after:p.bosses.current?.hp}
  })
  assert.equal(bossDamage.before-bossDamage.after,50,'one area impact must apply its boss damage once, not again through world destruction')

  const invasionDamage=await page.evaluate(()=>{
    const p=window.pilot
    p.invasion.start()
    const relay=p.invasion.towers[0]
    const center=relay.pos.clone().setY(relay.pos.y+relay.height*.5)
    const before=relay.hp
    p.damageAll(center,5,50,p.pos.clone().set(0,0,-1),'beam',false)
    const after=relay.hp
    p.invasion.reset()
    return {before,after}
  })
  assert(invasionDamage.after<invasionDamage.before,'non-destructive area damage must reach Invasion relays, not just free-roam patrols')

  await page.evaluate(()=>{
    const p=window.pilot
    p.bosses.clear()
    p.setSuit(36,false,true)
  })
  await page.keyboard.press('r')
  const reloadMessage=await page.locator('#status').textContent()
  assert.match(reloadMessage,/Already full/i,'pressing R with a full Rivals Nano Core should report that no reload is needed, not reset the flight')

  // Boss heavy slam & ranged attacks must hurt the player via actions.hurt without throwing TypeError (actions.externalDamage)
  const bossHitPlayer=await page.evaluate(()=>{
    const p=window.pilot
    p.setSuit(0,false,true)
    p.reset()
    p.setFly(true)
    p.pos.set(0,3.2,180)
    p.actions.incidents.start(p.pos,p.state().yaw)
    const b=p.bosses.spawn('iron_monger',p.pos,p.state().yaw)
    b.pos.set(p.pos.x,0.03,p.pos.z-5.5)
    b.attackCD=0
    const hpBefore=p.state().combat.hp
    for(let i=0;i<36;i++)p.step(1/30)
    return {hpBefore,hpAfter:p.state().combat.hp,bossActive:p.bosses.active}
  })
  assert(bossHitPlayer.hpAfter<bossHitPlayer.hpBefore,'boss heavy attack must deal real damage to player without throwing TypeError')

  // Rescue escort drones & Mark 50 punches/nanoblades must damage active bosses
  const nonRivalsBossDmg=await page.evaluate(()=>{
    const p=window.pilot
    p.setSuit(32,false,true) // Rescue
    p.pos.set(0,8,180)
    p.actions.incidents.start(p.pos,0)
    const b=p.bosses.spawn('whiplash',p.pos,0)
    b.pos.set(0,8,168)
    const before=b.hp
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit0'}))
    for(let i=0;i<30;i++)p.step(1/30)
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'Digit0'}))
    p.actions.clear()
    return {before,after:p.bosses.current?.hp??0}
  })
  assert(nonRivalsBossDmg.after<nonRivalsBossDmg.before,'Rescue escort drones must deal damage to active bosses')

  // Hold [1] Unibeam Overdrive must not collide with Tap [1] Core Burst animation
  const unibeamHold=await page.evaluate(()=>{
    const p=window.pilot
    p.bosses.clear()
    p.setSuit(0,false,true)
    p.reset()
    p.setFly(true)
    p.pos.set(0,190,180)
    p.look(0,.45)
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit1'}))
    for(let i=0;i<8;i++)p.step(1/25) // 0.32s hold
    const holding={
      overdrive:p.atmosphere.unibeamOverdrive,
      action:p.state().combat.action
    }
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'Digit1'}))
    return holding
  })
  assert.equal(unibeamHold.overdrive,true,'holding Digit1 for 0.3s must engage Unibeam Overdrive')
  assert.notEqual(unibeamHold.action,'chest','holding Digit1 for Unibeam Overdrive must not simultaneously lock pilot into chest Core Burst')

  // City Patrol must not count as peaceful free-roam for periodic emergency boss beacons
  const patrolNoAlert=await page.evaluate(()=>{
    const p=window.pilot
    p.jarvisVoice.clearAlert()
    document.getElementById('patrol').click()
    for(let i=0;i<8;i++)p.step(.2)
    // Even if 60s elapse during active patrol incidents, jarvisVoice receives freeRoam:false
    for(let i=0;i<60;i++)p.jarvisVoice.update({dt:1,time:100+i,kit:{title:'Mark III'},pos:p.pos,hp:100,freeRoam:!p.actions.incidents.active})
    return {patrolActive:p.actions.incidents.active,hasAlert:!!p.jarvisVoice.activeAlert}
  })
  assert.equal(patrolNoAlert.patrolActive,true)
  assert.equal(patrolNoAlert.hasAlert,false,'City Patrol must not auto-dispatch free-roam emergency boss beacons')

  // Render all 4 enemy-rigged bosses, custom GLSL VFX shaders, Marvel Rivals Overdrive nanotech, Legion, Prehensile & Beacon in live WebGL2
  const webglOverhaul=await page.evaluate(()=>{
    const p=window.pilot
    p.actions.clear()
    p.setSuit(36,false,true) // Marvel Rivals Iron Man
    p.reset()
    p.setFly(true)
    p.pos.set(0,185,180)
    p.look(0,.35)
    p.actions.incidents.start(p.pos,0)
    p.step(1/30)
    const countVisibleRivals=()=>{
      let n=0
      p.hero.root.traverse(o=>{
        if(o.visible&&/^Marvel Rivals (overdrive wing|nano emitter|missile pod)/.test(o.name))n++
      })
      return n
    }
    const baseAddons=countVisibleRivals()
    p.rivals.triggerOverdrive()
    for(let i=0;i<6;i++)p.step(1/20)
    const overdriveAddons=countVisibleRivals()
    p.rivals.triggerMicroMissiles(true)
    p.rivals.triggerUltimate()
    for(let i=0;i<14;i++)p.step(1/20)

    const bossIds=['iron_monger','whiplash','hammer_drones','crimson_dynamo']
    let skinnedCount=0
    for(const id of bossIds){
      const b=p.bosses.spawn(id,p.pos,0)
      if(id==='crimson_dynamo'){
        p.bosses.hurtBoss(b.maxHp*.55) // trigger Phase II EM barrier shader
        b.telegraphTimer=.5 // trigger slam telegraph shader
      }
      let hasSkin=false
      b.rig.group.traverse(o=>{if(o.isSkinnedMesh)hasSkin=true})
      if(hasSkin)skinnedCount++
      p.step(1/30)
    }

    // Atmosphere Mach collar & re-entry plasma shaders + Beacon + Prehensile
    p.setSuit(0,false,true)
    p.setFly(true)
    p.pos.set(0,260,180)
    p.vel.set(0,-72,-40)
    p.jarvisVoice.dispatchAlert(p.pos,{title:'Mark III'})
    p.step(1/30)
    p.jarvisVoice.clearAlert()
    p.bosses.clear()
    p.actions.clear()

    p.pos.set(0,6,180);p.vel.set(0,0,0)
    p.prehensile.stepOut({suit:0,pos:p.pos,vel:p.vel,yaw:0})
    p.step(1/30)
    p.prehensile.callArmor(p.pos,0)
    p.step(1/30)
    p.prehensile.reset()
    return {baseAddons,overdriveAddons,skinnedCount}
  })
  assert.equal(webglOverhaul.baseAddons,0,'Marvel Rivals base armor must hide external overdrive/pod attachments in browser')
  assert(webglOverhaul.overdriveAddons>=4,'Marvel Rivals Armor Overdrive must deploy nanotech wings, pods, and forearm accelerators in browser')
  assert.equal(webglOverhaul.skinnedCount,4,'all 4 bosses must render real SkinnedMesh enemy rigs in browser')

  // Open-world civilian Tony Stark camera must orbit smoothly around Tony just by moving the mouse (no click / no pointer lock)
  const tonyCameraLook=await page.evaluate(()=>{
    const p=window.pilot
    p.actions.clear()
    p.setSuit(0,false,true)
    p.reset()
    p.pos.set(0,6,180);p.vel.set(0,0,0);p.look(0,0)
    p.step(1/30)
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX',ctrlKey:true}))
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyX',ctrlKey:true}))
    p.step(1/30)
    const yawBefore=p.state().yaw,pitchBefore=p.state().pitch
    const camBefore=p.view.camera.position.clone()
    // Move mouse ~90 degrees horizontally + upward vertically without mousedown or pointer lock
    window.dispatchEvent(new MouseEvent('mousemove',{clientX:640,clientY:360}))
    for(const [cx,cy] of [[500,325],[360,290],[220,255],[80,220]]){
      window.dispatchEvent(new MouseEvent('mousemove',{clientX:cx,clientY:cy}))
    }
    for(let i=0;i<6;i++)p.step(1/30)
    const yawAfter=p.state().yaw,pitchAfter=p.state().pitch
    const cam=p.view.camera
    const camFwd=p.pos.clone().set(0,0,-1).applyQuaternion(cam.quaternion).normalize()
    const toTony=p.pos.clone().setY(p.pos.y+1.46).sub(cam.position).normalize()
    const framingDot=camFwd.dot(toTony)
    const orbitMoved=cam.position.distanceTo(camBefore)
    // Walk forward with W and verify Tony walks along the new mouse-looked heading
    const walkStart=p.pos.clone()
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))
    for(let i=0;i<8;i++)p.step(1/30)
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
    const walkDx=Math.abs(p.pos.x-walkStart.x)
    p.prehensile.reset()
    return {yawDelta:yawAfter-yawBefore,pitchDelta:pitchAfter-pitchBefore,framingDot,orbitMoved,walkDx}
  })
  assert(Math.abs(tonyCameraLook.yawDelta)>1.0,'moving the mouse without clicking must freely rotate open-world Tony Stark camera yaw')
  assert(tonyCameraLook.pitchDelta>.25,'moving the mouse vertically without clicking must tilt open-world Tony Stark camera pitch')
  assert(tonyCameraLook.orbitMoved>2.2,'camera position must orbit around Tony Stark when looking around, not stay frozen in place')
  assert(tonyCameraLook.framingDot>.96,`open-world Tony Stark must remain framed in front of the camera after ~90° mouse rotation (got dot=${tonyCameraLook.framingDot.toFixed(3)})`)
  assert(tonyCameraLook.walkDx>.35,'WASD walking must follow Tony Stark new mouse-looked camera direction')

  assert.deepEqual(errors,[])
  console.log('PASS feature integration regressions',{bossDamage,reloadMessage,bossHitPlayer,nonRivalsBossDmg,unibeamHold,webglOverhaul,tonyCameraLook})
}finally{
  await browser.close()
}
