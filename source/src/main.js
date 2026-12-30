import * as T from 'three'
import {shapeLand,spots} from './map.js'
import {createSky} from './sky.js'
import {world,nearby} from './world.js'
import {createCar} from './car.js'
import {Vehicle} from './vehicle.js'
import {DriveAudio} from './audio.js'
import {Trials} from './trials.js'
import {createHUD} from './hud.js'
import {chaseCamera,skidTrails} from './effects.js'
import {loadProfile,saveProfile,paints,models} from './profile.js'
import {createController} from './controller.js'
import {tireSmoke} from './smoke.js'
import {createTraffic} from './traffic.js'
import {createShowroom} from './showroom.js'
import {Navigation} from './navigation.js'
import {submit,stars,medals,velocity} from './events.js'

const canvas=document.getElementById('game')
const loading=document.getElementById('loading')
const retry=document.getElementById('retry')
const status=document.getElementById('loadstatus')
retry.onclick=()=>location.reload()
function fail(message){
  loading.hidden=false
  status.textContent=message
  document.querySelector('.progress').hidden=true
  retry.hidden=false
}

function init(){
  const preferences=loadProfile()
  let saveTime=0
  const save=()=>{saveTime=0;saveProfile(preferences)}
  const gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})
  if(!gl){fail('Enable WebGL 2 and hardware acceleration in your browser, then try again.');return}
  const renderer=new T.WebGLRenderer({canvas,context:gl})
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.18,3200)
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const software=ext&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  const sky=createSky(scene,renderer)
  shapeLand()
  const scenery=world(scene)
  const traffic=createTraffic(scene)
  const rig=new T.Group(),pool=[]
  scene.add(rig)
  function getModel(i){return pool[i]??=createCar(i)}
  let model
  const race=new Trials(scene)
  const nav=new Navigation()
  const cameraRig=chaseCamera(camera,rig,preferences)
  const audio=new DriveAudio()
  const effect=skidTrails(scene)
  const smoke=tireSmoke(scene)
  const car=new Vehicle(nearby,strength=>{
    audio.impact(strength)
    cameraRig.hit(strength)
  },()=>{
    if(race.active)race.recover(car)
    resetView()
    hud.notice('Back on the road')
  })
  const keys=new Set()
  let paused=false,first=true,snap=true,time=0,accum=0,prev=0,avg=0,measured=0,slow=0,headroom=0
  let detail=1,renderNow=true,lastDraw=0,looking=false,routeTime=0,lost=false
  const step=1/120
  let autoLevel=2,resizeNeeded=false,garageModel
  const gallery=createShowroom(renderer,scene.environment,()=>garageModel.root)
  function attach(){
    const index=preferences.model
    model=getModel(index)
    model.setPaint(paints[preferences.colors[index]][1])
    rig.clear()
    rig.add(model.root)
    car.setModel(index)
  }
  attach()
  function resize(){
    const level=preferences.quality===0?autoLevel:preferences.quality===1?0:3
    const width=innerWidth||1,height=innerHeight||1
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    detail=[.59,.78,1,1.15][level]
    const maxPixels=software&&level===0?249000:[550000,950000,1850000,3300000][level]
    const scale=Math.min(devicePixelRatio,[1,1.17,1.45,2][level],Math.sqrt(maxPixels/(width*height)))
    if(software&&level===0)detail=.51
    const w=Math.round(width*scale),h=Math.round(height*scale)
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false)
    renderer.shadowMap.enabled=level>=1
    renderer.shadowMap.needsUpdate=true
    resizeNeeded=false
    renderNow=true
  }
  function resetTimers(){
    prev=performance.now()
    accum=0;slow=0;headroom=0;measured=0
  }
  function resetView(){
    snap=true;renderNow=true;routeTime=0
    traffic.reset(car)
    effect(car,false)
  }
  function pause(on){
    paused=on
    keys.clear()
    document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))
    audio.pause(on)
    resetTimers()
    if(on)save()
    else renderNow=true
  }
  function key(code,on){
    if(!on){keys.delete(code);return}
    if(paused)return
    keys.add(code)
    if(software&&!preferences.quality&&autoLevel>0){autoLevel=0;resizeNeeded=true}
    renderNow=true
  }
  const hud=createHUD(car,race,preferences,{
    key,pause,
    travel(i){
      race.stop()
      nav.clear()
      const {x,z,name}=spots[i]
      car.spawn(x,z)
      resetView()
      hud.notice(name)
    },
    run(i){
      nav.clear()
      race.start(i,car)
      resetView()
      hud.notice(race.active.speed?'Build speed before the blue camera':'Drive through the yellow gates')
    },
    end(){race.stop();resetView();hud.notice('Free roam')},
    reset(){race.recover(car);resetView();hud.notice(race.active?'Checkpoint restored':'Car reset')},
    sound(){
      preferences.sound=audio.enable(!preferences.sound)
      if(!preferences.sound&&!audio.ctx)hud.notice('Audio unavailable')
      if(preferences.sound)audio.update(0,car)
    },
    settings(key){
      save()
      if(key==='quality')resizeNeeded=true
      if(key==='camera'||key==='sky'||key==='traffic')snap=true
      renderNow=true
    },
    showGarage(el,index,hex){
      garageModel=getModel(index)
      garageModel.setPaint(hex)
      garageModel.update(1,{speed:0,steer:0,brake:false,boost:false,slip:0,acceleration:0})
      gallery.mount(el)
    },
    hideGarage(){
      gallery.release()
      attach()
      snap=true
    },
    drive(index,color){
      preferences.model=index
      preferences.colors[index]=color
      save()
      hud.notice(models[index].name+' · '+paints[color][0])
    },
    plan(x,z){
      const candidate=new Navigation()
      candidate.plan(x,z,car)
      return candidate
    },
    navigate(target){
      if(!target)return
      race.stop()
      nav.plan(target.x,target.z,car)
      resetView()
      hud.notice('Follow the blue route')
    },
    clear(){nav.clear();snap=true;hud.notice('Route cleared')},
    async fullscreen(){
      try{
        if(document.fullscreenElement)await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
        if(hud.menu==='settings')hud.show('settings')
      }catch{hud.command('pause');hud.notice('Fullscreen unavailable in this window')}
    }
  },nav)
  const controller=createController(hud.command,hud.notice)
  const commands={KeyC:'cam',KeyR:'reset',KeyV:'sound',KeyM:'map',KeyT:'events',KeyG:'garage',Escape:'pause',KeyP:'pause'}
  const driving=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space']
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||first||lost)return
    const code=e.code
    if(commands[code]){
      e.preventDefault()
      if(!e.repeat)hud.command(commands[code])
    }else if(!paused&&driving.includes(code)){
      if(code==='Space'&&document.activeElement?.tagName==='BUTTON')return
      e.preventDefault()
      if(!e.repeat)key(code,true)
    }
  })
  window.addEventListener('keyup',e=>key(e.code,false))
  window.addEventListener('blur',()=>{
    if(!paused&&!first&&(keys.size||Math.abs(car.speed)>.15||race.active))hud.show('pause')
    keys.clear()
  })
  window.addEventListener('pagehide',save)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&!paused&&!first)hud.show('pause')
    resetTimers()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true
    pause(true)
    if(hud.menu)hud.command('pause')
    fail('Graphics paused. Waiting for the browser to restore WebGL.')
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false
    loading.hidden=true
    sky.restore()
    resizeNeeded=true
    snap=true
    hud.show('pause')
  })
  window.addEventListener('resize',()=>{resizeNeeded=true})
  canvas.addEventListener('pointerdown',()=>{renderNow=true})
  resize()

  const held=(a,b)=>+(keys.has(a)||keys.has(b))
  function readControls(pad){
    return {
      accelerate:held('KeyW','ArrowUp')||pad?.accelerate||0,
      reverse:held('KeyS','ArrowDown')||pad?.reverse||0,
      turn:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')||pad?.turn||0,
      handbrake:keys.has('Space')||!!pad?.handbrake,
      nitro:held('ShiftLeft','ShiftRight')||pad?.nitro
    }
  }
  function finish(result){
    const before=stars(preferences.records)
    submit(result,preferences)
    const after=stars(preferences.records)
    result.unlock=paints.filter(([, ,need])=>need>before&&need<=after).map(([n])=>n).join(', ')
    if(!result.roaming)preferences.runs++
    save()
    if(result.roaming){
      hud.notice(result.name+' · '+velocity(result.value,preferences.units)+(result.grade?' · '+medals[result.grade]:'')+(result.best?' · New best':''))
    }else{
      resetView()
      hud.show('finish',result)
    }
  }
  function adapt(seconds){
    if(seconds<=0)return
    const t=Math.min(seconds,.125)
    const weight=1-Math.exp(-t*2.5)
    avg=avg?1/(1/avg*(1-weight)+weight*seconds):1/seconds
    if(preferences.quality||software)return
    measured+=t
    if(measured<1.1)return
    slow=avg<41?slow+t:0
    headroom=avg>57?headroom+t:0
    if(slow>1.35&&autoLevel>0||headroom>10&&autoLevel<2){
      autoLevel+=slow>0?-1:1
      slow=headroom=measured=0
      resize()
    }
  }
  let shadowX=Infinity,shadowZ=Infinity
  function frame(now){
    if(lost||document.hidden)return
    const pad=first?null:controller(hud.menu,now)
    if(paused)return
    const padDrive=pad&&(pad.accelerate||pad.reverse||pad.turn||pad.handbrake||pad.nitro)
    if(padDrive&&software&&!preferences.quality&&autoLevel>0){autoLevel=0;resizeNeeded=true}
    if(resizeNeeded)resize()
    const idle=!padDrive&&!keys.size&&Math.abs(car.speed)+Math.abs(car.slip)<.02&&!looking&&!race.active?.elapsed
    if(idle&&!renderNow&&!snap&&(software||now-lastDraw<38))return
    const elapsed=Math.max(0,(now-prev)/1000)
    prev=now
    let dt=first?0:Math.min(.125,elapsed)
    if(software&&idle)dt=0
    if(!first&&!idle)adapt(elapsed)
    else if(idle)avg=software?0:(elapsed>0?1/elapsed:0)
    lastDraw=now
    const input=readControls(pad)
    const before=car.distance
    accum+=dt
    while(accum>=step&&!paused){
      accum-=step
      car.step(step,input)
      race.step(step,car,finish)
      effect(car,input.handbrake||Math.abs(car.slip)>4)
    }
    const moved=car.distance-before
    preferences.distance+=moved
    if(Math.abs(car.slip)>3.5&&!car.offroad)preferences.drift+=moved
    preferences.top=Math.max(preferences.top,Math.abs(car.speed)*3.6)
    if(moved>0&&(saveTime+=dt)>6)save()
    traffic.update(paused?0:dt,car,!!preferences.traffic&&!race.active)
    routeTime-=dt
    if(nav.target&&(snap||routeTime<=0)){
      if(nav.update(car))hud.notice('Destination reached')
      routeTime=.16
    }
    time+=dt
    rig.position.set(car.x,car.y,car.z)
    rig.rotation.set(car.pitch,car.heading,car.roll,'YXZ')
    model.update(dt,car)
    looking=cameraRig.update(dt,car,snap)
    smoke(dt,car,camera,input.handbrake,snap)
    sky(time,rig.position,preferences.sky)
    scenery(dt,rig.position,detail)
    if(snap||Math.abs(shadowX-car.x)+Math.abs(shadowZ-car.z)>6){
      shadowX=car.x;shadowZ=car.z
      renderer.shadowMap.needsUpdate=true
    }
    hud.render(dt,avg,snap||renderNow)
    audio.update(dt,car)
    renderer.render(scene,camera)
    if(first){
      first=false
      loading.hidden=true
      window.ready=true
      resetTimers()
    }
    renderNow=false
    snap=false
  }
  function tick(now){
    try{frame(now)}catch(err){
      console.error(err)
      if(!lost){
        pause(true)
        fail('Rendering stopped. Your saved times are safe. Reload to continue.')
        return
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{init()}catch(err){
    console.error(err)
    fail('Could not load the game. Check that your browser supports WebGL 2.')
  }
}))
