"use strict"
const {assert,test,layout,origin,download,save}=require("./labor.cjs")
const {host,browser,more,wait,end}=require("./medien.cjs")
const meta=p=>p.evaluate(async()=>{
  const db=await new Promise((ok,fail)=>{
    const req=indexedDB.open("konferenzraum-browser")
    req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)
  })
  const info=await new Promise((ok,fail)=>{
    const data=db.transaction("data").objectStore("data")
    const r=data.getAll(IDBKeyRange.bound("capture:","capture:\uffff"))
    r.onsuccess=()=>ok(r.result.map(x=>[x.count,x.ended,x.bytes,x.type]));r.onerror=()=>fail(r.error)
  })
  db.close();return info
})
test(async()=>{
 const b=await browser(),{p}=await host(b)
 const start=async()=>{
    await more(p,"recordMeeting");await p.click("#modalYes");await p.waitForSelector("#recordBadge")
 }
 await start();await p.waitForTimeout(2560)
 const a=await meta(p)
 assert.equal(a.length,1);assert.ok(a[0][0]>0&&!a[0][1])
 const s=await p.context().newPage();await s.goto(origin);await s.click("[data-list=local]")
 await s.click("#rm0");await s.click("#modalYes")
 await wait(s,"#toast","anderen Tab")
 const saved=await meta(s)
 assert.ok(saved.length===1&&saved[0][0]>=a[0][0])
 await s.close()
 await p.evaluate(()=>{
   const real=IDBObjectStore.prototype.put
   window.setFailure=()=>{IDBObjectStore.prototype.put=function(value,key){
     if(String(key).startsWith("part:")){
       IDBObjectStore.prototype.put=real
       throw new DOMException("Test","QuotaExceededError")
     }
     return real.apply(this,arguments)
   }}
   setFailure()
 })
 await wait(p,"#toast","Zu wenig Speicher")
 await p.waitForSelector("#recordBadge",{state:"hidden"})
 await p.waitForTimeout(780)
 const interrupted=await meta(p)
 assert.equal(interrupted[0][1],false);assert.ok(interrupted[0][2]>=saved[0][2])
 await start();await p.waitForTimeout(2220)
 await more(p,"recordMeeting");await wait(p,"#toast","gesichert")
 const result=await meta(p)
 assert.equal(result.length,2);assert.equal(result.filter(x=>x[1]).length,1)
 await end(p);await p.click("[data-list=local]")
 await wait(p,"#schedule","Unvollständig");await layout(p,"teilaufnahme")
 const [normal,partial]=[await download(p,"#dl0"),await download(p,"#dl1")]
 assert.ok(!normal.name.includes("-Teil")&&partial.name.includes("-Teil")&&partial.bytes.length===interrupted[0][2])
 save("speicher.json",{a,saved,interrupted,result})
})
