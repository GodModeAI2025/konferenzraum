const media={cam:null,mic:null,display:null,camChoice:"",micChoice:"",speaker:"",quality:720,noise:true,generation:{mic:0,cam:0}};
let meter=null;
const audioClass=window.AudioContext||window.webkitAudioContext;
function streamOf(t){return new MediaStream(t?[t]:[])}
function setVideo(el,t){
  if(el.srcObject?.getVideoTracks()[0]===t&&t)return;
  if(!t){if(el.srcObject)el.srcObject=null;return}
  el.srcObject=streamOf(t);el.muted=true;el.playsInline=true;el.play().catch(()=>{});
}
function labelDevice(type){return type==="cam"?"Kamera":"Mikrofon"}
async function toggleDevice(type){
  if(media[type])return disableMedia(type);
  if(type==="mic"&&myself(call||{members:[]})?.locked)return toast("Die Leitung hat das Mikrofon gesperrt.");
  await enableMedia(type);
}
async function enableMedia(type){
  const n=++media.generation[type],room=call,lobby=entry;
  if(!navigator.mediaDevices?.getUserMedia)return toast("Die Geräte sind hier nicht verfügbar. Öffne die HTTPS-Seite.");
  const which=media[type+"Choice"],device=which?{deviceId:{exact:which}}:{};
  const query=type==="cam"?{audio:false,video:{...device,width:{ideal:Math.round(media.quality*16/9)},height:{ideal:media.quality},frameRate:{ideal:24,max:30}}}:
    {video:false,audio:{...device,echoCancellation:true,noiseSuppression:media.noise,autoGainControl:true}};
  try{
    const tx=await navigator.mediaDevices.getUserMedia(query),track=tx.getTracks()[0];
    if(n!==media.generation[type]||room!==call||lobby!==entry||type==="mic"&&room&&myself(room)?.locked){tx.getTracks().forEach(t=>t.stop());return}
    const old=media[type];media[type]=track;
    track.onended=()=>{if(media[type]===track){disableMedia(type);media[type+"Choice"]="";toast(labelDevice(type)+" wurde getrennt. Wähle ein verfügbares Gerät.")}};
    old?.stop();devicesChanged(type);fillDevices();
  }catch(e){if(n===media.generation[type])toast(labelDevice(type)+(e.name==="NotAllowedError"?" wurde nicht freigegeben. Du kannst ohne dieses Gerät teilnehmen.":" ist nicht verfügbar. Prüfe Gerät und Browserrechte."),5600)}
}
function disableMedia(type,send=true){
  ++media.generation[type];const old=media[type];media[type]=null;old?.stop();
  devicesChanged(type,send);
}
function reportDevices(r){
  if(!r||!connected(r))return;
  postMine({op:"devices",mic:!!media.mic,cam:!!media.cam});
}
function devicesChanged(type,send=true){
  if(entry)showPreview();
  if(call){
    if(type==="mic")wireLocalAudio(call);
    if(send)reportDevices(call);
    renderTiles(call);attachTracks(call);renderControls(call);
  }
  showDeviceButtons();
}
function clearMedia(){
  ++media.generation.mic;++media.generation.cam;
  for(const key of ["mic","cam","display"]){media[key]?.stop();media[key]=null}
  closeMeter();$("preview").srcObject=null;
}
function closeMeter(){
  if(meter){clearInterval(meter.id);meter.ctx.close().catch(()=>{});meter=null}
  $("level").value=0;
}
function showPreview(){
  if(!entry)return;
  say("camOff",initials(textOf("nick")||"Du"));show("camOff",!media.cam);setVideo($("preview"),media.cam);
  for(const [id,key] of [["previewMic","mic"],["previewVid","cam"]]){
    html(id,icon(key+(media[key]?"":"Off"),19)+" "+labelDevice(key)+(media[key]?" an":" aus"));
    $(id).setAttribute("aria-pressed",!!media[key]);$(id).setAttribute("aria-label",labelDevice(key)+(media[key]?" an · ausschalten":" aus · einschalten"));
  }
  if(meter?.track===media.mic)return;
  closeMeter();
  if(media.mic&&audioClass){
    try{
      const ctx=new audioClass(),an=ctx.createAnalyser();
      ctx.createMediaStreamSource(streamOf(media.mic)).connect(an);ctx.resume().catch(()=>{});an.fftSize=512;
      meter={ctx,track:media.mic,id:setInterval(()=>$("level").value=Math.min(1,strength(an)*4),100)};
    }catch{}
  }
}
function strength(an){
  const data=new Float32Array(an.fftSize);an.getFloatTimeDomainData(data);
  let sum=0;for(const n of data)sum+=n*n;return Math.sqrt(sum/data.length);
}
function devices(id){
  const content=`<div class="stack tight">
    <label>Mikrofon<select id="chooseMic"></select></label>
    <label class="check"><input id="noise" type="checkbox" ${media.noise?"checked":""}> Rauschen reduzieren, wenn verfügbar</label>
    <label>Kamera<select id="chooseCam"></select></label>
    <label>Bildhöhe<select id="chooseQuality">${opts([[360,"360p · Daten sparen"],[720,"720p · Standard"],[1080,"1080p · hohe Auflösung"]],media.quality)}</select></label>
    <p class="note">Die Geräteliste zeigt Namen nach deiner Freigabe. Die Auflösung hängt von der Kamera ab.</p>
    <label id="speakerLabel">Tonausgabe<select id="chooseSpeaker"></select></label>
    <button id="toneCheck" type="button">Testton abspielen</button>
    <div id="deviceActions" class="row"><button id="microphone" type="button"></button><button id="camera" type="button"></button></div>
  </div>`;
  if(id)html(id,"<details><summary>Geräte einstellen</summary>"+content+"</details>");else modal("Geräte einstellen",content);
  show("deviceActions",!id);showDeviceButtons();
  for(const [key,dest] of [["mic","chooseMic"],["cam","chooseCam"]]){
    on(dest,"change",()=>{media[key+"Choice"]=$(dest).value;if(media[key])enableMedia(key)});
  }
  on("noise","change",()=>{media.noise=$("noise").checked;if(media.mic)enableMedia("mic")});
  on("chooseQuality","change",()=>{media.quality=+$("chooseQuality").value;if(media.cam)enableMedia("cam")});
  on("chooseSpeaker","change",async()=>{
    media.speaker=$("chooseSpeaker").value;
    if(call){try{await call.audio?.setSinkId(media.speaker)}catch{media.speaker="";toast("Tonausgabe über das Standardgerät.");fillDevices()}}
  });
  click("microphone",()=>toggleDevice("mic"));click("camera",()=>toggleDevice("cam"));
  click("toneCheck",async()=>{
    if(call){call.audio?.resume().catch(()=>{});return sound(call,"start",.12)}
    if(!audioClass)return toast("Der Browser unterstützt keinen Testton.");
    const ctx=new audioClass();
    try{if(media.speaker)await ctx.setSinkId(media.speaker);await ctx.resume();sound({audio:ctx},"start",.12)}
    catch{toast("Die Ausgabe ist nicht verfügbar. Wähle das Standardgerät.")}
    setTimeout(()=>ctx.close().catch(()=>{}),950);
  });
  fillDevices();
}
function showDeviceButtons(){
  if(!$("deviceActions"))return;
  for(const [id,key] of [["microphone","mic"],["camera","cam"]])say(id,labelDevice(key)+(media[key]?" ausschalten":" einschalten"));
}
async function fillDevices(){
  if(!$("chooseMic"))return;
  const list=await navigator.mediaDevices?.enumerateDevices?.().catch(()=>[])||[];
  if(!$("chooseMic"))return;
  for(const [kind,id,choice,title] of [["audioinput","chooseMic","micChoice","Mikrofon"],["videoinput","chooseCam","camChoice","Kamera"],["audiooutput","chooseSpeaker","speaker","Lautsprecher"]]){
    const row=list.filter(d=>d.kind===kind&&d.deviceId&&d.deviceId!=="default");
    if(media[choice]&&!row.some(d=>d.deviceId===media[choice]))media[choice]="";
    html(id,opts([["","Systemstandard"],...row.map((d,i)=>[d.deviceId,d.label||title+" "+(i+1)])],media[choice]));
  }
  show("speakerLabel",!!audioClass?.prototype.setSinkId);
}
navigator.mediaDevices?.addEventListener?.("devicechange",fillDevices);
function sound(r,key,volume=.07){
  const ctx=r?.audio;if(!ctx||ctx.state==="closed"||!Object.hasOwn(tones,key))return;
  const at=ctx.currentTime;
  tones[key].forEach((hz,i)=>{
    const tone=ctx.createOscillator(),v=ctx.createGain(),from=at+i*.11;
    tone.type="sine";tone.frequency.value=hz;
    v.gain.setValueAtTime(.0001,from);v.gain.exponentialRampToValueAtTime(volume,from+.014);v.gain.exponentialRampToValueAtTime(.0001,from+.32);
    tone.connect(v).connect(ctx.destination);tone.start(from);tone.stop(from+.35);
    tone.onended=()=>{v.disconnect();tone.disconnect()};
  });
}
function makeAudio(r){
  closeMeter();r.audioIns=new Map();r.buses=new Map();r.players=new Set();r.receivers=new Set();
  try{
    const a=r.audio=new audioClass({latencyHint:"interactive"});
    a.resume().catch(()=>toast("Aktiviere den Ton in den Geräteeinstellungen."));
    if(media.speaker)a.setSinkId?.(media.speaker).catch(()=>{media.speaker=""});
    r.allSound=a.createMediaStreamDestination();wireLocalAudio(r);
    if(r.relay)setupWorklet(r).catch(()=>toast("Relay-Audio nicht verfügbar."));
  }catch{toast("Audio konnte nicht initialisiert werden. Der Textchat bleibt verfügbar.")}
}
function wireLocalAudio(r){addInput(r,"self",media.mic)}
function addInput(r,key,track){
  const a=r.audio;if(!a)return;
  const old=r.audioIns.get(key);
  if(old){old.src?.disconnect();old.node.disconnect();old.an.disconnect();r.audioIns.delete(key)}
  if(track||r.relay&&key!=="self"){
    const node=a.createGain(),an=a.createAnalyser();an.fftSize=512;
    const src=track?a.createMediaStreamSource(streamOf(track)):null;
    src?.connect(node);node.connect(an);
    r.audioIns.set(key,{src,node,an,key});
  }
  routeAudio(r);
}
function routeAudio(r){
  for(const [key,o] of r.audioIns){
    o.node.disconnect();o.node.connect(o.an);
    const m=key==="self"?null:r.members.find(m=>m.id===key);
    const on=key==="self"?!!media.mic&&!!myself(r)?.mic:r.host?!!m?.mic&&!m.locked:true;
    if(!on)continue;
    if(key!=="self")o.node.connect(r.audio.destination);
    o.node.connect(r.allSound);
    for(const [to,output] of r.buses)if(key!==to&&(r.host||key==="self"))o.node.connect(output);
  }
}
function offerMedia(pc,l,host){
  if(host)return;
  pc.addTransceiver("audio",{direction:"sendrecv"});
  // Slot 0 carries the organizer. Slot 1 is reserved for presentation.
  for(let i=0;i<8;i++){
    const t=pc.addTransceiver("video",{direction:i<2?"sendrecv":"recvonly"});
    const available=globalThis.RTCRtpReceiver?.getCapabilities?.("video")?.codecs||[];
    const picks=available.filter(c=>/video\/(VP8|rtx|red|ulpfec)$/i.test(c.mimeType));
    if(picks.some(c=>/video\/vp8$/i.test(c.mimeType)))try{t.setCodecPreferences(picks)}catch{}
  }
}
function answerMedia(pc){
  let j=0;
  for(const t of pc.getTransceivers())t.direction=t.receiver.track.kind==="audio"||j++<2?"sendrecv":"sendonly";
}
function vTracks(p){return p?.peer?.getTransceivers().filter(t=>t.receiver.track.kind==="video")||[]}
function setupPeerMedia(r,p){
  if(!r.audio)return;
  const a=r.audio,rec=p.peer?.getTransceivers().find(t=>t.receiver.track.kind==="audio");
  const dest=a.createMediaStreamDestination();r.buses.set(p.key,dest);
  // Chromium needs an attached media element to start rendering a remote
  // audio track. The element stays muted. Only the mix-minus graph is audible.
  if(rec){
    const player=p.monitor=new Audio();
    player.muted=true;player.srcObject=streamOf(rec.receiver.track);
    r.receivers.add(player);player.play().catch(()=>{});
  }
  addInput(r,p.key,rec?.receiver.track);
  if(rec)rec.sender.replaceTrack(dest.stream.getAudioTracks()[0]).catch(()=>toast("Audiokanal konnte nicht starten."));
  if(r.relay)startVoice(r,p,dest);
  for(const t of vTracks(p))t.receiver.track.onunmute=()=>{if(isHere(r)){renderTiles(r);renderScreen(r)}};
}
function releasePeer(r,p){
  if(p.monitor){p.monitor.pause();p.monitor.srcObject=null;r.receivers.delete(p.monitor);p.monitor=null}
  p.playing=false;
  p.voiceNode?.disconnect();p.tap?.disconnect();if(p.voiceNode)p.voiceNode.port.onmessage=null;
  r.buses?.get(p.key)?.stream.getTracks().forEach(t=>t.stop());
  r.buses?.delete(p.key);
  const old=r.audioIns?.get(p.key);
  if(old){old.src?.disconnect();old.node.disconnect();old.an.disconnect();r.audioIns.delete(p.key)}
  routeAudio(r);
}
function tracksFor(r,p){
  if(!r.host)return [media.cam,media.display];
  const slots=[media.cam,displayTrack(r)];
  for(let i=1;i<=7;i++){
    if(i===p.seat)continue;
    const m=bySeat(r,i);
    slots.push(m?.cam?vTracks(peerFor(r,m.id))[0]?.receiver.track||null:null);
  }
  if(r.screen?.id===p.key)slots[1]=null;
  return slots;
}
function cameraTrack(r,m){
  if(m.id===r.me)return media.cam;
  if(r.host)return vTracks(peerFor(r,m.id))[0]?.receiver.track;
  const own=myself(r)?.seat;
  return vTracks(r.link.gate)[m.seat===0?0:m.seat<own?m.seat+1:m.seat]?.receiver.track;
}
function displayTrack(r){
  if(!r.screen)return null;
  if(r.screen.id===r.me)return media.display;
  return vTracks(r.host?peerFor(r,r.screen.id):r.link.gate)[1]?.receiver.track;
}
function attachTracks(r){
  routeAudio(r);
  if(r.relay||!r.joined)return;
  for(const p of r.link.peers){
    const src=tracksFor(r,p),tx=vTracks(p);
    for(const [i,t] of tx.entries()){
      if(!r.host&&i>=2)continue;
      const next=src[i]||null;if(t.sent===next)continue;
      t.sent=next;
      t.chain=(t.chain||Promise.resolve()).then(async()=>{
        if(!isHere(r)||p.gone||t.sent!==next)return;
        try{await t.sender.replaceTrack(next)}
        catch{if(isHere(r)&&!p.gone){t.sent=undefined;toast("Ein Bildkanal konnte nicht wechseln. Prüfe die Kamerawahl.")}}
      });
    }
  }
}
function startLevels(r){
  r.levelTimer=setInterval(()=>{
    if(!isHere(r))return;
    if(r.audio?.state==="suspended")show("soundUnlock",true);
    let loudest=null,best=.028;
    for(const [key,v] of r.audioIns){
      const lev=strength(v.an),id=key==="self"?r.me:key;
      const tile=r.tiles.get(id);if(tile)tile.root.classList.toggle("strong",lev>.025&&!!r.members.find(m=>m.id===id)?.mic);
      if(lev>best&&tile){loudest=id;best=lev}
      if(r.host&&tile&&lev>.025&&r.members.find(m=>m.id===id)?.mic)
        r.link.broadcast({op:"speaking",id});
    }
    if(loudest)focusSpeaker(r,loudest);
  },300);
  if(r.relay)r.frameTimer=setInterval(()=>sendStills(r),360);
}
function focusSpeaker(r,id){
  if(r.view!=="speaker"||r.pin||r.spot||Date.now()-(r.speakerAt||0)<1800)return;
  r.speakerAt=Date.now();r.speaker=id;renderTiles(r);
}
function stopAudio(r){
  clearInterval(r.levelTimer);clearInterval(r.frameTimer);
  for(const receiver of r.receivers){receiver.pause();receiver.srcObject=null}
  r.receivers.clear();
  for(const player of r.players){player.port.onmessage=null;player.disconnect()}
  for(const dest of r.buses.values())dest.stream.getTracks().forEach(t=>t.stop());
  r.audio?.close().catch(()=>{});
}
async function setupWorklet(r){
  const js=`class Voice extends AudioWorkletProcessor{
    constructor(){super();this.q=0;this.p=0;this.buf=new Int16Array(800)}
    process(input){
      const data=input[0][0];if(!data)return true;
      for(let i=0;i<data.length;i++){this.q+=16000;if(this.q>=sampleRate){
        this.q-=sampleRate;this.buf[this.p++]=Math.max(-32767,Math.min(32767,data[i]*32767));
        if(this.p===this.buf.length){this.p=0;this.port.postMessage(this.buf.buffer)}
      }}return true;
    }
  }registerProcessor("mix-minus",Voice);`;
  const url=URL.createObjectURL(new Blob([js],{type:"text/javascript"}));
  r.worklet=r.audio.audioWorklet?.addModule(url);
  try{await r.worklet}finally{URL.revokeObjectURL(url)}
}
async function startVoice(r,p,dest){
  try{
    await r.worklet;if(!isHere(r)||p.gone)return;
    const node=p.voiceNode=new AudioWorkletNode(r.audio,"mix-minus");
    r.players.add(node);
    (p.tap=r.audio.createMediaStreamSource(dest.stream)).connect(node).connect(r.audio.destination);
    node.port.onmessage=ev=>{
      if(!isHere(r)||p.gone||p.bufferedAmount>80000||p.out.length)return;
      // Mic-off periods (including perfectly silent mix buses) use no relay bandwidth.
      if(!new Int16Array(ev.data).some(v=>v!==0))return;
      sendMedia(p,{op:"voice",data:btoa(String.fromCharCode(...new Uint8Array(ev.data)))});
    };
  }catch{toast("Audio im Relay braucht einen Browser mit AudioWorklet.")}
}
// The relay writer may accept more than the remote browser can process. Bound the
// unacknowledged media window so that a stop command does not queue behind old frames.
function sendMedia(p,msg){
  const voice=msg.op==="voice",key=voice?"soundNo":"imageNo",n=(p[key]||0)+1;
  if(n-(p[key+"Ack"]||0)>(voice?11:3))return;
  if(p.send({...msg,seq:n}))p[key]=n;
}
function relayReceive(r,p,x){
  if(!r.relay||!p.accepted)return;
  if(x.op==="received"){
    const k=x.voice?"soundNo":"imageNo";
    if(Number.isSafeInteger(x.seq)&&x.seq<=p[k]&&x.seq>(p[k+"Ack"]||0))p[k+"Ack"]=x.seq;
    return;
  }
  if(Number.isSafeInteger(x.seq))p.send({op:"received",voice:x.op==="voice",seq:x.seq});
  if(x.op==="voice"){
    const input=r.audioIns.get(p.key);if(!input||typeof x.data!=="string"||x.data.length!==2136)return;
    const v=new Int16Array(Uint8Array.from(atob(x.data),c=>c.charCodeAt(0)).buffer);
    if(v.length!==800)return;
    const a=r.audio,t=a.currentTime;
    if((p.next||0)>t+.38)return;
    const node=a.createBufferSource(),buf=a.createBuffer(1,v.length,16000);
    buf.copyToChannel(Float32Array.from(v,x=>x/32767),0);node.buffer=buf;
    node.connect(input.node);const start=Math.max(p.next||0,t+.017);node.start(start);p.next=start+.05;
    node.onended=()=>node.disconnect();return;
  }
  const id=r.host?p.key:x.id,m=r.members.find(y=>y.id===id);
  if(!m||typeof x.url!=="string"||x.url.length>99000||!/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(x.url))return;
  if(x.screen?(r.screen?.id!==id||r.screen.token!==x.token):!m.cam)return;
  const canvas=x.screen?$("screenStill"):r.tiles.get(id)?.canvas;
  if(!canvas)return;
  if(r.host)for(const to of r.link.peers)if(to!==p&&to.bufferedAmount<52000&&!to.out.length)sendMedia(to,{...x,id});
  const im=new Image();
  im.onload=()=>{
    if(!isHere(r)||!canvas.isConnected||x.screen&&r.screen?.token!==x.token||im.width>1920||im.height>1440)return;
    canvas.width=im.width;canvas.height=im.height;canvas.getContext("2d").drawImage(im,0,0);
    if(x.screen){r.shareFrame=x.token;r.lastFrameAt=Date.now()}
  };
  im.src=x.url;
}
function sendStills(r){
  if(!isHere(r)||!r.joined||!r.link.peers.size)return;
  const frame=(v,screen)=>{
    if(!v||v.readyState<2||!v.videoWidth)return;
    const c=document.createElement("canvas");
    c.width=Math.min(screen?1152:352,v.videoWidth);c.height=Math.min(1300,Math.round(v.videoHeight*c.width/v.videoWidth));
    c.getContext("2d").drawImage(v,0,0,c.width,c.height);
    let url=c.toDataURL("image/jpeg",.69);if(url.length>96000)url=c.toDataURL("image/jpeg",.36);
    if(url.length<99000)for(const p of r.link.peers)if(!p.out.length&&p.bufferedAmount<65000)sendMedia(p,{op:"still",screen,url,id:r.me,token:screen?r.screen.token:null});
  };
  if(media.cam)frame(r.tiles.get(r.me)?.video,false);
  if(media.display&&r.screen?.id===r.me)frame($("screen"),true);
}
