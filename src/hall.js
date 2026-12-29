import * as T from 'three'
import {streetKit} from './people21.js'
import {assemblyDuration} from './assembly.js'
import {isNanotechSuitUp,NANOTECH_DURATION} from './nanotech-suitup.js'
import {TONY_OUTFITS,resolveTonyOutfit,cycleTonyOutfit,loadTonyOutfitId,saveTonyOutfitId} from './stark-outfits.js'
import {createTonyNewOutfitModel} from './tony-new-outfit-model.js'

const {sin,cos,min,max,sqrt,PI}=Math
const TAU=2*PI,clamp=(x,a,b)=>max(a,min(b,x))

// Lathed procedural fallback matching src/pedestrians.js classic() when
// people21 GLB primitives are unavailable (e.g. lightweight Node unit tests).
function form(n,rows,modify){
  const pos=[],tint=[],index=[]
  const last=n*(rows.length-1)
  for(let j=0;j<rows.length;j++){
    const [y,rx,rz,z=0]=rows[j]
    for(let i=0;i<n;i++){
      const a=i*TAU/n,x=cos(a),f=sin(a)
      pos.push(rx*x,y+(modify?modify(j,x,f):0),z+rz*f)
      const l=j===0?.59:j===1?.79:j===rows.length-1?.94:1
      tint.push(l,l,l)
      if(j){
        const k=(j-1)*n+i,b=(j-1)*n+(i+1)%n
        index.push(k,k+n,b,b,k+n,b+n)
      }
    }
  }
  for(let i=1;i<n-1;i++)index.push(0,i,i+1,last,last+i+1,last+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

// Procedural vintage aviation-rock graphic decal for the Avengers (2012) tee.
function makeSabbathTeeTexture(){
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,256,256)
  // Subtle washed vintage charcoal base blend
  ctx.fillStyle='#1c1e24'
  ctx.fillRect(0,0,256,256)
  // Distressed ochre / amber vintage poster header stripe
  ctx.fillStyle='#d89c3a'
  ctx.fillRect(28,24,200,22)
  ctx.fillStyle='#191b20'
  ctx.font='900 17px Display,"JetBrains Mono",monospace'
  ctx.textAlign='center'
  ctx.fillText('TOUR  1978',128,41)
  // Crimson & gold swept aviation wings flanking the Arc Reactor center
  ctx.strokeStyle='#c94a36'
  ctx.lineWidth=7
  ctx.beginPath()
  ctx.moveTo(30,118);ctx.lineTo(90,94);ctx.lineTo(128,118);ctx.lineTo(166,94);ctx.lineTo(226,118)
  ctx.stroke()
  ctx.strokeStyle='#e8c067'
  ctx.lineWidth=4
  ctx.beginPath()
  ctx.moveTo(42,136);ctx.lineTo(94,116);ctx.lineTo(128,136);ctx.lineTo(162,116);ctx.lineTo(214,136)
  ctx.stroke()
  // Vintage pilot helmet crest + lower distressed rock graphic bars
  ctx.fillStyle='#d8ccb4'
  ctx.beginPath()
  ctx.arc(128,164,26,PI,0)
  ctx.lineTo(154,186);ctx.lineTo(102,186);ctx.closePath()
  ctx.fill()
  ctx.fillStyle='#242832'
  ctx.fillRect(108,158,40,12)
  ctx.fillStyle='#c94a36'
  ctx.fillRect(46,200,164,12)
  ctx.fillStyle='#d8ccb4'
  ctx.fillRect(68,220,120,8)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.needsUpdate=true
  return tex
}

function makeTriangleShape(r){
  const s=new T.Shape()
  s.moveTo(-r,.58*r)
  s.lineTo(r,.58*r)
  s.lineTo(0,-r)
  s.closePath()
  return s
}

function makeLapelGeometry(side){
  const s=new T.Shape()
  s.moveTo(side*.022,.20)
  s.lineTo(side*.066,.475)
  s.lineTo(side*.132,.435)
  s.lineTo(side*.098,.375)
  s.lineTo(side*.128,.355)
  s.lineTo(side*.048,.18)
  s.closePath()
  const g=new T.ExtrudeGeometry(s,{depth:.014,bevelEnabled:true,bevelSegments:2,bevelSize:.003,bevelThickness:.003})
  g.translate(0,0,-.007)
  return g
}

// Builds Tony Stark directly from the in-game NPC streetKit (src/people21.js)
// and drives the exact 2-bone IK knee, ankle, elbow, torso and head walk cycle
// from src/pedestrians.js, accented with Tony's chest Arc Reactor, goatee, and
// swappable movie outfits (Stark Executive, Avengers 2012, Iron Man 3).
// Exported so open-city civilian Tony Stark (src/prehensile.js) shares the exact model!
export function createTonyNpc(parent,initialOutfitId){
  const group=new T.Group()
  group.name='Tony Stark NPC'
  parent.add(group)

  const meshes=[]
  const cloth=new T.MeshLambertMaterial({vertexColors:true}),matte=new T.MeshLambertMaterial()
  function batch(name,geometry,capacity,material=cloth){
    const count=max(4,capacity*2)
    const m=new T.InstancedMesh(geometry,material,count)
    m.name='Tony · '+name
    m.count=0;m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    m.instanceColor.setUsage(T.DynamicDrawUsage)
    meshes.push(m);group.add(m)
    return m
  }
  function classic(){
    const jackets=batch('Coats',form(10,[
      [-.079,.184,.129],[-.063,.193,.144],[.018,.187,.136],
      [.19,.157,.116,.008],[.347,.184,.131,.014],[.438,.201,.117],
      [.484,.162,.103],[.516,.08,.08]]),1)
    const legs=batch('Trousers',form(7,[
      [-.53,.21,.23],[-.46,.38,.42],[-.17,.42,.49],[.15,.49,.53],[.39,.46,.46],[.51,.22,.21]]),4)
    const arms=batch('Sleeves',form(7,[
      [-.61,.14,.17],[-.48,.39,.42],[.18,.48,.5],[.4,.51,.5],[.55,.42,.39],[.635,.19,.17]]),4)
    const heads=batch('Faces',form(12,[
      [-.12,.04,.055,.036],[-.096,.074,.081,.017],[-.04,.086,.093,.017],
      [.008,.095,.105,.004],[.065,.09,.1],[.1,.07,.092],[.127,.04,.056]]),1)
    const styles=batch('Hair',form(10,[
      [-.037,.092,.107,.002],[.038,.106,.114],[.094,.088,.103],[.13,.061,.071],[.139,.027,.039]],
      (j,x,f)=>j<2?max(0,f)*(.091-.019*j+.018*x)+min(0,f)*.037:0),1)
    const shoe=batch('Shoes',form(8,[
      [-.086,.053,.121,.046],[-.072,.063,.137,.047],[-.052,.064,.136,.047],
      [-.021,.062,.133,.044],[.011,.052,.095,.003],[.034,.046,.069,-.011]]),2)
    const detail=batch('Garment details',new T.BoxGeometry(),16,matte)
    const soft=batch('Facial details',new T.SphereGeometry(.5,8,5),16,matte)
    return {jackets,legs,arms,heads,styles,shoe,detail,soft}
  }

  const fitted=streetKit(batch)
  const {jackets,legs,calves,arms,heads,styles,shoe,detail,soft}=fitted||classic()
  const shadeMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float a=1.-smoothstep(.0,.5,length(v-.5));gl_FragColor=vec4(.011,.013,.022,.52*a);}'
  })
  const contact=batch('Contact shadows',new T.PlaneGeometry().rotateX(-PI*.5),3,shadeMat)

  // Trunk-mounted Arc Reactor (both Circular and Avengers 1 Triangular New Element)
  const arcAnchor=new T.Group()
  arcAnchor.name='Tony · Torso Anchor'
  arcAnchor.matrixAutoUpdate=false
  const arcCoreMat=new T.MeshBasicMaterial({color:0x84f3ff})
  const arcRingMat=new T.MeshBasicMaterial({color:0xffffff})
  const arcMetalMat=new T.MeshStandardMaterial({color:0x9bd2e8,metalness:.88,roughness:.2})

  const circleArc=new T.Group()
  circleArc.name='Tony · Circle Arc Reactor'
  const bezel=new T.Mesh(new T.CylinderGeometry(.044,.048,.018,18),arcMetalMat)
  bezel.rotation.x=PI*.5;bezel.position.set(0,.338,.133)
  const core=new T.Mesh(new T.CylinderGeometry(.033,.033,.022,18),arcCoreMat)
  core.rotation.x=PI*.5;core.position.set(0,.338,.135)
  const coreRing=new T.Mesh(new T.TorusGeometry(.021,.0045,6,18),arcRingMat)
  coreRing.position.set(0,.338,.147)
  circleArc.add(bezel,core,coreRing)

  const triangleArc=new T.Group()
  triangleArc.name='Tony · Triangle Arc Reactor'
  const triBezel=new T.Mesh(
    new T.ExtrudeGeometry(makeTriangleShape(.052),{depth:.014,bevelEnabled:true,bevelSegments:2,bevelSize:.004,bevelThickness:.004}),
    arcMetalMat
  )
  triBezel.position.set(0,.342,.130)
  const triCore=new T.Mesh(
    new T.ExtrudeGeometry(makeTriangleShape(.038),{depth:.016,bevelEnabled:false}),
    arcCoreMat
  )
  triCore.position.set(0,.342,.133)
  const triInner=new T.Mesh(
    new T.ExtrudeGeometry(makeTriangleShape(.021),{depth:.018,bevelEnabled:false}),
    arcRingMat
  )
  triInner.position.set(0,.342,.134)
  triangleArc.add(triBezel,triCore,triInner)
  triangleArc.visible=false
  arcAnchor.add(circleArc,triangleArc)

  // Shared PBR materials for sculpted movie outfit accessories
  const brushedSilverMat=new T.MeshStandardMaterial({color:0xcad4df,metalness:.92,roughness:.18})
  const darkMetalMat=new T.MeshStandardMaterial({color:0x2b303a,metalness:.84,roughness:.3})
  const goldImplantMat=new T.MeshStandardMaterial({color:0xe8be62,emissive:0x664510,emissiveIntensity:.45,metalness:.92,roughness:.18})
  const leatherMat=new T.MeshStandardMaterial({color:0x2c2018,metalness:.06,roughness:.76})
  const nylonMat=new T.MeshStandardMaterial({color:0x1b1e25,metalness:.08,roughness:.84})
  const blazerClothMat=new T.MeshStandardMaterial({color:0x2b313d,metalness:.03,roughness:.74})
  const innerTeeMat=new T.MeshStandardMaterial({color:0x14171d,metalness:.02,roughness:.86})
  const pocketSqMat=new T.MeshStandardMaterial({color:0xe5ebf2,metalness:.02,roughness:.68})
  const henleyMat=new T.MeshStandardMaterial({color:0x333944,metalness:.02,roughness:.85})
  const parkaFabricMat=new T.MeshStandardMaterial({color:0x1f3045,metalness:.04,roughness:.8})
  const furTrimMat=new T.MeshStandardMaterial({color:0x786858,metalness:0,roughness:.94})
  const diyRedMat=new T.MeshStandardMaterial({color:0x8e2420,metalness:.75,roughness:.28})
  const ledCyanMat=new T.MeshBasicMaterial({color:0x74f2ff})

  // 1. Avengers 1 · Vintage Rock Graphic Tee chest & back print
  const sabbathGroup=new T.Group()
  sabbathGroup.name='Tony · Outfit sabbathGraphic'
  const sabbathTex=makeSabbathTeeTexture()
  const sabbathMat=new T.MeshStandardMaterial({
    color:sabbathTex?0xffffff:0x2a2d36,
    map:sabbathTex||null,
    roughness:.86,metalness:.02,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const chestDecal=new T.Mesh(
    new T.CylinderGeometry(.138,.132,.23,16,1,true,-PI*.33,PI*.66),
    sabbathMat
  )
  chestDecal.position.set(0,.285,.006)
  const backDecal=new T.Mesh(
    new T.BoxGeometry(.155,.11,.008),
    new T.MeshStandardMaterial({color:0x36343a,roughness:.9,metalness:.02})
  )
  backDecal.position.set(0,.335,-.126)
  const backStripe=new T.Mesh(new T.BoxGeometry(.115,.018,.01),new T.MeshStandardMaterial({color:0xd89c3a,roughness:.85}))
  backStripe.position.set(0,.365,-.128)
  sabbathGroup.add(chestDecal,backDecal,backStripe)
  arcAnchor.add(sabbathGroup)

  // 2. Avengers 1 · Stark Tower Open Blazer (sculpted lapels, inner dark tee, pocket square)
  const openBlazerGroup=new T.Group()
  openBlazerGroup.name='Tony · Outfit openBlazer'
  const innerV=new T.Mesh(new T.CylinderGeometry(.112,.092,.25,12,1,true,-PI*.24,PI*.48),innerTeeMat)
  innerV.position.set(0,.335,.032)
  const leftLapel=new T.Mesh(makeLapelGeometry(1),blazerClothMat)
  leftLapel.position.set(0,0,.134)
  const rightLapel=new T.Mesh(makeLapelGeometry(-1),blazerClothMat)
  rightLapel.position.set(0,0,.134)
  const pocketSquare=new T.Mesh(new T.BoxGeometry(.044,.014,.012),pocketSqMat)
  pocketSquare.position.set(.096,.342,.135)
  pocketSquare.rotation.z=.09
  const blazerCollarBack=new T.Mesh(new T.TorusGeometry(.092,.015,6,14,PI*1.15),blazerClothMat)
  blazerCollarBack.rotation.x=PI*.5;blazerCollarBack.rotation.z=PI*.92
  blazerCollarBack.position.set(0,.478,-.008)
  const buttonTop=new T.Mesh(new T.CylinderGeometry(.009,.009,.008,8),darkMetalMat)
  buttonTop.rotation.x=PI*.5;buttonTop.position.set(.018,.155,.124)
  openBlazerGroup.add(innerV,leftLapel,rightLapel,pocketSquare,blazerCollarBack,buttonTop)
  arcAnchor.add(openBlazerGroup)

  // 3. Iron Man 3 · Malibu Workshop Henley placket + leather workshop belt
  const henleyGroup=new T.Group()
  henleyGroup.name='Tony · Outfit henleyPlacket'
  const placket=new T.Mesh(new T.BoxGeometry(.034,.115,.012),henleyMat)
  placket.position.set(0,.428,.116)
  placket.rotation.x=-.24
  henleyGroup.add(placket)
  for(let b=0;b<3;b++){
    const btn=new T.Mesh(new T.CylinderGeometry(.0055,.0055,.006,8),darkMetalMat)
    btn.rotation.x=PI*.5
    btn.position.set(0,.456-b*.028,.116+b*.006)
    henleyGroup.add(btn)
  }
  arcAnchor.add(henleyGroup)

  const beltGroup=new T.Group()
  beltGroup.name='Tony · Outfit workshopBelt'
  const beltBand=new T.Mesh(new T.CylinderGeometry(.172,.178,.044,16),leatherMat)
  beltBand.scale.set(1.02,1,.74)
  beltBand.position.set(0,.018,.002)
  const beltBuckle=new T.Mesh(new T.BoxGeometry(.054,.048,.018),brushedSilverMat)
  beltBuckle.position.set(0,.018,.134)
  beltGroup.add(beltBand,beltBuckle)
  arcAnchor.add(beltGroup)

  // 4. Iron Man 3 · Tennessee Snow Parka fur-trimmed hood collar, storm flap & utility pockets
  const parkaGroup=new T.Group()
  parkaGroup.name='Tony · Outfit parkaTrim'
  const furCollar=new T.Mesh(new T.TorusGeometry(.112,.034,8,18),furTrimMat)
  furCollar.rotation.x=PI*.46
  furCollar.position.set(0,.482,-.008)
  const backHood=new T.Mesh(new T.SphereGeometry(.125,12,8,0,TAU,0,PI*.62),parkaFabricMat)
  backHood.scale.set(1.15,.92,1.02)
  backHood.rotation.x=-.95
  backHood.position.set(0,.44,-.115)
  const stormFlap=new T.Mesh(new T.BoxGeometry(.038,.44,.014),parkaFabricMat)
  stormFlap.position.set(0,.22,.135)
  parkaGroup.add(furCollar,backHood,stormFlap)
  for(const s of [-1,1]){
    const chestPocket=new T.Mesh(new T.BoxGeometry(.074,.078,.018),parkaFabricMat)
    chestPocket.position.set(s*.098,.305,.124)
    const flap=new T.Mesh(new T.BoxGeometry(.078,.018,.022),darkMetalMat)
    flap.position.set(s*.098,.338,.128)
    const lowerPocket=new T.Mesh(new T.BoxGeometry(.082,.092,.024),parkaFabricMat)
    lowerPocket.position.set(s*.104,.072,.122)
    parkaGroup.add(chestPocket,flap,lowerPocket)
  }
  arcAnchor.add(parkaGroup)

  // 5. Iron Man 3 · Mansion Tactical cross-chest DIY bandolier + belt stun pouches
  const tacticalGroup=new T.Group()
  tacticalGroup.name='Tony · Outfit tacticalRig'
  const strapFront=new T.Mesh(new T.BoxGeometry(.044,.52,.016),nylonMat)
  strapFront.position.set(-.01,.255,.134)
  strapFront.rotation.z=-.52
  const strapBack=new T.Mesh(new T.BoxGeometry(.044,.52,.016),nylonMat)
  strapBack.position.set(-.01,.255,-.126)
  strapBack.rotation.z=.52
  const chestClasp=new T.Mesh(new T.BoxGeometry(.054,.044,.024),brushedSilverMat)
  chestClasp.position.set(-.064,.355,.140)
  chestClasp.rotation.z=-.52
  const tacBelt=new T.Mesh(new T.CylinderGeometry(.175,.181,.048,16),nylonMat)
  tacBelt.scale.set(1.03,1,.76)
  tacBelt.position.set(0,.02,.002)
  tacticalGroup.add(strapFront,strapBack,chestClasp,tacBelt)
  for(const [px,pz,glow] of [[.14,.08,true],[-.14,.08,false],[0,-.132,true]]){
    const pouch=new T.Mesh(new T.BoxGeometry(.068,.082,.042),nylonMat)
    pouch.position.set(px,.02,pz)
    tacticalGroup.add(pouch)
    if(glow){
      const vial=new T.Mesh(new T.CylinderGeometry(.009,.009,.052,8),ledCyanMat)
      vial.position.set(px,.02,pz+(pz>0?.024:-.024))
      tacticalGroup.add(vial)
    }
  }
  arcAnchor.add(tacticalGroup)
  group.add(arcAnchor)

  // Arm & wrist anchors (zero-allocation matrix updates in pose())
  const upperAnchors=[new T.Group(),new T.Group()]
  const wristAnchors=[new T.Group(),new T.Group()]
  const shortSleeveProps=[],rolledCuffProps=[],mk7BraceletProps=[]
  const mk42ImplantProps=[],diyGauntletProps=[]
  for(let idx=0;idx<2;idx++){
    const s=idx===0?-1:1
    upperAnchors[idx].matrixAutoUpdate=false
    wristAnchors[idx].matrixAutoUpdate=false
    group.add(upperAnchors[idx],wristAnchors[idx])

    // Short-sleeve hem ring (Avengers tee)
    const hem=new T.Mesh(new T.CylinderGeometry(.064,.062,.024,12),innerTeeMat)
    hem.position.set(0,.032,0)
    upperAnchors[idx].add(hem)
    shortSleeveProps.push(hem)

    // Rolled-up henley sleeve cuff (IM3 Malibu workshop)
    const roll=new T.Mesh(new T.TorusGeometry(.059,.017,6,14),henleyMat)
    roll.rotation.x=PI*.5
    roll.position.set(0,.028,0)
    upperAnchors[idx].add(roll)
    rolledCuffProps.push(roll)

    // Avengers 1 Mark VII metallic tracking bracelets on BOTH wrists
    const cuff=new T.Group()
    cuff.name='Tony · MkVII Bracelet '+(idx+1)
    const band=new T.Mesh(new T.CylinderGeometry(.044,.041,.046,14),brushedSilverMat)
    band.position.set(0,.03,0)
    const ledA=new T.Mesh(new T.BoxGeometry(.012,.022,.008),ledCyanMat)
    ledA.position.set(0,.03,.043)
    const ledB=new T.Mesh(new T.BoxGeometry(.012,.022,.008),ledCyanMat)
    ledB.position.set(s*.042,.03,0)
    cuff.add(band,ledA,ledB)
    wristAnchors[idx].add(cuff)
    mk7BraceletProps.push(cuff)

    // IM3 Malibu Workshop: Mark 42 gold subcutaneous transponder implants on right forearm,
    // mechanical wristwatch on left wrist
    if(s>0){
      const implants=new T.Group()
      implants.name='Tony · Mk42 Forearm Implants'
      for(let k=0;k<3;k++){
        const pip=new T.Mesh(new T.SphereGeometry(.009,8,6),goldImplantMat)
        pip.position.set(.042,.065+k*.046,.014)
        implants.add(pip)
      }
      wristAnchors[idx].add(implants)
      mk42ImplantProps.push(implants)

      // IM3 Mansion Tactical: Improvised DIY Repulsor-Taser Gauntlet on right forearm/hand
      const diy=new T.Group()
      diy.name='Tony · IM3 DIY Repulsor Gauntlet'
      const shell=new T.Mesh(new T.CylinderGeometry(.056,.050,.115,12),brushedSilverMat)
      shell.position.set(0,.048,0)
      const coil=new T.Mesh(new T.TorusGeometry(.054,.01,6,14),diyRedMat)
      coil.rotation.x=PI*.5;coil.position.set(0,.068,0)
      const capBox=new T.Mesh(new T.BoxGeometry(.032,.072,.026),darkMetalMat)
      capBox.position.set(.048,.055,.016)
      const palmEmitter=new T.Mesh(new T.CylinderGeometry(.024,.024,.014,12),ledCyanMat)
      palmEmitter.rotation.x=PI*.5;palmEmitter.position.set(0,-.042,.036)
      diy.add(shell,coil,capBox,palmEmitter)
      wristAnchors[idx].add(diy)
      diyGauntletProps.push(diy)
    }else{
      const watch=new T.Group()
      watch.name='Tony · Workshop Watch'
      const strap=new T.Mesh(new T.CylinderGeometry(.042,.041,.024,12),darkMetalMat)
      strap.position.set(0,.028,0)
      const face=new T.Mesh(new T.CylinderGeometry(.02,.02,.012,12),brushedSilverMat)
      face.rotation.z=PI*.5;face.position.set(-.042,.028,.006)
      watch.add(strap,face)
      wristAnchors[idx].add(watch)
      mk42ImplantProps.push(watch)
    }
  }

  // Head anchor: Tony's sculpted goatee + optional Avengers/IM3 tinted aviator lenses
  const headAnchor=new T.Group()
  headAnchor.matrixAutoUpdate=false
  const beardMat=new T.MeshStandardMaterial({color:0x191310,roughness:.82})
  const stache=new T.Mesh(new T.BoxGeometry(.054,.013,.018),beardMat)
  stache.position.set(0,-.046,.103)
  const chinBeard=new T.Mesh(new T.BoxGeometry(.042,.024,.022),beardMat)
  chinBeard.position.set(0,-.083,.095)
  const soulPatch=new T.Mesh(new T.BoxGeometry(.016,.022,.018),beardMat)
  soulPatch.position.set(0,-.066,.101)

  const aviatorGroup=new T.Group()
  aviatorGroup.name='Tony · Tinted Aviators'
  const aviatorLensMat=new T.MeshStandardMaterial({
    color:0x9c5520,emissive:0x361905,emissiveIntensity:.35,
    metalness:.55,roughness:.16,transparent:true,opacity:.72
  })
  const aviatorRimMat=new T.MeshStandardMaterial({color:0x3c2d22,metalness:.88,roughness:.24})
  for(const s of [-1,1]){
    const lens=new T.Mesh(new T.CylinderGeometry(.026,.024,.005,14),aviatorLensMat)
    lens.rotation.x=PI*.5;lens.scale.set(1.12,.92,1)
    lens.position.set(s*.042,.004,.116)
    const rim=new T.Mesh(new T.TorusGeometry(.026,.0028,6,16),aviatorRimMat)
    rim.scale.set(1.12,.92,1)
    rim.position.set(s*.042,.004,.116)
    aviatorGroup.add(lens,rim)
  }
  const bridge=new T.Mesh(new T.BoxGeometry(.032,.004,.004),aviatorRimMat)
  bridge.position.set(0,.011,.117)
  aviatorGroup.add(bridge)
  aviatorGroup.visible=false

  // Sculpted full rear-crown, occipital & nape hair cap so no bald patch ever shows behind Tony's head
  const backHairMat=new T.MeshStandardMaterial({color:0x1a1412,roughness:.84,metalness:.04})
  const backHairGroup=new T.Group()
  backHairGroup.name='Tony · Rear Hair Volume'
  const crownCap=new T.Mesh(new T.SphereGeometry(.104,16,12),backHairMat)
  crownCap.scale.set(1.01,.96,.92)
  crownCap.position.set(0,.036,-.024)
  const occiputCap=new T.Mesh(new T.SphereGeometry(.094,14,10),backHairMat)
  occiputCap.scale.set(.97,.88,.84)
  occiputCap.position.set(0,-.014,-.032)
  const napeTaper=new T.Mesh(new T.CylinderGeometry(.072,.054,.062,12),backHairMat)
  napeTaper.scale.set(1.06,1,.64)
  napeTaper.position.set(0,-.052,-.046)
  napeTaper.rotation.x=.22
  backHairGroup.add(crownCap,occiputCap,napeTaper)
  for(const s of [-1,1]){
    const rearTemple=new T.Mesh(new T.SphereGeometry(.052,10,8),backHairMat)
    rearTemple.scale.set(.62,1.16,1.02)
    rearTemple.position.set(s*.076,.014,-.024)
    backHairGroup.add(rearTemple)
  }

  headAnchor.add(stache,chinBeard,soulPatch,aviatorGroup,backHairGroup)
  group.add(headAnchor)

  const p={
    scale:1.01,width:.99,style:0,wardrobeStyle:0,glasses:true,pack:false,
    coat:0x1b222f,upperArm:0x1b222f,forearm:0x1b222f,
    skin:0xd9a17f,handColor:null,hair:0x1a1412,pants:0x1d2330,
    shoes:0x17181f,accent:0x111620,bag:0x1c222e,look:1.2
  }
  const wardrobeProxy={...p}
  const glbOutfit=createTonyNewOutfitModel(group)
  let currentOutfit=TONY_OUTFITS[0]
  let lastPoseArgs={}

  function syncGlbVisibility(){
    const glbLive=!!(currentOutfit?.isGlbOutfit&&glbOutfit.isActiveAndReady())
    for(const m of meshes)m.visible=!glbLive
    arcAnchor.visible=!glbLive
    headAnchor.visible=!glbLive
    for(const a of upperAnchors)a.visible=!glbLive
    for(const a of wristAnchors)a.visible=!glbLive
    glbOutfit.root.visible=glbLive
    return glbLive
  }

  const accessoryMap={
    sabbathGraphic:[sabbathGroup],
    openBlazer:[openBlazerGroup],
    henleyPlacket:[henleyGroup],
    workshopBelt:[beltGroup],
    parkaTrim:[parkaGroup],
    tacticalRig:[tacticalGroup],
    shortSleeves:shortSleeveProps,
    rolledCuffs:rolledCuffProps,
    mk7Bracelets:mk7BraceletProps,
    mk42Implants:mk42ImplantProps,
    diyGauntlet:diyGauntletProps
  }

  function applyOutfit(idOrIndex){
    const o=resolveTonyOutfit(idOrIndex)
    currentOutfit=o
    p.style=o.hairStyle??0
    p.wardrobeStyle=o.wardrobeStyle??0
    p.glasses=!!o.glasses
    p.look=o.look??1.2
    p.coat=o.coat
    p.upperArm=o.upperArm??o.coat
    p.forearm=o.forearm??o.coat
    p.pants=o.pants
    p.shoes=o.shoes
    p.accent=o.accent
    p.bag=o.bag??o.accent
    p.skin=o.skin??0xd9a17f
    p.handColor=o.handColor??null
    p.hair=o.hair??0x1a1412
    backHairMat.color.setHex(p.hair)

    // Arc Reactor style (circle vs Avengers 1 triangle)
    const showArc=o.arcVisible!==false
    circleArc.visible=showArc&&o.arcShape!=='triangle'
    triangleArc.visible=showArc&&o.arcShape==='triangle'
    const arcScale=o.arcScale??1
    circleArc.scale.setScalar(arcScale)
    triangleArc.scale.setScalar(arcScale)
    arcCoreMat.color.setHex(o.arcColor??0x84f3ff)

    // Tinted aviator overlay
    aviatorGroup.visible=!!o.glassesTint
    if(o.glassesTint){
      aviatorLensMat.color.setHex(o.glassesLens??0x9c5520)
      aviatorRimMat.color.setHex(o.glassesRim??0x3c2d22)
    }

    // Toggle sculpted outfit accessories
    const activeSet=new Set(o.accessories||[])
    for(const [key,list] of Object.entries(accessoryMap)){
      const on=activeSet.has(key)
      for(const item of list)item.visible=on
    }
    glbOutfit.setActive(!!o.isGlbOutfit)
    syncGlbVisibility()
    return currentOutfit
  }

  const root=new T.Matrix4(),trunk=new T.Matrix4(),head=new T.Matrix4(),ankle=new T.Matrix4()
  const swatches=new Map(),local=new T.Matrix4()
  const v=new T.Vector3(),sc=new T.Vector3(),orient=new T.Quaternion(),eu=new T.Euler()
  const dirs=[-1,1]

  function joint(m,parentMat,x,y,z,rx=0,ry=0,rz=0){
    orient.setFromEuler(eu.set(rx,ry,rz,'YXZ'))
    local.compose(v.set(x,y,z),orient,sc.set(1,1,1))
    m.multiplyMatrices(parentMat,local)
  }
  function draw(inst,parentMat,tint,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    const i=inst.count++,arr=inst.instanceMatrix.array,k=i*16
    const m=parentMat.elements
    const r=rx||ry||rz?local.makeRotationFromEuler(eu.set(rx,ry,rz,'YXZ')).elements:null
    for(let j=0;j<3;j++){
      const a=m[j],b=m[j+4],c=m[j+8]
      arr[k+j]=w*(r?a*r[0]+b*r[1]+c*r[2]:a)
      arr[k+j+4]=h*(r?a*r[4]+b*r[5]+c*r[6]:b)
      arr[k+j+8]=d*(r?a*r[8]+b*r[9]+c*r[10]:c)
      arr[k+j+12]=a*x+b*y+c*z+m[j+12]
    }
    arr[k+3]=arr[k+7]=arr[k+11]=0;arr[k+15]=1
    let c=swatches.get(tint)
    if(!c){c=new T.Color(tint);swatches.set(tint,c)}
    inst.setColorAt(i,c)
  }

  function pose({phase=0,weight=0,run=0,time=0,bodyYaw=PI,lookYaw=0,lookPitch=0,turnRate=0,callArm=0}={}){
    lastPoseArgs={phase,weight,run,time,bodyYaw,lookYaw,lookPitch,turnRate,callArm}
    if(syncGlbVisibility()){
      glbOutfit.pose(lastPoseArgs)
      return
    }
    for(const m of meshes)m.count=0
    const {coat,upperArm,forearm,skin,handColor,hair,pants,width}=p
    const handTint=handColor??skin
    const stride=1.38+1.15*run
    const stepAngle=TAU*phase
    const wave=sin(stepAngle+.18)*weight
    const strike=cos((phase-.125)*TAU*2)
    const idle=1-weight
    const breath=idle*sin(2.3*time)
    const hip=.916-.048*run+.026*strike*weight+.018*idle+.007*breath
    const bend=.04+.19*run*weight+.024*strike*weight-.028*idle+.012*breath
    const sway=.016*sin(stepAngle)*weight+.012*idle*sin(time*.9)
    const headTurn=clamp(lookYaw,-.72,.72)-.14*wave
    const nod=clamp(-bend*.6+lookPitch*.35+.015*sin(time*.95),-.42,.38)

    orient.setFromEuler(eu.set(0,bodyYaw,0))
    root.compose(v.set(0,0,0),orient,sc.setScalar(p.scale))
    draw(contact,root,0xffffff,0,.012,0,.78,1,1.12)
    joint(trunk,root,sway,hip,0,bend,.18*wave,-.032*wave-clamp(turnRate*.08,-.14,.14))

    if(fitted)fitted.style(jackets,p,skin)
    draw(jackets,trunk,coat,0,0,0,width,1,1)

    joint(head,trunk,0,.655,.029,nod,headTurn,.02*wave)
    if(fitted){
      fitted.style(heads,p,hair)
      draw(heads,head,skin,0,0,0,.99,1)
      fitted.style(styles,p,p.accent)
      draw(styles,head,hair,0,0,0,.99,1)
      wardrobeProxy.style=p.wardrobeStyle
      wardrobeProxy.glasses=p.glasses
      wardrobeProxy.look=p.look
      fitted.style(detail,wardrobeProxy,p.accent,p.bag,pants)
      draw(detail,trunk,coat,0,0,0,width,1,1)
    }else{
      draw(soft,trunk,skin,0,.526,.015,.142,.163,.136)
      draw(heads,head,skin,0,0,0)
      draw(styles,head,hair,0,0,0)
      draw(soft,head,skin,0,-.028,.105,.035,.064,.048,.29)
      if(p.wardrobeStyle===0)draw(detail,trunk,p.accent,0,.31,.126,.11,.24,.016)
      if(p.glasses){
        draw(detail,head,0x1d222c,0,.011,.115,.149,.01,.011)
        for(const s of dirs)draw(soft,head,currentOutfit.glassesLens??0x1a2230,s*.041,.006,.104,.082,.052,.027,0,s*.245)
      }
      for(const s of dirs)draw(soft,head,skin,s*.092,-.008,0,.044,.063,.039)
    }

    arcAnchor.matrix.copy(trunk)
    arcAnchor.matrixWorldNeedsUpdate=true
    headAnchor.matrix.copy(head)
    headAnchor.matrixWorldNeedsUpdate=true

    const stance=.514-.279*run
    for(let idx=0;idx<dirs.length;idx++){
      const s=dirs[idx]
      const step=(phase+(s>0?.5:0))%1
      const swing=max(0,(step-stance)/(1-stance))
      const lift=sin(PI*swing)
      const reach=step<stance?.5*stance-step:-.5*stance*cos(swing*PI)-.042*sin(TAU*swing)
      const footZ=reach*stride*weight
      const footY=.089+weight*lift*lift*(.128+.19*run)*(.92+.4*cos(PI*swing))
      const footAngle=lift*(.44+.46*run)*weight
      const lx=s*.082*width,dy=hip-footY
      const dist=max(.05,sqrt(dy*dy+footZ*footZ))
      const rise=sqrt(max(0,.448*.448-.25*dist*dist))/dist
      const kneeY=(hip+footY)*.5+footZ*rise,kneeZ=footZ*.5+dy*rise
      if(fitted){
        draw(legs,root,pants,lx,(hip+kneeY)*.5,kneeZ*.5,width,1,1,Math.atan2(-kneeZ,hip-kneeY))
        draw(calves,root,pants,lx,(kneeY+footY)*.5,(kneeZ+footZ)*.5,width,1,1,Math.atan2(kneeZ-footZ,kneeY-footY))
        joint(ankle,root,lx,footY,footZ,footAngle,.065*s)
        fitted.style(shoe,p,0xffffff,0xdbd6cb)
        draw(shoe,ankle,p.shoes,0,0,0)
      }else{
        draw(legs,root,pants,lx,(hip+kneeY)*.5,kneeZ*.5,.158*width,.475,.17,Math.atan2(-kneeZ,hip-kneeY))
        draw(legs,root,pants,lx,(kneeY+footY)*.5,(kneeZ+footZ)*.5,.126*width,.495,.13,Math.atan2(kneeZ-footZ,kneeY-footY))
        joint(ankle,root,lx,footY,footZ,footAngle,.065*s)
        draw(shoe,ankle,p.shoes,0,0,0)
        draw(soft,root,pants,lx,kneeY,kneeZ,.138*width,.124,.134)
      }
      draw(contact,root,0xffffff,lx,.014,footZ+.028,.28*(1-.65*lift*weight),1,.45*(1-.65*lift*weight))

      const cycle=cos(TAU*(step+.25-.5*stance))*weight
      const reachOut=s>0?callArm:0
      let angle=.11+run*.28+(.38+.52*run)*cycle
      let lower=angle-.34-.92*run*weight
      // Mark 42 beckoning hand gesture when calling remote armor pieces!
      angle+=(-1.48-angle)*reachOut
      lower+=(-1.56-lower)*reachOut
      const spread=s*(.105+.18*reachOut),cross=0
      const shoulder=s*(.173*width+.01)
      const upper=.293*cos(spread),fore=.247*cos(cross)
      const elbowX=shoulder+.293*sin(spread)
      const elbowY=.414-upper*cos(angle),elbowZ=-upper*sin(angle)
      const wristX=elbowX+.247*sin(cross)
      const wristY=elbowY-fore*cos(lower),wristZ=elbowZ-fore*sin(lower)
      const handX=wristX+.057*sin(cross),handY=wristY-.057*cos(cross)*cos(lower)
      const handZ=wristZ-.057*cos(cross)*sin(lower)
      if(fitted){
        draw(arms,trunk,upperArm,(shoulder+elbowX)*.5,(.414+elbowY)*.5,elbowZ*.5,1,1,1,angle,0,spread)
        draw(arms,trunk,forearm,(elbowX+wristX)*.5,(elbowY+wristY)*.5,(elbowZ+wristZ)*.5,.82,.84,.83,lower,0,cross)
        fitted.style(soft,p,pants)
        draw(soft,trunk,handTint,handX,handY,handZ,1,1-.18*run*weight,1,lower+.071,0,cross)
      }else{
        draw(arms,trunk,upperArm,(shoulder+elbowX)*.5,(.414+elbowY)*.5,elbowZ*.5,.137,.324,.14,angle,0,spread)
        draw(arms,trunk,forearm,(elbowX+wristX)*.5,(elbowY+wristY)*.5,(elbowZ+wristZ)*.5,.105,.268,.108,lower,0,cross)
        draw(soft,trunk,handTint,handX,handY,handZ,.081,.14-.035*run*weight,.097,lower+.071,0,cross)
      }
      joint(upperAnchors[idx].matrix,trunk,elbowX,elbowY,elbowZ,angle,0,spread)
      upperAnchors[idx].matrixWorldNeedsUpdate=true
      joint(wristAnchors[idx].matrix,trunk,wristX,wristY,wristZ,lower,0,cross)
      wristAnchors[idx].matrixWorldNeedsUpdate=true
    }

    for(const m of meshes){
      if(!m.count)continue
      for(const attr of [m.instanceMatrix,m.instanceColor,...(m.userData.dyes||[])]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,m.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }

  function setOutfit(idOrIndex){
    const next=applyOutfit(idOrIndex)
    pose(lastPoseArgs)
    return next
  }

  applyOutfit(initialOutfitId??loadTonyOutfitId())
  pose()
  return {
    group,pose,setOutfit,glbOutfit,
    get outfit(){return currentOutfit},
    fitted:!!fitted
  }
}

export function createHall({suits,finishes,statue,hero,canvas:gameCanvas,environment,onEnter,onEquip,onLaunch,onExit,onOutfitChange,sound}){
  const scene=new T.Scene()
  scene.background=new T.Color(0x070d16)
  scene.fog=new T.FogExp2(0x070d16,.021)
  if(environment){
    scene.environment=environment
    scene.environmentIntensity=.52
  }

  const camera=new T.PerspectiveCamera(62,1,.1,95)
  const room=new T.Group()
  scene.add(room)

  scene.add(new T.HemisphereLight(0xa4d4ff,0x141e2d,1.35))
  const key=new T.DirectionalLight(0xe6f6ff,2.2)
  key.position.set(6,13,6)
  scene.add(key)
  const fill=new T.DirectionalLight(0xffd7a8,1.15)
  fill.position.set(-7,8,-5)
  scene.add(fill)
  const rim=new T.PointLight(0x52dcff,2.8,28)
  rim.position.set(0,4.5,0)
  scene.add(rim)

  const floorMat=new T.MeshStandardMaterial({color:0x0e1622,metalness:.82,roughness:.24})
  const floorDarkMat=new T.MeshStandardMaterial({color:0x09101a,metalness:.72,roughness:.36})
  const steelMat=new T.MeshStandardMaterial({color:0x202b3b,metalness:.86,roughness:.28})
  const darkSteelMat=new T.MeshStandardMaterial({color:0x131b26,metalness:.84,roughness:.34})
  const brushedMat=new T.MeshStandardMaterial({color:0x36465c,metalness:.88,roughness:.22})
  const wallMat=new T.MeshStandardMaterial({color:0x101824,metalness:.68,roughness:.44,side:T.BackSide})
  const trimMat=new T.MeshStandardMaterial({color:0x54d8ff,emissive:0x1b8fb8,emissiveIntensity:1.65,metalness:.2,roughness:.2})
  const softCyanMat=new T.MeshStandardMaterial({color:0x389ec4,emissive:0x136a8a,emissiveIntensity:1.15,metalness:.25,roughness:.28})
  const warmLightMat=new T.MeshStandardMaterial({color:0xfff1d6,emissive:0xffd89c,emissiveIntensity:1.8,metalness:.1,roughness:.2})
  const goldMat=new T.MeshStandardMaterial({color:0xffc85e,emissive:0x8c5610,emissiveIntensity:1.3,metalness:.82,roughness:.2})
  const glassMat=new T.MeshStandardMaterial({color:0x78c8e8,transparent:true,opacity:.13,metalness:.2,roughness:.08,side:T.DoubleSide,depthWrite:false})
  const holoMat=new T.MeshBasicMaterial({color:0x66e6ff,transparent:true,opacity:.42,side:T.DoubleSide})

  // Multi-tier Stark workshop deck: dark titanium base, recessed central inlay & raised bay apron
  const floor=new T.Mesh(new T.CylinderGeometry(17.6,17.6,.3,64),floorMat)
  floor.position.y=-.15;room.add(floor)
  const floorInlay=new T.Mesh(new T.CylinderGeometry(9.8,9.8,.014,56),floorDarkMat)
  floorInlay.position.y=.003;room.add(floorInlay)
  const bayApron=new T.Mesh(new T.RingGeometry(10.8,17.5,64),darkSteelMat)
  bayApron.rotation.x=-PI/2;bayApron.position.y=.006;room.add(bayApron)
  for(const [r,w,m] of [[2.35,.045,goldMat],[3.4,.055,trimMat],[7.5,.04,softCyanMat],[10.8,.06,trimMat],[14.4,.04,softCyanMat],[16.6,.05,trimMat]]){
    const ring=new T.Mesh(new T.RingGeometry(r-w,r+w,64),m)
    ring.rotation.x=-PI/2;ring.position.y=.011;room.add(ring)
  }
  // Perimeter rotunda wall & acoustic vertical ribbing
  const rotundaWall=new T.Mesh(new T.CylinderGeometry(17.35,17.35,7.9,48,1,true),wallMat)
  rotundaWall.position.y=3.95;room.add(rotundaWall)
  const wallBasePlinth=new T.Mesh(new T.CylinderGeometry(17.1,17.3,.55,48,1,true),darkSteelMat)
  wallBasePlinth.position.y=.275;room.add(wallBasePlinth)

  // Upper Mezzanine Catwalk Ring (y = 4.65) with glass safety railing & stanchions
  const catwalkDeck=new T.Mesh(new T.RingGeometry(14.75,17.3,64),darkSteelMat)
  catwalkDeck.rotation.x=-PI/2;catwalkDeck.position.y=4.62;room.add(catwalkDeck)
  const catwalkFascia=new T.Mesh(new T.TorusGeometry(14.78,.09,8,64),brushedMat)
  catwalkFascia.rotation.x=PI/2;catwalkFascia.position.y=4.56;room.add(catwalkFascia)
  const catwalkGlow=new T.Mesh(new T.TorusGeometry(14.72,.028,8,64),softCyanMat)
  catwalkGlow.rotation.x=PI/2;catwalkGlow.position.y=4.46;room.add(catwalkGlow)
  const catwalkRail=new T.Mesh(new T.TorusGeometry(14.84,.035,8,64),brushedMat)
  catwalkRail.rotation.x=PI/2;catwalkRail.position.y=5.48;room.add(catwalkRail)
  const catwalkGlass=new T.Mesh(new T.CylinderGeometry(14.84,14.84,.78,48,1,true),glassMat)
  catwalkGlass.position.y=5.06;room.add(catwalkGlass)

  // Architectural Ceiling + Glowing Stark Arc-Reactor Ceiling Oculus
  const ceiling=new T.Mesh(new T.CylinderGeometry(17.6,17.6,.3,56),darkSteelMat)
  ceiling.position.y=7.8;room.add(ceiling)
  const oculusShroud=new T.Mesh(new T.TorusGeometry(5.6,.32,10,56),steelMat)
  oculusShroud.rotation.x=PI/2;oculusShroud.position.y=7.52;room.add(oculusShroud)
  const oculusOuterRing=new T.Mesh(new T.TorusGeometry(5.2,.085,8,56),trimMat)
  oculusOuterRing.rotation.x=PI/2;oculusOuterRing.position.y=7.46;room.add(oculusOuterRing)
  const oculusInnerRing=new T.Mesh(new T.TorusGeometry(2.85,.07,8,48),trimMat)
  oculusInnerRing.rotation.x=PI/2;oculusInnerRing.position.y=7.46;room.add(oculusInnerRing)
  const oculusCoreDisc=new T.Mesh(new T.CylinderGeometry(2.6,2.6,.08,40),new T.MeshBasicMaterial({color:0xb8f4ff,transparent:true,opacity:.26}))
  oculusCoreDisc.position.y=7.56;room.add(oculusCoreDisc)

  const ribGeo=new T.BoxGeometry(.34,.28,11.6)
  const pillarGeo=new T.BoxGeometry(.58,7.8,.68)
  const pillarTrimGeo=new T.BoxGeometry(.18,7.6,.12)
  const pillarStripGeo=new T.BoxGeometry(.07,6.7,.07)
  const stanchionGeo=new T.BoxGeometry(.06,.88,.06)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    const sa=sin(a),ca=cos(a)
    // Radial ceiling ribs from Oculus to perimeter wall
    const rib=new T.Mesh(ribGeo,steelMat)
    rib.position.set(sa*11.1,7.48,ca*11.1);rib.rotation.y=a;room.add(rib)
    // Structural architectural wall buttresses
    const pillar=new T.Mesh(pillarGeo,steelMat)
    pillar.position.set(sa*16.85,3.9,ca*16.85);pillar.rotation.y=a;room.add(pillar)
    const capTrim=new T.Mesh(pillarTrimGeo,brushedMat)
    capTrim.position.set(sa*16.48,3.9,ca*16.48);capTrim.rotation.y=a;room.add(capTrim)
    const strip=new T.Mesh(pillarStripGeo,i%2===0?trimMat:softCyanMat)
    strip.position.set(sa*16.38,3.7,ca*16.38);strip.rotation.y=a;room.add(strip)
    // Catwalk handrail stanchions
    const st=new T.Mesh(stanchionGeo,brushedMat)
    st.position.set(sa*14.84,5.06,ca*14.84);st.rotation.y=a;room.add(st)
  }

  // Upgraded Central Stark Command Dais + Dual Counter-Rotating Holo Rings
  const consoleGroup=new T.Group()
  const baseFoot=new T.Mesh(new T.CylinderGeometry(2.05,2.24,.18,8),darkSteelMat)
  baseFoot.position.y=.09;consoleGroup.add(baseFoot)
  const base=new T.Mesh(new T.CylinderGeometry(1.42,1.72,.82,8),steelMat)
  base.position.y=.56;consoleGroup.add(base)
  const baseDeck=new T.Mesh(new T.CylinderGeometry(1.56,1.44,.12,8),brushedMat)
  baseDeck.position.y=.98;consoleGroup.add(baseDeck)
  const waistGlow=new T.Mesh(new T.TorusGeometry(1.58,.032,8,40),goldMat)
  waistGlow.rotation.x=PI/2;waistGlow.position.y=.52;consoleGroup.add(waistGlow)
  const collar=new T.Mesh(new T.TorusGeometry(1.48,.042,8,40),trimMat)
  collar.rotation.x=PI/2;collar.position.y=1.04;consoleGroup.add(collar)
  const lensCore=new T.Mesh(new T.CylinderGeometry(.56,.62,.05,24),trimMat)
  lensCore.position.y=1.05;consoleGroup.add(lensCore)
  // 4 angled diagnostic holo touch-pads around the dais rim
  const padGeo=new T.BoxGeometry(.48,.04,.28)
  const padScreenGeo=new T.PlaneGeometry(.40,.20)
  for(let i=0;i<4;i++){
    const a=i*PI/2+PI/4
    const padG=new T.Group()
    padG.position.set(sin(a)*1.38,1.06,cos(a)*1.38)
    padG.rotation.y=a
    const pad=new T.Mesh(padGeo,darkSteelMat);pad.rotation.x=.38;padG.add(pad)
    const scr=new T.Mesh(padScreenGeo,holoMat);scr.position.set(0,.028,.01);scr.rotation.x=-PI/2+.38;padG.add(scr)
    consoleGroup.add(padG)
  }
  const holoGlobe=new T.Mesh(
    new T.IcosahedronGeometry(.64,1),
    new T.MeshBasicMaterial({color:0x66e6ff,wireframe:true,transparent:true,opacity:.82})
  )
  holoGlobe.position.y=2.04;consoleGroup.add(holoGlobe)
  const holoRing=new T.Mesh(new T.TorusGeometry(.96,.022,8,44),trimMat)
  holoRing.position.y=2.04;holoRing.rotation.x=PI*.35;consoleGroup.add(holoRing)
  const holoRingOuter=new T.Mesh(new T.TorusGeometry(1.22,.016,8,48),goldMat)
  holoRingOuter.position.y=2.04;holoRingOuter.rotation.x=-PI*.28;holoRingOuter.rotation.z=PI*.18;consoleGroup.add(holoRingOuter)
  const holoBars=[]
  const holoBarGeo=new T.BoxGeometry(.035,.46,.035)
  for(let i=0;i<4;i++){
    const a=i*PI/2
    const bar=new T.Mesh(holoBarGeo,holoMat)
    bar.position.set(sin(a)*1.12,2.04,cos(a)*1.12)
    consoleGroup.add(bar);holoBars.push(bar)
  }
  room.add(consoleGroup)

  // Rear Stark Atelier Master Workbench & Blueprint Wall Console (sits cleanly in the open z=-14 gallery arch)
  const workshopGroup=new T.Group()
  workshopGroup.position.set(0,0,-14.3)
  const benchBase=new T.Mesh(new T.BoxGeometry(5.2,.92,1.18),darkSteelMat)
  benchBase.position.y=.46;workshopGroup.add(benchBase)
  const benchTop=new T.Mesh(new T.BoxGeometry(5.45,.09,1.32),brushedMat)
  benchTop.position.y=.96;workshopGroup.add(benchTop)
  const benchStrip=new T.Mesh(new T.BoxGeometry(5.1,.04,.04),trimMat)
  benchStrip.position.set(0,.88,.62);workshopGroup.add(benchStrip)
  // Twin translucent holographic blueprint monitors floating above the workbench
  const holoMonGeo=new T.PlaneGeometry(1.75,.92)
  for(const sx of [-1.25,1.25]){
    const mon=new T.Mesh(holoMonGeo,holoMat)
    mon.position.set(sx,1.76,-.18);mon.rotation.y=-sx*.12;workshopGroup.add(mon)
    const rimBar=new T.Mesh(new T.BoxGeometry(1.78,.035,.04),trimMat)
    rimBar.position.set(sx,1.28,-.18);rimBar.rotation.y=-sx*.12;workshopGroup.add(rimBar)
    const topBar=new T.Mesh(new T.BoxGeometry(1.78,.035,.04),goldMat)
    topBar.position.set(sx,2.24,-.18);topBar.rotation.y=-sx*.12;workshopGroup.add(topBar)
  }
  // Flanking precision armor-tool cabinets on left and right of workbench
  const cabGeo=new T.BoxGeometry(1.15,1.72,.82)
  for(const sx of [-3.65,3.65]){
    const cab=new T.Mesh(cabGeo,steelMat)
    cab.position.set(sx,.86,.15);cab.rotation.y=sx<0?.22:-.22;workshopGroup.add(cab)
    const cabGlow=new T.Mesh(new T.BoxGeometry(.96,.045,.04),goldMat)
    cabGlow.position.set(sx,1.56,.58);cabGlow.rotation.y=sx<0?.22:-.22;workshopGroup.add(cabGlow)
  }
  room.add(workshopGroup)

  // Four browsable 12-bay wings cover all 37 armors cleanly (12 + 12 + 12 + 1).
  const wingTitles=[
    'Wing I · Classic Jericho (01–12)',
    'Wing II · Tactical & Flight (13–24)',
    'Wing III · Stark & Model 51 (25–36)',
    'Wing IV · Endgame Kit (37)'
  ]
  const bayCount=12
  const bays=[]
  const bayBaseGeo=new T.CylinderGeometry(1.24,1.34,.12,8)
  const bayGeo=new T.CylinderGeometry(1.06,1.16,.18,24)
  const archGeo=new T.BoxGeometry(2.16,.22,1.86)
  const canopyTrimGeo=new T.BoxGeometry(2.04,.045,.06)
  const spotPodGeo=new T.CylinderGeometry(.09,.12,.14,12)
  const backGeo=new T.BoxGeometry(1.94,3.68,.18)
  const louverGeo=new T.BoxGeometry(1.66,.06,.08)
  const pistonGeo=new T.CylinderGeometry(.045,.045,3.2,8)
  const strutGeo=new T.BoxGeometry(.14,3.72,.16)
  const clampGeo=new T.BoxGeometry(.09,.18,.14)
  const glassGeo=new T.PlaneGeometry(1.82,3.26)
  const plaqueGeo=new T.PlaneGeometry(1.48,.31)
  const conduitGeo=new T.BoxGeometry(.12,.014,9.1)

  // Articulated fallback figure (with hip & shoulder joints so even headless Node tests without live hero animate limbs).
  function makeFallbackFigure(suitIdx){
    const pal=finishes[suitIdx]||finishes[0]
    const g=new T.Group()
    const shell=new T.MeshStandardMaterial({color:pal[2],metalness:.82,roughness:.22})
    const accent=new T.MeshStandardMaterial({color:pal[4],metalness:.85,roughness:.2})
    const glow=new T.MeshStandardMaterial({color:pal[7],emissive:pal[7],emissiveIntensity:1.8,metalness:.2,roughness:.2})
    const torso=new T.Mesh(new T.BoxGeometry(.46,.58,.26),shell);torso.position.y=1.28;g.add(torso)
    const reactor=new T.Mesh(new T.CylinderGeometry(.07,.07,.05,12),glow)
    reactor.rotation.x=PI/2;reactor.position.set(0,1.34,-.135);g.add(reactor)
    const head=new T.Mesh(new T.BoxGeometry(.24,.28,.24),shell);head.position.y=1.74;g.add(head)
    const visor=new T.Mesh(new T.BoxGeometry(.18,.06,.04),glow);visor.position.set(0,1.76,-.125);g.add(visor)
    const armPivots=[],legPivots=[]
    for(const s of [-1,1]){
      const armPivot=new T.Group();armPivot.position.set(s*.31,1.46,0)
      const shoulder=new T.Mesh(new T.BoxGeometry(.16,.18,.22),accent);shoulder.position.y=.02;armPivot.add(shoulder)
      const arm=new T.Mesh(new T.BoxGeometry(.13,.52,.15),shell);arm.position.y=-.30;armPivot.add(arm)
      g.add(armPivot);armPivots.push(armPivot)

      const legPivot=new T.Group();legPivot.position.set(s*.13,.92,0)
      const leg=new T.Mesh(new T.BoxGeometry(.16,.78,.18),shell);leg.position.y=-.39;legPivot.add(leg)
      g.add(legPivot);legPivots.push(legPivot)
    }
    g.userData.limbs={armPivots,legPivots}
    return g
  }

  function makeSuitFigure(suitIdx){
    const built=statue?.(suitIdx)
    if(built){
      const holder=new T.Group()
      holder.rotation.y=PI
      holder.add(built)
      return holder
    }
    const fb=makeFallbackFigure(suitIdx)
    fb.rotation.y=PI
    return fb
  }

  function makeBayPlaque(){
    if(typeof document==='undefined')return {mesh:new T.Group(),paint(){}}
    const canvas=document.createElement('canvas')
    canvas.width=384;canvas.height=80
    const ctx=canvas.getContext('2d')
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace
    const mat=new T.MeshBasicMaterial({map:tex})
    const mesh=new T.Mesh(plaqueGeo,mat)
    let key=''
    function paint(suitIdx,selected){
      const next=suitIdx+':'+(selected?1:0)
      if(key===next)return
      key=next
      const s=suits[suitIdx]||suits[0]
      ctx.fillStyle=selected?'#ffc75f':'#071322'
      ctx.fillRect(0,0,384,80)
      ctx.fillStyle=selected?'#1b1206':'#68e4ff'
      ctx.fillRect(0,0,10,80)
      ctx.font='700 26px monospace'
      ctx.fillStyle=selected?'#4d2e08':'#9ec9e6'
      ctx.fillText(String(suitIdx+1).padStart(2,'0'),22,50)
      ctx.font='800 28px Display,"JetBrains Mono",monospace'
      ctx.fillStyle=selected?'#1a1106':'#f2f9ff'
      ctx.fillText(s.title.toUpperCase(),74,51,294)
      tex.needsUpdate=true
    }
    return {mesh,paint}
  }

  const bayLiteGeo=new T.BoxGeometry(.055,3.34,.055)
  const bayAccentGeo=new T.BoxGeometry(.035,1.15,.035)
  for(let i=0;i<bayCount;i++){
    const angle=-PI*.82+(i/(bayCount-1))*PI*1.64
    const x=sin(angle)*12.6,z=cos(angle)*12.6
    // Radial floor power conduit linking central dais to this armor bay
    const conduit=new T.Mesh(conduitGeo,softCyanMat)
    conduit.position.set(sin(angle)*6.85,.012,cos(angle)*6.85)
    conduit.rotation.y=angle
    room.add(conduit)

    const bay=new T.Group()
    bay.position.set(x,0,z)
    bay.lookAt(0,0,0)

    // 2-tier beveled hydraulic lift plinth + recessed glow ring
    const plinthBase=new T.Mesh(bayBaseGeo,darkSteelMat);plinthBase.position.y=.06;bay.add(plinthBase)
    const plinth=new T.Mesh(bayGeo,steelMat);plinth.position.y=.18;bay.add(plinth)
    const subRing=new T.Mesh(new T.TorusGeometry(1.18,.024,8,32),softCyanMat)
    subRing.rotation.x=PI/2;subRing.position.y=.12;bay.add(subRing)

    // Sculpted overhead gantry canopy with twin recessed spotlight pods
    const cap=new T.Mesh(archGeo,steelMat);cap.position.y=3.78;bay.add(cap)
    const capTrim=new T.Mesh(canopyTrimGeo,brushedMat);capTrim.position.set(0,3.68,.92);bay.add(capTrim)
    const capGlow=new T.Mesh(new T.BoxGeometry(1.68,.035,.16),warmLightMat);capGlow.position.set(0,3.65,.34);bay.add(capGlow)
    for(const sx of [-.54,.54]){
      const pod=new T.Mesh(spotPodGeo,darkSteelMat);pod.position.set(sx,3.63,.46);pod.rotation.x=-.24;bay.add(pod)
      const lens=new T.Mesh(new T.CylinderGeometry(.07,.07,.02,10),warmLightMat);lens.position.set(sx,3.56,.44);lens.rotation.x=-.24;bay.add(lens)
    }

    // Mechanical Stark rear service bulkhead with calibration louvers & hydraulic pistons
    const back=new T.Mesh(backGeo,darkSteelMat);back.position.set(0,1.92,-.82);bay.add(back)
    for(let lv=0;lv<5;lv++){
      const louver=new T.Mesh(louverGeo,brushedMat)
      louver.position.set(0,.78+lv*.62,-.71)
      louver.rotation.x=.22
      bay.add(louver)
    }
    const rearCore=new T.Mesh(new T.CylinderGeometry(.22,.22,.04,16),softCyanMat)
    rearCore.rotation.x=PI/2;rearCore.position.set(0,2.04,-.72);bay.add(rearCore)

    for(const s of [-1,1]){
      const st=new T.Mesh(strutGeo,steelMat);st.position.set(s*.96,1.92,-.68);bay.add(st)
      const piston=new T.Mesh(pistonGeo,brushedMat);piston.position.set(s*.74,1.92,-.72);bay.add(piston)
      const lite=new T.Mesh(bayLiteGeo,trimMat);lite.position.set(s*.84,1.92,-.64);bay.add(lite)
      const goldAcc=new T.Mesh(bayAccentGeo,goldMat);goldAcc.position.set(s*1.03,1.92,-.62);bay.add(goldAcc)
      // Side glass retainer clamps
      for(const cy of [.75,2.95]){
        const cl=new T.Mesh(clampGeo,brushedMat);cl.position.set(s*.91,cy,.64);bay.add(cl)
      }
    }
    const glass=new T.Mesh(glassGeo,glassMat);glass.position.set(0,1.92,.64);bay.add(glass)
    const ring=new T.Mesh(new T.TorusGeometry(1.06,.034,8,32),trimMat)
    ring.rotation.x=PI/2;ring.position.y=.28;bay.add(ring)
    const baySpot=new T.PointLight(0x88eeff,.95,5.8)
    baySpot.position.set(0,3.28,.35);bay.add(baySpot)

    const plaque=makeBayPlaque()
    plaque.mesh.position.set(0,3.5,.86)
    bay.add(plaque.mesh)

    const mount=new T.Group()
    mount.position.y=.27
    bay.add(mount)
    room.add(bay)
    bays.push({slot:i,suitIdx:i,x,z,bay,mount,figure:null,ring,plaque})
  }

  // Walkable NPC-based Tony Stark character + world-space live articulated Armor
  const player=new T.Group()
  const civilian=new T.Group()
  const tony=createTonyNpc(civilian)
  const armoredFallback=new T.Group()
  armoredFallback.visible=false
  player.add(civilian,armoredFallback)

  const gantryRingA=new T.Mesh(new T.TorusGeometry(.82,.028,8,36),goldMat)
  const gantryRingB=new T.Mesh(new T.TorusGeometry(.64,.022,8,36),trimMat)
  gantryRingA.rotation.x=gantryRingB.rotation.x=PI/2
  gantryRingA.visible=gantryRingB.visible=false
  player.add(gantryRingA,gantryRingB)
  scene.add(player)

  const keys=new Set()
  const statueCache=new Map()
  let active=false,wing=2,px=0,pz=5.8,yaw=0,pitch=-.08
  let walkPhase=0,walkWeight=0,runBlend=0,hallTime=0,bodyOffsetYaw=0,turnRate=0
  let selectedSuit=0,wearingSuit=false,suitUpTimer=0,latchStep=0
  let nearBay=null,nearConsole=false,toast='',toastTimer=0,outfitPreviewTimer=0
  let lastMouseX=null,lastMouseY=null,edgePanX=0
  let savedHeroParent=null,fallbackRig=null

  // Pose & Studio Lighting Showcase Switch (Item 85)
  const SHOWCASE_POSES=['Standard','Hero Landing','Flight Ready','Unibeam Aim']
  const LIGHTING_MOODS=[
    {name:'Stark Blue',key:0xe6f6ff,fill:0xffd7a8,rim:0x52dcff,bg:0x070d16},
    {name:'Gold Atelier',key:0xffe4b8,fill:0xffa042,rim:0xffc85e,bg:0x120c06},
    {name:'Crimson Tactical',key:0xffc6be,fill:0x6692ff,rim:0xff3b3b,bg:0x14070a},
    {name:'Arctic Clean',key:0xffffff,fill:0xc8ecff,rim:0x96f0ff,bg:0x0b1520}
  ]
  let showcasePoseIdx=0,lightingMoodIdx=0
  let compareEl=null

  function cycleShowcasePose(){
    showcasePoseIdx=(showcasePoseIdx+1)%SHOWCASE_POSES.length
    sound?.click?.()
    announce(`Hall Pose Showcase · ${SHOWCASE_POSES[showcasePoseIdx]}`,1.6)
    return SHOWCASE_POSES[showcasePoseIdx]
  }

  function cycleLightingMood(){
    lightingMoodIdx=(lightingMoodIdx+1)%LIGHTING_MOODS.length
    const m=LIGHTING_MOODS[lightingMoodIdx]
    key.color.setHex(m.key);fill.color.setHex(m.fill);rim.color.setHex(m.rim)
    scene.background.setHex(m.bg);scene.fog.color.setHex(m.bg)
    sound?.click?.()
    announce(`Hall Studio Lighting · ${m.name}`,1.6)
    return m.name
  }

  function updateComparisonCard(bay){
    if(typeof document==='undefined')return
    if(!compareEl){
      compareEl=document.createElement('div')
      compareEl.id='hallCompareCard'
      compareEl.className='hall-compare-card'
      compareEl.hidden=true
      document.body.appendChild(compareEl)
    }
    if(!active||!bay||bay.suitIdx<0||bay.suitIdx===selectedSuit){
      compareEl.hidden=true
      return
    }
    const a=suits[selectedSuit]||suits[0]
    const b=suits[bay.suitIdx]||suits[0]
    const statRow=(label,va,vb)=>`<div class="hc-row"><span>${label}</span><b>${va}</b><i>vs</i><strong>${vb}</strong></div>`
    compareEl.innerHTML=`
      <div class="hc-head"><span>EQUIPPED: ${a.title}</span><span>BAY: ${b.title}</span></div>
      ${statRow('SPEED',Math.round((a.speed||1)*100),Math.round((b.speed||1)*100))}
      ${statRow('POWER',Math.round((a.damage||1)*100),Math.round((b.damage||1)*100))}
      ${statRow('ARMOR',Math.round((a.armor||1)*100),Math.round((b.armor||1)*100))}
      ${statRow('SPEC',a.spec||'STD',b.spec||'STD')}
    `
    compareEl.hidden=false
  }

  function cachedFigure(suitIdx){
    if(!statueCache.has(suitIdx))statueCache.set(suitIdx,makeSuitFigure(suitIdx))
    return statueCache.get(suitIdx).clone()
  }

  function releaseLiveHero(){
    if(!hero?.root)return
    if(hero.root.parent===scene){
      scene.remove(hero.root)
      if(savedHeroParent)savedHeroParent.add(hero.root)
    }
    hero.root.position.set(0,.028,0)
    hero.root.rotation.set(0,0,0)
    hero.root.scale.setScalar(1)
    hero.root.visible=true
    hero.assembly?.close?.()
  }

  function populateWing(w){
    const count=max(1,Math.ceil(suits.length/bayCount))
    wing=((w%count)+count)%count
    const start=wing*bayCount
    for(let i=0;i<bayCount;i++){
      const b=bays[i],idx=start+i
      b.mount.clear()
      if(idx<suits.length){
        b.bay.visible=true
        b.suitIdx=idx
        b.figure=cachedFigure(idx)
        b.mount.add(b.figure)
        b.plaque.paint(idx,idx===selectedSuit)
      }else{
        b.bay.visible=false
        b.suitIdx=-1
        b.figure=null
      }
    }
    syncWingTabs()
    syncPrompt()
  }

  function syncPlayerArmor(){
    releaseLiveHero()
    armoredFallback.clear()
    fallbackRig=null
    if(wearingSuit){
      if(hero?.root){
        // Attach hero.root directly to Hall's world scene so src/motion.js
        // measures real world (dx, dz) displacement and drives the full
        // 26-channel Iron Man walking, turning, and sprinting animation!
        savedHeroParent=hero.root.parent||savedHeroParent
        hero.setSuit(selectedSuit)
        hero.root.position.set(px,0,pz)
        hero.root.rotation.set(0,yaw+bodyOffsetYaw,0)
        hero.root.visible=true
        scene.add(hero.root)
        // Prime motion.js previous position so frame 1 after equip has 0 teleport jump
        hero.update(1/60,{time:hallTime,suit:selectedSuit,showcase:false,grounded:true,fly:0,speed:0,run:0,assembly:-1})
      }else{
        fallbackRig=makeFallbackFigure(selectedSuit)
        armoredFallback.add(fallbackRig)
      }
    }
    civilian.visible=!wearingSuit
    armoredFallback.visible=wearingSuit&&!hero?.root
  }

  function triggerSuitUp(idx){
    selectedSuit=(idx+suits.length)%suits.length
    onEquip(selectedSuit)
    wearingSuit=true
    suitUpTimer=1.05
    latchStep=0
    syncPlayerArmor()
    const targetWing=Math.floor(selectedSuit/bayCount)
    if(targetWing!==wing)populateWing(targetWing)
    else for(const b of bays)if(b.suitIdx>=0)b.plaque.paint(b.suitIdx,b.suitIdx===selectedSuit)
    const s=suits[selectedSuit]
    announce(`Gantry assembly · Equipped ${s.title} (${s.spec})`,2.2)
    sound?.click?.()
    syncPrompt()
  }

  function stepOutOfArmor(){
    if(!wearingSuit)return
    wearingSuit=false
    suitUpTimer=0
    gantryRingA.visible=gantryRingB.visible=false
    syncPlayerArmor()
    announce('Stepped out of armor · Tony Stark workshop mode',1.6)
    sound?.click?.()
    syncPrompt()
  }

  function announce(msg,seconds=1.8){
    toast=msg;toastTimer=seconds
    syncStatus()
  }

  function syncWingTabs(){
    if(typeof document==='undefined')return
    for(const btn of document.querySelectorAll('[data-hall-wing]')){
      const w=Number(btn.dataset.hallWing)
      btn.setAttribute('aria-pressed',String(w===wing))
    }
  }

  let wardrobeOpen=false
  function setWardrobeOpen(open){
    wardrobeOpen=!!open
    if(typeof document==='undefined')return wardrobeOpen
    const list=document.getElementById('hallOutfits')
    const toggle=document.getElementById('hallOutfitToggle')
    if(list)list.hidden=!wardrobeOpen
    if(toggle)toggle.setAttribute('aria-expanded',String(wardrobeOpen))
    return wardrobeOpen
  }
  function toggleWardrobe(){
    const next=setWardrobeOpen(!wardrobeOpen)
    sound?.click?.()
    return next
  }
  const onWardrobeToggleClick=()=>toggleWardrobe()
  if(typeof document!=='undefined'){
    document.getElementById('hallOutfitToggle')?.addEventListener('click',onWardrobeToggleClick)
  }

  function syncOutfitTabs(){
    if(typeof document==='undefined')return
    const cur=tony.outfit.id
    for(const btn of document.querySelectorAll('[data-tony-outfit]')){
      btn.setAttribute('aria-pressed',String(btn.dataset.tonyOutfit===cur))
    }
    const curEl=document.getElementById('hallOutfitCurrent')
    if(curEl)curEl.textContent=tony.outfit.shortName||tony.outfit.name
  }

  function setOutfit(idOrIndex,{silent=false,preview=true,persist=true}={}){
    const chosen=tony.setOutfit(idOrIndex)
    if(persist)saveTonyOutfitId(chosen.id)
    if(wearingSuit&&preview){
      wearingSuit=false
      suitUpTimer=0
      gantryRingA.visible=gantryRingB.visible=false
      syncPlayerArmor()
    }
    if(preview&&active){
      outfitPreviewTimer=3.8
    }
    syncOutfitTabs()
    onOutfitChange?.(chosen)
    if(!silent){
      announce(`Tony Outfit · ${chosen.name} (${chosen.era})`,2.2)
      sound?.click?.()
      syncPrompt()
    }
    return chosen
  }

  function cycleOutfit(delta=1){
    const next=cycleTonyOutfit(tony.outfit.id,delta)
    return setOutfit(next.id)
  }

  function syncStatus(){
    if(typeof document==='undefined')return
    const statusEl=document.getElementById('hallStatus')
    if(!statusEl)return
    const s=suits[selectedSuit]||suits[0]
    const base=`Equipped: ${String(selectedSuit+1).padStart(2,'0')}/${suits.length} ${s.title} · Tony: ${tony.outfit.shortName} · ${wingTitles[wing]||('Wing '+(wing+1))}`
    statusEl.textContent=toastTimer>0&&toast?`${toast}   —   ${base}`:base
  }

  function syncPrompt(){
    if(typeof document==='undefined')return
    const prompt=document.getElementById('hallPrompt')
    const consoleUi=document.getElementById('hallConsole')
    if(!prompt||!consoleUi)return
    if(nearConsole){
      prompt.textContent='Mission Console — Press 1–7 or click a mission to deploy in '+suits[selectedSuit].title
      consoleUi.hidden=false
    }else if(nearBay&&nearBay.suitIdx>=0){
      const s=suits[nearBay.suitIdx]
      prompt.textContent=`[G] Suit up in ${s.title} (${s.spec}) · [P] Pose · [L] Lights · [Tab] Wing · [C] Tony Outfit`+(wearingSuit?' · [X] Step out':'')
      consoleUi.hidden=true
    }else{
      prompt.textContent=(wearingSuit?`${suits[selectedSuit].title} active`:`Tony Stark (${tony.outfit.name})`)+
        ' · WASD walk · [P] Pose Showcase · [L] Studio Lights · [C] Outfit · [Tab] Wing'+(wearingSuit?' · [X] Step out':'')
      consoleUi.hidden=true
    }
    updateComparisonCard(nearBay)
    syncStatus()
  }

  function enter(currentSuit=0){
    active=true
    if(hero?.root?.parent&&hero.root.parent!==scene)savedHeroParent=hero.root.parent
    selectedSuit=(currentSuit+suits.length)%suits.length
    wearingSuit=false
    suitUpTimer=0;outfitPreviewTimer=0
    px=0;pz=5.8;yaw=0;pitch=-.08
    walkPhase=0;walkWeight=0;runBlend=0;bodyOffsetYaw=0;turnRate=0
    lastMouseX=lastMouseY=null;edgePanX=0
    keys.clear()
    tony.setOutfit(loadTonyOutfitId())
    syncPlayerArmor()
    tony.pose({phase:0,weight:0,run:0,time:hallTime,bodyYaw:PI})
    populateWing(Math.floor(selectedSuit/bayCount))
    syncOutfitTabs()
    setWardrobeOpen(false)
    onEnter?.()
    if(typeof document!=='undefined')document.body.dataset.mode='hall'
    announce(`Welcome to the Hall of Armor · ${suits.length} bays online`,2.0)
    syncPrompt()
  }

  function exit(){
    if(!active)return
    active=false
    keys.clear();lastMouseX=lastMouseY=null;edgePanX=0
    gantryRingA.visible=gantryRingB.visible=false
    setWardrobeOpen(false)
    if(compareEl)compareEl.hidden=true
    releaseLiveHero()
    if(typeof document!=='undefined'&&document.pointerLockElement)document.exitPointerLock()
    onExit?.()
  }

  function setWing(w){
    populateWing(w)
    sound?.click?.()
    announce(wingTitles[wing]||('Wing '+(wing+1)),1.4)
  }

  function onKeyDown(e){
    if(!active)return
    const k=e.code
    if(['Escape','KeyG','KeyX','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(k))e.preventDefault()
    e.stopImmediatePropagation()
    keys.add(k)
    if(e.repeat)return
    if(k==='Escape'){exit();return}
    if(k==='Tab'){setWing(wing+1);return}
    if(k==='KeyP'){cycleShowcasePose();return}
    if(k==='KeyL'){cycleLightingMood();return}
    if(k==='KeyC'){if(e.ctrlKey)e.preventDefault();cycleOutfit(e.ctrlKey?-1:1);return}
    if((k==='KeyX'||e.key==='<'||(k==='IntlBackslash'&&!e.shiftKey&&e.key!=='>'))&&wearingSuit){stepOutOfArmor();return}
    if((k==='KeyG'||k==='Enter')&&nearBay&&nearBay.suitIdx>=0){
      e.preventDefault?.()
      triggerSuitUp(nearBay.suitIdx)
      return
    }
    if(k==='KeyY'){
      triggerSuitUp(nearBay?.suitIdx>=0?nearBay.suitIdx:selectedSuit)
      return
    }
    if(k==='ArrowLeft'||k==='ArrowRight'){
      selectedSuit=(selectedSuit+(k==='ArrowRight'?1:-1)+suits.length)%suits.length
      onEquip(selectedSuit)
      if(wearingSuit)syncPlayerArmor()
      const targetWing=Math.floor(selectedSuit/bayCount)
      if(targetWing!==wing)populateWing(targetWing)
      else for(const b of bays)if(b.suitIdx>=0)b.plaque.paint(b.suitIdx,b.suitIdx===selectedSuit)
      const s=suits[selectedSuit]
      announce(`${s.title} (${s.spec})`,1.5)
      sound?.click?.()
      syncPrompt()
      return
    }
    if(nearConsole&&/^Digit[1-8]$/.test(k)){
      const modes=['start','patrol','arena','invasion','course','pier','boss','grandPrix']
      const m=modes[Number(k.slice(-1))-1]
      if(m){
        active=false;keys.clear();lastMouseX=lastMouseY=null;edgePanX=0
        gantryRingA.visible=gantryRingB.visible=false;suitUpTimer=0
        releaseLiveHero()
        onLaunch(m)
      }
    }
  }
  function onKeyUp(e){
    if(!active)return
    keys.delete(e.code)
  }
  function onBlur(){
    keys.clear()
    lastMouseX=lastMouseY=null
    edgePanX=0
  }
  function onMouseDown(e){
    if(!active||nearConsole)return
    const t=e?.target
    if(t instanceof Element&&t.closest('#hallHud'))return
    if(gameCanvas&&typeof document!=='undefined'&&document.pointerLockElement!==gameCanvas){
      try{gameCanvas.requestPointerLock?.()?.catch?.(()=>{})}catch{}
    }
  }
  function onMouseMove(e){
    if(!active)return
    let mx=e.movementX,my=e.movementY
    const locked=typeof document!=='undefined'&&!!document.pointerLockElement
    if(!locked&&typeof e.clientX==='number'){
      if(!mx&&!my&&lastMouseX!==null){mx=e.clientX-lastMouseX;my=e.clientY-lastMouseY}
      lastMouseX=e.clientX;lastMouseY=e.clientY
      if(e.isTrusted&&typeof innerWidth==='number'&&innerWidth>0){
        const ux=e.clientX/innerWidth
        edgePanX=ux<.045?-(1-ux/.045):ux>.955?(ux-.955)/.045:0
      }else edgePanX=0
    }else{
      lastMouseX=lastMouseY=null;edgePanX=0
    }
    yaw-=mx*.0026
    pitch=T.MathUtils.clamp(pitch-my*.0022,-.55,.45)
  }

  if(typeof window!=='undefined'){
    window.addEventListener('keydown',onKeyDown,true)
    window.addEventListener('keyup',onKeyUp,true)
    window.addEventListener('mousedown',onMouseDown)
    window.addEventListener('mousemove',onMouseMove)
    window.addEventListener('blur',onBlur)
  }

  function update(dt,renderer){
    if(!active)return
    hallTime+=dt
    holoGlobe.rotation.y+=dt*.65
    holoRing.rotation.z-=dt*.45
    holoRingOuter.rotation.y+=dt*.36
    holoRingOuter.rotation.z+=dt*.24
    for(let i=0;i<holoBars.length;i++){
      holoBars[i].position.y=2.04+sin(hallTime*2.2+i*1.57)*.14
    }
    if(toastTimer>0){
      toastTimer=max(0,toastTimer-dt)
      if(toastTimer===0)syncStatus()
    }
    if(edgePanX&&(typeof document==='undefined'||!document.pointerLockElement)){
      yaw-=edgePanX*dt*1.75
    }

    let assemblyTime=-1
    if(suitUpTimer>0){
      const isNano=isNanotechSuitUp(suits[selectedSuit])
      const dur=isNano?NANOTECH_DURATION:assemblyDuration
      suitUpTimer=max(0,suitUpTimer-dt)
      const u=1-suitUpTimer/1.05
      assemblyTime=suitUpTimer>0?u*dur:-1
      gantryRingA.visible=gantryRingB.visible=!isNano&&suitUpTimer>0
      gantryRingA.position.y=.18+u*1.85
      gantryRingB.position.y=1.95-u*1.7
      gantryRingA.scale.setScalar(.85+.3*sin(u*PI))
      gantryRingB.scale.setScalar(1.1-.25*sin(u*PI))
      const step=Math.floor(u*(isNano?9:5))
      if(step>latchStep){latchStep=step;sound?.latch?.(step%4)}
      if(!hero?.root)armoredFallback.scale.setScalar(.92+.08*T.MathUtils.smoothstep(u,0,.55))
    }

    const fwd=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)
    const str=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)
    const sprinting=keys.has('ShiftLeft')||keys.has('ShiftRight')
    const speed=wearingSuit?(sprinting?8.4:4.2):(sprinting?5.8:2.85)
    const len=Math.hypot(fwd,str)
    let moveSpeed=0
    if(len>0){
      outfitPreviewTimer=0
      const nf=fwd/len,ns=str/len
      const sy=sin(yaw),cy=cos(yaw)
      px+=(-sy*nf+cy*ns)*speed*dt
      pz+=(-cy*nf-sy*ns)*speed*dt
      const r=Math.hypot(px,pz)
      if(r>14.9){px*=14.9/r;pz*=14.9/r}
      if(r<2.08&&r>1e-4){px*=2.08/r;pz*=2.08/r}
      moveSpeed=speed
      const desiredOffset=Math.atan2(-ns,nf)
      const diff=Math.atan2(sin(desiredOffset-bodyOffsetYaw),cos(desiredOffset-bodyOffsetYaw))
      const stepTurn=diff*(1-Math.exp(-dt*12))
      turnRate=dt>1e-4?stepTurn/dt:0
      bodyOffsetYaw=Math.atan2(sin(bodyOffsetYaw+stepTurn),cos(bodyOffsetYaw+stepTurn))
    }else{
      if(outfitPreviewTimer>0)outfitPreviewTimer=max(0,outfitPreviewTimer-dt)
      const targetOffset=outfitPreviewTimer>0&&!wearingSuit?PI-.22:0
      const diff=Math.atan2(sin(targetOffset-bodyOffsetYaw),cos(targetOffset-bodyOffsetYaw))
      bodyOffsetYaw+=diff*(1-Math.exp(-dt*7.5))
      turnRate*=Math.exp(-dt*10)
    }

    const blend=1-Math.exp(-dt*(len>0?11:9))
    walkWeight+=((len>0?1:0)-walkWeight)*blend
    if(walkWeight<.002&&len===0)walkWeight=0
    runBlend+=((len>0&&sprinting?1:0)-runBlend)*(1-Math.exp(-dt*8))
    const strideLen=1.38+1.15*runBlend
    if(moveSpeed>0||walkWeight>.02){
      walkPhase=(walkPhase+(moveSpeed*dt)/strideLen)%1
    }

    player.position.set(px,0,pz)
    player.rotation.y=yaw

    if(!wearingSuit){
      tony.pose({
        phase:walkPhase,
        weight:walkWeight,
        run:runBlend,
        time:hallTime,
        bodyYaw:PI+bodyOffsetYaw,
        lookYaw:-bodyOffsetYaw*.65,
        lookPitch:pitch,
        turnRate
      })
    }else if(hero?.root&&hero.root.parent===scene){
      // Move hero.root in world coordinates BEFORE hero.update() so src/motion.js
      // computes real velocity (dx, dz) and animates the full 26-channel armored stride!
      hero.root.position.set(px,0,pz)
      hero.root.rotation.set(0,yaw+bodyOffsetYaw,0)
      hero.update(dt,{
        time:hallTime,
        suit:selectedSuit,
        showcase:false,
        grounded:true,
        fly:0,
        land:0,
        speed:moveSpeed*walkWeight,
        run:clamp((moveSpeed*walkWeight)/7,0,1),
        sprint:+(sprinting&&len>0),
        turn:clamp(turnRate*.15,-.6,.6),
        sightPitch:pitch,
        assembly:assemblyTime
      })
    }else if(fallbackRig?.userData?.limbs){
      const {armPivots,legPivots}=fallbackRig.userData.limbs
      const swing=sin(walkPhase*TAU)*walkWeight*(.52+.24*runBlend)
      armoredFallback.rotation.y=bodyOffsetYaw
      armoredFallback.position.y=walkWeight*Math.abs(sin(walkPhase*TAU))*.045
      legPivots[0].rotation.x=swing;legPivots[1].rotation.x=-swing
      armPivots[0].rotation.x=-swing*.8;armPivots[1].rotation.x=swing*.8
    }

    const wasNearConsole=nearConsole
    nearConsole=Math.hypot(px,pz)<3.6
    if(nearConsole&&!wasNearConsole&&typeof document!=='undefined'&&document.pointerLockElement){
      document.exitPointerLock()
    }
    nearBay=null
    let bestD=2.85
    for(const b of bays){
      if(!b.bay.visible||b.suitIdx<0)continue
      const d=Math.hypot(px-b.x,pz-b.z)
      const hot=d<2.85||b.suitIdx===selectedSuit
      b.ring.material=hot?goldMat:trimMat
      if(b.figure){
        const hideInBay=wearingSuit&&b.suitIdx===selectedSuit
        b.figure.visible=!hideInBay
        if(!hideInBay){
          const baseRot=b.suitIdx===selectedSuit?sin(hallTime*1.5)*.18:0
          b.figure.rotation.y=PI+baseRot+(showcasePoseIdx===3?.24:0)
          b.figure.rotation.x=showcasePoseIdx===1?.22:showcasePoseIdx===2?-.14:0
          b.figure.position.y=showcasePoseIdx===2?.24+sin(hallTime*2.4)*.06:showcasePoseIdx===1?-.16:0
        }
      }
      if(d<bestD){bestD=d;nearBay=b}
    }
    syncPrompt()

    const sy=sin(yaw),cy=cos(yaw)
    const camX=px+sy*3.25+cy*.55
    const camZ=pz+cy*3.25-sy*.55
    const camY=2.18-sin(pitch)*1.6
    camera.position.set(camX,max(.6,min(6.6,camY)),camZ)
    camera.lookAt(px-sy*2.5,1.55+sin(pitch)*2.2,pz-cy*2.5)
    const w=typeof innerWidth==='number'?innerWidth:1280,h=typeof innerHeight==='number'?innerHeight:720
    camera.aspect=w/max(1,h)
    camera.updateProjectionMatrix()
    renderer?.render(scene,camera)
  }

  function dispose(){
    releaseLiveHero()
    if(typeof document!=='undefined'){
      document.getElementById('hallOutfitToggle')?.removeEventListener('click',onWardrobeToggleClick)
    }
    if(typeof window!=='undefined'){
      window.removeEventListener('keydown',onKeyDown,true)
      window.removeEventListener('keyup',onKeyUp,true)
      window.removeEventListener('mousedown',onMouseDown)
      window.removeEventListener('mousemove',onMouseMove)
      window.removeEventListener('blur',onBlur)
    }
  }

  return {
    enter,exit,update,dispose,setWing,setOutfit,cycleOutfit,triggerSuitUp,stepOutOfArmor,
    cycleShowcasePose,cycleLightingMood,setWardrobeOpen,toggleWardrobe,
    get active(){return active},
    get wing(){return wing},
    get selectedSuit(){return selectedSuit},
    get wearingSuit(){return wearingSuit},
    get outfit(){return tony.outfit},
    get wardrobeOpen(){return wardrobeOpen},
    stats:()=>({
      active,wing,selectedSuit,wearingSuit,walkPhase,walkWeight,wardrobeOpen,
      armorStride:wearingSuit&&hero?hero.stridePhase:walkPhase,
      tonyNpc:tony.fitted,yaw,pitch,outfit:tony.outfit.id,
      poseShowcase:SHOWCASE_POSES[showcasePoseIdx],
      lightingMood:LIGHTING_MOODS[lightingMoodIdx].name,
      bays:bays.filter(b=>b.bay.visible).map(b=>b.suitIdx)
    })
  }
}
