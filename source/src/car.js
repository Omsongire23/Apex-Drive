import * as THREE from 'three'
import { buildSpecial } from './special-bodies.js'

const PI = Math.PI
const scale = (a, b, t) => a + (b - a) * t
const steps = (n, a = 0, b = 1) => Array.from({length:n+1}, (_,i) => scale(a,b,i/n))
const clamp = t => Math.max(0,Math.min(1,t))
const vec = p => new THREE.Vector3(...p)
const gray = n => new THREE.Color(n, n, n)
const white = 0xffffff

// Assemble the bodywork once, with one indexed mesh per finish. Grid stations
// share normals along each panel and split them at hard folds in the metal.
class Finish {
  constructor(material) {
    this.material = material
    this.pos = []
    this.colors = []
    this.indices = []
  }
  point(p,c) {
    this.pos.push(...p)
    const color = c?.isColor ? c : new THREE.Color(c)
    this.colors.push(color.r,color.g,color.b)
  }
  grid(us, vs, vertex, color = white) {
    const row = vs.length
    for (let i=0; i<us.length; i++) for (let j=0; j<row; j++) {
      const u=us[i], v=vs[j], k=this.pos.length/3
      this.point(vertex(u,v), typeof color==='function' ? color(u,v) : color)
      if (i && j) this.indices.push(k-1-row,k-1,k,k-1-row,k,k-row)
    }
  }
  geometry(geometry, center, color=white, rot) {
    const k = this.pos.length/3
    if(rot) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)))
    geometry.translate(...center)
    const points = geometry.attributes.position
    for (let i=0;i<points.count;i++) this.point([points.getX(i),points.getY(i),points.getZ(i)],color)
    if (geometry.index) for (const i of geometry.index.array) this.indices.push(i+k)
    else for (let i=0;i<points.count;i++) this.indices.push(i+k)
    geometry.dispose()
  }
  box(center,size,color,rot) {
    this.geometry(new THREE.BoxGeometry(...size), center, color, rot)
  }
  seam(points,r,color,segments=5) {
    const line = new THREE.CatmullRomCurve3(points.map(vec))
    this.geometry(new THREE.TubeGeometry(line, Math.max(3,points.length-1),r,segments,false),[0,0,0],color)
  }
  finish(group) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    this.pos = this.colors = this.indices = null
    const mesh = new THREE.Mesh(g, this.material)
    group?.add(mesh)
    return mesh
  }
}

function curve(keys,t) {
  let i=1
  while(i<keys.length-1 && keys[i][0]<t) i++
  const a=keys[i-1], b=keys[i], f=clamp((t-a[0])/(b[0]-a[0]))
  return a.slice(1).map((v,j)=>scale(v,b[j+1],f))
}

function texture(w,h,paint) {
  const canvas = document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d'),w,h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function plane(group,material,w,h,x,y,z) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material)
  mesh.position.set(x,y,z)
  group.add(mesh)
  return mesh
}

const axle=1.39, tire=.356, track=.837
const sides=[-1,1]
const black=0x101321, rubber=0x10111a, angled=0x26293c, edge=0x42465c
const standard = opts => new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,...opts})
const flat = opts => new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true,...opts})

// Width, center elevation and crown of the fender at each longitudinal station.
const stations=[
  [-2.24,.904,.625,.024],[-2.15,.948,.671,.054],[-1.99,.972,.714,.077],
  [-1.82,.990,.748,.096],[-1.58,1.005,.78,.122],[-1.39,1.008,.789,.128],
  [-1.15,.99,.802,.097],[-.94,.96,.814,.048],[-.67,.934,.822,.012],
  [-.22,.922,.818,.008],[.22,.934,.818,.032],[.64,.96,.823,.071],
  [.90,1.005,.844,.1],[1.18,1.038,.866,.105],[1.4,1.046,.883,.091],
  [1.67,1.039,.89,.056],[1.9,1.018,.893,.025],[2.11,.998,.88,.009],
  [2.20,.983,.89,.002],[2.25,.96,.905,0]
]
const arch = (z,r=.392) => {
  const d=Math.abs(Math.abs(z)-axle)
  return d>r ? .158 : tire+Math.sqrt(r*r-d*d)
}

