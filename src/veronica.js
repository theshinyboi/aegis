import * as T from 'three'

const V=T.Vector3,{sin,cos,PI,max,min,abs}=Math
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-dt*rate))

// Sculpted beveled plate helper for movie-grade composite armor silhouettes
function bevelPlate(pts,depth=.12,bevel=.032,bevelThickness=.028){
  const s=new T.Shape()
  s.moveTo(pts[0][0],pts[0][1])
  for(let i=1;i<pts.length;i++)s.lineTo(pts[i][0],pts[i][1])
  s.closePath()
  const g=new T.ExtrudeGeometry(s,{
    depth,bevelEnabled:true,bevelSize:bevel,bevelThickness,bevelSegments:2,curveSegments:6
  })
  g.translate(0,0,-depth*.5)
  return g
}

// Orbital "Veronica" Hulkbuster Mark 44 Deployment (Ctrl + V)
// + Cinematic Mid-Air Suit-Up & Emergency Suit Swap (Ctrl + E)
// Sculpted beveled composite Hulkbuster rig matching normal suit quality.
// Hides hero.pivot completely while active so normal armor parts never clip through.

function buildHulkbusterRig(){
  const root=new T.Group()
  root.name='Veronica Hulkbuster Mk 44 Rig'
  root.visible=false

  // Materials — deep metallic candy-crimson, satin warm gold, titanium steel, carbon joints, vivid cyan arc
  const red=new T.MeshStandardMaterial({color:0x8f141c,metalness:.88,roughness:.22})
  const redDark=new T.MeshStandardMaterial({color:0x540a10,metalness:.86,roughness:.28})
  const gold=new T.MeshStandardMaterial({color:0xdba83f,metalness:.94,roughness:.17})
  const steel=new T.MeshStandardMaterial({color:0x3f4958,metalness:.89,roughness:.30})
  const chrome=new T.MeshStandardMaterial({color:0xb8c4d4,metalness:.96,roughness:.14})
  const joint=new T.MeshStandardMaterial({color:0x171b22,metalness:.72,roughness:.48})
  const arcMat=new T.MeshStandardMaterial({color:0x76f2ff,emissive:0x38dcff,emissiveIntensity:3.0,metalness:.2,roughness:.12})
  const eyeMat=new T.MeshStandardMaterial({color:0xa8f9ff,emissive:0x5cecff,emissiveIntensity:3.8,metalness:.1,roughness:.1})
  const flameMat=new T.MeshBasicMaterial({color:0x66e6ff,transparent:true,opacity:.84,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  const coreFlameMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})

  const makeMesh=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,shadow=false)=>{
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z)
    if(rx||ry||rz)m.rotation.set(rx,ry,rz)
    if(shadow){m.castShadow=true;m.receiveShadow=true}
    return m
  }

  const makeThrusterCone=(radius,len)=>{
    const g=new T.Group()
    const outer=new T.Mesh(new T.ConeGeometry(radius,len,10,1,true),flameMat)
    outer.position.y=-len*.5;outer.rotation.x=PI
    const inner=new T.Mesh(new T.ConeGeometry(radius*.54,len*.68,8,1,true),coreFlameMat)
    inner.position.y=-len*.34;inner.rotation.x=PI
    g.add(outer,inner)
    g.visible=false
    return g
  }

  // Local -Z is front of pilot, +Z is back of pilot (matches hero.root convention)
  // ---- HIPS / PELVIS ----
  const hips=new T.Group()
  hips.position.set(0,1.42,0)
  root.add(hips)

  hips.add(makeMesh(new T.CylinderGeometry(.52,.48,.34,12),joint,0,0,0,0,0,0,true))
  // Sculpted beveled codpiece + gold center chevron
  const codGeo=bevelPlate([[-.26,.22],[.26,.22],[.18,-.22],[0,-.30],[-.18,-.22]],.56,.035,.03)
  hips.add(makeMesh(codGeo,red,0,-.04,-.06,0,0,0,true))
  const codGold=bevelPlate([[-.18,.08],[.18,.08],[.12,-.16],[0,-.22],[-.12,-.16]],.08,.02,.02)
  hips.add(makeMesh(codGold,gold,0,-.08,-.38))
  // Heavy segmented waist belt
  const beltGeo=bevelPlate([[-.56,.09],[.56,.09],[.52,-.09],[-.52,-.09]],.70,.03,.025)
  hips.add(makeMesh(beltGeo,gold,0,.17,0,0,0,0,true))
  hips.add(makeMesh(bevelPlate([[-.30,.12],[.30,.12],[.26,-.12],[-.26,-.12]],.22,.025,.02),steel,0,.04,.36))
  // Flared sculpted hip skirts & dual pistons
  const skirtGeo=bevelPlate([[-.20,.26],[.22,.22],[.26,-.24],[-.18,-.28]],.56,.03,.025)
  for(const s of [-1,1]){
    hips.add(makeMesh(skirtGeo,red,s*.55,-.05,0,0,0,s*-.24,true))
    hips.add(makeMesh(new T.BoxGeometry(.09,.08,.62),gold,s*.68,-.24,0,0,0,s*-.24))
    hips.add(makeMesh(new T.CylinderGeometry(.045,.045,.46,8),chrome,s*.47,.12,.14,.28,0,s*-.15))
    hips.add(makeMesh(new T.CylinderGeometry(.04,.04,.38,8),chrome,s*.46,.12,-.14,-.24,0,s*-.15))
  }

  // ---- TORSO / CHEST ----
  const chest=new T.Group()
  chest.position.set(0,.22,0)
  hips.add(chest)

  // Segmented hydraulic abdomen & angled gold ribs
  chest.add(makeMesh(new T.CylinderGeometry(.53,.45,.46,12),joint,0,.18,0,0,0,0,true))
  for(const [ay,aw,mat] of [[.12,.86,redDark],[.25,.94,gold],[.37,1.02,redDark]]){
    const abGeo=bevelPlate([[-aw*.5,.065],[aw*.5,.065],[aw*.44,-.065],[-aw*.44,-.065]],.54,.024,.02)
    chest.add(makeMesh(abGeo,mat,0,ay,-.05))
  }
  for(const s of [-1,1]){
    chest.add(makeMesh(new T.CylinderGeometry(.048,.048,.50,8),chrome,s*.46,.22,-.18,.14,0,s*-.20))
    chest.add(makeMesh(new T.CylinderGeometry(.048,.048,.50,8),chrome,s*.46,.22,.16,-.14,0,s*-.20))
  }

  // Sculpted broad clamshell upper chest carapace (beveled octagonal silhouette)
  const chestCoreGeo=bevelPlate([
    [-.62,.52],[.62,.52],[.86,.18],[.78,-.36],[.46,-.48],[-.46,-.48],[-.78,-.36],[-.86,.18]
  ],.88,.06,.05)
  chest.add(makeMesh(chestCoreGeo,red,0,.79,0,0,0,0,true))
  // Contoured domed upper carapace hood
  const domeCarapace=makeMesh(new T.SphereGeometry(.84,18,12,0,PI*2,0,PI*.48),red,0,.76,.02,0,0,0,true)
  domeCarapace.scale.set(1.02,.76,.74)
  chest.add(domeCarapace)
  // Angled layered pectoral armor plates with beveled gold trim
  const pecGeo=bevelPlate([[0,.24],[.54,.16],[.62,-.18],[.12,-.28],[0,-.18]],.18,.032,.028)
  for(const s of [-1,1]){
    const pec=makeMesh(pecGeo,red,s*.16,.84,-.49,-.16,s*.24,0,true)
    if(s<0)pec.scale.x=-1
    const pecTrim=makeMesh(new T.BoxGeometry(.44,.07,.08),gold,s*.42,1.02,-.52,-.18,s*.24,s*-.12)
    chest.add(pec,pecTrim)
  }
  // Trapezoidal gold sternum framing the Arc Reactor
  chest.add(makeMesh(bevelPlate([[-.34,.22],[.34,.22],[.26,-.22],[-.26,-.22]],.18,.03,.025),redDark,0,.78,-.52))
  chest.add(makeMesh(bevelPlate([[-.48,.06],[.48,.06],[.40,-.06],[-.40,-.06]],.16,.022,.018),gold,0,.49,-.50,.12,0,0))
  // Heavy angled clamshell collar cradling the deeply recessed dome helmet + roll-cage struts & neck pistons
  chest.add(makeMesh(new T.TorusGeometry(.54,.18,10,20,PI*1.32),red,0,1.26,.02,PI*.5,0,-PI*.16,true))
  chest.add(makeMesh(new T.TorusGeometry(.56,.055,8,20,PI*1.28),gold,0,1.35,.01,PI*.5,0,-PI*.14))
  chest.add(makeMesh(bevelPlate([[-.54,.18],[.54,.18],[.46,-.18],[-.46,-.18]],.44,.03,.025),redDark,0,1.39,.32,.26,0,0))
  for(const s of [-1,1]){
    // Clavicle roll-bar struts & angled neck hydraulics
    chest.add(makeMesh(new T.CylinderGeometry(.045,.055,.62,8),gold,s*.56,1.18,-.22,.42,0,s*.52))
    chest.add(makeMesh(new T.CylinderGeometry(.032,.038,.36,8),chrome,s*.28,1.24,-.12,-.18,0,s*.28))
    chest.add(makeMesh(new T.BoxGeometry(.22,.08,.48),steel,s*.68,1.30,.02,0,0,s*-.24))
    // Curved chrome power conduit bridging upper chest to dorsal Veronica jetpack
    chest.add(makeMesh(new T.TorusGeometry(.36,.038,8,14,PI*.9),chrome,s*.52,1.16,.34,0,PI*.5,0))
  }

  // Recessed multi-ring turbine Arc Reactor with 8 radial cooling vanes
  const reactorGroup=new T.Group()
  reactorGroup.position.set(0,.80,-.63)
  reactorGroup.add(makeMesh(new T.CylinderGeometry(.27,.23,.14,20),steel,0,0,0,PI*.5,0,0))
  reactorGroup.add(makeMesh(new T.TorusGeometry(.23,.05,10,24),gold,0,0,-.04))
  const reactorCore=makeMesh(new T.CylinderGeometry(.18,.18,.08,20),arcMat,0,0,-.05,PI*.5,0,0)
  reactorGroup.add(reactorCore)
  reactorGroup.add(makeMesh(new T.TorusGeometry(.10,.02,6,14),chrome,0,0,-.09))
  for(let vi=0;vi<8;vi++){
    const a=vi*PI/4
    reactorGroup.add(makeMesh(new T.BoxGeometry(.025,.14,.03),steel,cos(a)*.145,sin(a)*.145,-.08,0,0,a+PI*.5))
  }
  chest.add(reactorGroup)

  // Secondary shoulder mini-repulsor pods & illuminated chest cooling vents
  for(const s of [-1,1]){
    chest.add(makeMesh(bevelPlate([[-.16,.11],[.16,.11],[.14,-.11],[-.14,-.11]],.24,.022,.02),steel,s*.60,1.25,-.24,-.12,0,s*.16))
    chest.add(makeMesh(new T.CylinderGeometry(.075,.075,.07,12),arcMat,s*.60,1.25,-.39,PI*.5,0,0))
    chest.add(makeMesh(new T.BoxGeometry(.18,.26,.12),joint,s*.58,.76,-.49))
    for(const vy of [.84,.76,.68]){
      chest.add(makeMesh(new T.BoxGeometry(.13,.036,.05),arcMat,s*.58,vy,-.56))
    }
  }

  // Twin-turbine Veronica Jetpack (+Z back) with articulated flaring wing-fins
  const jetpack=new T.Group()
  jetpack.position.set(0,.78,.54)
  chest.add(jetpack)
  jetpack.add(makeMesh(bevelPlate([[-.56,.42],[.56,.42],[.62,-.36],[-.62,-.36]],.34,.04,.035),redDark,0,0,.04,0,0,0,true))
  jetpack.add(makeMesh(new T.BoxGeometry(1.16,.12,.38),gold,0,.38,.05))
  jetpack.add(makeMesh(new T.CylinderGeometry(.13,.13,.08,16),arcMat,0,.06,.30,PI*.5,0,0))
  jetpack.add(makeMesh(new T.TorusGeometry(.16,.03,8,16),gold,0,.06,.29))
  // Dorsal reactor spine column with glowing vertebrae energy nodes
  jetpack.add(makeMesh(new T.BoxGeometry(.22,.74,.14),steel,0,-.02,.22))
  for(const vy of [.24,.08,-.08,-.24]){
    jetpack.add(makeMesh(new T.BoxGeometry(.12,.045,.06),arcMat,0,vy,.30))
  }
  const backFlames=[]
  const wingFins=[]
  const finGeo=bevelPlate([[0,.14],[.62,.02],[.48,-.24],[0,-.12]],.06,.016,.016)
  for(const s of [-1,1]){
    const pod=new T.Group()
    pod.position.set(s*.44,-.06,.22)
    pod.rotation.x=.18
    pod.add(makeMesh(new T.CylinderGeometry(.21,.27,.78,16),steel,0,0,0,0,0,0,true))
    pod.add(makeMesh(new T.TorusGeometry(.22,.038,8,16),gold,0,.34,0,PI*.5,0,0))
    pod.add(makeMesh(new T.TorusGeometry(.26,.028,8,16),chrome,0,-.22,0,PI*.5,0,0))
    pod.add(makeMesh(new T.CylinderGeometry(.19,.24,.12,12),joint,0,-.40,0))
    pod.add(makeMesh(new T.CylinderGeometry(.16,.16,.06,12),arcMat,0,-.42,0))
    const wingPivot=new T.Group()
    wingPivot.position.set(s*.22,.22,-.04)
    const finMesh=makeMesh(finGeo,red,0,0,0,0,s*-.24,0)
    if(s<0)finMesh.scale.x=-1
    const finTrim=makeMesh(new T.BoxGeometry(.44,.04,.07),gold,s*.26,.05,.01,0,s*-.24,s*-.16)
    wingPivot.add(finMesh,finTrim)
    pod.add(wingPivot)
    wingFins.push({side:s,pivot:wingPivot})
    const flame=makeThrusterCone(.20,1.65)
    flame.position.y=-.44
    pod.add(flame)
    backFlames.push(flame)
    jetpack.add(pod)
  }

  // ---- HEAD (sculpted recessed dome helmet + contoured gold faceplate + swept brow) ----
  const head=new T.Group()
  head.position.set(0,1.30,-.06)
  chest.add(head)
  const helmDome=makeMesh(new T.SphereGeometry(.34,20,16),red,0,.10,0,0,0,0,true)
  helmDome.scale.set(1.02,.96,1.06)
  head.add(helmDome)
  const faceGeo=bevelPlate([[-.18,.20],[.18,.20],[.21,-.04],[.12,-.18],[-.12,-.18],[-.21,-.04]],.14,.024,.022)
  head.add(makeMesh(faceGeo,gold,0,.07,-.27))
  head.add(makeMesh(bevelPlate([[-.23,.06],[.23,.06],[.20,-.05],[-.20,-.05]],.16,.02,.018),red,0,.24,-.26,-.16,0,0))
  head.add(makeMesh(new T.BoxGeometry(.26,.055,.06),joint,0,-.07,-.33))
  // Twin narrow slanted cyan optic slits
  for(const s of [-1,1]){
    head.add(makeMesh(new T.BoxGeometry(.12,.042,.05),eyeMat,s*.085,.14,-.35,0,0,s*.10))
    head.add(makeMesh(new T.CylinderGeometry(.11,.11,.10,12),gold,s*.32,.10,0,0,0,PI*.5))
    head.add(makeMesh(new T.CylinderGeometry(.06,.06,.13,10),chrome,s*.35,.10,0,0,0,PI*.5))
    head.add(makeMesh(new T.BoxGeometry(.06,.12,.14),joint,s*.24,.02,-.24,0,s*.4,0)) // cheek vent
  }

  // ---- ARMS (Left = -X, Right = +X) ----
  const arms=[]
  const pauldronGeo=bevelPlate([[-.34,.18],[.34,.18],[.42,-.18],[-.42,-.18]],.76,.04,.035)
  const gauntletGeo=bevelPlate([[-.24,.30],[.24,.30],[.30,-.30],[-.30,-.30]],.56,.045,.04)
  for(const s of [-1,1]){
    const arm=new T.Group()
    arm.position.set(s*1.06,.94,0)
    chest.add(arm)

    // Double-tiered sculpted shoulder pauldron + beveled gold crest
    const domeP=makeMesh(new T.SphereGeometry(.50,18,12,0,PI*2,0,PI*.62),red,s*.11,.14,0,0,0,s*-.28,true)
    domeP.scale.set(1.04,.94,1.08)
    arm.add(domeP)
    arm.add(makeMesh(pauldronGeo,gold,s*.13,.31,0,0,0,s*-.22))
    arm.add(makeMesh(new T.BoxGeometry(.64,.16,.76),redDark,s*.23,.01,0,0,0,s*-.12))
    arm.add(makeMesh(new T.SphereGeometry(.26,12,10),joint,0,-.04,0))

    // Contoured bicep + twin chrome pistons
    arm.add(makeMesh(new T.CylinderGeometry(.24,.21,.56,14),red,s*.08,-.36,0,0,0,0,true))
    arm.add(makeMesh(new T.CylinderGeometry(.045,.045,.50,8),chrome,s*.28,-.32,-.14,.14,0,0))
    arm.add(makeMesh(new T.CylinderGeometry(.045,.045,.50,8),chrome,s*.28,-.32,.14,-.14,0,0))
    arm.add(makeMesh(new T.BoxGeometry(.20,.26,.34),gold,s*.24,-.38,0))

    // Oversized beveled jackhammer gauntlet
    const elbow=new T.Group()
    elbow.position.set(s*.08,-.68,0)
    arm.add(elbow)
    elbow.add(makeMesh(new T.SphereGeometry(.23,12,10),joint,0,0,0))
    elbow.add(makeMesh(gauntletGeo,red,0,-.34,-.04,0,0,0,true))
    elbow.add(makeMesh(new T.BoxGeometry(.62,.14,.66),gold,0,-.16,-.04))
    elbow.add(makeMesh(new T.BoxGeometry(.58,.11,.62),gold,0,-.56,-.04))
    elbow.add(makeMesh(new T.BoxGeometry(.16,.44,.22),steel,s*.32,-.34,.04))
    elbow.add(makeMesh(new T.CylinderGeometry(.04,.04,.46,8),chrome,s*.34,-.34,-.12))
    elbow.add(makeMesh(new T.CylinderGeometry(.04,.04,.46,8),chrome,s*.34,-.34,.16))
    elbow.add(makeMesh(bevelPlate([[-.14,.22],[.14,.22],[.12,-.22],[-.12,-.22]],.07,.018,.015),gold,s*.36,-.34,-.02,0,PI*.5,0))
    elbow.add(makeMesh(new T.CylinderGeometry(.08,.08,.06,12),arcMat,s*.34,-.36,-.08,0,0,PI*.5))

    // Piston fist + knuckle ram + glowing dorsal knuckle cells + articulated splayed fingers & thumb
    const fist=new T.Group()
    fist.position.set(0,-.72,-.04)
    elbow.add(fist)
    fist.add(makeMesh(bevelPlate([[-.25,.17],[.25,.17],[.28,-.17],[-.28,-.17]],.48,.03,.03),gold,0,-.04,0,0,0,0,true))
    fist.add(makeMesh(new T.BoxGeometry(.50,.18,.14),steel,0,-.06,-.28))
    for(const kx of [-.14,0,.14]){
      fist.add(makeMesh(new T.BoxGeometry(.07,.045,.04),arcMat,kx,.04,-.36))
    }
    const fingers=[]
    for(let fi=0;fi<4;fi++){
      const fxOff=-.165+fi*.11
      const fPivot=new T.Group()
      fPivot.position.set(fxOff,-.16,-.22)
      fPivot.add(makeMesh(new T.BoxGeometry(.085,.18,.10),gold,0,-.08,0))
      fPivot.add(makeMesh(new T.BoxGeometry(.075,.14,.09),steel,0,-.20,.03,.28,0,0))
      fist.add(fPivot)
      fingers.push(fPivot)
    }
    const thumb=new T.Group()
    thumb.position.set(-s*.26,-.10,-.04)
    thumb.rotation.z=s*.35
    thumb.add(makeMesh(new T.BoxGeometry(.09,.18,.10),gold,0,-.08,0))
    fist.add(thumb)

    fist.add(makeMesh(new T.CylinderGeometry(.13,.13,.08,14),arcMat,0,-.22,0))
    const palmFlame=makeThrusterCone(.11,.85)
    palmFlame.position.set(0,-.26,0)
    fist.add(palmFlame)

    arms.push({side:s,arm,elbow,fist,palmFlame,fingers,thumb})
  }

  // ---- LEGS (Left = -X, Right = +X) ----
  const legs=[]
  const bootFlames=[]
  const thighGeo=bevelPlate([[-.24,.34],[.24,.34],[.20,-.34],[-.20,-.34]],.50,.04,.035)
  const greaveGeo=bevelPlate([[-.24,.38],[.24,.38],[.30,-.38],[-.30,-.38]],.56,.042,.038)
  for(const s of [-1,1]){
    const thigh=new T.Group()
    thigh.position.set(s*.46,-.10,0)
    hips.add(thigh)

    thigh.add(makeMesh(new T.SphereGeometry(.26,12,10),joint,0,0,0))
    thigh.add(makeMesh(thighGeo,red,0,-.38,0,0,0,0,true))
    thigh.add(makeMesh(new T.BoxGeometry(.14,.56,.42),gold,s*.26,-.36,-.04))
    thigh.add(makeMesh(new T.CylinderGeometry(.045,.045,.52,8),chrome,s*.26,-.36,.18))

    const calf=new T.Group()
    calf.position.set(0,-.76,0)
    thigh.add(calf)

    // Sculpted knee guard + glowing cyan knee arc reactor
    calf.add(makeMesh(bevelPlate([[-.24,.14],[.24,.14],[.20,-.14],[-.20,-.14]],.18,.025,.02),gold,0,.04,-.30))
    calf.add(makeMesh(new T.TorusGeometry(.12,.025,8,14),steel,0,.04,-.40))
    calf.add(makeMesh(new T.CylinderGeometry(.10,.10,.07,14),arcMat,0,.04,-.41,PI*.5,0,0))
    // Tapered beveled shin greave + center seam panel + ankle shock-absorber collar + twin rear stabilizers
    calf.add(makeMesh(greaveGeo,red,0,-.38,.02,0,0,0,true))
    calf.add(makeMesh(new T.BoxGeometry(.09,.64,.08),gold,0,-.40,-.29))
    calf.add(makeMesh(new T.BoxGeometry(.58,.12,.64),gold,0,-.22,.02))
    calf.add(makeMesh(new T.BoxGeometry(.62,.12,.68),gold,0,-.62,.02))
    calf.add(makeMesh(new T.TorusGeometry(.27,.04,8,14),steel,0,-.72,.02,PI*.5,0,0))
    calf.add(makeMesh(new T.BoxGeometry(.20,.56,.24),steel,s*.29,-.40,.14))
    for(const pSide of [-1,1]){
      calf.add(makeMesh(new T.CylinderGeometry(.045,.045,.50,8),chrome,pSide*.18,-.46,.35))
      calf.add(makeMesh(new T.CylinderGeometry(.07,.07,.16,8),steel,pSide*.18,-.62,.35))
    }

    // Broad split-toe thruster boot + curved heel spur + sole thruster cone
    const foot=new T.Group()
    foot.position.set(0,-.82,0)
    calf.add(foot)
    foot.add(makeMesh(bevelPlate([[-.27,.10],[.27,.10],[.30,-.12],[-.30,-.12]],.78,.03,.025),redDark,0,-.06,-.08,0,0,0,true))
    foot.add(makeMesh(new T.BoxGeometry(.23,.17,.36),gold,s*-.14,-.08,-.50))
    foot.add(makeMesh(new T.BoxGeometry(.23,.17,.36),gold,s*.14,-.08,-.50))
    foot.add(makeMesh(new T.BoxGeometry(.40,.16,.30),steel,0,-.08,.36,.16,0,0))
    foot.add(makeMesh(new T.CylinderGeometry(.16,.16,.06,12),arcMat,0,-.18,-.06))
    const bootFlame=makeThrusterCone(.16,1.35)
    bootFlame.position.set(0,-.20,-.06)
    foot.add(bootFlame)
    bootFlames.push(bootFlame)

    legs.push({side:s,thigh,calf,foot,bootFlame})
  }

  return {
    root,hips,chest,head,arms,legs,backFlames,bootFlames,wingFins,
    mats:{red,gold,steel,arcMat,eyeMat,flameMat},
    reactorCore
  }
}

