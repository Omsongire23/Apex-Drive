import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { roads, lerp, clamp, randomSource } from './map.js'

// Each entry selects the road and starting junction of one leg. Routes
// close on themselves so cars can stay in the world between visits.
const circuits = [
  [[0,-85,1260], [1,-150,-1080]],
  [[12,10,-440], [15,10,-1080], [14,330,-1080], [11,330,-920],
   [13,170,-920], [9,170,-600], [14,330,-600], [16,330,-440]],
  [[4,386,94], [2,600,-600], [6,1100,-485], [5,940,-80],
   [7,1510,73], [3,1270,620], [5,560,460]]
]
const indexAt = (points,[,x,z]) => points.findIndex(p=>p.x===x && p.z===z)

function createLane(route,reverse) {
  const legs=route.map((start,i)=>{
    const {id,points}=roads[start[0]]
    const end=route[(i+1)%route.length]
    const a=indexAt(points,reverse?end:start), b=indexAt(points,reverse?start:end)
    if(a<0||b<0||Math.abs(b-a)<7)throw new Error('Invalid traffic leg on road '+id)
    const dir=Math.sign(b-a), leg=[]
    for(let j=a+dir*3; j!==b-dir*2; j+=dir){
      const p=points[j]
      leg.push({x:p.x+dir*2.69*p.rx,z:p.z+dir*2.69*p.rz,y:p.y+id*.0025,
        rx:p.rx*dir,rz:p.rz*dir,junction:p.junction})
    }
    return {leg,corner:points[b]}
  })
  if(reverse)legs.reverse()
  const points=[]
  for(let i=0;i<legs.length;i++){
    const {leg,corner}=legs[i]
    points.push(...leg)
    // Round turns through the intersection of the two offset lane tangents.
    const a=leg.at(-1), b=legs[(i+1)%legs.length].leg[0]
    const offset=2.69/Math.max(.5,1+a.rx*b.rx+a.rz*b.rz)
    const cx=corner.x+offset*(a.rx+b.rx),cz=corner.z+offset*(a.rz+b.rz)
    for(let j=1;j<9;j++){
      const t=j/9,s=1-t
      points.push({x:s*s*a.x+2*t*s*cx+t*t*b.x,z:s*s*a.z+2*t*s*cz+t*t*b.z,
        y:s*s*a.y+2*t*s*corner.y+t*t*b.y,junction:true})
    }
  }
  const n=points.length
  let length=0
  for(let i=0;i<n;i++){
    const p=points[i],a=points[(i+n-1)%n],b=points[(i+1)%n]
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
    p.fx=dx/d;p.fz=dz/d;p.pitch=Math.atan2(b.y-a.y,d)
    p.s=length
    p.len=Math.hypot(b.x-p.x,b.z-p.z,b.y-p.y)
    length+=p.len
  }
  for(let i=0;i<n;i++){
    const p=points[i],b=points[(i+1)%n]
    const curvature=Math.hypot(b.fx-p.fx,b.fz-p.fz)/p.len
    p.limit=clamp(Math.sqrt(4.5/curvature),5.8,p.junction?13:24)
  }
  // Propagate the braking distance backwards before the first update.
  for(let i=2*n-1;i>=0;i--){
    const p=points[i%n],next=points[(i+1)%n]
    p.limit=Math.min(p.limit,Math.sqrt(next.limit**2+7*p.len))
  }
  return {points,length}
}

function sample(v) {
  const {lane,s}=v, {points}=lane
  if(s<points[v.index].s)v.index=0
  while(v.index+1<points.length&&points[v.index+1].s<=s)v.index++
  const a=points[v.index],b=points[(v.index+1)%points.length]
  const t=(s-a.s)/a.len
  v.x=lerp(a.x,b.x,t); v.z=lerp(a.z,b.z,t); v.y=lerp(a.y,b.y,t)+.022
  v.fx=lerp(a.fx,b.fx,t); v.fz=lerp(a.fz,b.fz,t)
  v.pitch=lerp(a.pitch,b.pitch,t)
  v.limit=lerp(a.limit,b.limit,t)
}

