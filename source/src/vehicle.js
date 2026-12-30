import { clamp, ground, nearest, smooth, terrain } from './map.js'

const abs = Math.abs
const approach = (current, target, change) => current + clamp(target-current, -change, change)
const wheelbase = 2.78, track = 1.674
const radius = 1.045, overhang = 1.14
const contacts = [overhang, -overhang, 0]
const shifts = [0, 14, 24, 35, 46, 57, 79]
// All speeds in m/s, acceleration in m/s², grip is lateral damping per second.
const profiles = [
  {top:60, boosted:79, launch:11.9, thrust:16, grip:10.6, drift:1.65, steering:1.64},
  {top:56, boosted:75, launch:14.6, thrust:14, grip:7.2, drift:1.05, steering:1.76},
  {top:72.2, boosted:90, launch:13.2, thrust:21, grip:13.6, drift:2.05, steering:1.58}
]

export class Vehicle {
  constructor(nearby, impact, recovery) {
    this.nearby=nearby
    this.impact=impact
    this.recovery=recovery
    this.distance=0
    this.setModel(0)
    this.spawn(0,0)
  }
  setModel(index) {
    this.model=Number.isInteger(index)&&profiles[index]?index:0
    this.tune=profiles[this.model]
  }
  spawn(x,z,dir=1) {
    const p=nearest(x,z,true)
    this.x=p.x+dir*2.69*p.rx
    this.z=p.z+dir*2.69*p.rz
    this.heading=Math.atan2(-p.rz,p.rx)+(dir<0?Math.PI:0)
    this.speed=0
    this.slip=0
    this.steer=0
    this.yaw=0
    this.boost=false
    this.charge=1
    this.lockout=0
    this.brake=false
    this.rpm=900
    this.gear=0
    this.throttle=0
    this.cooldown=0
    this.contact=0
    this.offroad=false
    this.acceleration=0
    this.lift=0
    this.align(1)
  }
  reset(){
    const r=nearest(this.x,this.z,true)
    this.spawn(r.x,r.z,Math.cos(this.heading-r.heading)<0?-1:1)
  }
  align(dt) {
    // Fit a plane through the four tire patches. Keep a little suspension
    // clearance over the highest wheel as the body levels over a crest.
    const {x,z,heading}=this
    const s=Math.sin(heading), c=Math.cos(heading)
    const fx=-s*wheelbase/2, fz=-c*wheelbase/2, rx=c*track/2, rz=-s*track/2
    const fl=ground(x+fx-rx,z+fz-rz), fr=ground(x+fx+rx,z+fz+rz)
    const bl=ground(x-fx-rx,z-fz-rz), br=ground(x-fx+rx,z-fz+rz)
    const center=ground(x,z)
    const blend=1-Math.exp(-dt*(28+abs(this.speed)*.48))
    const pitch=clamp(Math.atan2(fl+fr-bl-br,2*wheelbase),-.72,.72)
    const roll=clamp(Math.atan2((fr+br-fl-bl)*Math.cos(pitch),2*track),-.62,.62)
    this.pitch=(this.pitch||0)*(1-blend)+pitch*blend
    this.roll=(this.roll||0)*(1-blend)+roll*blend
    const nose=wheelbase*.5*Math.sin(this.pitch)
    const side=track*.5*Math.sin(this.roll)*Math.cos(this.pitch)
    const support=Math.max(fl-nose+side,fr-nose-side,bl+nose+side,br+nose-side)
    this.lift=clamp(Math.max(support-center,this.lift*Math.exp(-dt*18)),0,.48)
    this.y=center+.025+this.lift
  }
  step(dt,input){
    if(dt<=0)return
    const {accelerate=0,reverse=0,turn=0,handbrake=false,nitro=false}=input
    const {tune}=this, v=this.speed, speed=abs(v)
    const drive=accelerate-reverse
    const braking=drive*v<0 || (accelerate && reverse)
    this.brake=!!(handbrake||braking)
    this.throttle=braking?0:abs(drive)
    this.lockout=Math.max(0,this.lockout-dt)
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.contact=Math.max(0,this.contact-dt)
    this.boost=!!(nitro && drive>0 && !this.brake && this.charge>0 && !this.lockout)
    if(this.boost){
      this.charge=Math.max(0,this.charge-dt*.263)
      if(!this.charge)this.lockout=2
    }else this.charge=Math.min(1,this.charge+dt*(.067+.026*smooth(0,30,speed)))

    // An opposite pedal brakes to a full stop before engaging reverse/drive.
    const drag=.56+.00105*v*v+(this.offroad?.012*v*v+1.1:0)
    if(braking){
      this.speed=approach(v,0,dt*(drag+(this.offroad?16:23)))
    }else{
      let power=drive*(drive>0?tune.launch*(1-.52*speed/tune.top):6.6)
      if(this.boost)power+=tune.thrust
      if(this.offroad)power*=.71
      if(handbrake)power*=smooth(1,8,speed)
      const resistance=drag+(handbrake?10.5:!drive?1.6:0)
      this.speed=approach(v+power*dt,0,dt*resistance)
      if(!this.boost&&this.speed>tune.top){
        this.speed=Math.max(tune.top,Math.min(this.speed,v-dt*8))
      }
      this.speed=clamp(this.speed,-15,tune.boosted)
    }

    const releasing=abs(turn)<abs(this.steer)||turn*this.steer<0
    this.steer=approach(this.steer,turn,dt*(releasing?6.4:3.8))
    // Allow a stalled driver to pivot clear of a wall under power.
    const pivot=this.contact>0 && speed<3 && drive!==0 && !handbrake
    const authority=pivot?.57*Math.sign(drive):clamp(v/8.5,-1,1)
    const rate=tune.steering/(1+.021*speed)*(handbrake?1.57:1)
    const steer=this.steer*(.74+.26*abs(this.steer))
    this.yaw+=(-steer*rate*authority-this.yaw)*(1-Math.exp(-dt*(handbrake?7:11)))
    const angle=dt*this.yaw
    this.heading+=angle
    // Rotate the existing velocity into the new heading before damping the
    // lateral component. Drifting then sheds energy instead of creating it.
    const lateral=this.slip*Math.cos(angle)+this.speed*Math.sin(angle)
    this.speed=this.speed*Math.cos(angle)-this.slip*Math.sin(angle)
    const damping=handbrake?tune.drift:this.offroad?tune.grip*.54:tune.grip
    this.slip=lateral*Math.exp(-dt*damping)
    const sin=Math.sin(this.heading),cos=Math.cos(this.heading)
    let vx=-sin*this.speed+cos*this.slip, vz=-cos*this.speed-sin*this.slip
    const x0=this.x,z0=this.z
    this.x+=vx*dt
    this.z+=vz*dt
    const collide=(nx,nz,depth)=>{
      this.x+=nx*depth
      this.z+=nz*depth
      this.contact=.13
      const hit=-(vx*nx+vz*nz)
      if(hit<=0)return
      // Keep tangential speed along rails. Resting contacts never bounce.
      const impulse=hit+Math.min(3,Math.max(0,hit-5)*.1)
      vx+=nx*impulse
      vz+=nz*impulse
      if(!this.cooldown&&hit>3){
        this.impact(Math.min(1,hit/24))
        this.cooldown=.42
      }
    }
    const r=nearest(this.x,this.z)
    if(r.dist<10){
      const {id,points}=r.road,p=points[r.i]
      const rail=id===0&&p.z>-399&&(p.z<175||p.z>207)?-1:
        (id===1&&p.z>1120)||(id===5&&p.x>784&&p.x<1330)?1:0
      if(rail&&!p.junction&&!points[r.i-1].junction){
        const gap=r.side*rail-6.58
        const depth=radius+.085+overhang*abs(r.rx*sin+r.rz*cos)-abs(gap)
        if(depth>0){
          const sign=(gap>0?rail:-rail)/Math.hypot(r.rx,r.rz)
          collide(r.rx*sign,r.rz*sign,depth)
        }
      }
    }
    // Three overlapping discs approximate the chassis and slide around corners.
    const obs=this.nearby(this.x,this.z)
    if(obs) for(const o of obs){
      if(abs(this.x-o.x)>o.w+2.2 || abs(this.z-o.z)>o.h+2.2)continue
      for(const offset of contacts){
        const dx=this.x-o.x-sin*offset,dz=this.z-o.z-cos*offset
        const nx=dx-clamp(dx,-o.w,o.w), nz=dz-clamp(dz,-o.h,o.h)
        const d2=nx*nx+nz*nz
        if(d2>=radius*radius)continue
        if(d2>0){
          const d=Math.sqrt(d2)
          collide(nx/d,nz/d,radius-d)
        }else{
          const px=o.w+radius-abs(dx), pz=o.h+radius-abs(dz)
          if(px<pz)collide(Math.sign(dx)||1,0,px)
          else collide(0,Math.sign(dz)||1,pz)
        }
      }
    }
    this.offroad=(this.contact?nearest(this.x,this.z):r).dist>6.55
    if(this.offroad){
      const {x,z}=this, height=terrain(x,z)
      if(height<.2){
        this.reset()
        this.recovery()
        return
      }
      // Slide along a steep bank, but always allow driving back downhill.
      const dx=x-x0,dz=z-z0
      if(height-terrain(x0,z0)>Math.hypot(dx,dz)*.65){
        const gx=terrain(x+.4,z)-terrain(x-.4,z), gz=terrain(x,z+.4)-terrain(x,z-.4)
        const len=Math.hypot(gx,gz)
        const along=dx*gx+dz*gz
        if(len>.001&&along>0)collide(-gx/len,-gz/len,along/len)
      }
    }
    this.distance+=Math.hypot(this.x-x0,this.z-z0)
    this.speed=clamp(-sin*vx-cos*vz,-15,tune.boosted)
    this.slip=cos*vx-sin*vz
    if(abs(this.speed)<.001)this.speed=0
    if(abs(this.slip)<.0001)this.slip=0
    this.acceleration=clamp((this.speed-v)/dt,-29,35)
    const normalized=abs(this.speed)*79/tune.boosted
    this.gear=this.speed<-.1?-1:this.speed<.1?0:1
    while(this.gear>0&&this.gear<6&&normalized>=shifts[this.gear])this.gear++
    const revs=this.gear<0?abs(this.speed)/15:normalized/shifts[Math.max(1,this.gear)]
    const rpm=this.gear===0?900:1250+Math.min(1,revs)*6590
    this.rpm+=(rpm-this.rpm)*(1-Math.exp(-dt*14))
    this.align(dt)
  }
}
