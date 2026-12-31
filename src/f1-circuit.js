import * as T from 'three'
import {
  F1_DECK_Y,F1_TOTAL_LAPS,F1_TRACK_WIDTH,F1_LIVERIES,MANHATTAN_GP_WAYPOINTS,
  computeF1DeckBounds,createF1RaceState,createF1Spline,formatF1Time,isOnF1Ground,sampleF1Track
} from './f1-logic.js'
import {buildDetailedF1Car} from './f1-car-mesh.js'
import {loadF1CarGlbTemplate} from './f1-car-glb.js'
import {createF1CarState,projectPointToTrack,stepF1CarPhysics,triggerPitStop} from './f1-car-physics.js'
import {separateFromOrientedCar} from './combat-physics.js'

const V=T.Vector3,PI=Math.PI,clamp=T.MathUtils.clamp

function makeAsphaltTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=256;c.height=256
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#242830'
  g.fillRect(0,0,256,256)
  // Darkened twin rubbered racing-line grooves + fine aggregate speckle
  const grad=g.createLinearGradient(0,0,256,0)
  grad.addColorStop(0,'#2f343e')
  grad.addColorStop(.14,'#22262e')
  grad.addColorStop(.32,'#171a20')
  grad.addColorStop(.50,'#20242c')
  grad.addColorStop(.68,'#171a20')
  grad.addColorStop(.86,'#22262e')
  grad.addColorStop(1,'#2f343e')
  g.fillStyle=grad
  g.fillRect(0,0,256,256)
  for(let i=0;i<1800;i++){
    const x=(i*73)%256,y=(i*137)%256
    g.fillStyle=i%3===0?'rgba(255,255,255,0.038)':'rgba(0,0,0,0.09)'
    g.fillRect(x,y,2,2)
  }
  // Crisp FIA white track boundary lines + subtle dashed centerline guide
  g.fillStyle='#f0f4fa'
  g.fillRect(8,0,6,256)
  g.fillRect(242,0,6,256)
  g.fillStyle='rgba(255,255,255,0.09)'
  g.fillRect(126,18,4,82)
  g.fillRect(126,146,4,82)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(1,1)
  tex.anisotropy=8
  return tex
}

function makeKerbTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=64;c.height=128
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#dc2426'
  g.fillRect(0,0,64,64)
  g.fillStyle='#f6f8fc'
  g.fillRect(0,64,64,64)
  // Subtle chamfer edge & tire scuffing
  g.fillStyle='rgba(0,0,0,0.18)'
  g.fillRect(0,0,6,128)
  g.fillRect(58,0,6,128)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(1,1)
  tex.anisotropy=8
  return tex
}

function makeRunoffTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const g=c.getContext('2d')
  if(!g)return null
  // Iconic Paul Ricard / Yas Marina high-grip coastal blue & crimson friction stripes
  g.fillStyle='#1f4b78'
  g.fillRect(0,0,128,128)
  g.strokeStyle='#2f78b8'
  g.lineWidth=14
  for(let y=-128;y<256;y+=34){
    g.beginPath();g.moveTo(0,y);g.lineTo(128,y+64);g.stroke()
  }
  g.fillStyle='#c4242b'
  g.fillRect(112,0,16,128)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(1,1)
  tex.anisotropy=8
  return tex
}

function makeSponsorBarrierTexture(repeatX=1){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=64
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#141820'
  g.fillRect(0,0,512,64)
  g.fillStyle='#d8242b'
  g.fillRect(0,0,512,9)
  g.fillStyle='#f0c152'
  g.fillRect(0,55,512,9)
  g.font='800 26px sans-serif'
  g.textBaseline='middle'
  g.fillStyle='#f4f7fc'
  g.fillText('STARK GP',18,34)
  g.fillStyle='#f0c152'
  g.fillText('NORTHSTAR',186,34)
  g.fillStyle='#7ae8ff'
  g.fillText('JERICHO',388,34)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(repeatX,1)
  tex.anisotropy=8
  return tex
}

