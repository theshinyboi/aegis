// Plays the Stark additions in the real game: combat sim waves, Veronica and
// gantry cooldowns, knockouts, the Hall of Armor and the touch weapon bank.
import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const exe=[process.env.STEEL_BROWSER,'/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const url=pathToFileURL(resolve(process.env.AEGIS_TEST_PAGE||'test/diagnostics.html')).href+'#capture'
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const failed=[],errors=[]
async function open(options){
  const page=await browser.newPage(options)
  page.setDefaultTimeout(60000)
  await page.addInitScript(()=>{
    window.lockRequests=0
    Object.defineProperty(Element.prototype,'requestPointerLock',{value(){window.lockRequests++}})
  })
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(()=>window.pilot!==undefined)
  await page.evaluate(()=>{
    window.tick=(n=1,t=1/30)=>{for(let i=0;i<n;i++)pilot.step(t)}
    window.home=()=>{pilot.reset();pilot.pause();pilot.menu();tick(1)}
    window.suitNamed=title=>{
      for(let i=0;i<36;i++){pilot.setSuit(i);if(document.getElementById('suitName').textContent===title.toUpperCase())return i}
      throw Error('No suit '+title)
    }
    window.label=id=>document.getElementById(id).lastElementChild.textContent
    window.key=(code,extra={})=>{
      dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true,...extra}))
      dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true,cancelable:true,...extra}))
    }
  })
  return page
}
async function check(name,run,target=page){
  try{await target.evaluate(()=>{if(pilot.hall.active)pilot.hall.exit();else home()});await run();console.log('ok  ',name)}
  catch(e){failed.push(name);console.log('FAIL',name,'\n     ',String(e.message).split('\n').slice(0,12).join('\n      '))}
}
const page=await open({viewport:{width:1280,height:720}})
try{

  await check('combat sim waves escalate to match their titles',async()=>{
    const waves=await page.evaluate(()=>{
      document.getElementById('arena').click();tick(3)
      const out=[]
      for(let wave=1;wave<=6;wave++){
        const s=pilot.actions.incidents.stats()
        out.push({wave:pilot.arena.stats().wave,event:s.event,roles:s.enemies.map(e=>e.type).sort()})
        for(let i=0;i<400&&pilot.arena.stats().wave===wave;i++){
          pilot.actions.heal(100)
          for(const e of pilot.actions.incidents.stats().enemies)
            pilot.actions.incidents.area(pilot.pos.clone().fromArray(e.pos),2,5000,pilot.pos.clone().set(0,0,1),'slam')
          tick(1)
        }
      }
      return out
    })
    console.log('     ',JSON.stringify(waves))
    assert.deepEqual(waves.map(w=>w.wave),[1,2,3,4,5,6])
    assert.deepEqual(waves[0].roles,['enforcer','raider','raider'])
    for(const w of [waves[2],waves[3]])assert.ok(w.roles.filter(r=>r==='enforcer').length>=2,'wave '+w.wave+' is an elite squadron')
    assert.ok(waves[4].roles.includes('warden'),'wave 5 is a boss siege')
  })

  await check('a boss wave stays a boss wave after contact is lost',async()=>{
    const events=await page.evaluate(()=>{
      const inc=pilot.actions.incidents,far=pilot.pos.clone(),out=[]
      document.getElementById('patrol').click();tick(3)
      for(let i=0;i<6;i++){
        inc.start(pilot.pos,0,'hunt');out.push(inc.stats().event)
        far.copy(pilot.pos);far.x+=400
        for(let k=0;k<100;k++)inc.update(1/30,far,0,false)
        for(let k=0;k<140;k++)inc.update(1/30,pilot.pos,0,false)
        out.push(inc.stats().event)
      }
      return out
    })
    assert.deepEqual(events,Array(12).fill('hunt'))
  })

  await check('ejecting from the Hulkbuster keeps the Veronica cooldown',async()=>{
    const r=await page.evaluate(()=>{
      const mk=suitNamed('Mark 47');pilot.play();tick(3)
      key('Enter');tick(2)
      const dropped=pilot.state().suit
      key('Enter',{shiftKey:true});tick(2)
      const ejected=pilot.state().suit,cooldown=label('dispSkill')
      key('Enter');tick(2)
      return {mk,dropped,ejected,cooldown,again:pilot.state().suit}
    })
    assert.notEqual(r.dropped,r.mk);assert.equal(r.ejected,r.mk)
    assert.ok(parseFloat(r.cooldown)>12,'shown cooldown: '+r.cooldown)
    assert.equal(r.again,r.mk,'second drop must wait')
    const later=await page.evaluate(()=>{tick(480);key('Enter');tick(2);return pilot.state().suit})
    assert.equal(later,r.dropped,'drop returns after 14 s')
  })

  await check('gantry hot-swaps keep weapon cooldowns running',async()=>{
    const r=await page.evaluate(()=>{
      suitNamed('Mark 50');pilot.play();tick(3)
      pilot.look(0,1.3);tick(2) // fire at the sky, not at the tower
      key('Digit0');tick(2)
      const before=label('crabSkill'),suit=pilot.state().suit
      pilot.pos.copy(pilot.gantry.position);pilot.pos.y+=.3;pilot.vel.setScalar(0);pilot.setFly(false);tick(20)
      const occupied=pilot.gantry.occupied
      key('ArrowRight');tick(1);const swapped=pilot.state().suit-suit;tick(29)
      key('ArrowLeft');tick(1)
      return {before,occupied,swapped,back:pilot.state().suit===suit,after:label('crabSkill')}
    })
    assert.ok(r.occupied&&r.swapped===1&&r.back,JSON.stringify(r))
    assert.ok(parseFloat(r.before)>6,JSON.stringify(r))
    assert.ok(parseFloat(r.after)>4&&parseFloat(r.after)<5.3,JSON.stringify(r))
    const fresh=await page.evaluate(()=>{home();pilot.play();tick(2);return label('crabSkill')})
    assert.equal(fresh,'0','a new flight starts ready')
  })

  await check('Shift+Enter does not eject to a suit from an earlier flight',async()=>{
    const r=await page.evaluate(()=>{
      suitNamed('Mark 47');pilot.play();tick(3);key('Enter');tick(2)
      const hulk=pilot.state().suit
      pilot.pause();pilot.menu()
      pilot.play();tick(3);key('Enter',{shiftKey:true});tick(2)
      return {hulk,now:pilot.state().suit}
    })
    assert.equal(r.now,r.hulk)
  })

  await check('weapons stop when the pilot is knocked out',async()=>{
    const r=await page.evaluate(()=>{
      suitNamed('Mark 50');document.getElementById('patrol').click();tick(60)
      key('Digit7');tick(6)
      const live=pilot.rounds.stats().fired
      for(let i=0;i<40&&!pilot.actions.dead;i++){pilot.actions.hurt(60);tick(8,1/30)}
      const dead=pilot.actions.dead,at=pilot.rounds.stats().fired
      tick(20)
      return {live,dead,at,after:pilot.rounds.stats().fired}
    })
    assert.ok(r.live>0&&r.dead,JSON.stringify(r))
    assert.equal(r.after,r.at,JSON.stringify(r))
  })

  await check('a wave cleared by a lethal trade does not revive the pilot',async()=>{
    const r=await page.evaluate(()=>{
      document.getElementById('patrol').click();tick(60)
      const inc=pilot.actions.incidents,at=pilot.pos.clone()
      // The last bolt lands inside the same update that sees the last enemy fall.
      const update=inc.update
      let shots=0
      inc.update=(...args)=>{while(!pilot.actions.dead&&shots++<1)pilot.actions.hurt(9999);update(...args)}
      for(const e of inc.stats().enemies)inc.area(at.fromArray(e.pos),2,5000,at.clone().set(0,0,1),'slam')
      tick(1);const dead=document.body.classList.contains('knocked')
      inc.update=update;tick(4)
      return {dead,clears:inc.stats().clears,still:pilot.actions.dead}
    })
    assert.deepEqual(r,{dead:true,clears:1,still:true})
  })

  await check('a hit on the clearing frame still breaks the combo',async()=>{
    const r=await page.evaluate(()=>{
      document.getElementById('arena').click();tick(35) // past the start grace, before the first enemy attack
      const inc=pilot.actions.incidents,v=pilot.pos.clone()
      const foes=inc.stats().enemies
      const drop=e=>{v.fromArray(e.pos);v.y+=1.1;inc.area(v,.3,5000,v.clone().set(0,0,1),'slam')}
      foes.slice(1).forEach(drop)
      tick(1);const before=pilot.arena.stats()
      const lost=pilot.actions.hurt(9)
      drop(inc.stats().enemies[0])
      tick(1);const after=pilot.arena.stats()
      return {combo:before.combo,lost,gained:after.score-before.score}
    })
    assert.ok(r.combo>1&&r.lost>0,JSON.stringify(r))
    // Kill at ×1 is 125, then the clear at ×1.25 is 313.
    assert.equal(r.gained,438,JSON.stringify(r))
  })

  await check('the visor marks invasion craft',async()=>{
    const r=await page.evaluate(()=>{
      document.getElementById('invasion').click();tick(120)
      key('F2')
      const u=pilot.invasion.units.find(u=>u.hp&&u.kind==='capital')
      const aim=()=>{const d=u.pos.clone().sub(pilot.pos).normalize();pilot.look(Math.atan2(-d.x,-d.z),Math.asin(d.y));return d}
      pilot.setFly(true);pilot.pos.copy(u.pos);pilot.pos.y+=50;pilot.pos.z+=120;pilot.vel.setScalar(0)
      for(let i=0;i<6;i++){aim();tick(1)}
      const eye=pilot.pos.clone();eye.y+=1.56
      const found=!!pilot.invasion.target(eye,aim(),1400,.9)
      return {found,text:document.getElementById('visorTelemetry').textContent}
    })
    assert.ok(r.found,JSON.stringify(r));assert.doesNotMatch(r.text,/CONTACTS 0/)
  })

  await check('Hall of Armor buttons do not capture the mouse',async()=>{
    await page.evaluate(()=>{document.getElementById('hallBtn').click();tick(3);window.lockRequests=0})
    await page.click('[data-hall-wing="0"]')
    const r=await page.evaluate(()=>({locks:lockRequests,wing:pilot.hall.wing}))
    assert.deepEqual(r,{locks:0,wing:0})
    const enter=await page.evaluate(()=>{
      const hold=(code,n)=>{dispatchEvent(new KeyboardEvent('keydown',{code}));tick(n);dispatchEvent(new KeyboardEvent('keyup',{code}))}
      hold('KeyS',100)
      const prompt=document.getElementById('hallPrompt')
      for(let i=0;i<20&&!prompt.textContent.startsWith('[E]');i++)hold('KeyD',8)
      const e=new KeyboardEvent('keydown',{code:'Enter',bubbles:true,cancelable:true})
      document.activeElement.dispatchEvent(e)
      return {tab:document.activeElement.dataset.hallWing,suited:pilot.hall.wearingSuit,pressed:!e.defaultPrevented}
    })
    assert.deepEqual(enter,{tab:'0',suited:true,pressed:false},'Enter suits up without pressing the tab again')
    await page.mouse.click(400,420)
    assert.equal(await page.evaluate(()=>lockRequests),1,'the hall floor still captures it')
  })

  await check('Tony stops walking when the window loses focus',async()=>{
    const moved=await page.evaluate(()=>{
      document.getElementById('hallBtn').click();tick(3)
      const spot=()=>pilot.hall.stats().walkPhase
      dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));tick(10)
      dispatchEvent(new Event('blur'));tick(60)
      const a=spot();tick(10)
      const b=spot();dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
      return Math.abs(a-b)
    })
    assert.equal(moved,0)
  })
  await check('launching during a suit-up leaves no gantry rings behind',async()=>{
    const r=await page.evaluate(()=>{
      document.getElementById('hallBtn').click();tick(3)
      dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));tick(40)
      dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
      const player=(key('KeyY'),tick(3),pilot.hero.root.parent.parent)
      const rings=()=>player.children.filter(o=>o.geometry?.type==='TorusGeometry'&&o.visible).length
      const during=rings();key('Digit1');tick(2)
      return {during,after:rings(),mode:pilot.state().mode,hall:pilot.hall.active}
    })
    assert.deepEqual(r,{during:2,after:0,mode:'play',hall:false})
  })
  await page.close()

  const phone=await open({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  await check('touch weapons the suit lacks do not teleport the pilot',async()=>{
    const r=await phone.evaluate(()=>{
      const press=a=>{
        const b=document.querySelector('[data-bank=nano] [data-touch="'+a+'"]'),box=b.getBoundingClientRect()
        for(const type of ['pointerdown','pointerup'])b.dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',bubbles:true,cancelable:true,clientX:box.x+9,clientY:box.y+9}))
      }
      Element.prototype.setPointerCapture=()=>{}
      const bank=n=>{for(const el of document.querySelectorAll('#touch33 [data-bank]'))if(!el.hidden){const b=el.querySelector('[data-touch="@'+n+'"]');b.dispatchEvent(new PointerEvent('pointerdown',{pointerId:6,pointerType:'touch',bubbles:true,cancelable:true}));return}}
      const go=()=>{bank('moves');bank('tactics');bank('nano')}
      pilot.setSuit(0);pilot.play();tick(3);go()
      const out={enabled:pilot.touch.enabled,home:pilot.pos.toArray()}
      press('Digit7');tick(1);out.gun=pilot.pos.toArray()
      pilot.pos.set(0,60,300);pilot.setFly(true);pilot.vel.setScalar(0);tick(1);press('KeyI');tick(1);out.rockets=pilot.pos.toArray()
      pilot.pause();pilot.menu();suitNamed('Mark 50');pilot.play();tick(3);go()
      press('Digit7');tick(4);out.fired=pilot.rounds.stats().fired
      return out
    })
    const far=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
    assert.ok(r.enabled)
    assert.ok(far(r.gun,r.home)<30,'Gun moved the pilot '+Math.round(far(r.gun,r.home))+' m')
    assert.ok(far(r.rockets,[0,60,300])<30,'Rockets moved the pilot '+Math.round(far(r.rockets,[0,60,300]))+' m')
    assert.ok(r.fired>0,'the gun still works on Mark 50')
  },phone)
}finally{await browser.close()}
assert.deepEqual(errors,[])
assert.deepEqual(failed,[])
console.log('STARK MODES OK')
