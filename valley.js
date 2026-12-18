import * as T from 'three'
import {makeSky} from './sky'

const {sin,cos,abs,hypot}=Math
const smooth=T.MathUtils.smoothstep
export const pathX=z=>1.3*sin((z-22)*.33)*smooth(z,0,10)
export const riverX=z=>16+2*sin(z*.24)
export function height(x,z){
  const bank=abs(x-riverX(z))+7*smooth(abs(z),37,49)
  const slope=4.6*smooth(z,4,29)+3.6*smooth(-x,10,32)+3*smooth(-z,18,36)
    +smooth(hypot(x,z),36,66)*(8+4*sin(.19*x+.13*z))
  const hill=4.8*smooth(x,20,30)+.48*sin(z*.42+x*.3)*smooth(abs(x),7,24)
  const h=.25+.04*sin(x+z*.7)+slope+hill
  return T.MathUtils.lerp(-1.35,h,smooth(bank,3.3,6.7))
}
export function road(x,z){
  return Math.min(Math.max(abs(x-pathX(z)), -z-7,z-31),
    Math.max(abs(z-1),abs(x-2)-25),hypot(x,z+4)*.46,
    Math.max(abs(x-26),abs(z+5)-8),Math.max(abs(x+20),abs(z-9)-9))
}
export const onBridge=(x,z)=>x>10 && x<22.6 && abs(z-1)<1.46
export const floorAt=(x,z)=>onBridge(x,z)?Math.max(height(x,z),.39+.48*sin((x-10)*Math.PI/12.6)):Math.max(-.62,height(x,z))

