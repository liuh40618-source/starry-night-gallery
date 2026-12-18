import * as T from 'three'
import {createElement,Map as MapIcon,Camera,Maximize,Minimize,Volume2,VolumeX,Feather,Footprints,ChevronUp,X,MapPin,Pause,ArrowDownToLine,ArrowLeft} from 'lucide'
import {createOpening} from './opening'
import {makePainting} from './sky'
import {valley,floorAt,road,riverX} from './valley'
import {village,houses} from './village'
import {meadow} from './meadow'

const $=id=>document.getElementById(id)
const {sin,cos,PI,hypot}=Math
const clamp=T.MathUtils.clamp
const canvas=$('sky'),stick=$('stick'),atlas=$('atlas')
const scene=new T.Scene(),eye=new T.PerspectiveCamera(64,1,.045,260)
let seed=315
const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
let renderer,world,u,opening,veil,last=0,stage='gallery',reveal=0
function notify(text){
  $('message').hidden=false
  $('message').textContent=text
  setTimeout(()=>$('message').hidden=true,3600)
}
function icon(id,symbol,title,active){
  const btn=$(id)
  btn.replaceChildren(createElement(symbol))
  btn.setAttribute('aria-label',title)
  if(id!=='close')btn.dataset.tip=title
  if(active!==undefined)btn.setAttribute('aria-pressed',String(active))
}
const locations=[
  ['星光小径',0,22,0,.155],['钟楼广场',-1,0,.08,.33],
  ['月光桥',16,1,.025,.14],['风车山丘',25,3,.19,.39],['向日葵田',-20,18,1.04,.06]
]
let yaw,pitch,flying=false,auto=false,stride=0,bob=0,zoom=1,drag,stickId
const pos=new T.Vector3(),axis=new T.Vector2(),keys=new Set()
const probe=new T.Sphere(new T.Vector3(),.4)
const down=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
function walk(value){
  auto=value
  icon('walk',auto?Pause:Footprints,auto?'停止前行':'持续前行',auto)
}
function fly(value){
  flying=value
  pitch=value?-.34:.12
  icon('fly',value?ArrowDownToLine:Feather,value?'降落':'飞翔',value)
}
function visit([name,x,z,heading,tilt]){
  walk(false)
  fly(false)
  yaw=heading
  pitch=tilt
  pos.set(x,floorAt(x,z)+1.68,z)
  $('place').textContent=name
  zoom=1
  resize()
}
function enter(){
  stage='reveal'
  reveal=0
  stride=bob=0
  resetInput()
  visit(locations[0])
  move(0)
  veil.visible=true
  veil.material.uniforms.opacity.value=1
  canvas.focus()
}
function leave(){
  if(stage!=='world')return
  resetInput()
  stage='gallery'
  document.body.classList.add('gallery')
  canvas.setAttribute('aria-label','星空——梵高 3D 展厅')
  opening.restore()
  canvas.focus()
}
icon('back',ArrowLeft,'返回展厅')
$('back').onclick=leave
function resize(){
  eye.aspect=innerWidth/innerHeight
  eye.fov=(eye.aspect<.9?81:64)/zoom
  eye.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2200000/innerWidth/innerHeight)))
  renderer.setSize(innerWidth,innerHeight,false)
  u.screen.value=canvas.height
  opening.resize()
  // Match the last frame of the gallery zoom in the first-person camera.
  veil.scale.setScalar(2*Math.tan(T.MathUtils.degToRad(eye.fov/2))/Math.min(306/eye.aspect,242))
}
function resetInput(){
  keys.clear()
  drag=null
  stickId=null
  axis.set(0,0)
  stick.firstElementChild.style.transform=''
  if(auto)walk(false)
}
function move(dt){
  const held=key=>Number(keys.has(key))
  yaw+=(held('ArrowRight')-held('ArrowLeft'))*dt*1.8
  pitch=clamp(pitch+(held('ArrowUp')-held('ArrowDown'))*dt*1.16,-1.39,1.46)
  const f=held('KeyW')-held('KeyS')-axis.y+Number(auto)
  const r=held('KeyD')-held('KeyA')+axis.x
  const speed=(flying?8.1:held('ShiftLeft')||held('ShiftRight')?6.1:3.45)
  const dist=speed*dt/Math.max(1,hypot(f,r))
  const x=pos.x,z=pos.z
  // Short steps prevent walking through the narrow railings at low frame rates.
  const steps=Math.ceil(speed*dt/.15)
  for(let i=0;i<steps&&(f||r);i++){
    pos.x=clamp(pos.x+(f*sin(yaw)+r*cos(yaw))*dist/steps,-32,32)
    pos.z=clamp(pos.z+(r*sin(yaw)-f*cos(yaw))*dist/steps,-32,32)
    probe.center.copy(pos)
    probe.center.y-=.96
    for(let pass=0;pass<3;pass++){
      const hit=world.collision.sphereIntersect(probe)
      if(!hit)break
      probe.center.addScaledVector(hit.normal,hit.depth)
    }
    pos.x=probe.center.x
    pos.z=probe.center.z
  }
  let floor=floorAt(pos.x,pos.z)
  if(!flying && pos.y>floor+2){
    down.origin.set(pos.x,pos.y, pos.z)
    const hit=world.collision.rayIntersect(down)
    if(hit)floor=Math.max(floor,hit.position.y)
  }
  const target=flying?23:floor+1.68
  pos.y=T.MathUtils.damp(pos.y,target,flying||pos.y>target+1?2.2:14,dt)
  const distance=hypot(pos.x-x,pos.z-z)
  if(auto&&dt>.01&&distance<.001)walk(false)
  stride+=distance*2.65
  bob=T.MathUtils.damp(bob,!flying&&distance>.001?.028:0,10,dt)
  eye.position.copy(pos)
  eye.position.y+=bob*sin(stride*2)
  eye.rotation.set(pitch,-yaw,0,'YXZ')
  const nearest=locations.reduce((best,spot)=>hypot(pos.x-spot[1],pos.z-spot[2])<
    hypot(pos.x-best[1],pos.z-best[2])?spot:best)
  const name=flying?'云上星河':nearest[0]
  if($('place').textContent!==name)$('place').textContent=name
}
function compass(){
  const c=$('bearing').getContext('2d')
  c.clearRect(0,0,660,100)
  c.fillStyle='#fff0bd'
  c.font='bold 26px Georgia'
  c.textAlign='center'
  c.shadowBlur=4
  c.shadowColor='#041125'
  for(let i=-16;i<=16;i++){
    const dir=Math.round(yaw*36/PI)+i
    const x=330+(dir-yaw*36/PI)*21
    c.globalAlpha=clamp((330-Math.abs(x-330))/120,0,1)
    if(dir%9===0)c.fillText(['N','NE','E','SE','S','SW','W','NW'][(dir/9%8+8)%8],x,34)
    c.fillRect(x-1,46,2,dir%9===0?18:dir%3===0?13:6)
  }
  c.globalAlpha=1
  c.fillStyle='#ffcf65'
  c.beginPath()
  c.moveTo(330,56);c.lineTo(340,83);c.lineTo(330,78);c.lineTo(320,83);c.fill()
}
function drawMap(){
  const c=$('paper').getContext('2d')
  c.setTransform(10,0,0,10,420,420)
  for(let x=-42;x<42;x+=.5)for(let z=-42;z<42;z+=.5){
    c.fillStyle=road(x,z)<1.6?'#927552':Math.abs(x-riverX(z))<4?'#2e68ad':
      ['#102441','#182e50','#224064','#324f78'][clamp(Math.floor(floorAt(x,z)*.66),0,3)]
    c.fillRect(x,z,.5,.5)
  }
  for(const [x,z,w,,d,a] of houses){
    c.save();c.translate(x,z);c.rotate(a)
    c.fillStyle='#c49457';c.fillRect(-w/2,-d/2,w,d)
    c.fillStyle='#805348';c.fillRect(0,-d/2,w/2,d);c.restore()
  }
  for(const [[,x,z],[labelX,labelZ]] of labels){
    c.strokeStyle='#f5db99'
    c.lineWidth=.22
    c.beginPath();c.moveTo(x,z);c.lineTo(labelX,labelZ);c.stroke()
    c.beginPath();c.arc(x,z,.65,0,2*PI);c.fillStyle='#ffeac2';c.fill()
  }
  c.save()
  c.translate(pos.x,pos.z);c.rotate(yaw)
  c.beginPath();c.moveTo(0,-3);c.lineTo(1.6,1.7);c.lineTo(0,1.1);c.lineTo(-1.6,1.7)
  c.fillStyle='#fff5ba';c.shadowBlur=12;c.shadowColor='#ffdd56';c.fill()
  c.restore()
}
const labelPositions=[[0,33],[-7,-9],[13,15],[27,-8],[-27,9]]
const labels=locations.map((spot,i)=>[spot,labelPositions[i]])
for(const [spot,[x,z]] of labels){
  const el=document.createElement('button')
  el.append(createElement(MapPin),spot[0])
  el.style.left=`${50+x*100/84}%`
  el.style.top=`${50+z*100/84}%`
  el.onclick=()=>{atlas.close();visit(spot)}
  $('chart').append(el)
}
icon('map',MapIcon,'世界地图')
icon('close',X,'关闭地图')
$('map').onclick=()=>{resetInput();drawMap();atlas.showModal()}
$('close').onclick=()=>atlas.close()
atlas.onclick=e=>{
  const rect=atlas.getBoundingClientRect()
  if(e.target===atlas&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))atlas.close()
}
$('walk').onclick=()=>walk(!auto)
$('fly').onclick=()=>fly(!flying)
for(let i=0;i<4;i++){
  const arrow=createElement(ChevronUp)
  arrow.style.transform=`rotate(${90*i}deg)`
  stick.append(arrow)
}
function steer(e){
  if(e.pointerId!==stickId)return
  const rect=stick.getBoundingClientRect()
  axis.set(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)
  axis.divideScalar(rect.width*.31).clampLength(0,1)
  stick.firstElementChild.style.transform=`translate(${axis.x*36}px,${axis.y*36}px)`
}
stick.onpointerdown=e=>{
  if(auto)walk(false)
  stick.setPointerCapture(e.pointerId)
  stickId=e.pointerId
  steer(e)
}
stick.onpointermove=steer
stick.onlostpointercapture=e=>{
  if(e.pointerId!==stickId)return
  stickId=null
  axis.set(0,0)
  stick.firstElementChild.style.transform=''
}
canvas.onpointerdown=e=>{
  if(stage!=='world'||drag)return
  canvas.focus()
  canvas.setPointerCapture(e.pointerId)
  drag=e
}
canvas.onpointermove=e=>{
  if(e.pointerId!==drag?.pointerId)return
  const scale=2.35/Math.max(420,innerHeight)/zoom
  yaw-=(e.clientX-drag.clientX)*scale
  pitch=clamp(pitch+(e.clientY-drag.clientY)*scale,-1.39,1.46)
  drag=e
}
canvas.onlostpointercapture=()=>drag=null
canvas.onwheel=e=>{
  if(stage!=='world')return
  zoom=clamp(zoom-e.deltaY*.001,.9,2.2)
  resize()
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||stage!=='world')return
  if(e.code==='KeyM'&&!e.repeat){atlas.open?atlas.close():$('map').click();return}
  if(atlas.open)return
  if(e.code==='Space'&&e.target.tagName==='BUTTON')return
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)fly(!flying)}
  if(e.code==='KeyR')visit(locations[0])
  if(e.code==='Escape'){resetInput();return}
  if(['KeyW','KeyS','KeyA','KeyD'].includes(e.code)&&auto)walk(false)
  keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',resetInput)
