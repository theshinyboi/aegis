import * as T from 'three'

// Tileable fractal density for free camera movement in every direction.
// Only the density field is baked. Lighting, wind, coverage and parallax
// are evaluated in world coordinates along the current viewing ray.
function density(){
  let seed=120711
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const size=64,N=size*size*size,a=new Float32Array(N)
  let weight=1,amplitude=0
  for(let n=4;n<=64;n*=2){
    const len=n*n*n
    const cloud=new Float32Array(len)
    for(let k=0;k<len;k++)cloud[k]=noise()
    if(n===size){
      for(let k=0;k<N;k++)a[k]+=weight*cloud[k]
    }else{
      const fract=new Float32Array(size),base=new Int32Array(size),next=new Int32Array(size)
      for(let i=0;i<size;i++){
        const v=i*n/size,b=v|0,t=v-b
        base[i]=b;next[i]=(b+1)%n;fract[i]=t*t*(3-2*t)
      }
      let i=0
      for(let z=0;z<size;z++)for(let y=0;y<size;y++){
        const f=fract[y],g=fract[z],y0=base[y]*n,y1=next[y]*n,z0=base[z]*n*n,z1=next[z]*n*n
        const A=y0+z0,B=y1+z0,C=y0+z1,D=y1+z1
        for(let x=0;x<size;x++){
          const s=base[x],t=next[x],u=fract[x]
          const low=(cloud[A+s]*(1-u)+cloud[A+t]*u)*(1-f)+(cloud[B+s]*(1-u)+cloud[B+t]*u)*f
          const high=(cloud[C+s]*(1-u)+cloud[C+t]*u)*(1-f)+(cloud[D+s]*(1-u)+cloud[D+t]*u)*f
          a[i++]+=weight*(low*(1-g)+high*g)
        }
      }
    }
    amplitude+=weight;weight*=.53
  }
  const bytes=new Uint8Array(N),scale=255/amplitude
  for(let k=0;k<N;k++){
    const v=a[k]*scale
    bytes[k]=v>255?255:v
  }
  const map=new T.Data3DTexture(bytes,size,size,size)
  map.format=T.RedFormat
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
export function stratus(depth){
  let cloudTex=null
  const u={storm:{value:0},rain:{value:0},mist:{value:0},sunDir:{value:new T.Vector3()},depth:{value:depth},clouds:{value:null},rays:{value:new T.Matrix4()},origin:{value:new T.Vector3()},clock:{value:0},dusk:{value:0},night:{value:0}}
  // Render reduced resolution cleanly above the skyline, then resolve against
  // full-resolution depth in the lens pass so buildings are never sliced or smeared.
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  const mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,
    vertexShader:`
    varying vec2 v;varying vec3 dir;uniform mat4 rays;
    void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);dir=(rays*vec4(position.xy,1.,1.)).xyz;}`,
    fragmentShader:`
    varying vec2 v;varying vec3 dir;uniform sampler2D depth;
    uniform highp sampler3D clouds;
    uniform vec3 origin,sunDir;uniform float clock,dusk,night,storm,rain,mist;
    void main(){
      gl_FragColor=vec4(0.);
      float rawD=texture2D(depth,v).r;
      float z=.2/max(1e-5,1.-.99997826*rawD);
      if(z<115.)return;
      float m=length(dir);
      vec3 ray=dir/m;
      float dy=abs(ray.y)<.0001?(ray.y<0.?-.0001:.0001):ray.y;
      // Keep the stratus deck cleanly above Manhattan skyscraper roofs (~205-355 m)
      // and safely below Meridian Skyport (400 m) even in storms/mist.
      float lift=28.*(1.-storm)-mist*18.;
      vec2 band=vec2(198.,338.)+lift;
      vec2 range=(band-origin.y)/dy;
      float nearExit=max(18.,min(range.x,range.y));
      float farExit=min(2400.,max(range.x,range.y));
      bool isSky=z>6000.;
      float sceneDist=isSky?2400.:min(2400.,z*m);
      float t0=nearExit;
      float t1=min(sceneDist,farExit);
      if(t1<=t0)return;
      float span=min(1400.,t1-t0);
      t1=t0+span;
      const int STEPS=24;
      float stepLen=span/float(STEPS);
      float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float t=t0+stepLen*(.28+.36*offset);
      float sun=clamp(dot(ray,sunDir),0.,1.);
      vec3 shade=mix(mix(vec3(.34,.46,.62),vec3(.28,.19,.32),dusk),vec3(.04,.065,.13),night);
      vec3 light=mix(mix(vec3(1.,.93,.85),vec3(1.32,.62,.42),dusk),vec3(.24,.34,.56),night);
      light+=mix(vec3(.72,.48,.32),vec3(.22,.34,.58),night)*pow(sun,9.);
      light=mix(light,mix(vec3(.58,.65,.73),vec3(.12,.17,.25),night),storm*.94);
      shade=mix(shade,mix(vec3(.13,.185,.247),vec3(.025,.038,.075),night),storm);
      shade*=1.-.43*rain;light*=1.-.45*rain;
      vec4 sum=vec4(0.);
      for(int i=0;i<STEPS;i++){
        vec3 p=origin+t*ray;
        vec3 uvw=(p+vec3(clock*2.7,0.,clock*1.1))*vec3(.00155,.0052,.0021);
        float s=texture(clouds,uvw).r;
        float height=p.y-lift+14.*s;
        float layer=max(1.-abs(height-236.)/24.,1.-abs(height-296.)/28.);
        layer=clamp(layer,0.,1.);
        if(layer>.002){
          float noise=texture(clouds,uvw*3.15+vec3(.11,.23,.44)).r;
          float d=smoothstep(.49,.705,.78*s+.22*noise-.135*(1.-layer)+storm*.132);
          if(d>.003){
            float clearance=isSky?1.:smoothstep(18.,84.,sceneDist-t);
            float distFade=smoothstep(24.,96.,t)*(1.-smoothstep(1450.,2400.,t));
            float ext=clamp(.038*d*stepLen*layer*layer*clearance*distFade,0.,1.8);
            float a=1.-exp(-ext);
            float illumination=clamp(.64+1.87*(s-texture(clouds,uvw+sunDir*vec3(.092,.162,.083)).r)-.41*d,.05,.97);
            sum.rgb+=(1.-sum.a)*a*mix(shade,light,illumination);
            sum.a=clamp(sum.a+(1.-sum.a)*a,0.,.96);
          }
        }
        t+=stepLen;
        if(sum.a>.95)break;
      }
      gl_FragColor=clamp(sum,0.,1.)*mix(mix(.44,.64,dusk),mix(.78,.42,night),max(storm,night));
    }`})
  let lastW=0,lastH=0
  return {mat,target,setup(camera,time,evening,w,h,climate,level=2,qualityScale=1){
    if(level>0&&!cloudTex){cloudTex=density();u.clouds.value=cloudTex}
    u.storm.value=climate.storm.value
    u.rain.value=climate.rain.value
    u.mist.value=climate.mist.value
    u.sunDir.value.copy(climate.sunDir.value)
    const sw=Math.max(1,Number(w)||1),sh=Math.max(1,Number(h)||1)
    const width=Math.max(1,Math.min(Math.round(320*level*qualityScale),Math.round(sw*.22*level*qualityScale)))
    const height=Math.max(1,Math.round(sh*width/sw))
    if(width!==lastW||height!==lastH){
      lastW=width;lastH=height
      target.setSize(width,height)
    }
    u.origin.value.copy(camera.position)
    u.rays.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse)
    u.clock.value=climate.clock.value;u.dusk.value=evening;u.night.value=climate.night?.value??0
  }}
}

