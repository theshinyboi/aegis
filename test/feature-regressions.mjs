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
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto(pathToFileURL(resolve('test/diagnostics.html')).href)
  await page.waitForSelector('body[data-mode=home] #start:enabled',{timeout:60000})
  await page.click('#start')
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
    return {before,after:relay.hp}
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
  assert.deepEqual(errors,[])
  console.log('PASS feature integration regressions',{bossDamage,reloadMessage})
}finally{
  await browser.close()
}
