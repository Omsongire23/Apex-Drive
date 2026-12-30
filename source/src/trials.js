import * as T from 'three'
import {events,traps,circuits} from './events.js'
export {circuits,timeString} from './events.js'

function marker(speed){
  const group=new T.Group()
  const mat=new T.MeshBasicMaterial({color:speed?0x4beafb:0xffda32})
  const dark=new T.MeshBasicMaterial({color:0x17202d})
  for(const side of [-1,1]){
    const flag=new T.Mesh(new T.BoxGeometry(.45,4,.22),mat)
    flag.position.set(side*6.1,2,0)
    group.add(flag)
    for(let i=0;i<3;i++){
      const stripe=new T.Mesh(new T.BoxGeometry(.46,.16,.23),dark)
      stripe.position.set(side*6.1,2.6+i*.37,0)
      stripe.rotation.z=side*.31
      group.add(stripe)
    }
    if(!speed){
      const arrow=new T.Mesh(new T.BoxGeometry(1.23,.27,.26),mat)
      arrow.rotation.z=side*.54
      arrow.position.set(side*.47,4.8,0)
      group.add(arrow)
    }else{
      const box=new T.Mesh(new T.BoxGeometry(.82,.66,.45),dark)
      box.position.set(side*6.1,4.23,0)
      group.add(box)
      const lens=new T.Mesh(new T.CylinderGeometry(.2,.2,.5,10),mat)
      lens.rotation.x=Math.PI/2
      lens.position.copy(box.position)
      group.add(lens)
    }
  }
  const halo=new T.Mesh(new T.BoxGeometry(12,4,.04),new T.MeshBasicMaterial({color:mat.color,transparent:true,opacity:speed?.055:.1,depthWrite:false}))
  halo.position.y=2
  group.add(halo)
  return group
}
function position(group,p){
  group.position.set(p.x,p.y,p.z)
  group.rotation.y=Math.atan2(-p.rz,p.rx)
}
export class Trials{
  constructor(scene){
    this.gate=marker(false)
    scene.add(this.gate)
    const template=marker(true)
    this.speedGates=traps.map(t=>{
      const obj=template.clone()
      scene.add(obj)
      position(obj,t.gates[0])
      return obj
    })
    this.latched=new Set()
    this.stop()
  }
  stop(){
    this.active=null
    this.gate.visible=false
    this.goal=null
    this.nearby=null
    this.id=-1
    this.speedGates.forEach(g=>g.visible=true)
  }
  start(id,vehicle){
    this.stop()
    this.active=events[id]
    this.id=id
    const r=this.active
    vehicle.spawn(r.x,r.z,r.dir)
    this.index=0
    this.elapsed=0
    this.speedGates.forEach((g,i)=>g.visible=id===circuits.length+i)
    this.setGoal()
  }
  setGoal(){
    const p=this.goal=this.active.gates[this.index]
    this.gate.visible=!this.active.speed
    position(this.gate,p)
  }
  recover(vehicle){
    if(!this.active){vehicle.reset();return}
    const r=this.active
    const p=this.index?r.gates[this.index-1]:r.points[0]
    const charge=vehicle.charge
    vehicle.spawn(p.x,p.z,r.dir)
    vehicle.heading=Math.atan2(-p.rz,p.rx)+(r.dir<0?Math.PI:0)
    vehicle.align(1)
    vehicle.charge=charge
  }
  step(dt,vehicle,finish){
    if(!this.active){
      this.nearby=null
      for(let i=0;i<traps.length;i++){
        const e=traps[i],p=e.gates[0]
        const dx=vehicle.x-p.x,dz=vehicle.z-p.z,d2=dx*dx+dz*dz
        if(d2>42*42)this.latched.delete(i)
        if(d2>155*155||this.latched.has(i))continue
        const side=Math.abs(p.rx*dx+p.rz*dz)
        if(side<64)this.nearby=e
        if(side<7.5&&Math.abs(p.rz*dx-p.rx*dz)<1.1&&Math.abs(vehicle.speed)>2){
          this.latched.add(i)
          finish({id:i+circuits.length,name:e.name,value:Math.abs(vehicle.speed)*3.6,roaming:true})
          this.nearby=null
        }
      }
      return
    }
    if(this.elapsed || Math.abs(vehicle.speed)>.1)this.elapsed+=dt
    const dx=this.goal.x-vehicle.x,dz=this.goal.z-vehicle.z
    if(Math.abs(this.goal.rx*dx+this.goal.rz*dz)>7.5 || Math.abs(this.goal.rz*dx-this.goal.rx*dz)>1.1)return
    if(!this.elapsed)return
    if(++this.index<this.active.gates.length)this.setGoal()
    else{
      const {name,speed}=this.active
      const result={id:this.id,name,time:this.elapsed,value:speed?Math.abs(vehicle.speed)*3.6:this.elapsed}
      if(speed)this.latched.add(this.id-circuits.length)
      this.stop()
      finish(result)
    }
  }
}
