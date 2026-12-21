function renderTiles(r){
  for(const [id,t] of r.tiles)if(!r.members.some(m=>m.id===id)){
    setVideo(t.video,null);t.root.remove();r.tiles.delete(id);
  }
  if(r.pin&&!r.members.some(m=>m.id===r.pin))r.pin=null;
  if(r.speaker&&!r.members.some(m=>m.id===r.speaker))r.speaker=null;
  const picked=r.pin||r.spot||(r.view==="speaker"?r.speaker:null);
  $("tiles").style.setProperty("--cols",r.members.length>4?3:r.members.length>1?2:1);
  if(!r.members.length){
    if(!$("waitCard"))html("tiles",'<div class="tile" id="waitCard"><div class="stack center"><div class="initials" id="waitName"></div><strong>Vorraum</strong></div></div>');
    say("waitName",initials(r.name));return;
  }
  $("waitCard")?.remove();
  for(const m of r.members){
    let el=r.tiles.get(m.id);const mine=m.id===r.me,localFrame=!r.relay||mine;
    if(!el){
      const root=document.createElement("article");
      root.className="tile"+(mine?" mine":"");root.dataset.tone=m.seat%4;root.dataset.id=m.id;
      root.innerHTML=`<video muted autoplay playsinline></video><canvas></canvas><div class="initials"></div><span role="img" class="hand tag">✋</span><button class="pin icon-btn">${icon("pin")}</button><div class="caption"><span></span><b></b></div>`;
      $("tiles").append(root);
      el={root,video:root.querySelector("video"),canvas:root.querySelector("canvas"),badge:root.querySelector(".initials"),
        hand:root.querySelector(".hand"),pin:root.querySelector(".pin"),mic:root.querySelector(".caption span"),name:root.querySelector("b")};
      r.tiles.set(m.id,el);
      el.pin.onclick=()=>{r.pin=r.pin===m.id?null:m.id;renderTiles(r)};
    }
    const label=m.name+(mine?" · du":"")+(m.seat?"":" · Leitung");
    el.name.textContent=label;el.badge.textContent=initials(m.name);el.badge.hidden=!!m.cam;
    el.video.hidden=!m.cam||!localFrame;el.canvas.hidden=!m.cam||localFrame;el.hand.hidden=!m.hand;
    el.mic.innerHTML=icon(m.mic?"mic":"micOff",16);el.mic.setAttribute("role","img");el.mic.setAttribute("aria-label",m.mic?"Mikrofon an":"Stumm");
    el.hand.setAttribute("aria-label","Hand gehoben");
    el.pin.setAttribute("aria-pressed",r.pin===m.id);el.pin.setAttribute("aria-label",(r.pin===m.id?"Fixierung lösen":"Bild fixieren")+" · "+label+" · "+(m.seat+1));
    el.root.classList.toggle("focus",r.members.length>1&&picked===m.id&&!r.screen);
    setVideo(el.video,m.cam&&localFrame?cameraTrack(r,m):null);
  }
}
function startShare(){
  if(!call||!connected(call))return;
  if(media.display)return releaseDisplay();
  if(call.screen)return toast("Eine Person präsentiert bereits.");
  if(!navigator.mediaDevices?.getDisplayMedia)return toast("Dieser Browser unterstützt keine Bildschirmfreigabe. Die Ansicht von Freigaben ist möglich.");
  const r=call;
  modal("Bildschirm zeigen",`<p>Alle im Raum sehen das ausgewählte Fenster. Schließe vertrauliche Inhalte. Die Freigabe überträgt das Bild ohne Systemton.</p>
    <label class="check"><input type="checkbox" id="allowEdit"> Den anderen erlauben, Bildschirmbilder an OpenAI zu übertragen und für sich übersetzen zu lassen</label>
    <p class="note">Einzelbilder können vertrauliche Informationen enthalten. Gib nur Inhalte frei, die du dafür verwenden darfst. Deaktiviere die Freigabe, um weitere Aufnahmen durch diese Funktion zu stoppen.</p>
    <button id="pickScreen" class="primary">Bildschirm oder Fenster wählen</button>`);
  click("pickScreen",async()=>{
    const ai=$("allowEdit").checked,token=uid();
    const req=navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:15,max:30}},audio:false,selfBrowserSurface:"exclude",surfaceSwitching:"exclude"});
    dismiss();
    try{
      const data=await req;
      if(!isHere(r)||r.screen||!connected(r)){data.getTracks().forEach(t=>t.stop());return}
      const t=media.display=data.getVideoTracks()[0];t.onended=()=>{if(media.display===t)releaseDisplay()};
      postMine({op:"share",token,ai});
    }catch{toast("Keine Freigabe. Prüfe bei Bedarf die Rechte für Bildschirmaufnahme im System.")}
  });
}
function releaseDisplay(notify=true){
  const t=media.display;media.display=null;t?.stop();
  if(!call)return;
  if(notify&&connected(call))postMine({op:"unshare"});
  attachTracks(call);
}
function stopPresentation(){
  const r=call;if(!r?.screen)return;
  if(r.screen.id===r.me)return releaseDisplay();
  if(!r.host)return;
  const p=peerFor(r,r.screen.id);p?.send({op:"stopScreen"});r.screen=null;syncRoom(r);
}
function renderScreen(r){
  const current=r.screen,prev=r.lastScreen;
  if(current?.token!==prev?.token){
    destroyShots();r.shareFrame=null;$("screenStill").width=1;setVideo($("screen"),null);
    if(box.open&&box.dataset.view==="ai")dismiss();
    r.lastScreen=current;
  }
  if(!current&&document.fullscreenElement===$("stageViews"))document.exitFullscreen().catch(()=>{});
  show("presentation",!!current);
  $("tiles").tabIndex=current?0:-1;
  if(!current)return;
  const mine=current.id===r.me,remoteStill=r.relay&&!mine;
  const who=r.members.find(m=>m.id===current.id);
  say("presenter",mine?"Du präsentierst":(who?.name||"Gast")+" präsentiert");
  show("endShare",mine||r.host);show("translate",!!current.ai&&!mine);
  show("screenStill",remoteStill);show("screen",!remoteStill);
  if(!remoteStill){
    const t=displayTrack(r),v=$("screen");
    if(t&&v.srcObject?.getVideoTracks()[0]!==t){
      setVideo(v,t);
      const ready=()=>{if(isHere(r)&&r.screen?.token===current.token)r.shareFrame=current.token};
      if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(ready);else v.onplaying=ready;
    }
  }
}
function renderControls(r){
  const m=myself(r);
  const defs=[
    ["mic",media.mic?"mic":"micOff",media.mic?"Mikro an":"Stumm",m?.locked?"Mikrofon durch die Leitung gesperrt":media.mic?"Mikrofon ausschalten":"Mikrofon einschalten",!media.mic?"muted":""],
    ["cam",media.cam?"cam":"camOff","Kamera",media.cam?"Kamera ausschalten":"Kamera einschalten",!media.cam?"muted":""],
    ["screen",media.display?"stop":"share",media.display?"Stopp":"Teilen",media.display?"Freigabe beenden":r.screen?"Bildschirm bereits geteilt":"Bildschirm freigeben",media.display?"active":""],
    ["people","team","Personen","Personen und Moderation"],
    ["chat","chat","Chat",r.unread?"Chat "+r.unread+(r.unread===1?" neue Nachricht":" neue Nachrichten"):"Chat zur Besprechung"],
    ["hand","hand",m?.hand?"Senken":"Hand",m?.hand?"Hand senken":"Hand heben",m?.hand?"active":""],
    ["feedback","smile","Reaktion","Reaktion senden"],
    ["more","dots","Mehr","Weitere Funktionen"],
    ...(r.recordStatus?[["record","stop",r.recordStatus.state==="live"?"Aufnahme":"Anfrage","Zum Mitschnitt und zur Zustimmung","record"]]:[]),
    ["bye","leave","Verlassen",r.host?"Raum für alle beenden":"Raum verlassen","bye"]
  ];
  keepFocus("callControls",()=>html("callControls",defs.filter(v=>innerWidth>640||v[0]!=="feedback"||innerWidth>=368).map(([id,path,label,name,cls])=>{
    const mute=(!connected(r)&&!["bye","mic","cam","more"].includes(id))||id==="mic"&&m?.locked||id==="screen"&&r.screen&&!media.display;
    return `<button class="${cls||(r.rail===id?"active":"")}" id="btn-${id}" title="${name}" aria-label="${name.toLowerCase().startsWith(label.toLowerCase())?name:label+' · '+name}" data-tool="${id}" ${mute?"disabled":""}>${icon(path,22)}
      <span>${label}</span>${id==="chat"&&r.unread?'<span class="bubbleN">'+r.unread+'</span>':""}</button>`;
  }).join("")));
}
function showMore(){
  const r=call;if(!r)return;
  modal("Weitere Funktionen",`<div class="grid">
    <button id="prefs">Geräte</button><button id="personal">Private Notizen</button>
    ${connected(r)?'<button id="survey">Abstimmung</button><button id="mood">Reaktionen</button>':""}
    ${r.host?'<button id="recordMeeting">'+(r.recordStatus?"Mitschnitt beenden":"Mitschnitt anfragen")+'</button><button id="soundDeck">Klangsignale</button>':""}
    <button id="layoutPick">Ansicht</button>
    <button id="quickHelp">Hilfe</button>
  </div>
  ${r.relay?'<p class="note">Das Relay überträgt Einzelbilder mit reduzierter Bildrate.</p>':""}
  ${r.screen&&!r.screen.ai?'<p class="notice">Die präsentierende Person hat keine Bildübersetzung freigegeben.</p>':""}`);
  click("prefs",()=>devices());click("personal",()=>{dismiss();openRail(r,"notes")});
  click("quickHelp",()=>about("help"));click("layoutPick",viewMenu);
  if($("survey"))click("survey",()=>{dismiss();openRail(r,"vote")});
  if($("mood"))click("mood",chooseReaction);
  if(r.host){click("recordMeeting",()=>{dismiss();requestCapture(r)});click("soundDeck",cueMenu)}
}
function cueMenu(){
  const r=call;if(!r?.host)return;
  modal("Klangsignale",`<p>Wähle ein kurzes Signal für alle im Raum. Der Browser erzeugt den Ton lokal.</p><div id="deck" class="grid">
    <button data-tone="start">Auftakt</button><button data-tone="tick">Glocke</button><button data-tone="pause">Pause</button>
    <button data-tone="applause">Erfolg</button><button data-tone="release">Abschluss</button></div>`);
  delegate("deck","tone",key=>{sound(r,key,.1);r.link.broadcast({op:"sound",key});dismiss()});
}
function chooseReaction(){
  modal("Reaktion senden",`<div class="row center" id="express">${reactions.map((x,i)=>'<button data-emo="'+i+'" class="emoji" aria-label="'+["Applaus","Herz","Daumen hoch","Lächeln","Feiern","Idee","Nachdenken","Jubel"][i]+'">'+x+'</button>').join("")}</div>`);
  delegate("express","emo",n=>{dismiss();postMine({op:"emote",icon:reactions[+n]})});
}
function viewMenu(){
  const r=call;if(!r)return;
  modal("Ansicht",`<p>Wähle eine Ansicht für dich. Ein fixiertes Video hat Vorrang.</p><label>Darstellung<select id="orderMode">${opts([["grid","Galerie"],["speaker","Sprechende hervorheben"]],r.view)}</select></label>
    <label>Festes Bild<select id="pickPerson">${opts([["","Automatisch"],...r.members.map(m=>[m.id,m.name+" · "+(m.seat+1)])],r.pin||"")}</select></label>
    <button id="applyView" class="primary">Übernehmen</button>`);
  click("applyView",()=>{r.view=$("orderMode").value;r.pin=$("pickPerson").value;r.speaker=null;dismiss();renderTiles(r)});
}
function toolClick(tool){
  const r=call;if(!r)return;
  r.audio?.resume().catch(()=>{});
  if(tool==="mic"||tool==="cam")return toggleDevice(tool);
  if(tool==="people"||tool==="chat")return openRail(r,r.rail===tool?"":tool);
  if(tool==="hand")return postMine({op:"hand",up:!myself(r)?.hand});
  if(tool==="record"){
    $("recordAsk").scrollIntoView({block:"center"});
    $("recordAsk").querySelector("button")?.focus({preventScroll:true});return;
  }
  if(tool==="screen")return startShare();
  if(tool==="feedback")return chooseReaction();
  if(tool==="more")return showMore();
  if(tool==="bye")return checkLeave();
}
function publishChat(r,m,x){
  const text=clean(x.text,1800);if(!text)return;
  const msg={op:"chat",id:m.id,name:m.name,text,time:Date.now()};
  receiveChat(r,msg);r.link.broadcast(msg);
}
function receiveChat(r,item,blob){
  const el=document.createElement("article"),mine=r.me===item.id;
  el.className="bubble"+(mine?" own":"");
  const mark=document.createElement("small");
  mark.textContent=clean(item.name,48)+" · "+dateText(item.time,{timeStyle:"short"});el.append(mark);
  if(blob){
    const key=uid(),url=URL.createObjectURL(blob),a=document.createElement("a");r.files.set(key,url);
    a.download="Empfangen-"+clean(item.filename,95).replace(/[\\/:?%*"<>|]/g,"-");a.href=url;
    a.textContent=clean(item.filename,95)+" · "+sizeOf(blob.size);el.append(a);
    el.dataset.local=key;
  }else el.append(document.createTextNode(clean(item.text,1800)));
  r.history.push(el.textContent.replace(mark.textContent,mark.textContent+"\n"));
  const log=$("chatLog");log.append(el);
  while(log.children.length>200){
    r.history.shift();const old=log.firstElementChild,k=old.dataset.local;
    if(k){URL.revokeObjectURL(r.files.get(k));r.files.delete(k)}old.remove();
  }
  if(r.rail==="chat")log.scrollTop=log.scrollHeight;
  else if(!mine){r.unread++;renderControls(r);say("fxLive","Neue Chatnachricht")}
}
async function sendChatFile(){
  const r=call,f=$("chatFile").files[0];$("chatFile").value="";
  if(!r||!f)return;
  if(f.size>2e6||!f.size)return toast("Wähle eine Datei zwischen 1 Byte und 2 MB.");
  confirmAction("Datei an alle senden?",f.name+" wird an alle verbundenen Personen übertragen. Größere Dateien können die Bildrate verringern.","An alle senden",async()=>{
    if(!isHere(r))return;
    try{
      const bytes=new Uint8Array(await f.arrayBuffer());let binary="";
      for(let pos=0;pos<bytes.length;pos+=10000)binary+=String.fromCharCode(...bytes.subarray(pos,pos+10000));
      if(isHere(r))postMine({op:"file",filename:f.name,raw:btoa(binary)});
    }catch{toast("Die Datei konnte nicht gelesen werden.")}
  },false);
}
function publishFile(r,m,x){
  const item={op:"file",filename:clean(x.filename,95),raw:x.raw,name:m.name,id:m.id,time:Date.now()};
  if(incomingFile(r,item))r.link.broadcast(item);
}
function incomingFile(r,item){
  if(typeof item.raw!=="string"||item.raw.length>2700000||!clean(item.filename,95))return false;
  try{
    const b=Uint8Array.from(atob(item.raw),c=>c.charCodeAt(0));
    if(!b.length||b.length>2e6)return false;
    receiveChat(r,item,new Blob([b],{type:"application/octet-stream"}));return true;
  }catch{return false}
}
function publicPoll(p){
  const a=Object.values(p.answers);
  return {id:p.id,title:p.title,choices:p.choices,done:p.done,n:a.length,counts:p.done?p.choices.map((_,i)=>a.filter(n=>n===i).length):[]};
}
function acceptVote(r,m,x){
  const p=r.poll;if(!p||p.id!==x.id||p.done||!Number.isInteger(x.answer)||!p.choices[x.answer])return;
  p.answers[m.id]=x.answer;
  if(m.id===r.me)r.chosen=x.answer;else peerFor(r,m.id)?.send({op:"voted",id:p.id,answer:x.answer});
  syncRoom(r);
}
function createVote(){
  const r=call;if(!r?.host)return;
  modal("Abstimmung starten",`<form id="newPoll" class="stack"><label>Frage<input id="pollName" type="text" required maxlength="170"></label>
   <label>Antwortmöglichkeiten · eine je Zeile<textarea id="pollOptions" rows="5" maxlength="800" required>Ja
Nein
Enthaltung</textarea></label><p class="note">Die Leitung verarbeitet Entscheidungen zur Auszählung. Im Ergebnis erscheinen nur Summen. Eine neue Runde ersetzt die bisherige.</p>
   <button class="primary">An alle stellen</button></form>`);
  on("newPoll","submit",e=>{
    e.preventDefault();const title=textOf("pollName"),choices=[...new Set(textOf("pollOptions").split(/\r?\n/).map(x=>clean(x,85)).filter(Boolean))];
    if(!title||choices.length<2||choices.length>9)return toast("Frage und 2 bis 9 verschiedene Antworten erforderlich.");
    r.poll={id:uid(),title,choices,answers:{},done:false};r.chosen=null;dismiss();syncRoom(r);
  });
}
function renderVote(r){
  const p=r.host?(r.poll?publicPoll(r.poll):null):r.poll;
  keepFocus("votePane",()=>html("votePane",`${!p?'<p>Gerade läuft keine Abstimmung.</p>':`<h3>${esc(p.title)}</h3>
    <p>${p.n===1?"1 Stimme":p.n+" Stimmen"} · ${p.done?"Beendet":"Einzelwahl bis zum Abschluss änderbar"}</p>
    <div class="choices stack tight">${p.choices.map((c,i)=>p.done?`<label>${esc(c)} · ${p.counts[i]}<progress max="${p.n||1}" value="${p.counts[i]}"></progress></label>`:`<button class="checkstate" data-focus="vote${i}" data-vote="${i}" aria-pressed="${i===r.chosen}">${esc(c)}</button>`).join("")}</div>`}
    ${r.host?(!p||p.done?'<button id="makePoll" class="primary">Neue Abstimmung</button>':'<button id="stopPoll" class="primary">Beenden und auszählen</button>'):""}`));
  if($("makePoll"))click("makePoll",createVote);
  if($("stopPoll"))click("stopPoll",()=>{r.poll.done=true;syncRoom(r)});
}
