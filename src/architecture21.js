import * as T from 'three'
import {model19,enabled19} from './assets19.js'

// A cardinal view of the opposite facade in each street, on a 4 m raster.
// Read the map twice in the glass shader: once for depth and once for the
// lateral displacement of the reflected ray. No framebuffers or second scene.
const N=544,cell=(x,offset=0)=>Math.round(x/4)+N/2+offset
export function skylineMap(towers){
  const lanes=4*N*N, data=new Uint8Array(4*lanes)
  const texture=new T.DataTexture(data,N,N*4,T.RGBAFormat,T.UnsignedByteType)
  texture.magFilter=texture.minFilter=T.NearestFilter
  texture.name='City • reflection field'
  // A change in one roof only affects the streets that cross its footprint.
  // Cache contributors in the same order as the initial full rasterisation:
  // a farther building must show through once the nearer one is gone.
  const scans=Array.from({length:2*N},()=>[])
  const entries=new Map(),dirty=new Set()
  const line=new Uint8Array(N*4)
  for(const tower of towers){
    const row={x0:cell(tower.base),x1:cell(tower.base+tower.w),
      z0:cell(tower.back,52),z1:cell(tower.back+tower.d,52),
      height:0,style:tower.style,variation:(tower.seed||tower.id*179)&255}
    entries.set(tower,row)
    for(let i=Math.max(0,row.z0);i<Math.min(N,row.z1);i++)scans[i].push(row)
    for(let i=Math.max(0,row.x0);i<Math.min(N,row.x1);i++)scans[N+i].push(row)
  }
  function mark(t){
    if(!t){
      for(const tower of towers)mark(tower)
      return
    }
    const row=entries.get(t)
    const height=t.grid?2*(1+Math.floor(t.grid.lastIndexOf(1)/(t.nx*t.nz))):Math.round(t.top/2)
    if(row.height===height)return
    row.height=height
    for(let i=Math.max(0,row.z0);i<Math.min(N,row.z1);i++)dirty.add(i)
    for(let i=Math.max(0,row.x0);i<Math.min(N,row.x1);i++)dirty.add(N+i)
  }
  const pixels=new Uint32Array(data.buffer),values=new Uint32Array(line.buffer)
  const first=new Int32Array(4*N).fill(N),last=new Int32Array(4*N).fill(-1)
  let uploaded=false
  texture.onUpdate=()=>{uploaded=true}
  function flush(){
    if(!dirty.size)return
    const partial=uploaded&&dirty.size<100
    for(const lane of dirty){
      const cross=lane>=N,index=lane%N
      for(let f=0;f<2;f++){
        values.fill(0)
        const step=f?1:-1
        for(const row of scans[lane]){
          if(!row.height)continue
          const start=cross?(f?row.z1:row.z0-1):(f?row.x1:row.x0-1)
          for(let k=0,o=start;k<49&&o>=0&&o<N;k++,o+=step){
            const at=o*4,d=4*k+2
            if(line[at]&&line[at]<=d)break
            line[at]=d;line[at+1]=row.height;line[at+2]=row.style;line[at+3]=row.variation
          }
        }
        const offset=((cross?2:0)+f)*N*N
        let j=offset+(cross?index:index*N)
        for(let i=0;i<N;i++,j+=cross?N:1){
          if(pixels[j]===values[i])continue
          pixels[j]=values[i]
          if(!partial)continue
          const y=Math.floor(j/N),x=j%N
          if(x<first[y])first[y]=x
          if(x>last[y])last[y]=x
        }
      }
    }
    // DataTexture updates are contiguous in a single row. Never issue
    // partial uploads before the first full image has reached the GPU.
    if(partial){
      for(let y=0;y<4*N;y++)if(last[y]>=0){
        texture.addUpdateRange((y*N+first[y])*4,(last[y]-first[y]+1)*4)
        first[y]=N;last[y]=-1
      }
    }
    if(!partial||texture.updateRanges.length>200){
      texture.clearUpdateRanges()
      uploaded=false
    }
    texture.needsUpdate=true
    dirty.clear()
  }
  mark();flush()
  return {texture,mark,flush}
}

