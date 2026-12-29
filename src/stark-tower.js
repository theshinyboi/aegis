import * as T from 'three'

const {PI,sin,cos}=Math

function makeCanvas(w,h){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}

function seeded(seed){
  let s=(seed>>>0)||1
  return ()=>{
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
}

// 1. High-detail architectural curtain-wall glass facade (albedo + emissive + roughness + bump)
function makeCurtainWallMaps(){
  const c=makeCanvas(512,512)
  const e=makeCanvas(512,512)
  const r=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!e||!r||!b)return {map:null,emissiveMap:null,roughnessMap:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const ectx=e.getContext('2d')
  const rctx=r.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(201205)

  // Deep reflective sapphire-steel glass base
  const bg=ctx.createLinearGradient(0,0,0,512)
  bg.addColorStop(0,'#17334e')
  bg.addColorStop(.5,'#11273d')
  bg.addColorStop(1,'#0d1f33')
  ctx.fillStyle=bg
  ctx.fillRect(0,0,512,512)

  ectx.fillStyle='#000000'
  ectx.fillRect(0,0,512,512)

  // Glossy glass baseline roughness (~0.09)
  rctx.fillStyle='#181818'
  rctx.fillRect(0,0,512,512)

  // Neutral recessed glass plane bump
  bctx.fillStyle='#686868'
  bctx.fillRect(0,0,512,512)

  const cols=8,rows=8
  const cw=512/cols,rh=512/rows

  for(let row=0;row<rows;row++){
    const y=row*rh
    const floorLit=rng()<.68
    const warmFloor=rng()<.58
    for(let col=0;col<cols;col++){
      const x=col*cw
      // Per-pane sky reflection gradient + interior depth
      const paneGrad=ctx.createLinearGradient(x,y+10,x+cw,y+rh-4)
      const tint=rng()*.14
      paneGrad.addColorStop(0,`rgba(98,162,216,${.22+tint})`)
      paneGrad.addColorStop(.45,`rgba(26,64,98,${.26+tint*.5})`)
      paneGrad.addColorStop(1,`rgba(12,28,46,${.35+tint*.4})`)
      ctx.fillStyle=paneGrad
      ctx.fillRect(x+4,y+14,cw-8,rh-18)

      // Subtle architectural Venetian blind / interior ceiling depth
      if(rng()<.52){
        const blindH=(rh-20)*(.22+rng()*.38)
        ctx.fillStyle='rgba(15,28,42,0.42)'
        ctx.fillRect(x+4,y+14,cw-8,blindH)
      }

      // Warm / cool lit interior office spaces
      if(floorLit&&rng()<.55){
        const lum=.28+rng()*.56
        const roomCol=warmFloor
          ?`rgba(255,214,152,${lum.toFixed(2)})`
          :`rgba(148,228,255,${(lum*.85).toFixed(2)})`
        const litGrad=ectx.createLinearGradient(x,y+16,x,y+rh-4)
        litGrad.addColorStop(0,roomCol)
        litGrad.addColorStop(.55,warmFloor?`rgba(218,165,104,${(lum*.65).toFixed(2)})`:`rgba(72,176,228,${(lum*.6).toFixed(2)})`)
        litGrad.addColorStop(1,'rgba(16,28,40,0.08)')
        ectx.fillStyle=litGrad
        ectx.fillRect(x+5,y+16,cw-10,rh-20)

        // Subtle interior ceiling fixture bar
        ectx.fillStyle=warmFloor?'rgba(255,244,218,0.85)':'rgba(210,248,255,0.82)'
        ectx.fillRect(x+10,y+18,cw-20,3)
      }
    }

    // Horizontal brushed-titanium spandrel floor-slab beam
    const spGrad=ctx.createLinearGradient(0,y,0,y+14)
    spGrad.addColorStop(0,'#8ea3b8')
    spGrad.addColorStop(.35,'#4f6378')
    spGrad.addColorStop(.82,'#263444')
    spGrad.addColorStop(1,'#18222e')
    ctx.fillStyle=spGrad
    ctx.fillRect(0,y,512,14)

    // Thin glowing cyan architectural seam on every 4th floor
    if(row%4===0){
      ectx.fillStyle='rgba(82,226,255,0.52)'
      ectx.fillRect(0,y+6,512,2)
    }

    // Spandrels are satin metallic (higher roughness, raised bump)
    rctx.fillStyle='#5c5c5c'
    rctx.fillRect(0,y,512,14)
    bctx.fillStyle='#d4d4d4'
    bctx.fillRect(0,y,512,13)
    bctx.fillStyle='#323232'
    bctx.fillRect(0,y+13,512,2)
  }

  // Vertical anodized structural mullions
  for(let col=0;col<=cols;col++){
    const x=col*cw
    ctx.fillStyle='#304052'
    ctx.fillRect(x-3,0,6,512)
    ctx.fillStyle='rgba(176,204,228,0.35)'
    ctx.fillRect(x-1,0,2,512)
    rctx.fillStyle='#646464'
    rctx.fillRect(x-3,0,6,512)
    bctx.fillStyle='#c4c4c4'
    bctx.fillRect(x-3,0,6,512)
  }

  const wrap=(canvas,srgb=false)=>{
    const tex=new T.CanvasTexture(canvas)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=4
    if(srgb)tex.colorSpace=T.SRGBColorSpace
    return tex
  }
  return {
    map:wrap(c,true),
    emissiveMap:wrap(e,true),
    roughnessMap:wrap(r,false),
    bumpMap:wrap(b,false)
  }
}

// 2. Brushed Aerospace Titanium Composite Cladding (albedo + bump)
function makeTitaniumMaps(){
  const c=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(88421)

  const g=ctx.createLinearGradient(0,0,512,512)
  g.addColorStop(0,'#b8c6d4')
  g.addColorStop(.5,'#98aaba')
  g.addColorStop(1,'#7d90a3')
  ctx.fillStyle=g
  ctx.fillRect(0,0,512,512)
  bctx.fillStyle='#969696'
  bctx.fillRect(0,0,512,512)

  // Panel tone variation (4x4 composite aluminum-titanium sheets)
  for(let r=0;r<4;r++){
    for(let k=0;k<4;k++){
      const v=(rng()-.5)*18
      ctx.fillStyle=v>=0?`rgba(255,255,255,${(v/240).toFixed(3)})`:`rgba(20,32,46,${(-v/220).toFixed(3)})`
      ctx.fillRect(k*128+2,r*128+2,124,124)
    }
  }

  // Fine horizontal brushed grain lines
  for(let i=0;i<420;i++){
    const y=rng()*512
    const a=.03+rng()*.055
    ctx.fillStyle=rng()>.5?`rgba(255,255,255,${a})`:`rgba(32,44,58,${a})`
    ctx.fillRect(0,y,512,1)
    bctx.fillStyle=rng()>.5?'rgba(175,175,175,0.22)':'rgba(120,120,120,0.22)'
    bctx.fillRect(0,y,512,1)
  }

  // Crisp architectural panel reveal seams & chamfer highlights
  ctx.strokeStyle='rgba(28,38,52,0.72)'
  ctx.lineWidth=2.5
  bctx.strokeStyle='#242424'
  bctx.lineWidth=3.5
  for(let p=0;p<=512;p+=128){
    ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke()
    bctx.beginPath();bctx.moveTo(p,0);bctx.lineTo(p,512);bctx.stroke()
    bctx.beginPath();bctx.moveTo(0,p);bctx.lineTo(512,p);bctx.stroke()
  }
  ctx.strokeStyle='rgba(240,248,255,0.34)'
  ctx.lineWidth=1.2
  for(let p=0;p<512;p+=128){
    ctx.beginPath();ctx.moveTo(p+2.5,0);ctx.lineTo(p+2.5,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p+2.5);ctx.lineTo(512,p+2.5);ctx.stroke()
  }

  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 3. Honed Calacatta Architectural Marble (Penthouse / Lobby / Plaza Deck)
function makeMarbleMaps(dark=false){
  const c=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(dark?77193:55129)

  ctx.fillStyle=dark?'#242c37':'#cfd8e2'
  ctx.fillRect(0,0,512,512)
  bctx.fillStyle='#8c8c8c'
  bctx.fillRect(0,0,512,512)

  // Large-format honed stone tiles (4x4 slabs)
  for(let r=0;r<4;r++){
    for(let k=0;k<4;k++){
      const d=(rng()-.5)*18
      ctx.fillStyle=d>=0?`rgba(255,255,255,${(d/240).toFixed(3)})`:`rgba(24,32,42,${(-d/200).toFixed(3)})`
      ctx.fillRect(k*128+1,r*128+1,126,126)
    }
  }

  // Natural marble veining strokes (richer architectural contrast in daylight)
  for(let v=0;v<52;v++){
    let x=rng()*512,y=rng()*512
    ctx.beginPath()
    ctx.moveTo(x,y)
    for(let s=0;s<6;s++){
      x+=(rng()-.35)*90
      y+=(rng()-.45)*70
      ctx.lineTo(x,y)
    }
    ctx.strokeStyle=dark
      ?`rgba(162,184,208,${(.08+rng()*.10).toFixed(3)})`
      :`rgba(88,102,120,${(.12+rng()*.14).toFixed(3)})`
    ctx.lineWidth=.9+rng()*2.8
    ctx.stroke()
  }

  // Precision mitered tile grout lines
  ctx.strokeStyle=dark?'rgba(10,14,20,0.72)':'rgba(76,88,104,0.56)'
  ctx.lineWidth=2.2
  bctx.strokeStyle='#343434'
  bctx.lineWidth=2.5
  for(let p=0;p<=512;p+=128){
    ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke()
    bctx.beginPath();bctx.moveTo(p,0);bctx.lineTo(p,512);bctx.stroke()
    bctx.beginPath();bctx.moveTo(0,p);bctx.lineTo(512,p);bctx.stroke()
  }

  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,4);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.repeat.set(4,4);bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 4. Aviation Steel Launch Pad Grating + Stark Runway Striping
function makeLaunchDeckMaps(){
  const c=makeCanvas(512,512)
  const b=makeCanvas(512,512)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')

  ctx.fillStyle='#242e3b'
  ctx.fillRect(0,0,512,512)
  bctx.fillStyle='#808080'
  bctx.fillRect(0,0,512,512)

  // Steel armor deck plating grid
  ctx.strokeStyle='rgba(12,16,22,0.75)'
  ctx.lineWidth=3
  bctx.strokeStyle='#222222'
  bctx.lineWidth=4
  for(let p=0;p<=512;p+=64){
    ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,512);ctx.stroke()
    ctx.beginPath();ctx.moveTo(0,p);ctx.lineTo(512,p);ctx.stroke()
    bctx.beginPath();bctx.moveTo(p,0);bctx.lineTo(p,512);bctx.stroke()
    bctx.beginPath();bctx.moveTo(0,p);bctx.lineTo(512,p);bctx.stroke()
  }

  // Non-slip center grip ribs
  for(let y=12;y<512;y+=16){
    ctx.fillStyle='rgba(148,176,204,0.16)'
    ctx.fillRect(148,y,216,4)
    bctx.fillStyle='#b8b8b8'
    bctx.fillRect(148,y,216,4)
  }

  // Subtle industrial amber warning edge borders
  ctx.fillStyle='rgba(235,168,54,0.78)'
  ctx.fillRect(24,0,10,512)
  ctx.fillRect(478,0,10,512)
  ctx.fillStyle='rgba(82,220,255,0.55)'
  ctx.fillRect(48,0,4,512)
  ctx.fillRect(460,0,4,512)

  // Center launch chevrons
  ctx.strokeStyle='rgba(236,192,98,0.68)'
  ctx.lineWidth=8
  for(let y=88;y<460;y+=128){
    ctx.beginPath()
    ctx.moveTo(206,y-22);ctx.lineTo(256,y+18);ctx.lineTo(306,y-22)
    ctx.stroke()
  }

  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 5. Architectural Louvered Mechanical Floor Texture
function makeLouverMaps(){
  const c=makeCanvas(256,256)
  const b=makeCanvas(256,256)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  ctx.fillStyle='#1d2734'
  ctx.fillRect(0,0,256,256)
  bctx.fillStyle='#404040'
  bctx.fillRect(0,0,256,256)
  for(let y=0;y<256;y+=10){
    ctx.fillStyle='#3b4c60'
    ctx.fillRect(0,y,256,4)
    ctx.fillStyle='#101822'
    ctx.fillRect(0,y+4,256,6)
    bctx.fillStyle='#dcdcdc'
    bctx.fillRect(0,y,256,4)
  }
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,1);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.repeat.set(4,1);bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 6. Warm Fluted Walnut Wood Panelling (Penthouse Bar & Lobby Wall)
function makeWalnutMaps(){
  const c=makeCanvas(256,256)
  const b=makeCanvas(256,256)
  if(!c||!b)return {map:null,bumpMap:null}
  const ctx=c.getContext('2d')
  const bctx=b.getContext('2d')
  const rng=seeded(33901)
  ctx.fillStyle='#5c3a23'
  ctx.fillRect(0,0,256,256)
  bctx.fillStyle='#808080'
  bctx.fillRect(0,0,256,256)
  for(let x=0;x<256;x+=12){
    const tone=(rng()-.5)*16
    ctx.fillStyle=tone>0?'rgba(155,105,68,0.35)':'rgba(42,24,12,0.35)'
    ctx.fillRect(x,0,9,256)
    ctx.fillStyle='rgba(22,12,6,0.72)'
    ctx.fillRect(x+9,0,3,256)
    bctx.fillStyle='#c8c8c8'
    bctx.fillRect(x,0,8,256)
    bctx.fillStyle='#242424'
    bctx.fillRect(x+9,0,3,256)
  }
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,1);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace
  const bumpMap=new T.CanvasTexture(b)
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.repeat.set(2,1);bumpMap.anisotropy=4
  return {map,bumpMap}
}

// 7. Crisp Illuminated "STARK" Architectural Typography Sign (alpha + emissive)
function makeStarkSignTexture(subtitle=false){
  const w=subtitle?1024:1024,h=subtitle?256:256
  const c=makeCanvas(w,h)
  if(!c)return null
  const ctx=c.getContext('2d')
  ctx.clearRect(0,0,w,h)

  ctx.textAlign='center'
  ctx.textBaseline='middle'
  if(subtitle){
    ctx.font='900 108px "Arial Black","Impact","Segoe UI",sans-serif'
    ctx.shadowColor='rgba(76,232,255,0.95)'
    ctx.shadowBlur=18
    ctx.fillStyle='#eafcff'
    ctx.fillText('S T A R K',w/2,98)
    ctx.shadowBlur=10
    ctx.font='700 34px "Segoe UI","Arial",sans-serif'
    ctx.fillStyle='#8cecff'
    ctx.fillText('I N D U S T R I E S',w/2,188)
  }else{
    ctx.font='900 158px "Arial Black","Impact","Segoe UI",sans-serif'
    // Crisp architectural glow halo
    ctx.shadowColor='rgba(64,224,255,0.95)'
    ctx.shadowBlur=28
    ctx.fillStyle='#f2feff'
    ctx.fillText('S T A R K',w/2,h/2+6)
    // Sharp metallic bevel stroke
    ctx.shadowBlur=0
    ctx.lineWidth=4
    ctx.strokeStyle='#7eeeff'
    ctx.strokeText('S T A R K',w/2,h/2+6)
  }
  const tex=new T.CanvasTexture(c)
  tex.anisotropy=4
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

// Build a sculpted chamfered octagonal tower prism (vertical extrusion along Y, UV-mapped cleanly per face!)
function makeChamferedTowerGeometry(w,h,d,chamfer=3.6,uvScaleX=1/16,uvScaleY=1/24){
  const hw=w*.5,hd=d*.5,ch=Math.min(chamfer,hw*.35,hd*.35)
  const pts=[
    [-hw+ch,-hd],[hw-ch,-hd],
    [hw,-hd+ch],[hw,hd-ch],
    [hw-ch,hd],[-hw+ch,hd],
    [-hw,hd-ch],[-hw,-hd+ch]
  ]
  const pos=[],norm=[],uv=[],idx=[]
  let v=0
  // Vertical faceted side walls (each side cleanly UV-tiled in world metres!)
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    const [x1,z1]=pts[(i+1)%pts.length]
    const dx=x1-x0,dz=z1-z0
    const len=Math.hypot(dx,dz)
    const nx=dz/len,nz=-dx/len // outward normal in XZ
    const uMax=len*uvScaleX
    const vMax=h*uvScaleY
    pos.push(
      x0,0,z0, x1,0,z1, x1,h,z1, x0,h,z0
    )
    for(let k=0;k<4;k++)norm.push(nx,0,nz)
    uv.push(0,0, uMax,0, uMax,vMax, 0,vMax)
    idx.push(v,v+2,v+1, v,v+3,v+2)
    v+=4
  }
  // Top roof cap (normal +Y, CCW from above)
  const topCenter=v
  pos.push(0,h,0);norm.push(0,1,0);uv.push(.5,.5);v++
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    pos.push(x0,h,z0);norm.push(0,1,0);uv.push(x0*uvScaleX+.5,z0*uvScaleX+.5)
    const cur=v+i,nxt=v+((i+1)%pts.length)
    idx.push(topCenter,nxt,cur)
  }
  v+=pts.length
  // Bottom soffit cap (normal -Y, CCW from below so roof overhangs & slabs are solid underneath!)
  const botCenter=v
  pos.push(0,0,0);norm.push(0,-1,0);uv.push(.5,.5);v++
  for(let i=0;i<pts.length;i++){
    const [x0,z0]=pts[i]
    pos.push(x0,0,z0);norm.push(0,-1,0);uv.push(x0*uvScaleX+.5,z0*uvScaleX+.5)
    const cur=v+i,nxt=v+((i+1)%pts.length)
    idx.push(botCenter,cur,nxt)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  return geo
}

// Sculpted cantilevered STARK architectural sign assembly (3D truss frame + backlit glowing typography)
function buildArchitecturalStarkSign(signTex,frameMat,strutMat,glowBarMat){
  const g=new T.Group()
  g.name='STARK Architectural Sign'

  // Structural horizontal steel mounting spine & diagonal truss brackets
  const spineTop=new T.Mesh(new T.BoxGeometry(22.6,.48,.48),frameMat)
  spineTop.position.set(0,2.2,-.55)
  const spineBot=new T.Mesh(new T.BoxGeometry(22.6,.48,.48),frameMat)
  spineBot.position.set(0,-2.2,-.55)
  const backingPlate=new T.Mesh(new T.BoxGeometry(21.8,4.6,.18),frameMat)
  backingPlate.position.set(0,0,-.32)
  g.add(spineTop,spineBot,backingPlate)

  for(let x=-9.5;x<=9.5;x+=3.8){
    const post=new T.Mesh(new T.BoxGeometry(.34,5.0,.92),strutMat)
    post.position.set(x,0,-.62)
    g.add(post)
  }

  // Luminous upper & lower architectural accent rails
  const railTop=new T.Mesh(new T.BoxGeometry(22.0,.14,.18),glowBarMat)
  railTop.position.set(0,2.46,-.16)
  const railBot=new T.Mesh(new T.BoxGeometry(22.0,.14,.18),glowBarMat)
  railBot.position.set(0,-2.46,-.16)
  g.add(railTop,railBot)

  // Crisp backlit STARK architectural typography plane (front + subtle emissive halo)
  const letterMat=new T.MeshStandardMaterial({
    map:signTex||null,
    emissiveMap:signTex||null,
    color:0xffffff,
    emissive:new T.Color(0x6cf2ff),
    emissiveIntensity:2.8,
    transparent:true,
    alphaTest:.08,
    roughness:.18,
    metalness:.35
  })
  const face=new T.Mesh(new T.PlaneGeometry(21.6,5.4),letterMat)
  face.position.set(0,0,.04)
  g.add(face)
  return g
}

export function buildStarkTower({phX=52,phY=188,hangarY=146,phZ=0,statue=null}={}){
  const tower=new T.Group()
  tower.name='Stark Tower'
  tower.position.set(phX,0,phZ)

  // Build crisp procedural PBR texture suite once
  const curtain=makeCurtainWallMaps()
  const titanium=makeTitaniumMaps()
  const marbleLightMaps=makeMarbleMaps(false)
  const marbleDarkMaps=makeMarbleMaps(true)
  const deckMaps=makeLaunchDeckMaps()
  const louverMaps=makeLouverMaps()
  const walnutMaps=makeWalnutMaps()
  const signTex=makeStarkSignTexture(false)
  const lobbySignTex=makeStarkSignTexture(true)

  // Rich PBR architectural materials
  const glassCurtainMat=new T.MeshPhysicalMaterial({
    map:curtain.map,
    emissiveMap:curtain.emissiveMap,
    emissive:new T.Color(0xffffff),
    emissiveIntensity:.84,
    roughnessMap:curtain.roughnessMap,
    bumpMap:curtain.bumpMap,
    bumpScale:.22,
    color:0xd8ecff,
    metalness:.46,
    roughness:.88,
    clearcoat:.95,
    clearcoatRoughness:.07
  })
  const titaniumLightMat=new T.MeshStandardMaterial({
    map:titanium.map,
    bumpMap:titanium.bumpMap,
    bumpScale:.08,
    color:0xc8d6e4,
    metalness:.86,
    roughness:.24
  })
  const titaniumDarkMat=new T.MeshStandardMaterial({
    map:titanium.map,
    bumpMap:titanium.bumpMap,
    bumpScale:.08,
    color:0x394758,
    metalness:.82,
    roughness:.32
  })
  const louverMat=new T.MeshStandardMaterial({
    map:louverMaps.map,
    bumpMap:louverMaps.bumpMap,
    bumpScale:.16,
    color:0x66788c,
    metalness:.72,
    roughness:.44
  })
  const marbleLightMat=new T.MeshStandardMaterial({
    map:marbleLightMaps.map,
    bumpMap:marbleLightMaps.bumpMap,
    bumpScale:.06,
    color:0xd2dce6,
    metalness:.12,
    roughness:.28
  })
  const marbleDarkMat=new T.MeshStandardMaterial({
    map:marbleDarkMaps.map,
    bumpMap:marbleDarkMaps.bumpMap,
    bumpScale:.06,
    color:0x627080,
    metalness:.18,
    roughness:.28
  })
  const launchDeckMat=new T.MeshStandardMaterial({
    map:deckMaps.map,
    bumpMap:deckMaps.bumpMap,
    bumpScale:.12,
    color:0xc4d0dc,
    metalness:.74,
    roughness:.36
  })
  const runwayRibMat=new T.MeshStandardMaterial({color:0x141d2b,metalness:.76,roughness:.36})
  const walnutMat=new T.MeshStandardMaterial({
    map:walnutMaps.map,
    bumpMap:walnutMaps.bumpMap,
    bumpScale:.10,
    color:0xc89a74,
    metalness:.08,
    roughness:.46
  })
  const glassAtriumMat=new T.MeshPhysicalMaterial({
    color:0x78c8ee,
    metalness:.18,
    roughness:.06,
    transparent:true,
    opacity:.30,
    clearcoat:1.0,
    clearcoatRoughness:.04
  })
  const waterPoolMat=new T.MeshPhysicalMaterial({
    color:0x1b7ca8,
    metalness:.12,
    roughness:.05,
    clearcoat:1.0,
    clearcoatRoughness:.03
  })
  const leatherMat=new T.MeshStandardMaterial({color:0x212730,metalness:.06,roughness:.58})
  const foliageMat=new T.MeshStandardMaterial({color:0x2b5d3b,metalness:.04,roughness:.76})
  const cyanGlow=new T.MeshStandardMaterial({color:0x9ef8ff,emissive:0x36dcff,emissiveIntensity:3.0})
  const warmGlow=new T.MeshStandardMaterial({color:0xffe4b8,emissive:0xffad42,emissiveIntensity:2.3})
  const redBeaconMat=new T.MeshStandardMaterial({color:0xff4438,emissive:0xff281c,emissiveIntensity:3.4})

  const structParts=[]
  const addBox=(w,h,d,x,y,z,mat,{solid=false,castShadow=false,name=''}={})=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
    m.position.set(x,y,z)
    if(name)m.name=name
    m.receiveShadow=true
    m.castShadow=castShadow
    tower.add(m)
    if(solid){
      structParts.push({
        minX:phX+x-w*.5,maxX:phX+x+w*.5,
        minY:y-h*.5,maxY:y+h*.5,
        minZ:phZ+z-d*.5,maxZ:phZ+z+d*.5
      })
    }
    return m
  }

  // =========================================================================
  // 1. WATERFRONT EAST RIVER PLAZA ISLAND & SEAWALL (y = -6.5 -> 1.2)
  // =========================================================================
  const podiumGeo=makeChamferedTowerGeometry(84,7.6,84,6.4,1/16,1/8)
  const podiumMesh=new T.Mesh(podiumGeo,marbleDarkMat)
  podiumMesh.position.y=-6.45
  podiumMesh.receiveShadow=true
  podiumMesh.name='Stark Island Seawall'
  tower.add(podiumMesh)

  const plazaDeckGeo=makeChamferedTowerGeometry(81.6,.28,81.6,5.8,1/14,1/8)
  const plazaDeck=new T.Mesh(plazaDeckGeo,marbleLightMat)
  plazaDeck.position.y=1.02
  plazaDeck.receiveShadow=true
  plazaDeck.name='Stark Plaza Marble Deck'
  tower.add(plazaDeck)

  // Glowing waterfront perimeter coping & titanium promenade curb
  for(const s of [-1,1]){
    addBox(70,.36,.92,0,1.22,s*40.4,titaniumLightMat)
    addBox(69.2,.14,.24,0,1.42,s*40.4,cyanGlow)
    addBox(.92,.36,70,s*40.4,1.22,0,titaniumLightMat)
    addBox(.24,.14,69.2,s*40.4,1.42,0,cyanGlow)
  }

  // Twin flanking architectural reflecting pools, stone planters & sculpted hedges
  for(const sx of [-29.5,29.5]){
    addBox(10.6,.32,27.5,sx,1.22,16.5,marbleDarkMat)
    addBox(9.5,.18,26.2,sx,1.34,16.5,waterPoolMat)
    addBox(9.8,.12,.22,sx,1.42,29.8,cyanGlow)
    addBox(9.8,.12,.22,sx,1.42,3.2,cyanGlow)
    // Landscaped planter beds with clipped evergreen boxwood hedges
    addBox(3.4,.82,13.5,sx+(sx>0?-7.8:7.8),1.62,24.5,marbleDarkMat)
    addBox(2.6,.92,12.4,sx+(sx>0?-7.8:7.8),2.34,24.5,foliageMat)
    addBox(2.9,.14,12.6,sx+(sx>0?-7.8:7.8),2.02,24.5,warmGlow)
  }

  // Grand South Entrance Promenade Carpet & Illuminated Approach Wayfinding
  addBox(15.2,.10,21.5,0,1.26,28.8,marbleDarkMat)
  for(const sx of [-7.3,7.3]){
    addBox(.28,.12,21.0,sx,1.30,28.8,cyanGlow)
    for(let bz=21.5;bz<=37.5;bz+=4){
      addBox(.38,1.15,.38,sx+(sx>0?.8:-.8),1.78,bz,titaniumDarkMat)
      addBox(.40,.22,.40,sx+(sx>0?.8:-.8),2.28,bz,cyanGlow)
    }
  }

  // =========================================================================
  // 2. WALK-IN DOUBLE-HEIGHT PLAZA LOBBY (y = 1.2 -> 16.2)
  // =========================================================================
  addBox(44,15.0,.6,0,8.7,-19.6,glassAtriumMat,{solid:true,name:'Lobby North Glass'})
  addBox(.6,15.0,39.2,-22.0,8.7,0,glassAtriumMat,{solid:true,name:'Lobby West Glass'})
  addBox(.6,15.0,39.2,22.0,8.7,0,glassAtriumMat,{solid:true,name:'Lobby East Glass'})
  addBox(14.8,15.0,.6,-14.6,8.7,19.6,glassAtriumMat,{solid:true,name:'Lobby South West Glass'})
  addBox(14.8,15.0,.6,14.6,8.7,19.6,glassAtriumMat,{solid:true,name:'Lobby South East Glass'})

  for(let mx=-20;mx<=20;mx+=5){
    addBox(.40,15.0,.76,mx,8.7,-19.6,titaniumLightMat)
    if(Math.abs(mx)>=7.5)addBox(.40,15.0,.76,mx,8.7,19.6,titaniumLightMat)
  }
  for(let mz=-15;mz<=15;mz+=6){
    addBox(.76,15.0,.40,-22.0,8.7,mz,titaniumLightMat)
    addBox(.76,15.0,.40,22.0,8.7,mz,titaniumLightMat)
  }

  // Grand Cantilevered Titanium Entrance Canopy + Backlit "STARK INDUSTRIES" Frieze
  addBox(16.6,3.1,1.25,0,14.6,19.8,titaniumDarkMat,{name:'Lobby Portal Header'})
  addBox(18.6,.58,7.8,0,11.9,23.5,titaniumLightMat,{castShadow:true,name:'Lobby Entrance Canopy'})
  addBox(17.8,.24,6.8,0,11.55,23.5,glassAtriumMat)
  addBox(18.6,.16,.24,0,11.9,27.4,cyanGlow)
  if(lobbySignTex){
    const friezeMat=new T.MeshStandardMaterial({
      map:lobbySignTex,emissiveMap:lobbySignTex,color:0xffffff,
      emissive:new T.Color(0x66e8ff),emissiveIntensity:2.2,
      transparent:true,alphaTest:.08,roughness:.2
    })
    const frieze=new T.Mesh(new T.PlaneGeometry(13.4,3.35),friezeMat)
    frieze.position.set(0,14.2,20.5)
    tower.add(frieze)
  }

  // Coffered Lobby Ceiling + Warm & Cyan Linear Architectural Baffles
  addBox(44.4,.95,40.0,0,16.2,0,marbleDarkMat,{solid:true,name:'Lobby Ceiling'})
  for(let cz=-14;cz<=14;cz+=7){
    addBox(37.5,.34,.72,0,15.5,cz,titaniumDarkMat)
    addBox(36.0,.12,.24,0,15.32,cz,cz===0?cyanGlow:warmGlow)
  }

  // 8 Fluted Titanium Lobby Columns
  for(const cx of [-16.6,-7.6,7.6,16.6]){
    for(const cz of [-15.2,15.2]){
      const colMesh=new T.Mesh(new T.CylinderGeometry(.68,.78,14.6,12),titaniumLightMat)
      colMesh.position.set(cx,8.5,cz)
      tower.add(colMesh)
      addBox(1.8,.44,1.8,cx,1.42,cz,marbleDarkMat)
      const cap=new T.Mesh(new T.TorusGeometry(.76,.09,8,16),cyanGlow)
      cap.rotation.x=PI/2;cap.position.set(cx,15.1,cz)
      tower.add(cap)
    }
  }

  // Central Arc-Reactor Lobby Floor Medallion
  const lobbyFloorBase=new T.Mesh(new T.CylinderGeometry(4.4,4.8,.12,32),marbleDarkMat)
  lobbyFloorBase.position.set(0,1.26,3.4)
  const lobbyRingOuter=new T.Mesh(new T.RingGeometry(3.65,4.35,32),cyanGlow)
  lobbyRingOuter.rotation.x=-PI/2;lobbyRingOuter.position.set(0,1.34,3.4)
  const lobbyRingInner=new T.Mesh(new T.RingGeometry(1.70,2.12,24),warmGlow)
  lobbyRingInner.rotation.x=-PI/2;lobbyRingInner.position.set(0,1.34,3.4)
  tower.add(lobbyFloorBase,lobbyRingOuter,lobbyRingInner)

  // Sculptural Stark Reception Desk + Fluted Walnut Feature Back Wall
  addBox(11.6,1.18,2.5,0,1.82,-8.0,marbleLightMat)
  addBox(11.2,.16,2.7,0,2.44,-8.0,marbleDarkMat)
  addBox(11.0,.18,.22,0,1.35,-6.68,cyanGlow)
  addBox(16.0,9.4,.45,0,6.2,-18.6,walnutMat)
  addBox(16.4,.22,.52,0,10.95,-18.55,warmGlow)
  if(lobbySignTex){
    const wallLogo=new T.Mesh(new T.PlaneGeometry(10.8,2.7),new T.MeshStandardMaterial({
      map:lobbySignTex,emissiveMap:lobbySignTex,color:0xffffff,
      emissive:new T.Color(0x5eeeff),emissiveIntensity:2.0,transparent:true,alphaTest:.08
    }))
    wallLogo.position.set(0,6.8,-18.32)
    tower.add(wallLogo)
  }

  // Lobby Designer Lounge Pods & Illuminated Tech Display Vitrines
  for(const sx of [-13.4,13.4]){
    addBox(5.4,.78,1.85,sx,1.62,6.8,leatherMat)
    addBox(5.4,.78,1.85,sx,1.62,-1.6,leatherMat)
    addBox(3.6,.44,1.75,sx,1.45,2.6,glassAtriumMat)
    addBox(2.4,.62,2.4,sx,1.52,-12.4,titaniumDarkMat)
    addBox(2.0,3.1,2.0,sx,3.38,-12.4,glassAtriumMat)
    addBox(2.25,.28,2.25,sx,5.02,-12.4,titaniumLightMat)
    const vitrineCore=new T.Mesh(new T.OctahedronGeometry(.54,1),cyanGlow)
    vitrineCore.position.set(sx,3.25,-12.4)
    tower.add(vitrineCore)
  }

  // =========================================================================
  // 3. PANORAMIC GLASS ELEVATOR CORE (L 1.2m <-> HG 146m <-> PH 188m <-> B1 -42m)
  // =========================================================================
  const elevX=-15.5,elevZ=-11.5
  const shaftH=phY+6
  addBox(4.0,shaftH,4.0,elevX,shaftH*.5+1,elevZ,glassAtriumMat,{name:'Glass Elevator Shaft'})
  for(const ex of [-2.0,2.0])for(const ez of [-2.0,2.0]){
    addBox(.36,shaftH,.36,elevX+ex,shaftH*.5+1,elevZ+ez,titaniumLightMat)
  }
  addBox(.16,shaftH-2,.16,elevX,shaftH*.5+1,elevZ-1.85,cyanGlow)
  const elevCab=new T.Group()
  elevCab.position.set(elevX,phY+1.8,elevZ)
  const cabFloor=new T.Mesh(new T.BoxGeometry(3.2,.24,3.2),titaniumDarkMat)
  cabFloor.position.y=-1.6
  const cabRoof=new T.Mesh(new T.BoxGeometry(3.2,.24,3.2),titaniumLightMat)
  cabRoof.position.y=1.6
  const cabRing=new T.Mesh(new T.BoxGeometry(3.3,.14,3.3),cyanGlow)
  cabRing.position.y=1.42
  elevCab.add(cabFloor,cabRoof,cabRing)
  tower.add(elevCab)
  // Glowing terminal portals at Lobby, Launch Hangar (146m), & Penthouse (188m)
  addBox(4.2,.26,.32,elevX,4.9,elevZ+2.12,cyanGlow)
  addBox(4.2,.26,.32,elevX,hangarY+3.8,elevZ+2.12,cyanGlow)
  addBox(4.2,.26,.32,elevX,phY+3.8,elevZ+2.12,cyanGlow)

  // =========================================================================
  // 4. ENLARGED FACETED GLASS SHAFT + ENCLOSED LAUNCH HANGAR FLOOR (y = 16 -> 188)
  // =========================================================================
  // Tier 1 (y = 16.2 -> 86): Chamfered 50m x 46m sapphire curtain-wall shaft
  const tier1Geo=makeChamferedTowerGeometry(50,69.8,46,5.8,1/16,1/24)
  const tier1=new T.Mesh(tier1Geo,glassCurtainMat)
  tier1.position.set(0,16.2,-1.0)
  tier1.castShadow=true;tier1.receiveShadow=true
  tier1.name='Stark Tower Shaft Tier 1'
  tower.add(tier1)
  structParts.push({minX:phX-25,maxX:phX+25,minY:16.2,maxY:86,minZ:phZ-24,maxZ:phZ+22})

  // Recessed Mechanical Louver Floor Band at y = 86 -> 91
  const mech1Geo=makeChamferedTowerGeometry(47,5.2,43,5.2,1/14,1/4)
  const mech1=new T.Mesh(mech1Geo,louverMat)
  mech1.position.set(0,86,-1.2)
  tower.add(mech1)
  const collar1Geo=makeChamferedTowerGeometry(50.4,.95,46.4,5.8,1/16,1/4)
  const collar1=new T.Mesh(collar1Geo,titaniumLightMat)
  collar1.position.set(0,85.5,-1.0)
  tower.add(collar1)

  // Tier 2 (y = 91 -> 145.4): Chamfered 46m x 42m mid-shaft leading cleanly into Launch Hangar
  const tier2Geo=makeChamferedTowerGeometry(46,54.4,42,5.2,1/16,1/24)
  const tier2=new T.Mesh(tier2Geo,glassCurtainMat)
  tier2.position.set(0,91,-1.4)
  tier2.castShadow=true;tier2.receiveShadow=true
  tier2.name='Stark Tower Shaft Tier 2'
  tower.add(tier2)
  structParts.push({minX:phX-23,maxX:phX+23,minY:91,maxY:145.4,minZ:phZ-22.4,maxZ:phZ+19.6})

  // =========================================================================
  // 4B. ENCLOSED STARK TOWER LAUNCH HANGAR FLOOR (y = 146 -> 162.4)
  // Widened to 50m x 52m housing the full B1 Garage-style Launch Pad Tunnel
  // with ONLY the flush South Exit Portal visible externally.
  // =========================================================================
  const hgFloorSlab=new T.Mesh(makeChamferedTowerGeometry(50.0,1.2,52.0,5.6,1/14,1/4),titaniumDarkMat)
  hgFloorSlab.position.set(0,hangarY-1.2,0)
  hgFloorSlab.castShadow=true;hgFloorSlab.receiveShadow=true
  hgFloorSlab.name='Launch Hangar Structural Deck'
  tower.add(hgFloorSlab)
  structParts.push({minX:phX-25.0,maxX:phX+25.0,minY:hangarY-1.2,maxY:hangarY,minZ:phZ-26.0,maxZ:phZ+26.0})

  // Interior Hangar Floor Slabs flanking the Launch Pad Tunnel
  addBox(18.0,.14,49.0,-15.5,hangarY-.05,0,marbleDarkMat)
  addBox(18.0,.14,49.0,15.5,hangarY-.05,0,marbleDarkMat)
  addBox(13.0,.12,8.0,0,hangarY-.04,-21.2,marbleDarkMat)

  // Hangar Perimeter Curtain-Wall Enclosure & South Launch Portal Wings (open x in [-6.5, +6.5], y=146..156.5)
  const hgH=16.0
  const hgMidY=hangarY+hgH*.5
  addBox(48.4,hgH,.75,0,hgMidY,-25.2,glassCurtainMat,{solid:true,name:'Hangar North Wall'})
  addBox(.75,hgH,50.8,-24.2,hgMidY,0,glassCurtainMat,{solid:true,name:'Hangar West Wall'})
  addBox(.75,hgH,50.8,24.2,hgMidY,0,glassCurtainMat,{solid:true,name:'Hangar East Wall'})
  addBox(17.8,hgH,.85,-15.4,hgMidY,25.2,glassCurtainMat,{solid:true,name:'Hangar South West Wing'})
  addBox(17.8,hgH,.85,15.4,hgMidY,25.2,glassCurtainMat,{solid:true,name:'Hangar South East Wing'})
  // Solid South Upper Lintel above Launch Portal (leaves y=146..156.5 open!)
  addBox(13.6,5.6,.95,0,hangarY+13.4,25.2,titaniumDarkMat,{solid:true,name:'Hangar South Portal Header'})

  // Hangar Structural Ceiling Plate (y = 161.6 -> 163.0) supporting Tier 3
  const hgCeilSlab=new T.Mesh(makeChamferedTowerGeometry(50.0,1.4,52.0,5.6,1/14,1/4),titaniumLightMat)
  hgCeilSlab.position.set(0,hangarY+15.6,0)
  hgCeilSlab.castShadow=true;hgCeilSlab.receiveShadow=true
  tower.add(hgCeilSlab)
  structParts.push({minX:phX-25.0,maxX:phX+25.0,minY:hangarY+15.6,maxY:hangarY+17.0,minZ:phZ-26.0,maxZ:phZ+26.0})

  // Flush Exterior South Launch Exit Portal Mouth (beveled titanium cowl & perimeter rim lights only)
  addBox(15.2,.85,1.8,0,hangarY+10.85,25.7,titaniumLightMat,{name:'Launch Exit Portal Top Cowl'})
  addBox(15.0,.42,1.6,0,hangarY-.12,25.8,titaniumDarkMat,{name:'Launch Exit Portal Sill'})
  for(const sx of [-7.1,7.1]){
    addBox(.85,11.2,1.8,sx,hangarY+5.4,25.7,titaniumLightMat)
    addBox(.18,10.2,.24,sx-Math.sign(sx)*.48,hangarY+5.3,26.5,sx<0?cyanGlow:warmGlow)
  }
  addBox(13.4,.22,.22,0,hangarY+10.35,26.55,cyanGlow)
  addBox(12.4,.08,.35,0,hangarY+.10,26.45,warmGlow)

  // GARAGE-STYLE LAUNCH PAD TUNNEL inside the Launch Hangar (z = -18.5 -> +25.5, length 44m)
  // Full enclosed steel rib-bay tunnel with diagonal truss braces, side beacons, brushed guide rails & chevrons
  const hgPadLen=44.0,hgPadCenterZ=3.5
  const hgPadStartZ=hgPadCenterZ-hgPadLen*.5
  addBox(11.6,.42,hgPadLen+.6,0,hangarY-.04,hgPadCenterZ,launchDeckMat,{name:'Hangar Launch Pad Tunnel Deck'})
  addBox(12.4,.56,hgPadLen+.6,0,hangarY+10.95,hgPadCenterZ,runwayRibMat,{name:'Hangar Launch Pad Tunnel Roof'})
  for(const sx of [-5.88,5.88]){
    addBox(.45,10.6,hgPadLen+.6,sx,hangarY+5.3,hgPadCenterZ,runwayRibMat)
  }
  for(const sx of [-2.45,2.45]){
    addBox(.24,.06,hgPadLen,sx,hangarY+.19,hgPadCenterZ,titaniumLightMat)
    addBox(.18,.04,hgPadLen-.4,sx*.52,hangarY+.20,hgPadCenterZ,sx<0?cyanGlow:warmGlow)
  }
  // Modular structural rib bays, diagonal truss braces, vertical cyan/amber beacons, and illuminated chevrons
  const baySpacing=4.4
  const bayCount=Math.round(hgPadLen/baySpacing)
  for(let i=0;i<bayCount;i++){
    const tz=hgPadStartZ+(i+.5)*baySpacing
    addBox(11.6,.44,.34,0,hangarY+10.55,tz,titaniumDarkMat)
    addBox(2.8,.09,.26,0,hangarY+10.28,tz,i%2===0?cyanGlow:warmGlow)
    for(const sx of [-1,1]){
      addBox(.42,10.4,.34,sx*5.48,hangarY+5.2,tz,titaniumDarkMat)
      const diag=new T.Mesh(new T.BoxGeometry(.22,5.6,.22),titaniumLightMat)
      diag.position.set(sx*5.36,hangarY+5.4,tz+(i%2===0?.9:-.9))
      diag.rotation.x=i%2===0?.55:-.55
      tower.add(diag)
      addBox(.09,1.8,.18,sx*5.22,hangarY+4.8,tz,sx<0?cyanGlow:warmGlow)
    }
    addBox(2.1,.035,.28,0,hangarY+.20,tz,i>=bayCount-3?warmGlow:cyanGlow)
  }
  // Subtle interior tunnel glow wall at entry side so players immediately spot the launch bay
  addBox(12.2,.68,1.1,0,hangarY+10.6,hgPadStartZ,titaniumDarkMat)
  addBox(11.6,.08,.75,0,hangarY+.18,hgPadStartZ+1.2,warmGlow)

  // 4 Interior Hangar Suit Showcase Pedestals framing the wider Launch Pad Tunnel (armors face INWARD ±PI/2)
  const towerHangarPods=[]
  const hangarBayPositions=[
    {x:-18.2,z:-3.5,ry:PI/2,suitIdx:0},
    {x:-18.2,z:8.5,ry:PI/2,suitIdx:27},
    {x:18.2,z:-3.5,ry:-PI/2,suitIdx:30},
    {x:18.2,z:8.5,ry:-PI/2,suitIdx:35}
  ]
  for(const hb of hangarBayPositions){
    const plinth=new T.Mesh(new T.CylinderGeometry(1.45,1.65,.24,20),titaniumDarkMat)
    plinth.position.set(hb.x,hangarY+.12,hb.z)
    const ring=new T.Mesh(new T.TorusGeometry(1.38,.055,8,24),cyanGlow)
    ring.rotation.x=PI/2;ring.position.set(hb.x,hangarY+.25,hb.z)
    const mount=new T.Group()
    mount.position.set(hb.x,hangarY+.24,hb.z)
    mount.rotation.y=hb.ry
    tower.add(plinth,ring,mount)
    towerHangarPods.push({mount,suitIdx:hb.suitIdx,populated:false})
  }
  function populateHangarArmors(getStatue){
    if(typeof getStatue!=='function')return 0
    let count=0
    for(const pod of towerHangarPods){
      if(pod.populated)continue
      const st=getStatue(pod.suitIdx)
      if(!st)continue
      // Wrap in sub-holder rotated PI because hero/statue rigs face -Z while pod mount faces inward (+Z local)
      const holder=new T.Group()
      holder.rotation.y=PI
      holder.add(st)
      pod.mount.add(holder)
      pod.populated=true
      count++
    }
    return count
  }
  if(typeof statue==='function')populateHangarArmors(statue)

  // Tier 3 (y = 162.8 -> 187.4): Tapered upper 40m x 35m shaft supporting the Penthouse
  const tier3Geo=makeChamferedTowerGeometry(40,24.6,35,4.8,1/16,1/22)
  const tier3=new T.Mesh(tier3Geo,glassCurtainMat)
  tier3.position.set(0,162.8,-2.2)
  tier3.castShadow=true;tier3.receiveShadow=true
  tier3.name='Stark Tower Shaft Tier 3'
  tower.add(tier3)
  structParts.push({minX:phX-20,maxX:phX+20,minY:162.8,maxY:187.4,minZ:phZ-19.7,maxZ:phZ+15.3})

  // Sculpted Brushed-Titanium Exterior Exoskeleton Spine Blades & Glowing Accent Channels
  for(const [fx,fy,fz,fw,fh,fd,rz] of [
    [24.6,102,-6.5,3.8,170,11.0,.036],
    [-24.2,102,-6.5,3.2,170,10.2,-.034],
    [21.0,52,14.8,2.0,68,3.8,.018],
    [-21.0,52,14.8,2.0,68,3.8,-.018],
    [19.4,118,13.6,1.7,52,3.2,.016],
    [-19.4,118,13.6,1.7,52,3.2,-.016],
    [16.8,174,10.8,1.5,24,3.0,.015],
    [-16.8,174,10.8,1.5,24,3.0,-.015]
  ]){
    const fin=new T.Mesh(new T.BoxGeometry(fw,fh,fd),titaniumLightMat)
    fin.position.set(fx,fy,fz);fin.rotation.z=rz
    fin.castShadow=true;fin.receiveShadow=true
    tower.add(fin)
  }
  for(const sx of [-1,1]){
    addBox(.32,68,.36,sx*20.0,52,21.8,cyanGlow)
    addBox(.30,52,.36,sx*18.2,118,19.4,cyanGlow)
    addBox(.30,24,.36,sx*15.2,174,14.6,cyanGlow)
  }

  // =========================================================================
  // 5. STARK PENTHOUSE ATRIUM, CANTILEVERED BALCONY & CROWN (phY=188 -> 332m)
  // =========================================================================
  const phSlabGeo=makeChamferedTowerGeometry(52.0,1.6,42.0,5.2,1/12,1/4)
  const phSlab=new T.Mesh(phSlabGeo,titaniumDarkMat)
  phSlab.position.set(0,phY-1.6,0)
  phSlab.castShadow=true;phSlab.receiveShadow=true
  tower.add(phSlab)
  structParts.push({minX:phX-26.0,maxX:phX+26.0,minY:phY-1.6,maxY:phY,minZ:phZ-21.0,maxZ:phZ+21.0})

  const phFloorGeo=makeChamferedTowerGeometry(50.2,.12,40.2,4.8,1/10,1/4)
  const phFloor=new T.Mesh(phFloorGeo,marbleLightMat)
  phFloor.position.set(0,phY-.08,0)
  phFloor.receiveShadow=true
  tower.add(phFloor)

  addBox(8.4,.04,17.2,0,phY+.05,4.0,marbleDarkMat)
  addBox(42.4,.04,.7,0,phY+.05,-15.8,marbleDarkMat)
  addBox(.7,.04,31.0,-20.6,phY+.05,0,marbleDarkMat)
  addBox(.7,.04,31.0,20.6,phY+.05,0,marbleDarkMat)
  addBox(.16,.05,16.0,-4.25,phY+.055,4.2,cyanGlow)
  addBox(.16,.05,16.0,4.25,phY+.055,4.2,cyanGlow)

  // Cantilevered South Launch Pad / Balcony Runway (z = 12 -> 32)
  addBox(17.6,1.2,20.0,0,phY-.62,22.0,launchDeckMat,{solid:true,castShadow:true,name:'Penthouse Launch Runway'})
  for(const sx of [-6.8,6.8]){
    const strut=new T.Mesh(new T.BoxGeometry(1.25,20.5,1.5),titaniumLightMat)
    strut.position.set(sx,phY-8.8,18.2)
    strut.rotation.x=.64
    tower.add(strut)
    addBox(.32,.12,19.4,sx+Math.sign(sx)*1.7,phY+.04,22.0,cyanGlow)
    addBox(.14,1.3,18.4,sx+Math.sign(sx)*1.95,phY+.66,21.8,glassAtriumMat)
    for(let pz=13.5;pz<=30.5;pz+=3.8){
      addBox(.28,1.36,.28,sx+Math.sign(sx)*1.95,phY+.68,pz,titaniumLightMat)
    }
    const gBase=new T.Mesh(new T.BoxGeometry(1.2,.5,2.4),titaniumDarkMat)
    gBase.position.set(sx+Math.sign(sx)*.4,phY+.25,18.4)
    const gArm=new T.Mesh(new T.BoxGeometry(.38,3.0,.44),titaniumLightMat)
    gArm.position.set(sx+Math.sign(sx)*.2,phY+1.7,18.4)
    gArm.rotation.z=sx>0?.22:-.22
    const gLight=new T.Mesh(new T.BoxGeometry(.44,.18,.50),cyanGlow)
    gLight.position.set(sx-Math.sign(sx)*.15,phY+3.05,18.4)
    tower.add(gBase,gArm,gLight)
  }

  // Panoramic Floor-to-Ceiling Penthouse Glass Curtain Walls
  addBox(44.2,12.2,.48,0,phY+6.1,-17.2,glassAtriumMat,{solid:true,name:'Penthouse North Glass'})
  addBox(.48,12.2,34.0,-22.0,phY+6.1,0,glassAtriumMat,{solid:true,name:'Penthouse West Glass'})
  addBox(.48,12.2,34.0,22.0,phY+6.1,0,glassAtriumMat,{solid:true,name:'Penthouse East Glass'})
  for(let mx=-18;mx<=18;mx+=6)addBox(.36,12.2,.60,mx,phY+6.1,-17.2,titaniumLightMat)
  for(let mz=-12;mz<=12;mz+=6){
    addBox(.60,12.2,.36,-22.0,phY+6.1,mz,titaniumLightMat)
    addBox(.60,12.2,.36,22.0,phY+6.1,mz,titaniumLightMat)
  }

  for(const sx of [-1,1]){
    addBox(1.3,13.8,7.2,sx*22.9,phY+6.4,-4.0,titaniumLightMat)
    addBox(.28,12.8,.30,sx*23.6,phY+6.4,-.4,cyanGlow)
  }

  // Sweeping Cantilevered Penthouse Roof Overhang & Coffered Architectural Ceiling
  const phRoofGeo=makeChamferedTowerGeometry(47.4,1.8,38.4,5.0,1/12,1/4)
  const phRoof=new T.Mesh(phRoofGeo,titaniumLightMat)
  phRoof.position.set(0,phY+12.2,.8)
  phRoof.castShadow=true;phRoof.receiveShadow=true
  tower.add(phRoof)
  structParts.push({minX:phX-23.7,maxX:phX+23.7,minY:phY+12.2,maxY:phY+14.0,minZ:phZ-18.4,maxZ:phZ+20.0})
  addBox(43.2,.30,33.6,0,phY+11.96,0,titaniumDarkMat)
  for(const cz of [-10,0,10]){
    addBox(38.0,.26,1.25,0,phY+11.68,cz,walnutMat)
    addBox(36.0,.10,.24,0,phY+11.50,cz,warmGlow)
  }
  addBox(41.8,.22,.32,0,phY+12.65,19.95,cyanGlow)

  // Signature Asymmetric Sloped Upper Glass Crown & Mechanical Spire Array (y = 202 -> 332m)
  const crownGeo=makeChamferedTowerGeometry(32.0,68.0,25.0,4.2,1/14,1/22)
  const crownMesh=new T.Mesh(crownGeo,glassCurtainMat)
  crownMesh.position.set(0,phY+14.0,-5.4)
  crownMesh.castShadow=true;crownMesh.receiveShadow=true
  crownMesh.name='Stark Upper Crown'
  tower.add(crownMesh)
  structParts.push({minX:phX-16,maxX:phX+16,minY:phY+14,maxY:phY+82,minZ:phZ-17.9,maxZ:phZ+7.1})

  // Giant Backlit "S T A R K" Architectural Signs (visible across Manhattan)
  const southSign=buildArchitecturalStarkSign(signTex,titaniumDarkMat,titaniumLightMat,cyanGlow)
  southSign.scale.setScalar(1.26)
  southSign.position.set(0,phY+46.5,8.2)
  tower.add(southSign)
  const northSign=buildArchitecturalStarkSign(signTex,titaniumDarkMat,titaniumLightMat,cyanGlow)
  northSign.scale.setScalar(1.26)
  northSign.position.set(0,phY+46.5,-19.0)
  northSign.rotation.y=PI
  tower.add(northSign)

  // Sculptural titanium roof-wing crest rising cleanly to y ~ 294m
  const wingCrest=new T.Mesh(new T.BoxGeometry(6.4,78,25.4),titaniumLightMat)
  wingCrest.position.set(15.2,phY+64.0,-5.4)
  wingCrest.rotation.z=.105
  wingCrest.castShadow=true
  tower.add(wingCrest)
  const wingEdgeGlow=new T.Mesh(new T.BoxGeometry(.42,75,.42),cyanGlow)
  wingEdgeGlow.position.set(18.6,phY+64.0,7.4)
  wingEdgeGlow.rotation.z=.105
  tower.add(wingEdgeGlow)

  // Crown Mechanical Louver Collar, Roof Deck & Twin Tapered Spires (to ~332m)
  const crownTopY=phY+82.0
  const crownMech=new T.Mesh(makeChamferedTowerGeometry(29.2,4.0,22.6,3.8,1/12,1/3),louverMat)
  crownMech.position.set(0,crownTopY,-5.4)
  const crownDeck=new T.Mesh(makeChamferedTowerGeometry(30.8,.95,24.0,4.0,1/12,1/3),titaniumLightMat)
  crownDeck.position.set(0,crownTopY+4.0,-5.4)
  crownDeck.receiveShadow=true
  tower.add(crownMech,crownDeck)
  addBox(27.8,.24,.32,0,crownTopY+5.05,6.4,cyanGlow)
  addBox(27.8,.24,.32,0,crownTopY+5.05,-17.2,cyanGlow)

  const spireMain=new T.Mesh(new T.CylinderGeometry(.24,1.35,54,12),titaniumLightMat)
  spireMain.position.set(-7.6,crownTopY+31,-5.4)
  const spireSec=new T.Mesh(new T.CylinderGeometry(.18,.95,38,10),titaniumLightMat)
  spireSec.position.set(7.2,crownTopY+23,-5.4)
  const spireRing=new T.Mesh(new T.TorusGeometry(1.95,.16,8,20),cyanGlow)
  spireRing.rotation.x=PI/2;spireRing.position.set(-7.6,crownTopY+18,-5.4)
  const beaconMain=new T.Mesh(new T.SphereGeometry(.72,12,10),redBeaconMat)
  beaconMain.position.set(-7.6,crownTopY+58.4,-5.4)
  const beaconSec=new T.Mesh(new T.SphereGeometry(.56,10,8),redBeaconMat)
  beaconSec.position.set(7.2,crownTopY+42.3,-5.4)
  tower.add(spireMain,spireSec,spireRing,beaconMain,beaconSec)

  // =========================================================================
  // 6. HIGH-DETAIL INTERACTIVE PENTHOUSE INTERIOR FURNISHINGS (phY = 188)
  // =========================================================================
  const holoBase=new T.Mesh(new T.CylinderGeometry(2.9,3.35,1.06,28),titaniumDarkMat)
  holoBase.position.set(0,phY+.53,-4.0)
  const holoGlassTop=new T.Mesh(new T.CylinderGeometry(3.05,3.05,.10,28),glassAtriumMat)
  holoGlassTop.position.set(0,phY+1.10,-4.0)
  const holoRing=new T.Mesh(new T.TorusGeometry(2.75,.09,8,32),cyanGlow)
  holoRing.rotation.x=PI/2;holoRing.position.set(0,phY+1.16,-4.0)
  const holoCore=new T.Group()
  holoCore.position.set(0,phY+2.36,-4.0)
  const holoOrb=new T.Mesh(new T.OctahedronGeometry(.84,1),cyanGlow)
  const holoOrbitA=new T.Mesh(new T.TorusGeometry(1.45,.045,8,28),cyanGlow)
  const holoOrbitB=new T.Mesh(new T.TorusGeometry(1.12,.04,8,24),warmGlow)
  holoOrbitB.rotation.x=PI*.38;holoOrbitB.rotation.y=PI*.25
  holoCore.add(holoOrb,holoOrbitA,holoOrbitB)
  tower.add(holoBase,holoGlassTop,holoRing,holoCore)

  // Sculpted Stark Bar (world x=phX+11.5, z=-5.5)
  addBox(5.2,1.12,8.4,13.0,phY+.56,-5.5,walnutMat)
  addBox(5.6,.18,8.8,13.0,phY+1.20,-5.5,marbleLightMat)
  addBox(.18,.18,8.2,10.38,phY+1.05,-5.5,warmGlow)
  addBox(.68,6.2,8.6,18.8,phY+3.1,-5.5,walnutMat)
  for(const sy of [1.8,3.0,4.2]){
    addBox(.58,.10,7.6,18.2,phY+sy,-5.5,glassAtriumMat)
    addBox(.12,.08,7.4,18.36,phY+sy+.06,-5.5,warmGlow)
  }
  for(const bz of [-8.2,-6.4,-4.6,-2.8]){
    const stem=new T.Mesh(new T.CylinderGeometry(.08,.36,.78,12),titaniumLightMat)
    stem.position.set(9.2,phY+.39,bz)
    const seat=new T.Mesh(new T.CylinderGeometry(.42,.38,.14,14),leatherMat)
    seat.position.set(9.2,phY+.82,bz)
    tower.add(stem,seat)
  }

  // Executive Glass Command Desk
  addBox(5.2,.96,2.2,-9.6,phY+.48,5.0,titaniumDarkMat)
  addBox(5.5,.12,2.45,-9.6,phY+1.02,5.0,glassAtriumMat)
  for(const [ox,ry] of [[-1.6,.24],[0,0],[1.6,-.24]]){
    const mon=new T.Mesh(new T.BoxGeometry(1.42,.92,.06),glassAtriumMat)
    mon.position.set(-9.6+ox,phY+1.66,4.25+Math.abs(ox)*.18)
    mon.rotation.y=ry
    const monEdge=new T.Mesh(new T.BoxGeometry(1.44,.07,.08),cyanGlow)
    monEdge.position.set(-9.6+ox,phY+2.14,4.25+Math.abs(ox)*.18)
    monEdge.rotation.y=ry
    tower.add(mon,monEdge)
  }

  // Articulated Dum-E Robotic Assistant
  const dumE=new T.Group()
  dumE.position.set(-7.6,phY,11.0)
  const dumBase=new T.Mesh(new T.CylinderGeometry(.75,.92,.48,16),titaniumDarkMat)
  dumBase.position.y=.24
  const dumTurret=new T.Mesh(new T.CylinderGeometry(.48,.58,.42,14),titaniumLightMat)
  dumTurret.position.y=.64
  const dumArmA=new T.Mesh(new T.BoxGeometry(.26,1.65,.26),titaniumLightMat)
  dumArmA.position.set(-.14,1.35,0);dumArmA.rotation.z=.22
  const dumJoint=new T.Mesh(new T.SphereGeometry(.22,12,10),warmGlow)
  dumJoint.position.set(-.34,2.10,0)
  const dumArmB=new T.Mesh(new T.BoxGeometry(.20,1.32,.20),titaniumLightMat)
  dumArmB.position.set(-.45,2.55,.32);dumArmB.rotation.x=.55
  dumE.add(dumBase,dumTurret,dumArmA,dumJoint,dumArmB)
  tower.add(dumE)

  // Designer Penthouse Sectional Lounge & Potted Olive Trees
  addBox(8.0,.82,2.2,11.2,phY+.41,7.4,leatherMat)
  addBox(8.0,.68,.42,11.2,phY+1.06,8.3,leatherMat)
  addBox(2.2,.82,6.8,14.5,phY+.41,3.2,leatherMat)
  addBox(.42,.68,6.8,15.4,phY+1.06,3.2,leatherMat)
  addBox(4.0,.38,2.2,10.2,phY+.20,3.4,glassAtriumMat)
  addBox(3.8,.08,2.0,10.2,phY+.05,3.4,titaniumDarkMat)

  for(const [tx,tz] of [[-18.0,13.2],[18.2,13.2],[-18.0,-13.2],[18.2,-13.2]]){
    const pot=new T.Mesh(new T.CylinderGeometry(.78,.62,1.2,12),marbleDarkMat)
    pot.position.set(tx,phY+.60,tz)
    const canopy=new T.Mesh(new T.DodecahedronGeometry(1.26,1),foliageMat)
    canopy.position.set(tx,phY+2.15,tz)
    tower.add(pot,canopy)
  }

  function update(time){
    holoCore.rotation.y=time*.85
    holoOrbitA.rotation.x=time*.65
    holoOrbitB.rotation.z=-time*.55
    holoCore.position.y=phY+2.36+sin(time*2.1)*.12
    dumE.rotation.y=sin(time*.7)*.38
    // Smooth panoramic glass elevator cab animation across Lobby (1.2), Hangar (146), Penthouse (188)
    elevCab.position.y=96+sin(time*.20)*88
  }

  return {
    tower,
    structParts,
    elevX,
    elevZ,
    hangarY,
    populateHangarArmors,
    towerHangarPods,
    update
  }
}
