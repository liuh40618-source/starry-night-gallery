import * as T from 'three'
import {fragmentShader,stars,streams,makePainting} from './sky'
import {makeStar,brushVertex,brushFragment} from './sparks'
import {horizon,grove} from './horizon'

// All depth layers coincide with the original canvas from the entrance camera.
const at=(x,y,z)=>new T.Vector3((x-597)*(1-z/1000),(472-y)*(1-z/1000),z)
export const views=[
  ['星空——梵高', [0,0,1000], [0,0,90]],
  ['柏树', [-118,11,892],[-174,-21,407]],
  ['沉睡的村庄', [3,-76,711],[69,-207,286]],
  ['教堂小径', [28,-247,550],[41,-173,346]],
  ['月光', [318,105,700],[430,247,70]],
  ['星空漩涡', [92,68,690],[31,140,107]]
].map(([name,eye,aim])=>({name,eye:new T.Vector3(...eye),aim:new T.Vector3(...aim)}))

function terrain(scene,u,plate,tree,front){
  const mesh=new T.PlaneGeometry(1,1,front?96:224,front?112:180)
  const v=mesh.attributes.position, uv=mesh.attributes.uv
  for(let i=0;i<v.count;i++){
    const x=front?128+uv.getX(i)*440:597+(uv.getX(i)-.5)*3600
    const y=front?24+(1-uv.getY(i))*1310:472+(.5-uv.getY(i))*2900
    const ridge=652-95*Math.sin((x-710)*.0031)+19*Math.sin(x*.023)
    const land=T.MathUtils.smoothstep(y,ridge-55,ridge+205)
    const z=front?535+48*Math.sin(x*.026)+25*Math.sin(y*.012+x*.029)
      :-105+land*(375+27*Math.sin(x*.028)+41*Math.sin(y*.044))
    const p=at(x,y,z)
    v.setXYZ(i,p.x,p.y,p.z)
    uv.setXY(i,(x-14)/1166,1-(y-11)/922)
  }
  const surface=new T.Mesh(mesh,new T.ShaderMaterial({
    defines:{LANDSCAPE:1},side:T.DoubleSide,transparent:!front,forceSinglePass:true,
    uniforms:{...u,painting:front?u.painting:{value:plate},tree:{value:tree},foreground:{value:Number(front)},opacity:{value:1}},
    vertexShader:`varying vec2 st;
      void main(){
        st=vec2(uv.x,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader
  }))
  if(!front)surface.renderOrder=-10
  scene.add(surface)
}

function village(scene,u,random){
  const xyz=[],tones=[],lamps=[]
  const elevation=z=>-222-(Math.min(z,590)-300)*.39+Math.max(0,z-590)*.075
  grove(scene,u,elevation,random)
  const hill=new T.PlaneGeometry(1,1,160,124)
  const surface=hill.attributes.position
  for(let i=0;i<surface.count;i++){
    const z=surface.getY(i)*2040+1278
    const x=surface.getX(i)*3800
    const ridge=(Math.sin(x*.041)*6+Math.cos(x*.017)*5)*T.MathUtils.smoothstep(309-z,0,51)
    surface.setXYZ(i,x,elevation(z)+ridge,z)
  }
  scene.add(new T.Mesh(hill,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,
    vertexShader:`varying vec3 world;
      void main(){
        world=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D painting;
      varying vec3 world;
      void main(){
        vec2 p=world.xz;
        vec2 uv=vec2(.61,.742)+vec2(.24,.059)*sin(vec2(.024,.082)*p+.35*sin(p.yx*.043));
        vec3 paint=texture2D(painting,uv).rgb;
        float grain=texture2D(painting,.41+.25*sin(.037*p)).r;
        vec3 c=paint*vec3(.31,.48,.62)+vec3(.022,.047,.083);
        c*=.68+.66*grain;
        float road=abs(p.x-34.-16.*sin((p.y-385.)*.024));
        float lane=smoothstep(345.,370.,p.y)*(1.-smoothstep(6.,14.,road+grain*3.));
        c+=lane*vec3(.28,.24,.145)*(.5+grain);
        float edge=smoothstep(258.,310.,p.y+9.*grain);
        gl_FragColor=vec4(c,edge);
      }`
  })))
  const paints={
    wall:[.32,.41,.57],gable:[.44,.53,.71],blue:[.13,.21,.39],
    roof:[.09,.14,.29],rim:[.038,.065,.136],slate:[.22,.34,.52],
    amber:[1.,.70,.23],light:[1.,.91,.58],rust:[.45,.26,.23]
  }
  function house(x,z,w,h,d,rotation,church=false){
    const origin=at(x,472,z),scale=1-z/1000
    origin.y=elevation(z+d*scale*.5)
    const cs=Math.cos(rotation),sn=Math.sin(rotation)
    function face(color,...corners){
      for(const i of corners.length===3?[0,1,2]:[0,1,2,0,2,3]){
        const [a,b,c]=corners[i]
        xyz.push(origin.x+(a*cs+c*sn)*scale,origin.y+b*scale,origin.z+(c*cs-a*sn)*scale)
        tones.push(...paints[color])
      }
    }
    function box(a,b,c,width,height,depth,color,side='blue'){
      const l=a-width/2,r=a+width/2,f=c+depth/2,k=c-depth/2,t=b+height
      face(color,[l,b,f],[r,b,f],[r,t,f],[l,t,f])
      face(side,[l,b,k],[r,b,k],[r,t,k],[l,t,k])
      for(const s of [l,r])face(side,[s,b,k],[s,b,f],[s,t,f],[s,t,k])
      face('slate',[l,t,k],[r,t,k],[r,t,f],[l,t,f])
    }
    function windowPane(a,b,c,width,height,lit){
      box(a,b-1,c,width+2,height+2,1.2,'rim')
      box(a,b,c+.9,width,height,.6,lit?'amber':'blue')
      box(a,b,c+1.4,.83,height,.6,'rim')
      box(a,b+height*.57,c+1.4,width,.9,.6,'rim')
      if(lit)lamps.push(origin.x+scale*(a*cs+(c+2)*sn),origin.y+scale*(b+height/2),origin.z+scale*((c+2)*cs-a*sn))
    }
    const rise=church?27:w*.31
    const roof=random()<.24?'rust':'roof'
    box(0,-24,0,w,h+24,d,church?'gable':'wall')
    const f=d/2+2
    face('gable',[-w/2,h,f-2],[w/2,h,f-2],[0,h+rise,f-2])
    face('blue',[-w/2,h,2-f],[w/2,h,2-f],[0,h+rise,2-f])
    for(const side of [-1,1]){
      const edge=side*(w/2+3)
      face(side===1?'slate':roof,[edge,h,-f],[edge,h,f],[0,h+rise,f],[0,h+rise,-f])
      face('rim',[edge,h-3,f],[edge,h+1,f],[0,h+rise+1,f],[0,h+rise-3,f])
      for(let i=0;i<7;i++){
        const k=side*(i+1)*w/16
        const b=h+rise*(1-k/edge)+.3
        face('blue',[k,b,-f],[k,b,f],[k+.8,b,f],[k+.8,b,-f])
      }
    }
    box(0,-6,f-1,w*.17,h*.65+6,2,'rim')
    box(0,-1.4,f+1,w*.24,1.8,3,'slate')
    box(0,-2.6,f+3,w*.3,1.2,3,'blue')
    box(-w*.06,h*.31,f+.28,.8,1.1,.5,'amber')
    for(const a of [-w*.295,w*.295])windowPane(a,h*.31,f-1,w*.135,h*.37,church || random()>.22)
    if(!church){
      box(w*.31,h+rise*.36,-d*.21,4,11,5,'rust')
      box(w*.31,h+rise*.36+10,-d*.21,5,1.3,6,'rim')
      return
    }
    windowPane(0,h+1,f-1,7,9,true)
    const a=39
    box(a,-12,-5,27,91,31,'wall')
    box(a,76,-5,31,3,34,'rim')
    windowPane(a,47,11,10,22,true)
    for(let j=0;j<4;j++){
      const base=[[-16,17],[16,17],[16,-17],[-16,-17]]
      const [l,r]=base[j],[m,n]=base[(j+1)%4]
      face(['slate','roof','blue','rim'][j],[a+l,79,r-5],[a+m,79,n-5],[a,209,-5])
    }
    box(a,203,-5,1.6,17,1.6,'rim')
    box(a,214,-5,10,1,1,'rim')
  }
  for(const [x,z] of [[498,304],[570,316],[735,314],[805,305],
    [888,317],[973,338],[1050,327],[555,409],[775,418],
    [874,402],[463,361],[111,320],[1138,326],[1024,406]]){
    house(x,z,32+random()*25,24+random()*20,37+random()*19,(random()-.5)*1.18)
  }
  house(642,345,57,48,56,.21,true)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('tone',new T.Float32BufferAttribute(tones,3))
  scene.add(new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`attribute vec3 tone;
      varying vec3 pigment,world;
      void main(){
        pigment=tone;world=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D painting;
      uniform float clock;
      varying vec3 pigment,world;
      void main(){
        vec2 uv=vec2(world.x+.5*world.z,world.y+.18*world.z);
        float brush=texture2D(painting,.43+.25*sin(.018*uv)).r;
        vec3 c=pigment*(.48+.95*brush);
        if(pigment.r>.9)c=pigment*(1.16+.09*sin(world.x+clock));
        gl_FragColor=vec4(c,1.);
      }`
  })))
  const lights=new T.BufferGeometry()
  lights.setAttribute('position',new T.Float32BufferAttribute(lamps,3))
  scene.add(new T.Points(lights,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform vec2 resolution;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=resolution.y*22./gl_Position.w;
      }`,
    fragmentShader:`void main(){
      vec2 p=gl_PointCoord-.5;
      gl_FragColor=vec4(1.,.56,.12,.57*exp(-dot(p,p)*17.));
    }`
  })))
}

function skyTrails(scene,u,random){
  const paths=[]
  for(const [width,coords] of streams){
    const points=[]
    for(let i=0;i<coords.length;i+=2)points.push(at(coords[i],coords[i+1],65+52*Math.sin(i*.62)))
    paths.push([new T.CatmullRomCurve3(points),width])
  }
  for(const [x,y,r] of stars){
    const depth=45+r*.45
    const star=makeStar(u,r*.55,r===130)
    star.position.copy(at(x,y,depth))
    scene.add(star)
    const ring=Array.from({length:32},(_,i)=>{
      const a=i*Math.PI/16
      return at(x+r*.85*Math.cos(a),y+r*.85*Math.sin(a),depth+Math.sin(a*2)*r*.32)
    })
    paths.push([new T.CatmullRomCurve3(ring,true),r*.42])
  }
  const strokes=[]
  for(const [curve,width] of paths){
    const path=curve.getSpacedPoints(256),length=curve.getLength()
    for(let i=0;i<length*.78;i++)strokes.push({
      path,rate:(random()*40+23)/length,start:random(),width:(random()-.5)*width,
      z:random()*69,hue:random(),size:random()*19+5,alpha:random()*.52+.11
    })
  }
  const count=strokes.length+2400
  const pos=new Float32Array(count*3),tangent=new Float32Array(count*3),styles=new Float32Array(count*4)
  for(let i=0;i<count;i++){
    if(i<strokes.length){
      const s=strokes[i]
      styles.set([s.size,s.hue,s.alpha,0],i*4)
    }else{
      pos.set([random()*1520-760,random()*930-430,random()*945],i*3)
      tangent[i*3]=1
      styles.set([random()**4*7+1,random(),random()*.7+.3,random()>.96?2:1],i*4)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [name,values,n] of [['position',pos,3],['tangent',tangent,3],['style',styles,4]])
    geo.setAttribute(name,new T.BufferAttribute(values,n))
  const particles=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{...u,layoutScale:{value:new T.Vector2(1,1)}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,defines:{LANDSCAPE:1},vertexShader:brushVertex,
    fragmentShader:brushFragment
  }))
  particles.frustumCulled=false
  scene.add(particles)
  return time=>{
    for(let i=0;i<strokes.length;i++){
      const s=strokes[i],t=(time*s.rate+s.start)%1*256,j=Math.floor(t)
      const a=s.path[j],b=s.path[j+1],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
      const k=s.width/Math.max(.1,Math.hypot(dx,dy))
      const o=i*3
      pos[o]=a.x+dx*(t-j)-k*dy
      pos[o+1]=a.y+dy*(t-j)+k*dx
      pos[o+2]=a.z+dz*(t-j)+s.z
      tangent[o]=dx;tangent[o+1]=dy;tangent[o+2]=dz
    }
    geo.attributes.position.needsUpdate=geo.attributes.tangent.needsUpdate=true
  }
}

export async function buildLandscape(u){
  const loader=new T.TextureLoader()
  const assets=import.meta.env.BASE_URL
  const [plate,tree]=await Promise.all([loader.loadAsync(assets+'valley.jpg'),loader.loadAsync(assets+'cypress.png')])
  plate.flipY=tree.flipY=false
  const scene=new T.Scene()
  scene.background=new T.Color(0x071730)
  let seed=8291
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  terrain(scene,u,plate,tree,false)
  terrain(scene,u,plate,tree,true)
  village(scene,u,random)
  const update=skyTrails(scene,u,random)
  horizon(scene,u,plate,random)
  // Fade the exact canvas away at the same projection as the new landscape.
  const veil=makePainting(u)
  veil.material.transparent=true
  veil.material.depthTest=veil.material.depthWrite=false
  veil.renderOrder=100
  veil.scale.setScalar(1166/306)
  scene.add(veil)
  function reveal(progress){
    veil.visible=progress<1
    veil.material.uniforms.opacity.value=1-progress
  }
  return {scene,update,reveal}
}
