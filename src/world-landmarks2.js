import * as T from 'three'

const V=T.Vector3,{min}=Math

// Clean city props & Meridian deck details (displaced tunnels, subway, bridges,
// and ships removed so Manhattan's streets and harbor remain true to scale).

function makeSignTexture(title,subtitle,bg,fg){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=192
  const g=c.getContext('2d')
  g.fillStyle=bg
  g.fillRect(0,0,512,192)
  g.strokeStyle=fg
  g.lineWidth=8
  g.strokeRect(10,10,492,172)
  g.fillStyle=fg
  g.font='900 62px "Arial Black",sans-serif'
  g.textAlign='center'
  g.fillText(title,256,96)
  g.fillStyle='#eef6ff'
  g.font='700 24px monospace'
  g.fillText(subtitle,256,144)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

export function createWorldLandmarks2(scene,{fx,sound,notify,onCollateral}={}){
  const root=new T.Group()
  root.name='Manhattan Rooftop Billboards'
  scene.add(root)

  const steelMat=new T.MeshStandardMaterial({color:0x2d3542,metalness:.84,roughness:.30})
  const destructibles=[]

  // Floating rooftop corporate billboards removed for a clean skyline
  const billboardDefs=[]
  for(const b of billboardDefs){
    const g=new T.Group()
    g.position.set(b.pos[0],b.pos[1],b.pos[2]);g.rotation.y=b.ry
    const frame=new T.Mesh(new T.BoxGeometry(15.2,6.2,.6),steelMat)
    const tex=makeSignTexture(b.title,b.sub,b.bg,b.fg)
    const faceMat=new T.MeshStandardMaterial({
      map:tex||null,color:tex?0xffffff:b.fg,emissive:new T.Color(b.fg),emissiveIntensity:.55,roughness:.25
    })
    const face=new T.Mesh(new T.PlaneGeometry(14.6,5.6),faceMat)
    face.position.z=.36
    const legL=new T.Mesh(new T.BoxGeometry(.65,5.5,.65),steelMat);legL.position.set(-5.5,-5.2,0)
    const legR=new T.Mesh(new T.BoxGeometry(.65,5.5,.65),steelMat);legR.position.set(5.5,-5.2,0)
    g.add(frame,face,legL,legR)
    root.add(g)
    destructibles.push({
      id:b.id,kind:'billboard',name:`${b.title} Billboard`,group:g,pos:new V(...b.pos),
      radius:8.5,hp:80,maxHp:80,destroyed:false,
      restoreFn:()=>{g.visible=true;g.rotation.set(0,b.ry,0);g.position.set(...b.pos)}
    })
  }

  function damageBlockPower(){}

  const _up=new V(0,1,0)
  function damage(center,radius,amount){
    let hits=0
    for(const d of destructibles){
      if(d.destroyed)continue
      if(d.pos.distanceTo(center)<=radius+d.radius){
        d.hp-=amount
        hits++
        fx?.flash?.(d.pos,0xffaa33,2.0,.12)
        if(d.hp<=0){
          d.destroyed=true
          d.group.visible=false
          fx?.wave?.(d.pos,14)
          fx?.hit?.(d.pos,_up,2.0)
          sound?.impact?.(true)
          onCollateral?.(40,d)
          notify?.(`${d.name.toUpperCase()} DESTROYED!`,1.8)
        }
      }
    }
    return hits
  }

  function getMovingLandingPads(){
    return []
  }

  function getDamagedList(){
    return destructibles.filter(d=>d.destroyed)
  }

  function repairTarget(id){
    const d=destructibles.find(x=>x.id===id)
    if(!d||!d.destroyed)return false
    d.destroyed=false
    d.hp=d.maxHp
    d.restoreFn?.()
    return true
  }

  function update(_dt,_time,arg){
    const activeMap=arg?.activeMap??'city'
    root.visible=activeMap==='city'
  }

  return {
    root,damage,damageBlockPower,getMovingLandingPads,getDamagedList,repairTarget,update,
    destructibles
  }
}
