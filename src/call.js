// The organizer is the only authority for seats, moderation and screen ownership.
const reactions=["👏","❤️","👍","😊","🎉","💡","🤔","🙌"];
const tones={start:[523,784],release:[659,587,392],applause:[294,370,440,587],tick:[880],pause:[330,494,660,494]};
const member=(id,name,seat)=>({id,name,seat,mic:false,cam:false,hand:0,locked:false});
const myself=r=>r.members.find(p=>p.id===r.me);
const bySeat=(r,n)=>r.members.find(p=>p.seat===n);
const peerFor=(r,id)=>[...r.link.peers].find(p=>p.key===id);
const connected=r=>r.host||r.link.ready;
const isHere=r=>r&&call===r;
function stateFor(r){
  return {op:"room",members:r.members,title:r.title,start:r.start,screen:r.screen,record:r.recordStatus,
    admission:r.approve,closed:r.locked,allowChat:r.allowChat,poll:r.poll?publicPoll(r.poll):null,spot:r.spot};
}
function syncRoom(r){
  if(!isHere(r))return;
  if(r.host)r.link.broadcast(stateFor(r));
  renderRoom(r);attachTracks(r);
}
function applyState(r,x){
  if(!Array.isArray(x.members)||x.members.length>8||!x.members.every(m=>validId(m.id)&&Number.isInteger(m.seat)&&m.seat>=0&&m.seat<=7&&clean(m.name,48)))return;
  const before=r.poll;
  if(x.poll&&x.poll.id!==before?.id){toast("Neue Abstimmung unter „Mehr“.");say("fxLive","Neue Abstimmung")}
  r.title=clean(x.title,95);r.members=x.members;r.start=x.start;r.screen=x.screen;r.spot=x.spot;
  r.recordStatus=x.record;r.allowChat=x.allowChat;
  if(r.recordStatus?.id!==r.gaveConsent)r.gaveConsent=null;
  r.poll=x.poll;if(before?.id!==r.poll?.id)r.chosen=null;
  if(myself(r)?.locked&&media.mic)disableMedia("mic",false);
  if(media.display&&r.screen?.id!==r.me)releaseDisplay(false);
  syncRoom(r);
}
function openLobby(host,plan=null,code=""){
  entry={host,plan,code:code||plan?.key||network.newCode()};
  clearMedia();say("entryError","");show("entryError",true);
  page("lobby");html("entryRoute",routePanel());show("relayLabel",host);
  $("nick").value=getLocal("nick","");$("callTitle").value=plan?.title||"Teambesprechung";
  $("admission").checked=plan?.approve!==false;
  say("entryKind",host?"Leitung":"Gast");say("entryTitle",host?"Raum vorbereiten":"Vorraum");
  say("roomTitle",host?"Deine Besprechung":"Mit einem Link beitreten");
  say("roomNote",plan?dateText(nextDate(plan))+" · "+plan.duration+" Minuten"+(plan.agenda?" · "+plan.agenda:""):host?"Einladen kannst du gleich im Raum.":"Dein Name wird der Leitung zur Freigabe gezeigt.");
  show("callTitleRow",host);show("waitingRow",host);
  if(!host&&network.parseCode(code)?.relayId)$("useRelay").checked=true;
  const route=()=>{
    say("entryDisclosure",$("useRelay").checked?"Relay · bis vier Personen, Ton und langsame Einzelbilder. Ohne eigene Adresse läuft die Sitzung über das öffentliche n0-Testnetz."+(plan?" Dafür brauchst du eine neue Einladung.":""):"Direkt · Der Start nutzt PeerJS und Google STUN zur Verbindungsfindung. Die Leitung verteilt Ton und Bild.");
    say("go",host?"Raum öffnen":"Beitritt anfragen");
  };
  on("useRelay","change",route);route();
  devices("preDevices");showPreview();
}
async function enterRoom(event){
  event.preventDefault();
  if(call||!entry)return;
  const {host,plan,code}=entry;
  const name=clean(textOf("nick"),48),title=host?clean(textOf("callTitle"),95):"Anmeldung";
  if(!name||!title)return say("entryError","Bitte Namen und Titel ausfüllen.");
  let options;
  try{options=readRoute(host,code)}catch(e){return say("entryError",safeError(e))}
  setLocal("nick",name);$("go").disabled=true;
  const me=uid(),person=member(me,name,0);
  person.cam=!!media.cam;person.mic=!!media.mic;
  const r=call={host,me,name,title,plan,approve:$("admission").checked,members:host?[person]:[],start:Date.now(),joined:host,
    history:[],files:new Map(),tickets:new Map(),reject:new Set(),approved:new Map(),unread:0,allowChat:true,
    relay:options.relay,route:options,screen:null,pin:null,remote:new Map(),levels:new Map(),tiles:new Map(),view:"grid",rail:""};
  entry=null;
  $("preview").srcObject=null;html("preDevices","");html("entryRoute","");
  $("personalNotes").value=getLocal("note:"+options.key,"");$("msg").value="";
  $("go").disabled=false;
  html("chatLog","");html("people","");html("asks","");html("recordAsk","");html("tiles","");
  show("asks",false);show("recordBadge",false);show("recordAsk",false);show("presentation",false);
  show("invite",host);$("invite").disabled=true;show("again",false);show("soundUnlock",false);$("netIndicator").classList.remove("online");
  $("screen").srcObject=null;show("screenStill",r.relay);show("screen",!r.relay);
  r.link=new Room({...options,name,limit:r.relay?3:7,configure:(pc,l,isHost)=>offerMedia(pc,l,isHost),answer:answerMedia},{
    status:s=>{if(isHere(r))setNet(r,s,false)},retry:()=>{if(isHere(r))show("again",true)},
    ready:()=>{if(!isHere(r))return;$("invite").disabled=false;linkStatus(r)},
    knock:()=>{if(isHere(r))setNet(r,"Raum erreicht. Du wartest auf die Freigabe der Leitung.",true)},
    request:p=>admitRequest(r,p),
    accept:(p,value)=>admitted(r,p,value),
    data:(p,x)=>routeMessage(r,p,x),
    drop:p=>peerLost(r,p),
    ended:note=>{if(isHere(r))leaveRoom(note)},
    changed:()=>{if(isHere(r)&&host)requests(r)}
  });
  makeAudio(r);page("callRoom");openRail(r,"");
  renderRoom(r);startLevels(r);
  r.timer=setInterval(()=>tick(r),500);tick(r);
  r.link.start();
  if(host){
    r.savedPlan={...plan,title,at:plan?.at||Date.now(),id:plan?.id||uid(),key:options.key,approve:r.approve,
      duration:plan?.duration||45,repeat:plan?.repeat||1,days:plan?.days||0,agenda:plan?.agenda||"",rev:(plan?.rev||0)+1,created:plan?.created||Date.now(),live:true,closed:false};
    r.savePromise=updateKey(planKey(r.savedPlan.id),old=>{
      if((old?.rev||0)!==(plan?.rev||0))throw Error("Der Termin wurde parallel geändert. Die aktuelle Sitzung bleibt geöffnet.");
      return r.savedPlan;
    }).catch(e=>{r.savedPlan=null;warnStorage(e)});
  }
}
function linkStatus(r){
  const n=r.members.length;
  const mode=r.relay?"Relay · Einzelbilder":"WebRTC";
  if(r.host){
    if(r.link.ready)setNet(r,mode+" · "+(n===1?"Bereit für Einladungen":n+" Personen im Raum")+(r.locked?" · Zutritt gesperrt":""),true);
  }else if(r.link.ready)setNet(r,mode+" · "+n+" Personen im Raum",true);
}
function setNet(r,s,ok){
  say("netIndicator",s);$("netIndicator").classList.toggle("online",!!ok);show("again",false);
}
function tick(r){
  if(!isHere(r))return;
  say("elapsed",r.joined?readableTime(Math.max(0,(r.link.now()-r.start)/1000)):"–:–");
}
function admitRequest(r,p){
  if(!isHere(r)||!r.host)return;
  if(r.locked||r.reject.has(p.token))return r.link.deny(p,"Dieser Raum ist für weitere Anfragen gesperrt.");
  if(r.recordStatus)return r.link.deny(p,"Die Aufnahme läuft oder wird abgestimmt. Versuche es danach noch einmal.");
  if(!r.approve||r.approved.get(p.token)?.name===p.name)return grantSeat(r,p);
  requests(r);sound(r,"tick",.08);
}
function grantSeat(r,p){
  if(!r.link.waiting.has(p))return;
  if(r.recordStatus){r.link.deny(p,"Aufnahme aktiv.");return requests(r)}
  let seat=1;while(bySeat(r,seat))seat++;
  if(seat>(r.relay?3:7)){r.link.deny(p,"Alle Plätze sind belegt.");return requests(r)}
  const prev=r.approved.get(p.token);
  const rec=member(prev?.id||p.key,p.name,seat);
  rec.locked=prev?.locked||false;
  r.members.push(rec);r.approved.set(p.token,rec);p.seat=seat;
  r.link.accept(p,{seat,room:stateFor(r)},rec.id);
  requests(r);
}
function admitted(r,p,v){
  if(!isHere(r))return;
  if(!r.host){
    r.me=p.key;r.joined=true;p.seat=0;
    applyState(r,v.room);reportDevices(r);
  }
  setupPeerMedia(r,p);
  if(r.host)syncRoom(r);else attachTracks(r);
  sound(r,"start",.035);
}
function requests(r){
  if(!r.host)return;
  const waiting=[...r.link.waiting];show("asks",waiting.length>0);
  keepFocus("asks",()=>html("asks",waiting.map((p,i)=>`<div class="row"><strong>${esc(p.name)} wartet · Anfrage ${i+1}</strong>
    <button data-answer="yes" data-key="${p.key}" class="primary" aria-label="${esc(p.name)} zulassen, Anfrage ${i+1}">Zulassen</button>
    <button data-answer="no" data-key="${p.key}" aria-label="${esc(p.name)} ablehnen, Anfrage ${i+1}">Ablehnen</button></div>`).join("")));
}
function peerLost(r,p){
  if(!isHere(r))return;
  releasePeer(r,p);
  if(r.host){
    if(r.screen?.id===p.key)r.screen=null;
    if(r.spot===p.key)r.spot=null;
    r.members=r.members.filter(m=>m.id!==p.key);
    if(r.recordStatus)stopRecording(r,"Die Gruppe hat sich geändert. Mitschnitt gestoppt.");
    syncRoom(r);
  }else{
    r.joined=false;r.members=[];r.screen=null;r.recordStatus=null;r.gaveConsent=null;
    if(media.display)releaseDisplay(false);
    destroyShots();openRail(r,"");renderRoom(r);
  }
  sound(r,"release",.028);
}
function postMine(x){
  const r=call;
  if(!r||!connected(r))return toast("Der Raum ist noch nicht verbunden.");
  if(r.host)handleAction(r,myself(r),x);
  else if(!r.link.send(x))toast("Die Nachricht konnte nicht gesendet werden.");
}
function routeMessage(r,p,x){
  if(!isHere(r)||!p.accepted)return;
  if(x.op==="voice"||x.op==="still"||x.op==="received")return relayReceive(r,p,x);
  if(r.host){
    const who=r.members.find(m=>m.id===p.key);if(who)handleAction(r,who,x);
  }else{
    switch(x.op){
      case "room":applyState(r,x);break;
      case "speaking":{
        const tile=r.tiles.get(x.id);if(tile){tile.root.classList.add("strong");clearTimeout(tile.loud);
          tile.loud=setTimeout(()=>tile.root.classList.remove("strong"),380);focusSpeaker(r,x.id)}
        break;
      }
      case "chat":receiveChat(r,x);break;
      case "emote":displayReaction(r,x);break;
      case "mute":disableMedia("mic");toast("Die Leitung hat dein Mikrofon stummgeschaltet.");break;
      case "notice":toast(clean(x.text,190));break;
      case "stopScreen":releaseDisplay(false);break;
      case "file":incomingFile(r,x);break;
      case "sound":if(Object.hasOwn(tones,x.key))sound(r,x.key,.1);break;
      case "consent":if(x.id===r.recordStatus?.id)r.gaveConsent=x.id;capturePrompt(r);break;
      case "voted":if(r.poll?.id===x.id)r.chosen=x.answer;renderVote(r);break;
    }
  }
}
function handleAction(r,m,x){
  const from=peerFor(r,m.id);
  switch(x.op){
    case "devices":m.cam=x.cam===true;m.mic=x.mic===true&&!m.locked;syncRoom(r);break;
    case "hand":m.hand=x.up?Date.now():0;syncRoom(r);break;
    case "share":
      if((r.screen&&r.screen.id!==m.id)||!validId(x.token)){
        if(from){from.send({op:"stopScreen"});from.send({op:"notice",text:"Es wird bereits präsentiert."})}
        else releaseDisplay(false);
        return;
      }
      r.screen={id:m.id,token:x.token,ai:x.ai===true};syncRoom(r);break;
    case "unshare":if(r.screen?.id===m.id){r.screen=null;syncRoom(r)}break;
    case "chat":if(r.allowChat||m.id===r.me)publishChat(r,m,x);break;
    case "file":if(r.allowChat||m.id===r.me)publishFile(r,m,x);break;
    case "emote":{
      if(!reactions.includes(x.icon))break;
      const item={op:"emote",id:m.id,icon:x.icon};r.link.broadcast(item);displayReaction(r,item);break;
    }
    case "vote":acceptVote(r,m,x);break;
    case "recordVote":consentReply(r,m,x);break;
  }
}
function displayReaction(r,x){
  const cell=r.tiles.get(x.id);if(!cell||!reactions.includes(x.icon))return;
  const el=document.createElement("span");el.textContent=x.icon;el.className="pop";el.setAttribute("aria-hidden","true");cell.root.append(el);
  setTimeout(()=>el.remove(),2900);say("fxLive",(r.members.find(m=>m.id===x.id)?.name||"Person")+" reagiert mit "+x.icon);
}
function renderRoom(r){
  if(!isHere(r))return;
  say("liveTitle",r.title);linkStatus(r);renderTiles(r);renderScreen(r);renderControls(r);tick(r);
  if(r.rail==="people")renderPeople(r);
  if(r.rail==="vote")renderVote(r);
  $("chatForm").hidden=!r.host&&r.allowChat===false;capturePrompt(r);
}
function renderPeople(r){
  const sorted=[...r.members].sort((a,b)=>(a.hand||Infinity)-(b.hand||Infinity));
  keepFocus("people",()=>html("people",`${r.host?`<label class="check"><input type="checkbox" id="lockRoom" ${r.locked?"checked":""}> Raum sperren</label>
    <label class="check"><input type="checkbox" id="chatOpen" ${r.allowChat?"checked":""}> Chat für alle</label>
    ${sorted.length>1?'<button id="muteAll">Gäste stummschalten</button>':""}`:""}
    ${sorted.map(m=>{
      const who=esc(m.name)+" · "+(m.seat+1);
      const b=(op,text)=>`<button data-person="${op}" data-id="${m.id}" data-focus="${op+m.id}" aria-label="${esc(text)} · ${who}">${text}</button>`;
      return `<article class="stack tight">
        <h3>${esc(m.name)}${m.id===r.me?" · du":""}</h3>
        <span class="note">${m.seat?"Gast "+m.seat:"Leitung"} · ${m.mic?"Mikro an":"Stumm"}${m.hand?" · ✋"+" "+dateText(m.hand,{timeStyle:"short"}):""}</span>
        ${r.host?'<div class="row">'+(m.id!==r.me?((m.mic?b("mute","Stumm"):"")+b("hold",m.locked?"Mikro erlauben":"Mikro sperren")+b("remove","Entfernen")):"")+(m.hand?b("lower","Hand senken"):"")+b("spot",r.spot===m.id?"Fokus lösen":"Für alle hervorheben")+'</div>':""}</article>`
    }).join("")}`));
  if(!r.host)return;
  on("lockRoom","change",()=>{r.locked=$("lockRoom").checked;if(r.locked){for(const p of r.link.waiting)r.link.deny(p,"Raum gesperrt.");requests(r)}syncRoom(r)});
  on("chatOpen","change",()=>{r.allowChat=$("chatOpen").checked;syncRoom(r)});
  if($("muteAll"))click("muteAll",()=>{for(const p of r.link.peers)p.send({op:"mute"});toast("Stummschaltung angefordert.")});
}
function moderate(action,btn){
  const r=call;if(!r?.host)return;
  const id=btn.dataset.id,p=peerFor(r,id),m=r.members.find(x=>x.id===id);if(!m)return;
  if(action==="spot")r.spot=r.spot===id?null:id;
  if(action==="lower")m.hand=0;
  if(action==="hold"){m.locked=!m.locked;if(m.locked){m.mic=false;p?.send({op:"mute"})}}
  if(action==="mute")p?.send({op:"mute"});
  if(action==="remove"&&p)return confirmAction("Gast entfernen?",m.name+" verliert den Zugang in diesem Tab. Für einen vollständigen Zutrittsstopp sperre den Raum.","Entfernen",()=>{
    if(!isHere(r))return;
    r.reject.add(p.token);r.link.deny(p,"Die Leitung hat deinen Zugang beendet.");
  });
  syncRoom(r);
}
function openRail(r,kind){
  if(!isHere(r))return;
  r.rail=kind;
  const lookup={people:["people","Personen"],chat:["chatPane","Chat"],notes:["notesPane","Notizen"],vote:["votePane","Abstimmung"]};
  show("rail",!!kind);
  for(const [key,[section]] of Object.entries(lookup))show(section,key===kind);
  if(kind){
    say("railTitle",lookup[kind][1]);
    if(kind==="people")renderPeople(r);
    if(kind==="vote")renderVote(r);
    if(kind==="chat"){r.unread=0;$("chatLog").scrollTop=$("chatLog").scrollHeight}
    if(innerWidth<=940)$("rail").scrollIntoView({block:"start"});
    $(kind==="chat"&&(!$("chatForm").hidden)?"msg":"hideRail").focus({preventScroll:true});
  }
  renderControls(r);
}
function checkLeave(){
  const r=call;if(!r)return;
  confirmAction(r.host?"Für alle beenden?":"Raum verlassen?",(r.host?"Die Verbindung aller Personen wird getrennt. ":"Du verlässt diese Besprechung. ")+(r.recordStatus?"Die Aufnahme endet. ":"")+"Sichere den Chat und geteilte Dateien bei Bedarf vor dem Schließen.",r.host?"Alle trennen":"Verlassen",()=>leaveRoom());
}
async function leaveRoom(note){
  const r=call;if(!r)return;
  dismiss();call=null;clearInterval(r.timer);
  stopRecording(r);destroyShots();r.link.stop(r.host?"Die Leitung hat den Raum beendet.":"");
  stopAudio(r);clearMedia();html("tiles","");html("chatLog","");html("playback","");html("people","");html("votePane","");
  $("screen").srcObject=null;const c=$("screenStill");c.width=1;
  $("personalNotes").value="";$("msg").value="";$("joinText").value="";
  for(const url of r.files.values())URL.revokeObjectURL(url);
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(r.host){
    await r.savePromise;
    if(r.savedPlan){
      const e=r.savedPlan;
      await updateKey(planKey(e.id),old=>{if(!old||old.rev!==e.rev)return old;return {...old,live:false,closed:!r.plan,rev:old.rev+1}}).catch(warnStorage);
    }
  }
  page("startPage");section=r.recorder?"local":r.host?"past":"next";listPlans();if(note)toast(note);
}
