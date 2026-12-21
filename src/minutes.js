// Meeting capture is an opt-in local composite. No controls, notes or AI renderings enter the mix.
function codec(){
  return ["video/webm;codecs=vp8,opus","video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/webm","video/mp4"].find(type=>globalThis.MediaRecorder?.isTypeSupported?.(type));
}
const canCapture=()=>!!codec()&&!!HTMLCanvasElement.prototype.captureStream;
function requestCapture(r){
  if(!isHere(r)||!r.host)return;
  if(r.recordStatus)return stopRecording(r,"Mitschnitt beendet.");
  if(r.recorder)return toast("Der letzte Mitschnitt wird gesichert. Warte auf die Bestätigung.");
  if(!canCapture()||!r.allSound)return toast("Dieser Browser unterstützt den gemeinsamen Videomitschnitt nicht.");
  if(r.link.waiting.size)return toast("Beantworte vorher alle Anfragen im Warteraum.");
  confirmAction("Mitschnitt anfragen?","Aufgezeichnet werden Ton, Kameras mit Namen und das Original der Bildschirmfreigabe. Alle Personen müssen zustimmen. Weitere Beitritte sind währenddessen gesperrt. Die Datei bleibt bei dir.","Zustimmung anfragen",async()=>{
    if(!isHere(r)||r.recordStatus||r.link.waiting.size)return;
    if(!await idbReady)return toast("Der Browser erlaubt keine lokale Sicherung.");
    if(!isHere(r)||r.recordStatus||r.recorder||r.link.waiting.size)return;
    r.consent=new Set([r.me]);
    r.recordStatus={id:uid(),state:"ask",count:1};syncRoom(r);
    if(r.members.length===1)await beginCapture(r);
  },false);
}
function consentReply(r,m,x){
  if(!r.recordStatus||r.recordStatus.id!==x.id)return;
  if(x.allow!==true)return stopRecording(r,m.name+" hat nicht zugestimmt oder die Zustimmung zurückgezogen.");
  if(r.recordStatus.state!=="ask")return;
  r.consent.add(m.id);r.recordStatus.count=r.consent.size;
  peerFor(r,m.id)?.send({op:"consent",id:x.id});
  syncRoom(r);if(r.consent.size===r.members.length)beginCapture(r);
}
function capturePrompt(r){
  const s=r.recordStatus,active=s?.state==="live";
  show("recordAsk",!!s);show("recordBadge",active);if(!s){html("recordAsk","");return}
  const agreed=r.host||r.gaveConsent===s.id,buttons=agreed?`<button class="danger" data-capture="stop">${r.host?"Beenden":"Zustimmung zurückziehen"}</button>`:
    `<button class="primary" data-capture="ok">Ich stimme zu</button><button data-capture="stop">Ablehnen</button>`;
  const msg=active?"Die Leitung zeichnet gerade Ton, Namen, Videobilder und den Originalbildschirm lokal auf.":
    agreed?"Freigaben zum Mitschnitt · "+s.count+" von "+r.members.length:"Die Leitung möchte Ton, Namen, Kameras und Präsentation auf ihrem Gerät mitschneiden. Ohne Zustimmung aller startet kein Mitschnitt.";
  const content=`<strong>${esc(msg)}</strong><div class="row">${buttons}</div>`;
  if(r.previousPrompt!==content||!$("recordAsk").children.length){
    const first=r.promptId!==s.id;r.promptId=s.id;r.previousPrompt=content;html("recordAsk",content);
    if(first){
      if(document.fullscreenElement===$("stageViews"))document.exitFullscreen().catch(()=>{});
      $("recordAsk").scrollIntoView({block:"nearest"});
    }
  }
}
function drawCapture(r,ctx){
  const w=1280,h=720;
  ctx.fillStyle="#101e27";ctx.fillRect(0,0,w,h);
  function paint(src,x,y,bw,bh){
    const sw=src?.videoWidth||src?.width,sh=src?.videoHeight||src?.height;
    if(!sw||!sh||src.readyState<2)return false;
    const s=Math.min(bw/sw,bh/sh);
    try{ctx.drawImage(src,x+(bw-sw*s)/2,y+(bh-sh*s)/2,sw*s,sh*s);return true}catch{return false}
  }
  const screen=!!r.screen;
  if(screen)paint($("screenStill").hidden?$("screen"):$("screenStill"),0,0,w,h-122);
  const items=r.members,cols=screen?items.length:items.length===1?1:items.length<=4?2:3;
  const cellW=w/Math.max(1,cols),cellH=screen?120:h/Math.ceil(items.length/cols);
  items.forEach((m,i)=>{
    const x=i%cols*cellW,y=screen?h-120:Math.floor(i/cols)*cellH;
    ctx.fillStyle="#213f49";ctx.fillRect(x+4,y+4,cellW-8,cellH-8);
    const el=r.tiles.get(m.id);
    if(!m.cam||!el||!paint(el.video.hidden?el.canvas:el.video,x+4,y+4,cellW-8,cellH-8)){
      ctx.fillStyle="#bee8e0";ctx.font="600 32px system-ui";ctx.textAlign="center";ctx.fillText(initials(m.name),x+cellW/2,y+cellH/2);
    }
    ctx.fillStyle="#0d1a26d9";ctx.fillRect(x+8,y+cellH-37,cellW-16,29);
    ctx.font="500 17px system-ui";ctx.fillStyle="#fff";ctx.textAlign="left";ctx.fillText(m.name,x+16,y+cellH-16,cellW-32);
  });
}
async function beginCapture(r){
  if(!isHere(r)||r.recorder||r.recordStatus?.state!=="ask")return;
  r.recordStatus.state="starting";
  const id=r.recordStatus.id,key="capture:"+id;
  const data={id,title:r.title,at:Date.now(),ended:false,count:0,bytes:0,type:codec()};
  let canvas,stream,timer,rec,releaseLock=()=>{};
  try{
    // A held Web Lock is released even when the recording tab crashes.
    let release;
    const done=new Promise(resolve=>{release=resolve});
    if(navigator.locks?.request){
      const lock=await new Promise((ok,fail)=>navigator.locks.request("konferenzraum:"+key,()=>{
        ok(true);return done;
      }).catch(fail));
      if(lock)releaseLock=release;
    }
    await writeKey(key,data);
    if(!isHere(r)||r.recordStatus?.id!==id){releaseLock();await writeKey(key);return}
    canvas=document.createElement("canvas");canvas.width=1280;canvas.height=720;
    const ctx=canvas.getContext("2d");drawCapture(r,ctx);
    stream=canvas.captureStream(15);stream.addTrack(r.allSound.stream.getAudioTracks()[0].clone());
    rec=new MediaRecorder(stream,{mimeType:data.type,videoBitsPerSecond:2400000});
    timer=setInterval(()=>drawCapture(r,ctx),66);
    const save=r.recorder={timer,rec,stream,key,data,chain:Promise.resolve(),failed:false};
    rec.ondataavailable=ev=>{
      if(!ev.data?.size)return;
      save.chain=save.chain.then(async()=>{
        if(save.failed)return;
        const next={...data,count:data.count+1,bytes:data.bytes+ev.data.size};
        // WebKit can reject a MediaRecorder Blob written directly to IndexedDB.
        const part=await ev.data.arrayBuffer();
        if(part.byteLength!==ev.data.size)throw Error("Das Videostück ist unvollständig.");
        await storage((db,out,fail)=>{
          const q=db.get(key);
          q.onsuccess=()=>{
            if(q.result?.count!==data.count)return fail(Error("Der lokale Mitschnitt hat sich geändert."));
            try{db.put(part,"part:"+id+":"+data.count);db.put(next,key)}
            catch(e){fail(e)}
          };
        },true);
        Object.assign(data,next);
      }).catch(e=>{save.failed=true;if(isHere(r))stopRecording(r,"Sicherung gestoppt. "+safeError(e))});
    };
    rec.onstop=async()=>{
      clearInterval(timer);stream.getTracks().forEach(t=>t.stop());
      await save.chain;
      try{
        await updateKey(key,old=>{
          if(old?.count!==data.count)throw Error("Der lokale Mitschnitt hat sich geändert.");
          return data.count?{...data,ended:!save.failed,until:Date.now()}:undefined;
        });
      }catch(e){save.failed=true;warnStorage(e)}
      finally{releaseLock()}
      if(r.recorder===save){r.recorder=null;if(isHere(r)&&r.recordStatus?.id===id)stopRecording(r)}
      if(!call&&section==="local")listPlans();
      if(!save.failed)toast(data.count?"Mitschnitt unter „Meine Räume“ gesichert.":"Die Aufnahme war zu kurz. Es wurden keine Daten gespeichert.");
    };
    rec.onerror=()=>{save.failed=true;stopRecording(r,"Der Browser hat die Aufnahme gestoppt.")};
    rec.start(950);r.recordStatus.state="live";syncRoom(r);
  }catch(e){
    releaseLock();clearInterval(timer);stream?.getTracks().forEach(t=>t.stop());
    if(isHere(r)){r.recorder=null;stopRecording(r,"Mitschnitt fehlgeschlagen. "+safeError(e))}
  }
}
function stopRecording(r,note){
  if(!r?.host||!r.recordStatus)return;
  const save=r.recorder;
  if(save){
    clearInterval(save.timer);
    if(save.rec.state!=="inactive")save.rec.stop();
  }
  r.recordStatus=null;r.consent=null;
  if(isHere(r)){
    syncRoom(r);
    if(note){toast(note);r.link.broadcast({op:"notice",text:note})}
  }
}
async function listRecordings(v){
  try{
    const rows=(await Promise.all((await scanKeys("capture:")).map(readKey))).filter(x=>x?.count>0).sort((a,b)=>b.at-a.at);
    if(v!==viewGeneration)return;
    if(!rows.length){html("schedule",'<div class="blank"><h3>Noch kein Mitschnitt</h3><p class="note">Die Leitung kann im Raum unter „Mehr“ die Zustimmung aller einholen.</p></div>');return}
    html("schedule",rows.map((d,i)=>`<article class="plan-row"><div class="details"><h3>${esc(d.title)}</h3>
      <span class="note">${dateText(d.at)} · ${sizeOf(d.bytes)}</span>
      ${d.ended?"":'<span class="tag bad">Unvollständig · letzter bestätigter Teil</span>'}</div>
      <div class="row"><button id="dl${i}" aria-label="Mitschnitt ${i+1} herunterladen">Herunterladen</button>
      <button id="rm${i}" class="icon-btn danger" aria-label="Mitschnitt ${i+1} löschen">${icon("trash")}</button></div></article>`).join(""));
    rows.forEach((d,i)=>{
      click("dl"+i,async()=>{
        try{
          const parts=await storage((db,finish,fail)=>{
            const chunks=new Array(d.count);let n=0;
            for(let j=0;j<d.count;j++){
              const req=db.get("part:"+d.id+":"+j);
              req.onsuccess=()=>{if(!req.result)return fail(Error("Ein Teil des Mitschnitts fehlt."));chunks[j]=req.result;if(++n===d.count)finish(chunks)};
            }
          });
          const file=new Blob(parts,{type:d.type});
          if(file.size!==d.bytes)throw Error("Die Größe stimmt nicht mit der Sicherung überein.");
          download(file,d.title+"-"+localDate(d.at)+(d.ended?"":"-Teil")+(d.type.includes("mp4")?".mp4":".webm"));
        }catch(e){warnStorage(e)}
      });
      click("rm"+i,()=>confirmAction("Mitschnitt löschen?",d.title+" vom "+dateText(d.at)+" wird endgültig von diesem Gerät entfernt.","Endgültig löschen",async()=>{
        const remove=()=>storage((db,out,fail)=>{
          const q=db.get("capture:"+d.id);
          q.onsuccess=()=>{if(q.result?.count!==d.count)return fail(Error("Der Mitschnitt hat sich geändert. Aktualisiere die Ansicht."));
            db.delete("capture:"+d.id);for(let n=0;n<d.count;n++)db.delete("part:"+d.id+":"+n)};
        },true);
        try{
          if(navigator.locks?.request)await navigator.locks.request("konferenzraum:capture:"+d.id,{ifAvailable:true},lock=>{
            if(!lock)throw Error("Dieser Mitschnitt läuft gerade in einem anderen Tab.");
            return remove();
          });
          else await remove();
        }catch(e){warnStorage(e)}
        listPlans();
      }));
    });
  }catch(e){html("schedule",'<p class="notice bad">'+esc(safeError(e))+'</p>')}
}