function makeBannerTexture(title,subtitle,bg='#121620',accent='#d8242b'){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=128
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle=bg
  g.fillRect(0,0,512,128)
  g.fillStyle=accent
  g.fillRect(0,0,512,14)
  g.fillRect(0,114,512,14)
  g.fillStyle='#ffffff'
  g.font='800 44px sans-serif'
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillText(title,256,54)
  g.fillStyle='#f0c458'
  g.font='700 20px sans-serif'
  g.fillText(subtitle,256,92)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

function makeTimingTowerTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=256;c.height=512
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle='#0d1118'
  g.fillRect(0,0,256,512)
  g.fillStyle='#d8242b'
  g.fillRect(0,0,256,64)
  g.fillStyle='#ffffff'
  g.font='800 30px sans-serif'
  g.textAlign='center'
  g.fillText('NORTHSTAR GP',128,42)
  const rows=[
    ['1','STARK #01','#e82b2b','1:18.4'],
    ['2','STARK #42','#0f8a57','+0.42'],
    ['3','APEX #07','#3288ff','+1.18'],
    ['4','SOLARIS #19','#f58c1c','+2.05'],
    ['5','MARINA #88','#38d890','+3.14'],
    ['6','TITAN #51','#a878ff','+4.22']
  ]
  rows.forEach(([pos,name,col,gap],i)=>{
    const y=88+i*66
    g.fillStyle='#171e2a'
    g.fillRect(14,y,228,54)
    g.fillStyle=col
    g.fillRect(14,y,10,54)
    g.fillStyle='#ffffff'
    g.font='800 24px sans-serif'
    g.textAlign='left'
    g.fillText(pos,34,y+35)
    g.font='700 20px sans-serif'
    g.fillText(name,64,y+34)
    g.fillStyle='#96eaff'
    g.font='600 18px monospace'
    g.textAlign='right'
    g.fillText(gap,234,y+34)
  })
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

function makeBoardTexture(label,bg='#ffffff',fg='#111419',border='#d8242b'){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const g=c.getContext('2d')
  if(!g)return null
  g.fillStyle=bg
  g.fillRect(0,0,128,128)
  g.strokeStyle=border
  g.lineWidth=12
  g.strokeRect(6,6,116,116)
  g.fillStyle=fg
  g.font='900 54px sans-serif'
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillText(label,64,68)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

function makeCheckerTexture(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=256;c.height=64
  const g=c.getContext('2d')
  if(!g)return null
  const sq=16
  for(let y=0;y<64;y+=sq){
    for(let x=0;x<256;x+=sq){
      g.fillStyle=((x/sq+y/sq)%2===0)?'#f5f7fa':'#12151a'
      g.fillRect(x,y,sq,sq)
    }
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

function makeRibbonGeometry(points,rights,innerOff,outerOff,y,uvScale=1){
  const n=points.length
  const pos=[],norm=[],uv=[],idx=[]
  let dist=0
  for(let i=0;i<=n;i++){
    const k=i%n
    if(i>0)dist+=points[k].distanceTo(points[(i-1)%n])
    const p=points[k],r=rights[k]
    pos.push(
      p.x+r.x*innerOff,y,p.z+r.z*innerOff,
      p.x+r.x*outerOff,y,p.z+r.z*outerOff
    )
    norm.push(0,1,0,0,1,0)
    const v=dist*uvScale
    uv.push(0,v,1,v)
    if(i<n){
      const a=i*2,b=a+1,c=a+2,d=a+3
      idx.push(a,b,c,b,d,c)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeBoundingSphere()
  return geo
}

function makeBarrierGeometry(points,rights,offset,yBase,height){
  const n=points.length
  const pos=[],uv=[],idx=[]
  let dist=0
  for(let i=0;i<=n;i++){
    const k=i%n
    if(i>0)dist+=points[k].distanceTo(points[(i-1)%n])
    const p=points[k],r=rights[k]
    const bx=p.x+r.x*offset,bz=p.z+r.z*offset
    pos.push(bx,yBase,bz,bx,yBase+height,bz)
    const u=dist/18
    uv.push(u,0,u,1)
    if(i<n){
      const a=i*2,b=a+1,c=a+2,d=a+3
      idx.push(a,b,c,b,d,c)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

// Composite moored coastal luxury yacht (Monaco / Miami GP harbor vibe!)
function buildLuxuryYacht(length=30){
  const g=new T.Group()
  const hullMat=new T.MeshStandardMaterial({color:0xf3f6fa,metalness:.25,roughness:.28})
  const deckMat=new T.MeshStandardMaterial({color:0x9c7248,metalness:.08,roughness:.76})
  const glassMat=new T.MeshStandardMaterial({color:0x1b3a54,metalness:.88,roughness:.12})
  const stripeMat=new T.MeshStandardMaterial({color:0x1a3868,metalness:.45,roughness:.3})
  const s=length/30
  const hull=new T.Mesh(new T.BoxGeometry(6.4*s,2.2*s,24*s),hullMat)
  hull.position.set(0,.4*s,0);g.add(hull)
  const bow=new T.Mesh(new T.ConeGeometry(4.5*s,8.5*s,4),hullMat)
  bow.rotation.x=PI/2;bow.rotation.y=PI/4;bow.scale.set(1,1,.38)
  bow.position.set(0,.6*s,15.5*s);g.add(bow)
  const stripe=new T.Mesh(new T.BoxGeometry(6.55*s,.38*s,23.5*s),stripeMat)
  stripe.position.set(0,1.0*s,0);g.add(stripe)
  const deck=new T.Mesh(new T.BoxGeometry(5.8*s,.22*s,21.5*s),deckMat)
  deck.position.set(0,1.58*s,-.4*s);g.add(deck)
  const cabin1=new T.Mesh(new T.BoxGeometry(5.0*s,2.3*s,14.5*s),hullMat)
  cabin1.position.set(0,2.8*s,-1.5*s);g.add(cabin1)
  const win1=new T.Mesh(new T.BoxGeometry(5.12*s,.9*s,12.2*s),glassMat)
  win1.position.set(0,2.95*s,-1.0*s);g.add(win1)
  const bridge=new T.Mesh(new T.BoxGeometry(4.0*s,1.8*s,8.2*s),hullMat)
  bridge.position.set(0,4.8*s,-1.8*s);g.add(bridge)
  const win2=new T.Mesh(new T.BoxGeometry(4.12*s,.75*s,6.6*s),glassMat)
  win2.position.set(0,4.9*s,-1.2*s);g.add(win2)
  const mast=new T.Mesh(new T.CylinderGeometry(.12*s,.2*s,5.5*s,8),hullMat)
  mast.position.set(0,7.6*s,-2.2*s);g.add(mast)
  return g
}

// Composite cantilevered Grandstand built from modular destructible bays
function buildGrandstand({name,width=148,tiers=6,bays=3,steelMat,concreteMat,seatMat,roofMat,fasciaMat,bannerMat,crowdColors}){
  const gs=new T.Group()
  gs.name=name
  const depth=tiers*3.1+4
  const bayW=width/bays
  const bayEntries=[]
  const dummy=new T.Object3D(),colObj=new T.Color()
  for(let b=0;b<bays;b++){
    const bay=new T.Group()
    const bx=-width*.5+(b+.5)*bayW
    bay.position.set(bx,0,0)
    const gsBase=new T.Mesh(new T.BoxGeometry(bayW-.25,2.2,depth),concreteMat)
    gsBase.position.set(0,1.1,0);bay.add(gsBase)
    for(let t=0;t<tiers;t++){
      const step=new T.Mesh(new T.BoxGeometry(bayW-1.2,1.18,2.85),t%2?concreteMat:seatMat)
      step.position.set(0,2.55+t*1.16,(depth*.42)-t*2.95)
      bay.add(step)
    }
    for(const sx of [-bayW*.36,bayW*.36]){
      const col=new T.Mesh(new T.CylinderGeometry(.40,.46,14.8,8),steelMat)
      col.position.set(sx,7.4,depth*.44);bay.add(col)
      const brace=new T.Mesh(new T.BoxGeometry(.35,.45,depth*.9),steelMat)
      brace.position.set(sx,14.6,0);brace.rotation.x=.09;bay.add(brace)
    }
    const canopy=new T.Mesh(new T.BoxGeometry(bayW+.4,.72,depth+4),roofMat)
    canopy.position.set(0,15.2,-.8);canopy.rotation.x=.09;canopy.castShadow=true;bay.add(canopy)
    const fascia=new T.Mesh(new T.BoxGeometry(bayW+.4,1.35,.55),bannerMat||fasciaMat)
    fascia.position.set(0,14.2,-(depth*.5+2.1));bay.add(fascia)

    const fansPerTier=Math.max(1,Math.floor((bayW-2)/4.2))
    const totalFans=fansPerTier*tiers
    const fanGeo=new T.CapsuleGeometry(.28,.65,4,6)
    const fanMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.72,metalness:.06})
    const fans=new T.InstancedMesh(fanGeo,fanMat,totalFans)
    let idx=0
    for(let t=0;t<tiers;t++){
      const rowY=3.55+t*1.16
      const rowZ=(depth*.42)-t*2.95
      for(let s=0;s<fansPerTier;s++){
        const jitter=((t*31+s*17+b*7)%11-5)*.16
        const x=-(bayW-4)*.5+s*4.2+jitter
        dummy.position.set(x,rowY,rowZ)
        dummy.scale.set(1,.88+((t+s)%3)*.12,1)
        dummy.updateMatrix()
        fans.setMatrixAt(idx,dummy.matrix)
        colObj.setHex(crowdColors[(t*7+s*13+b*3)%crowdColors.length])
        fans.setColorAt(idx,colObj)
        idx++
      }
    }
    fans.computeBoundingSphere()
    bay.add(fans)
    gs.add(bay)
    bayEntries.push({mesh:bay,localX:bx,w:bayW,d:depth,h:16.2})
  }
  gs.userData.bays=bayEntries
  return gs
}

// Composite Overhead Sponsor / Pedestrian Circuit Bridge
function buildCircuitBridge(name,pos,tan,bannerMat,steelMat,goldTrim){
  const b=new T.Group()
  b.name=name
  b.position.set(pos.x,0,pos.z)
  b.rotation.y=Math.atan2(tan.x,tan.z)
  const halfSpan=F1_TRACK_WIDTH*.5+8.5
  const legs=[]
  for(const s of [-1,1]){
    const legGrp=new T.Group()
    const leg=new T.Mesh(new T.BoxGeometry(1.6,9.8,2.2),steelMat)
    leg.position.set(s*halfSpan,4.9,0);leg.castShadow=true;legGrp.add(leg)
    const stair=new T.Mesh(new T.BoxGeometry(2.2,9.2,4.4),steelMat)
    stair.position.set(s*(halfSpan+1.8),4.6,0);legGrp.add(stair)
    b.add(legGrp)
    legs.push({side:s,mesh:legGrp,cx:s*(halfSpan+.9)})
  }
  const spanGrp=new T.Group()
  const deck=new T.Mesh(new T.BoxGeometry(halfSpan*2+2.4,2.8,2.6),steelMat)
  deck.position.set(0,9.6,0);deck.castShadow=true;spanGrp.add(deck)
  for(const faceZ of [-1.36,1.36]){
    const sign=new T.Mesh(new T.PlaneGeometry(halfSpan*2-2,2.2),bannerMat)
    sign.position.set(0,9.6,faceZ)
    if(faceZ<0)sign.rotation.y=PI
    spanGrp.add(sign)
  }
  const cap=new T.Mesh(new T.BoxGeometry(halfSpan*2+2.6,.24,2.75),goldTrim)
  cap.position.set(0,11.1,0);spanGrp.add(cap)
  b.add(spanGrp)
  b.userData.legs=legs
  b.userData.spanMesh=spanGrp
  return b
}

export function makeF1Circuit(scene){
  const root=new T.Group()
  root.name='Northstar Grand Prix F1 Circuit'
  scene.add(root)

  const spline=createF1Spline()
  const {points,tangents,rights,length}=sampleF1Track(spline,260)
  const bounds=computeF1DeckBounds(points,48)
  const trackData={points,tangents,rights}

  // Shared PBR Materials (high roughness/metalness contrast)
  const seawallMat=new T.MeshStandardMaterial({color:0x6d7582,roughness:.86,metalness:.06})
  const apronMat=new T.MeshStandardMaterial({color:0x272e38,roughness:.84,metalness:.08})
  const infieldMat=new T.MeshStandardMaterial({color:0x295834,roughness:.92,metalness:.02})
  const gravelMat=new T.MeshStandardMaterial({color:0xa89b84,roughness:.96,metalness:.02})
  const steelMat=new T.MeshStandardMaterial({color:0x1b2029,metalness:.78,roughness:.30})
  const fasciaMat=new T.MeshStandardMaterial({color:0xc91e28,metalness:.42,roughness:.34})
  const goldTrim=new T.MeshStandardMaterial({color:0xf0c154,metalness:.86,roughness:.20})
  const concreteMat=new T.MeshStandardMaterial({color:0xcad1da,roughness:.74,metalness:.08})
  const seatMat=new T.MeshStandardMaterial({color:0xbc1e28,roughness:.60,metalness:.14})
  const roofMat=new T.MeshStandardMaterial({color:0xf0f4f9,roughness:.36,metalness:.34})
  const glassMat=new T.MeshStandardMaterial({color:0x265e88,metalness:.88,roughness:.12})
  const crowdColors=[0xd92626,0xf2c144,0x1f6fe0,0xf0f4f8,0xf08518,0x2eb872,0x222733]

  // 1. Reclaimed Coastal Peninsula Deck (crater-grid destructible!), Seawall & Entry Causeway
  const islandW=bounds.maxX-bounds.minX,islandD=bounds.maxZ-bounds.minZ
  const islandCX=(bounds.minX+bounds.maxX)*.5,islandCZ=(bounds.minZ+bounds.maxZ)*.5
  const DECK_GX=32,DECK_GZ=24
  const cellW=(islandW-4)/DECK_GX,cellD=(islandD-4)/DECK_GZ
  // Perimeter seawall frame + subdivided peninsula deck so cratered deck cells reveal real open harbor water!
  const wallN=new T.Mesh(new T.BoxGeometry(islandW,5.42,3),seawallMat);wallN.position.set(islandCX,-2.79,bounds.minZ+1.5)
  const wallS=new T.Mesh(new T.BoxGeometry(islandW,5.42,3),seawallMat);wallS.position.set(islandCX,-2.79,bounds.maxZ-1.5)
  const wallW=new T.Mesh(new T.BoxGeometry(3,5.42,islandD),seawallMat);wallW.position.set(bounds.minX+1.5,-2.79,islandCZ)
  const wallE=new T.Mesh(new T.BoxGeometry(3,5.42,islandD),seawallMat);wallE.position.set(bounds.maxX-1.5,-2.79,islandCZ)
  root.add(wallN,wallS,wallW,wallE)

  const deckGeo=new T.PlaneGeometry(islandW-4,islandD-4,DECK_GX,DECK_GZ)
  deckGeo.rotateX(-PI/2)
  const islandDeck=new T.Mesh(deckGeo,apronMat)
  islandDeck.position.set(islandCX,-.05,islandCZ)
  islandDeck.receiveShadow=true
  root.add(islandDeck)

  const turfGX=24,turfGZ=16
  const turfGeo=new T.PlaneGeometry(490,310,turfGX,turfGZ)
  turfGeo.rotateX(-PI/2)
  const turf=new T.Mesh(turfGeo,infieldMat)
  turf.position.set(-555,-.03,-1530)
  turf.receiveShadow=true
  root.add(turf)

  // Gravel traps outside Turn 1/2 West Cape and Turn 5 Harbor Hairpin
  const gravel1=new T.Mesh(new T.CircleGeometry(58,24),gravelMat)
  gravel1.rotation.x=-PI/2;gravel1.position.set(-838,-.015,-1395);root.add(gravel1)
  const gravel2=new T.Mesh(new T.CircleGeometry(54,24),gravelMat)
  gravel2.rotation.x=-PI/2;gravel2.position.set(-748,-.015,-1735);root.add(gravel2)

  // Coastal harbor seawall coping & white marina promenade railing around the outer perimeter
  const copingMat=new T.MeshStandardMaterial({color:0xdce2ea,roughness:.68,metalness:.1})
  const railNorth=new T.Mesh(new T.BoxGeometry(islandW,.95,1.2),copingMat)
  railNorth.position.set(islandCX,.42,bounds.minZ+1.2);root.add(railNorth)
  const railWest=new T.Mesh(new T.BoxGeometry(1.2,.95,islandD),copingMat)
  railWest.position.set(bounds.minX+1.2,.42,islandCZ);root.add(railWest)
  const railEast=new T.Mesh(new T.BoxGeometry(1.2,.95,islandD),copingMat)
  railEast.position.set(bounds.maxX-1.2,.42,islandCZ);root.add(railEast)

  // Modular 3x3 destructible coastal causeway linking Northstar Pier shoreline (-300, -1236) to the F1 paddock
  const causewayParts=[]
  for(let ix=0;ix<3;ix++){
    for(let iz=0;iz<3;iz++){
      const sx=92/3,sz=96/3
      const cx=-300+(ix-1)*sx,cz=-1276+(iz-1)*sz
      const cwGrp=new T.Group()
      const slab=new T.Mesh(new T.BoxGeometry(sx,5.42,sz),seawallMat)
      slab.position.set(cx,-2.79,cz);slab.receiveShadow=true
      const rd=new T.Mesh(new T.PlaneGeometry(Math.min(36,sx),sz),apronMat)
      rd.rotation.x=-PI/2;rd.position.set(cx,-.03,cz)
      cwGrp.add(slab,rd);root.add(cwGrp)
      causewayParts.push({mesh:cwGrp,minX:cx-sx*.5,maxX:cx+sx*.5,minZ:cz-sz*.5,maxZ:cz+sz*.5,hp:140,maxHp:140,intact:true})
    }
  }
  const cwRailL=new T.Mesh(new T.BoxGeometry(.8,.95,94),copingMat);cwRailL.position.set(-345,.45,-1276);root.add(cwRailL)
  const cwRailR=new T.Mesh(new T.BoxGeometry(.8,.95,94),copingMat);cwRailR.position.set(-255,.45,-1276);root.add(cwRailR)

  // 2. Racing Asphalt Ribbon + Paul Ricard Striped Run-Off + FIA Kerbs + Sponsor TecPro Barriers + Catch Fence
  const halfW=F1_TRACK_WIDTH*.5
  const runoffTex=makeRunoffTexture()
  const runoffMat=new T.MeshStandardMaterial({
    color:runoffTex?0xffffff:0x1f4b78,
    ...(runoffTex?{map:runoffTex}:{}),
    roughness:.78,
    metalness:.06,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const innerRunoff=new T.Mesh(makeRibbonGeometry(points,rights,-halfW-7.6,-halfW-2.0,.010,1/6),runoffMat)
  const outerRunoff=new T.Mesh(makeRibbonGeometry(points,rights,halfW+2.0,halfW+7.6,.010,1/6),runoffMat)
  innerRunoff.receiveShadow=true;outerRunoff.receiveShadow=true
  root.add(innerRunoff,outerRunoff)

  const asphaltTex=makeAsphaltTexture()
  const asphaltMat=new T.MeshStandardMaterial({
    color:asphaltTex?0xffffff:0x22262e,
    ...(asphaltTex?{map:asphaltTex}:{}),
    roughness:.74,
    metalness:.08,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  })
  const asphaltMesh=new T.Mesh(makeRibbonGeometry(points,rights,-halfW,halfW,.032,1/12),asphaltMat)
  asphaltMesh.name='F1 Racing Asphalt'
  asphaltMesh.receiveShadow=true
  root.add(asphaltMesh)

  const kerbTex=makeKerbTexture()
  const kerbMat=new T.MeshStandardMaterial({
    color:kerbTex?0xffffff:0xd82626,
    ...(kerbTex?{map:kerbTex}:{}),
    roughness:.58,
    metalness:.06,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3
  })
  const innerKerb=new T.Mesh(makeRibbonGeometry(points,rights,-halfW-2.1,-halfW,.060,1/3.2),kerbMat)
  const outerKerb=new T.Mesh(makeRibbonGeometry(points,rights,halfW,halfW+2.1,.060,1/3.2),kerbMat)
  root.add(innerKerb,outerKerb)

  // Sponsor-branded TecPro safety barriers + translucent FIA catch fencing (stored for live segment destruction)
  const sponsorTex=makeSponsorBarrierTexture(1)
  const sponsorBarrierMat=new T.MeshStandardMaterial({
    color:sponsorTex?0xffffff:0xdce2ec,
    ...(sponsorTex?{map:sponsorTex}:{}),
    roughness:.48,
    metalness:.18,
    side:T.DoubleSide
  })
  const catchFenceMat=new T.MeshBasicMaterial({
    color:0x8fa4bc,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false
  })
  const innerBarrier=new T.Mesh(makeBarrierGeometry(points,rights,-halfW-7.5,0,1.45),sponsorBarrierMat)
  const outerBarrier=new T.Mesh(makeBarrierGeometry(points,rights,halfW+7.5,0,1.45),sponsorBarrierMat)
  const innerFence=new T.Mesh(makeBarrierGeometry(points,rights,-halfW-7.65,1.45,2.6),catchFenceMat)
  const outerFence=new T.Mesh(makeBarrierGeometry(points,rights,halfW+7.65,1.45,2.6),catchFenceMat)
  root.add(innerBarrier,outerBarrier,innerFence,outerFence)

  // Instanced FIA Catch-Fence Posts around the circuit perimeter (tracked per segment for destruction & reset)
  const fencePostCount=130
  const fencePostGeo=new T.CylinderGeometry(.07,.09,4.1,6)
  const fencePosts=new T.InstancedMesh(fencePostGeo,steelMat,fencePostCount*2)
  const dummy=new T.Object3D()
  const fencePostRecords=[]
  let fpIdx=0
  for(let i=0;i<fencePostCount;i++){
    const k=Math.floor((i/fencePostCount)*points.length)
    const p=points[k],r=rights[k]
    for(const side of [-1,1]){
      const off=side*(halfW+7.7)
      const px=p.x+r.x*off,pz=p.z+r.z*off
      dummy.position.set(px,2.05,pz)
      dummy.rotation.set(0,0,0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      fencePosts.setMatrixAt(fpIdx,dummy.matrix)
      fencePostRecords.push({idx:fpIdx,segIdx:k,side,x:px,z:pz,matrix:dummy.matrix.clone()})
      fpIdx++
    }
  }
  fencePosts.computeBoundingSphere()
  root.add(fencePosts)

  // Parallel Pit Lane Asphalt + White Entry/Exit Blend Lines + 6 Marked Pit Stop Boxes
  const pitAsphaltTex=makeAsphaltTexture()
  if(pitAsphaltTex)pitAsphaltTex.repeat.set(1,16)
  const pitAsphaltMat=new T.MeshStandardMaterial({
    color:pitAsphaltTex?0xffffff:0x22262e,
    ...(pitAsphaltTex?{map:pitAsphaltTex}:{}),
    roughness:.74,
    metalness:.08,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  })
  const pitLane=new T.Mesh(new T.PlaneGeometry(12,210),pitAsphaltMat)
  pitLane.rotation.set(-PI/2,0,PI/2)
  pitLane.position.set(-395,.022,-1348)
  pitLane.receiveShadow=true
  root.add(pitLane)
  const pitWallTex=makeSponsorBarrierTexture(9)
  const pitWallMat=new T.MeshStandardMaterial({
    color:pitWallTex?0xffffff:0xdce2ec,
    ...(pitWallTex?{map:pitWallTex}:{}),
    roughness:.48,
    metalness:.18
  })
  const pitWall=new T.Group()
  const pitWallSections=[]
  for(let pw=0;pw<4;pw++){
    const px=-395-61.5+pw*41
    const sec=new T.Mesh(new T.BoxGeometry(41,1.25,.85),pitWallMat)
    sec.position.set(px,.62,-1339)
    pitWall.add(sec)
    pitWallSections.push({mesh:sec,cx:px,w:41})
  }
  root.add(pitWall)
  const pitLineMat=new T.MeshBasicMaterial({color:0xf4c44e})
  for(let b=0;b<6;b++){
    const bx=-445+b*20
    const boxMark=new T.Mesh(new T.PlaneGeometry(8.5,.35),pitLineMat)
    boxMark.rotation.x=-PI/2;boxMark.position.set(bx,.048,-1351.5);root.add(boxMark)
    const stopMark=new T.Mesh(new T.PlaneGeometry(.35,4.2),pitLineMat)
    stopMark.rotation.x=-PI/2;stopMark.position.set(bx-4.2,.048,-1349.5);root.add(stopMark)
  }

  // 3. Checkered Start/Finish Strip, 10 Staggered FIA Grid Slots & 5-Red-Light Start Gantry
  const startPt=points[0].clone()
  const startTan=tangents[0].clone()
  const startRight=rights[0].clone()
  const startYaw=Math.atan2(-startTan.x,-startTan.z)

  const checkerTex=makeCheckerTexture()
  const checkerStrip=new T.Mesh(
    new T.PlaneGeometry(F1_TRACK_WIDTH-1,4.8),
    new T.MeshStandardMaterial({color:0xffffff,...(checkerTex?{map:checkerTex}:{}),roughness:.56,metalness:.05,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})
  )
  checkerStrip.rotation.x=-PI/2
  checkerStrip.rotation.z=Math.atan2(startRight.z,startRight.x)
  checkerStrip.position.set(startPt.x,.072,startPt.z)
  root.add(checkerStrip)

  // 10 Staggered FIA Grid Boxes (front line + side brackets)
  const gridLineMat=new T.MeshBasicMaterial({color:0xf2f6fc})
  const gridYaw=Math.atan2(startTan.x,startTan.z)
  for(let gIdx=0;gIdx<10;gIdx++){
    const back=11+gIdx*8.5
    const lat=(gIdx%2===0?-4.2:4.2)
    const slot=new T.Group()
    slot.position.set(
      startPt.x-startTan.x*back+startRight.x*lat,
      .085,
      startPt.z-startTan.z*back+startRight.z*lat
    )
    slot.rotation.y=gridYaw
    const frontBar=new T.Mesh(new T.PlaneGeometry(3.2,.36),gIdx===0?pitLineMat:gridLineMat)
    frontBar.rotation.x=-PI/2;frontBar.position.set(0,0,1.6);slot.add(frontBar)
    for(const s of [-1,1]){
      const sideBar=new T.Mesh(new T.PlaneGeometry(.32,2.4),gIdx===0?pitLineMat:gridLineMat)
      sideBar.rotation.x=-PI/2;sideBar.position.set(s*1.5,0,.4);slot.add(sideBar)
    }
    root.add(slot)
  }

  // Composite FIA Start/Finish Gantry Bridge with 5 twin red/green start light pods & branded fascia
  const gantryBannerTex=makeBannerTexture('NORTHSTAR GRAND PRIX','STARK MOTORSPORT  ·  CIRCUIT DE LA BAIE')
  const gantryBannerMat=new T.MeshStandardMaterial({color:gantryBannerTex?0xffffff:0xc91e28,...(gantryBannerTex?{map:gantryBannerTex}:{}),roughness:.36,metalness:.28})
  const gantry=new T.Group()
  gantry.name='F1 Start Gantry'
  gantry.position.set(startPt.x,0,startPt.z)
  gantry.rotation.y=Math.atan2(startTan.x,startTan.z)
  const gantryPillars=[]
  for(const s of [-1,1]){
    const pGrp=new T.Group()
    const pillar=new T.Mesh(new T.BoxGeometry(1.5,11.2,2.0),steelMat)
    pillar.position.set(s*(halfW+4.8),5.6,0);pillar.castShadow=true;pGrp.add(pillar)
    const foot=new T.Mesh(new T.BoxGeometry(2.8,1.3,3.2),concreteMat)
    foot.position.set(s*(halfW+4.8),.65,0);pGrp.add(foot)
    gantry.add(pGrp)
    gantryPillars.push({side:s,mesh:pGrp})
  }
  const gantrySpan=new T.Group()
  const span=new T.Mesh(new T.BoxGeometry(F1_TRACK_WIDTH+11.2,2.4,2.3),steelMat)
  span.position.set(0,10.5,0);span.castShadow=true;gantrySpan.add(span)
  for(const faceZ of [-1.22,1.22]){
    const bSign=new T.Mesh(new T.PlaneGeometry(F1_TRACK_WIDTH+7.5,1.85),gantryBannerMat)
    bSign.position.set(0,10.55,faceZ)
    if(faceZ<0)bSign.rotation.y=PI
    gantrySpan.add(bSign)
  }
  const topTrim=new T.Mesh(new T.BoxGeometry(F1_TRACK_WIDTH+8,.24,2.45),goldTrim)
  topTrim.position.set(0,11.8,0);gantrySpan.add(topTrim)

  const gantryLights=[]
  for(let l=0;l<5;l++){
    const lx=(l-2)*2.6
    const housing=new T.Mesh(new T.BoxGeometry(1.45,2.25,.92),steelMat)
    housing.position.set(lx,8.2,0);gantrySpan.add(housing)
    const bulbMat=new T.MeshStandardMaterial({color:0x2a1416,emissive:0xff1a1a,emissiveIntensity:0,roughness:.22})
    for(const by of [8.55,7.80]){
      const b1=new T.Mesh(new T.SphereGeometry(.32,10,8),bulbMat)
      b1.position.set(lx,by,-.48);gantrySpan.add(b1)
      const b2=new T.Mesh(new T.SphereGeometry(.32,10,8),bulbMat)
      b2.position.set(lx,by,.48);gantrySpan.add(b2)
    }
    gantryLights.push(bulbMat)
  }
  gantry.add(gantrySpan)
  root.add(gantry)

  // 4. Braking Distance Boards (150 / 100 / 50) & DRS Zone Boards
  const texOpt=(t,em=false)=>t?(em?{map:t,emissiveMap:t}:{map:t}):{}
  const b150=makeBoardTexture('150'),b100=makeBoardTexture('100'),b50=makeBoardTexture('50'),bDrs=makeBoardTexture('DRS','#0b2418','#3eff8c','#3eff8c')
  const boardMats={
    '150':new T.MeshStandardMaterial({color:0xffffff,...texOpt(b150),roughness:.45}),
    '100':new T.MeshStandardMaterial({color:0xffffff,...texOpt(b100),roughness:.45}),
    '50':new T.MeshStandardMaterial({color:0xffffff,...texOpt(b50),roughness:.45}),
    'DRS':new T.MeshStandardMaterial({color:bDrs?0xffffff:0x0b2418,...texOpt(bDrs),roughness:.35})
  }
  const boardGeo=new T.BoxGeometry(2.1,1.65,.18)
  const boardPlacements=[
    // Braking zone into Turn 1
    {idx:22,side:1,label:'150'},{idx:27,side:1,label:'100'},{idx:32,side:1,label:'50'},
    // DRS zone on Main Straight
    {idx:8,side:-1,label:'DRS'},
    // Braking zone into Harbor Hairpin
    {idx:86,side:1,label:'150'},{idx:91,side:1,label:'100'},{idx:96,side:1,label:'50'},
    // DRS zone on Back Straight
    {idx:136,side:1,label:'DRS'},
    // Braking zone into Marina Sweeper
    {idx:162,side:1,label:'150'},{idx:167,side:1,label:'100'},{idx:172,side:1,label:'50'}
  ]
  const boardMeshes=[]
  for(const bp of boardPlacements){
    const k=bp.idx%points.length
    const p=points[k],r=rights[k],t=tangents[k]
    const off=bp.side*(halfW+5.8)
    const board=new T.Mesh(boardGeo,boardMats[bp.label])
    board.position.set(p.x+r.x*off,1.15,p.z+r.z*off)
    board.rotation.y=Math.atan2(-t.x,-t.z)
    root.add(board)
    boardMeshes.push(board)
  }

  // 5. Three Grandstands (Main Straight, Outer Harbor Hairpin & West Cape) with modular destructible bays
  const mainGsBannerTex=makeBannerTexture('NORTHSTAR GRANDSTAND','STARK FORMULA ONE CIRCUIT','#101826','#d8242b')
  const mainGsBannerMat=new T.MeshStandardMaterial({color:mainGsBannerTex?0xffffff:0xc91e28,...texOpt(mainGsBannerTex),roughness:.38})
  const grandstand=buildGrandstand({
    name:'F1 Main Grandstand',width:154,tiers:7,bays:4,
    steelMat,concreteMat,seatMat,roofMat,fasciaMat,bannerMat:mainGsBannerMat,crowdColors
  })
  grandstand.position.set(-395,0,-1284)
  root.add(grandstand)

  const harborGs=buildGrandstand({
    name:'F1 Harbor Grandstand',width:96,tiers:5,bays:3,
    steelMat,concreteMat,seatMat,roofMat,fasciaMat,bannerMat:mainGsBannerMat,crowdColors
  })
  harborGs.position.set(-660,0,-1768)
  harborGs.rotation.y=PI
  root.add(harborGs)

  const capeGs=buildGrandstand({
    name:'F1 West Cape Grandstand',width:84,tiers:5,bays:3,
    steelMat,concreteMat,seatMat,roofMat,fasciaMat,bannerMat:mainGsBannerMat,crowdColors
  })
  capeGs.position.set(-906,0,-1500)
  capeGs.rotation.y=PI*.5
  root.add(capeGs)

  // 6. Detailed Modular Pit Lane Complex, Podium, Tire Stacks & Race Control Tower with Helipad
  const paddock=new T.Group()
  paddock.name='F1 Pit Complex'
  paddock.position.set(-395,0,-1368)
  const garageDoorMat=new T.MeshStandardMaterial({color:0x171b22,roughness:.5,metalness:.5})
  const garageGlowMat=new T.MeshBasicMaterial({color:0xd8f4ff})
  const teamColors=[0xd82828,0x1b74e8,0xf28c18,0x22a868,0x7d42e0,0xe6b432]
  const pitBays=[]
  for(let pb=0;pb<3;pb++){
    const bayW=44,bx=(pb-1)*44
    const bg=new T.Group()
    const pitBody=new T.Mesh(new T.BoxGeometry(bayW,7.2,18),concreteMat)
    pitBody.position.set(bx,3.6,0);pitBody.castShadow=true;bg.add(pitBody)
    const vipLounge=new T.Mesh(new T.BoxGeometry(bayW-2.5,4.2,14),glassMat)
    vipLounge.position.set(bx,9.3,-1);bg.add(vipLounge)
    const pitRoof=new T.Mesh(new T.BoxGeometry(bayW+1,.75,20),steelMat)
    pitRoof.position.set(bx,11.6,0);bg.add(pitRoof)
    const pitStripe=new T.Mesh(new T.BoxGeometry(bayW+1,.65,20.2),fasciaMat)
    pitStripe.position.set(bx,7.2,0);bg.add(pitStripe)
    for(let sub=0;sub<2;sub++){
      const bIdx=pb*2+sub
      const gx=-50+bIdx*20
      const door=new T.Mesh(new T.BoxGeometry(14,4.4,.5),garageDoorMat)
      door.position.set(gx,2.2,9.05);bg.add(door)
      const stripLight=new T.Mesh(new T.BoxGeometry(13.2,.24,.25),garageGlowMat)
      stripLight.position.set(gx,4.55,9.18);bg.add(stripLight)
      const teamHeader=new T.Mesh(new T.BoxGeometry(15.5,.85,.4),new T.MeshStandardMaterial({color:teamColors[bIdx],roughness:.35,metalness:.45}))
      teamHeader.position.set(gx,5.4,9.15);bg.add(teamHeader)
      const boom=new T.Mesh(new T.BoxGeometry(.35,.35,6.5),steelMat)
      boom.position.set(gx,4.9,12.2);bg.add(boom)
    }
    if(pb===2){
      const podiumDeck=new T.Mesh(new T.BoxGeometry(16,.6,5.5),steelMat)
      podiumDeck.position.set(54,7.4,11.2);bg.add(podiumDeck)
      for(const [sx,sh,sc] of [[0,1.2,0xf0c154],[-2.4,.85,0xd2d8e2],[2.4,.62,0xc47e42]]){
        const step=new T.Mesh(new T.BoxGeometry(2.1,sh,1.6),new T.MeshStandardMaterial({color:sc,metalness:.65,roughness:.28}))
        step.position.set(54+sx,7.7+sh*.5,11.5);bg.add(step)
      }
    }
    paddock.add(bg)
    pitBays.push({mesh:bg,cx:-395+bx,w:bayW})
  }

  // Tiered Race Control Tower with Observation Glass, Radar Mast & Rooftop Helipad
  const controlTowerGrp=new T.Group()
  const towerStem=new T.Mesh(new T.BoxGeometry(13,18,13),concreteMat)
  towerStem.position.set(78,9,0);controlTowerGrp.add(towerStem)
  const controlDeck=new T.Mesh(new T.BoxGeometry(17.5,4.8,17.5),glassMat)
  controlDeck.position.set(78,20.2,0);controlTowerGrp.add(controlDeck)
  const towerCap=new T.Mesh(new T.BoxGeometry(19,.9,19),steelMat)
  towerCap.position.set(78,23.0,0);controlTowerGrp.add(towerCap)
  const heliRing=new T.Mesh(new T.RingGeometry(5.6,6.5,24),pitLineMat)
  heliRing.rotation.x=-PI/2;heliRing.position.set(78,23.52,0);controlTowerGrp.add(heliRing)
  const radarMast=new T.Mesh(new T.CylinderGeometry(.16,.34,8.5,8),steelMat)
  radarMast.position.set(84.5,27.4,-6.5);controlTowerGrp.add(radarMast)
  paddock.add(controlTowerGrp)
  root.add(paddock)

  // Instanced Pirelli Tire Stacks parked along the Pit Apron
  const tireStackGeo=new T.CylinderGeometry(.42,.42,.38,14)
  const tireStackMat=new T.MeshStandardMaterial({color:0x15171c,roughness:.88,metalness:.08})
  const tireStacks=new T.InstancedMesh(tireStackGeo,tireStackMat,48)
  let tsIdx=0
  for(let b=0;b<6;b++){
    for(let c=0;c<2;c++){
      for(let h=0;h<4;h++){
        dummy.position.set(-452+b*20+c*1.2,.20+h*.39,-1357.5)
        dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix()
        tireStacks.setMatrixAt(tsIdx++,dummy.matrix)
      }
    }
  }
  tireStacks.computeBoundingSphere()
  root.add(tireStacks)

  // 7. FIA Live Timing Tower + 2 Overhead Sponsor Bridges + 2 Trackside Jumbotron Screens
  const timingTex=makeTimingTowerTexture()
  const timingMat=new T.MeshStandardMaterial({
    color:timingTex?0xffffff:0x182230,...texOpt(timingTex,true),emissive:0xffffff,emissiveIntensity:.65,roughness:.3
  })
  const timingTower=new T.Group()
  timingTower.name='F1 Timing Tower'
  timingTower.position.set(-512,0,-1354)
  const ttBody=new T.Mesh(new T.BoxGeometry(5.2,24,5.2),steelMat)
  ttBody.position.y=12;timingTower.add(ttBody)
  for(let side=0;side<4;side++){
    const panel=new T.Mesh(new T.PlaneGeometry(4.6,18.5),timingMat)
    const a=side*PI*.5
    panel.position.set(Math.sin(a)*2.66,13.5,Math.cos(a)*2.66)
    panel.rotation.y=a
    timingTower.add(panel)
  }
  root.add(timingTower)

  const br1Tex=makeBannerTexture('STARK INDUSTRIES','CLEAN ARC ENERGY  ·  ZERO EMISSIONS','#0f1828','#f0c154')
  const br2Tex=makeBannerTexture('JERICHO GRAND PRIX','COASTAL SPEEDWAY  ·  DRS ZONE','#18121e','#0088ee')
  const bridgeBanner1=new T.MeshStandardMaterial({
    color:br1Tex?0xffffff:0x0f1828,...texOpt(br1Tex),roughness:.36
  })
  const bridgeBanner2=new T.MeshStandardMaterial({
    color:br2Tex?0xffffff:0x18121e,...texOpt(br2Tex),roughness:.36
  })
  const bridge1=buildCircuitBridge('F1 Back Straight Bridge',points[142],tangents[142],bridgeBanner1,steelMat,goldTrim)
  const bridge2=buildCircuitBridge('F1 Chicane Bridge',points[205],tangents[205],bridgeBanner2,steelMat,goldTrim)
  root.add(bridge1,bridge2)

  // 2 Giant Trackside LED Jumbotron Screens (West Cape & East Marina)
  const screenMat=new T.MeshStandardMaterial({
    color:gantryBannerTex?0xffffff:0xc91e28,...texOpt(gantryBannerTex,true),emissive:0xffffff,emissiveIntensity:.75,roughness:.25
  })
  const jumbos=[]
  for(const [sx,sz,ry] of [[-785,-1435,.78],[-295,-1630,-.65]]){
    const jumbo=new T.Group()
    jumbo.position.set(sx,0,sz);jumbo.rotation.y=ry
    const post=new T.Mesh(new T.CylinderGeometry(.55,.72,11,10),steelMat)
    post.position.y=5.5;jumbo.add(post)
    const frame=new T.Mesh(new T.BoxGeometry(19,8.8,1.2),steelMat)
    frame.position.y=13.5;jumbo.add(frame)
    const face=new T.Mesh(new T.PlaneGeometry(17.6,7.6),screenMat)
    face.position.set(0,13.5,.66);jumbo.add(face)
    root.add(jumbo)
    jumbos.push({mesh:jumbo,x:sx,z:sz})
  }

  // 8. Coastal Harbor Luxury Yachts (moored in the bay outside the F1 seawall) + Instanced Coastal Trees
  const yachtSpecs=[
    {x:-640,z:-1855,ry:.25,len:36},
    {x:-470,z:-1845,ry:-.18,len:28},
    {x:-995,z:-1585,ry:1.35,len:32},
    {x:-115,z:-1560,ry:-1.25,len:30}
  ]
  const marinaGroup=new T.Group()
  marinaGroup.name='F1 Harbor Yachts'
  for(const ys of yachtSpecs){
    const y=buildLuxuryYacht(ys.len)
    y.position.set(ys.x,-.3,ys.z)
    y.rotation.y=ys.ry
    marinaGroup.add(y)
  }
  root.add(marinaGroup)

  // 60 Instanced Coastal Trees dotting the green infield islands & paddock perimeter
  const treeCoords=[]
  for(let i=0;i<60;i++){
    const a=(i/60)*PI*2
    const rad=52+((i*37)%95)
    const tx=-560+Math.cos(a)*rad*1.45
    const tz=-1535+Math.sin(a)*rad*.85
    // Keep trees well clear of the asphalt & run-off corridor
    const proj=projectPointToTrack(tx,tz,points,tangents,rights)
    if(Math.abs(proj.lateral)>24)treeCoords.push({x:tx,z:tz,s:.82+((i*19)%10)*.045})
  }
  if(treeCoords.length){
    const trunkGeo=new T.CylinderGeometry(.24,.40,4.2,7)
    const crownGeo=new T.ConeGeometry(2.4,5.4,8)
    const trunkMat=new T.MeshStandardMaterial({color:0x5c422c,roughness:.92})
    const crownMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.85})
    const trunks=new T.InstancedMesh(trunkGeo,trunkMat,treeCoords.length)
    const crowns=new T.InstancedMesh(crownGeo,crownMat,treeCoords.length)
    const cObj=new T.Color()
    const greens=[0x2c6838,0x347a42,0x255a30,0x3e8244]
    treeCoords.forEach((tc,i)=>{
      dummy.position.set(tc.x,2.1*tc.s,tc.z);dummy.rotation.set(0,i,0);dummy.scale.setScalar(tc.s);dummy.updateMatrix()
      trunks.setMatrixAt(i,dummy.matrix)
      dummy.position.set(tc.x,5.2*tc.s,tc.z);dummy.updateMatrix()
      crowns.setMatrixAt(i,dummy.matrix)
      cObj.setHex(greens[i%greens.length])
      crowns.setColorAt(i,cObj)
    })
    trunks.computeBoundingSphere();crowns.computeBoundingSphere()
    root.add(trunks,crowns)
  }

  // 9. 36 Cantilevered Stadium Floodlight Pylons + 10 Marshal LED Flag Posts
  const pylonCount=36
  const pylonPoleGeo=new T.CylinderGeometry(.24,.40,15,8)
  const pylonHeadGeo=new T.BoxGeometry(3.2,.58,.9)
  const pylonPoles=new T.InstancedMesh(pylonPoleGeo,steelMat,pylonCount)
  const pylonGlowMat=new T.MeshStandardMaterial({color:0xfff6e0,emissive:0xffebd0,emissiveIntensity:1.1,roughness:.2})
  const pylonHeads=new T.InstancedMesh(pylonHeadGeo,pylonGlowMat,pylonCount)
  for(let i=0;i<pylonCount;i++){
    const idx=Math.floor((i/pylonCount)*points.length)
    const p=points[idx],r=rights[idx],t=tangents[idx]
    const side=i%2===0?1:-1
    const off=side*(halfW+10.8)
    dummy.position.set(p.x+r.x*off,7.5,p.z+r.z*off)
    dummy.rotation.set(0,Math.atan2(t.x,t.z),0)
    dummy.scale.setScalar(1);dummy.updateMatrix()
    pylonPoles.setMatrixAt(i,dummy.matrix)
    dummy.position.set(p.x+r.x*(off-side*1.35),15.1,p.z+r.z*(off-side*1.35))
    dummy.updateMatrix()
    pylonHeads.setMatrixAt(i,dummy.matrix)
  }
  pylonPoles.computeBoundingSphere();pylonHeads.computeBoundingSphere()
  root.add(pylonPoles,pylonHeads)

  // 10 Marshal Posts with glowing LED flag panels
  const marshalPanelMat=new T.MeshStandardMaterial({color:0x103018,emissive:0x28ff74,emissiveIntensity:1.8,roughness:.2})
  for(let m=0;m<10;m++){
    const idx=Math.floor(((m+.5)/10)*points.length)
    const p=points[idx],r=rights[idx],t=tangents[idx]
    const off=halfW+9.2
    const post=new T.Mesh(new T.BoxGeometry(1.1,2.6,1.1),steelMat)
    post.position.set(p.x+r.x*off,1.3,p.z+r.z*off)
    const led=new T.Mesh(new T.BoxGeometry(1.4,1.0,.25),marshalPanelMat)
    led.position.set(p.x+r.x*off,3.1,p.z+r.z*off)
    led.rotation.y=Math.atan2(-t.x,-t.z)
    root.add(post,led)
  }

  // 10. 14 Sequential Track-Aligned Apex Checkpoints & Holographic Racing Gates
  const checkpointCount=14
  const checkpoints=[]
  for(let i=0;i<checkpointCount;i++){
    const u=((i+1)/checkpointCount)%1
    const idx=Math.floor(u*points.length)%points.length
    checkpoints.push({
      pos:points[idx].clone().setY(5.2),
      tan:tangents[idx].clone(),
      yaw:Math.atan2(tangents[idx].x,tangents[idx].z)
    })
  }

  const gateGroup=new T.Group()
  const gateMat=new T.MeshBasicMaterial({color:0xff4028,transparent:true,opacity:.86,side:T.DoubleSide,depthWrite:false,toneMapped:false})
  const gateTrimMat=new T.MeshBasicMaterial({color:0xfff0b8,transparent:true,opacity:.92,side:T.DoubleSide,depthWrite:false,toneMapped:false})
  const archOuter=new T.Mesh(new T.TorusGeometry(10.5,.38,8,40,PI),gateMat)
  const archInner=new T.Mesh(new T.TorusGeometry(9.9,.14,6,40,PI),gateTrimMat)
  archOuter.position.y=-4.8;archInner.position.y=-4.8
  gateGroup.add(archOuter,archInner)
  gateGroup.visible=false
  root.add(gateGroup)

  const nextGateMesh=new T.Mesh(
    new T.TorusGeometry(10.2,.22,6,32,PI),
    new T.MeshBasicMaterial({color:0xffb858,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false,toneMapped:false})
  )
  nextGateMesh.visible=false
  root.add(nextGateMesh)

  // 11. Drivable Player Formula 1 Car (STARK GP #01) + 3 Detailed Animated AI Rival F1 Cars
  const race=createF1RaceState({checkpointCount,totalLaps:F1_TOTAL_LAPS})
  const aiTireRings=['#f4c44e','#e62828','#eef2f8']
  const aiTertiary=[0xf2f7ef,0xdce8f8,0xf6f8fb]
  const aiNumbers=['42','07','19']
  const aiCarsRig=race.aiCars.map((spec,i)=>{
    const rig=buildDetailedF1Car({
      primary:spec.color,accent:spec.accent,tertiary:aiTertiary[i],tireRing:aiTireRings[i],number:aiNumbers[i],helmetColor:spec.accent
    })
    rig.group.name=spec.name
    root.add(rig.group)
    return {rig,spin:0}
  })

  const playerCarRig=buildDetailedF1Car({
    primary:0xc91b22,accent:0xf2c249,tertiary:0xfff2cf,tireRing:'#e62828',number:'01',helmetColor:0xd82828,visorColor:0x82ecff
  })
  playerCarRig.group.name='STARK GP #01'
  root.add(playerCarRig.group)

  // Lazily swap all 4 cars to models/low_poly-f1.glb while keeping procedural cars visible until ready
  loadF1CarGlbTemplate().then(template=>{
    if(!template)return
    playerCarRig.attachGlbModel(template)
    for(const entry of aiCarsRig)entry.rig.attachGlbModel(template)
  }).catch(()=>{})

  function startGridPose(){
    // Pole position on P1 slot just behind the Start/Finish line facing west down the main straight
    const p=startPt.clone().addScaledVector(startTan,-11).addScaledVector(startRight,-4.2).setY(.04)
    return {position:p,yaw:startYaw}
  }

  const initialGrid=startGridPose()
  let carState=createF1CarState({
    x:initialGrid.position.x,y:.04,z:initialGrid.position.z,yaw:initialGrid.yaw
  })
  let driving=false
  let camMode='chase' // 'chase' | 'tcam'
  let camPosInit=false
  let carCamRoll=0

  // Scratch vectors (zero GC in per-frame update)
  const prevPos=new V(),seg=new T.Line3(),closest=new V(),proj=new V()
  const aiPos=new V(),aiTan=new V(),aiRight=new V(),upVec=new V(0,1,0)
  const camTargetPos=new V(),camLookAt=new V(),carFwd=new V(),carRight=new V(),carPosVec=new V()
  const raceEl=typeof document!=='undefined'?document.getElementById('race'):null
  const markerEl=typeof document!=='undefined'?document.getElementById('marker'):null

  function syncPlayerCarMesh(time=0){
    playerCarRig.group.position.set(carState.x,carState.y,carState.z)
    // Car mesh +Z is forward, while carState.yaw has forward = (-sin(yaw), 0, -cos(yaw))
    playerCarRig.group.rotation.y=carState.yaw+PI
    playerCarRig.applyAnimation({
      steer:carState.steer,
      wheelSpin:carState.wheelSpin,
      drsOpen:carState.drsOpen,
      braking:carState.braking,
      pitch:carState.pitch,
      roll:carState.roll,
      time,
      boost:carState.drsOpen?1:clamp(carState.speed/85,0,1)*.35
    })
  }
  syncPlayerCarMesh(0)

  function syncAiCars(dt=0,time=0){
    for(let i=0;i<race.aiCars.length;i++){
      const c=race.aiCars[i],entry=aiCarsRig[i]
      const u=((c.u%1)+1)%1
      spline.getPointAt(u,aiPos)
      spline.getTangentAt(u,aiTan).setY(0).normalize()
      aiRight.crossVectors(aiTan,upVec).normalize()
      entry.rig.group.position.set(aiPos.x+aiRight.x*c.lane,.04,aiPos.z+aiRight.z*c.lane)
      entry.rig.group.rotation.y=Math.atan2(aiTan.x,aiTan.z)
      const approxSpeed=c.speedU*length*(race.phase==='racing'?1:.72)
      entry.spin+=(approxSpeed/.36)*dt
      entry.rig.applyAnimation({
        steer:0,wheelSpin:entry.spin,drsOpen:race.phase==='racing'&&u<.16,braking:false,pitch:0,roll:0,time,boost:.35
      })
    }
  }
  syncAiCars(0,0)

  // Destructible foam apex bollards (knockable & reset cleanly on race start)
  const bollardGeo=new T.CylinderGeometry(.22,.28,1.15,8)
  const bollardMat=new T.MeshStandardMaterial({color:0xff6a1a,roughness:.62,metalness:.05})
  const bollards=[]
  for(let k=18;k<points.length;k+=24){
    const p=points[k],r=rights[k]
    const bm=new T.Mesh(bollardGeo,bollardMat)
    const bx=p.x+r.x*(halfW+1.2),bz=p.z+r.z*(halfW+1.2)
    bm.position.set(bx,.58,bz)
    root.add(bm)
    bollards.push({mesh:bm,baseX:bx,baseZ:bz,vx:0,vy:0,vz:0,knocked:false})
  }

  // Translucent holographic Best-Lap Ghost Car
  const ghostMat=new T.MeshBasicMaterial({color:0x4ceeff,transparent:true,opacity:.32,wireframe:false})
  const ghostCar=new T.Group()
  ghostCar.visible=false
  const gBody=new T.Mesh(new T.BoxGeometry(1.9,.65,4.8),ghostMat)
  gBody.position.y=.48
  const gWing=new T.Mesh(new T.BoxGeometry(2.1,.15,.65),ghostMat)
  gWing.position.set(0,.95,-2.1)
  ghostCar.add(gBody,gWing)
  root.add(ghostCar)
  let currentLapFrames=[],bestLapFrames=[],ghostRecordTimer=0,pitStopCooldown=0

  // Slipstream aero streaks + wet-track rooster-tail mist attached to player F1 car
  const slipStreaks=new T.Group()
  const slipMat=new T.MeshBasicMaterial({color:0x8cf4ff,transparent:true,opacity:.48,blending:T.AdditiveBlending,depthWrite:false})
  for(const sx of [-.85,-.42,.42,.85]){
    const bar=new T.Mesh(new T.BoxGeometry(.035,.035,3.4),slipMat)
    bar.position.set(sx,.62,-1.1)
    slipStreaks.add(bar)
  }
  slipStreaks.visible=false
  playerCarRig.group.add(slipStreaks)

  const sprayGroup=new T.Group()
  const sprayMat=new T.MeshBasicMaterial({color:0xdceeff,transparent:true,opacity:.34,depthWrite:false})
  for(const sx of [-.82,0,.82]){
    const plume=new T.Mesh(new T.ConeGeometry(.42,2.6,7,1,true),sprayMat)
    plume.rotation.x=-PI*.42
    plume.position.set(sx,.52,-3.4)
    sprayGroup.add(plume)
  }
  sprayGroup.visible=false
  playerCarRig.group.add(sprayGroup)

  // Downtown Manhattan Street GP holographic gate circuit (Item 77)
  const streetGpGroup=new T.Group()
  streetGpGroup.name='Manhattan Street GP Gates'
  streetGpGroup.visible=false
  const streetGateMat=new T.MeshBasicMaterial({color:0xffb830,transparent:true,opacity:.72,side:T.DoubleSide})
  const streetBarGeo=new T.BoxGeometry(14,.42,.42)
  const streetPillarGeo=new T.BoxGeometry(.38,6.5,.38)
  for(let i=0;i<MANHATTAN_GP_WAYPOINTS.length;i++){
    const [wx,wz]=MANHATTAN_GP_WAYPOINTS[i]
    const [nx,nz]=MANHATTAN_GP_WAYPOINTS[(i+1)%MANHATTAN_GP_WAYPOINTS.length]
    const g=new T.Group()
    g.position.set(wx,.1,wz)
    g.rotation.y=Math.atan2(nx-wx,nz-wz)
    const top=new T.Mesh(streetBarGeo,streetGateMat);top.position.y=6.5;g.add(top)
    for(const sx of [-7,7]){
      const pil=new T.Mesh(streetPillarGeo,streetGateMat);pil.position.set(sx,3.25,0);g.add(pil)
    }
    streetGpGroup.add(g)
  }
  root.add(streetGpGroup)

  let trackId='coastal'
  let liveryId='classic_red_gold'
  let wetTrackOverride=false
  let splitPopupEl=null
  let splitPopupTimer=0
  const aiPositionsScratch=[]

  function showSplitPopup(sector,delta,color,split){
    if(typeof document==='undefined')return
    if(!splitPopupEl){
      splitPopupEl=document.createElement('div')
      splitPopupEl.id='f1SplitPopup'
      splitPopupEl.className='f1-split-popup'
      document.body.appendChild(splitPopupEl)
    }
    const sign=delta===null?'':(delta<=0?`${delta.toFixed(2)}s`:`+${delta.toFixed(2)}s`)
    splitPopupEl.dataset.tone=color||'green'
    splitPopupEl.textContent=`SECTOR ${sector}  ·  ${formatF1Time(split)}${sign?'  ('+sign+')':''}`
    splitPopupEl.hidden=false
    splitPopupTimer=3.0
  }

  function setLivery(id,suitColors=null){
    liveryId=id||'classic_red_gold'
    if(liveryId==='match_suit'&&suitColors){
      playerCarRig.setSuitPalette(suitColors.primary,suitColors.accent,suitColors.glow)
      return liveryId
    }
    const liv=F1_LIVERIES.find(l=>l.id===liveryId)||F1_LIVERIES[0]
    playerCarRig.setSuitPalette(liv.primary,liv.accent,liv.glow)
    return liv.id
  }

  function selectTrack(id){
    trackId=id==='manhattan_street'?'manhattan_street':'coastal'
    streetGpGroup.visible=trackId==='manhattan_street'
    return trackId
  }

  function setWetTrack(on){
    wetTrackOverride=!!on
    return wetTrackOverride
  }

  function startQualifying(pos){
    race.startQualifying()
    if(pos)prevPos.copy(pos)
    syncAiCars(0,0)
    if(raceEl)raceEl.textContent='F1 QUALIFYING   ·   1-LAP FLYING SHOOTOUT   ·   HOLD GRID'
  }

  function requestPitStop(hooks={}){
    if(!driving)return false
    triggerPitStop(carState,'soft')
    hooks.notify?.('PIT LANE SERVICE   /   2.5s Tire Change & Full ERS Recharge',2.2)
    hooks.ping?.()
    return true
  }

  function resetBollards(){
    for(const b of bollards){
      b.knocked=false;b.vx=b.vy=b.vz=0
      b.mesh.position.set(b.baseX,.58,b.baseZ)
      b.mesh.rotation.set(0,0,0)
    }
  }

  function parkCarOnGrid(){
    const g=startGridPose()
    carState=createF1CarState({x:g.position.x,y:.04,z:g.position.z,yaw:g.yaw})
    resetBollards()
    currentLapFrames=[]
    syncPlayerCarMesh(0)
  }

  function resetCarToTrack(){
    const p=projectPointToTrack(carState.x,carState.z,points,tangents,rights)
    const resetYaw=Math.atan2(-p.tanX,-p.tanZ)
    carState.x=p.centerX
    carState.z=p.centerZ
    carState.y=.04
    carState.yaw=resetYaw
    carState.vx=0;carState.vz=0;carState.speed=0
    syncPlayerCarMesh(0)
  }

  function nearCar(pos){
    if(driving)return false
    const dx=pos.x-carState.x,dz=pos.z-carState.z
    return dx*dx+dz*dz<16*16&&pos.y<18
  }

  function nearGrid(pos){
    if(race.active)return false
    const dx=pos.x-startPt.x,dz=pos.z-startPt.z
    return dx*dx+dz*dz<56*56&&pos.y<32
  }

  function enterCar({startRaceNow=false,snapToGrid=false,suitColors=null}={}){
    if(suitColors){
      playerCarRig.setSuitPalette(suitColors.primary,suitColors.accent,suitColors.glow)
    }
    if(snapToGrid||startRaceNow){
      parkCarOnGrid()
    }
    driving=true
    camPosInit=false
    if(startRaceNow){
      startRace(carPosVec.set(carState.x,1.2,carState.z))
    }
    return {position:new V(carState.x,.04,carState.z),yaw:carState.yaw}
  }

  function exitCar(){
    if(!driving)return null
    driving=false
    camPosInit=false
    // Step out cleanly beside the left sidepod
    const outX=carState.x-Math.cos(carState.yaw)*2.6
    const outZ=carState.z+Math.sin(carState.yaw)*2.6
    if(!race.active&&raceEl)raceEl.textContent=''
    return {position:new V(outX,1.6,outZ),yaw:carState.yaw}
  }

  function toggleCameraMode(){
    camMode=camMode==='chase'?'tcam':'chase'
    camPosInit=false
    return camMode
  }

  function startRace(pos){
    race.start()
    if(pos)prevPos.copy(pos)
    syncAiCars(0,0)
    if(raceEl)raceEl.textContent='F1 GRAND PRIX   ·   LIGHTS 1/5   ·   HOLD GRID'
  }

  function clear(){
    race.stop()
    driving=false
    camPosInit=false
    gateGroup.visible=false
    nextGateMesh.visible=false
    for(const m of gantryLights){m.emissive.setHex(0xff1a1a);m.emissiveIntensity=0}
    if(raceEl)raceEl.textContent=''
    if(markerEl)markerEl.textContent=''
  }

  function isCellBroken(x,z){
    if(x<bounds.minX+2||x>bounds.maxX-2||z<bounds.minZ+2||z>bounds.maxZ-2)return false
    const ix=Math.floor((x-(bounds.minX+2))/cellW)
    const iz=Math.floor((z-(bounds.minZ+2))/cellD)
    if(ix>=0&&ix<DECK_GX&&iz>=0&&iz<DECK_GZ&&brokenDeckCells[iz*DECK_GX+ix])return true
    return false
  }

  function groundAt(x,z){
    if(causewayParts.some(c=>!c.intact&&x>=c.minX&&x<=c.maxX&&z>=c.minZ&&z<=c.maxZ))return null
    if(isCellBroken(x,z))return null
    for(let i=0;i<brokenTrackSeg.length;i++){
      if(!brokenTrackSeg[i])continue
      const p=points[i]
      const dx=x-p.x,dz=z-p.z
      if(dx*dx+dz*dz<(halfW+2)*(halfW+2))return null
    }
    return isOnF1Ground(x,z,bounds,points)?F1_DECK_Y:null
  }

  function updateCarCamera(dt,camera){
    if(!camera)return
    carFwd.set(-Math.sin(carState.yaw),0,-Math.cos(carState.yaw))
    carRight.set(Math.cos(carState.yaw),0,-Math.sin(carState.yaw))
    const speedNorm=clamp(Math.abs(carState.speed)/92,0,1)
    if(camMode==='tcam'){
      // Authentic F1 broadcast onboard T-Cam over the airbox & halo
      camTargetPos.set(carState.x,carState.y+1.46,carState.z).addScaledVector(carFwd,-.24)
      camLookAt.set(carState.x,carState.y+1.16,carState.z).addScaledVector(carFwd,24).addScaledVector(carRight,carState.steer*2.4)
      camera.position.copy(camTargetPos)
      const targetFov=66+speedNorm*10+(carState.drsOpen?4:0)
      camera.fov+=(targetFov-camera.fov)*(1-Math.exp(-dt*7))
      camera.updateProjectionMatrix()
      camera.up.set(0,1,0)
      camera.lookAt(camLookAt)
    }else{
      // Dynamic motorsport chase cam with speed pull, apex look-ahead & smooth horizon roll
      const dist=6.5+speedNorm*1.5+(carState.drsOpen?.65:0)
      const height=2.45+speedNorm*.25
      camTargetPos.set(carState.x,carState.y+height,carState.z)
        .addScaledVector(carFwd,-dist)
        .addScaledVector(carRight,-carState.steer*1.05*speedNorm)
      if(!camPosInit){
        camera.position.copy(camTargetPos)
        camPosInit=true
      }else{
        camera.position.lerp(camTargetPos,1-Math.exp(-dt*11.5))
      }
      camera.position.y=Math.max(camera.position.y,.65)
      camLookAt.set(carState.x,carState.y+1.15,carState.z)
        .addScaledVector(carFwd,14)
        .addScaledVector(carRight,carState.steer*3.2*speedNorm)
      const targetFov=60+speedNorm*13+(carState.drsOpen?5.5:0)
      camera.fov+=(targetFov-camera.fov)*(1-Math.exp(-dt*6.5))
      camera.updateProjectionMatrix()
      const targetRoll=-carState.steer*speedNorm*.055
      carCamRoll+=(targetRoll-carCamRoll)*(1-Math.exp(-dt*8))
      camera.up.set(Math.sin(carCamRoll),Math.cos(carCamRoll),0)
      camera.lookAt(camLookAt)
    }
  }

  function updateCar(dt,time,input,camera,hooks={}){
    if(!driving)return null
    const wet=!!hooks.wet||wetTrackOverride
    aiPositionsScratch.length=0
    for(let i=0;i<aiCarsRig.length;i++){
      const p=aiCarsRig[i].rig.group.position
      aiPositionsScratch.push({x:p.x,z:p.z})
    }
    const effInput={
      throttle:(input.throttle||0)*(wet?.9:1),
      brake:(input.brake||0)*(wet?.88:1),
      steer:input.steer||0,
      boost:!!input.boost,
      holdGrid:race.phase==='countdown',
      wetTrack:wet,
      aiPositions:aiPositionsScratch
    }
    stepF1CarPhysics(carState,effInput,dt,trackData)
    slipStreaks.visible=!!carState.slipstreaming
    if(carState.slipstreaming){
      slipMat.opacity=.32+.22*Math.sin(time*24)
    }
    sprayGroup.visible=wet&&Math.abs(carState.speed)>14
    if(sprayGroup.visible){
      const sc=clamp(Math.abs(carState.speed)/68,.35,1.4)
      sprayGroup.scale.set(1,sc,sc)
    }
    // Working Pit-Stop Lane: slow down inside marked pit box zone for full 2.5s tire & ERS service!
    pitStopCooldown=Math.max(0,pitStopCooldown-dt)
    const inPitZone=carState.x>-465&&carState.x<-325&&carState.z>-1356&&carState.z<-1340
    if(inPitZone&&carState.speed<22&&(carState.ers<.99||carState.tireWear>.15)&&pitStopCooldown<=0){
      triggerPitStop(carState,carState.tireCompound==='soft'?'medium':'soft')
      pitStopCooldown=7.5
      hooks.notify?.(`PIT STOP IN PROGRESS   /   2.5s Fresh ${carState.tireCompound.toUpperCase()} Tires & 100% ERS`,2.4)
      hooks.ping?.()
    }
    // Knockable foam apex bollards physics
    for(const b of bollards){
      if(!b.knocked){
        const dx=b.mesh.position.x-carState.x,dz=b.mesh.position.z-carState.z
        if(dx*dx+dz*dz<3.2){
          b.knocked=true
          b.vx=carState.vx*.6+dx*3
          b.vz=carState.vz*.6+dz*3
          b.vy=5.5+Math.abs(carState.speed)*.08
        }
      }else if(b.mesh.position.y>.22||b.vy>0){
        b.vy-=22*dt
        b.mesh.position.x+=b.vx*dt
        b.mesh.position.y=Math.max(.22,b.mesh.position.y+b.vy*dt)
        b.mesh.position.z+=b.vz*dt
        b.mesh.rotation.x+=dt*9;b.mesh.rotation.z+=dt*6
      }
    }
    // Record & replay live Best-Lap Ghost Car
    if(race.phase==='racing'){
      ghostRecordTimer+=dt
      if(ghostRecordTimer>=.12){
        ghostRecordTimer=0
        currentLapFrames.push({t:race.lapTime,x:carState.x,z:carState.z,yaw:carState.yaw})
      }
      if(bestLapFrames.length>2){
        let gf=bestLapFrames[bestLapFrames.length-1]
        for(let i=0;i<bestLapFrames.length;i++){
          if(bestLapFrames[i].t>=race.lapTime){gf=bestLapFrames[i];break}
        }
        ghostCar.visible=true
        ghostCar.position.set(gf.x,.05,gf.z)
        ghostCar.rotation.y=gf.yaw+PI
      }
    }else{
      ghostCar.visible=false
    }
    syncPlayerCarMesh(time)
    carPosVec.set(carState.x,1.2,carState.z)
    update(dt,time,carPosVec,camera,hooks)
    updateCarCamera(dt,camera)
    return {
      x:carState.x,y:carState.y,z:carState.z,
      vx:carState.vx,vz:carState.vz,
      yaw:carState.yaw,speed:carState.speed,
      gear:carState.gear,gearLabel:carState.gearLabel,
      rpm:carState.rpm,ers:carState.ers,drsOpen:carState.drsOpen,
      braking:carState.braking,surface:carState.surface,barrierHit:carState.barrierHit,
      wet
    }
  }

  function update(dt,time,pos,camera,{notify,ping,prime,night=0,onLap,onFinish}={}){
    // Simulate falling F1 debris chunks with gravity & bounce
    for(let di=f1Debris.length-1;di>=0;di--){
      const c=f1Debris[di]
      c.age+=dt
      if(c.age>=c.life){root.remove(c.mesh);f1Debris.splice(di,1);continue}
      c.vy-=26*dt
      c.mesh.position.x+=c.vx*dt;c.mesh.position.y+=c.vy*dt;c.mesh.position.z+=c.vz*dt
      c.mesh.rotation.x+=c.rx*dt;c.mesh.rotation.y+=c.ry*dt;c.mesh.rotation.z+=c.rz*dt
      const fl=groundAt(c.mesh.position.x,c.mesh.position.z)??-5.02
      if(c.mesh.position.y-c.halfH<fl){
        c.mesh.position.y=fl+c.halfH
        c.vy=Math.abs(c.vy)>.9?Math.abs(c.vy)*.28:0
        c.vx*=.72;c.vz*=.72;c.rx*=.7;c.ry*=.7;c.rz*=.7
      }
      if(c.age>c.life-.6){c.mesh.scale.multiplyScalar(Math.max(.85,(c.life-c.age)/.6))}
    }
    // Light up track floodlights brightly at dusk/night
    pylonGlowMat.emissiveIntensity=.65+night*2.3
    marshalPanelMat.emissive.setHex(race.phase==='countdown'?0xffb824:0x28ff74)

    // Detect gate passage when actively racing
    let hitGate=false
    if(race.phase==='racing'&&dt>0){
      const target=checkpoints[race.nextGate]
      seg.set(prevPos,pos)
      seg.closestPointToPoint(target.pos,true,closest)
      const horizDist=Math.hypot(closest.x-target.pos.x,closest.z-target.pos.z)
      if(horizDist<15.0&&closest.y>=-1&&closest.y<=26)hitGate=true
    }
    prevPos.copy(pos)

    const res=race.step(dt,{hitGate})
    syncAiCars(dt,time)
    if(!driving)syncPlayerCarMesh(time)

    // Drive FIA 5-red-light gantry countdown lamps
    if(race.phase==='countdown'){
      for(let i=0;i<gantryLights.length;i++){
        gantryLights[i].emissive.setHex(0xff1818)
        gantryLights[i].emissiveIntensity=i<res.lights?3.8:0
      }
    }else if(race.phase==='racing'){
      const flash=race.totalTime<.9?3.4:0
      for(const m of gantryLights){
        m.emissive.setHex(0x28ff6a)
        m.emissiveIntensity=flash
      }
    }else{
      for(const m of gantryLights){m.emissiveIntensity=0}
    }

    // Handle race events (audio & crisp HUD notifications)
    for(const ev of res.events){
      if(ev.type==='light'){
        ping?.()
        notify?.(`NORTHSTAR GRAND PRIX   /   ${ev.lights} / 5 LIGHTS`,.65)
      }else if(ev.type==='go'){
        prime?.(0)
        notify?.('LIGHTS OUT & AWAY WE GO!   /   3 LAPS',1.6)
      }else if(ev.type==='gate'){
        ping?.()
      }else if(ev.type==='sector'){
        ping?.()
        showSplitPopup(ev.sector,ev.delta,ev.color,ev.split)
        notify?.(`SECTOR ${ev.sector}   /   ${formatF1Time(ev.split)}`,1.1)
      }else if(ev.type==='qualifying_done'){
        prime?.(0)
        notify?.(`QUALIFYING COMPLETE · P${ev.gridPos} ON GRID   /   FLYING LAP ${formatF1Time(ev.lapTime)}`,4.2)
        gateGroup.visible=false
        nextGateMesh.visible=false
      }else if(ev.type==='lap'){
        prime?.(1)
        if(ev.isRecord&&currentLapFrames.length>4)bestLapFrames=[...currentLapFrames]
        currentLapFrames=[]
        const lapExtra=onLap?.(ev)||''
        const tag=ev.isRecord?'NEW RECORD':'LAP '+ev.lap+'/'+F1_TOTAL_LAPS
        notify?.(`LAP ${ev.lap-1}   /   ${formatF1Time(ev.lapTime)}   ·   ${tag}${lapExtra}`,2.2)
      }else if(ev.type==='finish'){
        prime?.(0)
        if(ev.isRecord&&currentLapFrames.length>4)bestLapFrames=[...currentLapFrames]
        currentLapFrames=[]
        const finishExtra=onFinish?.(ev)||''
        const rec=ev.isRecord?' · NEW TRACK RECORD!':''
        notify?.(`CHECKERED FLAG · P${ev.position}/4   /   TOTAL ${formatF1Time(ev.totalTime)} · BEST ${formatF1Time(ev.bestLap)}${rec}${finishExtra}`,5.5)
        gateGroup.visible=false
        nextGateMesh.visible=false
        ghostCar.visible=false
        if(raceEl&&!driving)raceEl.textContent=''
        if(markerEl)markerEl.textContent=''
      }
    }

    if(splitPopupTimer>0){
      splitPopupTimer=Math.max(0,splitPopupTimer-dt)
      if(splitPopupTimer===0&&splitPopupEl)splitPopupEl.hidden=true
    }

    if(!race.active){
      gateGroup.visible=false
      nextGateMesh.visible=false
      if(driving&&raceEl){
        const ersPct=Math.round(carState.ers*100)
        const tirePct=Math.max(0,Math.round((1-(carState.tireWear||0))*100))
        const drsTag=carState.drsOpen?' · DRS ON':''
        const slipTag=carState.slipstreaming?' · SLIPSTREAM':''
        const wetTag=wetTrackOverride?' · WET':''
        raceEl.textContent=`STARK GP #01   ·   G${carState.gearLabel}   ·   ERS ${ersPct}%   ·   ${(carState.tireCompound||'soft').toUpperCase()} ${tirePct}%${drsTag}${slipTag}${wetTag}   ·   [V] ${camMode==='tcam'?'T-CAM':'CHASE'}   ·   [F] EXIT`
      }
      return
    }

    // Position active & preview apex gates along the F1 track
    const curGate=checkpoints[race.nextGate]
    const nxtGate=checkpoints[(race.nextGate+1)%checkpointCount]
    gateGroup.visible=true
    gateGroup.position.copy(curGate.pos)
    gateGroup.rotation.y=curGate.yaw
    gateMat.opacity=.72+.2*Math.sin(time*8)

    nextGateMesh.visible=true
    nextGateMesh.position.set(nxtGate.pos.x,nxtGate.pos.y-4.8,nxtGate.pos.z)
    nextGateMesh.rotation.y=nxtGate.yaw

    if(raceEl){
      const bestText=race.bestLap?` · BEST ${formatF1Time(race.bestLap)}`:''
      const tirePct=Math.max(0,Math.round((1-(carState.tireWear||0))*100))
      const slipTag=carState.slipstreaming?' [DRAFT]':''
      const pitTag=carState.pitTimer>0?` [PIT ${carState.pitTimer.toFixed(1)}s]`:''
      const carExtra=driving?` · G${carState.gearLabel} · ERS ${Math.round(carState.ers*100)}% · TIRE ${tirePct}%${carState.drsOpen?' [DRS]':''}${slipTag}${pitTag}`:''
      const modeTitle=race.qualifying?'F1 QUALI':'F1 GP'
      if(race.phase==='countdown'){
        raceEl.textContent=`${modeTitle}   ·   LIGHTS ${res.lights}/5   ·   ${driving?'REV THROTTLE [W]':'HOLD GRID'}`
      }else{
        raceEl.textContent=`${modeTitle}  P${res.position}/4   ·   LAP ${race.lap}/${race.qualifying?1:F1_TOTAL_LAPS}   ·   ${formatF1Time(race.lapTime)}${carExtra}${bestText}`
      }
    }

    if(markerEl&&camera){
      proj.copy(curGate.pos).applyMatrix4(camera.matrixWorldInverse)
      const behind=proj.z>=0
      if(behind)proj.z=-.01
      proj.applyMatrix4(camera.projectionMatrix)
      const limit=Math.max(1,Math.abs(proj.x)/.89,Math.abs(proj.y)/.69)
      if(behind&&Math.abs(proj.x)<.1)proj.x=.86
      markerEl.style.left=(50+50*proj.x/limit)+'%'
      markerEl.style.top=(50-50*proj.y/limit-(limit===1?8:0))+'%'
      markerEl.textContent=(behind?'↩ ':'')+'APEX '+Math.round(curGate.pos.distanceTo(pos))+' m'
    }
  }

  // Solid collision & destructible geometry for all Formula 1 barriers, catch fences, track deck,
  // pit wall, pit complex, Race Control Tower, timing tower, grandstands, seawall railings, gantry, bridges & jumbotrons
  const savedIdx={
    innerBarrier:new Uint32Array(innerBarrier.geometry.index.array),
    outerBarrier:new Uint32Array(outerBarrier.geometry.index.array),
    innerFence:new Uint32Array(innerFence.geometry.index.array),
    outerFence:new Uint32Array(outerFence.geometry.index.array),
    asphaltMesh:new Uint32Array(asphaltMesh.geometry.index.array),
    innerKerb:new Uint32Array(innerKerb.geometry.index.array),
    outerKerb:new Uint32Array(outerKerb.geometry.index.array),
    innerRunoff:new Uint32Array(innerRunoff.geometry.index.array),
    outerRunoff:new Uint32Array(outerRunoff.geometry.index.array),
    islandDeck:new Uint32Array(islandDeck.geometry.index.array),
    turf:new Uint32Array(turf.geometry.index.array)
  }
  const zeroTriSeg=(mesh,seg)=>{
    const idx=mesh.geometry.index
    const arr=idx.array
    const off=seg*6
    if(off+5<arr.length){
      arr[off]=arr[off+1]=arr[off+2]=arr[off+3]=arr[off+4]=arr[off+5]=0
      idx.needsUpdate=true
    }
  }
  const restoreMeshIdx=(mesh,copy)=>{
    const arr=mesh.geometry.index.array
    for(let i=0;i<arr.length;i++)arr[i]=copy[i]
    mesh.geometry.index.needsUpdate=true
  }

  const brokenTrackSeg=new Uint8Array(points.length)
  const trackSegHp=new Float32Array(points.length).fill(120)
  const brokenDeckCells=new Uint8Array(DECK_GX*DECK_GZ)
  const f1Debris=[]
  const f1DebrisGeo=new T.BoxGeometry(1,1,1)
  const f1DebrisMats=new Map()
  const getF1DebrisMat=hex=>{
    if(!f1DebrisMats.has(hex))f1DebrisMats.set(hex,new T.MeshStandardMaterial({color:hex,metalness:.35,roughness:.58}))
    return f1DebrisMats.get(hex)
  }
  const spawnF1Debris=(cx,cy,cz,sx,sy,sz,colorHex,hitPt,dirVec,count=4)=>{
    if(f1Debris.length>90)return
    const mat=getF1DebrisMat(colorHex)
    for(let i=0;i<count;i++){
      const w=Math.max(.45,Math.min(2.4,sx*(.18+Math.random()*.25)))
      const h=Math.max(.35,Math.min(1.8,sy*(.18+Math.random()*.25)))
      const d=Math.max(.45,Math.min(2.4,sz*(.18+Math.random()*.25)))
      const m=new T.Mesh(f1DebrisGeo,mat)
      m.scale.set(w,h,d)
      m.position.set(cx+(Math.random()-.5)*Math.min(10,sx*.6),cy+Math.random()*Math.min(8,sy*.6),cz+(Math.random()-.5)*Math.min(10,sz*.6))
      root.add(m)
      f1Debris.push({
        mesh:m,halfH:h*.5,
        vx:(m.position.x-(hitPt?.x??cx))*.75+(dirVec?.x||0)*8+(Math.random()-.5)*14,
        vy:4.5+Math.random()*11+(dirVec?.y||0)*5,
        vz:(m.position.z-(hitPt?.z??cz))*.75+(dirVec?.z||0)*8+(Math.random()-.5)*14,
        rx:(Math.random()-.5)*8,ry:(Math.random()-.5)*8,rz:(Math.random()-.5)*8,
        age:0,life:3.6+Math.random()*1.4
      })
    }
  }

  const wallSegs=[]
  const wallOff=halfW+7.5,wallH=4.05,wallHalfThick=0.55
  for(let i=0;i<points.length;i++){
    const j=(i+1)%points.length
    const p0=points[i],r0=rights[i],p1=points[j],r1=rights[j]
    for(const side of [-1,1]){
      const ax=p0.x+r0.x*side*wallOff,az=p0.z+r0.z*side*wallOff
      const bx=p1.x+r1.x*side*wallOff,bz=p1.z+r1.z*side*wallOff
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
      if(len<.01)continue
      wallSegs.push({
        ax,az,bx,bz,len,side,segIdx:i,
        hp:45,maxHp:45,intact:true,
        tx:dx/len,tz:dz/len,
        nx:-dz/len,nz:dx/len,
        minX:Math.min(ax,bx),maxX:Math.max(ax,bx),
        minZ:Math.min(az,bz),maxZ:Math.max(az,bz)
      })
    }
  }

  const solidBoxes=[]
  const addSolid=(box)=>solidBoxes.push({hp:120,maxHp:120,intact:true,color:0xcad1da,...box})
  // Pit lane concrete wall (4 destructible sections)
  for(const pw of pitWallSections){
    addSolid({minX:pw.cx-pw.w*.5,maxX:pw.cx+pw.w*.5,minY:0,maxY:1.35,minZ:-1339.5,maxZ:-1338.5,mesh:pw.mesh,hp:55,color:0xdce2ec})
  }
  // Pit lane complex bays + VIP lounge
  for(const pb of pitBays){
    addSolid({minX:pb.cx-pb.w*.5,maxX:pb.cx+pb.w*.5,minY:0,maxY:12.1,minZ:-1378,maxZ:-1358,mesh:pb.mesh,hp:135,color:0xcad1da})
  }
  // Race Control Tower + observation deck + helipad cap
  addSolid({minX:-326.5,maxX:-307.5,minY:0,maxY:23.6,minZ:-1377.5,maxZ:-1358.5,mesh:controlTowerGrp,hp:155,color:0xcad1da})
  // Helper to register rotated Grandstand bays in world AABBs
  const addGrandstandBays=(gs)=>{
    const gx=gs.position.x,gz=gs.position.z,ry=gs.rotation.y
    const c=Math.cos(ry),s=Math.sin(ry)
    for(const bay of gs.userData.bays){
      const wx=gx+bay.localX*c,wz=gz-bay.localX*s
      const hx=Math.abs(c)*(bay.w*.5)+Math.abs(s)*(bay.d*.5)
      const hz=Math.abs(s)*(bay.w*.5)+Math.abs(c)*(bay.d*.5)
      addSolid({minX:wx-hx,maxX:wx+hx,minY:0,maxY:bay.h,minZ:wz-hz,maxZ:wz+hz,mesh:bay.mesh,hp:125,color:0xbc1e28})
    }
  }
  addGrandstandBays(grandstand)
  addGrandstandBays(harborGs)
  addGrandstandBays(capeGs)
  // Live Timing Tower
  addSolid({minX:-515,maxX:-509,minY:0,maxY:24.2,minZ:-1357,maxZ:-1351,mesh:timingTower,hp:95,color:0x1b2029})
  // Coastal seawall promenade railings & causeway side rails
  addSolid({minX:bounds.minX,maxX:bounds.maxX,minY:0,maxY:1.0,minZ:bounds.minZ+0.4,maxZ:bounds.minZ+2.0,mesh:railNorth,hp:75,color:0xdce2ea})
  addSolid({minX:bounds.minX+0.4,maxX:bounds.minX+2.0,minY:0,maxY:1.0,minZ:bounds.minZ,maxZ:bounds.maxZ,mesh:railWest,hp:75,color:0xdce2ea})
  addSolid({minX:bounds.maxX-2.0,maxX:bounds.maxX-0.4,minY:0,maxY:1.0,minZ:bounds.minZ,maxZ:bounds.maxZ,mesh:railEast,hp:75,color:0xdce2ea})
  addSolid({minX:-345.6,maxX:-344.4,minY:0,maxY:1.0,minZ:-1323,maxZ:-1229,mesh:cwRailL,hp:65,color:0xdce2ea})
  addSolid({minX:-255.6,maxX:-254.4,minY:0,maxY:1.0,minZ:-1323,maxZ:-1229,mesh:cwRailR,hp:65,color:0xdce2ea})
  // Giant trackside LED jumbotron masts & screens
  for(const jb of jumbos){
    addSolid({minX:jb.x-4,maxX:jb.x+4,minY:0,maxY:18.0,minZ:jb.z-4,maxZ:jb.z+4,mesh:jb.mesh,hp:80,color:0x1b2029})
  }
  // Start/Finish Gantry pillars + overhead span
  for(let gi=0;gi<gantryPillars.length;gi++){
    const gp=gantryPillars[gi]
    const gx=startPt.x+startRight.x*gp.side*(halfW+4.8)
    const gz=startPt.z+startRight.z*gp.side*(halfW+4.8)
    addSolid({minX:gx-1.8,maxX:gx+1.8,minY:0,maxY:11.8,minZ:gz-1.8,maxZ:gz+1.8,mesh:gp.mesh,hp:95,color:0x1b2029})
  }
  addSolid({
    minX:startPt.x-14,maxX:startPt.x+14,minY:9.2,maxY:12.0,minZ:startPt.z-14,maxZ:startPt.z+14,
    mesh:gantrySpan,hp:110,color:0x1b2029
  })
  // Overhead Circuit Bridges (legs + spans)
  const bridgeHalfSpan=F1_TRACK_WIDTH*.5+8.5
  for(const [bIdx,bridgeObj] of [[142,bridge1],[205,bridge2]]){
    const bp=points[bIdx],br=rights[bIdx]
    for(const leg of bridgeObj.userData.legs){
      const lx=bp.x+br.x*leg.side*(bridgeHalfSpan+.9)
      const lz=bp.z+br.z*leg.side*(bridgeHalfSpan+.9)
      addSolid({minX:lx-2.2,maxX:lx+2.2,minY:0,maxY:10.0,minZ:lz-2.2,maxZ:lz+2.2,mesh:leg.mesh,hp:95,color:0x1b2029})
    }
    addSolid({
      minX:bp.x-12,maxX:bp.x+12,minY:8.0,maxY:11.3,minZ:bp.z-12,maxZ:bp.z+12,
      mesh:bridgeObj.userData.spanMesh,hp:110,color:0x1b2029
    })
  }

  const rayMinX=bounds.minX-18,rayMaxX=bounds.maxX+18
  const rayMinZ=bounds.minZ-18,rayMaxZ=bounds.maxZ+18
  function ray(o,d,maxDist,r=0){
    const ex=o.x+d.x*maxDist,ez=o.z+d.z*maxDist
    if(Math.max(o.x,ex)<rayMinX-r||Math.min(o.x,ex)>rayMaxX+r||
       Math.max(o.z,ez)<rayMinZ-r||Math.min(o.z,ez)>rayMaxZ+r||
       (o.y>26+r&&d.y>=0))return null
    let best=null
    // 1. Check solid intact building/grandstand/tower/railing/pit-wall AABBs
    for(const b of solidBoxes){
      if(!b.intact)continue
      const minX=b.minX-r,maxX=b.maxX+r,minY=b.minY-r,maxY=b.maxY+r,minZ=b.minZ-r,maxZ=b.maxZ+r
      let tmin=0,tmax=best?best.distance:maxDist
      let nx=0,ny=0,nz=0
      for(let axis=0;axis<3;axis++){
        const ov=axis===0?o.x:axis===1?o.y:o.z
        const dv=axis===0?d.x:axis===1?d.y:d.z
        const mn=axis===0?minX:axis===1?minY:minZ
        const mx=axis===0?maxX:axis===1?maxY:maxZ
        if(Math.abs(dv)<1e-6){
          if(ov<mn||ov>mx){tmin=Infinity;break}
        }else{
          let t1=(mn-ov)/dv,t2=(mx-ov)/dv,sign=-1
          if(t1>t2){const tmp=t1;t1=t2;t2=tmp;sign=1}
          if(t1>tmin){
            tmin=t1;nx=axis===0?sign:0;ny=axis===1?sign:0;nz=axis===2?sign:0
          }
          if(t2<tmax)tmax=t2
          if(tmin>tmax){tmin=Infinity;break}
        }
      }
      if(tmin<=tmax&&tmin>=0&&tmin<(best?best.distance:maxDist)){
        if(tmin===0&&nx===0&&ny===0&&nz===0){
          const dxMin=Math.abs(o.x-minX),dxMax=Math.abs(maxX-o.x)
          const dzMin=Math.abs(o.z-minZ),dzMax=Math.abs(maxZ-o.z)
          const dyMax=Math.abs(maxY-o.y)
          const m=Math.min(dxMin,dxMax,dzMin,dzMax,dyMax)
          if(m===dyMax)ny=1
          else if(m===dxMin)nx=-1
          else if(m===dxMax)nx=1
          else if(m===dzMin)nz=-1
          else nz=1
        }
        best={distance:tmin,point:new V(o.x+d.x*tmin,o.y+d.y*tmin,o.z+d.z*tmin),normal:new V(nx,ny,nz),f1Wall:true,building:true}
      }
    }
    // 2. Check intact TecPro safety barriers & catch fencing as watertight 3D oriented boxes (OBBs)
    const thick=wallHalfThick+r
    const segPad=0.65+r*0.5
    const qMinX=Math.min(o.x,ex)-thick-segPad,qMaxX=Math.max(o.x,ex)+thick+segPad
    const qMinZ=Math.min(o.z,ez)-thick-segPad,qMaxZ=Math.max(o.z,ez)+thick+segPad
    const yMin=-r,yMax=wallH+r
    if(o.y<=yMax||d.y<-1e-5){
      for(let i=0;i<wallSegs.length;i++){
        const s=wallSegs[i]
        if(!s.intact||s.maxX<qMinX||s.minX>qMaxX||s.maxZ<qMinZ||s.minZ>qMaxZ)continue
        const relX=o.x-s.ax,relZ=o.z-s.az
        const oU=relX*s.tx+relZ*s.tz
        const oV=relX*s.nx+relZ*s.nz
        const dU=d.x*s.tx+d.z*s.tz
        const dV=d.x*s.nx+d.z*s.nz
        const limit=best?best.distance:maxDist
        let tmin=0,tmax=limit
        let hitAxis=-1,hitSign=0
        const uMin=-segPad,uMax=s.len+segPad
        if(Math.abs(dU)<1e-6){
          if(oU<uMin||oU>uMax)continue
        }else{
          let t1=(uMin-oU)/dU,t2=(uMax-oU)/dU,sign=-1
          if(t1>t2){const tmp=t1;t1=t2;t2=tmp;sign=1}
          if(t1>tmin){tmin=t1;hitAxis=0;hitSign=sign}
          if(t2<tmax)tmax=t2
          if(tmin>tmax)continue
        }
        if(Math.abs(dV)<1e-6){
          if(oV<-thick||oV>thick)continue
        }else{
          let t1=(-thick-oV)/dV,t2=(thick-oV)/dV,sign=-1
          if(t1>t2){const tmp=t1;t1=t2;t2=tmp;sign=1}
          if(t1>tmin){tmin=t1;hitAxis=1;hitSign=sign}
          if(t2<tmax)tmax=t2
          if(tmin>tmax)continue
        }
        if(Math.abs(d.y)<1e-6){
          if(o.y<yMin||o.y>yMax)continue
        }else{
          let t1=(yMin-o.y)/d.y,t2=(yMax-o.y)/d.y,sign=-1
          if(t1>t2){const tmp=t1;t1=t2;t2=tmp;sign=1}
          if(t1>tmin){tmin=t1;hitAxis=2;hitSign=sign}
          if(t2<tmax)tmax=t2
          if(tmin>tmax)continue
        }
        if(tmin>=0&&tmin<limit){
          let nx=0,ny=0,nz=0
          if(hitAxis===0){nx=s.tx*hitSign;nz=s.tz*hitSign}
          else if(hitAxis===1){nx=s.nx*hitSign;nz=s.nz*hitSign}
          else if(hitAxis===2){ny=hitSign}
          else{
            const sideSign=oV>=0?1:-1
            nx=s.nx*sideSign;nz=s.nz*sideSign
          }
          best={
            distance:tmin,
            point:new V(o.x+d.x*tmin,o.y+d.y*tmin,o.z+d.z*tmin),
            normal:new V(nx,ny,nz),
            f1Wall:true,
            building:true
          }
        }
      }
    }
    return best
  }

  function separate(pos,vel,r=0.45){
    if(pos.x<rayMinX-r||pos.x>rayMaxX+r||pos.z<rayMinZ-r||pos.z>rayMaxZ+r||pos.y>26+r)return false
    let pushed=false
    for(const b of solidBoxes){
      if(!b.intact)continue
      const minX=b.minX-r,maxX=b.maxX+r,minZ=b.minZ-r,maxZ=b.maxZ+r
      if(pos.y>=b.maxY+r||pos.y+1.65<=b.minY)continue
      if(pos.x>minX&&pos.x<maxX&&pos.z>minZ&&pos.z<maxZ){
        const dxMin=pos.x-minX,dxMax=maxX-pos.x
        const dzMin=pos.z-minZ,dzMax=maxZ-pos.z
        const dyTop=(b.maxY+r)-pos.y
        const m=Math.min(dxMin,dxMax,dzMin,dzMax)
        if(dyTop>0&&dyTop<Math.min(m,0.85)&&vel&&vel.y<=0){
          pos.y=b.maxY+r;vel.y=Math.max(0,vel.y)
        }else if(m===dxMin){pos.x=minX;if(vel&&vel.x>0)vel.x=0}
        else if(m===dxMax){pos.x=maxX;if(vel&&vel.x<0)vel.x=0}
        else if(m===dzMin){pos.z=minZ;if(vel&&vel.z>0)vel.z=0}
        else{pos.z=maxZ;if(vel&&vel.z<0)vel.z=0}
        pushed=true
      }
    }
    const thick=wallHalfThick+r
    const segPad=0.35
    if(pos.y<wallH+r){
      for(let pass=0;pass<2;pass++){
        let any=false
        for(let i=0;i<wallSegs.length;i++){
          const s=wallSegs[i]
          if(!s.intact||pos.x<s.minX-thick-segPad||pos.x>s.maxX+thick+segPad||
             pos.z<s.minZ-thick-segPad||pos.z>s.maxZ+thick+segPad)continue
          const relX=pos.x-s.ax,relZ=pos.z-s.az
          const u=relX*s.tx+relZ*s.tz
          if(u<-segPad||u>s.len+segPad)continue
          const v=relX*s.nx+relZ*s.nz
          if(Math.abs(v)<thick){
            const side=v>=0?1:-1
            const corr=thick-Math.abs(v)
            pos.x+=s.nx*side*corr
            pos.z+=s.nz*side*corr
            if(vel){
              const vn=vel.x*s.nx*side+vel.z*s.nz*side
              if(vn<0){vel.x-=s.nx*side*vn;vel.z-=s.nz*side*vn}
            }
            pushed=true;any=true
          }
        }
        if(!any)break
      }
    }
    // 3. Solid Formula 1 cars (parked player car + moving AI racing cars)
    if(!driving&&playerCarRig?.group){
      const p=playerCarRig.group.position
      if(separateFromOrientedCar(pos,vel,r,{x:p.x,y:p.y,z:p.z,heading:playerCarRig.group.rotation.y,length:5.6,width:2.2,height:1.45}))pushed=true
    }
    for(const ai of aiCarsRig){
      if(!ai?.rig?.group)continue
      const p=ai.rig.group.position
      if(separateFromOrientedCar(pos,vel,r,{x:p.x,y:p.y,z:p.z,heading:ai.rig.group.rotation.y,length:5.6,width:2.2,height:1.45}))pushed=true
    }
    return pushed
  }

  function craterDeckCells(cx,cz,rad){
    const cr=Math.max(4,rad)
    const minIx=Math.max(0,Math.floor((cx-cr-(bounds.minX+2))/cellW))
    const maxIx=Math.min(DECK_GX-1,Math.floor((cx+cr-(bounds.minX+2))/cellW))
    const minIz=Math.max(0,Math.floor((cz-cr-(bounds.minZ+2))/cellD))
    const maxIz=Math.min(DECK_GZ-1,Math.floor((cz+cr-(bounds.minZ+2))/cellD))
    let broke=0
    for(let iz=minIz;iz<=maxIz;iz++){
      for(let ix=minIx;ix<=maxIx;ix++){
        const cellCX=bounds.minX+2+(ix+.5)*cellW
        const cellCZ=bounds.minZ+2+(iz+.5)*cellD
        if(Math.hypot(cellCX-cx,cellCZ-cz)>cr+Math.max(cellW,cellD)*.42)continue
        const ci=iz*DECK_GX+ix
        if(!brokenDeckCells[ci]){
          brokenDeckCells[ci]=1
          zeroTriSeg(islandDeck,ci)
          broke++
        }
      }
    }
    const tW=490/turfGX,tD=310/turfGZ,tX0=-555-245,tZ0=-1530-155
    const tMinX=Math.max(0,Math.floor((cx-cr-tX0)/tW)),tMaxX=Math.min(turfGX-1,Math.floor((cx+cr-tX0)/tW))
    const tMinZ=Math.max(0,Math.floor((cz-cr-tZ0)/tD)),tMaxZ=Math.min(turfGZ-1,Math.floor((cz+cr-tZ0)/tD))
    for(let tz=tMinZ;tz<=tMaxZ;tz++){
      for(let tx=tMinX;tx<=tMaxX;tx++){
        if(Math.hypot(tX0+(tx+.5)*tW-cx,tZ0+(tz+.5)*tD-cz)<=cr+tW*.45)zeroTriSeg(turf,tz*turfGX+tx)
      }
    }
    return broke
  }

  function damage(point,radius,amount,dirVec){
    if(!point)return 0
    if(point.x<rayMinX-radius||point.x>rayMaxX+radius||point.z<rayMinZ-radius||point.z>rayMaxZ+radius)return 0
    let hits=0
    const rad=Math.max(.8,radius)
    const dmgAmt=Math.max(12,amount>0?amount:radius*9)
    // 1. Damage modular grandstands, pit complex, control tower, timing tower, bridges, gantry & walls
    for(const b of solidBoxes){
      if(!b.intact)continue
      const cx=Math.max(b.minX,Math.min(point.x,b.maxX))
      const cy=Math.max(b.minY,Math.min(point.y,b.maxY))
      const cz=Math.max(b.minZ,Math.min(point.z,b.maxZ))
      const dSq=(point.x-cx)**2+(point.y-cy)**2+(point.z-cz)**2
      if(dSq>rad*rad)continue
      b.hp-=dmgAmt*(1-.4*(Math.sqrt(dSq)/rad))
      hits++
      if(b.hp<=0){
        b.intact=false
        if(b.mesh)b.mesh.visible=false
        spawnF1Debris((b.minX+b.maxX)*.5,(b.minY+b.maxY)*.5,(b.minZ+b.maxZ)*.5,b.maxX-b.minX,b.maxY-b.minY,b.maxZ-b.minZ,b.color,point,dirVec,5)
      }
    }
    // 2. Damage individual TecPro barrier & FIA catch fence segments
    let fenceUpdated=false
    for(const s of wallSegs){
      if(!s.intact||point.y>wallH+rad)continue
      const mx=(s.ax+s.bx)*.5,mz=(s.az+s.bz)*.5
      const dSq=(point.x-mx)**2+(point.z-mz)**2
      if(dSq>(rad+s.len*.5)**2)continue
      s.hp-=dmgAmt
      hits++
      if(s.hp<=0){
        s.intact=false
        zeroTriSeg(s.side<0?innerBarrier:outerBarrier,s.segIdx)
        zeroTriSeg(s.side<0?innerFence:outerFence,s.segIdx)
        for(const fp of fencePostRecords){
          if(fp.side===s.side&&Math.abs(fp.segIdx-s.segIdx)<=1){
            dummy.position.set(fp.x,-50,fp.z);dummy.scale.setScalar(0);dummy.updateMatrix()
            fencePosts.setMatrixAt(fp.idx,dummy.matrix)
            fenceUpdated=true
          }
        }
        spawnF1Debris(mx,1.2,mz,4.5,1.8,1.5,0xd82626,point,dirVec,3)
      }
    }
    if(fenceUpdated)fencePosts.instanceMatrix.needsUpdate=true
    // 3. Damage track segments & open peninsula/causeway holes
    if(point.y<10){
      for(let i=0;i<points.length;i++){
        if(brokenTrackSeg[i])continue
        const p=points[i]
        const dist=Math.hypot(point.x-p.x,point.z-p.z)
        if(dist>rad+5.5)continue
        trackSegHp[i]-=dmgAmt*(dist<rad?.95:.55)
        hits++
        if(trackSegHp[i]<=0){
          brokenTrackSeg[i]=1
          zeroTriSeg(asphaltMesh,i)
          zeroTriSeg(innerKerb,i)
          zeroTriSeg(outerKerb,i)
          zeroTriSeg(innerRunoff,i)
          zeroTriSeg(outerRunoff,i)
          craterDeckCells(p.x,p.z,Math.max(rad,9))
          spawnF1Debris(p.x,.4,p.z,10,1.2,10,0x272e38,point,dirVec,4)
        }
      }
      if(rad>=8&&dmgAmt>=45){
        hits+=craterDeckCells(point.x,point.z,rad*.75)
      }
      for(const cw of causewayParts){
        if(!cw.intact)continue
        const cx=Math.max(cw.minX,Math.min(point.x,cw.maxX)),cz=Math.max(cw.minZ,Math.min(point.z,cw.maxZ))
        if((point.x-cx)**2+(point.z-cz)**2<=rad*rad){
          cw.hp-=dmgAmt;hits++
          if(cw.hp<=0){
            cw.intact=false;cw.mesh.visible=false
            spawnF1Debris((cw.minX+cw.maxX)*.5,0,(cw.minZ+cw.maxZ)*.5,18,2,18,0x6d7582,point,dirVec,4)
          }
        }
      }
    }
    return hits
  }

  function reset(){
    clear()
    parkCarOnGrid()
    for(const b of solidBoxes){b.intact=true;b.hp=b.maxHp;if(b.mesh)b.mesh.visible=true}
    for(const s of wallSegs){s.intact=true;s.hp=s.maxHp}
    for(const cw of causewayParts){cw.intact=true;cw.hp=cw.maxHp;cw.mesh.visible=true}
    brokenTrackSeg.fill(0);trackSegHp.fill(120);brokenDeckCells.fill(0)
    restoreMeshIdx(innerBarrier,savedIdx.innerBarrier)
    restoreMeshIdx(outerBarrier,savedIdx.outerBarrier)
    restoreMeshIdx(innerFence,savedIdx.innerFence)
    restoreMeshIdx(outerFence,savedIdx.outerFence)
    restoreMeshIdx(asphaltMesh,savedIdx.asphaltMesh)
    restoreMeshIdx(innerKerb,savedIdx.innerKerb)
    restoreMeshIdx(outerKerb,savedIdx.outerKerb)
    restoreMeshIdx(innerRunoff,savedIdx.innerRunoff)
    restoreMeshIdx(outerRunoff,savedIdx.outerRunoff)
    restoreMeshIdx(islandDeck,savedIdx.islandDeck)
    restoreMeshIdx(turf,savedIdx.turf)
    for(const fp of fencePostRecords)fencePosts.setMatrixAt(fp.idx,fp.matrix)
    fencePosts.instanceMatrix.needsUpdate=true
    for(const bm of boardMeshes)bm.visible=true
    for(const c of f1Debris)root.remove(c.mesh)
    f1Debris.length=0
  }

  return {
    root,bounds,points,tangents,rights,checkpoints,length,
    playerCarRig,
    startGridPose,nearGrid,nearCar,startRace,startQualifying,requestPitStop,
    setLivery,selectTrack,setWetTrack,
    clear,reset,groundAt,update,ray,separate,damage,
    enterCar,exitCar,updateCar,toggleCameraMode,resetCarToTrack,parkCarOnGrid,
    get driving(){return driving},
    get camMode(){return camMode},
    get carState(){return carState},
    get active(){return race.active},
    get phase(){return race.phase},
    get lap(){return race.lap},
    get position(){return race.position},
    get bestLap(){return race.bestLap},
    get trackId(){return trackId},
    get liveryId(){return liveryId},
    get wetTrack(){return wetTrackOverride}
  }
}
