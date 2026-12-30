import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createController} from '../src/controller.js'

test('standard gamepad has analog steering, triggers, button edges and disconnect cleanup',()=>{
  const handlers={}, messages=[], events=[]
  const gamepad={connected:true,mapping:'standard',buttons:Array.from({length:17},()=>({value:0})),axes:[0,0]}
  const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window')
  const oldPad=Object.getOwnPropertyDescriptor(navigator,'getGamepads')
  try{
    Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener:(event,handler)=>{handlers[event]=handler}}})
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[gamepad]})
    const poll=createController(key=>events.push(key),text=>messages.push(text))
    gamepad.axes[0]=.09
    assert.equal(poll('',1).turn,0)
    gamepad.axes[0]=-.57
    gamepad.buttons[7].value=.75
    gamepad.buttons[0].value=1
    const state=poll('',2)
    assert.equal(state.nitro,true)
    assert.equal(state.accelerate,.75)
    assert.ok(Math.abs(state.turn+.5)<.001)
    gamepad.buttons[3].value=1
    poll('',3)
    poll('',4)
    assert.deepEqual(events,['cam'])
    gamepad.connected=false
    handlers.gamepaddisconnected()
    assert.equal(poll('',5),null)
    assert.equal(state.accelerate,0)
  }finally{
    if(oldWindow)Object.defineProperty(globalThis,'window',oldWindow)
    else delete globalThis.window
    if(oldPad)Object.defineProperty(navigator,'getGamepads',oldPad)
    else delete navigator.getGamepads
  }
})
