import * as T from 'three'

// The same 48 billboards are recycled for every slide and dirt excursion.
export function tireSmoke(scene){
  const capacity=48
  const particles=Array.from({length:capacity},()=>({life:0}))
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')
  const fog=ctx.createRadialGradient(32,32,0,32,32,32)
  fog.addColorStop(0,'#ffffffff')
  fog.addColorStop(.46,'#ffffff83')
  fog.addColorStop(1,'#ffffff00')
  ctx.fillStyle=fog;ctx.fillRect(0,0,64,64)
  const map=new T.CanvasTexture(canvas)
  const plane=new T.PlaneGeometry(1,1)
  const opacity=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
  plane.setAttribute('fade',opacity)
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float fade; varying float puff;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n puff = fade;')
    shader.fragmentShader='varying float puff;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a *= puff;')
  }
  const cloud=new T.InstancedMesh(plane,material,capacity)
  cloud.frustumCulled=false
  cloud.visible=false
  scene.add(cloud)
  const dust=new T.Color(0xddb687),rubber=new T.Color(0xdde5ed)
  const temp=new T.Object3D()
  let cursor=0,spawn=0
  return (dt,car,camera,drift,reset)=>{
    if(reset){
      particles.forEach(p=>p.life=0)
      spawn=0
    }
    const speed=Math.abs(car.speed)
    if(speed>7&&(car.offroad||drift||Math.abs(car.slip)>4.1)){
      const c=Math.cos(car.heading),s=Math.sin(car.heading)
      spawn+=dt*Math.min(19,speed*.75)
      while(spawn>=1){
        spawn--
        for(const side of [-1,1]){
          const p=particles[cursor++%capacity]
          p.life=1
          p.x=car.x+s*1.49+side*.84*c
          p.y=car.y+.14
          p.z=car.z+c*1.49-side*.84*s
          p.vx=side*c*.68+Math.random()-.5
          p.vz=-side*s*.68+Math.random()-.5
          p.color=car.offroad?dust:rubber
        }
      }
    }
    let n=0
    temp.quaternion.copy(camera.quaternion)
    for(const p of particles){
      if(p.life<=0)continue
      p.life-=dt*1.35
      if(p.life<=0)continue
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=.68*dt
      temp.position.set(p.x,p.y,p.z)
      temp.scale.setScalar(.4+(1-p.life)*1.75)
      temp.updateMatrix()
      cloud.setMatrixAt(n,temp.matrix)
      cloud.setColorAt(n,p.color)
      opacity.setX(n++,p.life*.31)
    }
    cloud.count=n
    cloud.visible=n>0
    if(n)cloud.instanceMatrix.needsUpdate=cloud.instanceColor.needsUpdate=opacity.needsUpdate=true
  }
}