export function linkArchitecture(shader,scene,field){
  const climate=scene.userData.climate||{}
  shader.uniforms.streetSkyline={value:field.texture}
  shader.uniforms.sunHeading=climate.sunDir||{value:new T.Vector3(-.43,.45,-.78)}
  shader.uniforms.buildingDusk=climate.dusk||{value:0}
  shader.uniforms.buildingNight=climate.night||{value:0}
  shader.uniforms.buildingStorm=climate.storm||{value:0}
  shader.uniforms.buildingWet=climate.wetness||{value:0}
}
export const cityUniforms=`
uniform sampler2D streetSkyline;
uniform float buildingDusk,buildingNight,buildingStorm,buildingWet;
uniform vec3 sunHeading;
float bayNoise(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float bayEdge(vec2 q){
  return min(min(q.x,q.y),min(1.-q.x,1.-q.y));
}
// A subpixel taper is shared with the plaster mouldings to prevent flicker
// on oblique facades and as the player accelerates past a service bay.
float aaBand(float width,float d,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(d));
}
vec4 oppositeFacade(vec2 point,float lane) {
  vec2 texel=clamp(floor(point*.25)+vec2(272.,324.),0.,543.);
  return textureLod(streetSkyline,(texel+vec2(.5,.5+544.*lane))/vec2(544.,2176.),0.)*255.;
}
vec3 glassView(vec3 ray,vec3 normalWorld,vec3 dome,vec3 location,float aa) {
  bool xFace=abs(normalWorld.x)>.7;
  float lane=xFace?(normalWorld.x>0.?0.:1.):(normalWorld.z>0.?2.:3.);
  vec2 tangent=vec2(normalWorld.z,-normalWorld.x);
  vec2 origin=location.xz+normalWorld.xz*.19;
  vec4 front=oppositeFacade(origin,lane);
  float distanceAcross=front.x>.5?front.x+2.:72.;
  float invNormal=1./max(.16,abs(dot(ray,normalWorld)));
  float direction=dot(ray.xz,tangent)*invNormal;
  vec2 point=origin+tangent*direction*distanceAcross;
  vec4 data=oppositeFacade(point,lane);
  float height=data.y*2.;
  float y=location.y+ray.y*invNormal*max(8.,distanceAcross);
  float farSky=smoothstep(height-1.,height+1.,y);
  float seen=step(.5,data.x)*(1.-farSky)*smoothstep(-2.,1.,y);
  vec2 hours=vec2(dot(tangent,point)*.5,y*.25);
  vec2 bay=fract(hours);
  float bar=1.-smoothstep(.028,.115,bayEdge(bay));
  float shade=.56+.32*bayNoise(floor(hours))+data.w*.001;
  vec3 tower=mix(vec3(.066,.093,.132),vec3(.28,.225,.169),float(data.z==1.||data.z==2.||data.z==5.));
  tower*=shade+bar*(.42-aa*.23);
  tower+=vec3(.96,.61,.32)*smoothstep(.91-.32*buildingNight,.995-.18*buildingNight,bayNoise(floor(hours)+.7))*(1.-bar)*(.23+.50*buildingDusk+1.15*buildingNight);
  float roads=1.-smoothstep(-2.,1.,y);
  return mix(mix(dome,vec3(.071,.077,.087)*(1.-.65*buildingNight),roads),tower,seen);
}
`

