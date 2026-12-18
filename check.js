import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.text()==='INFO: Created TensorFlow Lite XNNPACK delegate for CPU.')return
    if(m.type()==='error')errors.push(m.text())
  })
  await page.addInitScript(sources=>{
    window.hand='palm'
    window.requests=0
    const camera=location.search==='?gesture'
    navigator.permissions.query=async()=>({state:camera?'granted':'denied'})
    navigator.mediaDevices.getUserMedia=async()=>{
      window.requests++
      if(!camera)throw new Error('Unexpected camera request')
      const [palm,fist]=await Promise.all(sources.map(async src=>{
        const image=new Image()
        image.src=src
        await image.decode()
        return image
      }))
      const canvas=document.createElement('canvas')
      canvas.width=720
      canvas.height=480
      const ctx=canvas.getContext('2d')
      const stream=canvas.captureStream(25)
      window.testStream=stream
      function draw(){
        ctx.fillStyle='white'
        ctx.fillRect(0,0,720,480)
        if(window.hand==='palm')ctx.drawImage(palm,360,0,360,382,223,74,268,284)
        else ctx.drawImage(fist,176,60,360,360)
        if(stream.active)requestAnimationFrame(draw)
      }
      draw()
      return stream
    }
  },['test-hands.jpg','test-fist.jpg'].map(file=>'data:image/jpeg;base64,'+readFileSync(file).toString('base64')))
  const shot=name=>page.screenshot({path:name+'.jpg',quality:94})
  const frames=n=>page.evaluate(n=>new Promise(resolve=>{
    function step(){if(--n<=0)resolve();else requestAnimationFrame(step)}
    requestAnimationFrame(step)
  }),n)
  const pixels=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2')
    const buf=new Uint8Array(4*160*112)
    gl.readPixels(Math.floor(canvas.width/2)-80,Math.floor(canvas.height*.65),160,112,gl.RGBA,gl.UNSIGNED_BYTE,buf)
    resolve(buf.reduce((s,v,i)=>s+(i%4===3?0:v),0))
  })))
  const motion=async()=>{
    const a=await pixels()
    await frames(4)
    const b=await pixels()
    console.log({a,b})
    assert(a&&b&&a!==b)
  }
  const url='http://127.0.0.1:4178/'
  await page.goto(url)
  await page.waitForSelector('#tour svg')
  assert.equal(await page.textContent('h1'),'星空——梵高')
  assert.equal(await page.textContent('#atlas h2'),'星空——梵高')
  await frames(4)
  assert(!await page.isVisible('#walk'))
  await shot('opening')
  await motion()
  await page.click('#play')
  assert.equal(await pixels(),await pixels())
  await page.click('#play')
  await page.click('#settings')
  assert(await page.isVisible('#panel'))
  await page.click('#closePanel')
  await page.mouse.click(683,384)
  await page.waitForSelector('body.crossing',{state:'attached'})
  await page.waitForSelector('#walk')
  assert(!await page.isVisible('#tour'))
  assert.equal(await page.evaluate(()=>window.requests),0)
  await frames(3)
  await shot('world')
  await motion()
  const download=page.waitForEvent('download')
  await page.click('#shot')
  assert.match((await download).suggestedFilename(),/^星空——梵高-\d+\.png$/)
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>document.querySelector('#place').textContent==='钟楼广场',null,{timeout:30000})
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await shot('walk')
  for(const [name,file] of [['钟楼广场','square'],['月光桥','bridge'],['风车山丘','mill'],['向日葵田','field'],['星光小径','trail']]){
    await page.click('#map')
    if(file==='square')await shot('atlas')
    await page.getByRole('button',{name}).click()
    await frames(2)
    assert.equal(await page.textContent('#place'),name)
    await shot(file)
  }
  await page.click('#fly')
  await frames(21)
  assert.equal(await page.textContent('#place'),'云上星河')
  await shot('flying')
  await page.mouse.move(1100,420)
  await page.mouse.down()
  await page.mouse.move(90,310,{steps:3})
  await page.mouse.up()
  await shot('rear')
  await page.click('#fly')
  await frames(25)
  assert.equal(await page.textContent('#place'),'星光小径')
  await page.keyboard.press('r')
  await page.setViewportSize({width:390,height:844})
  await page.tap('#back')
  await page.waitForSelector('#tour')
  await frames(4)
  await shot('opening-mobile')
  await page.touchscreen.tap(195,422)
  await page.waitForSelector('#walk')
  await frames(3)
  await shot('world-mobile')
  await motion()
  const touch=await page.context().newCDPSession(page)
  const gesture=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
  await gesture('touchStart',[{x:65,y:775,id:1}])
  await gesture('touchMove',[{x:65,y:718,id:1}])
  await frames(5)
  assert.match(await page.locator('#stick span').getAttribute('style'),/-\d/)
  await gesture('touchEnd',[])
  await page.tap('#map')
  await shot('mobile-map')
  const buttons=await page.locator('#chart button').evaluateAll(items=>items.map(item=>item.getBoundingClientRect().toJSON()))
  for(const [i,a] of buttons.entries())for(const b of buttons.slice(i+1)){
    assert(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top)
  }
  await page.tap('#close')
  await page.tap('#walk')
  assert.equal(await page.getAttribute('#walk','aria-pressed'),'true')
  await page.tap('#walk')
  await page.setViewportSize({width:1366,height:768})
  await page.goto(url+'?gesture')
  await page.waitForFunction(()=>window.testStream?.active)
  await page.waitForTimeout(1600)
  assert(await page.isVisible('#tour'))
  await page.evaluate(()=>window.hand='fist')
  await page.waitForSelector('body.armed',{state:'attached',timeout:15000})
  await page.evaluate(()=>window.hand='palm')
  await page.waitForSelector('#walk',{timeout:15000})
  assert(!await page.evaluate(()=>window.testStream.active))
  assert.equal(await page.locator('video').count(),0)
  await page.click('#back')
  await page.waitForFunction(()=>window.testStream?.active && window.requests===2)
  await page.click('#settings')
  await page.uncheck('#gestures')
  assert(!await page.evaluate(()=>window.testStream.active))
  assert.deepEqual(errors,[])
  console.log('OK')
}finally{await browser.close()}