function fleet() {
  const rand=randomSource(7401)
  const colors=[0xed3935,0xffffff,0x377de5,0x202636,0xf18744,0x96c8c5,0xe1dbca,0xa5abbd,0x457174]
  const cars=[]
  for(const [i,circuit] of circuits.entries())for(const reverse of [false,true]){
    const lane=createLane(circuit,reverse)
    const n=Math.round(lane.length/[335,198,310][i])
    const offset=i===0 ? lane.points.reduce((a,b)=>{
      const z=reverse?-74:-56
      return b.x**2+(b.z-z)**2<a.x**2+(a.z-z)**2 ? b : a
    }).s : rand()*lane.length
    const traffic=[]
    for(let k=0;k<n;k++){
      const s=(offset+lane.length*(1+(k+(k?rand()*.52-.26:0))/n))%lane.length
      const v={lane,s,index:0,max:[20,12,18][i]+rand()*2,style:rand()>.67?1:0,
        color:new T.Color(colors[Math.floor(rand()*colors.length)]),hidden:false}
      if(!i&&!k){v.color.setHex(reverse?0xf04a40:0xfaf7ed);v.style=reverse?0:1}
      sample(v)
      v.speed=Math.min(v.max,v.limit)
      traffic.push(v);cars.push(v)
    }
    for(let j=0;j<n;j++)traffic[j].ahead=traffic[(j+1)%n]
  }
  return cars
}

// Build one shared body, trim and light mesh for each silhouette.
function body(wagon) {
  const paint=[],trim=[],lights=[]
  function part(list,geometry,color){
    const geo=geometry.index?geometry.toNonIndexed():geometry
    geo.deleteAttribute('uv')
    const c=new T.Color(color), colors=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    list.push(geo)
  }
  function box(list,x,y,z,w,h,l,c){
    part(list,new T.BoxGeometry(w,h,l).translate(x,y,z),c)
  }
  function shell(list,layers,c){
    const rings=layers.map(([y,w,f,r])=>[
      [-w+.17,y,f],[w-.17,y,f],[w,y,f+.2],[w,y,r-.2],
      [w-.17,y,r],[-w+.17,y,r],[-w,y,r-.2],[-w,y,f+.2]
    ])
    const p=[]
    for(let j=1;j<rings.length;j++){
      const a=rings[j-1], b=rings[j]
      for(let i=0;i<8;i++){
        const k=(i+1)%8
        p.push(...a[i],...b[i],...a[k],...b[i],...b[k],...a[k])
      }
    }
    const top=rings.at(-1)
    for(let i=1;i<7;i++)p.push(...top[0],...top[i+1],...top[i])
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.computeVertexNormals()
    part(list,g,c)
  }
  const roof=wagon?1.55:1.37,back=wagon?1.82:1.03,base=wagon?2.06:1.73
  shell(paint,[[.21,.85,-2.04,2.04],[.38,.94,-2.18,2.18],[.72,.95,-2.18,2.18],
    [.87,.92,-2.09,2.13],[.94,.865,-1.3,2]],0xffffff)
  shell(trim,[[.92,.86,-1.31,base],[roof,.714,-.47,back]],0x22384e)
  shell(paint,[[roof-.014,.728,-.505,back+.036],[roof+.058,.66,-.44,back-.07]],0xffffff)
  box(trim,0,.24,0,1.85,.14,4.22,0x161721)
  box(trim,0,.458,-2.185,1.22,.265,.044,0x171827)
  box(trim,0,.444,2.185,.5,.16,.04,0xffe9c9)
  box(trim,0,.698,2.186,.91,.062,.035,0x353338)
  for(const side of [-1,1]){
    const pillar=new T.BoxGeometry(.06,roof-.88,.102)
    pillar.rotateZ(side*.144/(roof-.92)).translate(side*.788,(roof+.92)/2,.29)
    part(trim,pillar,0x121829)
    box(trim,.961*side,.98,-.91,.25,.128,.19,0x151924)
    box(lights,.598*side,.692,-2.185,.405,.108,.066,0xfff9df)
    box(lights,.594*side,.713,2.18,.446,.111,.071,0xff2035)
    for(const z of [-1.39,1.39]){
      for(const [radius,w,x,c] of [[.343,.26,.854,0x12131c],[.206,.026,.987,0x89909d],[.118,.02,1,0x272d38]]){
        const tire=new T.CylinderGeometry(radius,radius,w,10)
        tire.rotateZ(Math.PI/2).translate(side*x,.335,z)
        part(trim,tire,c)
      }
    }
  }
  return [paint,trim,lights].map(parts=>mergeGeometries(parts))
}

