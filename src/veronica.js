import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3,{sin,cos,PI,max,min,abs}=Math
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-dt*rate))

// Merge direct static Mesh children that share the exact same material inside a single bone group.
// Animated children (joints, flames, reactorCore, contact shadow) are passed in `skip` and untouched.
function mergeBoneMeshes(group,skip=null){
  const buckets=new Map()
  const removeList=[]
  for(const ch of group.children){
    if(!ch.isMesh||Array.isArray(ch.material)||ch.userData?.noMerge||(skip&&skip.has(ch)))continue
    const key=ch.material.uuid+'|'+(ch.castShadow?1:0)+'|'+(ch.receiveShadow?1:0)
    if(!buckets.has(key))buckets.set(key,{mat:ch.material,cast:ch.castShadow,recv:ch.receiveShadow,items:[]})
    buckets.get(key).items.push(ch)
  }
  for(const b of buckets.values()){
    if(b.items.length<2)continue
    const geos=[]
    for(const m of b.items){
      m.updateMatrix()
      let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
      if(!g.attributes.normal)g.computeVertexNormals()
      g.applyMatrix4(m.matrix)
      // Keep matching position/normal attributes so mergeGeometries never fails across Box/Extrude/Cylinder mixes
      for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k)
      if(m.matrix.determinant()<0){
        const pos=g.attributes.position,norm=g.attributes.normal
        for(let i=0;i<pos.count;i+=3){
          for(let c=0;c<3;c++){
            const p1=pos.array[(i+1)*3+c]
            pos.array[(i+1)*3+c]=pos.array[(i+2)*3+c]
            pos.array[(i+2)*3+c]=p1
            if(norm){
              const n1=norm.array[(i+1)*3+c]
              norm.array[(i+1)*3+c]=norm.array[(i+2)*3+c]
              norm.array[(i+2)*3+c]=n1
            }
          }
        }
        pos.needsUpdate=true
        if(norm)norm.needsUpdate=true
      }
      geos.push(g)
      removeList.push(m)
    }
    const merged=mergeGeometries(geos,false)
    for(const g of geos)g.dispose()
    if(!merged){
      continue
    }
    merged.computeBoundingSphere()
    const mesh=new T.Mesh(merged,b.mat)
    mesh.castShadow=b.cast
    mesh.receiveShadow=b.recv
    for(const m of b.items)group.remove(m)
    group.add(mesh)
  }
  void removeList
}

// Crisp low-bevel machined armor plate helper matching AEGIS's sharp Mark-series aesthetic
function bevelPlate(pts,depth=.12,bevel=.015,bevelThickness=.016,bevelSegments=1){
  const s=new T.Shape()
  s.moveTo(pts[0][0],pts[0][1])
  for(let i=1;i<pts.length;i++)s.lineTo(pts[i][0],pts[i][1])
  s.closePath()
  const g=new T.ExtrudeGeometry(s,{
    depth,bevelEnabled:true,bevelSize:bevel,bevelThickness,bevelSegments,curveSegments:4
  })
  g.translate(0,0,-depth*.5)
  return g
}

// Orbital "Veronica" Hulkbuster Mark 44 Deployment (Ctrl + V)
// + Cinematic Mid-Air Suit-Up & Emergency Suit Swap (Ctrl + E)
// Sharp faceted composite Hulkbuster rig matching AEGIS's angular metallic aesthetic.
// Hides hero.pivot completely while active so normal armor parts never clip through.

