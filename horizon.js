import * as T from 'three'
import {makeStar} from './sparks'

// The gallery painting occupies the northern quarter of the landscape.
// Carry its brush colours around the rest of the horizon, including the zenith.
export function horizon(scene,u,plate,random){
  const dome=new T.Mesh(new T.SphereGeometry(2370,80,48),new T.ShaderMaterial({
    side:T.BackSide,uniforms:{...u,plate:{value:plate}},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 ray;
      uniform sampler2D plate;
      uniform float clock;
      void main(){
        vec3 d=normalize(ray);
        vec2 p=vec2(atan(d.x,d.z),asin(d.y));
        float t=clock*.035;
        vec2 flow=vec2(sin(3.*p.x+.27*cos(5.*p.y+t)),sin(4.*p.y+.48*sin(3.*p.x-t)));
        vec2 uv=vec2(.51,.31)+vec2(.228,.188)*flow;
        vec3 c=texture2D(plate,uv).rgb;
        vec3 cloud=texture2D(plate,vec2(.49,.35)+.19*sin(3.2*d.xz+.72*d.y+t)).rgb;
        c=mix(c,cloud,smoothstep(.6,.96,d.y));
        c=pow(c,vec3(1.38,1.28,1.1))*vec3(.72,.87,1.16);
        c+=vec3(.025,.043,.09);
        gl_FragColor=vec4(c,1.);
      }`
  }))
  dome.position.z=640
  scene.add(dome)
  for(let layer=0;layer<3;layer++){
    const geom=new T.PlaneGeometry(1,1,300,26)
    const p=geom.attributes.position
    for(let i=0;i<p.count;i++){
      const angle=p.getX(i)*Math.PI*2
      const k=p.getY(i)+.5
      const ridge=55*Math.sin(7*angle+layer)+38*Math.cos(12*angle-layer)+12*Math.sin(33*angle)
      const height=100-layer*102+ridge
      const r=1450-210*layer+80*Math.sin(4*angle+layer)+k*145
      p.setXYZ(i,r*Math.sin(angle),T.MathUtils.lerp(-725,height,k),640+r*Math.cos(angle))
    }
    scene.add(new T.Mesh(geom,new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{...u,layer:{value:layer}},
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;
        uniform sampler2D painting;
        uniform float layer;
        void main(){
          float x=abs(fract(6.*st.x+layer*.21)-.5)*2.;
          float h=1.-st.y;
          vec2 uv=vec2(.46+.4*x,.708-.08*x+.062*sin(13.*h+.78*sin(8.*x)));
          vec3 c=texture2D(painting,uv).rgb*vec3(.4,.51,.74);
          c+=vec3(.065,.1,.19)*(1.-.37*layer);
          c*=.51+.49*st.y;
          gl_FragColor=vec4(c,1.);
        }`
    })))
  }
  const dust=[],glints=[]
  for(let i=0;i<25;i++){
    const angle=i*2.39996
    const elevation=.095+(i%5)*.248+random()*.13
    const d=930+random()*580
    const x=Math.sin(angle)*Math.cos(elevation)*d
    const z=640+Math.cos(angle)*Math.cos(elevation)*d
    if(z<210)continue
    const r=16+random()*38
    const star=makeStar(u,r,false)
    star.position.set(x,Math.sin(elevation)*d,z)
    star.lookAt(0,0,725)
    scene.add(star)
    for(let n=0;n<430;n++){
      const a=random()*Math.PI*2
      const radius=r*(1+random()*.94)
      const point=new T.Vector3(radius*Math.cos(a),radius*Math.sin(a),random()*r*.3)
      point.applyQuaternion(star.quaternion).add(star.position)
      dust.push(point.x,point.y,point.z)
      glints.push(1+random()**2*6,a)
    }
  }
  for(let i=0;i<6100;i++){
    const a=random()*Math.PI*2,d=random()*1730+320
    dust.push(Math.sin(a)*d,random()*1680-255,640+Math.cos(a)*d)
    glints.push(random()**3*7+1,random()*6.28)
  }
  const stars=new T.BufferGeometry()
  stars.setAttribute('position',new T.Float32BufferAttribute(dust,3))
  stars.setAttribute('glint',new T.Float32BufferAttribute(glints,2))
  scene.add(new T.Points(stars,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 glint;
      uniform float clock;uniform vec2 resolution;varying float shine;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(glint.x*resolution.y/max(10.,gl_Position.w),1.5,13.);
        shine=.64+.34*sin(clock+glint.y);
      }`,
    fragmentShader:`varying float shine;uniform float intensity;
      void main(){
        vec2 q=gl_PointCoord-.5;
        gl_FragColor=vec4(1.,.85,.55,exp(-dot(q,q)*24.)*shine*intensity);
      }`
  })))
}

// A ring of tapered, twisted cypresses. Individual lobes share one draw call.
export function grove(scene,u,elevation,random){
  const coords=[],tex=[],indices=[]
  function tree(x,z,h){
    const y=elevation(z)-11
    for(let l=0;l<6;l++){
      const phase=random()*6.28
      const height=h*(l===0?1:.37+random()*.48)
      const w=h*(l===0?.09:.047)
      const offset=l===0?0:h*.085
      const start=coords.length/3
      for(let j=0;j<=19;j++){
        const t=j/19
        const rad=w*(.81+.19*Math.sin(t*12+phase))*Math.pow(1-t,.7)
        for(let i=0;i<=9;i++){
          const a=i*Math.PI*2/9
          const r=rad*(1+.12*Math.sin(a*3+9*t))
          coords.push(x+r*Math.cos(a)+offset*Math.sin(phase)+w*.23*Math.sin(t*9+phase),
            y+t*height,z+r*Math.sin(a)+offset*Math.cos(phase))
          tex.push(i/9,1-t)
          if(j>0 && i>0){
            const n=start+j*10+i
            indices.push(n,n-1,n-11,n-11,n-10,n)
          }
        }
      }
    }
  }
  for(const t of [[-211,526,376],[-134,662,255],[-74,484,108],[153,464,126],
    [215,568,173],[248,575,135],[-295,829,204],[346,835,215],
    [153,1034,272],[-151,1142,232],[236,326,80],[-15,338,62]])tree(...t)
  for(let i=0;i<50;i++){
    const z=330+random()*1000
    tree((random()>.5?1:-1)*(395+random()*380),z,90+random()*295)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  scene.add(new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,
    vertexShader:`varying vec2 st;varying vec3 n;
      uniform float clock;
      void main(){
        st=uv;n=normal;
        vec3 p=position;
        p.x+=sin(clock*.56+position.z*.03)*2.1*pow(1.-uv.y,3.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform sampler2D painting;varying vec2 st;varying vec3 n;
      void main(){
        vec2 uv=vec2(.187+.027*sin(st.x*6.283),.48+.37*st.y);
        vec3 c=texture2D(painting,uv).rgb;
        float rim=pow(max(0.,dot(normalize(n),normalize(vec3(.8,.3,-.4)))),3.);
        gl_FragColor=vec4(c*vec3(.48,.79,1.13)+vec3(.008,.02,.043)+rim*vec3(.046,.089,.18),1.);
      }`
  })))
}
