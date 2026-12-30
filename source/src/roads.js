import * as T from 'three'
import {roads, grid, smooth, randomSource, terrain, clamp} from './map.js'

const rand=randomSource(273)
function texture(size,draw){
  const c=document.createElement('canvas')
  c.width=c.height=size
  draw(c.getContext('2d'),size)
  const t=new T.CanvasTexture(c)
  t.wrapT=t.wrapS=T.RepeatWrapping
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
function asphalt(junction){
  return texture(junction?256:1024,(ctx,size)=>{
    const im=ctx.createImageData(size,size)
    const d=im.data
    for(let i=0;i<size;i++)for(let j=0;j<size;j++){
      const k=(i*size+j)*4
      const grain=(rand()+rand()+rand()-1.5)*23
      const w=Math.abs(j-size*.5)/size*13.6
      const a=(w-1.75)*2.4,b=(w-3.7)*2.4
      const track=junction?0:13*(Math.exp(-a*a)+Math.exp(-b*b))
      const n=grain-track+3*Math.sin(j*.21+i*.006)+Math.sin(j*2.2)*2+Math.sin(i*.071+j*.05)*1.6
      const edge=junction?0:smooth(5.72,6.8,w)
      d[k]=78+n+edge*40
      d[k+1]=79+n+edge*25
      d[k+2]=91+n+edge*11
      if(!junction){
        const far=w>5.39 && w<5.56,mid=(w>.082 && w<.215)
        if((far||mid)&&rand()>.042){
          d[k]=(far?253:255)+n*1.3
          d[k+1]=(far?249:187)+n*1.35
          d[k+2]=(far?222:49)+n*1.3
        }
      }
      d[k+3]=255
    }
    ctx.putImageData(im,0,0)
    for(let i=0;i<125;i++){
      ctx.fillStyle='rgba(230,210,207,'+(rand()*.10)+')'
      ctx.fillRect(rand()*size,rand()*size,rand()*4,25+rand()*103)
    }
    if(!junction) for(const j of [490,530]){
      ctx.fillStyle='#f9dd8c';ctx.fillRect(j,64,6,8)
    }
  })
}
export function makeLand(scene){
  const {nx,nz,step,heights,originX,originZ}=grid
  const detail=texture(256,(ctx,size)=>{
    const im=ctx.createImageData(size,size)
    const d=im.data
    for(let i=0;i<d.length;i+=4){
      d[i]=d[i+1]=d[i+2]=245-(rand()-.38)*46
      d[i+3]=255
    }
    ctx.putImageData(im,0,0)
  })
  const mat=new T.MeshLambertMaterial({map:detail,vertexColors:true})
  const color=new T.Color(),stone=new T.Color(0xbb8969),sand=new T.Color(0xffdb9d)
  const city=new T.Color(0x9e9999)
  const colors=[0xdaba66,0xcac069,0x98b253,0x7b9e4e].map(c=>new T.Color(c))
  const tile=48
  for(let m=0;m<nz;m+=tile)for(let n=0;n<nx;n+=tile){
    const w=Math.min(nx-n,tile),l=Math.min(nz-m,tile)
    const p=[],uv=[],v=[],idx=[]
    for(let j=0;j<=l;j++)for(let i=0;i<=w;i++){
      const k=n+i+(m+j)*(nx+1),x=originX+(n+i)*step,z=originZ+(m+j)*step,y=heights[k]
      p.push(x,y,z);uv.push(x/11,z/11)
      const slope=Math.max(Math.abs((heights[k+1]??y)-y),Math.abs((heights[k+nx+1]??y)-y))/step
      const a=clamp(.95+.49*Math.cos(x/18+z/25)+.5*Math.sin(z/83)+rand()*.34+y/85,0,2.999)
      const ci=Math.floor(a)
      color.copy(colors[ci]).lerp(colors[ci+1],a-ci).lerp(stone,smooth(.35,.93,slope))
      if(y<4.5)color.lerp(sand,smooth(4.5,1,y))
      if(z<=-419&&z>=-1100&&x>=-166&&x<=344) color.lerp(city,.87)
      if(y>128)color.lerp(stone,.45)
      color.multiplyScalar(.84+rand()*.22)
      v.push(color.r,color.g,color.b)
      if(i<w&&j<l){
        const b=j*(w+1)+i
        idx.push(b,b+w+1,b+1,b+1,b+w+1,b+w+2)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(v,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    const obj=new T.Mesh(geo,mat)
    // The coarse tile reuses vertex buffers. Perimeter fans retain all edge
    // samples, so adjacent levels share exactly the same boundary.
    const low=new T.BufferGeometry(), reduced=[]
    for(const key of Object.keys(geo.attributes))low.setAttribute(key,geo.attributes[key])
    const row=w+1
    for(let j=0;j<l;j+=4)for(let i=0;i<w;i+=4){
      const tl=i+j*row, tr=tl+4, bl=tl+4*row, br=bl+4, center=tl+2*row+2
      if(i>0&&j>0&&i+4<w&&j+4<l){reduced.push(tl,bl,tr,tr,bl,br);continue}
      for(const [origin,step,edge] of [[tl,row,i===0],[bl,1,j+4===l],[br,-row,i+4===w],[tr,-1,j===0]]){
        const stride=edge?1:4
        for(let n=0;n<4;n+=stride)reduced.push(center,origin+n*step,origin+(n+stride)*step)
      }
    }
    low.setIndex(reduced)
    obj.userData.far=low
    obj.receiveShadow=true
    scene.add(obj)
  }
}
export function makeRoads(scene){
  const materials=[false,true].map(junction=>new T.MeshLambertMaterial({map:asphalt(junction),polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1}))
  for(const road of roads){
    const {points,id}=road
    for(let m=1;m<points.length;m+=125){
      const data=materials.map(()=>({pos:[],uv:[],idx:[]}))
      for(let i=m;i<Math.min(points.length,m+125);i++){
        const a=points[i-1],b=points[i]
        const {pos,uv,idx}=data[a.junction||b.junction?1:0]
        const start=pos.length/3
        for(const q of [a,b]){
          for(const t of [-1,0,1]){
            const x=q.x+t*q.rx*6.8,z=q.z+t*q.rz*6.8
            pos.push(x,Math.max(q.y,terrain(x,z)+.06)+id*.0025,z)
            uv.push(.5+t*.5,q.s/13.6)
          }
        }
        for(const k of [start,start+1])idx.push(k,k+1,k+3,k+3,k+1,k+4)
      }
      for(let n=0;n<data.length;n++){
        const {pos,uv,idx}=data[n]
        if(!idx.length) continue
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
        geo.setIndex(idx)
        geo.computeVertexNormals()
        const mesh=new T.Mesh(geo,materials[n])
        mesh.receiveShadow=true
        scene.add(mesh)
      }
    }
  }
}
