// Real loopback HTTP instead of interception. Verify the browser transmits the PNG bytes.
"use strict"
const {createServer}=require("node:http")
const {readFileSync}=require("node:fs")
const {PNG}=require("pngjs")
const {assert,test,opt,save,file}=require("./labor.cjs")
const {browser,wait,host,guest,share,picture,screenColor,end}=require("./medien.cjs")
test(async()=>{
 const received=[],failed=[]
 const srv=createServer(async(req,res)=>{
   if(req.method==="GET"&&req.url==="/"){
     res.setHeader("Content-Type","text/html; charset=utf-8");return res.end(readFileSync(file))
   }
   if(req.method!=="POST"||req.url!=="/openai-proxy/v1/images/edits"){res.statusCode=404;return res.end()}
   try{
     assert.ok(!req.headers.authorization&&!req.headers.referer)
     const data=[]
     for await(const part of req)data.push(part)
     const body=await new Response(Buffer.concat(data),{headers:{"Content-Type":req.headers["content-type"]}}).formData()
     const source=await body.get("image[]").arrayBuffer()
     const img=PNG.sync.read(Buffer.from(source)),pixel=Array.from(img.data.slice(32+img.width*4,35+img.width*4))
     assert.match(body.get("prompt"),/Deutsch \(de\)/)
     assert.ok(screenColor.every((v,i)=>Math.abs(v-pixel[i])<48))
     received.push({bytes:source.byteLength,width:img.width,height:img.height,pixel,model:body.get("model")})
     res.setHeader("Content-Type","application/json")
     res.end(JSON.stringify({data:[{b64_json:Buffer.from(source).toString("base64")}]}))
   }catch(e){failed.push(e.message);res.statusCode=422;res.end()}
 })
 await new Promise(resolve=>srv.listen(0,"127.0.0.1",resolve))
 try{
   const url="http://127.0.0.1:"+srv.address().port+"/"
   const h=await host(await browser("chromium"),{url},false)
   const g=await guest(h,await browser(),1,{url},false)
   await share(h.p,true);await picture(g,"#screen",screenColor)
   await g.click("#translate");await g.check("#proxyEdit")
   assert.ok(!await g.isVisible("#editSecret"))
   await g.check("#externalConsent");await g.click("#translateForm button")
   await wait(g,"#translationStatus","1 von 1")
   await g.waitForSelector("#editedShare")
   assert.deepEqual(failed,[]);assert.equal(received.length,1)
   assert.ok(!await h.p.isVisible("#editedShare"))
   console.log("Lokaler Empfang",received)
   save("empfang.json",received)
   await end(h.p)
 }finally{srv.closeAllConnections();srv.close()}
})
