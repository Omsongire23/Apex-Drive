import {coastline,district,roads,spots} from './map.js'
import {events, circuits, traps, rank, scoreText, distance, velocity, timeString, medals, medalColors, stars, goldCount, recordCount} from './events.js'
import {paints,models} from './profile.js'
const $=id=>document.getElementById(id)
const paths={
  cam:'<path d="M3 6.5h4L8.7 4h6.6L17 6.5h4a1 1 0 011 1V19a1 1 0 01-1 1H3a1 1 0 01-1-1V7.5a1 1 0 011-1Z"/><circle cx="12" cy="13" r="4"/>',
  settings:'<path d="M9.6 2h4.8l.7 2.4 2.1 1.2 2.4-.6 2.3 4.1-1.8 1.8v2.3l1.8 1.8-2.3 4.1-2.4-.6-2.1 1.2-.7 2.3H9.6l-.7-2.3-2-1.2-2.5.6L2 15l1.9-1.8v-2.3L2 9.1 4.4 5l2.5.6 2-1.2Z"/><circle cx="12" cy="12" r="3.4"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3Z M16 10l5 5m0-5-5 5"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3Z M16 8.5a5 5 0 010 7M19 5a9 9 0 010 14"/>',
  pause:'<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',
  pin:'<path stroke="none" fill="currentColor" fill-rule="evenodd" d="M12 23S3 14 3 9a9 9 0 0118 0c0 5-9 14-9 14Zm0-10a4 4 0 100-8 4 4 0 000 8Z"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  map:'<path d="M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2V5Zm6-2v15m6-12v15"/>',
  reset:'<path d="M4 5v6h6m-6 0a8 8 0 1 1 2 7"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2.2m0 3h.01"/>',
  flag:'<path d="M5 22V4c6-5 9 4 15 0v11c-6 4-9-5-15 0"/>',
  left:'<path d="m15 5-7 7 7 7" stroke-width="3"/>',right:'<path d="m9 5 7 7-7 7" stroke-width="3"/>',
  up:'<path d="m4 15 8-8 8 8" stroke-width="3"/>',down:'<path d="m4 9 8 8 8-8" stroke-width="3"/>'
}
paths.events=paths.flag
paths.garage='<path d="M3 12l2.1-6.1A2 2 0 0 1 7 4.5h10a2 2 0 0 1 1.9 1.4L21 12m-18 0-1 1v5h20v-5l-1-1-3-1H6Zm0 6v2m18-2v2M6 14.5h2m8 0h2"/>'
paths.trophy='<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v6m-5 1h10"/>'
paths.gauge='<path d="M4 19a10 10 0 1 1 16 0zm8-5 5-6"/><circle cx="12" cy="14" r="1.5"/>'
paths.lock='<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 118 0v3"/>'
paths.expand='<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>'
paths.chevron='<path d="m6 10 6-6 6 6M12 4v16"/>'
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+paths[k]+'</svg>'
const xy=(a,r)=>[110+Math.cos(a)*r,110+Math.sin(a)*r]
const pt=(a,r)=>xy(a*Math.PI/180,r).join(',')
const arc=(a,b,r)=>'M'+pt(a,r)+'A'+r+','+r+' 0 '+(b-a>180?1:0)+' 1 '+pt(b,r)

function dial(){
  let content=''
  for(let i=0;i<40;i++){
    const a=143+i*6.35
    content+='<path d="'+arc(a,a+5,100)+'" fill="none" stroke="'+(i<34?'#f1f7ff66':'#ff5949')+'" stroke-width="8"/>'
    content+='<path class="rev" d="'+arc(a,a+5,100)+'" fill="none" stroke="'+(i<34?'#ffcf29':'#ff483a')+'" stroke-width="8"/>'
    if(i%5===0) content+='<path d="M'+pt(a,87)+'L'+pt(a,92)+'" stroke="#fff9" stroke-width="1.8"/>'
  }
  $('tach').innerHTML=content
  const parts=[...document.querySelectorAll('.rev')]
  let prev=-1,lastSpeed=-1
  return (car,unit)=>{
    const n=Math.round(car.rpm/8400*40)
    if(n!==prev){parts.forEach((e,i)=>e.style.opacity=i<n?1:0);prev=n}
    const sp=Math.round(Math.abs(car.speed)*(unit==='KM/H'?3.6:2.23694))
    if(sp!==lastSpeed){
      $('speed').innerHTML='<span>'+(sp<10?'00':sp<100?'0':'')+'</span>'+sp
      lastSpeed=sp
    }
    const g=car.gear===0?'N':car.gear===-1?'R':String(car.gear)
    if($('gear').textContent!==g)$('gear').textContent=g
    $('tank').style.transform='scaleX('+car.charge+')'
    $('unit').textContent=unit
  }
}

