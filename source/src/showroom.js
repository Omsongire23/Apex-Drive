import * as T from 'three'

// Uses the game's WebGL context, model cache and environment map. The UI
// copies a frame only when the paint, viewing angle or selected car changes.
export function createShowroom(renderer,environment,vehicle){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,2,.15,50)
  scene.environment=environment
  scene.environmentIntensity=1.05
  scene.add(new T.HemisphereLight(0xfffafa,0x839dc4,1.8))
  const key=new T.DirectionalLight(0xffedd7,2.3)
  key.position.set(-4,8,4)
  const rim=new T.DirectionalLight(0xaadaff,2.5)
  rim.position.set(5,3,-3)
  scene.add(key,rim)
  let angle=-.97,stage=null,previous=null,rendered=false
  const target=new T.WebGLRenderTarget(960,510,{samples:2})
  target.texture.colorSpace=T.SRGBColorSpace
  const image=new ImageData(960,510)
  const bytes=new Uint8Array(image.data.buffer)
  const bg=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
    varying vec2 st;
    void main(){
      float y=st.y;
      float line=.22*exp(-abs(y-.45)*160.);
      float bloom=exp(-length((st-vec2(.52,.46))*vec2(2.7,3.5)));
      float floorGlow=exp(-length((st-vec2(.52,.24))*vec2(4.,11.)));
      vec3 base=mix(vec3(.045,.073,.11),vec3(.14,.21,.305),smoothstep(0.,.66,y));
      vec3 color=base+vec3(.33,.39,.46)*bloom+vec3(.5,.58,.62)*floorGlow;
      color+=vec3(.55,.83,1.)*line;
      gl_FragColor=vec4(pow(color,vec3(2.2)),1.);
    }`,depthWrite:false
  }))
  bg.renderOrder=-10;bg.frustumCulled=false
  scene.add(bg)
  function render(){
    if(!stage||!stage.isConnected)return
    const w=stage.width,h=stage.height
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    camera.position.set(Math.sin(angle)*6.48,2.29,Math.cos(angle)*6.48)
    camera.lookAt(0,.64,0)
    const model=vehicle()
    if(previous!==model){
      if(previous)scene.remove(previous)
      previous=model
      scene.add(model)
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.readRenderTargetPixels(target,0,0,w,h,bytes)
    renderer.setRenderTarget(null)
    stage.style.transform='scaleY(-1)'
    stage.getContext('2d').putImageData(image,0,0)
    rendered=true
  }
  return {
    mount(el){
      stage=el
      let origin=0,start=0,queued=false
      stage.onpointerdown=e=>{
        stage.setPointerCapture(e.pointerId)
        origin=e.clientX;start=angle
      }
      stage.onpointermove=e=>{
        if(!stage.hasPointerCapture(e.pointerId))return
        angle=start+(e.clientX-origin)*.014
        if(!queued)requestAnimationFrame(()=>{render();queued=false})
        queued=true
      }
      render()
    },
    release(){
      if(!rendered)return
      stage=null
      scene.remove(previous)
      previous=null
      rendered=false
    }
  }
}
