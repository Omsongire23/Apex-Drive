import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {Navigation} from '../src/navigation.js'
import {spots,roads} from '../src/map.js'
import {events,rank,submit,stars,timeString,scoreText,circuits,traps} from '../src/events.js'
import {Trials} from '../src/trials.js'
import {loadProfile,saveProfile} from '../src/profile.js'

test('navigates between every district and keeps previews independent',()=>{
  const nav=new Navigation(), preview=new Navigation()
  for(const dest of spots){
    for(const start of spots){
      if(dest===start)continue
      nav.plan(dest.x,dest.z,start)
      assert.ok(Number.isFinite(nav.distance)&&nav.distance>=Math.hypot(dest.x-start.x,dest.z-start.z)-5)
      assert.ok(nav.points.length>0)
      assert.equal(nav.points.at(-1),nav.target)
      const other=spots.find(s=>s!==dest&&s!==start)
      preview.plan(start.x,start.z,other)
      nav.update(other)
      assert.equal(nav.points.at(-1),nav.target)
      assert.ok(nav.update(dest))
      assert.equal(nav.target,null)
    }
  }
})
test('records keep lower times and higher trap speeds across the whole calendar',()=>{
  const state={records:{}}
  for(const [id,e] of events.entries()){
    assert.equal(rank(e,0),0)
    assert.equal(rank(e,e.targets[0]),1)
    assert.equal(rank(e,e.targets[1]),2)
    assert.equal(rank(e,e.targets[2]),3)
    const result=submit({id,value:e.targets[2]},state)
    assert.ok(result.best)
    const second=submit({id,value:e.targets[0]},state)
    assert.equal(second.best,false)
    assert.equal(state.records[e.name],e.targets[2])
  }
  assert.equal(stars(state.records),36)
  assert.equal(timeString(59.999),'1:00.00')
  assert.equal(scoreText(traps[0],100,true),'62 mph')
})
test('speed cameras count a crossing once and re-arm after the car leaves',()=>{
  const race=new Trials(new Scene()),p=traps[0].gates[0]
  const car={x:p.x,z:p.z,speed:50}
  const results=[]
  for(let j=0;j<5;j++)race.step(1/120,car,r=>results.push(r))
  assert.equal(results.length,1)
  assert.equal(results[0].value,180)
  assert.equal(results[0].id,circuits.length)
  car.x+=55
  race.step(1/120,car,assert.fail)
  car.x-=55
  car.speed=-20
  race.step(1/120,car,r=>results.push(r))
  assert.equal(results.length,2)
  assert.equal(results[1].value,72)
})
test('all event paths are continuous with no disconnected gate segments',()=>{
  for(const e of events){
    assert.ok(roads[e.road])
    for(let i=1;i<e.points.length;i++) assert.ok(e.points[i].distanceTo(e.points[i-1])<7,e.name)
    assert.equal(e.gates.at(-1),e.points.at(-1))
  }
})
test('saved progress migrates legacy paint and safely handles invalid data',()=>{
  let raw=JSON.stringify({paint:3,records:{'Coastal Sprint':42},quality:999,model:-2})
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>raw,setItem:(key,data)=>{raw=data}}})
  try{
    const options=loadProfile()
    assert.deepEqual(options.colors,[3,2,1])
    assert.equal(options.model,0)
    assert.equal(options.quality,0)
    assert.equal(options.records['Coastal Sprint'],42)
    options.model=2
    assert.ok(saveProfile(options))
    assert.equal(loadProfile().model,2)
    raw='{broken'
    assert.equal(loadProfile().model,0)
  }finally{
    if(old)Object.defineProperty(globalThis,'localStorage',old)
    else delete globalThis.localStorage
  }
})