export function createVeronicaSystem(scene,{
  hero,fx,sound,notify,voice,damageArea,onShake
}={}){
  // 1. Orbital Veronica Drop-Pod (flaming entry capsule)
  const podGroup=new T.Group()
  podGroup.name='Veronica Orbital Drop-Pod'
  podGroup.visible=false
  podGroup.userData.noWarmReveal=true
  const podSteel=new T.MeshStandardMaterial({color:0x8f141c,metalness:.88,roughness:.22})
  const podGold=new T.MeshStandardMaterial({color:0xe5b84b,metalness:.92,roughness:.18})
  const flameMat=new T.MeshBasicMaterial({color:0xff7722,transparent:true,opacity:.78,blending:T.AdditiveBlending,depthWrite:false})
  const podBody=new T.Mesh(new T.CylinderGeometry(1.6,2.1,5.2,12),podSteel)
  const podCap=new T.Mesh(new T.ConeGeometry(1.6,1.9,12),podGold)
  podCap.position.y=3.55
  const podFlame=new T.Mesh(new T.ConeGeometry(2.4,7.5,12,1,true),flameMat)
  podFlame.position.y=6.2
  podGroup.add(podBody,podCap,podFlame)
  scene.add(podGroup)

  // 2. Detailed Sculpted Hulkbuster Mark 44 Exo-Frame mounted onto hero.root
  const hb=buildHulkbusterRig()
  const hbFrame=hb.root
  hbFrame.visible=false
  hbFrame.userData.noWarmReveal=true
  if(hero?.root)hero.root.add(hbFrame)

  // 3. Cinematic Mid-Air Suit-Up 6-Piece Convergence FX
  const suitUpGroup=new T.Group()
  suitUpGroup.name='Mid-Air Suit-Up Plates'
  suitUpGroup.visible=false
  suitUpGroup.userData.noWarmReveal=true
  const plates=[]
  const plateGeo=new T.BoxGeometry(.44,.52,.22)
  const plateOffsets=[
    new V(0,4.8,-9),new V(-6.5,2.4,-4),new V(6.5,2.4,-4),
    new V(-4.2,-2.2,5),new V(4.2,-2.2,5),new V(0,6.2,3.5)
  ]
  for(let i=0;i<6;i++){
    const m=new T.Mesh(plateGeo,i%2?podGold:podSteel)
    suitUpGroup.add(m)
    plates.push({mesh:m,start:plateOffsets[i]})
  }
  scene.add(suitUpGroup)

  // Flying Veronica Repair Pod Drone (orbits & beams cyan nanorepair energy mid-fight!)
  const repairDrone=new T.Group()
  repairDrone.visible=false
  repairDrone.userData.noWarmReveal=true
  const rdBody=new T.Mesh(new T.CylinderGeometry(.42,.36,.52,10),new T.MeshStandardMaterial({color:0xdde6f2,metalness:.84,roughness:.24}))
  const rdRing=new T.Mesh(new T.TorusGeometry(.55,.06,8,18),new T.MeshBasicMaterial({color:0x38e8ff}))
  rdRing.rotation.x=PI*.5
  const rdBeam=new T.Mesh(new T.ConeGeometry(.45,3.2,10,1,true),new T.MeshBasicMaterial({color:0x4ceeff,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false}))
  rdBeam.position.y=-1.6
  repairDrone.add(rdBody,rdRing,rdBeam)
  scene.add(repairDrone)

  // Grounded soft contact shadow disc beneath Hulkbuster
  const hbShadow=new T.Mesh(
    new T.CircleGeometry(1.55,20),
    new T.MeshBasicMaterial({color:0x02050a,transparent:true,opacity:.36,depthWrite:false})
  )
  hbShadow.rotation.x=-PI*.5
  hbShadow.position.y=.04
  hbFrame.add(hbShadow)

  // Item 39: Hulkbuster Replacement Part Drop Pod (arm/leg mid-air orbital delivery)
  const partPod=new T.Group()
  partPod.name='Veronica Replacement Part Pod'
  partPod.visible=false
  partPod.userData.noWarmReveal=true
  const partHull=new T.Mesh(new T.CylinderGeometry(.55,.72,2.1,10),podSteel)
  const partCap=new T.Mesh(new T.ConeGeometry(.55,.75,10),podGold)
  partCap.position.y=1.42
  const partLimb=new T.Mesh(new T.BoxGeometry(.48,1.15,.52),podSteel)
  partLimb.position.y=.1
  const partGoldBand=new T.Mesh(new T.BoxGeometry(.54,.24,.56),podGold)
  partGoldBand.position.y=-.18
  const partThruster=new T.Mesh(new T.ConeGeometry(.68,2.6,10,1,true),flameMat)
  partThruster.position.y=2.35
  partPod.add(partHull,partCap,partLimb,partGoldBand,partThruster)
  scene.add(partPod)

  let phase='idle' // 'idle' | 'dropping' | 'active'
  let dropTimer=0,armorHp=0,maxArmorHp=300,repairDone=false,partDropCooldown=0,partPodTimer=0
  let suitUpTimer=0
  let slamTimer=0,clapTimer=0,ramTimer=0,repairDroneTimer=0,unfoldTimer=0,hitFlashTimer=0,stride=0,repairPulseTimer=0
  let smBodyPitch=0,smHipY=1.42,smHipRoll=0,smChestPitch=.04,smChestYaw=0,smChestRoll=0
  const dropTarget=new V()
  const partStart=new V()

  function setNormalSuitVisible(on){
    if(hero?.pivot)hero.pivot.visible=!!on
  }

  function deployOrEject(playerPos){
    if(phase==='active'){
      phase='idle'
      armorHp=0
      hbFrame.visible=false
      repairDrone.visible=false
      partPod.visible=false
      setNormalSuitVisible(true)
      fx?.wave?.(playerPos.clone().setY(playerPos.y+1.2),9)
      sound?.impact?.(false)
      notify?.('HULKBUSTER EJECTED   /   Returning to agile flight frame',1.6)
      return 'ejected'
    }
    if(phase==='dropping')return 'dropping'
    phase='dropping'
    dropTimer=1.15
    dropTarget.copy(playerPos)
    podGroup.visible=true
    podGroup.position.set(playerPos.x,playerPos.y+110,playerPos.z)
    notify?.('VERONICA DEPLOYED   /   Hulkbuster orbital drop-pod inbound!',2.0)
    voice?.('Veronica orbital pod released. Hulkbuster Mark 44 on final approach!',true)
    return 'dropping'
  }

  function triggerMidAirSuitUp(playerPos,label='MID-AIR SUIT-UP'){
    suitUpTimer=.72
    suitUpGroup.visible=true
    suitUpGroup.position.copy(playerPos)
    sound?.prime?.(0)
    fx?.flash?.(playerPos.clone().setY(playerPos.y+1.2),0x5cecff,2.0,.14)
    notify?.(`${label}   /   Modular armor plates locked mid-flight!`,1.6)
  }

  function requestRepairPartPod(playerPos,partLabel='Replacement Gauntlet'){
    if(phase!=='active'||partPodTimer>0||partDropCooldown>0)return false
    partPodTimer=.95
    partDropCooldown=14
    partStart.set(playerPos.x+3.5,playerPos.y+72,playerPos.z-3.5)
    partPod.position.copy(partStart)
    partPod.visible=true
    sound?.prime?.(1)
    notify?.(`VERONICA PART POD   /   ${partLabel} dropping from orbit!`,1.9)
    voice?.('Veronica, give me a hand. Deploying replacement Hulkbuster limb pod.',true)
    return true
  }

  function deployRepairDrone(playerPos){
    repairDroneTimer=2.8
    repairDrone.visible=true
    repairPulseTimer=.95
    armorHp=min(maxArmorHp,armorHp+Math.round(maxArmorHp*.5))
    fx?.wave?.(playerPos.clone().setY(playerPos.y+1.5),11)
    notify?.('VERONICA REPAIR POD   /   +50% Hulkbuster Armor restored!',1.8)
    voice?.('Deploying replacement Hulkbuster plating from Veronica.',true)
    return true
  }

  function absorbDamage(amount,playerPos){
    if(phase!=='active'||armorHp<=0)return amount
    const absorbed=min(armorHp,amount)
    armorHp-=absorbed
    hitFlashTimer=.18
    const leftover=amount-absorbed
    if(armorHp<maxArmorHp*.45&&!repairDone&&armorHp>0){
      repairDone=true
      requestRepairPartPod(playerPos,'Jackhammer Arm Pod')
    }
    if(armorHp<=0){
      phase='idle'
      hbFrame.visible=false
      repairDrone.visible=false
      setNormalSuitVisible(true)
      fx?.wave?.(playerPos.clone().setY(playerPos.y+1.4),14)
      notify?.('HULKBUSTER DEPLETED   /   Auto-ejecting into primary suit!',1.8)
    }
    return leftover
  }

  function seismicSlam(playerPos,heading){
    if(phase!=='active')return false
    slamTimer=.78
    const center=playerPos.clone().addScaledVector(heading,3.5)
    fx?.wave?.(center,20)
    fx?.hit?.(center,new V(0,1,0),2.6)
    sound?.impact?.(true)
    onShake?.(.18,.26)
    damageArea?.(center,18,110,heading,'shock',true)
    notify?.('HULKBUSTER SEISMIC SLAM!',1.2)
    return true
  }

  function thunderclap(playerPos,heading){
    if(phase!=='active')return false
    clapTimer=.68
    const dir=heading.clone().normalize()
    const center=playerPos.clone().addScaledVector(dir,5.5).setY(playerPos.y+1.5)
    fx?.wave?.(center,26)
    fx?.hit?.(center,dir,2.8)
    sound?.thunderclap?.()
    sound?.impact?.(true)
    onShake?.(.24,.30)
    damageArea?.(center,22,135,dir,'shock',true)
    notify?.('HULKBUSTER TWIN-ARM THUNDERCLAP!',1.5)
    return true
  }

  function jetRam(playerPos,vel,heading){
    if(phase!=='active')return false
    ramTimer=.62
    const dir=heading.clone().setY(0).normalize()
    vel?.addScaledVector(dir,38)
    fx?.wave?.(playerPos.clone().setY(playerPos.y+1.3),14)
    sound?.sonicBoom?.()
    onShake?.(.16,.20)
    damageArea?.(playerPos.clone().addScaledVector(dir,5),12,95,dir,'shock',true)
    notify?.('HULKBUSTER JET-RAM CHARGE!',1.2)
    return true
  }

  function animateHulkbuster(dt,time,anim={}){
    // Always keep normal Iron Man armor completely hidden while Hulkbuster is active
    setNormalSuitVisible(false)

    const vel=anim.vel
    const horizSpeed=vel?Math.hypot(vel.x,vel.z):0
    const flying=!!anim.flying
    const boost=anim.boost??0
    const aim=anim.aim??0
    const fire=anim.fire??0
    const pitch=anim.pitch??0
    const bank=anim.bank??0
    const walking=!flying&&horizSpeed>.35

    if(walking){
      stride+=dt*min(12,2.8+horizSpeed*.52)
    }else if(anim.stridePhase!==undefined&&anim.stridePhase>0){
      stride=anim.stridePhase*PI*2
    }

    const walkBlend=walking?min(1,horizSpeed/6):0
    const breath=sin(time*2.2)
    const arcPulse=2.4+.7*sin(time*4.5)
    hb.mats.arcMat.emissiveIntensity=repairPulseTimer>0?4.8:hitFlashTimer>0?4.2:arcPulse
    hb.mats.eyeMat.emissiveIntensity=hitFlashTimer>0?5.2:3.4+.4*sin(time*3.1)
    if(hitFlashTimer>0){
      hitFlashTimer=max(0,hitFlashTimer-dt)
      hb.mats.red.emissive.setHex(hitFlashTimer>0?0xff6622:0x000000)
      hb.mats.red.emissiveIntensity=hitFlashTimer>0?(hitFlashTimer/.18)*.85:0
    }else if(repairPulseTimer>0){
      repairPulseTimer=max(0,repairPulseTimer-dt)
      hb.mats.red.emissive.setHex(0x38dcff)
      hb.mats.red.emissiveIntensity=repairPulseTimer*.75
    }else{
      hb.mats.red.emissiveIntensity=0
    }

    // 1. Orbital drop-pod unfold / hydraulic settle
    let unfoldScale=1,unfoldCrouch=0
    if(unfoldTimer>0){
      unfoldTimer=max(0,unfoldTimer-dt)
      const u=1-unfoldTimer/.55
      const ease=1-(1-u)*(1-u)*(1-u)
      unfoldScale=.86+.14*ease
      unfoldCrouch=(1-ease)*.36
    }
    hbFrame.scale.setScalar(unfoldScale)

    // 2. Target torso posture with smooth exponential damping
    let hipY=1.42-unfoldCrouch+breath*.028
    let hipRoll=0
    let chestPitch=.04+breath*.02
    let chestYaw=0
    let chestRoll=0
    let bodyPitch=0

    const sw=sin(stride)
    if(walkBlend>.01){
      hipY+=abs(sw)*.095*walkBlend
      hipRoll=sw*.055*walkBlend
      chestYaw=-sw*.13*walkBlend
      chestPitch+=.08*walkBlend
      chestRoll=-sw*.04*walkBlend
    }

    if(flying){
      const spdLean=min(.88,.22+horizSpeed*.009+boost*.34)
      bodyPitch=-spdLean
      hipY=1.48+sin(time*3.8)*.04
      chestRoll=bank*.24
      chestPitch=-.18-boost*.12
    }

    // Twin-Arm Thunderclap animation (arms whip wide -> thunderous clap ahead!)
    let clapSpread=0,clapArmX=0,clapChestPitch=0
    if(clapTimer>0){
      clapTimer=max(0,clapTimer-dt)
      const t=1-clapTimer/.68
      if(t<.36){
        const k=t/.36
        clapSpread=1.35*k;clapArmX=-1.45*k;clapChestPitch=-.22*k
      }else if(t<.56){
        const k=(t-.36)/.20,snap=k*k
        clapSpread=1.35-1.78*snap;clapArmX=-1.45-.12*snap;clapChestPitch=-.22+.52*snap
      }else{
        const k=1-(t-.56)/.44
        clapSpread=-.43*k;clapArmX=-1.57*k;clapChestPitch=.30*k
      }
    }

    // Jet-Ram Charge posture (shoulders hunkered forward, pistons locked!)
    const ramActive=ramTimer>0
    if(ramTimer>0)ramTimer=max(0,ramTimer-dt)

    // Combat actions from pilot-actions (jab, hook, uppercut, combo, block, lift, throw, slam)
    const act=anim.action||''
    const actPhase=anim.phase??0
    const actHand=anim.hand??1
    const isPunching=['jab','cross','hook','uppercut','punch','combo','strike','smash','bash','blade'].some(w=>act.includes(w))
    const isBlocking=act==='block'||act==='guard'
    const isHolding=!!anim.holding
    let punchTwist=0
    if(isPunching&&slamTimer<=0&&clapTimer<=0){
      const snap=sin(min(1,actPhase*1.35)*PI)
      punchTwist=-actHand*.46*snap
      chestPitch+=.18*snap
    }
    if(ramActive){
      bodyPitch=-.46;chestPitch+=.24
    }

    // Seismic Slam animation: wind-up -> smash -> hydraulic recovery
    let slamArmPitch=0,slamElbowPitch=0,slamChestPitch=0
    if(slamTimer>0){
      slamTimer=max(0,slamTimer-dt)
      const t=1-slamTimer/.78
      if(t<.28){
        const k=t/.28
        slamArmPitch=-2.45*k;slamElbowPitch=-.45*k;slamChestPitch=-.28*k;hipY+=.18*k
      }else if(t<.52){
        const k=(t-.28)/.24,smash=k*k
        slamArmPitch=-2.45+3.35*smash;slamElbowPitch=-.45+.30*smash;slamChestPitch=-.28+.86*smash;hipY-=.44*smash
      }else{
        const k=1-(t-.52)/.48
        slamArmPitch=.90*k;slamElbowPitch=-.15*k;slamChestPitch=.58*k;hipY-=.44*k
      }
    }

    // Contact shadow visibility & scale
    hbShadow.visible=!flying||boost<.5
    if(hbShadow.visible){
      const shScale=flying?1.35:1+abs(hipY-1.42)*.25
      hbShadow.scale.setScalar(shScale)
    }

    smBodyPitch=damp(smBodyPitch,bodyPitch,11,dt)
    smHipY=damp(smHipY,hipY,14,dt)
    smHipRoll=damp(smHipRoll,hipRoll,12,dt)
    smChestPitch=damp(smChestPitch,chestPitch+slamChestPitch+clapChestPitch,13,dt)
    smChestYaw=damp(smChestYaw,chestYaw+punchTwist,16,dt)
    smChestRoll=damp(smChestRoll,chestRoll,11,dt)

    hbFrame.rotation.set(smBodyPitch,0,0)
    hb.hips.position.y=smHipY
    hb.hips.rotation.set(0,0,smHipRoll)
    hb.chest.rotation.set(smChestPitch,smChestYaw,smChestRoll)
    hb.head.rotation.set(T.MathUtils.clamp(-pitch*.42,-.28,.28),-smChestYaw*.65,0)

    // Legs articulation
    for(const leg of hb.legs){
      const ph=leg.side<0?stride:stride+PI
      const lsw=sin(ph),lcw=cos(ph)
      if(flying||ramActive){
        leg.thigh.rotation.set(.16+boost*.18+(leg.side<0?.04:-.04),0,leg.side*.08)
        leg.calf.rotation.set(.26+boost*.12,0,0)
        leg.foot.rotation.set(.42,0,0)
      }else if(slamTimer>0||clapTimer>0){
        const crouch=max(0,.42-abs(smHipY-1.42))
        leg.thigh.rotation.set(-.52+crouch*.4,0,leg.side*.14)
        leg.calf.rotation.set(.68,0,0)
        leg.foot.rotation.set(-.18,0,0)
      }else{
        const tRot=lsw*.52*walkBlend
        const kRot=max(0,-lcw)*.64*walkBlend
        const fRot=-(tRot+kRot*.4)*walkBlend
        leg.thigh.rotation.set(tRot,0,leg.side*.04)
        leg.calf.rotation.set(kRot,0,0)
        leg.foot.rotation.set(fRot,0,0)
      }
      const flameOn=flying||boost>.05||ramActive
      leg.bootFlame.visible=flameOn
      if(flameOn){
        const s=0.75+boost*.95+(ramActive?.65:0)+.22*sin(time*28+leg.side)
        leg.bootFlame.scale.set(1,s,1)
      }
    }

    // Arms & articulated fingers — FULL combat pose library!
    for(const a of hb.arms){
      const ph=a.side<0?stride+PI:stride
      const asw=sin(ph)
      let armX=-.06,armZ=a.side*.16,elbowX=-.28
      let curl=.32
      if(walkBlend>.01){
        armX=asw*.44*walkBlend
        elbowX=-.26-max(0,asw)*.26*walkBlend
        curl=.52
      }
      if(flying){
        armX=.34+boost*.26
        armZ=a.side*(.26+boost*.08)
        elbowX=-.24
        curl=.14
      }
      if(isHolding){
        // Overhead heavy car lift posture!
        armX=-2.55;elbowX=-.32;armZ=a.side*.22;curl=.95
      }else if(isBlocking){
        // Crossed twin-gauntlet chest guard!
        armX=-1.18;elbowX=-1.52;armZ=a.side*-.42;curl=1.0
      }else if(ramActive){
        // Shoulder-first juggernaut bull rush!
        armX=-1.35;elbowX=-1.15;armZ=a.side*.22;curl=1.0
      }else if(isPunching){
        const isLead=(a.side===actHand)||(a.side>0&&actHand===0)
        const snap=sin(min(1,actPhase*1.35)*PI)
        if(isLead){
          if(act.includes('upper')){
            armX=T.MathUtils.lerp(.35,-2.15,snap);elbowX=T.MathUtils.lerp(-1.15,-.32,snap);armZ=a.side*.06
          }else if(act.includes('hook')){
            armX=T.MathUtils.lerp(-.85,-1.55,snap);elbowX=-1.05;armZ=T.MathUtils.lerp(a.side*.82,a.side*-.28,snap)
          }else{
            armX=T.MathUtils.lerp(-.42,-1.68,snap);elbowX=T.MathUtils.lerp(-1.2,-.08,snap);armZ=a.side*.08
          }
          curl=1.0
        }else{
          // Guarding opposite fist pulled tightly to ribs
          armX=-.72;elbowX=-1.45;armZ=a.side*.24;curl=.9
        }
      }
      const aimingRight=a.side>0&&(aim>.05||fire>.05)&&!isPunching&&!isBlocking&&!isHolding
      if(aimingRight||aim>.35){
        const blend=max(aim,fire)
        const recoil=fire>.2?sin(time*34)*.14:0
        armX=T.MathUtils.lerp(armX,-PI*.48+pitch*.65+recoil,blend)
        elbowX=T.MathUtils.lerp(elbowX,-.08,blend)
        armZ=T.MathUtils.lerp(armZ,a.side*.08,blend)
        curl=T.MathUtils.lerp(curl,-.18,blend)
        a.palmFlame.visible=fire>.2
        if(a.palmFlame.visible)a.palmFlame.scale.set(1,.9+.3*sin(time*42),1)
      }else{
        a.palmFlame.visible=(flying&&boost>.35)||ramActive
        if(a.palmFlame.visible)a.palmFlame.scale.set(.85,.65+.25*sin(time*32+a.side),1)
      }
      if(clapTimer>0){
        armX=clapArmX;elbowX=-.18;armZ=a.side*clapSpread;curl=.05
      }
      if(slamTimer>0){
        armX=slamArmPitch;elbowX=slamElbowPitch;armZ=a.side*.22;curl=.95
      }
      a.arm.rotation.set(armX,0,armZ)
      a.elbow.rotation.set(elbowX,0,0)
      for(let fi=0;fi<a.fingers.length;fi++){
        a.fingers[fi].rotation.x=curl+(fi*.05)
      }
      a.thumb.rotation.x=curl*.6
    }

    // Back Veronica jetpack thruster cones & flaring wing-fins
    for(let i=0;i<hb.backFlames.length;i++){
      const fl=hb.backFlames[i]
      fl.visible=flying||boost>.05
      if(fl.visible){
        const sy=.8+boost*1.35+.24*sin(time*30+i*1.9)
        fl.scale.set(1+boost*.25,sy,1+boost*.25)
      }
    }
    const wingOpen=flying?(.28+boost*.48):.02
    for(const wf of hb.wingFins){
      wf.pivot.rotation.y=damp(wf.pivot.rotation.y,wf.side*-wingOpen,10,dt)
      wf.pivot.rotation.z=damp(wf.pivot.rotation.z,wf.side*(flying?.18+boost*.16:-.12),10,dt)
    }
  }

  function update(dt,time,playerPos,anim={}){
    if(phase==='dropping'){
      dropTimer=max(0,dropTimer-dt)
      const u=1-dropTimer/1.15
      podGroup.position.set(playerPos.x,playerPos.y+110*(1-u*u),playerPos.z)
      podGroup.rotation.y+=dt*6
      if(dropTimer<=0){
        podGroup.visible=false
        phase='active'
        armorHp=maxArmorHp
        repairDone=false
        unfoldTimer=.55
        hbFrame.visible=true
        setNormalSuitVisible(false)
        fx?.wave?.(playerPos.clone().setY(playerPos.y+1.2),18)
        fx?.hit?.(playerPos.clone().setY(playerPos.y+.4),new V(0,1,0),2.2)
        sound?.impact?.(true)
        onShake?.(.16,.24)
        damageArea?.(playerPos,14,75,new V(0,1,0),'shock',true)
        notify?.('HULKBUSTER MK 44 ONLINE   /   300 Armor HP · [J] Seismic Slam · [Ctrl+V] Eject',2.4)
      }
    }else if(phase==='active'){
      hbFrame.visible=true
      animateHulkbuster(dt,time,anim)
    }else if(hero?.pivot&&!hero.pivot.visible){
      setNormalSuitVisible(true)
    }

    if(partDropCooldown>0)partDropCooldown=max(0,partDropCooldown-dt)
    if(partPodTimer>0){
      partPodTimer=max(0,partPodTimer-dt)
      const u=1-partPodTimer/.95
      const ease=u*u
      const targetPt=new V(playerPos.x+.95,playerPos.y+1.95,playerPos.z)
      partPod.position.lerpVectors(partStart,targetPt,ease)
      partPod.rotation.y+=dt*8
      if(partPodTimer<=0){
        partPod.visible=false
        repairPulseTimer=1.25
        armorHp=min(maxArmorHp,armorHp+Math.round(maxArmorHp*.5))
        fx?.wave?.(targetPt,12)
        fx?.flash?.(targetPt,0x66f0ff,2.8,.16)
        sound?.latch?.(4)
        sound?.impact?.(false)
        onShake?.(.12,.16)
        notify?.('REPLACEMENT LIMB LOCKED   /   +50% Hulkbuster Armor restored!',2.0)
      }
    }

    if(repairDroneTimer>0){
      repairDroneTimer=max(0,repairDroneTimer-dt)
      const a=time*3.4
      repairDrone.position.set(playerPos.x+Math.cos(a)*2.6,playerPos.y+3.3+Math.sin(time*4)*.25,playerPos.z+Math.sin(a)*2.6)
      repairDrone.rotation.y=-a
      if(repairDroneTimer<=0)repairDrone.visible=false
    }

    if(suitUpTimer>0){
      suitUpTimer=max(0,suitUpTimer-dt)
      const u=1-suitUpTimer/.72
      const ease=1-(1-u)*(1-u)
      suitUpGroup.position.copy(playerPos)
      for(const p of plates){
        p.mesh.position.lerpVectors(p.start,new V(0,1.2,0),ease)
        p.mesh.rotation.set(time*8*(1-ease),time*10*(1-ease),0)
      }
      if(suitUpTimer<=0){
        suitUpGroup.visible=false
        fx?.wave?.(playerPos.clone().setY(playerPos.y+1.2),6.5)
        fx?.flash?.(playerPos.clone().setY(playerPos.y+1.2),0xffcf5c,1.8,.12)
        sound?.impact?.(false)
      }
    }
  }

  function reset(){
    phase='idle';armorHp=0;repairDone=false;suitUpTimer=0;partDropCooldown=0;partPodTimer=0
    slamTimer=0;clapTimer=0;ramTimer=0;repairDroneTimer=0;unfoldTimer=0;hitFlashTimer=0;repairPulseTimer=0
    smBodyPitch=0;smHipY=1.42;smHipRoll=0;smChestPitch=.04;smChestYaw=0;smChestRoll=0
    podGroup.visible=false;hbFrame.visible=false;suitUpGroup.visible=false;repairDrone.visible=false;partPod.visible=false
    hbFrame.rotation.set(0,0,0);hbFrame.scale.setScalar(1)
    setNormalSuitVisible(true)
  }

  return {
    deployOrEject,triggerMidAirSuitUp,absorbDamage,seismicSlam,thunderclap,jetRam,deployRepairDrone,requestRepairPartPod,update,reset,
    get active(){return phase==='active'},
    get dropping(){return phase==='dropping'},
    get armorHp(){return Math.ceil(armorHp)},
    get maxArmorHp(){return maxArmorHp},
    get rig(){return hb}
  }
}