function buildHulkbusterRig(){
  const root=new T.Group()
  root.name='Veronica Hulkbuster Mk 44 Rig'
  root.visible=false

  // Materials — high-gloss anodized candy crimson, brushed satin gold, gunmetal titanium, dark carbon joints, razor cyan arc
  const red=new T.MeshStandardMaterial({color:0x9b1219,metalness:.92,roughness:.17})
  const redDark=new T.MeshStandardMaterial({color:0x4c090e,metalness:.89,roughness:.24})
  const gold=new T.MeshStandardMaterial({color:0xe2b144,metalness:.95,roughness:.15})
  const steel=new T.MeshStandardMaterial({color:0x2f3846,metalness:.92,roughness:.23})
  const chrome=new T.MeshStandardMaterial({color:0xc2cedd,metalness:.97,roughness:.12})
  const joint=new T.MeshStandardMaterial({color:0x11151d,metalness:.78,roughness:.44})
  const arcMat=new T.MeshStandardMaterial({color:0x78f4ff,emissive:0x32dcff,emissiveIntensity:3.2,metalness:.18,roughness:.10})
  const eyeMat=new T.MeshStandardMaterial({color:0xb8fcff,emissive:0x5cecff,emissiveIntensity:4.0,metalness:.1,roughness:.08})
  const flameMat=new T.MeshBasicMaterial({color:0x48dcff,transparent:true,opacity:.78,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  const coreFlameMat=new T.MeshBasicMaterial({color:0xf2fdff,transparent:true,opacity:.92,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})

  const makeMesh=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,shadow=false)=>{
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z)
    if(rx||ry||rz)m.rotation.set(rx,ry,rz)
    if(shadow){m.castShadow=true;m.receiveShadow=true}
    return m
  }

  const makeThrusterCone=(radius,len)=>{
    const g=new T.Group()
    const outer=new T.Mesh(new T.ConeGeometry(radius*.86,len*1.08,12,1,true),flameMat)
    outer.position.y=-len*.54;outer.rotation.x=PI
    const inner=new T.Mesh(new T.ConeGeometry(radius*.42,len*.78,8,1,true),coreFlameMat)
    inner.position.y=-len*.39;inner.rotation.x=PI
    g.add(outer,inner)
    g.visible=false
    return g
  }

  // Local -Z is front of pilot, +Z is back of pilot (matches hero.root convention)
  // ---- HIPS / PELVIS ----
  const hips=new T.Group()
  hips.position.set(0,1.42,0)
  root.add(hips)

  hips.add(makeMesh(new T.CylinderGeometry(.50,.46,.32,8),joint,0,0,0,0,PI*.125,0,true))
  // Sharp angular beveled codpiece + stepped gold chevron
  const codGeo=bevelPlate([[-.25,.22],[.25,.22],[.17,-.20],[0,-.31],[-.17,-.20]],.54,.014,.016)
  hips.add(makeMesh(codGeo,red,0,-.04,-.06,0,0,0,true))
  const codGold=bevelPlate([[-.17,.08],[.17,.08],[.11,-.15],[0,-.23],[-.11,-.15]],.07,.010,.012)
  hips.add(makeMesh(codGold,gold,0,-.08,-.35))
  // Sharp faceted waist belt + dorsal spine buckle
  const beltGeo=bevelPlate([[-.54,.085],[.54,.085],[.49,-.085],[-.49,-.085]],.66,.014,.015)
  hips.add(makeMesh(beltGeo,gold,0,.17,0,0,0,0,true))
  hips.add(makeMesh(bevelPlate([[-.26,.14],[.26,.14],[.19,-.14],[-.19,-.14]],.18,.012,.014),steel,0,.04,.35))
  // Sleek angled hip armor skirts & recessed chrome hydraulic struts
  const skirtGeo=bevelPlate([[-.18,.28],[.22,.20],[.28,-.26],[-.16,-.32]],.54,.014,.016)
  for(const s of [-1,1]){
    hips.add(makeMesh(skirtGeo,red,s*.54,-.06,0,0,0,s*-.28,true))
    hips.add(makeMesh(bevelPlate([[-.05,.24],[.05,.24],[.06,-.24],[-.06,-.24]],.58,.008,.01),gold,s*.67,-.08,0,0,0,s*-.28))
    hips.add(makeMesh(new T.CylinderGeometry(.04,.04,.46,8),chrome,s*.46,.12,.14,.28,0,s*-.15))
    hips.add(makeMesh(new T.CylinderGeometry(.036,.036,.38,8),chrome,s*.45,.12,-.14,-.24,0,s*-.15))
  }

  // ---- TORSO / CHEST ----
  const chest=new T.Group()
  chest.position.set(0,.22,0)
  hips.add(chest)

  // Segmented hydraulic V-taper abdomen & crisp angled gold ribs
  chest.add(makeMesh(new T.CylinderGeometry(.52,.43,.46,8),joint,0,.18,0,0,PI*.125,0,true))
  for(const [ay,aw,mat] of [[.12,.84,redDark],[.25,.92,gold],[.37,1.02,steel]]){
    const abGeo=bevelPlate([[-aw*.5,.058],[aw*.5,.058],[aw*.42,-.058],[-aw*.42,-.058]],.52,.012,.013)
    chest.add(makeMesh(abGeo,mat,0,ay,-.05))
  }
  for(const s of [-1,1]){
    chest.add(makeMesh(new T.CylinderGeometry(.044,.044,.50,8),chrome,s*.45,.22,-.17,.14,0,s*-.22))
    chest.add(makeMesh(new T.CylinderGeometry(.044,.044,.50,8),chrome,s*.45,.22,.15,-.14,0,s*-.22))
  }

  // Sharp faceted broad chest carapace (crisp chiseled octagonal silhouette)
  const chestCoreGeo=bevelPlate([
    [-.60,.52],[.60,.52],[.88,.22],[.76,-.34],[.44,-.48],[-.44,-.48],[-.76,-.34],[-.88,.22]
  ],.84,.022,.024)
  chest.add(makeMesh(chestCoreGeo,red,0,.80,0,0,0,0,true))
  // Sharp stepped upper hood carapace (faceted trapezoidal armor shell)
  const hoodPlateGeo=bevelPlate([[-.56,.26],[.56,.26],[.74,-.14],[.46,-.32],[-.46,-.32],[-.74,-.14]],.66,.02,.022)
  chest.add(makeMesh(hoodPlateGeo,red,0,1.16,.04,-.24,0,0,true))
  chest.add(makeMesh(bevelPlate([[-.48,.18],[.48,.18],[.62,-.06],[-.62,-.06]],.34,.014,.015),gold,0,1.25,.12,-.28,0,0))
  // Razor-angled layered pectoral armor plates with thin chamfered gold trim seams
  const pecGeo=bevelPlate([[0,.24],[.54,.17],[.64,-.15],[.14,-.28],[0,-.18]],.15,.014,.015)
  const pecTrimGeo=bevelPlate([[0,.035],[.52,.02],[.48,-.035],[0,-.025]],.05,.006,.008)
  for(const s of [-1,1]){
    const pec=makeMesh(pecGeo,red,s*.16,.84,-.47,-.18,s*.26,0,true)
    if(s<0)pec.scale.x=-1
    const pecTrim=makeMesh(pecTrimGeo,gold,s*.18,1.02,-.51,-.20,s*.26,s*-.08)
    if(s<0)pecTrim.scale.x=-1
    chest.add(pec,pecTrim)
  }
  // Sharp hexagonal sternum framing the Arc Reactor
  chest.add(makeMesh(bevelPlate([[-.34,.20],[.34,.20],[.26,-.22],[0,-.30],[-.26,-.22]],.16,.014,.015),redDark,0,.78,-.51))
  chest.add(makeMesh(bevelPlate([[-.48,.055],[.48,.055],[.38,-.055],[-.38,-.055]],.14,.010,.012),gold,0,.49,-.49,.14,0,0))
  // Angular armored collar framing the helmet (sharp faceted cowl replacing thick torus ring)
  chest.add(makeMesh(bevelPlate([[-.58,.18],[.58,.18],[.46,-.16],[-.46,-.16]],.40,.016,.018),redDark,0,1.38,.30,.28,0,0))
  for(const s of [-1,1]){
    // Swept beveled clavicle roll-guards & neck hydraulic struts
    chest.add(makeMesh(bevelPlate([[-.08,.30],[.08,.30],[.11,-.30],[-.11,-.30]],.10,.01,.012),gold,s*.55,1.18,-.22,.40,s*-.18,s*.52))
    chest.add(makeMesh(new T.CylinderGeometry(.03,.036,.36,8),chrome,s*.28,1.24,-.12,-.18,0,s*.28))
    chest.add(makeMesh(bevelPlate([[-.12,.045],[.12,.045],[.16,-.045],[-.16,-.045]],.50,.01,.012),steel,s*.68,1.30,.02,0,0,s*-.24))
    // Crisp angled titanium power conduit into dorsal jetpack
    chest.add(makeMesh(new T.CylinderGeometry(.038,.038,.56,8),chrome,s*.50,1.24,.28,PI*.42,0,s*-.18))
  }

  // Recessed hexagonal turbine Arc Reactor with 8 razor cooling vanes
  const reactorGroup=new T.Group()
  reactorGroup.position.set(0,.80,-.61)
  reactorGroup.add(makeMesh(new T.CylinderGeometry(.26,.22,.13,6),steel,0,0,0,PI*.5,PI/6,0))
  reactorGroup.add(makeMesh(new T.TorusGeometry(.22,.038,6,6),gold,0,0,-.045,0,0,PI/6))
  const reactorCore=makeMesh(new T.CylinderGeometry(.175,.175,.07,16),arcMat,0,0,-.055,PI*.5,0,0)
  reactorGroup.add(reactorCore)
  reactorGroup.add(makeMesh(new T.TorusGeometry(.095,.016,6,12),chrome,0,0,-.09))
  for(let vi=0;vi<8;vi++){
    const a=vi*PI/4
    reactorGroup.add(makeMesh(new T.BoxGeometry(.022,.14,.025),steel,cos(a)*.14,sin(a)*.14,-.082,0,0,a+PI*.5))
  }
  chest.add(reactorGroup)

  // Sharp shoulder micro-repulsor intakes & recessed illuminated gill slits
  for(const s of [-1,1]){
    chest.add(makeMesh(bevelPlate([[-.15,.10],[.15,.10],[.12,-.10],[-.12,-.10]],.22,.01,.012),steel,s*.60,1.25,-.24,-.12,0,s*.16))
    chest.add(makeMesh(new T.CylinderGeometry(.068,.068,.06,6),arcMat,s*.60,1.25,-.38,PI*.5,0,0))
    chest.add(makeMesh(bevelPlate([[-.08,.14],[.08,.14],[.07,-.14],[-.07,-.14]],.10,.008,.008),joint,s*.58,.76,-.48))
    for(const vy of [.84,.76,.68]){
      chest.add(makeMesh(new T.BoxGeometry(.11,.026,.04),arcMat,s*.58,vy,-.54))
    }
  }

  // Sharp twin-nacelle Veronica Jetpack (+Z back) with swept delta aero-stabilizer wings
  const jetpack=new T.Group()
  jetpack.position.set(0,.78,.50)
  chest.add(jetpack)
  jetpack.add(makeMesh(bevelPlate([[-.54,.44],[.54,.44],[.64,-.12],[.48,-.40],[-.48,-.40],[-.64,-.12]],.32,.018,.02),redDark,0,0,.04,0,0,0,true))
  jetpack.add(makeMesh(bevelPlate([[-.56,.065],[.56,.065],[.48,-.065],[-.48,-.065]],.38,.012,.014),gold,0,.40,.06))
  // Recessed central hexagonal dorsal arc node + machined spine vertebrae
  jetpack.add(makeMesh(new T.CylinderGeometry(.16,.18,.12,6),steel,0,.08,.24,PI*.5,PI/6,0))
  jetpack.add(makeMesh(new T.TorusGeometry(.155,.024,6,6),gold,0,.08,.28,0,0,PI/6))
  jetpack.add(makeMesh(new T.CylinderGeometry(.12,.12,.07,14),arcMat,0,.08,.29,PI*.5,0,0))
  jetpack.add(makeMesh(bevelPlate([[-.11,.36],[.11,.36],[.08,-.36],[-.08,-.36]],.14,.012,.014),steel,0,-.02,.20))
  for(const vy of [.24,-.08,-.24]){
    jetpack.add(makeMesh(new T.BoxGeometry(.10,.028,.05),arcMat,0,vy,.28))
  }
  const backFlames=[]
  const wingFins=[]
  const finGeo=bevelPlate([[0,.18],[.78,.04],[.56,-.28],[0,-.12]],.048,.009,.010)
  for(const s of [-1,1]){
    const pod=new T.Group()
    pod.position.set(s*.44,-.05,.22)
    // Negative X rotation angles the lower exhaust nozzle cleanly BACKWARD (+Z) behind the torso!
    pod.rotation.x=-.18
    // Faceted octagonal thruster nacelle with machined intake collar & nozzle shroud
    pod.add(makeMesh(new T.CylinderGeometry(.18,.24,.78,8),steel,0,0,0,0,PI*.125,0,true))
    pod.add(makeMesh(new T.CylinderGeometry(.21,.19,.12,8),gold,0,.35,0,0,PI*.125,0))
    pod.add(makeMesh(new T.CylinderGeometry(.26,.22,.10,8),red,0,-.04,0,0,PI*.125,0))
    pod.add(makeMesh(new T.TorusGeometry(.245,.022,6,8),chrome,0,-.24,0,PI*.5,0,PI*.125))
    pod.add(makeMesh(new T.CylinderGeometry(.17,.22,.14,8),joint,0,-.41,0,0,PI*.125,0))
    pod.add(makeMesh(new T.CylinderGeometry(.145,.145,.05,12),arcMat,0,-.43,0))
    const wingPivot=new T.Group()
    wingPivot.position.set(s*.21,.22,-.04)
    const finMesh=makeMesh(finGeo,red,0,0,0,0,s*-.22,0)
    if(s<0)finMesh.scale.x=-1
    const finTrim=makeMesh(new T.BoxGeometry(.58,.032,.055),gold,s*.34,.08,.01,0,s*-.22,s*-.18)
    wingPivot.add(finMesh,finTrim)
    pod.add(wingPivot)
    wingFins.push({side:s,pivot:wingPivot})
    const flame=makeThrusterCone(.17,1.85)
    flame.position.y=-.45
    pod.add(flame)
    backFlames.push(flame)
    jetpack.add(pod)
  }

  // ---- HEAD (chiseled angular helmet + sharp gold faceplate + aggressive optic slits) ----
  const head=new T.Group()
  head.position.set(0,1.30,-.06)
  chest.add(head)
  const helmDome=makeMesh(new T.SphereGeometry(.33,14,10),red,0,.10,0,0,0,0,true)
  helmDome.scale.set(1.00,.94,1.08)
  head.add(helmDome)
  // Razor dorsal crest ridge
  head.add(makeMesh(bevelPlate([[-.06,.16],[.06,.16],[.04,-.24],[-.04,-.24]],.34,.008,.01),gold,0,.31,.04,PI*.5,0,0))
  const faceGeo=bevelPlate([[-.18,.20],[.18,.20],[.21,-.02],[.11,-.19],[-.11,-.19],[-.21,-.02]],.12,.012,.014)
  head.add(makeMesh(faceGeo,gold,0,.07,-.27))
  head.add(makeMesh(bevelPlate([[-.22,.055],[.22,.055],[.18,-.045],[-.18,-.045]],.15,.010,.012),red,0,.24,-.26,-.18,0,0))
  head.add(makeMesh(new T.BoxGeometry(.22,.042,.05),joint,0,-.08,-.33))
  // Sharp narrow cyan optic slits + beveled cheek armor vents
  for(const s of [-1,1]){
    head.add(makeMesh(new T.BoxGeometry(.125,.030,.04),eyeMat,s*.086,.14,-.345,0,0,s*.14))
    head.add(makeMesh(new T.CylinderGeometry(.10,.10,.09,8),gold,s*.31,.10,0,0,0,PI*.5))
    head.add(makeMesh(new T.CylinderGeometry(.055,.055,.12,8),chrome,s*.34,.10,0,0,0,PI*.5))
    head.add(makeMesh(new T.BoxGeometry(.05,.12,.14),joint,s*.24,.02,-.24,0,s*.4,0))
  }

  // ---- ARMS (Left = -X, Right = +X) ----
  const arms=[]
  const pauldronWingGeo=bevelPlate([[-.34,.19],[.36,.17],[.46,-.16],[.18,-.22],[-.40,-.12]],.74,.016,.018)
  const gauntletGeo=bevelPlate([[-.21,.31],[.21,.31],[.27,-.28],[.18,-.33],[-.18,-.33],[-.27,-.28]],.50,.016,.018)
  for(const s of [-1,1]){
    const arm=new T.Group()
    arm.position.set(s*1.06,.94,0)
    chest.add(arm)

    // Razor-angled layered shoulder pauldron (replaces bulbous half-sphere)
    const domeP=makeMesh(new T.SphereGeometry(.46,10,8,0,PI*2,0,PI*.56),red,s*.10,.13,0,0,0,s*-.28,true)
    domeP.scale.set(1.06,.88,1.10)
    arm.add(domeP)
    arm.add(makeMesh(pauldronWingGeo,gold,s*.15,.28,0,0,0,s*-.26))
    arm.add(makeMesh(bevelPlate([[-.30,.08],[.30,.08],[.34,-.08],[-.34,-.08]],.76,.012,.014),redDark,s*.24,.00,0,0,0,s*-.16))
    arm.add(makeMesh(new T.SphereGeometry(.25,10,8),joint,0,-.04,0))

    // Machined bicep housing + exposed dual chrome actuators
    arm.add(makeMesh(new T.CylinderGeometry(.22,.19,.56,8),red,s*.08,-.36,0,0,PI*.125,0,true))
    arm.add(makeMesh(new T.CylinderGeometry(.04,.04,.50,8),chrome,s*.27,-.32,-.13,.14,0,0))
    arm.add(makeMesh(new T.CylinderGeometry(.04,.04,.50,8),chrome,s*.27,-.32,.13,-.14,0,0))
    arm.add(makeMesh(bevelPlate([[-.09,.15],[.09,.15],[.08,-.15],[-.08,-.15]],.32,.01,.012),gold,s*.23,-.38,0))

    // Tapered angular jackhammer gauntlet + recessed cyan energy seam + machined outer blade shield
    const elbow=new T.Group()
    elbow.position.set(s*.08,-.68,0)
    arm.add(elbow)
    elbow.add(makeMesh(new T.SphereGeometry(.22,10,8),joint,0,0,0))
    elbow.add(makeMesh(gauntletGeo,red,0,-.34,-.03,0,0,0,true))
    elbow.add(makeMesh(bevelPlate([[-.30,.065],[.30,.065],[.27,-.065],[-.27,-.065]],.58,.012,.014),gold,0,-.14,-.03))
    elbow.add(makeMesh(bevelPlate([[-.27,.055],[.27,.055],[.25,-.055],[-.25,-.055]],.54,.010,.012),gold,0,-.56,-.03))
    elbow.add(makeMesh(bevelPlate([[-.10,.26],[.10,.26],[.13,-.26],[-.13,-.26]],.18,.012,.014),steel,s*.30,-.34,.04,0,PI*.5,0))
    elbow.add(makeMesh(new T.CylinderGeometry(.036,.036,.46,8),chrome,s*.32,-.34,-.11))
    elbow.add(makeMesh(new T.CylinderGeometry(.036,.036,.46,8),chrome,s*.32,-.34,.15))
    elbow.add(makeMesh(bevelPlate([[-.13,.22],[.13,.22],[.10,-.22],[-.10,-.22]],.06,.009,.010),gold,s*.35,-.34,-.02,0,PI*.5,0))
    elbow.add(makeMesh(new T.BoxGeometry(.035,.32,.05),arcMat,s*.36,-.34,-.02))

    // Sculpted angular piston fist + beveled knuckle ram + recessed glowing palm repulsor ring
    const fist=new T.Group()
    fist.position.set(0,-.71,-.03)
    elbow.add(fist)
    fist.add(makeMesh(bevelPlate([[-.22,.16],[.22,.16],[.25,-.14],[.19,-.18],[-.19,-.18],[-.25,-.14]],.44,.014,.016),gold,0,-.04,0,0,0,0,true))
    fist.add(makeMesh(bevelPlate([[-.24,.09],[.24,.09],[.21,-.09],[-.21,-.09]],.10,.01,.012),steel,0,-.05,-.24))
    // Sleek recessed horizontal cyan knuckle seam instead of blocky squares
    fist.add(makeMesh(new T.BoxGeometry(.34,.026,.03),arcMat,0,.045,-.295))
    const fingers=[]
    for(let fi=0;fi<4;fi++){
      const fxOff=-.15+fi*.10
      const fPivot=new T.Group()
      fPivot.position.set(fxOff,-.16,-.18)
      fPivot.add(makeMesh(bevelPlate([[-.036,.085],[.036,.085],[.032,-.085],[-.032,-.085]],.08,.006,.007),gold,0,-.075,0))
      fPivot.add(makeMesh(bevelPlate([[-.032,.07],[.032,.07],[.026,-.07],[-.026,-.07]],.07,.005,.006),steel,0,-.195,.025,.24,0,0))
      fist.add(fPivot)
      fingers.push(fPivot)
    }
    const thumb=new T.Group()
    thumb.position.set(-s*.23,-.10,-.02)
    thumb.rotation.z=s*.34
    thumb.add(makeMesh(bevelPlate([[-.04,.085],[.04,.085],[.034,-.085],[-.034,-.085]],.085,.006,.007),gold,0,-.075,0))
    fist.add(thumb)

    // Recessed octagonal palm repulsor emitter well
    fist.add(makeMesh(new T.TorusGeometry(.115,.022,6,8),steel,0,-.205,0,PI*.5,0,PI*.125))
    fist.add(makeMesh(new T.CylinderGeometry(.105,.105,.05,12),arcMat,0,-.215,0))
    const palmFlame=makeThrusterCone(.095,.90)
    palmFlame.position.set(0,-.24,0)
    fist.add(palmFlame)

    arms.push({side:s,arm,elbow,fist,palmFlame,fingers,thumb})
  }

  // ---- LEGS (Left = -X, Right = +X) ----
  const legs=[]
  const bootFlames=[]
  const thighGeo=bevelPlate([[-.23,.34],[.23,.34],[.19,-.32],[.12,-.36],[-.12,-.36],[-.19,-.32]],.48,.016,.018)
  const greaveGeo=bevelPlate([[-.22,.39],[.22,.39],[.29,-.35],[.20,-.40],[-.20,-.40],[-.29,-.35]],.52,.016,.018)
  for(const s of [-1,1]){
    const thigh=new T.Group()
    thigh.position.set(s*.46,-.10,0)
    hips.add(thigh)

    thigh.add(makeMesh(new T.SphereGeometry(.25,10,8),joint,0,0,0))
    thigh.add(makeMesh(thighGeo,red,0,-.38,0,0,0,0,true))
    thigh.add(makeMesh(bevelPlate([[-.08,.28],[.08,.28],[.06,-.28],[-.06,-.28]],.40,.01,.012),gold,s*.24,-.36,-.03,0,PI*.5,0))
    thigh.add(makeMesh(new T.CylinderGeometry(.04,.04,.52,8),chrome,s*.24,-.36,.16))

    const calf=new T.Group()
    calf.position.set(0,-.76,0)
    thigh.add(calf)

    // Sharp V-crested knee armor + recessed cyan arc node
    calf.add(makeMesh(bevelPlate([[-.22,.15],[.22,.15],[.16,-.14],[0,-.19],[-.16,-.14]],.16,.012,.014),gold,0,.04,-.28))
    calf.add(makeMesh(new T.TorusGeometry(.11,.02,6,8),steel,0,.04,-.37,0,0,PI*.125))
    calf.add(makeMesh(new T.CylinderGeometry(.09,.09,.06,12),arcMat,0,.04,-.38,PI*.5,0,0))
    // Tapered angular shin greave + crisp gold chevron ribs + twin rear vectoring pistons
    calf.add(makeMesh(greaveGeo,red,0,-.38,.02,0,0,0,true))
    calf.add(makeMesh(bevelPlate([[-.045,.32],[.045,.32],[.035,-.32],[-.035,-.32]],.06,.008,.008),gold,0,-.40,-.27))
    calf.add(makeMesh(bevelPlate([[-.27,.05],[.27,.05],[.25,-.05],[-.25,-.05]],.58,.010,.012),gold,0,-.22,.02))
    calf.add(makeMesh(bevelPlate([[-.29,.05],[.29,.05],[.27,-.05],[-.27,-.05]],.62,.010,.012),gold,0,-.62,.02))
    calf.add(makeMesh(new T.TorusGeometry(.25,.032,6,8),steel,0,-.72,.02,PI*.5,0,PI*.125))
    calf.add(makeMesh(bevelPlate([[-.11,.28],[.11,.28],[.09,-.28],[-.09,-.28]],.22,.01,.012),steel,s*.27,-.40,.14,0,PI*.5,0))
    for(const pSide of [-1,1]){
      calf.add(makeMesh(new T.CylinderGeometry(.04,.04,.50,8),chrome,pSide*.17,-.46,.33))
      calf.add(makeMesh(new T.CylinderGeometry(.062,.062,.16,8),steel,pSide*.17,-.62,.33))
    }

    // Sleek split-claw armored thruster boot + sharp heel spur + recessed sole nozzle
    const foot=new T.Group()
    foot.position.set(0,-.82,0)
    calf.add(foot)
    foot.add(makeMesh(bevelPlate([[-.25,.095],[.25,.095],[.29,-.11],[-.29,-.11]],.72,.014,.016),redDark,0,-.06,-.06,0,0,0,true))
    foot.add(makeMesh(bevelPlate([[-.10,.08],[.10,.08],[.08,-.08],[-.08,-.08]],.38,.01,.012),gold,s*-.135,-.08,-.44))
    foot.add(makeMesh(bevelPlate([[-.10,.08],[.10,.08],[.08,-.08],[-.08,-.08]],.38,.01,.012),gold,s*.135,-.08,-.44))
    foot.add(makeMesh(bevelPlate([[-.18,.075],[.18,.075],[.14,-.075],[-.14,-.075]],.28,.01,.012),steel,0,-.08,.34,.18,0,0))
    foot.add(makeMesh(new T.CylinderGeometry(.145,.145,.05,12),arcMat,0,-.17,-.06))
    const bootFlame=makeThrusterCone(.14,1.48)
    bootFlame.position.set(0,-.19,-.06)
    foot.add(bootFlame)
    bootFlames.push(bootFlame)

    legs.push({side:s,thigh,calf,foot,bootFlame})
  }

  // Merge static same-material meshes per bone (~193 -> ~45 draws) with identical visual geometry & shadows
  mergeBoneMeshes(hips)
  mergeBoneMeshes(chest)
  mergeBoneMeshes(reactorGroup,new Set([reactorCore]))
  mergeBoneMeshes(jetpack)
  for(const ch of jetpack.children)if(ch.isGroup)mergeBoneMeshes(ch)
  mergeBoneMeshes(head)
  for(const a of arms){
    mergeBoneMeshes(a.arm)
    mergeBoneMeshes(a.elbow)
    mergeBoneMeshes(a.fist)
    for(const f of a.fingers)mergeBoneMeshes(f)
    mergeBoneMeshes(a.thumb)
  }
  for(const l of legs){
    mergeBoneMeshes(l.thigh)
    mergeBoneMeshes(l.calf)
    mergeBoneMeshes(l.foot)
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

  // 2. Lazy-built Detailed Sculpted Hulkbuster Mark 44 Exo-Frame mounted onto hero.root on first deploy
  let hb=null,hbFrame=null,hbShadow=null
  function ensureHb(){
    if(hb)return hb
    hb=buildHulkbusterRig()
    hbFrame=hb.root
    hbFrame.visible=false
    hbFrame.userData.noWarmReveal=true
    // Grounded soft contact shadow disc beneath Hulkbuster
    hbShadow=new T.Mesh(
      new T.CircleGeometry(1.55,20),
      new T.MeshBasicMaterial({color:0x02050a,transparent:true,opacity:.36,depthWrite:false})
    )
    hbShadow.rotation.x=-PI*.5
    hbShadow.position.y=.04
    hbFrame.add(hbShadow)
    if(hero?.root)hero.root.add(hbFrame)
    return hb
  }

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
  const _tmpA=new V(),_tmpB=new V(),_upVec=new V(0,1,0),_plateTarget=new V(0,1.2,0)

  function setNormalSuitVisible(on){
    if(hero?.pivot)hero.pivot.visible=!!on
  }

  function clearActiveState(){
    phase='idle'
    armorHp=0
    slamTimer=0;clapTimer=0;ramTimer=0;unfoldTimer=0;hitFlashTimer=0;repairPulseTimer=0
    partPodTimer=0;repairDroneTimer=0
    if(hbFrame)hbFrame.visible=false
    podGroup.visible=false
    repairDrone.visible=false
    partPod.visible=false
    setNormalSuitVisible(true)
  }

  function deployOrEject(playerPos){
    if(phase==='active'){
      clearActiveState()
      _tmpA.copy(playerPos).setY(playerPos.y+1.2)
      fx?.wave?.(_tmpA,9)
      sound?.impact?.(false)
      notify?.('HULKBUSTER EJECTED   /   Returning to agile flight frame',1.6)
      return 'ejected'
    }
    if(phase==='dropping')return 'dropping'
    ensureHb()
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
    _tmpA.copy(playerPos).setY(playerPos.y+1.2)
    fx?.flash?.(_tmpA,0x5cecff,2.0,.14)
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
    _tmpA.copy(playerPos).setY(playerPos.y+1.5)
    fx?.wave?.(_tmpA,11)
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
      clearActiveState()
      _tmpA.copy(playerPos).setY(playerPos.y+1.4)
      fx?.wave?.(_tmpA,14)
      notify?.('HULKBUSTER DEPLETED   /   Auto-ejecting into primary suit!',1.8)
    }
    return leftover
  }

  function seismicSlam(playerPos,heading){
    if(phase!=='active')return false
    slamTimer=.78
    _tmpA.copy(playerPos).addScaledVector(heading,3.5)
    fx?.wave?.(_tmpA,20)
    fx?.hit?.(_tmpA,_upVec,2.6)
    sound?.impact?.(true)
    onShake?.(.18,.26)
    damageArea?.(_tmpA,18,110,heading,'shock',true)
    notify?.('HULKBUSTER SEISMIC SLAM!',1.2)
    return true
  }

  function thunderclap(playerPos,heading){
    if(phase!=='active')return false
    clapTimer=.68
    _tmpB.copy(heading).normalize()
    _tmpA.copy(playerPos).addScaledVector(_tmpB,5.5).setY(playerPos.y+1.5)
    fx?.wave?.(_tmpA,26)
    fx?.hit?.(_tmpA,_tmpB,2.8)
    sound?.thunderclap?.()
    sound?.impact?.(true)
    onShake?.(.24,.30)
    damageArea?.(_tmpA,22,135,_tmpB,'shock',true)
    notify?.('HULKBUSTER TWIN-ARM THUNDERCLAP!',1.5)
    return true
  }

  function jetRam(playerPos,vel,heading){
    if(phase!=='active')return false
    ramTimer=.62
    _tmpB.copy(heading).setY(0).normalize()
    vel?.addScaledVector(_tmpB,38)
    _tmpA.copy(playerPos).setY(playerPos.y+1.3)
    fx?.wave?.(_tmpA,14)
    sound?.sonicBoom?.()
    onShake?.(.16,.20)
    _tmpA.copy(playerPos).addScaledVector(_tmpB,5)
    damageArea?.(_tmpA,12,95,_tmpB,'shock',true)
    notify?.('HULKBUSTER JET-RAM CHARGE!',1.2)
    return true
  }

  function animateHulkbuster(dt,time,anim={}){
    ensureHb()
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
      const spdFactor=min(1,horizSpeed/55)
      const spdLean=min(.88,.06+spdFactor*spdFactor*(3-2*spdFactor)*.60+boost*.22)
      bodyPitch=-spdLean
      hipY=1.48+sin(time*3.8)*.04
      chestRoll=bank*.24
      chestPitch=.16+boost*.10
    }

    // Twin-Arm Thunderclap animation (arms whip wide -> thunderous clap forward!)
    let clapSpread=0,clapArmX=0,clapChestPitch=0
    if(clapTimer>0){
      clapTimer=max(0,clapTimer-dt)
      const t=1-clapTimer/.68
      if(t<.36){
        const k=t/.36
        clapSpread=1.35*k;clapArmX=1.45*k;clapChestPitch=.20*k
      }else if(t<.56){
        const k=(t-.36)/.20,snap=k*k
        clapSpread=1.35-1.70*snap;clapArmX=1.45+.12*snap;clapChestPitch=.20-.48*snap
      }else{
        const k=1-(t-.56)/.44
        clapSpread=-.35*k;clapArmX=1.57*k;clapChestPitch=-.28*k
      }
    }

    // Jet-Ram Charge posture (shoulders hunkered forward, pistons locked!)
    const ramActive=ramTimer>0
    if(ramTimer>0)ramTimer=max(0,ramTimer-dt)

    // Combat actions from pilot-actions (case-insensitive matching across all melee names)
    const act=(anim.action||'').toLowerCase()
    const actPhase=anim.phase??0
    const actHand=anim.hand??1
    const isPunching=['jab','cross','hook','uppercut','punch','combo','strike','smash','bash','blade','helmsmash','repulsorpalm','jetram','kick','spinkick','nanoblade','sweep'].some(w=>act.includes(w))
    const isBlocking=act==='block'||act==='guard'
    const isHolding=!!anim.holding
    let punchTwist=0
    if(isPunching&&slamTimer<=0&&clapTimer<=0){
      const snap=sin(min(1,actPhase*1.35)*PI)
      punchTwist=actHand*.46*snap
      chestPitch-=.18*snap
    }
    if(ramActive||act.includes('jetram')){
      bodyPitch=-.46;chestPitch-=.20
    }

    // Seismic Slam animation: overhead wind-up -> forward smash -> hydraulic recovery
    let slamArmPitch=0,slamElbowPitch=0,slamChestPitch=0
    if(slamTimer>0){
      slamTimer=max(0,slamTimer-dt)
      const t=1-slamTimer/.78
      if(t<.28){
        const k=t/.28
        slamArmPitch=2.45*k;slamElbowPitch=.45*k;slamChestPitch=.24*k;hipY+=.18*k
      }else if(t<.52){
        const k=(t-.28)/.24,smash=k*k
        slamArmPitch=2.45-1.53*smash;slamElbowPitch=.45-.27*smash;slamChestPitch=.24-.80*smash;hipY-=.44*smash
      }else{
        const k=1-(t-.52)/.48
        slamArmPitch=.92*k;slamElbowPitch=.18*k;slamChestPitch=-.56*k;hipY-=.44*k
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
    // Local -Z nose lifts upward with POSITIVE X rotation in Three.js
    hb.head.rotation.set(T.MathUtils.clamp(pitch*.42,-.28,.28),-smChestYaw*.65,0)

    // Legs articulation (downward limb: +X swings forward -Z, -X swings back +Z; knees bend NEGATIVE!)
    for(const leg of hb.legs){
      const ph=leg.side<0?stride:stride+PI
      const lsw=sin(ph),lcw=cos(ph)
      if(flying||ramActive){
        leg.thigh.rotation.set(-.14-boost*.14+(leg.side<0?.04:-.04),0,leg.side*.08)
        leg.calf.rotation.set(-.20-boost*.14,0,0)
        leg.foot.rotation.set(-.42,0,0)
      }else if(slamTimer>0||clapTimer>0){
        const crouch=max(0,.42-abs(smHipY-1.42))
        leg.thigh.rotation.set(.52-crouch*.35,0,leg.side*.14)
        leg.calf.rotation.set(-.68,0,0)
        leg.foot.rotation.set(.16,0,0)
      }else{
        const tRot=lsw*.52*walkBlend
        const kRot=-max(0,-lcw)*.62*walkBlend
        const fRot=-(tRot+kRot*.4)*walkBlend
        leg.thigh.rotation.set(tRot,0,leg.side*.04)
        leg.calf.rotation.set(kRot,0,0)
        leg.foot.rotation.set(fRot,0,0)
      }
      const flameOn=flying||boost>.05||ramActive
      leg.bootFlame.visible=flameOn
      if(flameOn){
        const s=0.72+boost*.92+(ramActive?.65:0)+.18*sin(time*28+leg.side)
        leg.bootFlame.scale.set(1,s,1)
      }
    }

    // Arms & articulated fingers (downward limb: +X swings FORWARD -Z, -X sweeps BACK +Z!)
    for(const a of hb.arms){
      const ph=a.side<0?stride+PI:stride
      const asw=sin(ph)
      let armX=.06,armZ=a.side*.16,elbowX=.26
      let curl=.32
      if(walkBlend>.01){
        armX=asw*.42*walkBlend
        elbowX=.24+max(0,asw)*.24*walkBlend
        curl=.48
      }
      if(flying){
        armX=-.28-boost*.24
        armZ=a.side*(.24+boost*.10)
        elbowX=.18
        curl=.14
      }
      if(isHolding){
        // Overhead forward heavy lift posture
        armX=2.55;elbowX=.32;armZ=a.side*.22;curl=.95
      }else if(isBlocking){
        // Crossed twin-gauntlet chest guard IN FRONT of torso
        armX=1.18;elbowX=1.48;armZ=a.side*-.42;curl=.95
      }else if(ramActive){
        // Shoulder-first juggernaut bull rush guarding forward
        armX=1.32;elbowX=1.12;armZ=a.side*.22;curl=.95
      }else if(isPunching){
        const isLead=(a.side===actHand)||(a.side>0&&actHand===0)
        const snap=sin(min(1,actPhase*1.35)*PI)
        if(isLead){
          if(act.includes('upper')){
            armX=T.MathUtils.lerp(-.35,2.15,snap);elbowX=T.MathUtils.lerp(1.15,.28,snap);armZ=a.side*.06
          }else if(act.includes('hook')){
            armX=T.MathUtils.lerp(.85,1.55,snap);elbowX=1.05;armZ=T.MathUtils.lerp(a.side*.82,a.side*-.28,snap)
          }else{
            armX=T.MathUtils.lerp(.45,1.64,snap);elbowX=T.MathUtils.lerp(1.20,.08,snap);armZ=a.side*.08
          }
          curl=.95
        }else{
          // Guarding opposite fist pulled tightly in front of ribs
          armX=.72;elbowX=1.42;armZ=a.side*.24;curl=.88
        }
      }
      const aimingRight=a.side>0&&(aim>.05||fire>.05)&&!isPunching&&!isBlocking&&!isHolding
      if(aimingRight){
        const blend=max(aim,fire)
        const recoil=fire>.2?sin(time*34)*.12:0
        // +PI/2 lifts hanging arm straight FORWARD (-Z); +pitch tracks crosshair up/down!
        armX=T.MathUtils.lerp(armX,PI*.48+pitch*.65-recoil,blend)
        elbowX=T.MathUtils.lerp(elbowX,.06,blend)
        armZ=T.MathUtils.lerp(armZ,a.side*.08,blend)
        curl=T.MathUtils.lerp(curl,-.15,blend)
        a.palmFlame.visible=fire>.2
        if(a.palmFlame.visible)a.palmFlame.scale.set(1,.95+.32*sin(time*42),1)
      }else{
        a.palmFlame.visible=(flying&&boost>.35)||ramActive
        if(a.palmFlame.visible)a.palmFlame.scale.set(.85,.65+.22*sin(time*32+a.side),1)
      }
      if(clapTimer>0){
        armX=clapArmX;elbowX=.18;armZ=a.side*clapSpread;curl=.05
      }
      if(slamTimer>0){
        armX=slamArmPitch;elbowX=slamElbowPitch;armZ=a.side*.22;curl=.95
      }
      a.arm.rotation.set(armX,0,armZ)
      a.elbow.rotation.set(elbowX,0,0)
      // Negative X rotation curls front-mounted fingers inward toward the palm (+Z)
      for(let fi=0;fi<a.fingers.length;fi++){
        a.fingers[fi].rotation.x=-(curl+(fi*.05))
      }
      a.thumb.rotation.x=-curl*.6
    }

    // Back Veronica jetpack thruster cones & flaring swept delta wing-fins
    for(let i=0;i<hb.backFlames.length;i++){
      const fl=hb.backFlames[i]
      fl.visible=flying||boost>.05
      if(fl.visible){
        const sy=.78+boost*1.32+.20*sin(time*30+i*1.9)
        fl.scale.set(1+boost*.22,sy,1+boost*.22)
      }
    }
    const wingOpen=flying?(.30+boost*.50):.02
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
        ensureHb()
        podGroup.visible=false
        phase='active'
        armorHp=maxArmorHp
        repairDone=false
        unfoldTimer=.55
        hbFrame.visible=true
        setNormalSuitVisible(false)
        _tmpA.copy(playerPos).setY(playerPos.y+1.2)
        fx?.wave?.(_tmpA,18)
        _tmpB.copy(playerPos).setY(playerPos.y+.4)
        fx?.hit?.(_tmpB,_upVec,2.2)
        sound?.impact?.(true)
        onShake?.(.16,.24)
        damageArea?.(playerPos,14,75,_upVec,'shock',true)
        notify?.('HULKBUSTER MK 44 ONLINE   /   300 Armor HP · [J] Seismic Slam · [Ctrl+V] Eject',2.4)
      }
    }else if(phase==='active'){
      ensureHb()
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
      _tmpA.set(playerPos.x+.95,playerPos.y+1.95,playerPos.z)
      partPod.position.lerpVectors(partStart,_tmpA,ease)
      partPod.rotation.y+=dt*8
      if(partPodTimer<=0){
        partPod.visible=false
        repairPulseTimer=1.25
        armorHp=min(maxArmorHp,armorHp+Math.round(maxArmorHp*.5))
        fx?.wave?.(_tmpA,12)
        fx?.flash?.(_tmpA,0x66f0ff,2.8,.16)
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
        p.mesh.position.lerpVectors(p.start,_plateTarget,ease)
        p.mesh.rotation.set(time*8*(1-ease),time*10*(1-ease),0)
      }
      if(suitUpTimer<=0){
        suitUpGroup.visible=false
        _tmpA.copy(playerPos).setY(playerPos.y+1.2)
        fx?.wave?.(_tmpA,6.5)
        fx?.flash?.(_tmpA,0xffcf5c,1.8,.12)
        sound?.impact?.(false)
      }
    }
  }

  function reset(){
    clearActiveState()
    repairDone=false;suitUpTimer=0;partDropCooldown=0
    smBodyPitch=0;smHipY=1.42;smHipRoll=0;smChestPitch=.04;smChestYaw=0;smChestRoll=0
    suitUpGroup.visible=false
    if(hbFrame){hbFrame.rotation.set(0,0,0);hbFrame.scale.setScalar(1)}
  }

  return {
    deployOrEject,triggerMidAirSuitUp,absorbDamage,seismicSlam,thunderclap,jetRam,deployRepairDrone,requestRepairPartPod,update,reset,
    get active(){return phase==='active'},
    get dropping(){return phase==='dropping'},
    get phase(){return phase},
    get armorHp(){return Math.ceil(armorHp)},
    get maxArmorHp(){return maxArmorHp},
    get hp(){return Math.ceil(armorHp)},
    get maxHp(){return maxArmorHp},
    get rig(){return ensureHb()}
  }
}
