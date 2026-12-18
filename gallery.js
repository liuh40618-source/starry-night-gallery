import * as T from 'three'
import {makePainting} from './sky'

const floorY=-213
const surfaceVertex=`
varying vec2 st;
varying vec3 world;
void main(){
  st=uv;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const wallShader=`
varying vec2 st;
varying vec3 world;
uniform sampler2D painting;
uniform float clock,side;
void main(){
  vec2 p=st;
  p.x+=.018*sin(clock*.17+p.y*8.);
  vec2 uv=vec2(.27+p.x*.66,.59-p.y*.54);
  vec3 paint=texture2D(painting,uv).rgb;
  float grain=dot(paint,vec3(.37,.48,.15));
  vec3 c=vec3(.009,.023,.077)+vec3(.057,.139,.31)*grain;
  c+=vec3(.01,.06,.17)*exp(-.000014*dot(world.xy,world.xy));
  c+=vec3(.07,.09,.16)*exp(-abs(world.y+210.)/32.);
  if(side>.5){
    float rib=abs(fract(world.z/18.)-.5);
    c*=.6+.28*smoothstep(0.,.45,rib);
    c+=vec3(.05,.109,.18)*smoothstep(.4,.5,rib);
  }
  if(side<.5){
    float edge=max(abs(world.x)-157.,abs(world.y-2.)-126.);
    c*=.38+.62*smoothstep(0.,23.,edge);
    float lamp=exp(-pow(abs(world.x)/max(6.,(260.-world.y)*.8),2.));
    c+=vec3(.32,.25,.14)*lamp*exp(-abs(world.y-200.)/92.);
  }
  gl_FragColor=vec4(c,1.);
}`
const floorShader=`
varying vec3 world;
uniform vec2 resolution;
uniform sampler2D reflection,painting;
void main(){
  vec2 uv=gl_FragCoord.xy/resolution;
  uv.y=1.-uv.y;
  vec2 p=world.xz;
  vec3 pigment=texture2D(painting,.3+.21*sin(p*vec2(.003,.009))).rgb;
  uv+=vec2(.003,.016)*(pigment.rg-.42);
  vec3 reflected=vec3(0.);
  for(int i=-3;i<=3;i++){
    reflected+=texture2D(reflection,uv+vec2(.0006,.004)*float(i)).rgb/7.;
  }
  vec3 c=vec3(.018,.04,.088)+pigment*vec3(.052,.066,.105);
  c+=reflected*vec3(.47,.48,.53);
  vec2 joint=abs(fract(p/148.+vec2(.5,0.))-.5);
  vec2 line=smoothstep(vec2(0.),fwidth(p/148.)*.87,joint);
  c*=.83+.17*min(line.x,line.y);
  gl_FragColor=vec4(c,1.);
}`

export function buildGallery(scene,u){
  const mirror=new T.WebGLRenderTarget(640,360)
  const reflectedLens=new T.PerspectiveCamera()
  const aim=new T.Vector3()
  function surface(w,h,x,y,z,ry,rx,shader,extras){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
      uniforms:{...u,...extras},vertexShader:surfaceVertex,fragmentShader:shader
    }))
    mesh.position.set(x,y,z)
    mesh.rotation.set(rx,ry,0)
    scene.add(mesh)
    return mesh
  }
  function box(w,h,d,x,y,z,color){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}))
    mesh.position.set(x,y,z)
    scene.add(mesh)
  }
  surface(942,470,0,22,-1,0,0,wallShader,{side:{value:0}})
  for(const s of [-1,1]){
    surface(1700,470,s*470,22,848,-s*Math.PI/2,0,wallShader,{side:{value:1}})
    box(3,470,3,469*s,22,0,0x405881)
    box(3,1.4,1700,468*s,-210,848,0x769aca)
    box(3,1,1700,468*s,255,848,0x405881)
    for(let i=1;i<=7;i++)box(4,466,4,469*s,21,i*216,0x223e63)
  }
  surface(942,1700,0,256,848,0,Math.PI/2,wallShader,{side:{value:2}})
  const floor=surface(942,1700,0,floorY,848,0,-Math.PI/2,floorShader,{reflection:{value:mirror.texture}})
  box(940,4,3,0,-210,0,0x273553)
  box(936,.9,3,0,-207,0,0x967f60)
  box(936,2,3,0,254,0,0x38496a)
  // Stepped moulding gives the gilded frame a bevel at oblique angles.
  for(const [width,depth,color] of [
    [336,6,0x382419],[334,8,0xbd8547],[332,10,0xffdd89],[329,11,0xb97c39],
    [326,12,0x895324],[321,13,0x402512],[318,14,0x96602d],[316,15,0xf8c975],
    [313,16,0x815328],[310,17,0x402a16],[308,18,0xf7db8b]
  ])box(width,width-64,depth,0,2,depth/2,color)
  const art=makePainting(u)
  art.position.set(0,2,18.5)
  scene.add(art)

  function render(renderer,lens){
    const {x,y,z}=lens.position
    lens.getWorldDirection(aim).add(lens.position)
    aim.y=2*floorY-aim.y
    reflectedLens.position.set(x,2*floorY-y,z)
    reflectedLens.lookAt(aim)
    reflectedLens.projectionMatrix.copy(lens.projectionMatrix)
    reflectedLens.projectionMatrixInverse.copy(lens.projectionMatrixInverse)
    floor.visible=false
    renderer.setRenderTarget(mirror)
    renderer.render(scene,reflectedLens)
    renderer.setRenderTarget(null)
    floor.visible=true
    renderer.render(scene,lens)
  }
  return {render,art}
}
