import * as THREE from 'three'

const black=0x0b0e18, carbon=0x1c202c, edge=0x474c5c, chrome=0xe2e3e9, darkRed=0x560a19
const both=[-1,1], PI=Math.PI

// Each station specifies the shell's longitudinal position, half-width,
// centerline height and the rise of the fender over the centerline.
const muscle=[
  [-2.28,.922,.832,0],[-2.23,.95,.878,.01],[-1.97,.98,.897,.034],
  [-1.48,1.006,.912,.052],[-1.14,.986,.913,.041],[-.738,.951,.911,.015],
  [-.25,.948,.905,.007],[.48,.953,.909,.013],[.841,.979,.918,.052],
  [1.15,1.003,.932,.071],[1.39,1.015,.949,.066],[1.699,1,.964,.039],
  [2.018,.98,.953,.024],[2.18,.968,.976,.013],[2.29,.95,1.015,0]
]
const hyper=[
  [-2.27,.859,.504,0],[-2.099,.958,.575,.096],[-1.826,1.005,.633,.185],
  [-1.57,1.034,.67,.227],[-1.39,1.046,.698,.231],[-1.158,1.01,.722,.177],
  [-.942,.983,.748,.094],[-.619,.939,.741,.033],[-.22,.89,.745,.019],
  [.18,.923,.76,.042],[.559,.965,.776,.092],[.917,1.022,.791,.131],
  [1.37,1.07,.812,.129],[1.624,1.063,.844,.087],[1.92,1.04,.859,.045],
  [2.129,1.027,.855,.016],[2.25,.993,.887,0]
]

// Roof stations describe the crown, top and bottom glass widths, and sill.
const fastback=[
  [-.779,.89,.668,.788,.85],[-.648,1.039,.694,.831,.881],
  [-.37,1.253,.692,.84,.89],[-.181,1.394,.678,.84,.89],
  [-.057,1.44,.66,.842,.901],[.41,1.453,.656,.839,.892],
  [.683,1.431,.668,.845,.897],[.849,1.384,.68,.846,.917],
  [1.096,1.283,.693,.861,.929],[1.482,1.127,.709,.856,.954],
  [1.756,1.017,.727,.839,.95],[1.917,.939,.727,.801,.938]
]
const bubble=[
  [-1.369,.69,.548,.731,.613],[-1.04,.855,.604,.79,.722],
  [-.755,.995,.585,.786,.725],[-.484,1.121,.568,.784,.737],
  [-.235,1.213,.538,.759,.725],[.031,1.243,.527,.746,.743],
  [.252,1.222,.519,.763,.749],[.42,1.157,.49,.76,.789],
  [.618,1.046,.458,.729,.799],[.763,.943,.436,.704,.816],
  [.869,.857,.427,.683,.805],[.958,.79,.429,.675,.765]
]

