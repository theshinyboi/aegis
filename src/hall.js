import * as T from 'three'
import {streetKit} from './people21.js'
import {assemblyDuration} from './assembly.js'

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

// Builds Tony Stark directly from the in-game NPC streetKit (src/people21.js)
// and drives the exact 2-bone IK knee, ankle, elbow, torso and head walk cycle
// from src/pedestrians.js, accented with Tony's chest Arc Reactor and goatee.
// Exported so open-city civilian Tony Stark (src/prehensile.js) shares the exact model!
export function createTonyNpc(parent){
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

  const arcAnchor=new T.Group()
  arcAnchor.matrixAutoUpdate=false
  const bezel=new T.Mesh(
    new T.CylinderGeometry(.044,.048,.018,18),
    new T.MeshStandardMaterial({color:0x9bd2e8,metalness:.88,roughness:.2})
  )
  bezel.rotation.x=PI*.5;bezel.position.set(0,.338,.133)
  const core=new T.Mesh(
    new T.CylinderGeometry(.033,.033,.022,18),
    new T.MeshBasicMaterial({color:0x84f3ff})
  )
  core.rotation.x=PI*.5;core.position.set(0,.338,.135)
  const coreRing=new T.Mesh(
    new T.TorusGeometry(.021,.0045,6,18),
    new T.MeshBasicMaterial({color:0xffffff})
  )
  coreRing.position.set(0,.338,.147)
  arcAnchor.add(bezel,core,coreRing)
  group.add(arcAnchor)

  const headAnchor=new T.Group()
  headAnchor.matrixAutoUpdate=false
  const beardMat=new T.MeshStandardMaterial({color:0x191310,roughness:.82})
  const stache=new T.Mesh(new T.BoxGeometry(.054,.013,.018),beardMat)
  stache.position.set(0,-.046,.103)
  const chinBeard=new T.Mesh(new T.BoxGeometry(.042,.024,.022),beardMat)
  chinBeard.position.set(0,-.083,.095)
  const soulPatch=new T.Mesh(new T.BoxGeometry(.016,.022,.018),beardMat)
  soulPatch.position.set(0,-.066,.101)
  headAnchor.add(stache,chinBeard,soulPatch)
  group.add(headAnchor)

  const p={
    scale:1.01,width:.99,style:0,glasses:true,pack:false,
    coat:0x1b222f,skin:0xd9a17f,hair:0x1a1412,pants:0x1d2330,
    shoes:0x17181f,accent:0x111620,bag:0x1c222e,look:1.2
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
    for(const m of meshes)m.count=0
    const {coat,skin,hair,pants,width}=p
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
      fitted.style(detail,p,p.accent,p.bag,pants)
      draw(detail,trunk,coat,0,0,0,width,1,1)
    }else{
      draw(soft,trunk,skin,0,.526,.015,.142,.163,.136)
      draw(heads,head,skin,0,0,0)
      draw(styles,head,hair,0,0,0)
      draw(soft,head,skin,0,-.028,.105,.035,.064,.048,.29)
      draw(detail,trunk,p.accent,0,.31,.126,.11,.24,.016)
      draw(detail,head,0x1d222c,0,.011,.115,.149,.01,.011)
      for(const s of dirs){
        draw(soft,head,skin,s*.092,-.008,0,.044,.063,.039)
        draw(soft,head,0x1a2230,s*.041,.006,.104,.082,.052,.027,0,s*.245)
      }
    }

    arcAnchor.matrix.copy(trunk)
    arcAnchor.matrixWorldNeedsUpdate=true
    headAnchor.matrix.copy(head)
    headAnchor.matrixWorldNeedsUpdate=true

    const stance=.514-.279*run
    for(const s of dirs){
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
        draw(arms,trunk,coat,(shoulder+elbowX)*.5,(.414+elbowY)*.5,elbowZ*.5,1,1,1,angle,0,spread)
        draw(arms,trunk,coat,(elbowX+wristX)*.5,(elbowY+wristY)*.5,(elbowZ+wristZ)*.5,.82,.84,.83,lower,0,cross)
        fitted.style(soft,p,pants)
        draw(soft,trunk,skin,handX,handY,handZ,1,1-.18*run*weight,1,lower+.071,0,cross)
      }else{
        draw(arms,trunk,coat,(shoulder+elbowX)*.5,(.414+elbowY)*.5,elbowZ*.5,.137,.324,.14,angle,0,spread)
        draw(arms,trunk,coat,(elbowX+wristX)*.5,(elbowY+wristY)*.5,(elbowZ+wristZ)*.5,.105,.268,.108,lower,0,cross)
        draw(soft,trunk,skin,handX,handY,handZ,.081,.14-.035*run*weight,.097,lower+.071,0,cross)
      }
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

  pose()
  return {group,pose,fitted:!!fitted}
}

