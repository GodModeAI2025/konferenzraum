"use strict"
const {assert,test,layout,opt,save}=require("./labor.cjs")
const {host,guest,browser,picture,audio,colors,wait,end,screenColor,share}=require("./medien.cjs")
test(async()=>{
 const b=await browser(),other=opt("mixed")?await browser(opt("webkit")?"chromium":"webkit"):b
 const h=await host(b),p=h.p,count=opt("relay")?4:8,all=[p],results=[]
 const show=(w,n,i)=>picture(w,"#tiles .tile:nth-child("+(i+1)+") "+(opt("relay")&&i!==n?"canvas":"video"),colors[i],36000)
 for(let i=1;i<count;i++){
   const q=await guest(h,other,i,{},true,"yes",i===1?320:i===2?820:1000)
   await show(p,0,i)
   all.push(q)
 }
 for(const [n,w]of all.entries()){
   assert.equal(await w.locator("#tiles .tile").count(),count)
   const received=await audio(w,n,count)
   for(let i=0;i<count;i++)await show(w,n,i)
   console.log("Bilder",n,count)
   if(n<3)await layout(w,"platz-"+n)
   results.push({n,received,cameras:count})
 }
 const full=await guest(h,other,1,{},false,"locked")
 await wait(full,"#toast","voll")
 assert.ok(!await full.isVisible("#callRoom"))
 console.log("Zugang für weiteren Platz gesperrt")
 await full.context().close()
 const last=all.at(-1)
 await share(last,false)
 for(const [i,w]of all.entries()){
   await picture(w,opt("relay")&&w!==last?"#screenStill":"#screen",screenColor,32000)
   assert.ok(!await w.isVisible("#translate"));results[i].presentation=true
 }
 console.log("Letzter Gast wird auf allen Bildschirmen angezeigt")
 await layout(p,"konferenz");await layout(all[1],"mobil")
 const fits=w=>w.evaluate(()=>document.querySelector("#callView").getBoundingClientRect().bottom<=document.querySelector("#callControls").getBoundingClientRect().top+1)
 for(const w of all)assert.ok(await fits(w),"Steuerung muss von der Freigabe getrennt sein")
 if(await p.isVisible("#expandStage")&&!opt("webkit")){
   await p.click("#expandStage");await p.waitForSelector("#shrinkStage")
   await picture(p,opt("relay")?"#screenStill":"#screen",screenColor)
   await p.click("#shrinkStage");await p.waitForSelector("#shrinkStage",{state:"hidden"})
   await p.click("#full");await p.waitForFunction(()=>!!document.fullscreenElement)
   await p.click("#full");await p.waitForFunction(()=>!document.fullscreenElement)
 }
 await p.click("#endShare")
 for(const w of all)await w.waitForSelector("#presentation",{state:"hidden",timeout:14000})
 await last.waitForFunction(()=>!sourcesLive().includes("screen"))
 await end(all[1])
 await wait(p,"#netIndicator",(count-1)+" Personen")
 await last.waitForFunction(n=>document.querySelectorAll(".tile").length===n,count-1)
 const q=await guest(h,other,1)
 await picture(last,"#tiles .tile:last-child "+(opt("relay")?"canvas":"video"),colors[1])
 await layout(q,"neu")
 await end(p)
 for(const w of [...all.slice(2),q]){
    await w.waitForSelector("#startPage",{timeout:13000})
    assert.deepEqual(await w.evaluate(()=>sourcesLive()),[])
 }
 save("gruppe.json",results)
})
