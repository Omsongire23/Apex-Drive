import {roads,nearest} from './map.js'

// Shared survey coordinates are junctions. A single search from the pin
// builds a direction to follow from every road, including after a missed turn.
const nodes=new Map(),address=new WeakMap()
for(const road of roads){
  let previous
  for(const p of road.points){
    const k=p.x+','+p.z
    if(!nodes.has(k))nodes.set(k,{id:nodes.size,p,edges:[]})
    const node=nodes.get(k)
    if(previous){
      const length=p.distanceTo(previous.p)
      previous.edges.push({node,length})
      node.edges.push({node:previous,length})
    }
    address.set(p,node)
    previous=node
  }
}

export class Navigation {
  constructor(){
    this.next=new Array(nodes.size)
    this.dist=new Float64Array(nodes.size)
    this.clear()
  }
  clear(){
    this.target=null
    this.points=[]
    this.distance=0
    this.last=null
  }
  plan(x,z,car){
    const pin=nearest(x,z,true)
    const goal=address.get(pin.road.points[pin.i])
    const {next,dist}=this
    next.fill(null)
    dist.fill(Infinity)
    dist[goal.id]=0
    this.target=goal.p
    const open=[goal]
    while(open.length){
      let best=0
      for(let i=1;i<open.length;i++)if(dist[open[i].id]<dist[open[best].id])best=i
      const here=open[best]
      open[best]=open.at(-1)
      open.pop()
      for(const {node,length} of here.edges){
        const cost=dist[here.id]+length
        if(cost>=dist[node.id])continue
        if(!Number.isFinite(dist[node.id]))open.push(node)
        next[node.id]=here
        dist[node.id]=cost
      }
    }
    this.last=null
    this.update(car)
  }
  update(car){
    if(!this.target)return false
    if(Math.hypot(this.target.x-car.x,this.target.z-car.z)<14){
      this.clear()
      return true
    }
    const r=nearest(car.x,car.z,true)
    const start=address.get(r.road.points[r.i])
    this.distance=this.dist[start.id]+Math.hypot(start.p.x-car.x,start.p.z-car.z)
    if(this.last!==start){
      this.last=start
      this.points=[]
      for(let node=start;node;node=this.next[node.id])this.points.push(node.p)
    }
    return false
  }
}