function hood(s,z,u) {
  const [w,y,h] = curve(stations,z)
  const k = curve([[0,0],[.48,.06],[.61,.21],[.75,.76],[.86,1],[.937,.92],[.98,.73],[1,.51]],u)[0]
  const round = u**4
  return [s*u*w, y+h*k-round*.047,z-round*.112*clamp((Math.abs(z)-1.95)*4)*Math.sign(z)]
}

function flank(s,z,t) {
  const [x,y,d]=hood(s,z,1)
  const k=clamp((.99-Math.abs(z))*4)
  const bevel=clamp((Math.abs(z)-1.9)*3)
  return [x-s*(.076*k*t + .018*Math.sin(t*PI)*(1-bevel)), scale(y,arch(z),t),d]
}

function shell(paint,trim,led) {
  const zs=[...new Set([...stations.map(p=>p[0]),...steps(8,.26,.964), ...sides.flatMap(s=>[
    s*(axle-.393),s*(axle+.393),
    ...steps(20,0,PI).map(a=>s*axle+.392*Math.cos(a))
  ])])].sort((a,b)=>a-b)
  const us = [0,.18,.36,.48,.55,.61,.68,.75,.81,.86,.91,.937,.96,.98,.99,1]
  trim.box([0,.216,.018],[1.563,.147,4.22],black)
  for(const s of sides) {
    paint.grid(zs,us,(z,u)=>hood(s,z,u),(z,u)=>gray(1+.05*u-.42*clamp(1-Math.abs(z-1.978)*4.8)*clamp((.96-u)*7)))
    paint.grid(zs,[0,.08,.23,.6,.86,1],(z,t)=>flank(s,z,t),(_,t)=>gray(1-t*.5))
    trim.grid(zs,[0,1],(z,t)=>{
      const [x,y,d]=flank(s,z,1)
      return [x-s*t*.35,y-.01*t,d]
    },black)
    for(const f of sides) {
      const lip = a => [s*(curve(stations,f*axle+.392*Math.cos(a))[0]+.003),
        tire+.392*Math.sin(a), f*axle+.392*Math.cos(a)]
      const arc = steps(19,0,PI).map(lip)
      arc.unshift([arc[0][0],.165,arc[0][2]])
      arc.push([arc.at(-1)[0],.165,arc.at(-1)[2]])
      paint.seam(arc,.012,gray(.93))
      trim.seam(arc.map(([x,y,z])=>[x-s*.009,y-.014,z]),.012,rubber)
    }
    // Narrow rocker panel, door shut lines, side scoop and flush door handles.
    trim.box([s*.886,.148,0],[.19,.081,2.014],black)
    paint.grid(steps(15,-.99,.99),[0,.135,.78,1],(z,t)=>{
      const [x,y,d]=flank(s,z,.865)
      return [scale(x+s*.012,s*.981,t),scale(y,.148,t),d]
    },(_,t)=>gray(.6+.38*t))
    trim.seam([[-.722,.02],[-.695,.52],[-.618,.84],[-.15,.85],[.24,.846],
      [.52,.463],[.603,.057]].map(([z,t])=>{
      const [x,y,d]=flank(s,z,t)
      return [x+s*.002,y,d]
    }),.0045,0x392317)
    trim.grid([.332,.436,.574,.676,.744,.801,.858,.915,.94],[0,.14,.5,.8,1],(z,t)=>{
      const [lo,hi]=curve([[.332,.791,.797],[.67,.311,.757],[.85,.247,.719],[.94,.304,.378]],z)
      const [x,y,d]=flank(s,z,scale(lo,hi,t))
      return [x+s*.013,y,d]
    },(_,t)=>t===0?edge:0x0c0d18)
    for (let i=0; i<3; i++) {
      trim.grid(steps(4,.658-i*.058,.908-i*.016),[0,.026],(z,t)=>{
        const [x,y]=flank(s,z,.361+i*.113+t)
        return [x+s*.022,y,z]
      },(_,t)=>t===0?edge:angled)
    }
    trim.box([s*.95,.767,.419],[.026,.026,.158],black,[0,s*.052,0])
    trim.box([s*.957,.773,.407],[.019,.009,.123],edge,[0,s*.052,0])
    // Inset swept LED headlamp housings and long hood creases.
    const lens = (u,t,d) => {
      const z=-2.235+.12*t+.192*(u-.56)+.37*t*(u-.56)
      const [x,y,l]=hood(s,z,u)
      return [x,y+d,l]
    }
    trim.grid(steps(14,.55,.974),[0,.13,.8,1],(u,t)=>lens(u,t,.009),(_,t)=>t===0?edge:black)
    for (const t of [.17,.49]) led.seam(steps(10,.604,.931).map(u=>lens(u,t,.022)),.012,0xf1ffff)
    paint.seam(steps(9,-2.19,-.967).map(z=>hood(s,z,.516+(-z-2.19)*.092)),.009,gray(.92))
    trim.seam(steps(9,-2.14,-.94).map(z=>hood(s,z,.561+(-z-2.19)*.069)),.003,0x6d4823)
  }
}

