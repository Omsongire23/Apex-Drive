import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene } from 'three'
import { Vehicle } from '../src/vehicle.js'
import { createTraffic } from '../src/traffic.js'
import { nearest } from '../src/map.js'

function simulation() {
  const scene=new Scene(), hits=[]
  const car=new Vehicle(()=>null,strength=>hits.push(strength),()=>{})
  const traffic=createTraffic(scene)
  traffic.update(0,car)
  const group=scene.getObjectByName('Traffic')
  function positions(){
    const data=[], matrix=new Matrix4()
    const shadows=group.getObjectByName('Traffic shadows')
    for(let i=0;i<shadows.count;i++){
      shadows.getMatrixAt(i,matrix)
      const m=matrix.elements
      data.push({x:m[12],y:m[13],z:m[14],fx:-m[8],fz:-m[10]})
    }
    return data
  }
  return {car,traffic,hits,group,positions}
}

test('traffic starts on both right-hand lanes and keeps clear of the parked player',()=>{
  const {car,traffic,hits,positions}=simulation()
  const front=positions().filter(v=>Math.abs(v.x)<15 && v.z< -45 && v.z> -92)
  assert.equal(front.length,2)
  for(const v of front){
    const p=nearest(v.x,v.z)
    assert.ok(Math.abs(p.dist-2.69)<.1)
    assert.ok(p.side*v.fz<0)
    assert.ok(Math.abs(p.y-v.y)<.08)
  }
  for(let i=0;i<320;i++)traffic.update(.125,car)
  assert.equal(hits.length,0)
  assert.equal(car.speed,0)
  assert.ok(positions().every(p=>Math.hypot(p.x-car.x,p.z-car.z)>4))
})

test('traffic clears the destination on respawn and stays off during a trial',()=>{
  const {car,traffic,group,positions,hits}=simulation()
  const v=positions()[0]
  car.spawn(v.x,v.z)
  traffic.reset(car)
  traffic.update(0,car)
  assert.ok(positions().every(p=>Math.hypot(p.x-car.x,p.z-car.z)>25))
  traffic.update(.125,car,false)
  assert.equal(group.visible,false)
  traffic.update(.125,car,true)
  assert.equal(group.visible,true)
  assert.equal(hits.length,0)
})

test('a boosted rear-end impact is detected even at 125 ms frame intervals',()=>{
  const {car,traffic,hits}=simulation()
  car.speed=78
  for(let frame=0;frame<12 && !hits.length;frame++){
    car.heading=nearest(car.x,car.z).heading
    for(let i=0;i<15;i++)car.step(1/120,{accelerate:1,nitro:true})
    traffic.update(.125,car)
  }
  assert.equal(hits.length,1)
  assert.ok(hits[0]>0 && hits[0]<=1)
  assert.ok(car.speed<72 && car.contact>0)
  assert.ok(Number.isFinite(car.slip))
})
