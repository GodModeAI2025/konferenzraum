// Render a self-contained link preview using the project's own mark.
const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path")
const root=path.resolve(__dirname,".."),mark=fs.readFileSync(path.join(root,"assets/mark.svg"),"utf8")
const html=`<!doctype html><html lang="de"><meta charset="UTF-8"><title>konferenzraum</title>
<style>
*{box-sizing:border-box}
body{width:1200px;height:630px;display:grid;grid-template-columns:610px auto;font:24px/1.36 -apple-system,BlinkMacSystemFont,system-ui;color:white;margin:0;padding:0 40px 0 74px;background:radial-gradient(ellipse at 86% 28%,#107f77 0%,transparent 49%),#092e3d}
section{display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
header{display:flex;align-items:center;gap:15px;letter-spacing:-.04em;font-size:34px;font-weight:650}
header div{display:grid;place-items:center;width:61px;height:61px;background:white;border-radius:17px}
h1{font-size:73px;line-height:1.04;font-weight:735;letter-spacing:-.055em;margin:56px 0 33px}
p{margin:0;color:#81eed8;font-size:27px;font-weight:450;letter-spacing:-.018em;line-height:1.39}
aside{display:grid;place-items:center;position:relative}
.screen{background:#0b2833;border:2px solid #ffffff3b;border-radius:38px;box-shadow:0 28px 42px #052d38a0;padding:19px;transform:rotate(-5deg);width:422px}
.slide{height:222px;border-radius:25px;padding:26px;background:#f0fffa;color:#0c4145}
.slide b{font-size:30px;letter-spacing:-.04em}
.bars{display:flex;gap:14px;height:130px;align-items:end}
.bars span{flex:auto;background:#106e68;height:43%;border-radius:8px}
.bars span:nth-child(2){height:52%}.bars span:nth-child(3){height:35%}.bars span:nth-child(4){height:71%}.bars span:nth-child(5){height:85%;background:#ffbb69}
.people{display:flex;gap:10px;margin-top:12px}
.people div{flex:auto;display:grid;place-items:center;height:90px;border-radius:20px;background:#354d72;color:#d9edfc;font-weight:660;font-size:27px}
.people div:nth-child(2){background:#0d635a;color:#a6f7ce}
.people div:nth-child(3){background:#70385e;color:#ffe5f2}
.lang{position:absolute;top:158px;right:13px;border-radius:18px 18px 0;background:#ffca88;color:#154454;padding:14px 22px;display:flex;gap:16px;align-items:center;font-size:29px;font-weight:650;letter-spacing:-.035em;transform:rotate(6deg);box-shadow:0 14px 30px #00253030}
</style>
<section><header><div>${mark}</div>${require("../src/project.json").title}</header>
<h1>Wir sehen uns<br>im Browser.</h1><p>Videokonferenzen mit Bildschirmfreigabe<br>und persönlicher Bildübersetzung.</p></section>
<aside><div class="screen"><div class="slide"><b>Quarterly report</b><div class="bars"><span></span><span></span><span></span><span></span><span></span></div></div><div class="people"><div>JD</div><div>SK</div><div>MP</div></div></div><div class="lang"><svg width="49" height="49" viewBox="0 0 48 48"><path d="M5 10h23M16 5v5M9 15q4 12 14 15M23 10Q19 27 5 31M23 41l10-25 10 25M27 33h12" fill="none" stroke="#154454" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Quartalsbericht</div></aside></html>`
;(async()=>{
 const b=await chromium.launch()
 try{
   const p=await b.newPage({viewport:{width:1200,height:630}})
   await p.setContent(html)
   if(!await p.evaluate(()=>document.querySelector("h1").clientHeight<160&&document.body.scrollWidth===1200))throw Error("Textumbruch prüfen")
   await p.screenshot({path:path.join(root,"vorschau.png")})
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
