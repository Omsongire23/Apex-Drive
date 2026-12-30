// Standard browser gamepads. Treat button presses as edges so holding a
// shortcut never flips repeatedly between the road and a menu.
export function createController(command,announce){
  let attached=false,previous=[],lastView=''
  let lastAction=0
  const state={accelerate:0,reverse:0,turn:0,handbrake:false,nitro:false}
  const read=()=>{try{return navigator.getGamepads?.()??[]}catch{return []}}
  const find=()=>Array.from(read()).find(p=>p?.connected&&p.mapping==='standard')
  function clear(){
    state.accelerate=state.reverse=state.turn=0
    state.handbrake=state.nitro=false
  }
  window.addEventListener('gamepadconnected',e=>{
    if(e.gamepad.mapping!=='standard')return
    attached=true
    announce('Controller connected')
  })
  window.addEventListener('gamepaddisconnected',()=>{
    attached=!!find()
    previous=[]
    clear()
    if(!attached)announce('Controller disconnected')
  })
  attached=!!find()
  function moveFocus(dx,dy){
    const panel=document.getElementById('panel')
    const buttons=[...panel.querySelectorAll('button')].filter(b=>b.offsetWidth)
    const current=document.activeElement
    if(!buttons.includes(current)){buttons[1]?.focus();return}
    const from=current.getBoundingClientRect()
    let target=null,min=Infinity
    for(const el of buttons){
      if(el===current)continue
      const b=el.getBoundingClientRect()
      const x=b.left-from.left+(b.width-from.width)/2
      const y=b.top-from.top+(b.height-from.height)/2
      const along=dx*x+dy*y,side=Math.abs(dx*y-dy*x)
      if(along<=3)continue
      const cost=along+side*1.8
      if(cost<min){min=cost;target=el}
    }
    target?.focus()
  }
  return (menu,now)=>{
    if(!attached)return null
    const pad=find()
    if(!pad){clear();return null}
    const value=i=>pad.buttons[i]?.value||0
    const pressed=i=>value(i)>.45&&!previous[i]
    const axis=pad.axes[0]||0
    const steer=Math.abs(axis)<.14?0:Math.sign(axis)*Math.min(1,(Math.abs(axis)-.14)/.86)
    clear()
    if(pressed(9)||(menu&&pressed(1)))command('pause')
    else if(menu){
      const dx=Number(value(15)>.5||axis>.6)-Number(value(14)>.5||axis<-.6)
      const dy=Number(value(13)>.5||pad.axes[1]>.6)-Number(value(12)>.5||pad.axes[1]<-.6)
      if(menu!==lastView)document.querySelector('dialog .primary, dialog .selected, dialog .menuitem')?.focus()
      else if(pressed(0))document.activeElement?.click()
      else if((dx||dy)&&now-lastAction>180){
        moveFocus(Math.abs(axis)>Math.abs(pad.axes[1])||!dy?dx:0,dy)
        lastAction=now
      }
    }else if(pressed(8))command('map')
    else if(pressed(3))command('cam')
    else if(pressed(2))command('reset')
    else if(pressed(4))command('events')
    else if(pressed(5))command('garage')
    else{
      state.accelerate=value(7)>.04?value(7):0
      state.reverse=value(6)>.04?value(6):0
      state.turn=steer
      state.nitro=value(0)>.45
      state.handbrake=value(1)>.45
    }
    for(let i=0;i<pad.buttons.length;i++)previous[i]=value(i)>.45
    lastView=menu
    return state
  }
}
