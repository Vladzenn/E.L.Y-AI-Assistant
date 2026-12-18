import {chromium} from 'playwright-core'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'msedge'})
try {
 const page=await browser.newPage()
 await page.route('https://guide.local/**',r=>{
  const path=new URL(r.request().url()).pathname
  return path==='/'?r.fulfill({contentType:'text/html',body:'<body></body>'}):r.fulfill({path:'node_modules/three/build'+path,contentType:'text/javascript'})
 })
 await page.goto('https://guide.local/')
 const data=await page.evaluate(async()=>{
  const T=await import('/three.module.js')
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.52,1.52,1.52,-1.52,.1,30)
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(384,384)
  renderer.setClearColor(0xffffff)
  const light=new T.DirectionalLight(0xffffff,2.1)
  light.position.set(-4,8,4)
  scene.add(light,new T.HemisphereLight(0xffffff,0xc3c7cd,1.74))
  function form(x,y,z,a,b,c,col=0xaaaaaa,tilt=0){
    const ball=new T.Mesh(new T.SphereGeometry(1,48,32),new T.MeshStandardMaterial({color:col}))
    ball.scale.set(a,b,c)
    ball.position.set(x,y,z)
    ball.rotation.y=tilt
    scene.add(ball)
  }
  // Head at -Z, soles at +Z. Never move the pose between shots.
  form(0,.56,-.693,.65,.57,.625,0xbdbdbd)
  form(0,.37,.235,.396,.31,.51,0x909090)
  for(const s of [-1,1]){
    form(.62*s,.51,-.59,.086,.116,.115)
    form(.399*s,.32,.195,.118,.138,.321,0xadadad,.247*s)
    form(.487*s,.303,.484,.119,.127,.133,0xc7c7c7)
    form(.184*s,.25,.818,.155,.177,.449,0x959595,.075*s)
    form(.213*s,.315,1.193,.161,.24,.142,0xbfbfbf)
  }
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1536
  const ctx=sheet.getContext('2d')
  for(let col=0;col<4;col++){
    const a=Math.PI*col/3
    camera.position.set(8*Math.sin(a),6.25+.55,8*Math.cos(a))
    camera.lookAt(0,.55,0)
    renderer.render(scene,camera)
    for(let row=0;row<4;row++)ctx.drawImage(renderer.domElement,col*384,row*384)
  }
  return sheet.toDataURL()
 })
 fs.writeFileSync('design/sleep-mannequin.png',Buffer.from(data.split(',')[1],'base64'))
}finally{await browser.close()}