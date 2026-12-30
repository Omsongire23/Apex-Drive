import {roads} from './map.js'

export const medals=['Unranked','Bronze','Silver','Gold']
export const medalColors=['#8a9bab','#e8a67b','#d2e2f0','#ffcf29']
export const rank=(event,record)=>!record?0:event.targets.filter(t=>event.speed?record>=t:record<=t).length
export const velocity=(kmh,imperial)=>Math.round(kmh*(imperial?.621371:1))+(imperial?' mph':' km/h')
export const distance=(metres,imperial)=>imperial?(metres/1609.344).toFixed(2)+' mi':(metres/1000).toFixed(2)+' km'
export function timeString(t){
  const cs=Math.round(t*100)
  return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
}
export const scoreText=(e,value,imperial)=>!value?'—':e.speed?velocity(value,imperial):timeString(value)

function route(name,road,x,z,dir,targets,end=Infinity,loop=false){
  const source=roads[road].points
  const start=source.findIndex(p=>p.x===x&&p.z===z)
  if(start<0)throw new Error('Missing route start for '+name)
  let points=dir>0?source.slice(start):source.slice(0,start+1).reverse()
  if(loop)points.push(...roads[1].points.slice(1),...source.slice(1,start+1))
  const gates=[]
  let last=0,length=0
  for(let i=1;i<points.length;i++){
    const d=points[i].distanceTo(points[i-1])
    if(length+d>=end){points.length=i;break}
    length+=d
    if(length-last>135){gates.push(points[i]);last=length}
  }
  if(length-last<65)gates.pop()
  gates.push(points.at(-1))
  return {name,road,x,z,dir,points,length,gates,targets,speed:false}
}
export const circuits=[
  route('Coastal Sprint',0,0,0,1,[71,51,38]),
  route('Ridge Run',1,730,-1030,1,[145,105,82],2340),
  route('Valley Rush',3,1090,559,-1,[78,55,42]),
  route('Summit Descent',5,1150,27,-1,[158,116,91]),
  route('Southbound',6,1100,-675,1,[127,93,70]),
  route('Island Circuit',0,0,0,1,[515,368,285],Infinity,true)
]

// Speed cameras operate in both directions in free roam. The event list also
// offers dedicated approaches without traffic, using the same personal bests.
function trap(name,idx,s,runUp,targets){
  const road=roads[idx]
  const end=road.points.findIndex(p=>p.s>=s)
  const start=road.points.findIndex(p=>p.s>=s-runUp)
  const points=road.points.slice(start,end+1)
  const {x,z}=points[0]
  return {name,road:idx,x,z,dir:1,targets,length:points.at(-1).s-points[0].s,points,gates:[points.at(-1)],speed:true}
}
export const traps=[
  trap('Bay Boulevard',0,2435,325,[145,195,240]),
  trap('Palm Express',1,5520,298,[120,160,195]),
  trap('Harbor Lights',12,725,350,[165,210,260]),
  trap('East Pass',2,1600,265,[120,150,180]),
  trap('Wind Farm',7,2020,290,[125,165,200]),
  trap('Highland Mile',6,570,310,[120,160,195])
]
export const events=[...circuits,...traps]
export const recordCount=records=>events.reduce((n,e)=>n+Number(!!records[e.name]),0)
export const goldCount=records=>events.filter(e=>rank(e,records[e.name])===3).length
export const stars=records=>events.reduce((n,e)=>n+rank(e,records[e.name]),0)

export function submit(result,options){
  const e=events[result.id], previous=options.records[e.name]
  result.previous=previous
  result.best=!previous||(e.speed?result.value>previous:result.value<previous)
  if(result.best)options.records[e.name]=result.value
  result.grade=rank(e,result.value)
  return result
}
