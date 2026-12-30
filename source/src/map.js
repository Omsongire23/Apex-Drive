import { CatmullRomCurve3, Vector3 } from 'three'

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
export const lerp = (a, b, t) => a + (b-a)*t
export function smooth(a, b, n) {
  const t = clamp((n-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
export function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed/4294967296
  }
}

// Road survey points are east, south and elevation in metres.
const survey = [
  [[-85,1260,9],[-100,1140,12],[-185,935,27],[-158,805,30],[-16,645,40],[50,505,36],[12,385,27],[10,290,20],[-45,175,19],[-12,82,19],[0,34,18],[0,0,17],[0,-33,16],[4,-76,14],[27,-147,10],[10,-211,7],[-57,-284,5],[-120,-347,5],[-150,-440,5],[-150,-600,5],[-150,-760,5],[-150,-920,5],[-150,-1080,5]],
  [[-150,-1080,5],[-90,-1195,6],[10,-1231,7],[110,-1240,7],[170,-1234,7],[330,-1190,8],[490,-1080,11],[730,-1030,22],[920,-1170,36],[1150,-1190,60],[1340,-1100,67],[1480,-935,90],[1640,-900,106],[1800,-790,108],[1780,-625,95],[1680,-480,80],[1720,-290,67],[1860,-170,69],[1840,0,61],[1760,200,52],[1790,385,43],[1730,575,29],[1490,650,23],[1420,835,21],[1340,1010,24],[1160,1160,31],[890,1150,21],[630,1260,14],[340,1220,6],[120,1340,5],[-20,1335,5],[-85,1260,9]],
  [[-57,-284,5],[64,-343,7],[166,-351,11],[330,-440,14],[455,-562,14],[600,-600,17],[820,-639,31],[952,-555,38],[1100,-485,36],[1290,-545,45],[1490,-508,61],[1680,-480,80]],
  [[50,505,36],[156,460,39],[318,510,34],[560,460,24],[720,362,23],[932,405,19],[1090,559,23],[1270,620,21],[1490,650,23]],
  [[-45,175,19],[85,182,21],[202,115,27],[386,94,27],[534,0,33],[647,-220,24],[600,-437,17],[600,-600,17],[566,-874,15],[490,-1080,11]],
  [[340,1220,6],[423,1041,8],[520,983,10],[670,898,13],[670,718,18],[560,460,24],[403,317,26],[336,193,27],[386,94,27],[514,127,33],[666,65,51],[845,30,72],[940,-80,88],[1070,-90,101],[1150,27,107],[1300,120,93],[1510,73,76],[1658,48,67],[1840,0,61]],
  [[1150,-1190,60],[1060,-1068,53],[1000,-868,44],[1100,-675,34],[1100,-485,36],[1104,-370,53],[1015,-275,70],[940,-80,88],[864,153,59],[932,405,19],[954,590,15],[860,806,12],[890,1150,21]],
  [[1340,-1100,67],[1320,-945,71],[1400,-770,66],[1290,-545,45],[1300,-350,47],[1470,-260,52],[1500,-130,62],[1510,73,76],[1408,306,49],[1270,620,21],[1230,820,24],[1340,1010,24]],
  [[-158,805,30],[80,854,19],[248,790,14],[403,835,13],[520,983,10]],
  [[-150,-600,5],[10,-600,5],[170,-600,5],[330,-600,5],[455,-562,14]],
  [[-150,-760,5],[10,-760,5],[170,-760,5],[330,-760,5],[467,-850,10],[566,-874,15]],
  [[-150,-920,5],[10,-920,5],[170,-920,5],[330,-920,5],[490,-1080,11]],
  [[10,-1231,7],[10,-1080,5],[10,-920,5],[10,-760,5],[10,-600,5],[10,-440,5],[64,-343,7]],
  [[170,-1234,7],[170,-1080,5],[170,-920,5],[170,-760,5],[170,-600,5],[170,-440,7],[166,-351,11]],
  [[330,-1190,8],[330,-1080,5],[330,-920,5],[330,-760,5],[330,-600,5],[330,-440,14]],
  [[-150,-1080,5],[10,-1080,5],[170,-1080,5],[330,-1080,5],[490,-1080,11]],
  [[-150,-440,5],[10,-440,5],[170,-440,7],[330,-440,14]]
]
const links = new Map()
for(const points of survey) for (const pt of points){
  const id=pt.slice(0,2).join()
  links.set(id,(links.get(id)||0)+1)
}
export const roads = survey.map((anchors,id)=>{
  const curve = new CatmullRomCurve3(anchors.map(([x,z,y])=>new Vector3(x,y,z)))
  const points=[]
  let s=0
  for(let i=0;i<anchors.length-1;i++){
    const n=Math.ceil(curve.points[i].distanceTo(curve.points[i+1])/3.8)
    for(let j=0;j<n;j++) points.push(curve.getPoint((i+j/n)/(anchors.length-1)))
  }
  points.push(curve.points.at(-1).clone())
  const junctions=[]
  for(let i=0;i<points.length;i++){
    const p=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(i+1,points.length-1)]
    const d=Math.hypot(b.x-a.x,b.z-a.z)
    p.rx=(a.z-b.z)/d
    p.rz=(b.x-a.x)/d
    if(i) s+=p.distanceTo(a)
    p.s=s
    if(links.get([p.x,p.z].join())>1) junctions.push(p)
  }
  // Shared curves can meet at different grades. Give the intersection one
  // common elevation and ease its approaches so a lane change stays smooth.
  for(const p of points){
    p.junction=false
    for(const joint of junctions){
      const distance=Math.abs(p.s-joint.s)
      const flat=[386,940,932].includes(joint.x)?34:16
      if(distance<flat+39)p.y=lerp(joint.y,p.y,smooth(flat,flat+39,distance))
      if(distance<flat*.65)p.junction=true
    }
  }
  return {points,id,length:s}
})

