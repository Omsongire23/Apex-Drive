import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Euler, PerspectiveCamera, Group } from 'three'
import { shapeLand, ground, roads } from '../src/map.js'
import { Vehicle } from '../src/vehicle.js'
import { chaseCamera } from '../src/effects.js'

shapeLand()
const dt=1/120
function setup(model=0,obstacles=null) {
  const car=new Vehicle(()=>obstacles,()=>car.hits++,assert.fail)
  car.hits=0
  car.setModel(model)
  car.spawn(-150,-600)
  return car
}
function drive(car,seconds,input){
  for(let i=0;i<Math.round(seconds/dt);i++)car.step(dt,input)
}

test('each garage selection changes launch, slide and governed speed',()=>{
  const launch=[], slide=[]
  for(const [index,top,boost] of [[0,216,284],[1,202,270],[2,260,324]]){
    const car=setup(index)
    drive(car,2,{accelerate:1})
    launch.push(car.speed)
    // Keep the speed test on a straight stretch of the city road.
    for(let i=0;i<19;i++){
      car.z=-600
      drive(car,1,{accelerate:1,nitro:i>=16})
      if(i===15)assert.equal(Math.round(car.speed*3.6),top)
    }
    assert.equal(Math.round(car.speed*3.6),boost)
    assert.equal(car.gear,6)
    car.reset()
    assert.equal(car.model,index)
    car.speed=25
    drive(car,.5,{accelerate:1,handbrake:true,turn:1})
    slide.push(Math.abs(car.slip))
  }
  assert.ok(launch[1]>launch[2]&&launch[2]>launch[0])
  assert.ok(slide[1]>slide[0]&&slide[0]>slide[2])
})

test('braking transitions cleanly into reverse and back to drive',()=>{
  const car=setup()
  drive(car,1,{accelerate:1})
  drive(car,.1,{reverse:1})
  assert.ok(car.brake && car.speed>0)
  drive(car,1.3,{reverse:1})
  assert.equal(car.gear,-1)
  assert.ok(!car.brake && car.speed< -4)
  drive(car,1,{accelerate:1})
  assert.ok(car.gear>0 && car.speed>4)
  drive(car,3,{handbrake:true})
  assert.equal(car.speed,0)
})

test('walls and rails stop the nose without repeated impacts or trapping the driver',()=>{
  for(const rail of [false,true]){
    const car=setup(0,rail?null:[{x:-147.3,z:-620,w:8,h:2}])
    if(rail){car.spawn(0,0);car.heading=Math.PI/2}
    drive(car,5,{accelerate:1})
    assert.equal(car.hits,1)
    assert.ok(rail ? car.x> -4.4 : car.z> -615.9)
    assert.ok(Math.abs(car.speed)<.05)
    drive(car,2.1,{accelerate:1,turn:1})
    drive(car,1,{accelerate:1})
    assert.ok(car.speed>7)
    assert.equal(car.hits,1)
  }
})

test('wheel contacts follow steep paved inclines',()=>{
  const car=setup()
  const orientation=new Euler()
  let inspected=0
  for(const {points} of roads)for(let j=1;j<points.length;j++){
    const p=points[j],prev=points[j-1]
    if(Math.abs(p.y-prev.y)<(p.s-prev.s)*.15)continue
    car.x=p.x+2.69*p.rx
    car.z=p.z+2.69*p.rz
    car.heading=Math.atan2(-p.rz,p.rx)
    car.align(1)
    orientation.set(car.pitch,car.heading,car.roll,'YXZ')
    for(const side of [-.837,.837])for(const axle of [-1.39,1.39]){
      const v=new Vector3(side,0,axle).applyEuler(orientation)
      const clearance=car.y+v.y-ground(car.x+v.x,car.z+v.z)
      assert.ok(clearance>-.015 && clearance<.115)
    }
    inspected++
  }
  assert.ok(inspected>50)
})

test('camera returns after orbit, shortens near walls and mounts above the hood',t=>{
  const canvas={setPointerCapture(){}}
  globalThis.document={querySelector:()=>canvas}
  t.after(()=>{delete globalThis.document})
  const camera=new PerspectiveCamera(48,16/9,.18,3200)
  const options={camera:0}, car=setup(), model=new Group()
  const rig=chaseCamera(camera,model,options)
  rig.update(0,car,true)
  const home=camera.position.clone()
  canvas.onpointerdown({pointerId:1,clientX:0,clientY:0})
  canvas.onpointermove({pointerId:1,clientX:960,clientY:60})
  rig.update(.1,car,false)
  assert.ok(camera.position.distanceTo(home)>2)
  canvas.onpointerup({pointerId:1})
  for(let i=0;i<240;i++)rig.update(dt,car,false)
  assert.ok(camera.position.distanceTo(home)<.01)
  car.nearby=()=>[{x:car.x,z:car.z+6,w:4,h:1}]
  rig.update(dt,car,false)
  assert.ok(camera.position.z<car.z+5)
  options.camera=2
  for(const index of [0,1,2]){
    car.setModel(index)
    rig.update(dt,car,true)
    assert.ok(model.visible && camera.position.y>car.y+1.1)
    assert.ok(camera.position.z<car.z-.55)
  }
})