function cabin(paint,glass,trim,led) {
  // [z, roof line, half roof width, half base width, sill]
  const canopy=[
    [-1.136,.781,.639,.718,.755],[-.966,.878,.682,.789,.798],
    [-.843,.972,.679,.799,.803],[-.639,1.094,.669,.8,.808],
    [-.349,1.241,.631,.796,.809],[-.225,1.292,.618,.792,.812],
    [-.091,1.321,.608,.787,.812],[.141,1.337,.598,.785,.815],
    [.404,1.333,.589,.795,.848],[.546,1.319,.582,.797,.865],
    [.679,1.289,.573,.798,.881],[.936,1.21,.56,.796,.913],
    [1.16,1.128,.556,.785,.925],[1.428,1.022,.569,.773,.921],
    [1.59,.952,.585,.744,.906],[1.716,.877,.597,.714,.863]
  ]
  const zs=canopy.map(c=>c[0])
  const roof = (s,z,u) => {
    const [y,r,w,h]=curve(canopy,z)
    if (u<=1) return [s*u*r,y-.047*u**2,z+.051*u*u*clamp(-z*3)]
    const t=u-1
    return [s*scale(r,w,t)+s*Math.sin(t*PI)*.015,scale(y-.047,h,t),z+.051*clamp(-z*3)]
  }
  const us=[0,.22,.46,.62,.77,.86,.92,.968,1,1.031,1.11,1.38,1.7,2]
  for (const s of sides) {
    glass.grid(zs,us,(z,u)=>roof(s,z,u),(z,u)=>new THREE.Color(u<=1?0xd8e5ff:0x7a89a7).multiplyScalar(
      u>1 ? .6 : scale(1,.5,clamp((z-.684)*1.82))))
    // Curved roof sheet wraps over the side glass.
    paint.grid(zs.slice(5,10),us.slice(0,11),(z,u)=>{
      const [x,y,d]=roof(s,z,u)
      return [x+s*.004*u,y+.008,d]
    })
    const pillar = (z,u) => {
      const [x,y,d]=roof(s,z,u)
      return [x+s*.01*Math.min(1,u),y+.009,d]
    }
    paint.seam(zs.slice(0,7).map(z=>pillar(z,1.04)),.031)
    trim.seam(zs.slice(1,10).map(z=>pillar(z,1.137)),.014,black)
    trim.seam(zs.slice(0,-1).map(z=>pillar(z,1.961)),.014,black)
    trim.seam([1.1,1.3,1.6,1.98].map(u=>pillar(.306+.112*(u-1),u)),.015,black)
    paint.grid(zs.slice(9),[.925,.97,1,1.11,1.32,1.64,2],(z,u)=>{
      const q = z+Math.max(0,u-1)*.42*clamp((1.59-z)*1.65)
      const [x,y,d]=pillar(q,u)
      return [x+s*.025*Math.max(0,u-1),y,d]
    })
    trim.seam(zs.slice(9,-1).map(z=>pillar(z,.895)),.009,0x171826)
    for (let i=0;i<4;i++) {
      const z=1.3+.063*i
      trim.seam(steps(3,.074,.789).map(u=>{
        const [x,y,d]=roof(s,z,u)
        return [x,y+.007,d]
      }),.012,black)
    }
    trim.seam(zs.slice(9,-1).map(z=>{
      const [x,y,d]=roof(s,z,.813)
      return [x,y+.005,d]
    }),.004,edge)
    // Mirror pedestals and streamlined mirror caps.
    trim.seam([[s*.774,.864,-.633],[s*.856,.906,-.592],[s*.963,.944,-.588]],.032,black,7)
    const mirror=[s*1.003,.962,-.598]
    trim.geometry(new THREE.SphereGeometry(1,12,8).scale(.126,.065,.073),mirror,black)
    paint.geometry(new THREE.SphereGeometry(1,12,6).scale(.13,.052,.072),
      [mirror[0],.987,-.606])
    glass.geometry(new THREE.SphereGeometry(1,10,6).scale(.094,.043,.022),
      [mirror[0],.955,-.543],0x8896ad)
  }
  trim.seam(steps(12,-.97,.97).map(u=>roof(Math.sign(u),-.239,Math.abs(u))),.014,black)
  trim.seam(steps(12,-.94,.94).map(u=>roof(Math.sign(u),.562,Math.abs(u))),.013,black)
  led.seam(steps(8,-.45,.45).map(u=>roof(Math.sign(u),.575,Math.abs(u))),.012,0xff2725)
}