const cellSize=32, buckets=new Map()
const bucketKey = (x,z)=>Math.floor(x/cellSize)+Math.floor(z/cellSize)*512
for(const road of roads){
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i]
    const dx=b.x-a.x,dz=b.z-a.z
    const seg={road,i,a,b,dx,dz,len2:dx*dx+dz*dz}
    for(let x=Math.floor((Math.min(a.x,b.x)-20)/cellSize);x<=Math.floor((Math.max(a.x,b.x)+20)/cellSize);x++)
      for(let z=Math.floor((Math.min(a.z,b.z)-20)/cellSize);z<=Math.floor((Math.max(a.z,b.z)+20)/cellSize);z++){
        const key=x+z*512
        if(!buckets.has(key)) buckets.set(key,[])
        buckets.get(key).push(seg)
      }
  }
}
export function nearest(x,z,global=false){
  let min=Infinity, hit=null, t=0
  function consider(segments){
    if(!segments)return
    for (const seg of segments) {
      const {a,dx,dz,len2}=seg
      const u=clamp(((x-a.x)*dx+(z-a.z)*dz)/len2,0,1)
      const d2=(x-a.x-dx*u)**2+(z-a.z-dz*u)**2
      if(d2<min){ min=d2;hit=seg;t=u }
    }
  }
  consider(buckets.get(bucketKey(x,z)))
  if(global && min>20**2) for(const segments of buckets.values()) consider(segments)
  if(!hit) return {dist:Infinity}
  const {a,b,road,i,dx,dz}=hit
  const hx=lerp(a.x,b.x,t),hz=lerp(a.z,b.z,t)
  return {x:hx,z:hz,y:lerp(a.y,b.y,t),rx:lerp(a.rx,b.rx,t),rz:lerp(a.rz,b.rz,t),
    dist:Math.sqrt(min),side:(x-hx)*a.rx+(z-hz)*a.rz,heading:Math.atan2(-dx,-dz),road,i,s:lerp(a.s,b.s,t)}
}

