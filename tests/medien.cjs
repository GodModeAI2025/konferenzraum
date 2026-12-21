// Test sources are generated in the browser. Never touch the real camera, display or microphone.
"use strict"
const {browser,page,assert,opt,qr}=require("./labor.cjs")
const colors=[[206,41,20],[23,77,212],[219,164,9],[128,61,181],[64,29,79],[162,25,142],[25,137,156],[213,106,65]]
const screenColor=[33,190,69],freq=i=>383+i*226
const by=(q,timeout=14000)=>({state:"visible",timeout})
const wait=(p,s,v,timeout=17000)=>p.waitForFunction(([s,v])=>document.querySelector(s)?.textContent.includes(v),[s,v],{timeout})
const usingFake=n=>async c=>c.addInitScript(({color,screenColor,hz})=>{
  const sources=window.artificial={requests:[],active:[],dest:[],cards:[],audios:[]}
  const proto=window.RTCPeerConnection?.prototype
  sources.links=new Set()
  if(proto){
    const describe=proto.setRemoteDescription
    proto.setRemoteDescription=function(...args){sources.links.add(this);return describe.apply(this,args)}
  }
  window.stats=async()=>{
    const media=[]
    for(const pc of sources.links)for(const e of (await pc.getStats()).values())
      if(["inbound-rtp","outbound-rtp"].includes(e.type)&&e.kind==="audio")
        media.push([e.type,e.bytesReceived||e.bytesSent,e.totalAudioEnergy,e.audioLevel])
    return {media,outputs:sources.dest.map(x=>x.ctx.state),tracks:sourcesLive()}
  }
  const md=new EventTarget()
  const real=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(node,...rest){
    if(node instanceof AudioDestinationNode&&this instanceof GainNode&&node.context.createAnalyser){
      const ctx=node.context
      let record=sources.dest.find(s=>s.ctx===ctx)
      if(!record){
        const analyser=ctx.createAnalyser();analyser.fftSize=4096;analyser.smoothingTimeConstant=.15
        record={ctx,analyser};sources.dest.push(record)
      }
      real.call(this,record.analyser)
    }
    return real.call(this,node,...rest)
  }
  window.levels=tones=>tones.map(f=>{
    let v=-180
    for(const {ctx,analyser} of sources.dest)if(ctx.state==="running"){
      const data=new Float32Array(analyser.frequencyBinCount);analyser.getFloatFrequencyData(data)
      const bin=Math.round(f/ctx.sampleRate*analyser.fftSize)
      for(let j=bin-2;j<=bin+2;j++)v=Math.max(v,data[j])
    }
    return Math.round(v)
  })
  async function part(type,query){
    sources.requests.push({type,query})
    if(sources.deny)throw new DOMException("Test","NotAllowedError")
    let track
    if(type==="audio"){
      const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain(),out=ctx.createMediaStreamDestination()
      await ctx.resume();gain.gain.value=.18;osc.frequency.value=hz;osc.connect(gain);gain.connect(out);osc.start()
      sources.audios.push(ctx);track=out.stream.getAudioTracks()[0]
    }else{
      const canvas=document.createElement("canvas");canvas.width=640;canvas.height=360
      const x=canvas.getContext("2d");let j=0
      const draw=()=>{
         x.fillStyle="rgb("+(type==="screen"?sources.custom||screenColor:color)+")";x.fillRect(0,0,640,360)
         x.fillStyle="white";x.fillRect((type==="screen"?15:j++)%600,320,28,30)
         if(type==="screen"){x.font="bold 46px sans-serif";x.fillText("Quarterly report",165,180)}
      }
      draw();const interval=setInterval(draw,55)
      sources.cards.push({canvas,type,draw,interval});track=canvas.captureStream(18).getVideoTracks()[0]
    }
    sources.active.push({type,track});return new MediaStream([track])
  }
  md.getUserMedia=q=>part(q.audio?"audio":"video",q)
  md.getDisplayMedia=q=>part("screen",q)
  md.enumerateDevices=async()=>["audioinput","videoinput","audiooutput"].flatMap(kind=>[0,1].map(i=>({kind,deviceId:kind+i,label:kind+" "+(i+1)})))
  Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:md})
  window.sourcesLive=()=>sources.active.filter(s=>s.track.readyState==="live").map(s=>s.type).sort()
  window.endSource=kind=>{const t=sources.active.find(s=>s.type===kind&&s.track.readyState==="live").track;t.stop();t.dispatchEvent(new Event("ended"))}
}, {color:colors[n],screenColor,hz:freq(n)})
const level=(p,list)=>p.evaluate(list=>levels(list),list)
async function audio(p,n,count){
  const tones=Array.from({length:count},(_,i)=>freq(i))
  for(let i=0;i<50;i++){
    const v=await level(p,tones)
    if(v.every((x,j)=>j===n?x<-57:x>-50)){
      console.log("Töne am Ausgang",n,v);return v
    }
    if(await p.isVisible("#soundUnlock"))await p.click("#soundUnlock")
    await p.waitForTimeout(210)
  }
  console.log("Empfang",await p.evaluate(()=>stats()))
  assert.fail("Ton "+n+" · "+JSON.stringify(await level(p,tones)))
}
const picture=(p,sel,color,timeout=21500)=>p.waitForFunction(([sel,col])=>{
  const e=document.querySelector(sel)
  if(!e||!e.getClientRects().length||e.tagName==="VIDEO"&&(!e.videoWidth||e.readyState<2))return false
  const x=document.createElement("canvas").getContext("2d")
  x.drawImage(e,0,0,280,150)
  const data=x.getImageData(11,10,1,1).data
  return col.every((v,i)=>Math.abs(v-data[i])<42)
},[sel,color],{timeout})
const track=(p,n,m)=>picture(p,'.tile[data-tone="'+(m%4)+'"] '+(opt("relay")&&m!==n?"canvas":"video"),colors[m])
async function askDevices(p){
  await p.click("#previewMic");await p.waitForSelector('#previewMic[aria-pressed=true]')
  await p.click("#previewVid");await p.waitForSelector('#previewVid[aria-pressed=true]')
}
async function host(b,config={},live=true){
  const p=await page(b,1320,"",usingFake(0),config)
  await p.click("#now");await p.fill("#nick","Leitung");await p.fill("#callTitle","Test-Runde")
  if(opt("relay")){await p.click(".connection summary");await p.check("#useRelay")}
  if(live)await askDevices(p)
  await p.click("#go")
  await p.locator("#invite").click({timeout:30000})
  const link=await p.inputValue("#inviteUrl")
  await qr(p);await p.keyboard.press("Escape")
  return {p,fragment:new URL(link).hash}
}
async function guest(h,b,i,config={},live=true,action="yes",width=i===1?390:1310){
  const p=await page(b,width,h.fragment,usingFake(i),config)
  await p.fill("#nick","Platz "+i)
  if(live)await askDevices(p)
  await p.click("#go")
  if(action==="locked"){await p.waitForSelector("#startPage",by("",38000));return p}
  await h.p.waitForSelector("[data-answer=yes]",by("",35000))
  assert.equal(await p.locator("#tiles .tile:not(#waitCard)").count(),0)
  assert.ok(!await p.isVisible("#invite"))
  await h.p.click("[data-answer="+action+"]")
  if(action==="yes")await wait(p,"#liveTitle","Test-Runde")
  else await p.waitForSelector("#startPage")
  return p
}
async function more(p,tool){await p.click("#btn-more");await p.click("#"+tool)}
async function share(p,yes){
  await p.click("#btn-screen")
  if(yes)await p.check("#allowEdit")
  else assert.ok(!await p.isChecked("#allowEdit"))
  await p.click("#pickScreen");await p.waitForSelector("#presentation")
}
async function end(p){
  await p.click("#btn-bye");await p.click("#modalYes")
  await p.waitForSelector("#startPage")
  assert.deepEqual(await p.evaluate(()=>sourcesLive()),[])
}
module.exports={browser,askDevices,usingFake,colors,wait,picture,track,screenColor,audio,level,host,guest,more,share,end,freq}
