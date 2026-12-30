import * as T from 'three'
import { roads, terrain, nearest, randomSource, coastline } from './map.js'
import { createFlora } from './flora.js'
import { makeLand, makeRoads } from './roads.js'

const obstacles=new Map()
const key=(x,z)=>Math.floor(x/24)+512*Math.floor(z/24)
function obstacle(x,z,w,h=w){
  const obj={x,z,w,h}
  for(let i=Math.floor((x-w-3)/24);i<=Math.floor((x+w+3)/24);i++)
    for(let j=Math.floor((z-h-3)/24);j<=Math.floor((z+h+3)/24);j++){
      const k=i+j*512
      if(!obstacles.has(k))obstacles.set(k,[])
      obstacles.get(k).push(obj)
    }
}
export function nearby(x,z){return obstacles.get(key(x,z))}

function windows(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')
  ctx.fillStyle='#fff8ef';ctx.fillRect(0,0,128,128)
  for(let x=0;x<128;x+=32)for(let y=0;y<128;y+=32){
    ctx.fillStyle=['#729bb8','#799eb7','#557696','#fedc9d'][(x*y/1024+x/32+y/32)%4]
    ctx.fillRect(x+1,y+2,30,23)
    ctx.fillStyle='rgba(25,18,65,.26)'
    ctx.fillRect(x+1,y+2,30,5)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  const mat=new T.MeshLambertMaterial({map})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv *= max(vec2(1.),vec2(abs(normal.x)>.5?instanceMatrix[2].z:instanceMatrix[0].x,instanceMatrix[1].y)/12.);
    `)
  }
  return mat
}

function townSign(scene,x,y,z,title,area){
  const c=document.createElement('canvas')
  c.width=768;c.height=288
  const ctx=c.getContext('2d')
  ctx.fillStyle='#124c50';ctx.fillRect(0,0,768,288)
  ctx.strokeStyle='#fffbd9';ctx.fillStyle=ctx.strokeStyle
  ctx.lineWidth=7
  ctx.beginPath();ctx.roundRect(12,12,744,264,17);ctx.stroke()
  ctx.font='bold 81px sans-serif'
  ctx.fillText(title,54,116)
  ctx.fillText(area,54,224)
  ctx.lineWidth=13;ctx.lineJoin='round';ctx.lineCap='round'
  ctx.beginPath();ctx.moveTo(668,118);ctx.lineTo(668,51);ctx.moveTo(637,79);ctx.lineTo(668,48);ctx.lineTo(699,79)
  ctx.moveTo(633,202);ctx.lineTo(701,202);ctx.moveTo(673,171);ctx.lineTo(704,202);ctx.lineTo(673,233);ctx.stroke()
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  const sign=new T.Mesh(new T.BoxGeometry(4.8,1.8,.11),new T.MeshBasicMaterial({map:t}))
  sign.position.set(x,y,z)
  sign.rotation.y=-.17
  sign.castShadow=true
  scene.add(sign)
}

export function world(scene){
  makeLand(scene)
  makeRoads(scene)
  const rand=randomSource(90210), pick=list=>list[Math.floor(rand()*list.length)]
  const flora=createFlora(scene)
  const temp=new T.Object3D(), batches=new Map()
  const forms={box:new T.BoxGeometry(1,1,1),rock:new T.DodecahedronGeometry(1),tower:new T.BoxGeometry(1,1,1),cylinder:new T.CylinderGeometry(.32,.5,1,9)}
  const wall=new T.MeshLambertMaterial()
  const materials={box:wall,rock:wall,tower:windows(),cylinder:wall}
  function add(type,x,y,z,w,h,d,c,ry=0,rx=0,rz=0){
    const key=type+'-'+Math.floor(x/320)+','+Math.floor(z/320)
    if(!batches.has(key))batches.set(key,{type,instances:[]})
    temp.position.set(x,y,z)
    temp.rotation.set(rx,ry,rz,'YXZ')
    temp.scale.set(w,h,d)
    temp.updateMatrix()
    batches.get(key).instances.push([temp.matrix.clone(),c])
  }
  const box=(...p)=>add('box',...p)
  const palm=(x,z,h)=>{
    const y=terrain(x,z)
    flora.palm(x,y,z,h,rand()*1e5|0);obstacle(x,z,.15)
  }
  const pine=(x,z,h)=>{
    flora.pine(x,terrain(x,z),z,h,rand()*1e5|0);obstacle(x,z,.21)
  }
  const bush=(x,z,h)=>flora.bush(x,terrain(x,z),z,h,rand()*1e5|0)
  const grass=(x,z,h)=>flora.grass(x,terrain(x,z),z,h,rand()*1e5|0)
  const rocks=[0xbe8260,0xd19872,0xb78266,0x996550,0xe3a674,0xc3916c]
  function stone(x,z,size,h){
    add('rock',x,terrain(x,z),z,size,h,size*(.73+rand()*.41),pick(rocks),rand()*5,rand()*.35,rand()*.36)
    if(size>1.35)obstacle(x,z,size*.72)
  }
  // Coastal cut and scenic overlooks.
  for(let i=0;i<410;i++){
    const p=pick(roads[0].points)
    if(p.z < -320 || p.junction)continue
    const s=2+rand()*6
    const lateral=12+s+rand()*13
    const x=p.x+p.rx*lateral,z=p.z+p.rz*lateral
    if(nearest(x,z).dist>s+8)stone(x,z,s,s*(.7+rand()*.88))
  }
  for(let i=0;i<50;i++){
    const z=35-i*3.8
    const p=roads[0].points.find(t=>t.z<z)
    const size=3+rand()*6
    stone(p.x+10.5+size,z,size,size*(.8+rand()*.71))
  }
  for(const [x,z,h] of [[-9,-8.5,12],[-11,-13,9],[-10,-39,10],[-8,-65,13],[-6,-69,9],
    [11,-12,12],[13,-26,11],[12,-49,12],[17,-64,9],[26,-94,11],[4,-106,14],[-2,-85,8],[12,17,12],[-11,24,11]]){
    if(nearest(x,z).dist>7.6)palm(x,z,h)
  }
  for(let i=0;i<160;i++){
    const z=15-rand()*87,x=10+rand()*11+Math.max(0,-z-34)*.106
    if(z<-29&&z>-38)continue
    if(i%4===0)stone(x,z,1.2+rand()*2.13,.58+rand()*1.63)
    else bush(x,z,.8+rand()*3.1)
  }
  for(let i=0;i<50;i++){
    const z=rand()*55-41,x=17+rand()*21
    pine(x,z,9+rand()*12)
  }
  const generators=[]
  for(const {id,points} of roads){
    let lastPalm=-10
    for(let i=1;i<points.length;i++){
      const p=points[i],a=points[i-1]
      const city=p.x<358&&p.z<-421&&p.z>-1090
      if(p.junction||a.junction)continue
      if(id===0 && p.z>-399 && (p.z<175 || p.z>207) || id===1 && p.z>1120 || id===5 && p.x>784 && p.x<1330){
        const edge=id===0?-1:1
        const side=edge*6.58
        const x=p.x+side*p.rx,z=p.z+side*p.rz
        const ax=a.x+side*a.rx,az=a.z+side*a.rz
        const len=Math.hypot(ax-x,az-z)
        const heading=Math.atan2(ax-x,az-z)
        if(nearest(x,z).dist<5.9)continue
        const h=(a.y+p.y)/2
        box(x,p.y+.3,z,.145,.98,.155,0x666274,heading)
        box((x+ax)/2,h+.61,(z+az)/2,.15,.26,len+.04,0xb5afb0,heading,-Math.atan2(a.y-p.y,len))
        box((x+ax)/2,h+.74,(z+az)/2,.18,.055,len+.04,0xf4e7d4,heading,-Math.atan2(a.y-p.y,len))
        if(i%2===0)box(x,p.y+.79,z,.22,.115,.137,0xff8b22,heading)
      }
      if(p.s-lastPalm>20+rand()*13){
        const side=rand()<.49?-1:1
        const r=(city?10:9.8+rand()*6)*side
        const x=p.x+p.rx*r,z=p.z+p.rz*r
        if((id!==0||p.z < -111 || p.z>32)&&terrain(x,z)>1.1&&nearest(x,z).dist>8.4){
          if(city || p.y<24 || id===0)palm(x,z,8+rand()*7)
          else pine(x,z,7+rand()*8)
        }
        lastPalm=p.s
      }
      if(city)continue
      for(const sign of [-1,1]){
        const t=p.s
        const u=sign*(7.8+rand()*8.9)
        const x=p.x+p.rx*u,z=p.z+p.rz*u
        if(nearest(x,z).dist<7.9||terrain(x,z)<.4) continue
        if(rand()<.41)bush(x,z,.6+rand()*2.25)
        if(rand()<.11)stone(x,z,.43+rand()*1.2,.75+rand())
        if(id===0 || rand()<.17){
          for(let k=0;k<4;k++){
            const r=sign*(7.3+rand()*3.7)
            grass(p.x+p.rx*r+rand()-.5,p.z+p.rz*r+rand()-.5,.23+rand()*.62)
          }
        }
        if(id!==0 && t%32 < 3.5 && nearest(p.x+p.rx*7*sign,p.z+p.rz*7*sign).dist>6.6){
          const xx=p.x+p.rx*7*sign,zz=p.z+p.rz*7*sign
          box(xx,p.y+.28,zz,.13,.97,.16,0xf7eed9)
          box(xx,p.y+.65,zz,.14,.21,.18,0xef5823)
        }
      }
    }
  }
  for(let i=0;i<3600;i++){
    const x=-50+rand()*2080,z=rand()*2550-1260
    const y=terrain(x,z)
    if(y<2 || (z<-395 && x<397)||nearest(x,z).dist<19) continue
    if(rand()<.48){
      const h=6+rand()*16
      for(let j=0;j<3;j++){
        const xx=x+(rand()-.5)*27,zz=z+(rand()-.5)*27
        if(terrain(xx,zz)<1||nearest(xx,zz).dist<8)continue
        if(y<22&&j===0)palm(xx,zz,11)
        else pine(xx,zz,h*(.5+rand()*.64))
      }
    }else if(rand()<.3)stone(x,z,rand()*9+2,rand()*9+2)
    else bush(x,z,1.5+rand()*2.5)
  }
  // Waterfront blocks. Set back doors, parapets and window ribbons from the roadway.
  const white=0xfff3d9,cement=0xc9b7a1
  for(let row=0;row<4;row++)for(let col=0;col<3;col++){
    const cx=-70+col*160,cz=-520-row*160
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const x=cx+dx*43,z=cz+dz*43
      if(rand()<.16||(!dx&&!dz)){for(let i=0;i<4;i++)bush(x+rand()*23-11,z+rand()*23-11,4+rand()*4);continue}
      const h=12+rand()**1.8*(row===0?55:119),w=21+rand()*16,d=22+rand()*14
      const tint=pick([0xd6effa,0xffe7d3,0xafd7e7,0xfffdfa,0xf4cfb8])
      add('tower',x,4+h/2,z,w,h,d,tint)
      box(x,h+4.6,z,w+1,1.22,d+1,white)
      box(x,h+5.8,z,w*.59,2.6,d*.46,cement)
      if(h>60){
        box(x,h+9,z,1,19,1,white)
        for(const s of [-1,1])box(x+s*w*.456,h/2+5,z,1.6,h,d+.27,white)
      }
      // Recessed glass lobbies, projecting canopies and vertical mullions.
      box(x,6.65,z,w+.15,3.57,d+.15,0x315260)
      box(x,8.6,z,w+2.4,.43,d+2.4,[0xe06b4c,white,0x2c8f93][dx+1])
      for(const edge of [-1,1]){
        for(const t of [-.42,0,.42]){
          box(x+w*t,6.65,z+edge*d/2,.54,3.6,.45,cement)
          box(x+edge*w/2,6.65,z+d*t,.45,3.6,.54,cement)
        }
      }
      obstacle(x,z,w/2,d/2)
    }
    // Street lamps.
    for(const side of [-1,1])for(const k of [-42,0,42]){
      const x=cx+side*72,z=cz+k
      box(x,8.5,z,.16,7.3,.16,0x384753)
      box(x+1.3*side,12.1,z,2.7,.16,.15,0x384753)
      box(x+2.78*side,12.02,z,1.4,.2,.55,white)
    }
  }
  // Sailboats and the offshore islands frame the bay.
  for(let i=0;i<48;i++){
    const z=rand()*2660-1330,x=coastline(z)-45-rand()*420
    const s=rand()*1.1+.65
    add('rock',x,.08,z,2*s,1.25*s,5*s,white)
    box(x,6*s,z,.13,12*s,.13,white)
    add('cylinder',x,6.55*s,z,.15,10*s,7*s,pick([white,0xff804c,0xffd360]),0,-.18)
  }
  for(let i=0;i<109;i++){
    const z=-1840+rand()*3680,x=-823-rand()*423
    const h=48+Math.sin(z/277)*52+rand()*68
    add('rock',x,-56,z,80+rand()*150,89+h,120+rand()*140,0x906c87,rand()*4)
  }
  for(let i=0;i<125;i++){
    const x=rand()*3800-680,z=rand()<.5?-1570:1680
    add('rock',x,-68,z+Math.sign(z)*245,95+rand()*184,rand()*115+104,147,0x877493,rand()*5)
  }
  for(let i=0;i<14;i++){
    const x=1050+rand()*640,z=730+rand()*372
    if(nearest(x,z).dist<24)continue
    const y=terrain(x,z),h=50+rand()*14
    add('cylinder',x,y+h/2,z,4,h,4,white)
    obstacle(x,z,1.82)
    const m=new T.Group()
    const mat=new T.MeshLambertMaterial({color:white})
    for(let k=0;k<3;k++){
      const blade=new T.Mesh(new T.BoxGeometry(1.4,24,.5).translate(0,12,0),mat)
      blade.rotation.z=2*Math.PI*k/3
      m.add(blade)
    }
    m.position.set(x,y+h,z-2)
    m.rotation.z=rand()*Math.PI
    scene.add(m)
    generators.push(m)
  }
  for(const [x,z,title,area] of [[10.15,-34,'Azure Bay','Summit Pass'],[59,540,'Sunset Coast','Wind Valley'],[625,-535,'North Bluffs','Wind Valley']]){
    const y=terrain(x,z)
    townSign(scene,x,y+3.45,z,title,area)
    for(const d of [-1.56,1.56])box(x+d,y+1.14,z+.17*d-.08,.14,3.08,.14,0x656677)
  }
  // Palms, hedges, crosswalks and a low seawall along the city promenade.
  for(let row=0;row<4;row++){
    const z=-520-row*160
    for(const x of [-150,10,170,330]){
      for(const side of [-1,1]){
        const curb=x+side*7.05
        box(curb,4.94,z,.38,.24,137,0xeee0c3)
        for(const dz of [-63,-21,21,63]){
          const px=x+side*11.4
          palm(px,z+dz,10+rand()*4)
          box(px,5.09,z+dz,2.9,.42,8,0xb3ac94)
          for(let n=-3;n<=3;n+=1.5)bush(px,z+dz+n,1.16+rand()*.4)
        }
      }
      for(const dz of [-69,69]){
        for(let i=-5;i<=5;i++)box(x+i*.94,5.024,z+dz,.50,.022,2.72,0xefe9d3)
        box(x,5.022,z+dz-Math.sign(dz)*2.65,10.68,.02,.19,0xfff6dd)
      }
    }
    for(const side of [-1,1]){
      for(const x of [-70,90,250]){
        const curbZ=z+side*72.95
        box(x,4.94,curbZ,137,.23,.38,0xf5e7ce)
      }
    }
    for(let n=-75;n<80;n+=10){
      const y=terrain(-172,z+n)
      box(-172,y+.39,z+n,.42,.96,10,0xedd7ba)
      box(-172,y+.88,z+n,.56,.09,10,0xffebd2)
      if(n%20===5){
        const x=-167
        box(x,8.4,z+n,.145,7,.145,0x26394b)
        box(x,10.24,z+n,.31,2.41,1.01,0x168c9c)
        box(x,9.28,z+n,.33,.32,1.05,0xffbd35)
        box(x,12,z+n,.8,.29,.8,white)
      }
    }
  }
  for(const {type,instances} of batches.values()){
    const mesh=new T.InstancedMesh(forms[type],materials[type],instances.length)
    mesh.castShadow=true;mesh.receiveShadow=true
    const color=new T.Color()
    instances.forEach(([m,c],i)=>{
      mesh.setMatrixAt(i,m)
      mesh.setColorAt(i,color.set(c))
    })
    mesh.computeBoundingSphere()
    scene.add(mesh)
  }
  flora.finish()
  const tiles=[]
  for(const m of scene.children)if(m.isInstancedMesh || m.geometry?.type==='BufferGeometry' && m.isMesh){
    let range=1330
    if(m.name.startsWith('palm'))range=415
    if(m.name.startsWith('pine'))range=540
    if(m.name.startsWith('bush'))range=128
    if(m.name.startsWith('grass'))range=62
    if(m.material===wall)range=1070
    if(!m.isInstancedMesh && m.material?.polygonOffset)range=665
    const g=m.isInstancedMesh?m:m.geometry
    if(!g.boundingSphere)g.computeBoundingSphere()
    const lod=m.isInstancedMesh?104:278
    if(m.userData.far&&!m.isInstancedMesh)m.userData.far.boundingSphere=g.boundingSphere
    tiles.push({m,b:g.boundingSphere,range,lod,near:m.geometry,far:m.userData.far})
  }
  return (dt,pos,detail)=>{
    for(const e of tiles){
      const d=(pos.x-e.b.center.x)**2+(pos.z-e.b.center.z)**2
      e.m.visible=d<(e.range*detail+e.b.radius)**2
      if(e.far&&e.m.visible)e.m.geometry=d>(e.lod*detail+e.b.radius)**2?e.far:e.near
    }
    for(const turbine of generators){
      turbine.visible=turbine.position.distanceToSquared(pos)<1000**2
      turbine.rotation.z-=dt*.67
    }
  }
}
