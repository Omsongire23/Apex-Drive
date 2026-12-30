import * as T from 'three'
import { ground, clamp } from './map.js'

// A fixed-size strip buffer keeps drifts from allocating new meshes every frame.
export function skidTrails(scene) {
  const max=720
  const pos=new T.BufferAttribute(new Float32Array(max*18),3).setUsage(T.DynamicDrawUsage)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',pos)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x191724,side:T.DoubleSide,transparent:true,opacity:.56,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  mesh.frustumCulled=false
  geo.setDrawRange(0,0)
  scene.add(mesh)
  let offset=0,prev=null,count=0
  return (state,drift)=>{
    if(!drift || state.offroad || Math.abs(state.speed)<5){prev=null;return}
    let s=Math.sin(state.heading),c=Math.cos(state.heading)
    const x=state.x+s*1.4,z=state.z+c*1.4
    const last=prev?Math.hypot(prev.x-x,prev.z-z):Infinity
    if(last<.32)return
    const here={x,z,c,s,y:ground(x,z)+.035}
    if(last<10){
      for(const side of [-.83,.83]){
        for(const [j,l] of [[0,-1],[0,1],[1,-1],[0,1],[1,-1],[1,1]]){
          const p=j?prev:here, t=side+l*.128
          pos.setXYZ(offset++,p.x+t*p.c,p.y,p.z-t*p.s)
        }
        count=Math.min(max*6,count+6)
        if(offset>=max*6)offset=0
      }
      pos.needsUpdate=true
      geo.setDrawRange(0,count)
    }
    prev=here
  }
}

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const hoodHeight=[1.26,1.37,1.18]

// Shorten the chase arm before entering nearby scenery. Samples stay inside
// the collision grid's three-metre padding, even on portrait displays.
function cameraClearance(car,s,c,reach) {
  if(!car.nearby)return reach
  const invX=1/(s||1e-8),invZ=1/(c||1e-8)
  let limit=reach
  const count=Math.ceil(reach/4)
  for(let i=0;i<count;i++){
    const d=reach*(i+.5)/count
    const list=car.nearby(car.x+d*s,car.z+d*c)
    if(!list)continue
    for(const o of list){
      const x=o.x-car.x, z=o.z-car.z
      const x1=(x-o.w-.38)*invX, x2=(x+o.w+.38)*invX
      const z1=(z-o.h-.38)*invZ, z2=(z+o.h+.38)*invZ
      const near=Math.max(Math.min(x1,x2),Math.min(z1,z2))
      const far=Math.min(Math.max(x1,x2),Math.max(z1,z2))
      if(near<=far&&far>=0)limit=Math.min(limit,Math.max(.5,near))
    }
  }
  return limit
}

export function chaseCamera(camera,model,options) {
  const game=document.querySelector('#game')
  let heading=0,pitch=0,orbit=0,tilt=0,look=0,elevation=0
  let drag=null,px,py,kick=0,phase=0,fov=48,arm=1,previous=options.camera
  game.onpointerdown=e=>{
    if(drag!==null)return
    drag=e.pointerId
    game.setPointerCapture(drag)
    px=e.clientX;py=e.clientY
  }
  game.onpointermove=e=>{
    if(drag!==e.pointerId)return
    look=wrap(look+(e.clientX-px)*.007)
    if(options.camera===2)look=clamp(look,-1.37,1.37)
    elevation=clamp(elevation+(e.clientY-py)*.004,-.115,options.camera===2?.23:.42)
    px=e.clientX;py=e.clientY
  }
  game.onlostpointercapture=game.onpointerup=game.onpointercancel=e=>{
    if(e.pointerId===drag)drag=null
  }
  const local=new T.Vector3(),rotation=new T.Euler()
  return {
    hit(amount){kick=clamp(amount,0,1)*.073;phase=0},
    update(dt,car,snap){
      const {x,y,z}=car, mode=options.camera, front=mode===2
      if(mode!==previous){snap=true;previous=mode}
      const ease=rate=>snap?1:1-Math.exp(-dt*rate)
      if(snap){
        if(drag===null)look=elevation=0
        kick=0
        arm=1
      }
      if(drag===null){
        look*=1-ease(5.7)
        elevation*=1-ease(5.7)
      }
      orbit=wrap(orbit+wrap(look-orbit)*ease(28))
      tilt+=(elevation-tilt)*ease(28)
      heading+=wrap(car.heading-heading)*ease(front?32:7.5)
      pitch+=(car.pitch-pitch)*ease(front?19:9.5)
      const extra=clamp(1.51/camera.aspect-1,0,1.6)
      const zoom=clamp(Math.abs(car.speed)/63,0,1)
      const h=heading+orbit, s=Math.sin(h), c=Math.cos(h)
      phase+=dt*55
      const shake=Math.sin(phase)*kick
      kick*=1-ease(12)
      if(front){
        // Fix the eye to the body, ahead of the windshield. Only the viewing
        // direction follows the pointer, never the mounting point.
        local.set(0,hoodHeight[car.model]??hoodHeight[0],-.7)
        local.applyEuler(rotation.set(car.pitch,car.heading,car.roll,'YXZ'))
        camera.position.set(x+local.x,y+local.y+shake*.35,z+local.z)
        camera.rotation.set(pitch*.94-.086-tilt,h,car.roll*.28-shake*.22,'YXZ')
      }else{
        const high=mode===1
        const offset=high?.294:.115
        const full=(high?9.6:7.55)*(1+extra*.5)+zoom*.42
        const clearance=cameraClearance(car,s,c,full)/full
        arm=Math.min(clearance,arm+(clearance-arm)*ease(6.8))
        const reach=full*arm
        const grade=pitch*Math.cos(h-car.heading)
        const height=high?4.6:2.43+extra*.93
        const cx=x+s*reach,cz=z+c*reach
        const expected=y+height+reach*(tilt-.88*Math.sin(grade))
        const cy=Math.max(expected+shake,ground(cx,cz)+.64)
        const lookDown=offset+tilt-grade*.84
        const drop=Math.tan(lookDown)*reach+(height-1.38)*(1-arm)
        const angle=Math.atan2(drop+cy-expected,reach)
        camera.position.set(cx,cy,cz)
        camera.rotation.set(-angle,h,-shake*.32,'YXZ')
      }
      const goal=48+zoom*7+(car.boost?6.5:0)+extra*3
      fov+=(goal-fov)*ease(5)
      if(Math.abs(camera.fov-fov)>.005){
        camera.fov=fov
        camera.updateProjectionMatrix()
      }
      model.visible=true
      // Finish any pending camera motion before the idle renderer sleeps.
      return drag!==null||Math.abs(orbit)+Math.abs(tilt)+Math.abs(wrap(heading-car.heading))+
        Math.abs(pitch-car.pitch)+kick>.002 || Math.abs(goal-fov)>.02
    }
  }
}
