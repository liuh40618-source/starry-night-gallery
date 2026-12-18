import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {Orbit,Square,Scan,Camera,SlidersHorizontal,Pause,Play,X} from 'lucide'
import {buildGallery} from './gallery'
import {makeSparks} from './sparks'
import {createHands} from './hands'

const $=id=>document.getElementById(id)
const home=new T.Vector3(0,0,1000),center=new T.Vector3(0,0,160)
const boundsMin=new T.Vector3(-421,-161,250),boundsMax=new T.Vector3(421,204,1240)

export function createOpening(canvas,shared,icon,notify,enter){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(38,1,.6,4800)
  scene.background=new T.Color(0x08132c)
  lens.position.copy(home)
  const controls=new OrbitControls(lens,canvas)
  controls.target.copy(center)
  Object.assign(controls,{
    enablePan:false,enableDamping:true,dampingFactor:.115,rotateSpeed:.32,
    minDistance:300,maxDistance:1020,minAzimuthAngle:-.385,maxAzimuthAngle:.385,
    minPolarAngle:Math.PI/2-.17,maxPolarAngle:Math.PI/2+.155
  })
  controls.update()
  const u={painting:shared.art,field:shared.field,clock:{value:0},wind:{value:new T.Vector3()},
    resolution:{value:new T.Vector2()},intensity:{value:1}}
  const hall=buildGallery(scene,u),sparks=makeSparks(scene,u)
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  const targets=[...sparks.targets,hall.art]
  let active=true,paused=false,touring=false,armed=false,flight,press,travel=0,height
  const interactive=()=>active && controls.enabled
  function resize(){
    lens.aspect=innerWidth/innerHeight
    height=T.MathUtils.clamp(1200/lens.aspect,600,Math.max(910,630/lens.aspect))
    lens.fov=T.MathUtils.radToDeg(2*Math.atan(height/2000))
    lens.updateProjectionMatrix()
    sparks.resize(height*lens.aspect)
    u.resolution.value.set(canvas.width,canvas.height)
  }
  function tour(value){
    touring=value
    const label=touring?'停止漫游':'自动漫游'
    icon('tour',touring?Square:Orbit,label)
    $('tour').removeAttribute('data-tip')
    $('tour').append(label)
  }
  function pause(value){
    paused=value
    icon('play',paused?Play:Pause,paused?'继续播放':'暂停')
  }
  function panel(open){
    $('panel').hidden=!open
    $('settings').setAttribute('aria-expanded',String(open))
  }
  function interrupt(){
    flight=null
    if(touring)tour(false)
  }
  function fly(position,target,through=false){
    interrupt()
    flight={from:lens.position.clone(),aim:controls.target.clone(),position,target,t:0,through}
  }
  function cross(){
    if(!interactive())return
    controls.enabled=false
    press=null
    armed=false
    document.body.classList.remove('armed')
    document.body.classList.add('crossing')
    panel(false)
    pause(false)
    hands.setSuspended(true)
    fly(new T.Vector3(),hall.art.position,true)
  }
  function onPose(pose){
    if(!interactive())return
    if(pose.enter)return cross()
    if(pose.armed && !armed){
      fly(new T.Vector3(0,2,775),center)
      sparks.emit(hall.art.position,170)
    }
    if(!pose.armed && armed)fly(home,center)
    armed=!!pose.armed
    document.body.classList.toggle('armed',armed)
  }
  const hands=createHands(onPose,value=>{$('gestures').checked=value},notify)
  $('gestures').onchange=e=>hands.setEnabled(e.target.checked)
  hands.init()
  function restore(){
    interrupt()
    lens.position.copy(home)
    controls.target.copy(center)
    controls.enabled=true
    controls.update()
    active=true
    hands.setSuspended(false)
  }
  controls.addEventListener('start',interrupt)
  controls.addEventListener('change',()=>{
    $('zoom').value=100*(controls.maxDistance-controls.getDistance())/(controls.maxDistance-controls.minDistance)
  })
  tour(false)
  pause(false)
  icon('reset',Scan,'视角复位')
  icon('hallShot',Camera,'保存画面')
  icon('settings',SlidersHorizontal,'光影设置')
  icon('closePanel',X,'关闭设置')
  $('tour').onclick=()=>{
    flight=null
    tour(!touring)
    if(touring)pause(false)
  }
  $('reset').onclick=()=>fly(home,center)
  $('play').onclick=()=>pause(!paused)
  $('settings').onclick=()=>panel($('panel').hidden)
  $('closePanel').onclick=()=>panel(false)
  $('light').oninput=e=>u.intensity.value=Number(e.target.value)
  $('zoom').oninput=e=>{
    interrupt()
    const distance=T.MathUtils.lerp(controls.maxDistance,controls.minDistance,Number(e.target.value)/100)
    lens.position.sub(controls.target).setLength(distance).add(controls.target)
    controls.update()
  }
  window.addEventListener('pointerdown',e=>{
    if(interactive()&&!e.target.closest('footer'))panel(false)
  })
  window.addEventListener('keydown',e=>{
    if(!interactive())return
    if(e.key==='Escape'){
      if(!$('panel').hidden)panel(false)
      else if($('gestures').checked)hands.setEnabled(false)
    }
    if(e.key==='Enter'&&(e.target===canvas||e.target===document.body))cross()
  })
  function pick(e){
    pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    ray.setFromCamera(pointer,lens)
    return ray.intersectObjects(targets,false)[0]
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!interactive())return
    press=e.isPrimary&&e.button===0?e:null
  })
  canvas.addEventListener('pointermove',e=>{
    if(!interactive())return
    const hit=pick(e)
    canvas.style.cursor=e.buttons?'grabbing':hit?'pointer':'grab'
    if(paused||e.buttons)return
    u.wind.value.set(pointer.x,pointer.y,1)
    sparks.emit(ray.ray.at(465,new T.Vector3()),5)
  })
  canvas.addEventListener('pointercancel',()=>press=null)
  canvas.addEventListener('pointerup',e=>{
    const start=press
    press=null
    if(!interactive()||!start||start.pointerId!==e.pointerId||
      Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)>6)return
    const hit=pick(e)
    if(!paused)sparks.emit(hit?.point||ray.ray.at(440,new T.Vector3()),120)
    if(!hit)return
    if(hit.object===hall.art)return cross()
    const p=hit.object.position
    fly(new T.Vector3(p.x*.72,p.y*.72,p.z+334),p.clone())
  })
  function update(now,dt){
    hands.update(now)
    const speed=$('speed').valueAsNumber
    if(!paused){
      u.clock.value+=dt*speed
      u.wind.value.z*=Math.exp(-dt*2.6)
      sparks.update(u.clock.value,dt)
    }
    if(flight){
      const f=flight
      f.t=Math.min(1,f.t+dt/(f.through?1.55:1.2))
      const k=T.MathUtils.smootherstep(f.t,0,1)
      if(f.through){
        const cover=Math.min(306/lens.aspect,242)
        f.position.copy(hall.art.position)
        f.position.z+=cover*1000/height
      }
      lens.position.lerpVectors(f.from,f.position,k)
      controls.target.lerpVectors(f.aim,f.target,k)
      if(f.t===1)flight=null
      if(f.through){
        lens.lookAt(controls.target)
        if(f.t===1){
          active=false
          canvas.style.cursor=''
          enter()
        }
        return
      }
    }else if(touring&&!paused){
      travel+=dt*.25*speed
      const ease=1-Math.exp(-dt*1.5)
      lens.position.lerp(new T.Vector3(222*Math.sin(travel),65*Math.sin(travel*1.6),846+148*Math.cos(travel*.84)),ease)
      controls.target.lerp(center,ease)
    }
    controls.update()
    lens.position.clamp(boundsMin,boundsMax)
    lens.lookAt(controls.target)
  }
  return {resize,update,restore,render:renderer=>hall.render(renderer,lens),uniforms:u}
}