const roadPaths=roads.map(r=>{
  const p=new Path2D()
  for(const v of r.points)p.lineTo(v.x,v.z)
  return p
})
const island=new Path2D()
for(let i=-1340;i<1430;i+=14)island.lineTo(coastline(i),i)
for(let i=0;i<2100;i+=16)island.lineTo(i,1450+40*Math.cos(i/128))
for(let i=1450;i>-1340;i-=14)island.lineTo(2110+55*Math.sin(i/137),i)
for(let i=2100;i>-121;i-=16)island.lineTo(i,-1370-60*Math.cos(i/100))
island.closePath()
function drawMap(canvas,car,race,full=false,nav=null,preview=null){
  const ctx=canvas.getContext('2d')
  const size=canvas.width,scale=size/(full?3250:385)
  const angle=full?0:car.heading
  const mx=full?885:car.x,mz=full?40:car.z
  ctx.setTransform(1,0,0,1,0,0)
  ctx.fillStyle=full?'#235272':'#245371'
  ctx.fillRect(0,0,size,size)
  ctx.translate(size/2,size/2)
  ctx.save()
  ctx.rotate(angle)
  ctx.scale(scale,scale)
  ctx.translate(-mx,-mz)
  ctx.fillStyle='#22323e';ctx.fill(island)
  ctx.lineWidth=(full?3:4)/scale;ctx.strokeStyle='#5994a6';ctx.stroke(island)
  ctx.save()
  ctx.clip(island)
  ctx.strokeStyle='#d4e4ff0b';ctx.lineWidth=2/scale
  ctx.beginPath()
  for(let i=-1700;i<=2450;i+=full?200:55){
    ctx.moveTo(i,-1700);ctx.lineTo(i,1600)
    ctx.moveTo(-1700,i);ctx.lineTo(2650,i)
  }
  ctx.stroke();ctx.restore()
  ctx.lineJoin='round';ctx.lineCap='round'
  ctx.strokeStyle='#cdd7df'
  ctx.lineWidth=(full?5:9)/scale
  for(const p of roadPaths)ctx.stroke(p)
  const line=preview||race.active||nav?.target&&nav
  if(!line||line===nav){
    for(const trap of traps){
      const p=trap.gates[0]
      ctx.fillStyle='#091420'
      ctx.beginPath();ctx.arc(p.x,p.z,(full?14:17)/scale,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#55eeff'
      ctx.beginPath();ctx.arc(p.x,p.z,(full?9:12)/scale,0,Math.PI*2);ctx.fill()
    }
  }
  if(line){
    ctx.strokeStyle='#51edff';ctx.lineWidth=(preview?15:full?8:11)/scale
    ctx.beginPath()
    for(const p of line.points)ctx.lineTo(p.x,p.z)
    ctx.stroke()
    if(preview){
      const p=line.points[0]
      ctx.fillStyle='#101820';ctx.beginPath();ctx.arc(p.x,p.z,28/scale,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.z,18/scale,0,Math.PI*2);ctx.fill()
    }
    const {x,z}=preview?line.points.at(-1):race.goal||nav.target
    const ratio=full?1:Math.max(1,Math.hypot(x-mx,z-mz)*scale/(size*.4))
    ctx.fillStyle='#ffca1a'
    ctx.beginPath();ctx.arc(mx+(x-mx)/ratio,mz+(z-mz)/ratio,full?13/scale:15/scale,0,Math.PI*2);ctx.fill()
  }
  ctx.restore()
  if(preview)return
  if(full){
    spots.forEach(({x,z},i)=>{
      const near=Math.hypot(car.x-x,car.z-z)<159
      ctx.save();ctx.translate((x-mx)*scale+(near?65:0),(z-mz)*scale)
      ctx.fillStyle='#f3f6fb';ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.fill()
      ctx.fillStyle='#111d2c';ctx.textAlign='center';ctx.font='700 31px Barlow';ctx.fillText(i+1,0,11)
      ctx.restore()
    })
    ctx.translate((car.x-mx)*scale,(car.z-mz)*scale)
    ctx.rotate(-car.heading)
  }else{
    const x=181*Math.sin(angle),y=-181*Math.cos(angle)
    ctx.fillStyle='#0b1421';ctx.beginPath();ctx.arc(x,y,23,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#fff';ctx.font='700 30px Barlow';ctx.textAlign='center';ctx.fillText('N',x,y+10)
  }
  ctx.beginPath()
  ctx.moveTo(0,-31);ctx.lineTo(23,23);ctx.lineTo(0,13);ctx.lineTo(-23,23);ctx.closePath()
  ctx.lineWidth=8;ctx.strokeStyle='#142331';ctx.stroke()
  ctx.fillStyle='#ffcf29';ctx.fill()
}

const menuBtn=(type,action,title,aside='')=>'<button class="menuitem" data-action="'+action+'">'+icon(type)+title+'<span>'+aside+'</span></button>'
export function createHUD(car,race,options,actions,nav){
  const dash=dial(),panel=$('panel')
  let menu='',noticeTimer,radarTime=0,eventId=0,selection=options.model,color=options.colors[options.model],pin=null
  function notice(message){
    $('notice').textContent=message
    $('notice').style.opacity=1
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>$('notice').style.opacity=0,2100)
  }
  for(const [id,label] of [['garage','Garage'],['events','Events']])$(id).innerHTML=icon(id)+'<span>'+label+'</span>'
  for(const id of ['cam','pause','settings','pin'])$(id).innerHTML=icon(id)
  document.querySelectorAll('#touch button').forEach((el,i)=>{
    if(i<4)el.innerHTML=icon(['left','right','down','up'][i])
    const off=()=>{actions.key(el.dataset.key,false);el.classList.remove('pressed')}
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);actions.key(el.dataset.key,true);el.classList.add('pressed')}
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=off
  })
  function volume(){
    $('sound').innerHTML=icon(options.sound?'sound':'mute')
    $('sound').setAttribute('aria-label',options.sound?'Mute sound':'Enable sound')
  }
  volume()
  const label=(e,v)=>scoreText(e,v,options.units)
  const totalStars=()=>stars(options.records)
  const award=(level)=>'<span class="award" style="--award:'+medalColors[level]+'">'+(level?icon('trophy')+medals[level]:'No medal')+'</span>'
  const targets=e=>'<div class="targets">'+e.targets.map((t,i)=>'<div>'+award(i+1)+'<strong>'+label(e,t)+'</strong></div>').join('')+'</div>'
  const completion=()=>'<span class="earned">'+icon('trophy')+totalStars()+' / '+(events.length*3)+' stars</span>'
  const confirm=(key,title)=>'<button class="primary" data-action="'+key+'">'+title+'</button>'
  const switches=(title,key,list)=>'<h2>'+title+'</h2><div class="switches">'+list.map((t,i)=>'<button class="'+(options[key]===i?'selected':'')+'" aria-pressed="'+(options[key]===i)+'" data-action="'+key+':'+i+'">'+t+'</button>').join('')+'</div>'
  const mapCanvas='<canvas id="atlas" width="950" height="950" aria-label="Map of the island"></canvas>'
  function close(){
    if(menu==='garage')actions.hideGarage()
    menu=''
    panel.close()
    actions.pause(false)
    document.activeElement?.blur()
  }
  function eventsView(){
    const e=events[eventId],record=options.records[e.name],speed=e.speed
    const list=events.map((event,i)=>{
      if(event.speed!==speed)return ''
      const score=options.records[event.name]
      const best=label(event,score)
      const medal=rank(event,score)
      return '<button data-action="select:'+i+'" aria-pressed="'+(i===eventId)+'" class="event-row '+(i===eventId?'selected':'')+'">'+
        '<span class="event-index">0'+(1+i%circuits.length)+'</span><span>'+event.name+'<small>'+distance(event.length,options.units)+(event.speed?' approach':' · '+event.gates.length+' gates')+'</small></span>'+
        '<span style="color:'+medalColors[medal]+'">'+best+'</span></button>'
    }).join('')
    return '<div class="events-header"><div class="switches"><button class="'+(speed?'':'selected')+'" data-action="select:0">Time trials</button><button class="'+(speed?'selected':'')+'" data-action="select:'+circuits.length+'">Speed traps</button></div>'+completion()+'</div>'+
    '<div class="event-grid"><div class="event-list">'+list+'</div><div class="event-details">'+
    '<div class="route-card">'+mapCanvas+'<div><h2>'+ (speed?'Speed trap':'Time trial')+'</h2><h3>'+e.name+'</h3>'+
    '<p>'+(speed?'Hit the highest speed you can at the blue camera.':'Pass every yellow gate in order. The clock starts when you move.')+'</p>'+
    (record?award(rank(e,record)):'')+'</div></div>'+targets(e)+confirm('run:'+eventId,race.active?'Switch to this event':'Start event')+'</div></div>'+
    '<div class="fine">Earn up to three stars per event to unlock new paint colors in the garage.</div>'
  }
  function garageView(){
    const spec=models[selection],points=totalStars()
    return '<div class="garage-grid"><div><div class="stage"><canvas id="showroom" width="960" height="510" aria-label="Vehicle preview. Drag to rotate."></canvas><span>Drag to rotate</span></div>'+
      '<div class="fleet">'+models.map((m,i)=>'<button data-action="model:'+i+'" class="'+(selection===i?'selected':'')+'" aria-pressed="'+(selection===i)+'">'+m.name+'<small>'+m.type+'</small></button>').join('')+'</div></div>'+
      '<div class="specs"><h2>'+spec.type+'</h2><h3>'+spec.name+'</h3><p>'+spec.description+'</p>'+
      ['Speed','Launch','Grip'].map((name,i)=>'<div class="stat">'+name+'<span><i style="width:'+spec.stats[i]+'%"></i></span></div>').join('')+
      '<h2 class="paint-head">Paint · '+paints[color][0]+completion()+'</h2><div class="swatches">'+paints.map(([title,hex,need=0],i)=>{
        const locked=points<need,name=title+(locked?' · Unlock at '+need+' stars':'')
        return '<button aria-label="'+name+'" aria-pressed="'+(i===color)+'" title="'+name+'" style="background:'+hex+'" class="'+(color===i?'selected':'')+'" data-action="paint:'+i+'">'+(locked?icon('lock'):'')+'</button>'
      }).join('')+'</div><span id="locked" role="status"></span>'+confirm('drive','Drive '+spec.name)+'</div></div>'
  }
  function show(view,result){
    const prior=menu
    if(prior==='garage'&&view!=='garage')actions.hideGarage()
    if(view==='garage'&&prior!==view){
      selection=options.model
      color=options.colors[selection]
    }
    if(view==='map'&&prior!==view)pin=nav.target
    const top=prior===view?panel.scrollTop:0
    const focus=prior===view?document.activeElement?.dataset.action:null
    menu=view
    actions.pause(true)
    panel.className=view
    let header='',html=''
    if(view==='pause'){
      header='Paused'
      html=confirm('close','Resume drive')+
        (race.active?menuBtn('reset','run:'+race.id,'Restart event')+menuBtn('flag','end','End event'):'')+
        menuBtn('map','map','World map','M')+menuBtn('flag','events','Events','T')+
        (race.active?'':menuBtn('garage','garage','Garage','G'))+
        menuBtn('reset','reset',race.active?'Recover at gate':'Reset car','R')+menuBtn('trophy','profile','Driver stats')+
        menuBtn('settings','settings','Settings')+menuBtn('help','help','Controls')+
        '<h2>Session distance &nbsp; '+distance(car.distance,options.units)+'</h2>'
    }else if(view==='profile'){
      header='Driver stats'
      html='<div class="results">'+completion()+'</div><div class="help">'+[
        ['Distance driven',distance(options.distance,options.units)],['Top speed',velocity(options.top,options.units)],
        ['Drift distance',distance(options.drift,options.units)],['Finished runs',options.runs],
        ['Events recorded',recordCount(options.records)+' / '+events.length],['Gold medals',goldCount(options.records)+' / '+events.length],
        ['Paint colors',paints.filter(p=>(p[2]||0)<=totalStars()).length+' / '+paints.length]
      ].map(row=>'<span>'+row.join('</span><span>')+'</span>').join('')+'</div>'+confirm('events','View events')+menuBtn('pause','pause','Back to pause')
    }else if(view==='help'){
      header='Controls'
      html='<div class="help">'+[
        ['Accelerate','W / ↑'],['Brake · reverse','S / ↓'],['Steer','A D / ← →'],['Handbrake · drift','Space'],['Boost while accelerating','Shift'],['Look around','Drag the view'],['Camera','C'],['Reset to road','R'],['World map','M'],['Events','T'],['Garage','G'],['Sound','V'],['Pause','Esc / P']
      ].map(row=>'<span>'+row.join('</span><span>')+'</span>').join('')+'</div><p>On touchscreens, hold ↑ to accelerate while steering with the left controls. Tap the minimap to plan a route.</p><h2>Standard controller</h2><p>Steer with the left stick. Use RT to accelerate, LT to brake, A to boost and B to drift. X resets the car and Y changes the camera. LB opens events, RB opens the garage and Start pauses.</p>'+confirm('pause','Back')
    }else if(view==='settings'){
      header='Settings'
      html=switches('Graphics','quality',['Auto','Performance','High'])+switches('Lighting','sky',['Sunset','Day','Twilight'])+
      switches('Traffic in free roam','traffic',['Off','On'])+switches('Camera','camera',['Chase','High','Hood'])+
      switches('Speed units','units',['KM/H','MPH'])+switches('Frame rate counter','counter',['Off','On'])+
      (document.fullscreenEnabled?menuBtn('expand','full',document.fullscreenElement?'Exit fullscreen':'Fullscreen'):'')+confirm('close','Done')
    }else if(view==='events'){
      header='Events'
      html=eventsView()
    }else if(view==='garage'){
      header='Garage'
      html=garageView()
    }else if(view==='map'){
      header='World map'
      html='<div class="map-wrap"><div>'+mapCanvas+'<p class="map-key"><i></i> Speed trap &nbsp; · &nbsp; Tap the map to set a destination.</p></div><div>'+
      '<h2>Navigation</h2><div id="waypoint">'+(pin?confirm('clear','Clear route'):'<p>Choose a point for directions or fast travel below.</p>')+'</div>'+
      '<h2>Fast travel</h2>'+spots.map(({name},i)=>'<button class="menuitem" data-action="travel:'+i+'"><b>'+(i+1)+'</b>'+name+'</button>').join('')+
      menuBtn('flag','events','Browse events','T')+(race.active?'<div class="fine">Travel or navigation will end this event.</div>':'')+'</div></div>'
    }else if(view==='finish'){
      const e=events[result.id]
      eventId=result.id
      header=e.speed?'Speed recorded':'Run complete'
      html='<div class="results"><h2>'+e.name+'</h2><h3>'+label(e,result.value)+'</h3>'+award(result.grade)+
        '<p>'+(result.best?'New personal best':'Personal best &nbsp; '+label(e,options.records[e.name]))+'</p></div>'+targets(e)+
        (result.unlock?'<p class="unlock">New garage paint · '+result.unlock+'</p>':'')+
        confirm('run:'+eventId,'Run again')+menuBtn('flag','events','All events')+menuBtn('close','close','Free roam')
    }
    panel.innerHTML='<div class="heading"><h1 id="panelTitle">'+header+'</h1><button class="close" aria-label="Close" data-action="close">'+icon('close')+'</button></div>'+html
    if(!panel.open)panel.showModal()
    if(view==='events')drawMap($('atlas'),car,race,true,null,events[eventId])
    if(view==='garage')actions.showGarage($('showroom'),selection,paints[color][1])
    if(view==='map'){
      drawMap($('atlas'),car,race,true,nav)
      $('atlas').onclick=e=>{
        const rect=e.target.getBoundingClientRect()
        const x=((e.clientX-rect.left)/rect.width-.5)*3250+885,z=((e.clientY-rect.top)/rect.height-.5)*3250+40
        pin=actions.plan(x,z)
        drawMap($('atlas'),car,{active:null,goal:null},true,pin)
        $('waypoint').innerHTML=pin.target?confirm('navigate','Start route · '+distance(pin.distance,options.units)):'<p>You are already here.</p>'
      }
    }
    if(focus)panel.querySelector('[data-action="'+focus+'"]')?.focus({preventScroll:true})
    panel.scrollTop=top
  }
  panel.onclick=e=>{
    if(e.target===panel){
      const r=panel.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
      return
    }
    const action=e.target.closest('button')?.dataset.action
    if(!action)return
    const [key,idx]=action.split(':'),i=Number(idx)
    if(['pause','settings','help','map','events','garage','profile'].includes(key))show(key)
    else if(['travel','run','end','reset','close','drive','clear','navigate'].includes(key)){
      if(key==='drive')actions.drive(selection,color)
      else if(key==='navigate')actions.navigate(pin.target)
      else if(key!=='close')actions[key](i)
      close()
    }else if(key==='select'){
      eventId=i;show('events')
    }else if(key==='model'){
      if(i!==selection){selection=i;color=options.colors[i];show('garage')}
    }else if(key==='paint'){
      const [name,,need=0]=paints[i]
      if(totalStars()<need){$('locked').textContent=name+' unlocks at '+need+' stars';return}
      color=i;show('garage')
    }else if(key==='full'){
      actions.fullscreen()
    }else{
      options[key]=i
      actions.settings(key)
      show('settings')
    }
  }
  panel.oncancel=e=>{e.preventDefault();close()}
  function command(action){
    if(menu){
      if(action==='pause'||action===menu)close()
      else if(['map','events','garage'].includes(action)&&!(action==='garage'&&race.active))show(action)
      return
    }
    if(action==='cam'){
      options.camera=(options.camera+1)%3
      actions.settings('camera')
      notice(['Chase camera','High camera','Hood camera'][options.camera])
    }else if(action==='sound'){
      actions.sound()
      volume()
    }else if(action==='reset')actions.reset()
    else if(action==='garage'&&race.active)notice('End the event to change cars')
    else show(action)
    if(!menu)document.activeElement?.blur()
  }
  for(const id of ['garage','events','cam','sound','settings','pause','radar']) $(id).onclick=()=>command(id==='radar'?'map':id)

  const updateText=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
  let lastRadarX=NaN,lastRadarZ=NaN,lastHeading=NaN,lastGoal,priorObjective=''
  function render(dt,fps,force=false){
    dash(car,options.units?'MPH':'KM/H')
    radarTime-=dt
    if(radarTime<=0||force){
      if(force||lastRadarX!==car.x||lastRadarZ!==car.z||lastHeading!==car.heading||lastGoal!==race.goal){
        drawMap($('mini'),car,race,false,nav)
        lastRadarX=car.x;lastRadarZ=car.z;lastHeading=car.heading;lastGoal=race.goal
      }
      radarTime=1/22
      updateText('zone',spots[district(car.x,car.z)].name)
      $('fps').hidden=!options.counter
      updateText('fps',fps?Math.round(fps)+' FPS':'IDLE')
      updateText('mode',race.active?(race.active.speed?'SPEED TRAP':'TIME TRIAL'):'FREE ROAM')
      let objective=''
      if(race.active){
        const e=race.active
        objective=e.speed?'<b>'+e.name+'</b>'+velocity(Math.abs(car.speed)*3.6,options.units):
          '<b>GATE '+(race.index+1)+' / '+e.gates.length+'</b>'+timeString(race.elapsed)
      }else if(race.nearby)objective='<b>Speed trap</b>'+race.nearby.name
      if(objective!==priorObjective){
        $('objective').innerHTML=objective
        $('objective').hidden=!objective
        priorObjective=objective
      }
      const guide=$('navigation')
      const goal=race.goal||nav.target&&nav.points[Math.min(9,nav.points.length-1)]
      guide.hidden=!goal
      if(goal){
        const dx=goal.x-car.x,dz=goal.z-car.z
        const angle=Math.atan2(dx,-dz)+car.heading
        const remaining=race.goal?Math.hypot(dx,dz):nav.distance
        if(!guide.firstChild)guide.innerHTML=icon('chevron')+'<span></span>'
        guide.firstChild.style.transform='rotate('+angle+'rad)'
        guide.lastChild.textContent=remaining>1000?distance(remaining,options.units):options.units?Math.round(remaining*3.28084)+' ft':Math.round(remaining)+' m'
      }
    }
    $('hints').style.opacity=car.distance>12||race.active?0:1
  }
  return {render,command,notice,show,get menu(){return menu}}
}