function fascias(paint,trim,metal,led,brakes,pipes) {
  for (const s of sides) {
    // Each strip follows the curve of the bumper and sweeps up at its edge.
    function strip(finish,keys,color,depth=0,front=false) {
      const xs=[]
      for(let i=1;i<keys.length;i++){
        const a=keys[i-1][0], b=keys[i][0]
        xs.push(...steps(Math.ceil((b-a)*15),a,b).slice(0,-1))
      }
      xs.push(keys.at(-1)[0])
      finish.grid(xs,[0,1],(x,t)=>{
        const [lo,hi] = curve(keys,x)
        const y=scale(lo,hi,t)-.047*x**4
        return front ? [s*x*.904,y,-2.24-depth+.112*x**4] : [s*x*.96,y,2.25+depth-.112*x**4]
      },color)
    }
    const cap = steps(20)
    paint.grid(cap,[.158,.341,.464,.601,.839,.905],(x,y)=>[s*.96*x,y-.047*x**4,2.25-.112*x**4],
      (x,y)=>gray(.51+.54*clamp((y-.28)*3.5)-.23*x**6))
    paint.grid(cap,[.158,.486,.625],(x,y)=>[s*.904*x,y-.047*x**4,-2.24+.112*x**4],
      (_,y)=>gray(.63+.7*y))
    // A rolled lip above the lamps and convex shoulder on the painted bumper.
    paint.grid(cap,[0,.16,.78,1],(x,t)=>{
      const depth=Math.sin(t*PI)*.031*(1-x**6)
      return [s*.96*x,.857+t*.048-.047*x**4,2.25+depth-.112*x**4]
    },(_,t)=>gray(.59+t*.68))
    paint.grid(steps(20,.223,.872),[0,.14,.27,.86,1],(x,t)=>{
      const k=clamp((x-.223)*13)*clamp((.872-x)*17)
      const y=scale(.599,.395+.065*clamp((x-.327)*3.3),t)-.047*x**4
      return [s*.96*x,y,2.25-.112*x**4+.034*k*Math.sin(t**.66*PI)]
    },(_,t)=>gray(1.07-t*.61))
    strip(trim,[[0,.181,.467],[.429,.18,.444],[.542,.194,.211]],black,.008,true)
    strip(trim,[[0,.11,.197],[.91,.122,.185],[1,.1,.176]],black,.024,true)
    strip(trim,[[.52,.438,.449],[.636,.201,.48],[.962,.208,.49],[.988,.349,.459]],black,.011,true)
    for(let i=0;i<3;i++) {
      const h=.266+.074*i
      strip(trim,[[.635,h,h+.012],[.944,h+.012,h+.025]],edge,.018,true)
    }
    strip(led,[[.549,.539,.574],[.968,.525,.582]],0xf2ffff,.01,true)

    strip(trim,[[0,.604,.849],[.356,.606,.849],[.834,.627,.836],[.98,.726,.837]],angled,.005)
    strip(trim,[[0,.621,.842],[.356,.615,.844],[.829,.643,.834],[.97,.732,.832]],0x090913,.009)
    strip(trim,[[0,.827,.854],[.685,.826,.854],[.966,.824,.86]],black,.014)
    strip(led,[[.046,.754,.764],[.29,.748,.763]],0xab1422,.015)
    // Wraparound running lights with split illuminated blades.
    strip(led,[[.195,.744,.802],[.305,.674,.807],[.825,.686,.801],[.948,.758,.81]],0x760d22,.014)
    strip(led,[[.2,.754,.792],[.834,.754,.792],[.95,.771,.81]],0xff101a,.02)
    strip(led,[[.225,.777,.789],[.84,.777,.789],[.943,.793,.808]],0xffb7a0,.023)
    strip(led,[[.782,.687,.72],[.86,.714,.772],[.945,.767,.795]],0xff2821,.02)
    strip(led,[[.228,.718,.741],[.298,.682,.706],[.799,.687,.717],[.865,.72,.749]],0xff2121,.021)
    for (let i=0;i<4;i++) {
      const x=.273+i*.136
      strip(brakes,[[x,.739,.741],[x+.042,.711,.747],[x+.126,.716,.748]],0xff4d2e,.023)
    }
    strip(metal,[[0,.731,.77],[.047,.703,.757],[.074,.749,.765]],0xdad6db,.021)
    strip(trim,[[0,.726,.745],[.048,.72,.738],[.061,.745,.749]],black,.024)
    // Deep rear valance, exhaust surrounds and sharp outer air slots.
    strip(trim,[[0,.134,.381],[.332,.137,.387],[.62,.17,.457],[.81,.175,.449],
      [.926,.178,.277],[.977,.171,.201]],angled,.012)
    strip(trim,[[0,.113,.313],[.274,.117,.336],[.555,.163,.44],[.811,.169,.423],
      [.921,.163,.222],[1,.129,.172]],0x080b13,.017)
    strip(trim,[[0,.151,.223],[.29,.142,.237],[.44,.142,.208],[.734,.137,.184],
      [.908,.122,.218],[1,.1,.197]],black,.027)
    strip(trim,[[.842,.494,.568],[.936,.333,.641],[.97,.39,.677]],black,.012)
    for(let i=0;i<3;i++){
      const h=.48+i*.044
      strip(trim,[[.894,h,h+.01],[.968,h+.022,h+.034]],edge,.021)
    }
    strip(led,[[.629,.487,.505],[.815,.485,.502]],0xad1722,.034)
    for (const front of [true,false]) {
      const w = front ? .904 : .96
      const skirt = (x,t) => {
        const y = front ? .107+.004*x : .093+.017*Math.cos(PI*x)
        const d = front ? -2.265+.112*x**4 : 2.278-.112*x**4
        return [s*x*w,y+(t>=2 ? .102 : 0),d-((t===0||t===3) ? .136 : 0)*Math.sign(d)]
      }
      trim.grid(cap,[0,1,2,3],skirt,(_,t)=>t===1 ? angled : black)
      trim.grid([0,1],[0,1],(u,v)=>skirt(1,v ? 3-u : u),black)
    }
    for(let i=0;i<3;i++) {
      const x=.057+i*.136
      trim.box([s*x,.169,2.198],[.02,.177,.287],0x191a26,[.14,0,-.11*s])
    }
    const ring = steps(20,0,2*PI)
    for (const x of [.504,.681]) {
      function pipe(r,z) {return t=>[s*x+r*Math.sin(t),.303+r*Math.cos(t),z]}
      const back=2.267-.112*x**4
      metal.grid(ring,[0,1,2,3],(t,i)=>pipe([.09,.084,.076,.071][i],back+[0,.065,.065,.04][i])(t),(_,i)=>
        [0x797887,0xdde5ef,0x999db5,0x393749][i])
      trim.grid(ring,[0,1],(t,i)=>pipe(i*.071,back+.04)(t),0x050611)
      pipes.push([s*x,.303,back+.066])
    }
    // Shallow carbon wing with raised outer tips.
    trim.box([s*.561,.969,1.98],[.044,.163,.119],black,[.28,0,0])
    trim.box([s*.561,.902,1.956],[.106,.034,.228],angled)
    trim.box([s*.949,1.062,1.963],[.032,.132,.288],black,[.134,-s*.069,0])
  }
  trim.grid(steps(18,-1,1),[0,1,2,3,4],(x,t)=>{
    const z=1.931-.112*x*x
    const y=1.033+.041*x**4
    return [x*.958,y+[0,.023,.053,.013,0][t],z+[0,-.032,.21,.21,0][t]]
  },(_,t)=>[black,edge,angled,black,black][t])
}

