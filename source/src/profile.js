import {events,stars} from './events.js'

const storageKey='apexdrive-v1'
export const paints=[
  ['Gold','#ffb20c'],['Ocean','#00aad4'],['Scarlet','#e31f36'],['Pearl','#e3edf5'],
  ['Iris','#6f52da'],['Graphite','#202733'],['Lime','#88df25',3],['Rose','#f23985',8],
  ['Glacier','#6cfff1',16],['Copper','#e36325',26],['Champagne','#f5dca2',36]
]
export const models=[
  {name:'Vela GT',type:'Sport coupe',description:'Balanced cornering and predictable grip.',stats:[76,77,84]},
  {name:'Falcon 72',type:'Muscle',description:'Fast off the line with a loose rear for drifting.',stats:[68,97,58]},
  {name:'Ion R',type:'Hypercar',description:'High grip and a powerful boost for long straights.',stats:[98,83,94]}
]
export function loadProfile(){
  const state={camera:0,units:0,counter:0,quality:0,traffic:1,model:0,colors:[0,2,1],sky:0,
    sound:false,records:{},distance:0,top:0,drift:0,runs:0}
  let saved
  try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{}
  if(!saved||typeof saved!=='object')return state
  for(const [key,max] of Object.entries({camera:2,units:1,counter:1,quality:2,traffic:1,model:2,sky:2})){
    const n=saved[key]
    if(Number.isInteger(n)&&n>=0&&n<=max)state[key]=n
  }
  for(const key of ['distance','top','drift','runs'])if(Number.isFinite(saved[key])&&saved[key]>=0)state[key]=saved[key]
  for(const e of events){
    const n=saved.records?.[e.name]
    if(Number.isFinite(n)&&n>0)state.records[e.name]=n
  }
  const colors=saved.colors||[saved.paint]
  state.colors=state.colors.map((c,i)=>{
    const n=colors[i]
    return Number.isInteger(n)&&paints[n]&&stars(state.records)>=(paints[n][2]||0)?n:c
  })
  return state
}

export function saveProfile(state){
  try{
    localStorage.setItem(storageKey,JSON.stringify(state))
    return true
  }catch{return false}
}