export const cityBays=`
  bool facade=layer.z>=0.&&layer.z<6.;
  float glassMask=0.,windowAA=0.,metalTrim=0.,stoneRelief=0.;
  float baySeed=0.,shadeLamp=0.,reflectivity=0.;
  vec3 roomLight=vec3(0.);
  vec2 paneTilt=vec2(0.);
  if(layer.z==8.){
    vec3 wear=textureGrad(citySkin,vec3(faceUVW.xy*2.,15.),dxCity*2.,dyCity*2.).rgb;
    vec2 rGrid=fract(faceWorld.xz*.25);
    float rSeam=1.-smoothstep(.008,.032,min(min(rGrid.x,1.-rGrid.x),min(rGrid.y,1.-rGrid.y)));
    wall.rgb*=vec3(.70,.74,.78)+wear*.92;
    wall.rgb*=1.-.18*rSeam;
    wall.rgb*=1.-.26*buildingWet;
  }
  bool retail=layer.z==6.;
  if(retail){
    // Bays are four metres wide. Recess each shop, sliding its back wall
    // independently of the metal door, handle and transom at the street.
    vec3 n=normalize(faceDir),eye=normalize(cameraPosition-faceWorld);
    vec2 tangent=vec2(n.z,-n.x);
    vec2 uv=faceUVW.xy*8.,p=fract(uv);
    float aa=clamp(max(length(dxCity),length(dyCity))*7.,.001,.23);
    float lot=floor(dot(faceWorld.xz,n.xz)*.5+.113);
    float bay=floor(uv.x);
    // Rotate the sign catalog in a coprime sequence along each frontage so
    // adjacent entrances cannot show the same business.
    float tenant=floor(bay/3.);
    float address=bayNoise(vec2(lot,13.+n.z));
    float brand=bayNoise(vec2(tenant,lot));
    float unit=mod(floor(brand*4.)+bay,4.);
    bool entrance=mod(bay,3.)==1.;
    vec2 lean=vec2(dot(tangent,eye.xz),-eye.y)/max(.26,dot(n,eye));
    vec2 glass=vec2((p.x-.047)/.906,(p.y-.23)/.714);
    vec2 rear=clamp(glass*.85+.075-.22*lean,.011,.989);
    float decor=unit;
    vec2 grid=vec2(mod(decor,2.),floor(decor*.5));
    vec3 showroom=textureGrad(citySkin,vec3((rear+grid)*.5,11.),dxCity*4.,dyCity*4.).rgb;
    float pane=smoothstep(-aa,aa,bayEdge(glass));
    float edge=aaBand(.014,glass.x-.5,aa);
    float rail=aaBand(.014,glass.y-.178,aa);
    float sill=aaBand(.013,glass.y-.957,aa);
    float handle=0.;
    if(entrance){
      edge=max(edge,aaBand(.014,abs(glass.x-.5)-.258,aa));
      handle=aaBand(.009,abs(glass.x-.5)-.039,aa)*aaBand(.133,glass.y-.593,aa);
    }
    float frameMask=max(max(edge,rail),max(sill,handle));
    glassMask=pane*(1.-frameMask);
    metalTrim=max(frameMask,smoothstep(-.072,-.021,bayEdge(glass))*(1.-pane))*.85;
    vec3 iron=vec3(.062,.076,.082)+.048*smoothstep(.22,.91,p.y);
    vec3 column=mix(vec3(.24,.232,.204),vec3(.53,.485,.415),brand);
    column*=1.-.33*aaBand(.004,fract(p.y*8.)-.03,aa*6.);
    // Street-level stone plinth darkening & architectural bevel highlight
    column*=.39+.61*smoothstep(.16,.38,p.y);
    column+=vec3(.07,.065,.055)*aaBand(.008,p.y-.22,aa*3.);
    vec3 front=mix(column,iron,smoothstep(-.072,-.021,bayEdge(glass)));
    front+=vec3(.62,.48,.30)*(handle+sill*pane);
    vec3 backing=showroom*.34+vec3(.024,.041,.060);
    float label=2.+mod(floor(address*5.999)+(address>.5?5.:1.)*tenant,6.);
    vec2 coords=vec2(p.x,label*.125+.009+clamp((p.y-.063)/.151,0.,1.)*.107);
    vec3 fascia=textureGrad(citySkin,vec3(coords,12.),dxCity*8.,dyCity*8.).rgb;
    if(!entrance)fascia=mix(vec3(.024,.030,.036),vec3(.072,.085,.092),brand);
    float signMask=aaBand(.082,p.y-.137,aa);
    front=mix(mix(front,backing,glassMask),fascia,signMask);
    roomLight=showroom*vec3(1.48,1.26,1.06)*glassMask*(.90+.68*buildingDusk+1.05*buildingNight);
    roomLight+=fascia*signMask*vec3(1.42,1.35,1.22);
    windowAA=aa;
    reflectivity=.58;
    wall=vec4(front,1.);
  }
  if(facade){
    float family=layer.z;
    bool classic=family==1.;
    bool brick=family==2.||family==5.;
    bool office=!(brick||classic);
    bool bronzeFrame=family==3.;
    bool stoneFrame=family==4.;
    vec2 uv=faceUVW.xy*vec2(16.,8.);
    vec2 cell=floor(uv),q=fract(uv);
    float aa=clamp(max(length(dxCity),length(dyCity))*11.,.001,.3);
    windowAA=aa;
    vec3 n=normalize(faceDir);
    vec3 eye=normalize(cameraPosition-faceWorld);
    float distanceToEye=length(cameraPosition-faceWorld);
    float nearDetail=1.-smoothstep(115.,310.,distanceToEye);
    vec2 tangent=vec2(n.z,-n.x);
    vec2 lean=vec2(dot(tangent,eye.xz),-eye.y)/max(.21,dot(eye,n));
    float faceCoord=dot(faceWorld.xz,n.xz);
    float lotKey=floor(faceCoord*.5+.113);
    float trimSeed=bayNoise(vec2(lotKey,family*71.+n.z));
    float floorKey=bayNoise(vec2(cell.y,lotKey));
    vec2 pair=vec2(floor(cell.x*.5),cell.y+lotKey);
    baySeed=bayNoise(pair);
    float lit=bayNoise(vec2(pair.x+126.,pair.y+193.));
    float variation=bayNoise(cell+lotKey);
    // Office curtainwalls, bronze spandrels, prewar ashlar and double hung sash.
    vec2 side=classic?vec2(.17,.14):brick?vec2(.185,.147):stoneFrame?vec2(.038,.157):vec2(.023,.096);
    vec2 extent=1.-2.*side;
    vec2 frame=(q-side)/extent;
    float gap=bayEdge(frame);
    float clear=smoothstep(-aa,aa,gap);
    float reveal=office?.062:classic?.185:.148;
    vec2 recess=frame-lean*(reveal*vec2(.5,.25))/extent;
    vec2 pane=clamp(recess,vec2(.0),vec2(1.));
    float edge=bayEdge(recess);
    float mask=clear*smoothstep(-aa,aa,edge);
    float lintel=aaBand(.018,q.y-side.y+.025,aa);
    float sill=aaBand(.019,q.y-1.+side.y-.028,aa);
    float seal=aaBand(.013,edge,aa);
    float bar=aaBand(.012,pane.x-.5,aa);
    float transom=aaBand(.009,pane.y-(brick?.48:.29),aa*.7);
    if(office){
      if(!stoneFrame&&trimSeed>.32)transom*=.0;
      bar*=stoneFrame?.93:.0;
    }
    float innerGrid=max(bar,transom);
    vec2 tile=vec2(uv.x*3.,uv.y*13.);
    tile.x+=mod(floor(tile.y),2.)*.5;
    float grout=1.-smoothstep(.017,.102,bayEdge(fract(tile)));
    vec3 masonry;
    if(brick){
      masonry=mix(family==5.?vec3(.41,.298,.205):vec3(.285,.112,.070),
                  family==5.?vec3(.66,.51,.365):vec3(.425,.218,.134),trimSeed);
      masonry*=mix(.86,1.14,bayNoise(floor(tile)));
      masonry+=vec3(.13,.132,.122)*grout*(1.-smoothstep(.015,.135,aa));
      // Subtle vertical rainwater stain under sills + recessed mortar depth
      float stain=smoothstep(.0,.35,q.y)*exp(-abs(q.x-.5)*6.5)*bayNoise(vec2(cell.x,lotKey+7.));
      masonry*=1.-.14*stain*nearDetail;
      masonry*=1.-.22*aaBand(.011,abs(q.x-.5)-(.5-side.x),aa);
      masonry=mix(masonry,vec3(.68,.58,.455),max(lintel,sill));
      stoneRelief=(lintel*.6+sill*.95)*(1.-mask);
    }else if(classic){
      masonry=mix(vec3(.48,.415,.335),vec3(.76,.68,.54),.21+.79*trimSeed);
      vec2 block=vec2(uv.x*1.,uv.y*5.);
      block.x+=.5*mod(floor(block.y),2.);
      float join=bayEdge(fract(block));
      float ashlarBevel=aaBand(.014,join-.018,aa*1.6);
      masonry*=.95+.075*bayNoise(floor(block))-.34*aaBand(.009,join,aa*1.35)+.09*ashlarBevel*nearDetail;
      masonry*=1.+.24*aaBand(.044,abs(q.x-.5)-.415,aa)-.31*aaBand(.018,abs(q.x-.5)-.367,aa);
      masonry*=1.+sill*.26-lintel*.26;
      stoneRelief=(sill*.85+ashlarBevel*.45)*(1.-mask);
    }else{
      masonry=stoneFrame?vec3(.35,.368,.384):bronzeFrame?vec3(.185,.112,.074):vec3(.084,.138,.172);
      masonry*=.86+.15*floorKey;
      float capping=aaBand(.023,abs(q.x-.5)-.49,aa);
      float ledge=aaBand(.016,abs(q.y-.5)-.47,aa*.9);
      float microSeam=aaBand(.005,abs(q.y-.5)-.458,aa*.8);
      masonry=mix(masonry,bronzeFrame?vec3(.50,.36,.21):vec3(.44,.49,.53),max(capping,ledge)*.88);
      masonry*=1.+.54*microSeam;
      masonry*=1.-.72*aaBand(.015,q.y-side.y+.02,aa*.7);
      // Anodized aluminum & bronze curtain-wall mullions catch crisp sun specular
      metalTrim=max(max(capping,ledge),innerGrid*mask)*(stoneFrame?.42:.88);
      stoneRelief=stoneFrame?(1.-mask)*.35:0.;
    }
    // Geometric reveal shade, with a bright projected sill and cast lintel.
    vec3 jamb=masonry*(.20+.56*smoothstep(.71,.99,frame.y));
    masonry=mix(masonry,jamb,clear);
    vec3 trim=office?(bronzeFrame?vec3(.19,.114,.078):vec3(.138,.178,.204)):vec3(.076,.071,.068);
    trim*=.50+.68*smoothstep(.02,.99,pane.y);
    trim+=vec3(.11,.12,.135)*aaBand(.006,pane.y-(brick?.492:.302),aa);
    masonry=mix(masonry,trim,mask);
    metalTrim=max(metalTrim,max(seal,innerGrid)*mask*(office?.82:.38));
    float inside=mask*(1.-max(seal,innerGrid));
    float venetian=baySeed>.52?.69*variation:baySeed>.34?.18:.025;
    float shade=1.-smoothstep(venetian-aa,venetian+aa,pane.y);
    float slats=1.-(.10+.19*nearDetail)*aaBand(.22,fract(pane.y*26.)-.5,aa*8.);

    vec3 backing=vec3(.026,.048,.070);
    vec3 blind=mix(vec3(.245,.222,.196),vec3(.45,.468,.448),variation);
    vec3 interior=mix(backing,blind*slats,shade);
    // The full room is shared by the two lights of a bay. A change of viewing
    // direction reveals the jamb, side wall, curtain, ceiling troffers and rear plane.
    vec2 roomUV=vec2(.5*mod(cell.x,2.)+.5*pane.x,pane.y);
    vec2 back=roomUV-.45*lean;
    vec2 w=clamp(back,.01,.99);
    float sideWall=smoothstep(-.06,.02,bayEdge(back));
    float fixture=aaBand(.018,back.y-.098,aa)*smoothstep(.18,.32,back.x)*(1.-smoothstep(.68,.82,back.x));
    float troffer2=aaBand(.014,back.y-.165,aa)*smoothstep(.26,.40,back.x)*(1.-smoothstep(.60,.74,back.x))*.55;
    float lampSeed=lit+.095*floorKey;
    float twilightGlow=max(buildingDusk,buildingNight);
    shadeLamp=smoothstep(0.91-.23*buildingDusk-.42*buildingNight-.055*buildingStorm,0.975-.19*buildingDusk-.35*buildingNight-.052*buildingStorm,lampSeed);
    vec3 tungsten=mix(vec3(1.,.59,.275),vec3(1.,.87,.66),variation);
    if(office&&baySeed>.64)tungsten=mix(tungsten,vec3(.73,.87,1.),.84);
    vec3 room=vec3(.185,.140,.098);
    if(nearDetail>.001&&inside>.0){
      float tileID=floor(baySeed*15.99);
      vec2 origin=vec2(mod(tileID,4.),floor(tileID*.25))*.25;
      vec3 furniture=textureGrad(citySkin,vec3(origin+.006+w*.238,10.),dxCity*1.84,dyCity*1.84).rgb;
      float ceiling=1.-smoothstep(-.24,.04,back.y);
      room=mix(vec3(.29,.235,.17)+ceiling*.16,furniture,sideWall);
      float pilaster=aaBand(.018,roomUV.x-.5-lean.x*.09,aa*.8);
      room*=1.-.68*pilaster;
      room+=vec3(.96,.92,.82)*(fixture+troffer2);
      interior=mix(interior,vec3(.009,.016,.025)+room*vec3(.45,.60,.77),nearDetail*(1.-shade)*.82);
    }
    float shadow=mix(.40,1.,smoothstep(.0,.14+aa,edge));
    if(office)shadow=.80+.20*shadow;
    roomLight=tungsten*inside*shadeLamp*shadow*mix(.96,1.38,twilightGlow)*mix(1.,1.48,buildingNight)*mix(.46,1.,nearDetail);
    roomLight*=mix(mix(vec3(.54),room*1.74+.11,nearDetail),vec3(.40*slats),shade);
    glassMask=inside;
    reflectivity=(office?.78:.44)*mix(.76,1.,variation)*(1.-.34*shade)*(1.-.54*shadeLamp)*shadow;
    paneTilt=(vec2(baySeed,variation)-.5)*.024+.011*(pane-.5);
    vec3 tinted=interior*shadow*(office?.82:1.);
    wall=vec4(mix(masonry,tinted,inside),1.);
    // Beyond a resolvable window, converge toward its integrated reflectance.
    float distant=smoothstep(.09,.30,aa);
    wall.rgb=mix(wall.rgb,office?vec3(.094,.128,.168):classic?vec3(.39,.348,.282):family==5.?vec3(.305,.226,.16):vec3(.174,.084,.066),distant*.88);
    wall.rgb*=.91+.12*trimSeed+.048*floorKey;
  }
`