function numberPlate(chassis,trim,y,z) {
  const plate = texture(512,180,(c,w,h)=>{
    c.fillStyle='#d8cbad'
    c.fillRect(0,0,w,h)
    c.fillStyle='#0a1123'
    c.fillRect(5,5,w-10,h-10)
    c.textAlign='center'
    c.font='bold italic 136px sans-serif'
    c.fillStyle='#f8f0dc'
    c.fillText('APEX',256,144)
    c.fillStyle='#ffc02e'
    for (const x of [24,476]) c.fillRect(x,30,12,120)
  })
  trim.box([0,y,z],[.473,.185,.042],black)
  plane(chassis,new THREE.MeshBasicMaterial({map:plate}),.443,.155,0,y,z+.024)
}

function wheel(style) {
  const rim=new Finish(standard({metalness:.36,roughness:.47,envMapIntensity:.69}))
  const circle=steps(28,0,2*PI)
  const profile=[[-.145,.237,black],[-.151,.317,0x1b1c25],[-.103,tire,black],
    [.047,tire,black],[.053,.347,rubber],[.059,tire,black],
    [.103,tire,black],[.134,.346,rubber],[.151,.319,0x25232c],[.151,.267,rubber],
    [.155,.266,edge],[.156,.254,0xc4b9a8],[.142,.246,0x484958],[.048,.242,angled]]
  rim.grid(circle,profile,(a,[x,r])=>[x,Math.cos(a)*r,Math.sin(a)*r],(_,p)=>p[2])
  rim.geometry(new THREE.CylinderGeometry(.243,.243,.19,24),[-.04,0,0],black,[0,0,PI/2])
  rim.geometry(new THREE.CylinderGeometry(.21,.21,.022,24),[.078,0,0],0x6e696d,[0,0,PI/2])
  rim.geometry(new THREE.CylinderGeometry(.058,.054,.064,16),[.14,0,0],0x4b4343,[0,0,PI/2])
  rim.geometry(new THREE.CylinderGeometry(.027,.027,.024,12),[.17,0,0],0xdca02b,[0,0,PI/2])
  for(const i of steps(style===2?10:5,0,2*PI).slice(1)){
    if (style===1) {
      rim.box([.138,Math.cos(i)*.15,Math.sin(i)*.15],[.049,.214,.076],0x303138,[i,0,.07])
      rim.box([.164,Math.cos(i)*.15,Math.sin(i)*.15],[.01,.208,.043],0xe8e0d7,[i,0,.07])
    } else if (style===2) {
      rim.box([.145,Math.cos(i)*.149,Math.sin(i)*.149],[.036,.248,.033],0x262535,[i+.23,0,.117])
      rim.box([.159,Math.cos(i)*.179,Math.sin(i)*.179],[.013,.15,.009],0xc28749,[i+.23,0,.117])
    } else for (const side of sides) {
      const a=i+.118*side
      rim.box([.143,Math.cos(a)*.142,Math.sin(a)*.142],[.036,.231,.036],0x393544,[a+.153*side,0,.101])
      rim.box([.163,Math.cos(a)*.142,Math.sin(a)*.142],[.005,.221,.013],0xbeb9b1,[a+.153*side,0,.101])
    }
  }
  return rim.finish()
}

