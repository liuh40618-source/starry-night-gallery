// Require stable poses in order, and never carry an armed fist across a dropout.
export function gestureDetector(){
  let pose='', since=0, lastSeen=-Infinity, armedUntil=-Infinity
  let history=[], lockedUntil=0, centered=true
  return (result,now)=>{
    const points=result.landmarks[0]
    const label=result.gestures[0]?.[0]
    if(now-lastSeen>450){
      pose=''
      armedUntil=-Infinity
      history=[]
      centered=true
    }
    if(!points)return {armed:now<armedUntil}
    lastSeen=now
    const next=label?.score>=.52?label.categoryName:''
    if(next!==pose){pose=next;since=now;history=[]}
    if(pose==='Closed_Fist' && now-since>=180)armedUntil=now+1800
    if(pose!=='Open_Palm' || now-since<105)return {armed:now<armedUntil}
    const enter=now<armedUntil
    armedUntil=-Infinity
    const palm=[0,5,9,13,17]
    const x=1-palm.reduce((s,i)=>s+points[i].x,0)/5
    const y=palm.reduce((s,i)=>s+points[i].y,0)/5
    history=history.filter(p=>now-p.t<550)
    const origin=history[0]
    history.push({x,y,t:now})
    let swipe=0
    if(!centered && now>lockedUntil && Math.abs(x-.5)<.14)centered=true
    if(centered && origin && now>lockedUntil){
      const dx=x-origin.x
      if(Math.abs(dx)>.205 && Math.abs(dx)>1.5*Math.abs(y-origin.y)){
        swipe=Math.sign(dx)
        centered=false
        history=[]
        lockedUntil=now+1250
      }
    }
    return {x,y,enter,swipe,open:true}
  }
}

export function createHands(onPose,onState,notify){
  const video=document.createElement('video')
  video.muted=video.playsInline=true
  let job=0,stream,engine,detect,last=0,frame=-1,starting=false
  let enabled=localStorage.getItem('gestures')!=='off'
  let permission,attempted=false,wasActive=false,suspended=false
  function release(){
    job++
    starting=false
    stream?.getTracks().forEach(track=>track.stop())
    stream=null
    video.srcObject=null
    engine?.close()
    engine=null
    onPose({})
    onState(false)
  }
  function fail(error){
    wasActive=false
    release()
    const reason={
      NotAllowedError:'未获得摄像头权限，可用鼠标或触屏继续体验',
      NotFoundError:'未找到摄像头，可用鼠标或触屏继续体验',
      NotReadableError:'摄像头正被占用，请在设置中重试'
    }
    notify(reason[error.name] || '手势识别暂不可用，可用鼠标或触屏继续体验')
  }
  async function start(){
    if(suspended || !enabled || document.hidden || stream || starting)return
    if(!navigator.mediaDevices?.getUserMedia || permission?.state==='denied'){
      onState(false)
      return
    }
    const id=++job
    starting=true
    attempted=true
    try{
      const media=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false
      })
      if(id!==job)return media.getTracks().forEach(t=>t.stop())
      stream=media
      wasActive=true
      media.getVideoTracks()[0].onended=()=>{
        if(id===job){wasActive=false;release();notify('摄像头已断开')}
      }
      onState(true)
      video.srcObject=media
      await video.play()
      const {FilesetResolver,GestureRecognizer}=await import('@mediapipe/tasks-vision')
      if(id!==job)return
      const files=await FilesetResolver.forVisionTasks(import.meta.env.BASE_URL+'wasm')
      if(id!==job)return
      const model=await GestureRecognizer.createFromOptions(files,{
        baseOptions:{modelAssetPath:import.meta.env.BASE_URL+'gesture.task',delegate:'CPU'},
        runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.45,
        minTrackingConfidence:.45,minHandPresenceConfidence:.45
      })
      if(id!==job)return model.close()
      engine=model
      detect=gestureDetector()
      frame=-1
      starting=false
    }catch(error){if(id===job)fail(error)}
  }
  function update(now){
    if(!engine || video.readyState<2 || frame===video.currentTime || now-last<56)return
    last=now
    frame=video.currentTime
    try{
      onPose(detect(engine.recognizeForVideo(video,now),now))
    }catch(error){fail(error)}
  }
  async function init(){
    try{
      permission=await navigator.permissions.query({name:'camera'})
      permission.onchange=()=>{
        if(permission.state==='granted')start()
        else{
          if(permission.state==='denied')wasActive=false
          release()
        }
      }
    }catch{ /* Some browsers only expose permission through getUserMedia. */ }
    start()
  }
  function setEnabled(value){
    enabled=value
    localStorage.setItem('gestures',value?'on':'off')
    if(!value)release()
    else if(permission?.state==='denied')fail(new DOMException('Denied','NotAllowedError'))
    else start()
  }
  function resume(){
    if(!attempted || wasActive || permission?.state==='granted')start()
  }
  window.addEventListener('pagehide',release)
  window.addEventListener('pageshow',event=>{if(event.persisted)resume()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)release()
    else resume()
  })
  function setSuspended(value){
    suspended=value
    if(value)release()
    else resume()
  }
  return {init,update,setEnabled,setSuspended}
}