export function buildSpecial(index, finishes, helpers) {
  const {paint,trim,metal,glass,led,brakes,pipes}=finishes
  const {axle,tire,arch,steps,curve,gray,scale,clamp}=helpers
  const classic=index===1
  const profile=classic?muscle:hyper
  const canopy=classic?fastback:bubble
  const depth=classic?.048:.134
  const sides=classic?.036:.039
  const front=profile[0], rear=profile.at(-1)
  const zs=[...new Set([...profile.map(p=>p[0]),...steps(12,-.99,.99),...both.flatMap(s=>[
    s*(axle-.393),s*(axle+.393),...steps(18,0,PI).map(a=>s*axle+.392*Math.cos(a))
  ])])].sort((a,b)=>a-b)
  const us=[0,.23,.44,.57,.669,.741,.821,.895,.949,.981,1]
  const roofZ=canopy.map(p=>p[0])
  const underbody=classic?.195:.137
  trim.box([0,underbody+.021,0],[1.56,.112,4.23],black)

  for(const s of both) {
    const top=(z,u,offset=0)=>{
      const [width,y,rise]=curve(profile,z)
      const k=curve([[0,0],[.44,.019],[.57,.12],[.669,.28],[.741,.58],[.82,.94],[.895,1],[.949,.884],[1,.704]],u)[0]
      const d=depth*clamp((Math.abs(z)-1.85)*3)*u**4*Math.sign(z)
      return [s*u*width,y+rise*k-sides*u**4+offset,z-d]
    }
    const flank=(z,t,offset=0)=>{
      const [x,y,d]=top(z,1)
      const recess=clamp((.99-Math.abs(z))/.306)*Math.sin(t*PI)
      const taper=clamp((2.13-Math.abs(z))/.28)*t
      return [x+s*(offset-(classic?.019:.073)*recess-.029*taper),scale(y,arch(z),t),d]
    }
    paint.grid(zs,us,(z,u)=>top(z,u),(z,u)=>gray(1+.096*u-(classic?0:.23*clamp((z-1.41)*2))))
    paint.grid(zs,[0,.052,.166,.39,.66,.845,1],(z,t)=>flank(z,t),
      (_,t)=>gray(1+.087*clamp(1-20*Math.abs(t-.052))-.47*t))
    trim.grid(zs,[0,1],(z,t)=>{
      const [x,y,d]=flank(z,1)
      return [x-s*t*.36,y-t*.022,d]
    },black)
    for(const f of both) {
      const arc=steps(18,0,PI).map(a=>{
        const [x,,z]=flank(f*axle+.392*Math.cos(a),1,.015)
        return [x,tire+.392*Math.sin(a),z]
      })
      arc.unshift([arc[0][0],.162,arc[0][2]])
      arc.push([arc.at(-1)[0],.162,arc.at(-1)[2]])
      paint.seam(arc,.024)
      ;(classic?metal:trim).seam(arc.map(([x,y,z])=>[x+s*.014,y-.012,z]),.009,classic?chrome:carbon)
    }
    trim.box([s*.889,underbody,0],[.174,.071,2.004],black)
    if(classic) {
      metal.seam(steps(9,-.979,.977).map(z=>flank(z,.875,.007)),.014,chrome)
      trim.grid(steps(13,-.973,.98),[.738,.826],(z,t)=>flank(z,t,.009),black)
      trim.grid(steps(13,-.973,.98),[.69,.706],(z,t)=>flank(z,t,.009),black)
      metal.box([s*.96,.844,.446],[.028,.029,.192],chrome)
      trim.seam([[-.548,.02],[-.592,.63],[-.52,.851],[.01,.86],[.576,.849],
        [.657,.519],[.637,.034]].map(([z,t])=>flank(z,t,.005)),.005,carbon)
      // Twin racing bands and hairline pinstripes follow hood and trunk.
      for(const [a,b] of [[.042,.262],[.285,.303]]){
        for (const span of [zs.filter(z=>z<=-.69),zs.filter(z=>z>=1.62)]){
          trim.grid(span,[a,b],(z,u)=>top(z,u,.006),black)
        }
      }
      trim.grid([-1.814,-1.397,-.955],[0,.76,1],(z,t)=>[s*t*.33,.996-(z+1.814)*.053-.079*t**8,z],
        (_,t)=>t===1?black:carbon)
      trim.grid([0,.76,1],[0,1],(x,t)=>[s*x*.33,scale(.911,.996-.079*x**8,t),-1.814],black)
      metal.box([s*.138,.955,-1.818],[.245,.006,.008],edge)
    } else {
      // Swept cooling tunnels cut into the waist and the front fenders.
      const sideZ=steps(19,-.36,.957)
      const scoop=(z,t,height)=>{
        const [a,b]=curve([[-.36,.93,.94],[.04,.639,.898],[.518,.207,.879],[.827,.063,.765],[.957,.081,.373]],z)
        return flank(z,scale(a,b,t),height)
      }
      trim.grid(sideZ,[0,.1,.41,.72,.91,1],(z,t)=>scoop(z,t,.017),(_,t)=>t===0?edge:black)
      paint.seam(sideZ.map(z=>scoop(z,.02,.029)),.018)
      trim.seam(sideZ.map(z=>scoop(z,.904,.031)),.022,edge)
      paint.grid(steps(16,-.99,.99),[0,1],(z,t)=>[s*(.914+.067*t),.223-.071*t,z])
      for(let i=0;i<3;i++) {
        const z=-1.593+i*.106
        trim.grid(steps(5,.739,.942),[0,1],(u,t)=>top(z+t*.049+.15*(u-.84),u,.008),black)
      }
      const nose=(u,t)=>top(-2.233+t*.387+(u-.72)*.41,u,.012)
      trim.grid(steps(8,.607,.936),[0,.35,.78,1],nose,black)
      led.seam(steps(9,.62,.893).map(u=>nose(u,.113)),.016,0xf4ffff)
      for(const u of [.856,.911]) led.seam(steps(6,.11,.952).map(t=>nose(u,t)),.014,0xc0efff)
      trim.grid(steps(11,-2.104,-1.362),[0,.136,.236,.31],(z,t)=>top(z,.033+t*(z+2.206)*1.48,.006),carbon)
    }

    const roof=(z,u,h=0)=>{
      const [y,w,r,b]=curve(canopy,z)
      const drop=classic?.043:.066
      if (u<=1) return [s*u*w,y-drop*u**3+h,z]
      const t=u-1
      return [s*(scale(w,r,t)+.018*Math.sin(PI*t)+h),scale(y-drop,b,t)+h,z]
    }
    const windowU=[0,.34,.56,.739,.865,.955,1,1.049,1.207,1.466,1.736,2]
    glass.grid(roofZ,windowU,(z,u)=>roof(z,u),(_,u)=>u<=1?0xd0dcf6:0x8295a7)
    const roofSpan=roofZ.slice(3,7)
    ;(classic?paint:trim).grid(roofSpan,windowU.slice(0,9),(z,u)=>roof(z,u,.009),classic?0xffffff:black)
    paint.seam(roofZ.slice(0,7).map(z=>roof(z,1.025,.013)),classic?.036:.025)
    trim.seam(roofZ.slice(0,7).map(z=>roof(z,1.173,.014)),.012,black)
    trim.seam(roofZ.slice(0,10).map(z=>roof(z,1.948,.021)),.016,black)
    const rearPillar=(z,u)=>{
      const extra=(classic?.36:.225)*clamp(u-1)*clamp((roofZ.at(-1)-z)*1.37)
      return roof(z+extra,u,.014)
    }
    paint.grid(roofZ.slice(6),[.806,.849,.941,1,1.14,1.4,1.751,2],rearPillar)
    if(classic) {
      for(const [a,b] of [[.042,.262],[.285,.303]]) trim.grid(roofSpan,[a,b],(z,u)=>roof(z,u/.68,.016),black)
      metal.seam(roofZ.slice(1,7).map(z=>roof(z,1.165,.023)),.009,chrome)
      metal.seam(roofZ.slice(1,8).map(z=>roof(z,1.966,.023)),.011,chrome)
      metal.seam(roofZ.slice(6,-1).map(z=>roof(z,.793,.018)),.015,chrome)
      trim.seam(steps(5,1.16,1.96).map(u=>roof(.498,u,.015)),.021,carbon)
      // A set of pitched black aluminum vanes over the rear glass.
      for(let i=0;i<6;i++){
        const z=.747+i*.158
        trim.grid(steps(6,0,.776),[0,1,2],(u,t)=>roof(z+[0,.126,.126][t],u,[.01,.054,.034][t]),
          (_,t)=>[carbon,edge,black][t])
      }
    } else {
      // Flying buttresses over a dark vented mid-engine cover.
      const spine=steps(13,.387,2.083)
      const fin=(z,t)=>{
        const k=clamp((z-.387)/1.696)
        const [x,y]=top(z,scale(.564,.848,k))
        const height=.334*(1-k)**1.36
        return [x+s*[0,.057,.085,.15][t],y+height*[.07,.96,1,.075][t]-(t===3?.016:0),z]
      }
      paint.grid(spine,[0,1,2,3],fin,(_,t)=>gray([.59,.91,1.19,.86][t]))
      trim.grid(steps(11,.809,2.141),[0,.226,.466,.611],(z,u)=>top(z,u,.013),black)
      for(let i=0;i<8;i++) {
        const z=1.001+i*.134
        trim.grid(steps(5,.046,.533),[0,1,2],(u,t)=>top(z+[0,.087,.087][t]+u*.194,u,[.015,.063,.031][t]),
          (_,t)=>[carbon,edge,black][t])
      }
      paint.seam(steps(8,.966,2.138).map(z=>top(z,.03,.049)),.023)
    }
    const mirrorZ=classic?-.509:-.676
    trim.seam([[s*.717,classic?.914:.772,mirrorZ],[s*.868,.941,mirrorZ],[s*.976,.987,mirrorZ]],.022,black)
    const mirror=classic?metal:trim
    mirror.geometry(new THREE.SphereGeometry(1,10,6).scale(.123,.069,.069),[s*1.003,1.015,mirrorZ],classic?chrome:carbon)
    glass.geometry(new THREE.SphereGeometry(1,10,6).scale(.096,.046,.022),[s*1.003,1.015,mirrorZ+.051],chrome)

    // Both fascias use the same curved bumper coordinates as the shell.
    function strip(part,keys,color,d=0,face=rear) {
      const xs=[]
      for(let i=1;i<keys.length;i++) {
        const a=keys[i-1][0], b=keys[i][0]
        xs.push(...steps(Math.ceil((b-a)*18),a,b).slice(0,-1))
      }
      xs.push(keys.at(-1)[0])
      part.grid(xs,[0,1],(u,t)=>{
        const [a,b]=curve(keys,u)
        return [s*u*face[1],scale(a,b,t)-sides*u**4,face[0]+Math.sign(face[0])*(d-depth*u**4)]
      },color)
    }
    for(const face of [front,rear]) {
      const [z,w,h]=face
      paint.grid(steps(18),[.158,.278,.48,h-.025,h],(u,y)=>[s*w*u,y-sides*u**4,z-Math.sign(z)*depth*u**4],
        (_,y)=>gray(.42+.66*clamp(y/h)))
      trim.box([s*w*.5,.142,z-Math.sign(z)*(classic?.087:.131)],[w,.064,.224],black)
    }
    const angles=steps(24,0,PI*2)
    const disk=(part,x,y,z,r,color)=>part.grid(angles,[0,r],(a,t)=>[s*x+t*Math.cos(a),y+t*Math.sin(a),z],color)
    const ring=(part,x,y,z,r,thickness,color)=>part.geometry(new THREE.TorusGeometry(r,thickness,6,24),[s*x,y,z],color)
    if(classic) {
      strip(trim,[[.013,.548,.786],[.935,.538,.779]],black,.011,front)
      strip(trim,[[.082,.235,.373],[.808,.254,.375]],black,.01,front)
      metal.box([s*.47,.472,-2.292],[.949,.071,.093],chrome)
      for (let i=0;i<5;i++) metal.box([s*.226,.562+.046*i,-2.302],[.433,.009,.012],edge)
      for(const x of [.553,.752]){
        ring(metal,x,.654,-2.299,.092,.016,chrome)
        disk(led,x,.654,-2.307,.081,0xffefc9)
      }
      strip(metal,[[0,.598,.972],[.87,.599,.958],[.949,.644,.933]],chrome,.006)
      strip(trim,[[0,.615,.956],[.86,.617,.941],[.931,.654,.917]],black,.013)
      for(const [a,b] of [[.042,.262],[.285,.303]]) {
        strip(trim,[[a,.958,1.015],[b,.958,1.015]],black,.009)
        strip(trim,[[a,.199,.601],[b,.199,.601]],black,.007)
      }
      for(const x of [.483,.749]){
        const z=2.313-.027*x**4
        ring(metal,x,.772,z,.119,.013,chrome)
        disk(led,x,.772,z,.114,darkRed)
        ring(led,x,.772,z+.003,.092,.017,0xff1513)
        ring(led,x,.772,z+.013,.106,.004,0xffdeb4)
        disk(brakes,x,.772,z+.009,.069,0xff3723)
        ring(led,x,.772,z+.014,.051,.005,0xff4b34)
      }
      if(s===1) ring(metal,0,.786,2.323,.093,.009,chrome)
      metal.box([s*.021,.788,2.323],[.017,.099,.014],chrome,[0,0,-s*.446])
      metal.box([s*.48,.407,2.30],[.453,.102,.103],chrome)
      metal.box([s*.814,.399,2.266],[.251,.102,.103],chrome,[0,s*.152,0])
      trim.box([s*.49,.398,2.351],[.468,.031,.021],black)
      trim.box([s*.818,.391,2.318],[.232,.031,.021],black,[0,s*.189,0])
      trim.box([s*.614,.238,2.288],[.313,.163,.044],black)
      ring(metal,.614,.252,2.328,.093,.014,chrome)
      disk(trim,.614,.252,2.328,.086,black)
      pipes.push([s*.614,.252,2.337])
    } else {
      strip(trim,[[0,.159,.386],[.288,.148,.339],[.467,.157,.197]],black,.019,front)
      strip(trim,[[.419,.424,.429],[.662,.159,.416],[.918,.167,.458],[.994,.34,.393]],black,.014,front)
      strip(led,[[.644,.452,.471],[.952,.414,.446]],0xe4ffff,.023,front)
      strip(trim,[[0,.128,.172],[.617,.121,.172],[1,.111,.237]],carbon,.043,front)
      strip(trim,[[0,.147,.791],[.397,.148,.802],[.855,.154,.834],[.986,.153,.81]],black,.013)
      strip(trim,[[0,.607,.815],[.558,.579,.815],[.971,.614,.856]],carbon,.019)
      strip(led,[[0,.708,.751],[.27,.683,.732],[.455,.693,.748],[.939,.807,.843]],0xff1616,.025)
      strip(led,[[0,.731,.744],[.27,.713,.725],[.455,.732,.741],[.939,.829,.843]],0xffc2a0,.028)
      strip(led,[[.36,.669,.675],[.587,.623,.656],[.94,.797,.839]],0xff111b,.029)
      strip(brakes,[[.357,.665,.689],[.686,.657,.746],[.898,.797,.811]],0xff3828,.026)
      strip(paint,[[.335,.535,.595],[.675,.483,.547],[.978,.605,.684]],gray(1.13),.024)
      strip(paint,[[.604,.198,.237],[.854,.301,.401],[.978,.588,.681]],gray(.83),.027)
      strip(trim,[[0,.098,.175],[.392,.104,.238],[.647,.112,.225],[1,.128,.25]],carbon,.049)
      for(let i=0;i<4;i++) {
        const x=.158+.173*i
        trim.box([s*x,.199,2.221-.108*x*x],[.022,.213,.282],carbon,[.17,s*.151,-s*.224])
      }
      const x=.413
      for(const [r,d,color] of [[.141,2.28,chrome],[.115,2.29,edge]]) {
        metal.grid(steps(6,0,2*PI),[0,1,2],(a,t)=>{
          const k=r-.017*(t===2)
          return [s*x+k*Math.cos(a),.413+k*.884*Math.sin(a),d-(t===0?.064:0)]
        },color)
      }
      disk(trim,x,.413,2.282,.104,black)
      pipes.push([s*x,.413,2.291])
      // Tall swan-neck wing supports and angled end plates.
      trim.box([s*.44,1.006,1.988],[.053,.378,.161],carbon,[.351,0,0])
      trim.box([s*.44,.885,1.916],[.159,.058,.28],black)
      trim.box([s*1.043,1.214,2.001],[.039,.223,.406],black,[.169,-s*.096,0])
      paint.box([s*1.052,1.3,2.024],[.038,.037,.393],gray(.989),[.169,-s*.096,0])
    }
  }
  if(!classic) {
    trim.grid(steps(20,-1,1),[0,1,2,3,4],(x,t)=>{
      const z=1.907-.088*x*x
      const y=1.175+.048*x**4
      return [x*1.044,y+[0,.032,.074,.037,0][t],z+[0,-.032,.347,.344,0][t]]
    },(_,t)=>[black,edge,carbon,black,black][t])
    paint.grid(steps(20,-1,1),[0,1],(x,t)=>[x*1.044,1.224+.048*x**4+t*.017,2.256-.088*x*x])
  }
}
