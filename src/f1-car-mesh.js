import * as T from 'three'
import {mountF1CarGlb} from './f1-car-glb.js'

const PI=Math.PI

function makeLiveryNumberTexture(numStr,primaryHex,accentHex){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#'+primaryHex.toString(16).padStart(6,'0')
  g.fillRect(0,0,128,128)
  // Diagonal metallic racing stripe
  g.fillStyle='#'+accentHex.toString(16).padStart(6,'0')
  g.beginPath()
  g.moveTo(0,92);g.lineTo(128,62);g.lineTo(128,82);g.lineTo(0,112);g.closePath()
  g.fill()
  g.fillStyle='#ffffff'
  g.font='800 66px sans-serif'
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillText(String(numStr),64,54)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

function makeTireSidewallTexture(ringColor='#e62828'){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#14161a'
  g.fillRect(0,0,128,128)
  // Pirelli-style colored compound sidewall ring
  g.strokeStyle=ringColor
  g.lineWidth=11
  g.beginPath()
  g.arc(64,64,49,0,PI*2)
  g.stroke()
  // Matte dark alloy rim hub + 5 metallic spokes
  g.fillStyle='#242933'
  g.beginPath();g.arc(64,64,34,0,PI*2);g.fill()
  g.strokeStyle='#cfd6e2'
  g.lineWidth=6
  for(let i=0;i<5;i++){
    const a=(i/5)*PI*2
    g.beginPath()
    g.moveTo(64,64)
    g.lineTo(64+Math.cos(a)*31,64+Math.sin(a)*31)
    g.stroke()
  }
  // Center-lock anodized wheel nut
  g.fillStyle='#f0b840'
  g.beginPath();g.arc(64,64,9,0,PI*2);g.fill()
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

function makeCarbonTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=64;c.height=64
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#16191f'
  g.fillRect(0,0,64,64)
  for(let y=0;y<64;y+=8){
    for(let x=0;x<64;x+=8){
      g.fillStyle=((x+y)/8)%2===0?'#1f232c':'#111318'
      g.fillRect(x,y,8,4)
      g.fillStyle=((x+y)/8)%2===0?'#12151b':'#232833'
      g.fillRect(x,y+4,8,4)
    }
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(8,8)
  return tex
}

let sharedCarbonTex=null

/**
 * Build a highly detailed 20+ part modern ground-effect Formula 1 single-seater.
 * Local orientation: +Z is forward, +Y is up, bottom of tires sits flush at y = 0.
 * Includes articulated front steering knuckles, spinning wheels with compound rings,
 * tilting DRS rear wing flap, glowing exhaust & brake rain light, cockpit halo,
 * steering wheel, and helmeted driver.
 */
export function buildDetailedF1Car({
  primary=0xc91b22,
  accent=0xf2c249,
  tertiary=0xf4f7fc,
  tireRing='#e62828',
  number='01',
  helmetColor=0xd82828,
  visorColor=0x82ecff
}={}){
  if(!sharedCarbonTex)sharedCarbonTex=makeCarbonTexture()

  const group=new T.Group()
  const bodyRoot=new T.Group()
  group.add(bodyRoot)

  const paintMat=new T.MeshStandardMaterial({color:primary,metalness:.62,roughness:.20})
  const accentMat=new T.MeshStandardMaterial({color:accent,metalness:.78,roughness:.24})
  const carbonMat=new T.MeshStandardMaterial({
    color:sharedCarbonTex?0xffffff:0x171a20,
    map:sharedCarbonTex,
    metalness:.36,
    roughness:.58
  })
  const matteRubber=new T.MeshStandardMaterial({color:0x131518,metalness:.06,roughness:.88})
  const alloyMat=new T.MeshStandardMaterial({color:0xced5e0,metalness:.90,roughness:.18})
  const brakeDiscMat=new T.MeshStandardMaterial({color:0x4b4e54,emissive:0xff4410,emissiveIntensity:0,metalness:.7,roughness:.35})
  const rainLightMat=new T.MeshStandardMaterial({color:0x3a0c0c,emissive:0xff1d14,emissiveIntensity:1.8,roughness:.2})
  const exhaustMat=new T.MeshStandardMaterial({color:0x22262e,emissive:0xff8020,emissiveIntensity:0,metalness:.85,roughness:.25})
  const helmetMat=new T.MeshStandardMaterial({color:helmetColor,metalness:.72,roughness:.22})
  const visorMat=new T.MeshStandardMaterial({color:visorColor,emissive:visorColor,emissiveIntensity:1.35,metalness:.9,roughness:.1})
  const numTex=makeLiveryNumberTexture(number,primary,accent)
  const noseDecalMat=new T.MeshStandardMaterial({
    color:numTex?0xffffff:primary,
    map:numTex,
    metalness:.5,
    roughness:.26
  })

  // Soft contact shadow directly under the floorboard so car feels planted on asphalt
  const shadowDisc=new T.Mesh(
    new T.PlaneGeometry(2.55,5.65),
    new T.MeshBasicMaterial({color:0x05070a,transparent:true,opacity:.42,depthWrite:false})
  )
  shadowDisc.rotation.x=-PI/2
  shadowDisc.position.set(0,.018,.15)
  group.add(shadowDisc)

  // 1. Carbon Venturi Ground-Effect Floor & Side Floor Fences
  const floorMain=new T.Mesh(new T.BoxGeometry(1.64,.07,3.15),carbonMat)
  floorMain.position.set(0,.13,-.15);floorMain.receiveShadow=true;bodyRoot.add(floorMain)
  const plankFront=new T.Mesh(new T.BoxGeometry(.76,.06,1.25),carbonMat)
  plankFront.position.set(0,.14,1.65);bodyRoot.add(plankFront)
  for(const s of [-1,1]){
    const fence=new T.Mesh(new T.BoxGeometry(.05,.18,2.65),accentMat)
    fence.position.set(s*.82,.20,-.12);bodyRoot.add(fence)
  }

  // 2. Sculpted Monocoque Survival Cell + Tapered Nose Cone
  const tub=new T.Mesh(new T.BoxGeometry(.84,.50,2.35),paintMat)
  tub.position.set(0,.44,.05);tub.castShadow=true;bodyRoot.add(tub)

  const noseShape=new T.Shape()
  noseShape.moveTo(-.36,-.20)
  noseShape.lineTo(.36,-.20)
  noseShape.lineTo(.26,.16)
  noseShape.lineTo(-.26,.16)
  noseShape.closePath()
  const noseGeo=new T.CylinderGeometry(.12,.38,1.98,10)
  noseGeo.rotateX(PI/2)
  const nose=new T.Mesh(noseGeo,paintMat)
  nose.scale.set(1.08,.48,1)
  nose.position.set(0,.37,2.02);nose.castShadow=true;bodyRoot.add(nose)

  // Nose race number badge plate
  const numPlate=new T.Mesh(new T.PlaneGeometry(.42,.58),noseDecalMat)
  numPlate.rotation.x=-PI/2+.10
  numPlate.position.set(0,.535,1.68)
  bodyRoot.add(numPlate)

  // 3. Undercut Aerodynamic Sidepods + Dark Radiator Intakes + Cooling Louvres
  for(const s of [-1,1]){
    const podMain=new T.Mesh(new T.BoxGeometry(.52,.42,1.92),paintMat)
    podMain.position.set(s*.64,.43,-.28);podMain.castShadow=true;bodyRoot.add(podMain)
    const podStripe=new T.Mesh(new T.BoxGeometry(.54,.08,1.88),accentMat)
    podStripe.position.set(s*.64,.55,-.28);bodyRoot.add(podStripe)
    const intake=new T.Mesh(new T.BoxGeometry(.44,.28,.12),carbonMat)
    intake.position.set(s*.64,.44,.69);bodyRoot.add(intake)
    // Wing mirrors on aero stalks
    const mirror=new T.Mesh(new T.BoxGeometry(.18,.08,.10),accentMat)
    mirror.position.set(s*.56,.78,.56);bodyRoot.add(mirror)
    const stalk=new T.Mesh(new T.BoxGeometry(.18,.03,.04),carbonMat)
    stalk.position.set(s*.45,.72,.56);bodyRoot.add(stalk)
  }

  // 4. Sculpted Engine Cover, Airbox Roll Hoop, Dorsal Shark Fin & Onboard T-Cam
  const engineCover=new T.Mesh(new T.BoxGeometry(.52,.44,1.68),paintMat)
  engineCover.position.set(0,.72,-.86);engineCover.castShadow=true;bodyRoot.add(engineCover)
  const airbox=new T.Mesh(new T.CylinderGeometry(.17,.22,.46,10),carbonMat)
  airbox.rotation.x=PI/2;airbox.position.set(0,.98,-.22);bodyRoot.add(airbox)
  const sharkFin=new T.Mesh(new T.BoxGeometry(.05,.38,1.35),accentMat)
  sharkFin.position.set(0,.98,-1.18);bodyRoot.add(sharkFin)
  // Onboard broadcast T-Cam above airbox
  const tcamStem=new T.Mesh(new T.BoxGeometry(.05,.18,.08),carbonMat)
  tcamStem.position.set(0,1.16,-.22);bodyRoot.add(tcamStem)
  const tcamBar=new T.Mesh(new T.BoxGeometry(.36,.05,.08),accentMat)
  tcamBar.position.set(0,1.25,-.22);bodyRoot.add(tcamBar)

  // 5. Cockpit Recess, Titanium Halo, F1 Steering Wheel & Driver Helmet
  const cockpitWell=new T.Mesh(new T.BoxGeometry(.54,.24,.96),carbonMat)
  cockpitWell.position.set(0,.62,.18);bodyRoot.add(cockpitWell)
  const haloRing=new T.Mesh(new T.TorusGeometry(.36,.042,8,18,PI),carbonMat)
  haloRing.rotation.x=PI*.42;haloRing.position.set(0,.81,.30);bodyRoot.add(haloRing)
  const haloPillar=new T.Mesh(new T.CylinderGeometry(.028,.032,.36,8),carbonMat)
  haloPillar.rotation.x=-.42;haloPillar.position.set(0,.73,.62);bodyRoot.add(haloPillar)

  const steerWheel=new T.Group()
  steerWheel.position.set(0,.68,.50)
  const swGrip=new T.Mesh(new T.BoxGeometry(.26,.14,.04),carbonMat)
  const swLeds=new T.Mesh(new T.BoxGeometry(.18,.025,.05),new T.MeshBasicMaterial({color:0x42ff88}))
  swLeds.position.set(0,.05,-.005)
  steerWheel.add(swGrip,swLeds)
  bodyRoot.add(steerWheel)

  const driverHelmet=new T.Group()
  driverHelmet.position.set(0,.82,.04)
  const helmetShell=new T.Mesh(new T.SphereGeometry(.185,14,12),helmetMat)
  const helmetVisor=new T.Mesh(new T.BoxGeometry(.24,.075,.14),visorMat)
  helmetVisor.position.set(0,.02,.12)
  driverHelmet.add(helmetShell,helmetVisor)
  bodyRoot.add(driverHelmet)

  // 6. Multi-Element Front Wing + Curved Endplates + Nose Pylons
  const frontWingMain=new T.Mesh(new T.BoxGeometry(2.08,.07,.44),carbonMat)
  frontWingMain.position.set(0,.16,2.78);bodyRoot.add(frontWingMain)
  const frontWingFlap=new T.Mesh(new T.BoxGeometry(1.96,.06,.24),accentMat)
  frontWingFlap.position.set(0,.24,2.62);frontWingFlap.rotation.x=-.20;bodyRoot.add(frontWingFlap)
  for(const s of [-1,1]){
    const fwPlate=new T.Mesh(new T.BoxGeometry(.05,.32,.58),paintMat)
    fwPlate.position.set(s*1.04,.27,2.74);bodyRoot.add(fwPlate)
    const fwPylon=new T.Mesh(new T.BoxGeometry(.04,.18,.26),carbonMat)
    fwPylon.position.set(s*.14,.25,2.62);bodyRoot.add(fwPylon)
  }

  // 7. Rear Wing + Articulated DRS Flap + Rear Diffuser + Exhaust + FIA Rain Light
  const rwMain=new T.Mesh(new T.BoxGeometry(1.48,.09,.44),carbonMat)
  rwMain.position.set(0,1.02,-2.12);rwMain.castShadow=true;bodyRoot.add(rwMain)

  const drsFlapPivot=new T.Group()
  drsFlapPivot.position.set(0,1.16,-2.18)
  const drsFlap=new T.Mesh(new T.BoxGeometry(1.44,.065,.26),accentMat)
  drsFlap.position.set(0,0,-.06)
  drsFlapPivot.add(drsFlap)
  drsFlapPivot.rotation.x=.34 // closed downforce angle by default
  bodyRoot.add(drsFlapPivot)

  const rwPylon=new T.Mesh(new T.BoxGeometry(.06,.56,.34),carbonMat)
  rwPylon.position.set(0,.74,-2.02);bodyRoot.add(rwPylon)
  for(const s of [-1,1]){
    const rwPlate=new T.Mesh(new T.BoxGeometry(.055,.72,.64),paintMat)
    rwPlate.position.set(s*.74,.86,-2.12);bodyRoot.add(rwPlate)
  }

  // Rear Venturi diffuser + central exhaust + dynamic exhaust flame cone + FIA rain light
  const diffuser=new T.Mesh(new T.BoxGeometry(1.26,.22,.46),carbonMat)
  diffuser.position.set(0,.22,-2.18);bodyRoot.add(diffuser)
  const exhaustPipe=new T.Mesh(new T.CylinderGeometry(.07,.08,.28,10),exhaustMat)
  exhaustPipe.rotation.x=PI/2;exhaustPipe.position.set(0,.46,-2.22);bodyRoot.add(exhaustPipe)
  const exhaustGlow=new T.Mesh(
    new T.ConeGeometry(.09,.62,10),
    new T.MeshBasicMaterial({color:0x66e6ff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false})
  )
  exhaustGlow.rotation.x=-PI/2
  exhaustGlow.position.set(0,.46,-2.62)
  bodyRoot.add(exhaustGlow)

  const rainLight=new T.Mesh(new T.BoxGeometry(.12,.20,.08),rainLightMat)
  rainLight.position.set(0,.42,-2.40);bodyRoot.add(rainLight)

  // 8. Carbon Suspension Wishbones (Front & Rear) + 4 Wide Pirelli-Banded Slicks
  for(const [wz,span] of [[1.68,1.94],[-1.52,2.04]]){
    const wishUpper=new T.Mesh(new T.BoxGeometry(span,.035,.06),carbonMat)
    wishUpper.position.set(0,.45,wz);bodyRoot.add(wishUpper)
    const wishLower=new T.Mesh(new T.BoxGeometry(span,.035,.07),carbonMat)
    wishLower.position.set(0,.24,wz);bodyRoot.add(wishLower)
  }

  const sidewallTex=makeTireSidewallTexture(tireRing)
  const capMat=new T.MeshStandardMaterial({
    color:sidewallTex?0xffffff:0x22262e,
    map:sidewallTex,
    metalness:.32,
    roughness:.58
  })
  const tireGeo=new T.CylinderGeometry(.36,.36,.44,20)
  tireGeo.rotateZ(PI/2)
  const discGeo=new T.CylinderGeometry(.22,.22,.08,14)
  discGeo.rotateZ(PI/2)

  const frontPivots=[]
  const wheels=[]
  const wheelLayout=[
    {x:-1.02,z:1.68,widthScale:.92,front:true},
    {x: 1.02,z:1.68,widthScale:.92,front:true},
    {x:-1.07,z:-1.52,widthScale:1.10,front:false},
    {x: 1.07,z:-1.52,widthScale:1.10,front:false}
  ]

  for(const spec of wheelLayout){
    const steerPivot=new T.Group()
    steerPivot.position.set(spec.x,.36,spec.z)
    const spinNode=new T.Group()
    const tire=new T.Mesh(tireGeo,[matteRubber,capMat,capMat])
    tire.scale.set(spec.widthScale,1,1)
    tire.castShadow=true
    spinNode.add(tire)
    // Inner glowing carbon brake rotor
    const rotor=new T.Mesh(discGeo,brakeDiscMat)
    rotor.position.x=-Math.sign(spec.x)*.19
    spinNode.add(rotor)
    steerPivot.add(spinNode)
    group.add(steerPivot)
    wheels.push(spinNode)
    if(spec.front)frontPivots.push(steerPivot)
  }

  let glbRig=null
  let curPrimary=primary
  let curAccent=accent
  let curTertiary=tertiary
  let curTireRing=tireRing
  let curGlow=visorColor

  function attachGlbModel(templateScene){
    if(!templateScene||glbRig)return false
    glbRig=mountF1CarGlb(templateScene,{
      primary:curPrimary,
      accent:curAccent,
      tertiary:curTertiary,
      tireRing:curTireRing,
      glow:curGlow
    })
    bodyRoot.visible=false
    for(const p of frontPivots)p.visible=false
    for(const w of wheels){
      if(w.parent&&w.parent!==group)w.parent.visible=false
    }
    group.add(glbRig.root)
    return true
  }

  function setSuitPalette(primaryHex,accentHex,glowHex,tertiaryHex,tireRingVal){
    if(primaryHex!=null){
      curPrimary=primaryHex
      paintMat.color.setHex(primaryHex)
      helmetMat.color.setHex(primaryHex)
    }
    if(accentHex!=null){
      curAccent=accentHex
      accentMat.color.setHex(accentHex)
    }
    if(tertiaryHex!=null)curTertiary=tertiaryHex
    if(tireRingVal!=null)curTireRing=tireRingVal
    if(glowHex!=null){
      curGlow=glowHex
      visorMat.color.setHex(glowHex)
      visorMat.emissive.setHex(glowHex)
      exhaustGlow.material.color.setHex(glowHex)
    }
    if(glbRig)glbRig.setPalette(primaryHex,accentHex,glowHex,tertiaryHex,tireRingVal)
  }

  function applyAnimation({steer=0,wheelSpin=0,drsOpen=false,braking=false,pitch=0,roll=0,time=0,boost=0}){
    const flame=drsOpen?.85:boost*.5
    const flameOpacity=flame*(.75+.25*Math.sin(time*45))
    const rainIntensity=braking?(2.8+Math.sin(time*28)*1.2):1.1

    if(glbRig){
      for(const p of glbRig.frontPivots)p.rotation.y=-steer*.46
      for(const w of glbRig.wheels)w.rotation.x=wheelSpin
      glbRig.bodyRoot.rotation.x=pitch
      glbRig.bodyRoot.rotation.z=roll
      glbRig.rainLightMat.emissiveIntensity=rainIntensity
      glbRig.exhaustGlow.material.opacity=flameOpacity
      glbRig.exhaustGlow.scale.set(1,1,1+flame*.9)
      return
    }

    for(const p of frontPivots)p.rotation.y=-steer*.46
    for(const w of wheels)w.rotation.x=wheelSpin
    steerWheel.rotation.z=-steer*.75
    // Tilt DRS flap flat when open
    const targetDrs=drsOpen?.04:.34
    drsFlapPivot.rotation.x+=(targetDrs-drsFlapPivot.rotation.x)*.25
    // Chassis suspension pitch & roll
    bodyRoot.rotation.x=pitch
    bodyRoot.rotation.z=roll
    // Glowing carbon brakes & flashing FIA rain light under braking
    brakeDiscMat.emissiveIntensity=braking?2.6:0
    rainLightMat.emissiveIntensity=rainIntensity
    // Exhaust afterburner / shift glow
    exhaustGlow.material.opacity=flameOpacity
    exhaustGlow.scale.set(1,1,1+flame*.9)
    exhaustMat.emissiveIntensity=flame*2.4
  }

  return {
    group,
    bodyRoot,
    frontPivots,
    wheels,
    drsFlapPivot,
    exhaustGlow,
    rainLightMat,
    attachGlbModel,
    setSuitPalette,
    applyAnimation
  }
}