icon('full',Maximize,'全屏')
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notify('当前浏览器不支持全屏')}
}
document.onfullscreenchange=()=>icon('full',document.fullscreenElement?Minimize:Maximize,document.fullscreenElement?'退出全屏':'全屏')
icon('shot',Camera,'保存画面')
$('hallShot').onclick=$('shot').onclick=()=>{
  if(!world)return
  render()
  canvas.toBlob(blob=>{
    if(!blob)return notify('画面保存失败')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=`星空——梵高-${Date.now()}.png`
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })
}
let audio,melody
icon('sound',VolumeX,'开启音乐')
$('sound').onclick=()=>{
  if(audio){
    clearInterval(melody)
    audio.close()
    audio=null
    icon('sound',VolumeX,'开启音乐')
    return
  }
  audio=new AudioContext()
  icon('sound',Volume2,'关闭音乐')
  let beat=0
  function note(freq,volume){
    const voice=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
    voice.frequency.value=freq
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.14)
    gain.gain.exponentialRampToValueAtTime(.0001,t+4.6)
    voice.connect(gain).connect(audio.destination)
    voice.start()
    voice.stop(t+5)
  }
  function play(){
    note([294,440,587,659,494,440,370,294,247,370,494,440,587,440,370,330][beat],.063)
    if(beat%4===0)note([147,110,123.5,98][beat/4],.082)
    beat=(beat+1)%16
  }
  play()
  melody=setInterval(play,1180)
}
function render(){
  if(stage==='gallery')opening.render(renderer)
  else renderer.render(scene,eye)
}
function frame(now){
  const dt=Math.min(.08,(now-last)/1000)
  last=now
  if(stage==='gallery')opening.update(now,dt)
  else{
    if(stage==='reveal'){
      reveal=Math.min(1,reveal+dt/.95)
      veil.material.uniforms.opacity.value=1-T.MathUtils.smootherstep(reveal,0,1)
      if(reveal===1){
        stage='world'
        veil.visible=false
        canvas.setAttribute('aria-label','星空——梵高第一人称世界')
        document.body.classList.remove('gallery','crossing')
      }
    }else if(!atlas.open)move(dt)
    world.update(u.clock.value+=dt)
    compass()
  }
  render()
  requestAnimationFrame(frame)
}
async function start(){
  renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  u=await valley(scene)
  u.screen={value:innerHeight}
  world=village(scene,u,random)
  meadow(scene,u,random)
  opening=createOpening(canvas,u,icon,notify,enter)
  veil=makePainting(opening.uniforms)
  veil.position.z=-1
  veil.material.transparent=true
  veil.material.depthTest=veil.material.depthWrite=false
  veil.renderOrder=100
  veil.visible=false
  eye.add(veil)
  scene.add(eye)
  resize()
  window.addEventListener('resize',resize)
  requestAnimationFrame(frame)
}
start().catch(error=>{
  console.error(error)
  $('message').textContent='画面加载失败，请开启图形加速后刷新页面'
  $('message').hidden=false
})
