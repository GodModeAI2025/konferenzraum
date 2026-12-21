"use strict"
const {execFileSync}=require("node:child_process")
const {assert,test,layout,opt,save,download,out,origin}=require("./labor.cjs")
const {browser,wait,host,guest,share,track,picture,screenColor,colors,audio,end,freq,more}=require("./medien.cjs")
function inspect(filename){
 const info=JSON.parse(execFileSync("ffprobe",["-loglevel","error","-show_streams","-of","json",filename]))
 assert.ok(info.streams.some(x=>x.codec_type==="video"&&x.width===1280&&x.height===720)&&info.streams.some(x=>x.codec_type==="audio"))
 const run=(...opts)=>execFileSync("ffmpeg",["-v","error","-i",filename,...opts,"pipe:1"],{maxBuffer:9000000})
 const voice=run("-vn","-ac","1","-ar","16000","-f","s16le")
 const frames=run("-an","-vf","fps=3,scale=160:90","-pix_fmt","rgb24","-f","rawvideo")
 assert.ok(voice.length>1.3*32000&&frames.length>=160*90*3*4)
 const tone=[freq(0),freq(1)].map(hz=>{
   const samples=voice.length/2,profile=[]
   for(let from=12000;from+3200<samples-3000;from+=3200){
     let peak=0
     for(const df of [-3,0,3]){
       let re=0,im=0
       for(let j=0;j<3200;j++){
         const v=voice.readInt16LE((from+j)*2)/32768,t=2*Math.PI*(hz+df)*j/16000
         re+=Math.cos(t)*v;im+=Math.sin(t)*v
       }
       peak=Math.max(peak,Math.hypot(re,im)*2/3200)
     }
     profile.push(Number(peak.toFixed(5)))
   }
   assert.ok(profile.some(x=>x>.014),"Ton fehlt "+hz+" "+profile)
   return [hz,profile]
 })
 const n=160*90*3,check=[]
 for(let i=0;i<frames.length;i+=n){
   const pixel=(x,y)=>Array.from(frames.subarray(i+3*(y*160+x),i+3*(y*160+x)+3))
   const same=(actual,target)=>actual.every((v,k)=>Math.abs(v-target[k])<49)
   check.push([same(pixel(25,15),screenColor),same(pixel(39,81),colors[0]),same(pixel(119,81),colors[1])])
 }
 assert.ok(check.some(f=>f.every(Boolean)),"Die freigegebene Fläche oder Kamera fehlt")
 const results={seconds:voice.length/32000,check,tone,codecs:info.streams.map(s=>s.codec_name)}
 save("dekodiert.json",results)
 console.log("Dekodiert",results.codecs,results.seconds,check.length,tone.map(([hz,p])=>[hz,Math.max(...p)]))
}
test(async()=>{
 const b=await browser(),other=opt("mixed")?await browser(opt("webkit")?"chromium":"webkit"):b
 const h=await host(b),p=h.p,a=await guest(h,other,1)
 await p.evaluate(()=>{
   window.hinweise=[]
   new MutationObserver(()=>hinweise.push(document.querySelector("#toast").textContent)).observe(document.querySelector("#toast"),{childList:true})
 })
 await track(p,0,1);await audio(p,0,2)
 await share(a,false);await picture(p,opt("relay")?"#screenStill":"#screen",screenColor)
 await more(p,"personal");await p.fill("#personalNotes","Interne Notiz 93");await p.click("#hideRail")
 const request=async()=>{
   await more(p,"recordMeeting");await p.click("#modalYes");await a.waitForSelector("[data-capture=ok]")
   assert.ok(!await p.isVisible("#recordBadge")&&!await a.isVisible("#recordBadge"))
 }
 await request();await layout(a,"anfrage");await a.click("[data-capture=stop]")
 await p.waitForSelector("#recordAsk",{state:"hidden"})
 await request();await a.click("[data-capture=ok]")
 for(const w of [p,a])await w.waitForSelector("#recordBadge")
 await a.click("#btn-record");assert.ok(await a.locator("[data-capture=stop]").evaluate(n=>n===document.activeElement))
 await layout(p,"mitschnitt")
 const denied=await guest(h,other,2,{},false,"locked",320)
 assert.ok(!await denied.isVisible("#callRoom"));await denied.context().close()
 await p.waitForTimeout(4300)
 console.log("Aufnahmemeldungen",await p.evaluate(()=>hinweise))
 assert.ok(await p.isVisible("#recordBadge"),"Mitschnitt wurde unterbrochen")
 let win=p
 if(opt("crash")){
   const c=p.context()
   if(!opt("webkit")){
     const client=await c.newCDPSession(p),died=p.waitForEvent("crash",{timeout:8500})
     client.send("Page.crash").catch(()=>{});await died
   }
   await p.close({runBeforeUnload:false}).catch(()=>{})
   win=await c.newPage();await win.goto(origin)
   await win.click("[data-list=local]");await wait(win,"#schedule","Unvollständig")
 }else{
   await a.click("[data-capture=stop]");await p.waitForSelector("#recordAsk",{state:"hidden"})
   await wait(p,"#toast","gesichert")
   await end(p);await a.waitForSelector("#startPage")
   assert.deepEqual(await a.evaluate(()=>sourcesLive()),[])
   await win.reload();await win.click("[data-list=local]");await win.waitForSelector("#dl0")
   assert.doesNotMatch(await win.innerText("#schedule"),/Unvollständig/)
 }
 assert.equal(await win.locator("#schedule article").count(),1)
 await layout(win,"gespeichert")
 const first=await download(win,"#dl0","mitschnitt.bin")
 assert.equal(first.name.includes("-Teil."),opt("crash"))
 inspect(out("mitschnitt.bin"))
 await win.reload();await win.click("[data-list=local]")
 assert.ok((await download(win,"#dl0")).bytes.equals(first.bytes))
 await win.click("#rm0");await win.click("#modalNo")
 await win.click("#rm0");await win.click("#modalYes");await wait(win,"#schedule","Noch kein Mitschnitt")
 await win.click(opt("crash")?"[data-list=next]":"[data-list=past]")
 await win.click("[data-plan=more]")
 assert.equal((await download(win,"#takeNote")).text(),"Interne Notiz 93")
})