function models(scene,count) {
  const group=new T.Group()
  group.name='Traffic'
  scene.add(group)
  function batch(geo,material,name){
    const mesh=new T.InstancedMesh(geo,material,count)
    mesh.name=name
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x696979,shininess:42})
  const trim=new T.MeshPhongMaterial({vertexColors:true,specular:0x485269,shininess:20})
  const lights=new T.MeshBasicMaterial({vertexColors:true})
  const batches=[false,true].map(wagon=>body(wagon).map((geo,i)=>{
    const name=(wagon?'Wagon':'Sedan')+' '+['paint','trim','lights'][i]
    const mesh=batch(geo,[paint,trim,lights][i],name)
    mesh.receiveShadow=i<2
    return mesh
  }))
  const data=new Uint8Array(32*32*4).fill(255)
  for(let i=0;i<32*32;i++){
    const u=Math.abs((i%32-15.5)/15.5),v=Math.abs((Math.floor(i/32)-15.5)/15.5)
    data[i*4+3]=255*clamp(2*(1-u*u-v**4),0,1)
  }
  const texture=new T.DataTexture(data,32,32,T.RGBAFormat)
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const shadow=batch(new T.PlaneGeometry(3.25,5.64).rotateX(-Math.PI/2).translate(0,.033,0),
    new T.MeshBasicMaterial({transparent:true,opacity:.55,color:0x130f20,
      map:texture,depthWrite:false}),'Traffic shadows')
  const transform=new T.Object3D()
  return (cars,car,enabled)=>{
    group.visible=enabled
    if(!enabled)return
    for(const mesh of group.children)mesh.count=0
    for(const v of cars){
      if(v.hidden||(v.x-car.x)**2+(v.z-car.z)**2>690**2)continue
      const parts=batches[v.style]
      transform.position.set(v.x,v.y,v.z)
      transform.rotation.set(v.pitch,Math.atan2(-v.fx,-v.fz),0,'YXZ')
      transform.updateMatrix()
      parts[0].setColorAt(parts[0].count,v.color)
      for(const mesh of parts)mesh.setMatrixAt(mesh.count++,transform.matrix)
      shadow.setMatrixAt(shadow.count++,transform.matrix)
    }
    for(const mesh of group.children){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}

// Each lane is ordered, so following distance only needs the immediate
// predecessor. Give way if the player is crossing our path at a junction.
function plan(cars,car) {
  const px=-Math.sin(car.heading),pz=-Math.cos(car.heading)
  const vx=px*car.speed-pz*car.slip,vz=pz*car.speed+px*car.slip
  for(const v of cars){
    const a=v.ahead, length=v.lane.length
    const gap=(a.s-v.s+length)%length
    let target=Math.min(v.limit,v.max)
    if(gap<65)target=Math.min(target,Math.max(0,(gap-6)*.86),Math.sqrt(Math.max(0,a.speed**2+10*(gap-7))))
    const dx=car.x-v.x,dz=car.z-v.z
    const forward=dx*v.fx+dz*v.fz
    if(!v.hidden&&forward>0&&forward<58){
      const across=dx*v.fz-dz*v.fx
      if(Math.abs(across)<2.5){
        const projected=vx*v.fx+vz*v.fz
        const limit=forward-6
        target=Math.min(target,Math.max(0,Math.min(limit,Math.sqrt(Math.max(0,14*limit))+Math.min(0,projected))))
      }else{
        const lateral=vz*v.fx-vx*v.fz
        const t=across/lateral
        const distance=forward+t*(vx*v.fx+vz*v.fz)
        if(t>0&&t<2.7&&distance>0&&Math.abs(distance-t*v.speed)<9){
          target=Math.min(target,Math.max(0,(distance-6)*.59))
        }
      }
    }
    v.target=target
  }
}

// Sweep two short chains of discs against each other, so a 125 ms frame
// still catches a head-on impact even at full boost.
function collide(v,car,lastX,lastZ,dt){
  const px=-Math.sin(car.heading),pz=-Math.cos(car.heading)
  const dx=car.x-v.x,dz=car.z-v.z
  if(Math.abs(dx)>20||Math.abs(dz)>20||Math.abs(car.y-v.y)>3)return
  const rx=car.x-lastX-(v.x-v.lastX),rz=car.z-lastZ-(v.z-v.lastZ)
  const d2=rx*rx+rz*rz
  if(d2<1e-10)return
  let earliest=2,nx=0,nz=0,push=0
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const x=dx+i*1.18*px-j*1.2*v.fx,z=dz+i*1.18*pz-j*1.2*v.fz
    const ax=x-rx,az=z-rz
    const approach=-(ax*rx+az*rz)
    const disc=approach**2-d2*(ax**2+az**2-1.965**2)
    if(approach<=0||disc<0)continue
    const hit=Math.max(0,(approach-Math.sqrt(disc))/d2)
    if(hit>1||hit>earliest)continue
    const cx=ax+rx*hit,cz=az+rz*hit,dist=Math.hypot(cx,cz)||1
    const depth=1.965-(x*cx+z*cz)/dist
    if(hit<earliest||hit===earliest&&depth>push){
      earliest=hit;nx=cx/dist;nz=cz/dist;push=depth
    }
  }
  if(earliest===2)return
  const f=nx*px+nz*pz,r=-nx*pz+nz*px,other=nx*v.fx+nz*v.fz
  const closing=v.speed*other-car.speed*f-car.slip*r
  if(closing<=0)return
  car.x+=nx*push;car.z+=nz*push
  car.contact=.15
  const transfer=clamp(-closing*.49*other,-v.speed,37-v.speed)
  v.speed+=transfer
  const force=closing+other*transfer+Math.min(3,.09*closing)
  car.speed=clamp(car.speed+force*f,-15,car.tune.boosted)
  car.slip=clamp(car.slip+force*r,-23,23)
  if(closing>3&&!car.cooldown){
    car.impact(Math.min(1,closing/24))
    car.cooldown=.42
    car.slip+=Math.sign(r||1)*Math.min(4,closing*.18)
  }
  car.align(dt)
}

export function createTraffic(scene) {
  const cars=fleet(), render=models(scene,cars.length)
  let lastX,lastZ,active=false
  function reset(car){
    lastX=car.x; lastZ=car.z
    for(const v of cars)if((v.x-car.x)**2+(v.z-car.z)**2<29**2)v.hidden=true
  }
  function update(dt,car,enabled=true){
    if(!enabled){active=false;render(cars,car,false);return}
    if(!active||Math.abs(car.x-lastX)+Math.abs(car.z-lastZ)>25)reset(car)
    active=true
    if(dt>0){
      plan(cars,car)
      for(const v of cars){
        v.lastX=v.x;v.lastZ=v.z
        v.speed+=clamp(v.target-v.speed,-dt*10,dt*3)
        v.s=(v.s+dt*v.speed)%v.lane.length
        sample(v)
        if(v.hidden){
          if((v.x-car.x)**2+(v.z-car.z)**2>90**2)v.hidden=false
        }else collide(v,car,lastX,lastZ,dt)
      }
    }
    lastX=car.x;lastZ=car.z
    render(cars,car,true)
  }
  return {update,reset}
}
