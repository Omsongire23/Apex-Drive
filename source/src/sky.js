import * as T from 'three'
import {randomSource} from './map.js'

const sun=new T.Vector3(-0.376,0.145,-1).normalize()
function noiseTexture(){
  const size=256, bytes=new Uint8Array(size*size*4), rand=randomSource(442)
  for (let i=0;i<bytes.length;i++) bytes[i]=rand()*256
  const map=new T.DataTexture(bytes,size,size,T.RGBAFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

const skyVertex=`
varying vec3 ray;
void main(){
  ray=position;
  vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
  gl_Position=p.xyww;
}`
const skyFragment=`
uniform sampler2D noiseMap;
uniform vec3 solar;
uniform float daylight;
uniform float dusk;
varying vec3 ray;

float field(vec2 p) {
  vec4 a=texture2D(noiseMap,p);
  vec4 b=texture2D(noiseMap,p*5.1+.5);
  return a.r*.49 + texture2D(noiseMap,p*2.15).g*.23 + b.r*.146 +
    texture2D(noiseMap,p*11.).a*.079 + texture2D(noiseMap,p*26.).b*.055;
}
void main(){
  vec3 d=normalize(ray);
  float h=max(d.y,0.);
  float dst=distance(d,solar);
  float low=exp(-h*6.6);
  vec3 top=vec3(.095,.428,.802);
  vec3 sky=mix(vec3(.59,.802,.95),top,smoothstep(.04,.42,h));
  sky=mix(sky,vec3(1.,.758,.687),low);
  sky=mix(sky,vec3(1.,.605,.384),exp(-dst*2.75)*.86);
  sky=mix(sky,mix(vec3(.15,.53,.87),vec3(.79,.91,1.),low),daylight);
  sky=mix(sky,mix(vec3(.105,.12,.30),vec3(.98,.523,.55),low)+vec3(.22,.08,.1)*exp(-dst*3.),dusk);
  if(d.y>0.){
    vec2 p=d.xz/(h+.047);
    p=mat2(.82,.57,-.57,.82)*p;
    p*=vec2(.0058,.021);
    float density=field(p+.31);
    float glow=1.-smoothstep(.02,.9,dst);
    float fog=smoothstep(.03,.115,h);
    float body=smoothstep(.54,.7,density);
    float dim=field(p+vec2(.0008,-.0017));
    vec3 lit=mix(vec3(1.,.933,.91),vec3(1.,.82,.57),glow);
    vec3 shade=mix(vec3(.66,.686,.858),vec3(.96,.53,.40),glow);
    lit=mix(lit,vec3(.98,.99,1.),daylight);
    lit=mix(lit,vec3(.78,.51,.62),dusk);
    shade=mix(shade,vec3(.34,.24,.45),dusk);
    vec3 cloud=mix(lit,shade,smoothstep(.47,.74,dim)*.88);
    sky=mix(sky,cloud,(body*.74+.24*smoothstep(.45,.7,density))*fog);
    float mist=field(p*vec2(.64,1.8)-.13);
    sky=mix(sky,lit,smoothstep(.55,.81,mist)*.22*fog);
  }
  sky+=vec3(.15,.12,.045)*exp(-7.*dst)+vec3(.68,.44,.17)*exp(-19.*dst);
  sky=mix(sky,vec3(1.,1.,.9),1.-smoothstep(.044,.046,dst));
  gl_FragColor=vec4(sky,1.);
}`

const seaFragment=`
varying vec3 wp;
uniform float clock;
uniform sampler2D noiseMap;
uniform vec3 solar;
uniform float daylight;
uniform float dusk;
void main(){
  vec3 eye=wp-cameraPosition;
  float dist=length(eye);
  vec3 d=eye/dist;
  vec2 q=wp.xz;
  q=mat2(.915,.404,-.404,.915)*q;
  vec2 uv=vec2(.0032,.018)*q;
  float a=texture2D(noiseMap,uv+clock*.004).g;
  float b=texture2D(noiseMap,uv*vec2(.35,.54)-vec2(.015,.006)*clock).r;
  float c=texture2D(noiseMap,uv*vec2(.115,.22)+vec2(.013,.004)*clock).a;
  float ripple=a*.29+b*.37+c*.34;
  vec3 ocean=mix(vec3(.07,.62,.69),vec3(.081,.50,.645),smoothstep(.1,.55,1.+d.y));
  ocean=mix(ocean,vec3(.96,.746,.74),exp(20.*d.y));
  ocean+=.13*(ripple-.47)+.087*smoothstep(.65,.85,ripple);
  float dx=length(normalize(d.xz)-normalize(solar.xz));
  float lobe=exp(-dx*4.)*exp(1.7*d.y);
  float band=exp(-dx*14.);
  ocean=mix(ocean,vec3(1.,.65,.36),lobe*.82);
  float spec=smoothstep(.69,.72,ripple+band*.32+min(d.y+.10,0.)*.28);
  ocean+=vec3(1.,.84,.51)*(spec*lobe*1.6+.83*band*lobe);
  ocean=mix(ocean,vec3(.98,.835,.794),smoothstep(550.,2700.,dist));
  ocean=mix(ocean,ocean*vec3(.65,.92,1.11)+vec3(.05,.12,.19),daylight);
  ocean=mix(ocean,ocean*vec3(.76,.53,.83)+vec3(.09,.01,.06),dusk);
  gl_FragColor=vec4(ocean,1.);
}`
export function createSky(scene,renderer){
  const noiseMap=noiseTexture()
  const uniforms={daylight:{value:0},dusk:{value:0},solar:{value:sun},noiseMap:{value:noiseMap},clock:{value:0}}
  const dome=new T.Mesh(new T.BoxGeometry(2,2,2), new T.ShaderMaterial({
    uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,depthWrite:false,side:T.BackSide
  }))
  dome.frustumCulled=false
  dome.renderOrder=8
  scene.add(dome)
  const water=new T.Mesh(new T.PlaneGeometry(20000,20000),new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 wp;void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,fragmentShader:seaFragment
  }))
  water.rotation.x=-Math.PI/2
  water.renderOrder=4
  scene.add(water)
  scene.fog=new T.FogExp2(0xffcdb8,.00147)
  // Render the sky once for reflections on the bodywork and glass.
  const reflection=new T.Scene()
  const mirrorSky=dome.clone()
  mirrorSky.material=dome.material.clone()
  mirrorSky.material.fragmentShader=skyFragment.replace('gl_FragColor=vec4(sky,1.);',`
    sky=mix(vec3(.22,.19,.225),sky,smoothstep(-.12,.01,d.y));
    gl_FragColor=vec4(pow(sky,vec3(2.2)) + vec3(2.3,1.9,1.4)*exp(-dst*24.),1.);
  `)
  mirrorSky.material.uniforms=uniforms
  reflection.add(mirrorSky)
  const target=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType})
  const reflect=()=>new T.CubeCamera(.1,20,target).update(renderer,reflection)
  reflect()
  scene.environment=target.texture
  scene.environmentIntensity=.85
  const hemi=new T.HemisphereLight(0xfff3f1,0x9f87ac,1.54)
  const light=new T.DirectionalLight(0xffe1ae,2.52)
  light.castShadow=true
  light.shadow.mapSize.setScalar(2048)
  Object.assign(light.shadow.camera,{near:15,far:245,top:58,bottom:-58,left:-58,right:58})
  light.shadow.normalBias=.025
  light.shadow.bias=-.00024
  light.shadow.radius=1.7
  scene.add(hemi,light,light.target)
  let last=-1
  const offset=new T.Vector3()
  const update=(time,car,mode=0)=>{
    if(mode!==last){
      uniforms.daylight.value=mode===1?1:0
      uniforms.dusk.value=mode===2?1:0
      sun.set(-.376,[.145,.48,.056][mode],-1).normalize()
      scene.fog.color.set([0xffcdb8,0xb7dafa,0xbc829c][mode])
      scene.environmentIntensity=[.85,1.02,.56][mode]
      hemi.color.set([0xfff3f1,0xeef5ff,0xafb5ff][mode])
      hemi.intensity=[1.54,1.82,1.32][mode]
      light.color.set([0xffe1ae,0xfff6e5,0xff9774][mode])
      light.intensity=[2.52,2.26,1.95][mode]
      offset.set(-69,[45,94,38][mode],-100)
      last=mode
    }
    uniforms.clock.value=time
    light.target.position.set(Math.round(car.x/4)*4,Math.round(car.y/4)*4,Math.round(car.z/4)*4)
    light.position.copy(light.target.position).add(offset)
  }
  update.restore=reflect
  return update
}