export function createHall({suits,finishes,statue,hero,canvas:gameCanvas,environment,onEnter,onEquip,onLaunch,onExit,sound}){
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

  const floorMat=new T.MeshStandardMaterial({color:0x0f1722,metalness:.78,roughness:.26})
  const steelMat=new T.MeshStandardMaterial({color:0x222c3a,metalness:.84,roughness:.3})
  const trimMat=new T.MeshStandardMaterial({color:0x54d8ff,emissive:0x1b8fb8,emissiveIntensity:1.5,metalness:.2,roughness:.2})
  const goldMat=new T.MeshStandardMaterial({color:0xffc85e,emissive:0x8c5610,emissiveIntensity:1.2,metalness:.82,roughness:.2})
  const glassMat=new T.MeshStandardMaterial({color:0x78c8e8,transparent:true,opacity:.12,metalness:.2,roughness:.1,side:T.DoubleSide,depthWrite:false})

  const floor=new T.Mesh(new T.CylinderGeometry(17.6,17.6,.3,56),floorMat)
  floor.position.y=-.15;room.add(floor)
  for(const r of [3.4,7.5,12.4,16.5]){
    const ring=new T.Mesh(new T.RingGeometry(r-.045,r+.045,64),trimMat)
    ring.rotation.x=-PI/2;ring.position.y=.008;room.add(ring)
  }

  const ceiling=new T.Mesh(new T.CylinderGeometry(17.6,17.6,.3,56),steelMat)
  ceiling.position.y=7.8;room.add(ceiling)
  for(let i=0;i<8;i++){
    const a=i*PI/4
    const beam=new T.Mesh(new T.BoxGeometry(.35,.32,34.2),steelMat)
    beam.position.set(0,7.48,0);beam.rotation.y=a;room.add(beam)
    const pillar=new T.Mesh(new T.BoxGeometry(.55,7.8,.55),steelMat)
    pillar.position.set(sin(a)*16.5,3.9,cos(a)*16.5);room.add(pillar)
    const strip=new T.Mesh(new T.BoxGeometry(.09,6.6,.09),trimMat)
    strip.position.set(sin(a)*16.16,3.7,cos(a)*16.16);room.add(strip)
  }

  const consoleGroup=new T.Group()
  const base=new T.Mesh(new T.CylinderGeometry(1.45,1.7,.92,28),steelMat)
  base.position.y=.46;consoleGroup.add(base)
  const collar=new T.Mesh(new T.TorusGeometry(1.45,.045,8,36),trimMat)
  collar.rotation.x=PI/2;collar.position.y=.94;consoleGroup.add(collar)
  const holoGlobe=new T.Mesh(
    new T.IcosahedronGeometry(.64,1),
    new T.MeshBasicMaterial({color:0x66e6ff,wireframe:true,transparent:true,opacity:.78})
  )
  holoGlobe.position.y=1.98;consoleGroup.add(holoGlobe)
  const holoRing=new T.Mesh(new T.TorusGeometry(.96,.024,8,40),trimMat)
  holoRing.position.y=1.98;holoRing.rotation.x=PI*.35;consoleGroup.add(holoRing)
  room.add(consoleGroup)

  // Three browsable 13-bay wings cover all 37 armors cleanly (13 + 13 + 11).
  const wingTitles=[
    'Wing I · Classic AEGIS (01–13)',
    'Wing II · Tactical & Flight (14–26)',
    'Wing III · Stark & Marvel Rivals (27–37)'
  ]
  const bayCount=13
  const bays=[]
  const bayGeo=new T.CylinderGeometry(1.06,1.16,.22,24)
  const archGeo=new T.BoxGeometry(2.02,.18,1.74)
  const backGeo=new T.BoxGeometry(1.88,3.6,.16)
  const strutGeo=new T.BoxGeometry(.11,3.6,.11)
  const glassGeo=new T.PlaneGeometry(1.82,3.26)
  const plaqueGeo=new T.PlaneGeometry(1.48,.31)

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
      built.rotation.y=PI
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
      ctx.font='800 28px Arial, sans-serif'
      ctx.fillStyle=selected?'#1a1106':'#f2f9ff'
      ctx.fillText(s.title.toUpperCase(),74,51,294)
      tex.needsUpdate=true
    }
    return {mesh,paint}
  }

  for(let i=0;i<bayCount;i++){
    const angle=-PI*.82+(i/(bayCount-1))*PI*1.64
    const x=sin(angle)*12.6,z=cos(angle)*12.6
    const bay=new T.Group()
    bay.position.set(x,0,z)
    bay.lookAt(0,0,0)

    const plinth=new T.Mesh(bayGeo,steelMat);plinth.position.y=.11;bay.add(plinth)
    const cap=new T.Mesh(archGeo,steelMat);cap.position.y=3.72;bay.add(cap)
    const back=new T.Mesh(backGeo,steelMat);back.position.set(0,1.9,-.78);bay.add(back)
    for(const s of [-1,1]){
      const st=new T.Mesh(strutGeo,steelMat);st.position.set(s*.91,1.9,-.68);bay.add(st)
      const lite=new T.Mesh(new T.BoxGeometry(.05,3.3,.05),trimMat);lite.position.set(s*.82,1.9,-.65);bay.add(lite)
    }
    const glass=new T.Mesh(glassGeo,glassMat);glass.position.set(0,1.9,.64);bay.add(glass)
    const ring=new T.Mesh(new T.TorusGeometry(1.04,.032,8,32),trimMat)
    ring.rotation.x=PI/2;ring.position.y=.23;bay.add(ring)
    const baySpot=new T.PointLight(0x7be8ff,.85,5.5)
    baySpot.position.set(0,3.2,.35);bay.add(baySpot)

    const plaque=makeBayPlaque()
    plaque.mesh.position.set(0,3.46,.72)
    bay.add(plaque.mesh)

    const mount=new T.Group()
    mount.position.y=.23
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
  let nearBay=null,nearConsole=false,toast='',toastTimer=0
  let lastMouseX=null,lastMouseY=null,edgePanX=0
  let savedHeroParent=null,fallbackRig=null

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

  function syncStatus(){
    if(typeof document==='undefined')return
    const statusEl=document.getElementById('hallStatus')
    if(!statusEl)return
    const s=suits[selectedSuit]||suits[0]
    const base=`Equipped: ${String(selectedSuit+1).padStart(2,'0')}/${suits.length} ${s.title} · ${wingTitles[wing]||('Wing '+(wing+1))}`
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
      prompt.textContent=`[E] Suit up in ${s.title} (${s.spec})  ·  ← / → Browse ${suits.length} armors  ·  [Tab] Switch Wing`+(wearingSuit?'  ·  [X] Step out':'')
      consoleUi.hidden=true
    }else{
      prompt.textContent=(wearingSuit?`${suits[selectedSuit].title} active`:'Tony Stark')+
        ' · Walk with WASD, Shift to sprint, move mouse to look · [Tab] Switch Wing'+(wearingSuit?' · [X] Step out':'')
      consoleUi.hidden=true
    }
    syncStatus()
  }

  function enter(currentSuit=0){
    active=true
    if(hero?.root?.parent&&hero.root.parent!==scene)savedHeroParent=hero.root.parent
    selectedSuit=(currentSuit+suits.length)%suits.length
    wearingSuit=false
    suitUpTimer=0
    px=0;pz=5.8;yaw=0;pitch=-.08
    walkPhase=0;walkWeight=0;runBlend=0;bodyOffsetYaw=0;turnRate=0
    lastMouseX=lastMouseY=null;edgePanX=0
    keys.clear()
    syncPlayerArmor()
    tony.pose({phase:0,weight:0,run:0,time:hallTime,bodyYaw:PI})
    populateWing(Math.floor(selectedSuit/bayCount))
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
    if(['Escape','KeyE','KeyX','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(k))e.preventDefault()
    e.stopImmediatePropagation()
    keys.add(k)
    if(e.repeat)return
    if(k==='Escape'){exit();return}
    if(k==='Tab'){setWing(wing+1);return}
    if(k==='KeyX'&&wearingSuit){stepOutOfArmor();return}
    if((k==='KeyE'||k==='Enter')&&nearBay&&nearBay.suitIdx>=0){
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
    if(nearConsole&&/^Digit[1-7]$/.test(k)){
      const modes=['start','patrol','arena','invasion','course','pier','boss']
      const m=modes[Number(k.slice(-1))-1]
      if(m){
        active=false;keys.clear();lastMouseX=lastMouseY=null;edgePanX=0
        releaseLiveHero()
        onLaunch(m)
      }
    }
  }
  function onKeyUp(e){
    if(!active)return
    keys.delete(e.code)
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
  }

  function update(dt,renderer){
    if(!active)return
    hallTime+=dt
    holoGlobe.rotation.y+=dt*.65
    holoRing.rotation.z-=dt*.45
    if(toastTimer>0){
      toastTimer=max(0,toastTimer-dt)
      if(toastTimer===0)syncStatus()
    }
    if(edgePanX&&(typeof document==='undefined'||!document.pointerLockElement)){
      yaw-=edgePanX*dt*1.75
    }

    let assemblyTime=-1
    if(suitUpTimer>0){
      suitUpTimer=max(0,suitUpTimer-dt)
      const u=1-suitUpTimer/1.05
      assemblyTime=suitUpTimer>0?u*assemblyDuration:-1
      gantryRingA.visible=gantryRingB.visible=suitUpTimer>0
      gantryRingA.position.y=.18+u*1.85
      gantryRingB.position.y=1.95-u*1.7
      gantryRingA.scale.setScalar(.85+.3*sin(u*PI))
      gantryRingB.scale.setScalar(1.1-.25*sin(u*PI))
      const step=Math.floor(u*5)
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
      const diff=Math.atan2(sin(-bodyOffsetYaw),cos(-bodyOffsetYaw))
      bodyOffsetYaw+=diff*(1-Math.exp(-dt*7))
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
        if(!hideInBay)b.figure.rotation.y=b.suitIdx===selectedSuit?sin(hallTime*1.5)*.18:0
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
    if(typeof window!=='undefined'){
      window.removeEventListener('keydown',onKeyDown,true)
      window.removeEventListener('keyup',onKeyUp,true)
      window.removeEventListener('mousedown',onMouseDown)
      window.removeEventListener('mousemove',onMouseMove)
    }
  }

  return {
    enter,exit,update,dispose,setWing,triggerSuitUp,stepOutOfArmor,
    get active(){return active},
    get wing(){return wing},
    get selectedSuit(){return selectedSuit},
    get wearingSuit(){return wearingSuit},
    stats:()=>({
      active,wing,selectedSuit,wearingSuit,walkPhase,walkWeight,
      armorStride:wearingSuit&&hero?hero.stridePhase:walkPhase,
      tonyNpc:tony.fitted,yaw,pitch,
      bays:bays.filter(b=>b.bay.visible).map(b=>b.suitIdx)
    })
  }
}
