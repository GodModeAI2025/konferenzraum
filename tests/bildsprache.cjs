// An isolated multipart receiver returns synthetic PNG test patterns. No billable requests.
"use strict"
const {assert,test,layout,opt,save}=require("./labor.cjs")
const {browser,wait,host,guest,share,picture,screenColor,end}=require("./medien.cjs")
const {PNG}=require("pngjs")
const image=n=>{
 const p=new PNG({width:320,height:180})
 for(let i=0;i<p.data.length;i+=4)p.data.set([n,99,246,255],i)
 return PNG.sync.write(p).toString("base64")
}
const key="sk-"+("synthetisch".repeat(3))
function responder(color){
 const requests=[],fail=[]
 const allow=(u,r)=>{
   if(!["https://api.openai.com/v1/images/edits","https://konferenzraum.invalid/openai-proxy/v1/images/edits"].includes(u.href))return false
   const proxy=u.hostname.endsWith(".invalid")
   ;(async()=>{
     const req=r.request(),h=req.headers()
     const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,content-type","Access-Control-Allow-Methods":"POST, OPTIONS"}
     if(req.method()==="OPTIONS")return r.fulfill({status:204,headers})
     assert.equal(req.method(),"POST");assert.ok(!h.referer&&!h.cookie)
     assert.ok(proxy?!h.authorization:h.authorization==="Bearer "+key)
     const form=await new Response(req.postDataBuffer(),{headers:{"Content-Type":h["content-type"]}}).formData()
     assert.deepEqual([...form.keys()].sort(),["image[]","model","prompt"])
     const content=form.get("image[]"),requested=form.get("prompt")
     assert.equal(content.type,"image/png");assert.ok(!requested.includes(key)&&!requested.includes("Test-Runde"))
     let file=Buffer.from(await content.arrayBuffer())
     const witness=await req.frame().evaluate(()=>window.formPNG)
     const browserBytes=Buffer.from(witness,"base64")
     const observed=file.length===0
     if(observed){ // WebKit can omit the Blob in Playwright's representation of a multipart body.
       assert.equal(req.frame().page().context().browser().browserType().name(),"webkit")
       file=browserBytes
     }else assert.ok(file.equals(browserBytes),"Datei in FormData und Request stimmt überein")
     const img=PNG.sync.read(file)
     assert.ok(img.width>200&&img.height>110)
     requests.push({proxy,quelle:observed?"FormData im Browser":"HTTP-Interception",lang:requested.match(/into (.*?)\. Replace/)[1],model:form.get("model"),size:[img.width,img.height],pixel:Array.from(img.data.slice(8*img.width*4+32,8*img.width*4+35)),at:Date.now()})
     const status=allow.status||200
     if(allow.slow)await new Promise(resolve=>setTimeout(resolve,1300))
     await r.fulfill({headers,status,json:status===200?{data:[{b64_json:image(color)}]}:{error:{message:"Fehler"}}}).catch(()=>{})
   })().catch(e=>{fail.push(String(e).split("\n")[0]);console.error(fail.at(-1));r.abort().catch(()=>{})})
   return true
 }
 return {allow,requests,fail}
}
async function start(p,lang="de",every=0,max=1,proxy=false){
  await p.click("#translate");await p.selectOption("#aimLang",lang)
  if(proxy)await p.check("#proxyEdit")
  else await p.fill("#editSecret",key)
  await p.selectOption("#editMode",String(every));await p.fill("#editLimit",String(max))
  await p.check("#externalConsent");await p.click("#translateForm button")
}
async function read(p,color){
 await p.waitForSelector("#editedShare",{timeout:19000})
 assert.equal(await p.locator("#edited").evaluate(img=>{
   const x=document.createElement("canvas").getContext("2d");x.drawImage(img,0,0)
   return x.getImageData(1,1,1,1).data[0]
 }),color)
}
test(async()=>{
 const b=await browser(),other=opt("mixed")?await browser(opt("webkit")?"chromium":"webkit"):b
 const aa=responder(50),cc=responder(180)
 const h=await host(b,{},false),p=h.p,a=await guest(h,other,1,{allow:aa.allow},false),c=await guest(h,other,2,{allow:cc.allow},false)
 for(const w of [a,c])await w.evaluate(()=>{
    const real=window.fetch
    window.fetch=async(...args)=>{
      const part=args[1]?.body?.get?.("image[]")
      if(part){
        const bytes=new Uint8Array(await part.arrayBuffer());let text=""
        for(let i=0;i<bytes.length;i+=10000)text+=String.fromCharCode(...bytes.slice(i,i+10000))
        window.formPNG=btoa(text)
      }
      return real.apply(window,args)
    }
 })
 const source=opt("relay")?"#screenStill":"#screen"
 await share(p,false);await picture(a,source,screenColor)
 assert.ok(!await a.isVisible("#translate")&&!await c.isVisible("#translate"));assert.equal(aa.requests.length,0)
 await p.click("#endShare")
 await a.waitForSelector("#presentation",{state:"hidden"})
 await share(p,true);await picture(a,source,screenColor);await picture(c,source,screenColor)
 assert.ok(!await p.isVisible("#translate"))
 await a.click("#translate");await layout(a,"sprache")
 await a.fill("#editSecret","ungültig");await a.click("#translateForm button")
 assert.equal(aa.requests.length,0);await a.check("#externalConsent");await a.click("#translateForm button")
 await wait(a,".modal-toast","prüfe");await a.keyboard.press("Escape")
 await start(a,"de",8,2);await read(a,50);await wait(a,"#translationStamp","Deutsch")
 assert.ok(!await c.isVisible("#editedShare")&&!await p.isVisible("#editedShare"))
 await start(c,"fr",0,1,!opt("pages")&&!opt("file"));await read(c,180)
 assert.equal(aa.requests.length,1);assert.equal(cc.requests.length,1)
 assert.equal(aa.requests[0].lang,"Deutsch (de)");assert.ok(cc.requests[0].lang.includes("(fr)"))
 assert.ok(cc.requests[0].pixel.every((v,i)=>Math.abs(v-screenColor[i])<48))
 assert.equal(cc.requests[0].proxy,!opt("pages")&&!opt("file"))
 assert.ok(await c.isDisabled("#updateShot"))
 await layout(c,"franzoesisch");await layout(a,"deutsch");await c.click("#showOriginal")
 assert.ok(!await c.isVisible("#editedShare"));await c.click("#showOriginal")
 await read(c,180);await c.click("#stopShots")
 assert.equal(await c.getAttribute("#edited","src"),null)
 await a.bringToFront();await a.waitForTimeout(9300)
 assert.equal(aa.requests.length,1,"Keine Wiederholung bei gleichem Bild")
 const change=[197,55,67]
 await p.evaluate(color=>artificial.custom=color,change)
 await picture(a,source,change);await wait(a,"#translationStatus","Limit erreicht")
 assert.equal(aa.requests.length,2)
 assert.ok(aa.requests[1].at-aa.requests[0].at>=7800)
 assert.ok(aa.requests[1].pixel.every((v,i)=>Math.abs(v-change[i])<42))
 assert.ok(await a.isDisabled("#updateShot"));await a.click("#stopShots")
 for(const [status,note] of [[401,"Schlüssel abgelehnt"],[429,"Limit erreicht"],[403,"Zugriff verweigert"],[400,"abgelehnt"]]){
    aa.allow.status=status;await start(a);await wait(a,"#translationStatus",note)
    assert.ok(!await a.isVisible("#editedShare"));await a.click("#stopShots")
 }
 aa.allow.status=200;await start(a,"de",0,2);await read(a,50);await a.click("#updateShot")
 await wait(a,"#translationStatus","2 von 2")
 await a.click("#stopShots")
 aa.allow.slow=true;await start(a);await wait(a,"#translationStatus","1 von 1")
 await p.click("#endShare");await a.waitForSelector("#presentation",{state:"hidden"})
 await a.waitForTimeout(1650);assert.equal(await a.getAttribute("#edited","src"),null)
 for(const w of [a,c,p])assert.ok(!await w.evaluate(k=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes(k))||document.documentElement.outerHTML.includes(k),key))
 assert.deepEqual([...aa.fail,...cc.fail],[])
 save("bilder.json",{simuliert:true,de:aa.requests,fr:cc.requests})
 await end(p)
})