export const spots = [
  {name:'Sunset Coast',x:0,z:0},
  {name:'Azure Bay',x:-150,z:-760},
  {name:'North Bluffs',x:1480,z:-935},
  {name:'Summit Pass',x:1150,z:27},
  {name:'Windmill Valley',x:1090,z:559},
  {name:'Palm Beach',x:120,z:1340},
]
export function district(x,z){
  if(z<-399 && x<530) return 1
  if(z < -550) return 2
  if(x>644 && z<315) return 3
  if(z>1020|| (x<420 && z>673))return 5
  return x>402 ? 4 : 0
}
const coast = roads[0].points
export function coastline(z){
  if(z<=-440) return -206 + Math.sin(z/57)*12 + Math.max(0,-z-1170)*0.45
  if(z>1260) return -120 + (z-1260)*0.36
  let i=0,k=coast.length-1
  while(k-i>1){
    const m=(i+k)>>1
    if(coast[m].z>z) i=m
    else k=m
  }
  return coast[i].x-17-12*(1-Math.cos(z/67))-39*smooth(-240,-430,z)-28*smooth(120,340,z)
}

const step=5, originX=-400,originZ=-1580,nx=536,nz=636
const heights=new Float32Array((nx+1)*(nz+1))
export const grid = {step,originX,originZ,nx,nz,heights}
export function shapeLand(){
  const {sin,cos,hypot,min,max}=Math
  const closest = new Float32Array(heights.length).fill(80*80)
  const grade = new Float32Array(heights.length)
  for(const {points} of roads)for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz
    const ix=Math.round((a.x-originX)/step),iz=Math.round((a.z-originZ)/step)
    for(let j=iz-16;j<=iz+16;j++)for(let i=ix-16;i<=ix+16;i++){
      const x=originX+i*step-a.x,z=originZ+j*step-a.z,idx=j*(nx+1)+i
      const t=clamp((x*dx+z*dz)/d2,0,1),d=(x-dx*t)**2+(z-dz*t)**2
      if(d<closest[idx]){ closest[idx]=d;grade[idx]=a.y+(b.y-a.y)*t }
    }
  }
  for(let j=0;j<=nz;j++){
    const z=originZ+j*step,shore=coastline(z)
    for(let i=0;i<=nx;i++){
      const x=originX+i*step,idx=j*(nx+1)+i
      const dist=Math.sqrt(closest[idx])
      const peak=1-smooth(0,780,hypot(x-1110,z+105))
      const north=smooth(380,1700,x)*smooth(-340,-1160,z)
      const east=smooth(1540,2020,x)
      const wave=sin(x/81+z/126)*cos(z/102)+0.54*cos(z/25-x/42)+0.22*cos(z/18+x/38)+0.068*sin(x/6)*cos(z/7)
      const plateau=1-smooth(0,330,hypot(x-179,z-36))
      let y=23+peak*91+north*77+east*37+wave*(13+peak*24+north*16+plateau*10)
      y+=plateau*27+smooth(-1120,-1370,z)*smooth(-30,340,x)*95
      y=lerp(y,4.91,(1-smooth(340,560,x))*smooth(-330,-455,z)*smooth(-1360,-1100,z))
      y=lerp(y,4.9+wave*3,smooth(913,1420,z))
      const inland=min(x-shore,2110-x+55*sin(z/137),z+1370+60*cos(x/100),1450-z+40*cos(x/128))
      const blend=smooth(12,57,dist)
      y=lerp(grade[idx]-0.11,y,blend)
      y=lerp(-6,y,smooth(-19,min(28,dist+5),inland))
      heights[idx]=y
    }
  }
}
export function terrain(x,z){
  x=(x-originX)/step;z=(z-originZ)/step
  const i=Math.floor(x),j=Math.floor(z)
  if(i<0 || i>=nx || j<0 || j>=nz) return -6
  const k=i+j*(nx+1),l=k+nx+1
  x-=i;z-=j
  return x+z<=1 ? heights[k]+(heights[k+1]-heights[k])*x+(heights[l]-heights[k])*z :
    heights[l+1]+(heights[l]-heights[l+1])*(1-x)+(heights[k+1]-heights[l+1])*(1-z)
}
export function ground(x,z){
  const r=nearest(x,z)
  return r.dist<=6.65?r.y:terrain(x,z)
}