export function facadeLight(sky){
  return `
    if(facade||retail){
      outgoingLight+=roomLight;
      vec3 n=normalize(faceDir), incident=normalize(faceWorld-cameraPosition);
      vec3 viewDir=-incident;
      vec3 sunN=normalize(sunHeading);
      vec3 refl=reflect(incident,n);
      float ndv=clamp(dot(viewDir,n),0.,1.);
      float fresnel=1.-ndv;
      float schlick=.04+.96*pow(fresnel,4.);
      float weather=clamp(buildingStorm,0.,1.);
      // Analytic PBR specular on anodized aluminum/bronze mullions, granite sills & wet masonry
      vec3 halfVec=normalize(sunN+viewDir);
      float ndh=max(0.,dot(n,halfVec));
      float ndl=smoothstep(-.05,.18,dot(n,sunN));
      if(metalTrim>.01){
        vec3 metalSpec=mix(vec3(.78,.86,.96),vec3(1.,.78,.54),float(layer.z==3.));
        float spec=pow(ndh,48.)*.55+pow(ndh,180.)*1.15;
        outgoingLight+=metalSpec*metalTrim*(spec*ndl*(1.-weather*.85)+schlick*.14*mix(mix(vec3(.42,.56,.74),vec3(.92,.64,.44),buildingDusk),vec3(.18,.28,.48),buildingNight));
      }
      if(stoneRelief>.01||buildingWet>.05){
        float stoneSpec=pow(ndh,22.)*(.16*stoneRelief+.24*buildingWet*(1.-glassMask))*ndl*(1.-weather*.75);
        outgoingLight+=mix(vec3(1.,.90,.76),vec3(.62,.76,.98),buildingNight)*stoneSpec;
      }
      if(glassMask>.01) {
        vec3 tangent=vec3(n.z,0.,-n.x);
        refl=normalize(refl+tangent*paneTilt.x+vec3(0.,paneTilt.y,0.));
        float high=smoothstep(.02,.81,refl.y);
        vec3 haze=mix(mix(vec3(.82,.85,.89),vec3(1.,.50,.30),buildingDusk),vec3(.05,.09,.18),buildingNight);
        vec3 dome=mix(haze,mix(mix(vec3(.18,.40,.72),vec3(.24,.18,.35),buildingDusk),vec3(.02,.045,.12),buildingNight),high);
        ${sky?`vec2 uv=vec2(atan(refl.x,-refl.z)*.159154943+.678,.5+max(0.,asin(clamp(refl.y,-1.,1.))-.047)*.318309886);
        dome=mix(dome,textureLod(citySky,uv,1.55).rgb,.60*(1.-buildingDusk)*(1.-buildingNight));`:''}
        dome=mix(dome,mix(vec3(.29,.345,.39),vec3(.05,.08,.14),buildingNight)*(1.-.41*high),weather*.87);
        vec3 reflected=glassView(refl,n,dome,faceWorld,windowAA);
        float sun=max(0.,dot(refl,sunN));
        reflected+=mix(vec3(1.,.84,.62),vec3(.58,.74,1.),buildingNight)*(pow(sun,96.)*.48+pow(sun,950.)*5.2)*(1.-weather)*mix(1.,.55,buildingNight);
        float gain=.68+.88*schlick+.24*buildingWet;
        reflected*=mix(vec3(.78,.89,.99),vec3(1.,.84,.68),float(layer.z==3.));
        outgoingLight+=reflected*reflectivity*glassMask*gain*vColor.rgb;
      }
    }
  `
}

