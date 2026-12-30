import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {shapeLand,spots,roads,nearest,terrain,ground} from '../src/map.js'
import {Vehicle} from '../src/vehicle.js'
import {circuits,Trials} from '../src/trials.js'

shapeLand()
const newCar=()=>new Vehicle(()=>null,()=>{},()=>{})
const dt=1/120
function drive(car,seconds,controls){
  const input={accelerate:0,reverse:0,turn:0,nitro:false,handbrake:false,...controls}
  for(let i=0;i<seconds/dt;i++)car.step(dt,input)
}
test('all travel points have drivable lanes and finite transforms',()=>{
  for(const {x,z} of spots){
    const car=newCar()
    car.spawn(x,z)
    assert.ok(nearest(car.x,car.z).dist<3)
    assert.ok(car.y>1)
    for(const n of [car.y,car.pitch,car.roll,car.heading])assert.ok(Number.isFinite(n))
  }
})
test('braking, reverse, drift, recovery and idle',()=>{
  const car=newCar()
  drive(car,1,{accelerate:1})
  assert.ok(car.speed>9 && car.z< -4)
  drive(car,.4,{accelerate:1,turn:1,handbrake:true})
  assert.ok(car.slip<-.5)
  drive(car,1.2,{reverse:1})
  assert.ok(car.speed<0)
  car.reset()
  drive(car,.5,{})
  assert.equal(car.speed,0)
  assert.equal(car.gear,0)
  assert.ok(nearest(car.x,car.z).dist<3)
})
test('boost depletes and recovers',()=>{
  const car=newCar()
  car.spawn(-150,-600)
  drive(car,3.9,{accelerate:1,nitro:true})
  assert.ok(car.speed>60)
  assert.ok(car.charge<.01 && car.lockout>1.8)
  drive(car,2,{})
  assert.ok(car.charge>.1)
})
test('the entire road network stays on land with no invalid grades',()=>{
  for (const {points} of roads) for (const p of points){
    assert.ok(terrain(p.x,p.z)>0)
    for(const offset of [-5,0,5]) assert.ok(Math.abs(ground(p.x+offset*p.rx,p.z+offset*p.rz)-p.y)<.05)
    assert.ok(p.y>0 && Math.abs(Math.hypot(p.rx,p.rz)-1)<.001)
  }
})
test('time trials wait for throttle and finish only after ordered gates',()=>{
  const race=new Trials(new Scene()),car=newCar()
  circuits.forEach((route,id)=>{
    race.start(id,car)
    race.step(1,car,assert.fail)
    assert.equal(race.elapsed,0)
    assert.ok(route.gates.length>=5)
    car.speed=20
    let result
    for(const goal of route.gates){
      car.x=goal.x
      car.z=goal.z
      race.step(1,car,r=>result=r)
    }
    assert.equal(result.time,route.gates.length)
    assert.equal(race.active,null)
    assert.equal(race.gate.visible,false)
  })
})
