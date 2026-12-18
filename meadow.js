import * as T from 'three'
import {height,riverX,road} from './valley'
import {houses} from './village'

const {cos,sin,PI,abs}=Math

// A tiny atlas of dry-brush clumps for the meadow, rendered in depth.
function flowers(rand){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.lineCap='round'
  function dab(x,y,dx,dy,width,color){
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.ellipse(x+dx/2,y+dy/2,Math.hypot(dx,dy)*.5,width,Math.atan2(dy,dx),0,2*PI)
    ctx.fill()
  }
  for(let i=0;i<4;i++){
    for(let k=0;k<80;k++){
      const x=50+156*rand(),h=(28+rand()*104)*(i>1?.65:1)
      const dx=rand()*84-42
      const c=['#0c2933','#10404b','#205f63','#163443','#36655a','#628568'][k%6]
      dab(x,262,dx,-h,rand()*3.2+.9,c)
      if(k%4===0)dab(x,262,dx*.9,-h,1,'#679199')
    }
    if(i===1){
      for(let k=0;k<32;k++){
        const x=24+rand()*202,y=44+rand()*144
        dab(125,259,x-125,y-259,1.7,'#40675a')
        for(let j=0;j<8;j++)dab(x,y,rand()*13-6,-rand()*24,2.6,['#909fff','#536ded','#3c52c7','#adb5ff'][j%4])
      }
    }
    if(i>1){
      const x=i===2?104:145,y=62
      dab(128,276,x-128,y-276,4,'#245538')
      dab(126,276,x-128,y-276,1.4,'#b1ab4e')
      for(let k=0;k<6;k++){
        const a=k%2?1:-1
        dab(118,120+k*23,a*69,-23+rand()*45,16,'#326742')
        dab(118,119+k*23,a*66,-17,4,'#788541')
      }
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(i===2?.94:.72,1)
      for(let k=0;k<42;k++){
        const a=k*2.4,r=45+rand()*15
        dab(0,0,cos(a)*r,sin(a)*r,5.5,['#d56e0d','#ffb419','#ffe54d','#bc550e','#ffce20'][k%5])
      }
      dab(-23,0,46,0,23,'#50231a')
      for(let j=0;j<100;j++){
        const a=j*2.4,r=2.1*Math.sqrt(j)
        dab(cos(a)*r,sin(a)*r,2,-1,1.6,['#251f21','#975121','#ce8222'][j%3])
      }
      ctx.restore()
    }
    ctx.translate(256,0)
  }
  return new T.CanvasTexture(canvas)
}
export function meadow(scene,u,rand){
  const seeds=[]
  for(let i=0;i<26000;i++){
    const x=rand()*73-36,z=rand()*71-35
    if(road(x,z)<1.48+rand()*.36 || abs(x-riverX(z))<4.3 ||
      houses.some(([a,b,w,d])=>abs(x-a)<w*.6 && abs(z-b)<d*.6))continue
    const field=z>8&&z<26&&abs(x)<10||x<-18&&z>3||x>23&&z<0
    const kind=field&&rand()<.155?(rand()<.5?2:3):rand()<.21?1:0
    const h=(kind>1?1.16:kind?.63:.55)*(.62+rand()*.65)
    seeds.push(x,height(x,z)-.05,z,kind+h*.5)
  }
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  geo.instanceCount=seeds.length/4
  const plants=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{...u,atlas:{value:flowers(rand)}},side:T.DoubleSide,
    vertexShader:`attribute vec4 seed;uniform float clock;varying vec2 st;varying float fog,light;
      void main(){
        float h=fract(seed.w)*2.;
        vec3 p=seed.xyz;
        vec3 right=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
        p+=right*h*(position.x+.072*sin(clock*1.3+p.x*.91+p.z*.7)*uv.y*uv.y);
        p.y+=h*uv.y;
        st=vec2((floor(seed.w)+uv.x)*.25,uv.y);
        float d=length(p-cameraPosition);
        light=.72+.22*uv.y+.13*sin(seed.z*7.);
        fog=smoothstep(5.,31.,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        if(d>31.||d<.54)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`uniform sampler2D atlas;varying vec2 st;varying float fog,light;
      void main(){
        vec4 c=texture2D(atlas,st);
        if(c.a<.35)discard;
        gl_FragColor=vec4(mix(c.rgb*light,vec3(.062,.13,.235),fog),1.);
      }`
  }))
  plants.frustumCulled=false
  scene.add(plants)
  for(let layer=0;layer<3;layer++){
    const hills=new T.PlaneGeometry(1,1,384,12)
    const p=hills.attributes.position
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*2*PI,t=p.getY(i)+.5,r=44+layer*17+t*30
      const ridge=12+layer*4+4*sin(6*a+layer*2)+2.7*cos(14*a+layer)+sin(a*34)
      p.setXYZ(i,r*sin(a),t*(ridge+12)-12,r*cos(a))
    }
    scene.add(new T.Mesh(hills,new T.ShaderMaterial({
      uniforms:{...u,layer:{value:layer}},side:T.DoubleSide,
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D plate;uniform float layer;varying vec2 st;
        void main(){
          float x=abs(fract(9.*st.x+layer*.28)-.5)*2.;
          vec2 p=vec2(.42+.51*x,.734-.04*st.y-.062*x+.058*sin(x*7.+st.y*13.));
          vec3 c=texture2D(plate,p).rgb*vec3(.37,.52,.81);
          c+=vec3(.034,.064,.126)*layer;
          gl_FragColor=vec4(c*(.42+.58*st.y),1.);
        }`
    })))
  }
  const positions=[]
  for(let i=0;i<5100;i++){
    const x=rand()*80-40,z=rand()*80-40
    if(i<1100)positions.push(x,height(x,z)+.39+rand()*3.5,z)
    else{
      const a=i*2.4,b=rand()*1.53
      positions.push(99*cos(a)*cos(b),99*sin(b),99*sin(a)*cos(b))
    }
  }
  const glints=new T.BufferGeometry()
  glints.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  scene.add(new T.Points(glints,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock,screen;varying float alpha;
      void main(){
        vec3 p=position;
        float seed=p.x*71.+p.z*6.;
        float sky=step(70.,length(p));
        p+=(1.-sky)*.43*vec3(sin(clock*.7+seed),cos(seed+clock*.82),sin(seed+clock));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        float d=gl_Position.w;
        gl_PointSize=clamp(screen*mix(.135,1.25,sky)/max(d,.1),2.,40.);
        alpha=(.55+.43*sin(seed+clock*1.74))*smoothstep(.5,3.,d)*mix(1.,.73,sky);
      }`,
    fragmentShader:`varying float alpha;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p);
        float a=.78*exp(-r*7.)+1.-smoothstep(.025,.111,r)+exp(-abs(p.x*p.y)*390.)*max(0.,1.-r*2.);
        gl_FragColor=vec4(1.,.82,.32,a*alpha);
      }`
  })))
}
