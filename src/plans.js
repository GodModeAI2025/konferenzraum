let plans=[],section="next",entry=null,call=null,viewGeneration=0;
const planKey=id=>"plan:"+id;
const initials=s=>(s||"?").split(/\s+/).slice(0,2).map(w=>[...w][0]).join("").toLocaleUpperCase("de");
function page(area){
  for(const id of ["startPage","lobby","callRoom"])show(id,id===area);
  document.body.classList.toggle("live",area==="callRoom");window.scrollTo(0,0);$("callView").scrollTop=0;
  (area==="lobby"?$("entryTitle"):area==="callRoom"?$("liveTitle"):$("content")).focus({preventScroll:true});
}
function daysOf(e){
  if(e.times?.length===e.repeat)return e.times.slice();
  const starts=[];
  for(let i=0;i<e.repeat;i++){
    const t=new Date(e.at);t.setDate(t.getDate()+i*e.days);
    starts.push(t.valueOf());
  }
  return starts;
}
function nextDate(e){const a=daysOf(e);return a.find(x=>x+e.duration*60000>Date.now())||a.at(-1)}
const inFuture=e=>!e.closed&&nextDate(e)+e.duration*60000>Date.now();
async function listPlans(){
  const v=++viewGeneration;
  $$("#calendar [data-list]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.list===section));
  show("savePlan",false);
  if(section==="local")return listRecordings(v);
  try{
    const rows=await Promise.all((await scanKeys("plan:")).map(readKey));if(v!==viewGeneration)return;
    plans=rows.filter(Boolean);
  }catch{html("schedule",'<p class="notice bad">Lokaler Speicher blockiert. Du kannst einen Sofortraum ohne Kalender nutzen.</p>');return}
  const upcoming=section==="next",entries=plans.filter(e=>inFuture(e)===upcoming).sort((a,b)=>(upcoming?1:-1)*(nextDate(a)-nextDate(b)));
  show("savePlan",entries.length>0);
  if(!entries.length){
    html("schedule",`<div class="blank">${icon(upcoming?"calendar":"clock",32)}
      <h3>${upcoming?"Dein Kalender ist frei.":"Noch keine vergangenen Räume."}</h3>
      <p class="note">${upcoming?"Plane den nächsten Austausch und teile den Link direkt oder als Kalendereintrag.":"Hier kannst du frühere Räume wieder öffnen und deine Notizen lesen."}</p></div>`);return;
  }
  keepFocus("schedule",()=>html("schedule",entries.map(e=>{
    const d=nextDate(e);
    return `<article class="plan-row"><time class="when" datetime="${new Date(d).toISOString()}"><b>${new Date(d).getDate()}</b>${dateText(d,{month:"short"})}</time>
      <div class="details"><h3>${esc(e.title)}</h3><span class="dim small">${dateText(d)} Uhr · ${e.duration} Min.${e.repeat>1?" · Serie":""}</span>
      ${e.live?'<span class="small">Zuletzt geöffnet · Raum fortsetzen</span>':""}</div>
      <div class="row"><button data-plan="open" class="soft" data-id="${e.id}" data-focus="open-${e.id}" aria-label="${esc(e.title)} öffnen">Öffnen</button>
      <button class="icon-btn filled" data-plan="more" data-id="${e.id}" data-focus="more-${e.id}" aria-label="Optionen für ${esc(e.title)}" aria-haspopup="dialog">${icon("dots",26)}</button></div></article>`;
  }).join("")));
}
function showPlan(e){
  const initial=e?.at||Math.ceil((Date.now()+600000)/900000)*900000;
  modal(e?"Termin bearbeiten":"Termin planen",`<form id="planForm" class="stack">
    <label>Titel<input id="planName" type="text" required autofocus maxlength="95" value="${esc(e?.title)}" placeholder="z. B. Wochenrückblick"></label>
    <div class="grid"><label>Beginn vor Ort<input type="datetime-local" id="planStart" required value="${localDate(initial,true)}"></label>
    <label>Dauer in Minuten<input type="number" id="planLength" min="5" max="1440" step="1" value="${e?.duration||45}" required></label></div>
    <p class="note">${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)} · Der Raum öffnet, sobald du ihn startest.</p>
    <div class="two"><label>Wiederholung<select id="interval">${opts([[0,"Einmalig"],[1,"Täglich"],[7,"Wöchentlich"],[14,"Alle zwei Wochen"]],e?.days||0)}</select></label>
    <label id="countLabel">Termine insgesamt<input type="number" id="occurrences" value="${e?.repeat>1?e.repeat:4}" min="2" max="52" required></label></div>
    <label>Agenda, optional<textarea id="agenda" maxlength="1600" rows="3" placeholder="Was möchtet ihr klären?">${esc(e?.agenda)}</textarea></label>
    <label class="check"><input type="checkbox" id="approve" ${e?.approve===false?"":"checked"}> Warteraum mit Freigabe durch die Leitung</label>
    <p class="note">Die Einladung enthält Termin, Agenda und Link. Du wählst anschließend selbst, mit wem du sie teilst.</p>
    <p class="error" role="alert" id="planError"></p>
    <button class="primary" type="submit">${e?"Änderungen sichern":"Planen und einladen"}</button></form>`);
  const adjust=()=>{const once=!+$("interval").value;show("countLabel",!once);$("occurrences").disabled=once};
  on("interval","change",adjust);adjust();
  on("planForm","submit",async ev=>{
    ev.preventDefault();const title=textOf("planName"),date=textOf("planStart"),at=+new Date(date);
    if(!title||!Number.isFinite(at)||localDate(at,true)!==date)return say("planError","Gib Titel und eine gültige Ortszeit ein.");
    if((!e||at!==e.at)&&at<Date.now()-60000)return say("planError","Wähle einen Beginn in der Zukunft.");
    const days=+$("interval").value;
    const plan={id:e?.id||uid(),key:e?.key||network.newCode(),title,at,days,duration:+$("planLength").value,repeat:days?+$("occurrences").value:1,
      agenda:textOf("agenda"),approve:$("approve").checked,rev:(e?.rev||0)+1,created:e?.created||Date.now()};
    if(e&&e.at===at&&e.days===days&&e.repeat===plan.repeat)plan.times=daysOf(e);
    else plan.times=daysOf(plan);
    // If a series is shortened, recipients must also learn which stable UIDs disappeared.
    const all=[...(e?daysOf(e).map(t=>({at:t,duration:e.duration})):[]),...(e?.retired||[])];
    plan.retired=all.slice(plan.repeat);
    try{
      await updateKey(planKey(plan.id),old=>{if((e?.rev||0)!==(old?.rev||0))throw Error("Der Termin wurde im zweiten Tab geändert. Öffne ihn erneut.");return plan});
      section="next";dismiss();listPlans();planInvite(plan);
    }catch(err){say("planError",safeError(err))}
  });
}
function inviteText(e,link=roomURL(e.key)){
  return [e.title,dateText(nextDate(e))+" Uhr ("+Intl.DateTimeFormat().resolvedOptions().timeZone+") · "+e.duration+" Min.",
    e.repeat>1?"Serie mit "+e.repeat+" Terminen · "+(e.days===1?"täglich":e.days===7?"wöchentlich":"alle zwei Wochen"):"",e.agenda,"Im Browser beitreten",link].filter(Boolean).join("\n\n");
}
function icsString(entries,cancel=false){
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
  const quote=s=>String(s).replaceAll("\\","\\\\").replace(/([;,])/g,"\\$1").replace(/\r\n?|\n/g,"\\n");
  const fold=s=>{
    let row="",len=0;const te=new TextEncoder();
    for(const c of s){const n=te.encode(c).length;if(len+n>74){row+="\r\n ";len=1}row+=c;len+=n}
    return row;
  };
  const rows=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//GodModeAI2025//Konferenzraum//DE","CALSCALE:GREGORIAN"];
  // A file for import, with no fictitious organizer, recipients or scheduling method.
  for(const e of entries)[...daysOf(e).map(t=>({at:t,duration:e.duration})),...(e.retired||[])].forEach(({at:t,duration},i)=>{
    const cancelled=cancel||i>=e.repeat;
    const link=roomURL(e.key);
    rows.push("BEGIN:VEVENT","UID:"+e.id+"-"+i+"@konferenzraum.local","DTSTAMP:"+stamp(Date.now()),"SEQUENCE:"+(2*(e.rev||1)+Number(cancel)),
      "DTSTART:"+stamp(t),"DTEND:"+stamp(t+60000*duration),"SUMMARY:"+quote(e.title),"CLASS:PRIVATE","STATUS:"+(cancelled?"CANCELLED":"CONFIRMED"),
      "DESCRIPTION:"+quote([e.agenda,"Im Browser beitreten",link].filter(Boolean).join("\n\n")),"URL:"+link,"LOCATION:"+link,"END:VEVENT");
  });
  return [...rows,"END:VCALENDAR"].map(fold).join("\r\n")+"\r\n";
}
function exportCalendar(items,cancel=false){
  if(!items.length)return toast("Keine Einträge in dieser Ansicht.");
  download(icsString(items,cancel),cancel?"Absage.ics":"Konferenzraum.ics","text/calendar;charset=utf-8");
}
function planInvite(e){
  shareRoom(e.key,{title:e.title,intro:dateText(nextDate(e))+" Uhr · "+e.duration+" Minuten · Die Leitung öffnet den Raum zum Termin.",
    also:`<div class="row"><button id="invTextBtn">Einladung kopieren</button><button id="ics">Kalenderdatei (.ics)</button><a id="email" class="button" href="mailto:?subject=${encodeURIComponent(e.title)}&amp;body=${encodeURIComponent(inviteText(e))}">Mail entwerfen</a></div><p class="note">Die Einladung gilt für die ganze Serie. Änderungen und Absagen bitte erneut teilen. Die Kalenderdatei enthält auch entfallene Termine als Absage. Ein Relay-Raum hat einen eigenen Link.</p>`,
    setup:()=>{click("ics",()=>exportCalendar([e]));click("invTextBtn",()=>copyText(inviteText(e),"Einladung kopiert."))}});
}
function planMenu(e){
  const notes=getLocal("note:"+e.key,"");
  modal(e.title,`<p>${esc(dateText(nextDate(e)))} · ${e.duration} Minuten</p>
    ${e.agenda?'<p style="white-space:pre-wrap">'+esc(e.agenda)+'</p>':""}
    ${e.repeat>1?'<details><summary>Alle Termine</summary>'+daysOf(e).map(t=>'<p>'+dateText(t)+'</p>').join("")+'</details>':""}
    <button class="primary" id="inviteAgain">Einladen und Kalenderdatei</button>
    <button id="changePlan">Termin bearbeiten</button>
    ${notes?'<label>Persönliche Notizen<textarea readonly>'+esc(notes)+'</textarea></label><button id="takeNote">Notizen herunterladen</button>':""}
    <button id="cancelPlan">Absage als Kalenderdatei</button><button class="danger" id="deletePlan">Aus meinem Kalender löschen</button>`);
  click("changePlan",()=>showPlan(e));click("inviteAgain",()=>planInvite(e));click("cancelPlan",()=>exportCalendar([e],true));
  if(notes)click("takeNote",()=>download(notes,e.title+".txt","text/plain"));
  click("deletePlan",()=>confirmAction("Termin entfernen?","Der Termin „"+e.title+"“ und deine privaten Raumnotizen werden von diesem Gerät entfernt. Teile eine Absage separat. Mitschnitte bleiben erhalten.","Löschen",async()=>{
    try{
      await updateKey(planKey(e.id),old=>{
        if(old?.rev!==e.rev||getLocal("note:"+e.key,"")!==notes)throw Error("Der Termin oder die Notizen wurden in einem zweiten Tab geändert. Öffne den Eintrag erneut.");
        return undefined;
      });
      if(getLocal("note:"+e.key,"")===notes)setLocal("note:"+e.key,null);
    }catch(err){warnStorage(err)}
    listPlans();
  }));
}
function setupPlans(){
  say("todayText",dateText(Date.now(),{weekday:"long",day:"numeric",month:"long"}));
  click("plan",()=>showPlan());click("newPlan",()=>showPlan());click("now",()=>openLobby(true));
  on("joinForm","submit",e=>{
    e.preventDefault();const p=network.parseCode(textOf("joinText"));
    if(!p)return say("joinIssue","Dieser Raumcode passt nicht. Verwende den vollständigen KR-Code oder Einladungslink.");
    say("joinIssue","");openLobby(false,null,p.code);
  });
  delegate("calendar","list",s=>{section=s;listPlans()});
  delegate("schedule","plan",(kind,button)=>{
    const e=plans.find(x=>x.id===button.dataset.id);if(!e)return listPlans();
    if(kind==="open")openLobby(true,e);else planMenu(e);
  });
  click("savePlan",()=>exportCalendar(plans.filter(e=>inFuture(e)===(section==="next"))));
  window.addEventListener("focus",()=>{if(!$("startPage").hidden&&!box.open)listPlans()});
  const code=consumeLink();if(code)openLobby(false,null,code);else listPlans();
  window.addEventListener("hashchange",()=>{const c=consumeLink();if(c){if(!entry&&!call)openLobby(false,null,c);else toast("Beende zuerst den aktuellen Raum.")}});
}
