import * as T from 'three'

// The reference view is 1200 x 675 at z=0. Unproject each control point
// at its own depth so the streams extend out of the painting into the hall.
function world([x,y,z]){
  const scale=1-z/1000
  return new T.Vector3((x-600)*scale,(337.5-y)*scale,z)
}
const stars=[
  [269,203,315,35],[944,194,278,57],[459,96,180,18],
  [804,128,100,11],[842,431,330,24],[288,438,390,15],
  [1020,376,517,9],[124,370,410,10]
]
const ribbons=[
  [62,[[457,291,26],[405,312,90],[334,308,184],[233,268,254],[211,191,312],[262,146,340],[323,178,337],[312,230,320],[267,239,304],[234,207,301],[264,176,279]]],
  [63,[[-100,271,463],[68,260,424],[201,304,331],[327,373,249],[356,435,228],[317,484,307],[243,467,380],[245,416,403],[294,404,396],[310,441,388],[281,458,372]]],
  [40,[[423,98,173],[444,64,190],[498,73,217],[491,125,240],[442,141,234],[391,93,221],[428,36,200],[520,46,178],[618,128,111],[730,139,100],[863,76,136],[936,-54,265]]],
  [62,[[742,292,28],[799,279,83],[905,291,219],[996,263,322],[1081,168,413],[1175,94,514],[1337,-6,650]]],
  [47,[[719,315,46],[782,371,160],[849,401,280],[887,434,310],[857,468,335],[808,448,351],[812,401,370],[884,412,393],[953,439,438],[1011,411,486],[994,361,558],[1040,341,601],[1145,383,655],[1308,325,711]]],
  [72,[[480,380,28],[439,417,72],[473,479,146],[612,501,254],[785,541,391],[840,600,493],[737,662,595],[526,709,701],[220,877,827]]]
]
export const brushVertex=`
uniform vec2 resolution;
uniform vec2 layoutScale;
uniform vec3 wind;
uniform float clock;
attribute vec3 tangent;
attribute vec4 style;
varying vec4 brush;
void main(){
  vec3 p=position;
  if(style.w<.5 && style.w>=0.){
    p.xy*=layoutScale;
    #ifndef LANDSCAPE
      p.y=clamp(p.y,-208.,249.);
    #endif
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vec4 clip=projectionMatrix*mv;
  vec2 delta=(clip.xy/max(clip.w,1.)-wind.xy)*vec2(resolution.x/resolution.y,1.);
  float pull=wind.z*exp(-dot(delta,delta)*22.);
  mv.xy+=vec2(-delta.y,delta.x)*pull*min(-mv.z,550.)*.36;
  gl_Position=projectionMatrix*mv;
  vec3 dir=mat3(modelViewMatrix)*tangent;
  dir.xy+=dir.z*mv.xy/max(1.,-mv.z);
  float size=style.x*resolution.y*.5*projectionMatrix[1][1]/max(-mv.z,1.);
  gl_PointSize=clamp(size*(1.+pull*.65),1.,104.);
  brush=vec4(atan(-dir.y,dir.x)+pull,style.y,style.z,abs(style.w));
  brush.z*=smoothstep(45.,175.,-mv.z);
}`
export const brushFragment=`
varying vec4 brush;
uniform float intensity;
void main(){
  vec2 p=gl_PointCoord-.5;
  float r=length(p);
  vec3 color;
  float a;
  if(brush.w<.5){
    vec2 v=vec2(cos(brush.x),sin(brush.x));
    vec2 q=vec2(dot(p,v),dot(p,vec2(-v.y,v.x)));
    q.y+=.21*q.x*q.x;
    float bristle=.84+.16*sin(211.*q.y+4.*q.x);
    a=(1.-smoothstep(.17,.5,length(q*vec2(1.,5.5))))*bristle;
    color=mix(vec3(.14,.36,.87),vec3(.63,.9,1.),smoothstep(.0,.74,brush.y));
    if(brush.y>.78)color=vec3(1.,.69,.21)+.14*smoothstep(.8,1.,brush.y);
  }else{
    color=mix(vec3(.64,.84,1.),vec3(1.,.72,.19),brush.y);
    a=exp(-r*10.)*.68+1.-smoothstep(.018,.13,r);
    if(brush.w>1.5)a+=max(0.,1.-r*2.)*exp(-abs(p.x*p.y)*500.);
  }
  gl_FragColor=vec4(color,clamp(a*brush.z*intensity,0.,1.));
}`