export async function valley(scene){
  const loader=new T.TextureLoader()
  const base=import.meta.env.BASE_URL
  const [art,plate]=await Promise.all(['night','valley'].map(name=>loader.loadAsync(`${base}${name}.jpg`)))
  art.flipY=plate.flipY=false
  const uniforms={clock:{value:0},art:{value:art},plate:{value:plate},field:{value:makeSky()}}
  // Keep the sky centred on the viewer. The painted flow field drives two
  // overlapping cycles so that the brush strokes can move without a jump.
  const sky=new T.Mesh(new T.SphereGeometry(190,72,44),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:`uniform sampler2D art,plate,field;
      uniform float clock;
      varying vec3 ray;
      vec3 oil(vec2 uv){
        float tree=1.-smoothstep(.012,.035,abs(uv.x-.195)-.235*pow(uv.y,2.));
        float steeple=1.-smoothstep(.018,.048,abs(uv.x-.563));
        return mix(texture2D(art,uv).rgb,texture2D(plate,uv).rgb,
          max(tree,steeple*smoothstep(.59,.65,uv.y)));
      }
      void main(){
        vec3 d=normalize(ray);
        float a=atan(d.x,-d.z);
        float b=asin(clamp(d.y,-1.,1.));
        float x=.5+asin(sin(2.*a))/3.14159;
        float horizon=.746-b*(1.04+.31*smoothstep(.23,.7,abs(a)));
        vec2 uv=vec2(.026+.948*x,horizon);
        uv.y=max(uv.y,.023);
        uv.y=min(uv.y,.765);
        vec3 f=texture2D(field,uv).rgb;
        vec2 v=(f.rg-.502)*.045;
        float t=clock*.265+.25*uv.x+.13*cos(uv.y*13.);
        vec3 c=mix(oil(uv-v*(fract(t)-.5)),oil(uv-v*(fract(t+.5)-.5)),abs(2.*fract(t)-1.));
        float l=dot(c,vec3(.28,.57,.15));
        c=mix(vec3(l),c,1.48);
        c=pow(max(c,vec3(0.)),vec3(1.41,1.29,1.06))*vec3(.94,1.01,1.29);
        float gold=smoothstep(.05,.46,c.r-c.b);
        c+=vec3(.016,.029,.067)+gold*vec3(.32,.08,-.02);
        c+=f.b*vec3(.44,.22,.13)*(.9+.11*sin(clock*1.7+uv.x*21.));
        vec2 pole=vec2(.485,.33)+mat2(.38,.12,-.12,.38)*d.xz;
        vec3 high=texture2D(plate,pole+.012*sin(clock*.28+d.zx*15.)).rgb;
        float flank=smoothstep(.705,.864,abs(a));
        vec2 clouds=vec2(.505,.36)+vec2(.25,.211)*sin(vec2(4.*a+.41*sin(b*8.+clock*.08),6.*b+.48*cos(3.*a)));
        vec3 other=texture2D(plate,clouds).rgb*vec3(.59,.88,1.46);
        c=mix(c,other,flank);
        c=mix(c,high*vec3(.48,.8,1.28),1.-smoothstep(.018,.083,horizon));
        c=mix(vec3(.054,.119,.26),c,smoothstep(-.08,.108,b));
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.renderOrder=-100
  sky.frustumCulled=false
  scene.add(sky)
  const ground=new T.PlaneGeometry(152,152,344,344)
  const p=ground.attributes.position,uv=ground.attributes.uv
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i)
    p.setXYZ(i,x,height(x,z),z)
    uv.setXY(i,road(x,z),abs(x-riverX(z)))
  }
  const vertexShader=`varying vec3 wp;varying vec2 st;
    void main(){st=uv;wp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  scene.add(new T.Mesh(ground,new T.ShaderMaterial({
    uniforms,vertexShader,
    fragmentShader:`uniform sampler2D art;varying vec3 wp;varying vec2 st;
      float dab(vec2 p){return texture2D(art,vec2(.48,.34)+.26*sin(p+.45*sin(p.yx))).r;}
      void main(){
        vec2 p=wp.xz;
        float coarse=dab(.39*p);
        float fine=dab(p*vec2(1.,2.7));
        float t=coarse*.81+fine*.56;
        float path=1.-smoothstep(1.1,1.86,st.x+.6*coarse-.25);
        vec3 grass=mix(vec3(.016,.044,.09),vec3(.074,.27,.268),t);
        vec3 lane=mix(vec3(.102,.129,.253),vec3(.54,.64,.81),t*.82);
        vec3 c=mix(grass,lane,path);
        c+=vec3(.81,.48,.097)*exp(-length(p-vec2(-2.98,16.5))*.87)*(.4+t);
        c+=vec3(.82,.51,.11)*exp(-length(p-vec2(2.,7.8))*.8)*(.4+t);
        gl_FragColor=vec4(mix(c,vec3(.05,.115,.25),smoothstep(18.,55.,length(wp-cameraPosition))),1.);
      }`
  })))
  const water=new T.PlaneGeometry(16,110,1,120)
  const w=water.attributes.position
  for(let i=0;i<w.count;i++){
    const z=-w.getY(i)
    w.setXYZ(i,riverX(z)+w.getX(i),-.51,z)
  }
  scene.add(new T.Mesh(water,new T.ShaderMaterial({
    vertexShader,uniforms,
    fragmentShader:`varying vec3 wp;uniform sampler2D art;uniform float clock;
      void main(){
        vec3 d=normalize(wp-cameraPosition);
        vec2 q=wp.xz;
        float t=clock*.43;
        float r=sin(q.y*18.+t*3.+3.*sin(2.7*q.x+t)+sin(4.*q.y+q.x));
        vec2 uv=.43+.31*sin(d.xz*3.+.091*r+.12*sin(q.y*8.-t));
        vec3 c=texture2D(art,uv).rgb*vec3(.42,.71,1.17);
        float streak=pow(max(dot(normalize(d.xz),normalize(vec2(.69,-1.))),0.),26.);
        c+=vec3(.86,.59,.18)*streak*smoothstep(.6,1.,r)*smoothstep(.15,.89,sin(q.x*5.+q.y+t));
        gl_FragColor=vec4(c,1.);
      }`
  })))
  return uniforms
}
