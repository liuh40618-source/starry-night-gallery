import * as T from 'three'

// Coordinates follow the original painting, measured on a 1200 x 950 study.
export const stars = [
  [129,44,52],[279,34,27],[414,38,39],[496,64,32],[735,84,57],
  [286,167,41],[847,222,53],[390,311,28],[56,429,24],[159,454,34],
  [424,505,79],[1085,161,130]
]
export const streams = [
  [82, [-50,93, 50,229, 144,286, 279,274, 482,177, 612,171, 736,234, 750,326, 704,379, 624,385, 578,341, 576,308, 601,298, 614,323, 605,334]],
  [53, [-50,312, 94,351, 198,344, 320,301, 469,214, 605,212, 688,272, 686,335, 644,356, 614,341]],
  [76, [314,490, 386,401, 499,301, 525,292, 535,349, 574,419, 667,435, 819,381, 883,404, 892,458, 862,487, 810,484, 795,454, 814,436, 835,449, 827,463]],
  [39, [473,332, 481,407, 554,468, 629,476, 737,441, 805,410, 858,437, 851,471, 820,475, 808,460]],
  [65, [311,620, 512,586, 619,566, 744,525, 894,497, 1041,395, 1245,312]],
  [51, [885,52, 784,29, 615,77, 463,111, 324,96, 164,118]],
  [51, [751,123, 823,146, 913,226, 969,290, 1097,321, 1253,246]],
  [38, [6,591, 89,576, 172,618]]
]

export function makeSky() {
  const field = document.createElement('canvas')
  field.width = 1200
  field.height = 950
  const ctx = field.getContext('2d', {willReadFrequently:true})
  ctx.fillStyle = '#808000'
  ctx.fillRect(0,0,1200,950)
  function route(points, width, loop) {
    const curve = new T.CatmullRomCurve3(points,loop)
    const path = curve.getSpacedPoints(512)
    const length = curve.getLength()
    // Paint tangent vectors with soft edges, then smooth the field once at startup.
    for (let i=0; i<512; i++) {
      const p = path[i], next = path[i+1]
      const v = next.clone().sub(p).normalize()
      const r = width * (loop ? .71 : .94)
      const fill = ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
      const color = `${128 + 110*v.x},${128 + 110*v.y},0`
      fill.addColorStop(0, `rgba(${color},${Math.min(.85,length/(r*72))})`)
      fill.addColorStop(1, `rgba(${color},0)`)
      ctx.fillStyle = fill
      ctx.fillRect(p.x-r,p.y-r,r*2,r*2)
    }
  }
  for (const [width,coords] of streams) {
    const points = []
    for (let i=0; i<coords.length; i+=2) points.push(new T.Vector3(coords[i],coords[i+1],0))
    route(points,width,false)
  }
  for (const [x,y,r] of stars) {
    const ring = Array.from({length:48},(_,i)=>{
      const a = i*Math.PI/24
      return new T.Vector3(x+.79*r*Math.cos(a), y+.79*r*Math.sin(a),0)
    })
    route(ring, r*.86,true)
  }
  ctx.filter = 'blur(5px)'
  ctx.drawImage(field,0,0)
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'lighter'
  for (const [x,y,r] of stars) {
    const glow = ctx.createRadialGradient(x,y,0,x,y,r*1.75)
    glow.addColorStop(0,'#0000ff')
    glow.addColorStop(.22,'#0000c0')
    glow.addColorStop(.52,'#000046')
    glow.addColorStop(1,'#000000')
    ctx.fillStyle = glow
    ctx.fillRect(x-r*2,y-r*2,r*4,r*4)
  }
  const map = new T.CanvasTexture(field)
  map.flipY = false
  return map
}

const vertexShader = `
varying vec2 st;
void main(){
  st=vec2(uv.x,1.-uv.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

export const fragmentShader = `
varying vec2 st;
uniform sampler2D painting, field;
uniform float clock, intensity;
uniform float opacity;
#ifdef LANDSCAPE
uniform sampler2D tree;
uniform float foreground;
#endif
const vec2 size=vec2(1200.,950.);

vec3 flow(vec2 uv, vec2 velocity, float phase) {
  return texture2D(painting,uv-velocity*(fract(phase)-.5)).rgb;
}
void main(){
  vec2 p=st*vec2(1166.,922.)+vec2(14.,11.);
#ifdef LANDSCAPE
  vec2 outside=max(abs(p-vec2(600.,476.))-vec2(574.,452.),0.);
  vec2 edgeDist=abs(p-vec2(600.,476.))-vec2(574.,452.);
  float border=smoothstep(-46.,14.,max(edgeDist.x,edgeDist.y));
  float fade=foreground>.5?1.:1.-smoothstep(0.,210.,length(outside));
  if(fade<=.001)discard;
  vec2 nightUv=vec2(.5,.36)+vec2(.176,.14)*sin(p*vec2(.005,.006)+sin(p.yx*.012));
  vec3 night=texture2D(painting,nightUv).rgb;
  night=vec3(.017,.04,.11)+night*vec3(.36,.62,.94);
  p=clamp(p,vec2(26.,24.),vec2(1174.,928.));
  if(foreground>.5 && texture2D(tree,p/size).r<.5)discard;
#endif
  vec2 uv=p/size;
  vec3 f=texture2D(field,uv).rgb;
  vec2 velocity=(f.rg-vec2(128./255.))*48./size;
#ifdef LANDSCAPE
  if(foreground>.5)velocity=vec2(0.);
#endif
  float phase=clock*.38+uv.x*.35+.24*sin(uv.y*9.);
  float mixFlow=abs(fract(phase)*2.-1.);
  vec3 base=texture2D(painting,uv).rgb;
  vec3 c=mix(flow(uv,velocity,phase),flow(uv,velocity,phase+.5),mixFlow);
  c=mix(base,c,.76);
  float gold=smoothstep(-.04,.19,c.r-c.b)*smoothstep(.31,.75,c.r);
  float light=dot(c,vec3(.25,.62,.13));
  c=mix(vec3(light),c,1.32);
  c=pow(max(c,vec3(.0)),vec3(1.43,1.29,1.03))*vec3(.91,1.03,1.24);
  c+=vec3(.013,.027,.07);
  c+=gold*vec3(.36,.14,-.035);
  float shine=f.b*(.91+.15*sin(clock*1.9+p.x*.04+p.y*.03));
  c+=shine*vec3(.77,.51,.13)*intensity;
#ifdef LANDSCAPE
  if(foreground>.5)c+=vec3(.017,.024,.035);
  else{
    c=mix(c,night,border);
  }
  gl_FragColor=vec4(c,opacity*fade);
#else
  c*=1.-.41*smoothstep(.3,.73,length(st-.5));
  gl_FragColor=vec4(c,opacity);
#endif
}`

export function makePainting(uniforms) {
  return new T.Mesh(new T.PlaneGeometry(306,242), new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{...uniforms,opacity:{value:1}}
  }))
}