export function makeStar(u,radius,moon){
  const core=new T.Mesh(new T.SphereGeometry(radius,48,32),new T.ShaderMaterial({
    uniforms:{...u,moon:{value:Number(moon)}},
    vertexShader:`
      varying vec3 n;
      void main(){
        n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      uniform sampler2D painting;
      uniform float clock,moon,intensity;
      void main(){
        vec2 q=vec2(n.x,-n.y);
        float angle=.08*sin(clock*.63)+length(q)*.14;
        q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
        vec2 uv=mix(vec2(424.,505.)+q*59.,vec2(1084.,162.)+q*97.,moon)/vec2(1200.,950.);
        vec3 tex=texture2D(painting,uv).rgb;
        vec3 c=pow(tex,vec3(1.48))*vec3(1.33,1.05,.91)+vec3(.24,.20,.07);
        c+=vec3(.38,.33,.17)*intensity*(1.-length(q))*(1.-moon*.69);
        gl_FragColor=vec4(c,1.);
      }`
  }))
  const glow=new T.Mesh(new T.PlaneGeometry(radius*6,radius*6),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;
      void main(){
        st=uv;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 st;
      uniform float clock,intensity;
      void main(){
        float r=length(st-.5);
        float a=exp(-r*r*19.)*(1.-smoothstep(.37,.5,r));
        gl_FragColor=vec4(1.,.73,.31,a*(.7+.08*sin(clock*2.))*intensity);
      }`
  }))
  core.add(glow)
  return core
}

export function makeSparks(scene,u){
  let seed=602
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const layoutScale=new T.Vector2(1,1)
  const targets=[]
  const paths=[]
  function stream(points,width,count,loop=false){
    const curve=new T.CatmullRomCurve3(points.map(world),loop)
    const length=curve.getLength()
    const path=curve.getSpacedPoints(384)
    const {normals,binormals}=curve.computeFrenetFrames(384,loop)
    const strokes=[]
    for(let i=0;i<count;i++){
      const angle=rand()*6.283
      const dist=(rand()+rand())*.42*width
      const dust=rand()<.14
      strokes.push({a:Math.cos(angle)*dist,b:Math.sin(angle)*dist,
        start:rand(), rate:(26+rand()*42)/length,
        size:dust?rand()*9+2:6+rand()**2*30,
        kind:dust?1:0,hue:rand(),alpha:(.19+rand()*.64)*(dust?1:.72)})
    }
    paths.push({path,normals,binormals,strokes,loop})
  }
  for(const [width,points] of ribbons)stream(points,width,1550)
  for(const [x,y,z,r] of stars){
    const star=makeStar(u,r*(1-z/1000),r===57)
    star.position.copy(world([x,y,z]))
    scene.add(star)
    targets.push(star)
    const ring=Array.from({length:48},(_,i)=>{
      const a=i*Math.PI/24
      return [x+Math.cos(a)*r*1.35,y+Math.sin(a)*r*1.31,z+Math.sin(a*2)*r*.26]
    })
    stream(ring,r*.57,Math.round(13*r),true)
  }
  const dust=Array.from({length:3250},()=>({
    x:rand()*930-465,y:rand()*455,z:rand()*890+5,k:rand(),speed:1+rand()*3
  }))
  const count=paths.reduce((n,p)=>n+p.strokes.length,0)+dust.length+900
  const pos=new Float32Array(count*3),dirs=new Float32Array(count*3),look=new Float32Array(count*4)
  const geometry=new T.BufferGeometry()
  for(const [name,buffer,stride] of [['position',pos,3],['tangent',dirs,3],['style',look,4]])
    geometry.setAttribute(name,new T.BufferAttribute(buffer,stride).setUsage(T.DynamicDrawUsage))
  const points=new T.Points(geometry,new T.ShaderMaterial({
    vertexShader:brushVertex,fragmentShader:brushFragment,uniforms:{...u,layoutScale:{value:layoutScale}},
    depthWrite:false,transparent:true,blending:T.AdditiveBlending
  }))
  points.frustumCulled=false
  scene.add(points)
  let index=0, burst=[]
  function add(x,y,z,dx,dy,dz,size,hue,alpha,kind){
    const i=index*3,j=index*4
    pos[i]=x;pos[i+1]=y;pos[i+2]=z
    dirs[i]=dx;dirs[i+1]=dy;dirs[i+2]=dz
    look[j]=size;look[j+1]=hue;look[j+2]=alpha;look[j+3]=kind
    index++
  }
  function emit(point,n){
    for(let i=0;i<n && burst.length<900;i++){
      burst.push({p:point.clone(),v:new T.Vector3().randomDirection().multiplyScalar(12+rand()*90),
        life:1,size:4+rand()*11,kind:rand()<.6?1:-.25})
    }
  }
  const point=new T.Vector3()
  function update(time,dt){
    index=0
    for(const {path,normals,binormals,strokes,loop} of paths){
      for(const s of strokes){
        const phase=(s.start+time*s.rate)%1
        const t=phase*384,k=Math.floor(t),a=path[k],b=path[k+1]
        const scale=1-a.z/1000
        const fade=loop?1:Math.min(1,phase*11,(1-phase)*8)
        point.lerpVectors(a,b,t-k)
        point.addScaledVector(normals[k],s.a*scale*fade)
        point.addScaledVector(binormals[k],s.b*scale*fade)
        const light=.8+.2*Math.sin(time*1.6+s.start*40)
        add(point.x,point.y,point.z,b.x-a.x,b.y-a.y,b.z-a.z,s.size*scale,s.hue,s.alpha*fade*light,s.kind)
      }
    }
    for(const d of dust){
      const y=(d.y+time*d.speed)%455-206
      const alpha=.53+.41*Math.sin(time*d.speed+d.x)
      const big=d.k>.975
      add(d.x+4*Math.sin(d.y+time*.27),y,d.z,1,0,0,(big?21:1.7+d.k*5)*(1-d.z*.00078),d.k,alpha,big?2:1)
    }
    burst=burst.filter(b=>b.life>0)
    for(const b of burst){
      b.p.addScaledVector(b.v,dt)
      b.v.applyAxisAngle(axis,dt*2.8)
      b.life-=dt*.83
      add(b.p.x,b.p.y,b.p.z,b.v.x,b.v.y,b.v.z,b.size,1,b.life,b.kind)
    }
    geometry.setDrawRange(0,index)
    for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true
  }
  const axis=new T.Vector3(0,0,1)
  function resize(width){
    const narrow=T.MathUtils.smoothstep(width,620,950)
    layoutScale.set(.73+.27*narrow,1.24-.24*narrow)
    targets.forEach((star,i)=>{
      star.position.copy(world(stars[i]))
      star.position.x*=layoutScale.x
      star.position.y*=layoutScale.y
      star.scale.setScalar(.85+.15*narrow)
    })
  }
  return {targets,update,emit,resize}
}
