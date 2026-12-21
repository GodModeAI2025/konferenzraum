Object.assign(glyphs,{
  cam:"M5 5h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM16 10l6-4v12l-6-4",
  camOff:"M3 3l18 18M7 5h7q2 0 2 2v5l5-4v8M3 8v9q0 2 2 2h10",
  mic:"M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6",
  micOff:"M3 3l18 18M9 5a3 3 0 0 1 6 0v6M9 10v2a3 3 0 0 0 4 3M5 11q0 10 11 7m3-4v-3M12 19v3M9 22h6",
  language:"M2 5h12M8 3v2M5 8q2 6 6 7m1-10Q9 15 3 17m9 4 5-12 5 12m-8-4h6",
  pin:"m15 3 6 6m-2-2-5 5v4l-2 2-7-7 2-2h4l5-5M9 15l-6 6",
  stop:"M5 5h14v14H5Z",
  share:"M4 16H2V4h20v12h-2M6 20h12M12 17V8m-4 4 4-4 4 4",
  hand:"M6 14 3 11q-2-1 0-3 1-1 4 2V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 3l-3-7",
  smile:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 10v.5m6-.5v.5M9 15q3 3 6 0",
  leave:"M2 15c0-7 20-7 20 0l-1 3-5-2v-3q-4-1-8 0v3l-5 2Z"
});
$$("[data-icon]").forEach(node=>node.innerHTML=icon(node.dataset.icon));
const features={
  check:()=>[
    ["Kamera und Mikrofon",!!navigator.mediaDevices?.getUserMedia,"Prüfe HTTPS und die Rechte für diese Seite."],
    ["Audiomischung",!!audioClass,"Nutze einen Browser mit Web Audio."],
    ["Relay-Ton",!!audioClass?.prototype&&"audioWorklet" in audioClass.prototype,"Für Relay-Ton brauchst du AudioWorklet."],
    ["Bildschirm zeigen",!!navigator.mediaDevices?.getDisplayMedia,"Du kannst weiterhin anderen Präsentationen folgen."],
    ["Gemeinsamer Mitschnitt",canCapture(),"Die Aufzeichnung braucht MediaRecorder und Canvas Capture."],
    ["Bildübersetzung vorbereiten",!!HTMLCanvasElement.prototype.toBlob&&!!window.fetch,"Canvas und Fetch erforderlich. Der Test prüft keinen API-Zugang."]
  ],
  help:`<h3>Eine Besprechung ansetzen</h3><p>Plane einen Termin oder starte sofort. Im Vorraum kannst du Mikrofon und Kamera testen. Über „Einladen“ erhältst du Link und QR-Code. Die Leitung lässt den Tab für die Sitzung offen.</p>
    <h3>Ohne Konto teilnehmen</h3><p>Öffne den Link oder gib den Raumcode ein. Wähle einen Namen und stelle eine Beitrittsanfrage. Erst nach der Freigabe gibt es Zugriff auf die Sitzung. Wenn Ton fehlt, öffne unter „Mehr“ die Geräte und spiele einen Testton.</p>
    <h3>Bildschirm in einer anderen Sprache lesen</h3><p>Die präsentierende Person erlaubt die Bildübersetzung vor „Bildschirm oder Fenster wählen“. Du kannst als Zuschauer dann „Übersetzen“ wählen. Gib deine Sprache und einen eigenen Zugang an. Ein Einzelbild wird auf Wunsch oder bei Änderungen extern bearbeitet. Prüfe Zahlen und Details am Original.</p>
    <h3>Aufzeichnen und wieder öffnen</h3><p>Die Leitung kann unter „Mehr“ eine Aufnahme anfragen. Alle bestätigen einzeln. Eine Änderung der Gruppe beendet die Aufnahme. Im Verlauf bleiben lokale Termine und Notizen gespeichert. Bei einem Abbruch kannst du im Bereich „Mitschnitte“ die gesicherten Teile laden. Ein unvollständiges Video kann eine Reparatur erfordern.</p>
    <h3>Falls die Verbindung stockt</h3><p>Geräte mit funktionierendem WebRTC verwenden, einen eigenen TURN-Dienst eintragen oder im Vorraum ein Relay wählen. Teile dafür die neue Einladung mit allen. Ein direkter Raum nimmt bis zu acht Personen auf, das Relay bis zu vier. Der Upload der Leitung bestimmt die Qualität.</p>`,
  privacy:`<p>Termine mit Zugangscode, Notizen und bestätigte Videoteile speichert der Browser auf diesem Gerät. Anzeigename und Gerätefreigaben sind freiwillig. Chat und Dateien bleiben bis zum Verlassen im Arbeitsspeicher. Sichere sie bei Bedarf vorher. Private Notizen und KI-Ansichten gelangen weder in den Raum noch in den Mitschnitt. Wer den eigenen Tab als Ganzes teilt, kann dessen sichtbaren Inhalt trotzdem offenlegen.</p>
  <p>Nur mit Zustimmung der präsentierenden und betrachtenden Person sendet die Bildübersetzung Einzelbilder an die OpenAI-API oder das eingerichtete private Gateway. Bei Direktnutzung bleibt der Schlüssel im Arbeitsspeicher bis zum Stopp oder dem Anfragelimit. Browser-Erweiterungen und andere Skripte können auf diesen Speicher zugreifen. Ein Abbruch kann bereits übertragene Bilder nicht zurückholen.</p>`,
  webmcp:{name:"get_meeting_status",description:"Liest den Verbindungsstatus, die Zahl der Anwesenden sowie Freigabe und Mitschnitt",
    privacy:"Keine Namen, Codes, Bilder, Notizen oder Schlüssel.",example:"Wie viele Personen sind in meiner aktuellen Konferenz und läuft ein Mitschnitt?",
    read:()=>({verbunden:!!call?.link.ready,personen:call?.members.length||0,praesentation:!!call?.screen,mitschnitt:call?.recordStatus?.state==="live"})}
};
initApp();setupPlans();
click("home",()=>{clearMedia();entry=null;html("entryRoute","");html("preDevices","");page("startPage");listPlans()});
on("enterForm","submit",enterRoom);on("nick","input",()=>say("camOff",initials(textOf("nick")||"Du")));
click("previewMic",()=>toggleDevice("mic"));click("previewVid",()=>toggleDevice("cam"));
click("again",()=>{if(call){show("again",false);call.link.retry()}});
click("invite",()=>{if(call?.host)shareRoom(call.link.code,{intro:call.title+" · Bitte teile den Link nur mit eingeladenen Personen."})});
click("adjustGrid",viewMenu);
const sizeHeader=()=>$("callRoom").style.setProperty("--bar-h",Math.ceil($("bar").getBoundingClientRect().height)+"px");
if(window.ResizeObserver)new ResizeObserver(sizeHeader).observe($("bar"));
sizeHeader();
click("full",()=>toggleFull(document.documentElement));
const fullSupport=!!document.fullscreenEnabled&&!!$("stageViews").requestFullscreen;
show("expandStage",fullSupport);
click("expandStage",()=>$("stageViews").requestFullscreen().catch(()=>toast("Das Vollbild ist gesperrt.")));
click("shrinkStage",()=>toggleFull($("stageViews")));
document.addEventListener("fullscreenchange",()=>{
  say("full",document.fullscreenElement?"Vollbild beenden":"Vollbild");
  const big=document.fullscreenElement===$("stageViews");
  show("shrinkStage",big);if(big)$("shrinkStage").focus();
});
click("hideRail",()=>{const r=call;if(r){const kind=r.rail;openRail(r,"");($("btn-"+kind)||$("btn-more"))?.focus()}});
delegate("callControls","tool",toolClick);
delegate("people","person",moderate);
delegate("asks","answer",(a,btn)=>{
  const r=call,p=[...r.link.waiting].find(peer=>peer.key===btn.dataset.key);
  if(!p)return;if(a==="yes")grantSeat(r,p);else{r.link.deny(p);requests(r)}
});
delegate("votePane","vote",n=>{if(call?.poll)postMine({op:"vote",answer:+n,id:call.poll.id})});
delegate("recordAsk","capture",a=>{const r=call;if(!r?.recordStatus)return;
  if(r.host)stopRecording(r,"Mitschnitt beendet.");else postMine({op:"recordVote",allow:a==="ok",id:r.recordStatus.id});
});
on("chatForm","submit",e=>{e.preventDefault();const text=textOf("msg");if(!text||!call||!connected(call))return;
  postMine({op:"chat",text});$("msg").value="";
});
on("msg","keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("chatForm").requestSubmit()}});
on("chatFile","change",sendChatFile);
click("chatSave",()=>{if(!call?.history.length)return toast("Der Chat ist leer.");download(call.history.join("\n\n"),call.title+"-Chat.txt","text/plain")});
on("personalNotes","input",()=>{if(call)setLocal("note:"+call.route.key,$("personalNotes").value)});
click("notesSave",()=>download($("personalNotes").value,call.title+"-Notizen.txt","text/plain"));
click("endShare",stopPresentation);click("translate",editMenu);
click("showOriginal",()=>{const hidden=$("editedShare").hidden;show("editedShare",hidden);say("showOriginal",hidden?"Nur Original":"Übersetzung anzeigen")});
click("updateShot",()=>{if(shots)maybeShot(shots,true)});click("stopShots",destroyShots);
click("soundUnlock",async()=>{try{await call?.audio?.resume();show("soundUnlock",false)}catch{toast("Prüfe die Audio-Rechte für diese Seite.")}});
window.addEventListener("resize",()=>{if(call)renderControls(call)});
window.addEventListener("pagehide",()=>{if(call){destroyShots();stopRecording(call);call.link.stop();stopAudio(call)}clearMedia()});
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
window.addEventListener("beforeunload",e=>{if(call?.recordStatus){e.preventDefault();e.returnValue=""}});