function contact(group) {
  const map=texture(256,512,(c,w,h)=>{
    c.filter='blur(12px)'
    c.fillStyle='rgba(6,4,15,.83)'
    c.fillRect(30,44,w-60,h-88)
    c.filter='blur(6px)'
    c.fillStyle='rgba(2,4,14,.84)'
    c.fillRect(42,55,w-84,h-110)
    for(const s of sides) for(const a of sides) c.fillRect(108+s*76,234+a*127,40,44)
  })
  const shadow=plane(group,new THREE.MeshBasicMaterial({transparent:true,map,depthWrite:false}),2.8,5.6,0,.029,0)
  shadow.rotation.x=-PI/2
}

export function createCar(index=0) {
  const platePosition = [[.492,2.272],[.476,2.304],[.444,2.279]][index] ?? [.492,2.272]
  const root=new THREE.Group()
  const chassis=new THREE.Group()
  root.add(chassis)
  const paint=new Finish(standard({metalness:.26,roughness:.27,envMapIntensity:.54,emissiveIntensity:.22}))
  const trim=new Finish(standard({metalness:.25,roughness:.57,envMapIntensity:.39}))
  const glass=new Finish(standard({metalness:.61,roughness:.164,color:0x1d2842,envMapIntensity:.77}))
  const metal=new Finish(standard({metalness:.7,roughness:.33,envMapIntensity:.83}))
  const led=new Finish(flat({}))
  const brakes=new Finish(flat({}))
  const pipes=[]
  if(index===1 || index===2) {
    buildSpecial(index,{paint,trim,metal,glass,led,brakes,pipes},{axle,tire,arch,steps,curve,gray,scale,clamp})
  } else {
    shell(paint,trim,led)
    cabin(paint,glass,trim,led)
    fascias(paint,trim,metal,led,brakes,pipes)
  }
  numberPlate(chassis,trim,...platePosition)
  for (const part of [paint,trim,glass,metal,led,brakes]) {
    const mesh=part.finish(chassis)
    mesh.receiveShadow = part===paint || part===trim || part===glass
  }
  contact(root)
  const glowMap=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ff2309')
    g.addColorStop(.34,'rgba(255,24,1,.61)')
    g.addColorStop(1,'rgba(255,0,0,0)')
    c.fillStyle=g
    c.fillRect(0,0,128,128)
  })
  const glow=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:glowMap,blending:THREE.AdditiveBlending})
  const [gx,gy,gz]=index===1 ? [.623,.786,2.36] : [.556,.736,2.309]
  for(const s of sides) plane(chassis,glow,1.08,.341,s*gx,gy,gz)

  const jets=new Finish(flat({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}))
  for (const [x,y,z] of pipes) {
    jets.grid(steps(12,0,2*PI),[0,.23,.7,1],(a,t)=>{
      const r=.074*(1-t*t)
      return [x+r*Math.cos(a),y+r*Math.sin(a),z-2.3+.91*t]
    },(_,t)=>t===0?white:t<.5?0x28bfff:t<.9?0x204ecf:0x000006)
  }
  const flames=jets.finish(chassis)
  flames.position.z=2.3
  flames.visible=false

  const tireMesh=wheel(index)
  const wheels=[]
  for(const s of sides) for(const f of sides) {
    const hub=new THREE.Group()
    root.add(hub)
    hub.position.set(s*track,tire,f*axle)
    const wheel=tireMesh.clone()
    wheel.scale.x=s
    hub.add(wheel)
    wheels.push({hub,wheel,front:f<0})
  }

  function setPaint(hex) {
    paint.material.color.set(hex)
    paint.material.emissive.set(hex)
  }
  setPaint(0xffb20c)
  let phase=0
  function update(dt,{speed=0,steer=0,brake=false,boost=false,slip=0,acceleration=0}) {
    phase+=dt
    for(const {hub,wheel,front} of wheels) {
      wheel.rotation.x=(wheel.rotation.x-dt*speed/tire)%(2*PI)
      if(front) hub.rotation.y=-steer*.44
    }
    const damping=1-Math.exp(-dt*10)
    const roll=THREE.MathUtils.clamp((steer*speed+slip*.42)*.0029,-.053,.053)
    const pitch=THREE.MathUtils.clamp(acceleration*.0021,-.03,.024)
    chassis.rotation.z=scale(chassis.rotation.z,roll,damping)
    chassis.rotation.x=scale(chassis.rotation.x,pitch,damping)
    chassis.position.y=.002*Math.sin(phase*18)+.004*Math.sin(phase*26)*clamp(Math.abs(speed)*.041)
    brakes.material.color.setScalar(brake?1:.19)
    glow.opacity=brake ? .93 : .44
    flames.visible=!!boost
    if(boost) flames.scale.z=.8+.194*Math.sin(phase*64)+.08*Math.cos(phase*97)
  }
  update(0,{})
  return {root, update, setPaint}
}