// The two large sculptural elements have their own physical bounds. Pack them
// into the existing structural mesh so they also ride a detached roof section.
let library
function kit(){
  if(library)return library
  const byName=new Map()
  for(const {name,geometry,color} of model19('architecture21')){
    if(!byName.has(name))byName.set(name,{xyz:[],normal:[],tint:[],tri:[]})
    const part=byName.get(name),base=part.xyz.length/3,attr=geometry.attributes
    for(const n of attr.position.array)part.xyz.push(n)
    for(const n of attr.normal.array)part.normal.push(n)
    for(let i=0;i<attr.position.count;i++)part.tint.push(color.r,color.g,color.b)
    for(const i of geometry.index.array)part.tri.push(base+i)
  }
  for(const part of byName.values()){
    const geometry=new T.BufferGeometry()
    for(const [key,data] of [['position',part.xyz],['normal',part.normal],['color',part.tint]]){
      const attr=new T.Float32BufferAttribute(data,3)
      geometry.setAttribute(key,attr)
    }
    geometry.setIndex(part.tri)
    geometry.computeBoundingSphere()
    part.geometry=geometry
  }
  library=byName
  return library
}
export function equipment21(batch,part,t){
  if(!enabled19('architecture21')||t.astoria)return false
  const {kind,b}=part
  const name=kind==='cistern'?'Cistern':kind==='crown'&&t.style===1?'Cupola':''
  if(!name)return false
  const item=kit().get(name)
  const {xyz,normal,tint,tri}=item,k=batch.pos.length/3
  const sx=(b[3]-b[0])/4.72,sy=(b[4]-b[1])/(name==='Cupola'?7:8),sz=(b[5]-b[2])/4.72
  const x=(b[3]+b[0])*.5,z=(b[5]+b[2])*.5
  for(let i=0;i<xyz.length;i+=3){
    batch.pos.push(x+xyz[i]*sx,b[1]+xyz[i+1]*sy,z+xyz[i+2]*sz)
    const a=normal[i]/sx,h=normal[i+1]/sy,d=normal[i+2]/sz,s=1/Math.sqrt(a*a+h*h+d*d)
    batch.norm.push(a*s,h*s,d*s)
    batch.tint.push(tint[i],tint[i+1],tint[i+2])
    batch.uv.push(0,0,-1)
  }
  for(const i of tri)batch.idx.push(i+k)
  return true
}
const cosine=[0,0,1,-1],sine=[1,-1,0,0]
const ranges={
  Escape:[136,91],
  Balcony:[112,163],
  AirBox:[95,128],
  Pier:[87,460],
  Mechanical:[210,49],
  Condenser:[155,78]
}
// Near-field detail is a small instanced pool. Re-populate it on movement
// rather than baking hundreds of thousands of vertices into every city block.
// Each facade fitting is attached to one specific structural cell.
export function neighborhood(scene,towers){
  if(!enabled19('architecture21'))return {sync(){},dispose(){}}
  const objects=new Map()
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.48})
  for(const [name,[range,size]] of Object.entries(ranges)){
    const geometry=kit().get(name).geometry.clone()
    const mesh=new T.InstancedMesh(geometry,material,size)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name='Westbank • '+name
    mesh.castShadow=mesh.receiveShadow=true
    mesh.count=0
    objects.set(name,{mesh,size,range2:range*range,items:[]})
  }
  const descriptors=[],byTower=new Map()
  for(const t of towers){
    if(t.astoria||t.hotel||t.shapes.some(s=>s.kind==='deck'))continue
    const list=[],style=t.style,classic=style===1||style===2||style===5
    const {nx,nz,x,z,stepX,stepZ,base,back}=t
    function add(name,x,y,z,f,sx=1,sy=1,sz=1,key=-1,part=null){
      list.push({entry:objects.get(name),x,y,z,f,sx,sy,sz,key,part,t,range:0})
    }
    for(const p of t.shapes){
      const b=p.b
      if(p.kind==='plant'){
        add('Mechanical',x,b[1],z,2,(b[3]-b[0])*.084,(b[4]-b[1])*.341,(b[5]-b[2])*.084,-1,p)
      }else if(p.kind==='vent'){
        add('Condenser',(b[0]+b[3])*.5,b[1],(b[2]+b[5])*.5,2,(b[3]-b[0])*.267,(b[4]-b[1])*.85,(b[5]-b[2])*.267,-1,p)
      }
    }
    for(let f=0;f<4;f++){
      const n=f<2?nz:nx,span=f<2?stepZ:stepX
      const u=(t.seed||t.id||1)+17*f
      const prime=1+u%Math.max(1,n-2),tall=Math.min(t.layers[0].end,13)
      const escapes=classic&&style!==1&&u%3!==0
      const terraces=style===4||style===5&&u%3===0
      const first=1+u%2
      for(let floor=1;floor<tall;floor++){
        for(let i=0;i<n;i++){
          const a=(i+.5-n*.5)*span
          const xw=f===0?base+t.w:f===1?base:x+a*cosine[f]
          const zw=f===2?back+t.d:f===3?back:z-a*sine[f]
          const col=f===0?nx-1:f===1?0:f===2?i:nx-1-i
          const row=f===0?nz-1-i:f===1?i:f===2?nz-1:0
          const y=floor*4,key=(floor*nz+row)*nx+col
          const fit=(name,dy,width=1,shift=0)=>add(name,
            xw-sine[f]*.027+cosine[f]*shift,y+dy,zw-cosine[f]*.027-sine[f]*shift,f,width,1,1,key)
          if(escapes&&i===prime&&floor>=2&&floor+1<tall){
            fit('Escape',.21,span*.246)
          }else if(terraces&&i%4===first&&floor>1){
            fit('Balcony',.14,span*.245)
          }else if(classic&&(i*137+floor*113+u)%11<2){
            fit('AirBox',.49,1,i%2?.95:-.95)
          }
          if(style===1&&floor<=6&&(i%4===0||i===n-1))fit('Pier',0,span*.25)
        }
      }
    }
    descriptors.push({t,list});byTower.set(t,list)
  }
  if(!descriptors.length){
    for(const {mesh:m} of objects.values()){m.geometry.dispose();m.dispose()}
    material.dispose()
    return {sync(){},dispose(){}}
  }
  for(const {mesh} of objects.values())scene.add(mesh)
  const eye=new T.Vector3(1e7,0,0),m=new T.Matrix4(),fallback=new T.Vector3(0,2,320)
  const sorter=(a,b)=>a.range-b.range
  function sync(force=false){
    const camera=scene.userData.crowdCamera?.position||fallback
    if(!force&&eye.distanceToSquared(camera)<144)return
    eye.copy(camera)
    for(const rec of objects.values())rec.items.length=0
    for(const {t,list} of descriptors){
      if(Math.abs(t.x-eye.x)>245||Math.abs(t.z-eye.z)>245)continue
      for(const row of list){
        const {x,y,z,key,part,entry}=row
        if(part?.gone||key>=0&&t.grid&&!t.grid[key])continue
        const dist=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
        if(dist>entry.range2)continue
        row.range=dist
        entry.items.push(row)
      }
    }
    for(const {mesh,size,items} of objects.values()){
      if(items.length>size)items.sort(sorter)
      mesh.count=Math.min(size,items.length)
      mesh.visible=mesh.count>0
      if(!mesh.count)continue
      for(let i=0;i<mesh.count;i++){
        items[i].slot=i
        const {x,y,z,sx,sy,sz,f}=items[i],c=cosine[f],s=sine[f]
        m.set(c*sx,0,s*sz,x, 0,sy,0,y, -s*sx,0,c*sz,z, 0,0,0,1)
        mesh.setMatrixAt(i,m)
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  // A cut only invalidates sockets on the affected building. Remove
  // those immediately, leaving distance sorting for the next camera move.
  function prune(t){
    const rows=byTower.get(t)
    if(!rows||!t.grid)return
    for(const row of rows){
      if(!row.part?.gone&&(row.key<0||t.grid[row.key]))continue
      const {mesh,items}=row.entry,i=row.slot
      if(i==null||i>=mesh.count||items[i]!==row)continue
      const last=--mesh.count
      if(i!==last){
        const moved=items[last]
        items[i]=moved;moved.slot=i
        mesh.getMatrixAt(last,m);mesh.setMatrixAt(i,m)
        mesh.instanceMatrix.needsUpdate=true
      }
      items[last]=row;row.slot=last
      mesh.visible=mesh.count>0
    }
  }
  sync(true)
  return {sync,prune,dispose(){
    for(const {mesh} of objects.values()){scene.remove(mesh);mesh.geometry.dispose();mesh.dispose()}
    material.dispose()
  }}
}
