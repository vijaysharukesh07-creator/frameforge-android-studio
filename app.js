import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const $ = id => document.getElementById(id);
let viewport = $("characterViewport");
let renderer, scene, camera, pod, stars, clock, playing=true, raf=0, startTime=0;
let audioVoiceUrl=null, audioMusicUrl=null, mediaRecorder=null, recordedChunks=[];
let characterRoot=null, characterParts={}, characterMotion="idle";
let approvedCharacters=JSON.parse(localStorage.getItem("frameforge.characters")||"[]");
const lowMemory = true; // conservative default for Galaxy M35 / 4 GB RAM
const state = {title:"Escape from the Void",motion:"cinematic",atmosphere:"space",cameraMove:"push",quality:"preview"};

function cpart(parent,geo,mat,pos,scale){const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(scale)m.scale.set(...scale);parent.add(m);return m;}
function cmat(color,rough=.6,metal=.1){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});}
function buildCharacter(){
 if(!scene)return;
 if(characterRoot){scene.remove(characterRoot);characterRoot.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 const stylized=$("characterStyle").value==="stylized",build=$("characterBuild").value,hair=$("characterHair").value;
 const body=cmat($("costumeColor").value,stylized?.5:.3,stylized?.15:.55),gold=cmat($("accentColor").value,.35,.65),skin=cmat("#a8795d",.7),dark=cmat("#171c27",.8);
 const wide=build==="powerful"?1.25:build==="lean"?.82:1;
 characterRoot=new THREE.Group();characterRoot.position.set(0,-1.15,1.25);scene.add(characterRoot);
 const torso=new THREE.Group();torso.position.y=1.55;characterRoot.add(torso);
 cpart(torso,new THREE.CapsuleGeometry(stylized?.45:.34,.78,4,10),body,[0,0,0],[wide,1,stylized?.78:.9]);
 cpart(torso,new THREE.BoxGeometry(.82,.17,.48),gold,[0,.43,0]);
 cpart(torso,new THREE.BoxGeometry(.2,.48,.08),gold,[0,0,.3]);
 cpart(torso,new THREE.CylinderGeometry(.12,.15,.2,10),skin,[0,.55,0]);
 const head=new THREE.Group();head.position.y=.88;torso.add(head);
 cpart(head,new THREE.SphereGeometry(stylized?.36:.3,18,14),skin,[0,0,0],[.9,1.12,.85]);
 if(hair==="crown"){cpart(head,new THREE.SphereGeometry(.34,12,8),dark,[0,.17,0],[1.1,.6,1]);cpart(head,new THREE.BoxGeometry(.72,.12,.16),gold,[0,.24,.22]);}
 if(hair==="short")cpart(head,new THREE.SphereGeometry(.32,12,8),dark,[0,.2,-.02],[1,.48,.95]);
 if(hair==="hood")cpart(head,new THREE.SphereGeometry(.43,14,10),dark,[0,.02,-.1],[1.12,1.16,1.05]);
 const eyes=cmat("#101722",.3);[-.12,.12].forEach(x=>cpart(head,new THREE.SphereGeometry(.035,8,6),eyes,[x,.04,.28]));
 characterParts={arms:[],legs:[],torso};
 for(const s of [-1,1]){
  const arm=new THREE.Group();arm.position.set(s*.45,.34,0);torso.add(arm);characterParts.arms.push({pivot:arm,side:s});
  cpart(arm,new THREE.SphereGeometry(.2,10,8),body,[0,0,0]);cpart(arm,new THREE.CapsuleGeometry(.11,.48,4,8),body,[0,-.34,0]);cpart(arm,new THREE.SphereGeometry(.11,8,6),skin,[0,-.67,0]);
  const leg=new THREE.Group();leg.position.set(s*.2,-.48,0);characterRoot.add(leg);characterParts.legs.push({pivot:leg,side:s});
  cpart(leg,new THREE.CapsuleGeometry(.14,.55,4,8),body,[0,-.35,0]);cpart(leg,new THREE.BoxGeometry(.26,.15,.4),dark,[0,-.7,.08]);
 }
 $("characterPreviewName").textContent=$("characterName").value||"Unnamed";
 $("characterPreviewStyle").textContent=stylized?"Stylized 3D":"Realistic 3D";
 $("characterStatus").textContent="Character rebuilt. Review and approve when ready.";
}
function animateCharacter(t){
 if(!characterParts.arms)return;
 const amount=characterMotion==="walk"?.65:.06;
 characterParts.arms.forEach(({pivot,side})=>pivot.rotation.x=Math.sin(t*3+(side>0?Math.PI:0))*amount);
 characterParts.legs.forEach(({pivot,side})=>pivot.rotation.x=characterMotion==="walk"?Math.sin(t*3+(side>0?Math.PI:0))*.52:0);
 characterParts.torso.rotation.y=Math.sin(t*.7)*.03;
}
function recordCharacter(){return {name:$("characterName").value||"Unnamed",style:$("characterStyle").value,build:$("characterBuild").value,head:$("characterHair").value,costume:$("costumeColor").value,accent:$("accentColor").value,notes:$("characterNotes").value,approvedAt:new Date().toISOString()};}
function renderApproved(){
 const box=$("approvedCharacters");box.innerHTML="";
 approvedCharacters.forEach(c=>{const row=document.createElement("div");row.className="approved-item";const label=document.createElement("span");label.textContent=c.name+" · "+c.style;const load=document.createElement("button");load.textContent="Load";load.onclick=()=>{$("characterName").value=c.name;$("characterStyle").value=c.style;$("characterBuild").value=c.build;$("characterHair").value=c.head;$("costumeColor").value=c.costume;$("accentColor").value=c.accent;$("characterNotes").value=c.notes||"";buildCharacter();};row.append(label,load);box.append(row);});
}
function init3D(){
  try{
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030711);
    scene.fog = new THREE.FogExp2(0x030711,0.018);
    camera = new THREE.PerspectiveCamera(48,1,0.1,160);
    camera.position.set(0,2.4,10);
    renderer = new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:"low-power",preserveDrawingBuffer:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.15;
    viewport.prepend(renderer.domElement);
    $("loading").remove();

    scene.add(new THREE.HemisphereLight(0x9bbcff,0x101322,1.3));
    const key = new THREE.DirectionalLight(0x8ebeff,2.1); key.position.set(4,6,5); scene.add(key);
    const rim = new THREE.PointLight(0x24c9bb,22,24); rim.position.set(-4,1,-3); scene.add(rim);

    const planet = new THREE.Mesh(new THREE.SphereGeometry(2.1,24,16),new THREE.MeshStandardMaterial({color:0x142d49,roughness:.9,metalness:.1}));
    planet.position.set(-4,-1,-5); scene.add(planet);
    const planetGlow = new THREE.Mesh(new THREE.SphereGeometry(2.16,20,12),new THREE.MeshBasicMaterial({color:0x183f69,transparent:true,opacity:.13,side:THREE.BackSide}));
    planetGlow.position.copy(planet.position);scene.add(planetGlow);

    pod = new THREE.Group();
    const bodyMat=new THREE.MeshStandardMaterial({color:0x8799a8,metalness:.72,roughness:.32});
    const darkMat=new THREE.MeshStandardMaterial({color:0x182331,metalness:.55,roughness:.4});
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.42,.55,2.6,10),bodyMat);body.rotation.z=Math.PI/2;pod.add(body);
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.43,.9,10),bodyMat);nose.rotation.z=-Math.PI/2;nose.position.x=1.72;pod.add(nose);
    const tail=new THREE.Mesh(new THREE.ConeGeometry(.5,.55,8),darkMat);tail.rotation.z=Math.PI/2;tail.position.x=-1.55;pod.add(tail);
    const windowMat=new THREE.MeshStandardMaterial({color:0x55d9e8,emissive:0x167b91,emissiveIntensity:1.2,metalness:.4,roughness:.2});
    const windowMesh=new THREE.Mesh(new THREE.SphereGeometry(.23,12,8),windowMat);windowMesh.scale.set(.25,1,1);windowMesh.position.set(.2,.37,.28);pod.add(windowMesh);
    for(let i=0;i<3;i++){const fin=new THREE.Mesh(new THREE.BoxGeometry(.55,.12,.8),darkMat);fin.position.set(-.8,-.48,0);fin.rotation.x=i*Math.PI*2/3;pod.add(fin);}
    pod.position.set(.1,.2,0);scene.add(pod);

    const count=lowMemory?420:900, positions=new Float32Array(count*3);
    for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*65;positions[i*3+1]=(Math.random()-.5)*40;positions[i*3+2]=(Math.random()-.5)*65-12;}
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(positions,3));
    stars=new THREE.Points(geo,new THREE.PointsMaterial({color:0xc5dcff,size:.075,sizeAttenuation:true}));scene.add(stars);
    clock=new THREE.Clock();
    resize();window.addEventListener("resize",resize);animate();
    $("renderStatus").textContent="3D READY";
  }catch(err){$("loading").textContent="3D could not start: "+err.message;$("renderStatus").textContent="ERROR";}
}
function resize(){
  if(!renderer)return;
  const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
}
function animate(){
  raf=requestAnimationFrame(animate);
  const t=clock?clock.getElapsedTime():0;
  if(playing&&pod){
    if(state.motion==="cinematic"){pod.position.y=.2+Math.sin(t*.55)*.22;pod.rotation.z=Math.sin(t*.3)*.035;pod.rotation.y=Math.sin(t*.18)*.1;}
    if(state.motion==="orbit"){pod.position.x=Math.sin(t*.45)*1.3;pod.position.y=.2+Math.cos(t*.45)*.5;pod.rotation.y=t*.35;}
    if(state.motion==="rise"){pod.position.y=.2+Math.sin(t*.25)*1.1;}
    if(state.motion==="still"){pod.position.set(.1,.2,0);pod.rotation.set(0,0,0);}
    if(state.cameraMove==="push")camera.position.z=10-Math.min(t*.06,1.8);
    if(state.cameraMove==="orbit"){camera.position.x=Math.sin(t*.12)*2.1;camera.lookAt(0,0,0);}
    else camera.lookAt(0,0,0);
    if(stars)stars.rotation.y=t*.003;
    animateCharacter(t);
  }
  renderer.render(scene,camera);
}
function applySettings(){
  state.title=$("sceneTitle").value;state.motion=$("motion").value;state.atmosphere=$("atmosphere").value;state.cameraMove=$("cameraMove").value;
  if(state.atmosphere==="mist"){scene.background.set(0x18212a);scene.fog.color.set(0x18212a);scene.fog.density=.035;}
  else if(state.atmosphere==="night"){scene.background.set(0x080b19);scene.fog.color.set(0x080b19);scene.fog.density=.025;}
  else{scene.background.set(0x030711);scene.fog.color.set(0x030711);scene.fog.density=.018;}
  camera.position.set(0,2.4,10);$("renderStatus").textContent="SCENE UPDATED";
}
$("playBtn").onclick=()=>{playing=!playing;$("playBtn").textContent=playing?"Ⅱ Pause":"▶ Play";};
$("resetBtn").onclick=()=>{camera.position.set(0,2.4,10);camera.lookAt(0,0,0);};
$("applyScene").onclick=applySettings;
document.querySelectorAll(".tab").forEach(btn=>btn.onclick=()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));
  document.querySelectorAll(".panel").forEach(x=>x.classList.toggle("active",x.id===btn.dataset.tab));
  if(renderer){viewport=btn.dataset.tab==="character"?$("characterViewport"):$("viewport");viewport.appendChild(renderer.domElement);if(pod)pod.visible=btn.dataset.tab!=="character";if(characterRoot)characterRoot.visible=btn.dataset.tab==="character";if(btn.dataset.tab==="character"){camera.position.set(0,.45,7.2);camera.lookAt(0,-.45,0);}else{camera.position.set(0,2.4,10);camera.lookAt(0,0,0);}resize();}
});
$("quality").onchange=()=>{$("resLabel").textContent=$("quality").value==="preview"?"1280 × 720":"1920 × 1080";};

function setAudio(inputId,playerId,which){
  $(inputId).onchange=e=>{
    const file=e.target.files[0];if(!file)return;
    const url=URL.createObjectURL(file);$(playerId).src=url;
    if(which==="voice")audioVoiceUrl=url;else audioMusicUrl=url;
  };
}
setAudio("voiceFile","voicePlayer","voice");setAudio("musicFile","musicPlayer","music");
$("musicVol").oninput=()=>{$("musicVolOut").textContent=$("musicVol").value+"%";$("musicPlayer").volume=Number($("musicVol").value)/100;};

$("directorBtn").onclick=async()=>{
  const key=$("apiKey").value.trim(), brief=$("brief").value.trim(), out=$("directorOutput");
  if(!key||!brief){out.textContent="Add a Gemini API key and a scene brief first.";return;}
  out.textContent="Asking Gemini for scene direction…";
  try{
    const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key="+encodeURIComponent(key),{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({contents:[{parts:[{text:"Act as a cinematic 3D film director. Return a concise shot plan with environment, subject, action, camera, lighting, atmosphere, sound cues and duration. Do not output executable code. Brief: "+brief}]}]})
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error?.message||"Gemini request failed");
    out.textContent=data.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("\n")||"No direction returned.";
  }catch(e){out.textContent="Request failed: "+e.message;}
};

function canvasStream(canvas,fps){
  if(!canvas.captureStream)throw new Error("Canvas recording is not supported by this browser.");
  return canvas.captureStream(fps);
}
$("renderBtn").onclick=async()=>{
  if(!renderer){$("exportMessage").textContent="3D renderer is unavailable.";return;}
  if(!window.MediaRecorder){$("exportMessage").textContent="MediaRecorder is not supported in this browser.";return;}
  const seconds=Math.max(3,Math.min(30,Number($("duration").value)||8));
  const final=$("quality").value==="final";
  const width=final?1920:1280,height=final?1080:720;
  $("renderBtn").disabled=true;$("downloadLink").hidden=true;$("progressBar").style.width="0%";
  $("exportMessage").textContent="Preparing render. Keep this page open and prevent the phone from sleeping.";
  try{
    const oldSize=new THREE.Vector2();renderer.getSize(oldSize);
    const oldRatio=renderer.getPixelRatio();
    // Keep mobile memory bounded: render at requested dimensions but cap pixel ratio.
    renderer.setPixelRatio(1);renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
    const stream=canvasStream(renderer.domElement,24);
    const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
    if(!mime)throw new Error("No supported WebM recording format was found.");
    recordedChunks=[];mediaRecorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:final?6500000:3500000});
    mediaRecorder.ondataavailable=e=>{if(e.data&&e.data.size)recordedChunks.push(e.data);};
    const done=new Promise(resolve=>mediaRecorder.onstop=resolve);
    const start=performance.now();mediaRecorder.start(500);
    const oldPlaying=playing;playing=true;
    await new Promise(resolve=>{
      function tick(now){
        const p=Math.min(1,(now-start)/(seconds*1000));$("progressBar").style.width=Math.round(p*100)+"%";
        if(p<1)requestAnimationFrame(tick);else resolve();
      }requestAnimationFrame(tick);
    });
    mediaRecorder.stop();await done;stream.getTracks().forEach(t=>t.stop());playing=oldPlaying;
    const blob=new Blob(recordedChunks,{type:mime}),url=URL.createObjectURL(blob);
    $("downloadLink").href=url;$("downloadLink").download=(state.title||"cinematic-scene").replace(/[^a-z0-9-_]+/gi,"-")+".webm";$("downloadLink").hidden=false;
    $("exportMessage").textContent=`Render complete · ${(blob.size/1048576).toFixed(1)} MB · WebM. MP4 conversion is not included.`;
  }catch(e){$("exportMessage").textContent="Render failed: "+e.message;}
  finally{
    renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);camera.aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);camera.updateProjectionMatrix();$("renderBtn").disabled=false;
  }
};

function projectData(){return {app:"FrameForge Mobile",version:1,state,brief:$("brief").value,quality:$("quality").value,duration:$("duration").value};}
$("saveProject").onclick=()=>{
  const blob=new Blob([JSON.stringify(projectData(),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="frameforge-project.json";a.click();URL.revokeObjectURL(url);
};
$("loadProject").onchange=async e=>{
  try{const data=JSON.parse(await e.target.files[0].text());Object.assign(state,data.state||{});
    $("sceneTitle").value=state.title||"";$("motion").value=state.motion||"cinematic";$("atmosphere").value=state.atmosphere||"space";$("cameraMove").value=state.cameraMove||"push";$("brief").value=data.brief||"";$("quality").value=data.quality||"preview";$("duration").value=data.duration||8;applySettings();
  }catch(err){alert("Could not load project settings: "+err.message);}
};
init3D();
if(pod)pod.visible=false;
buildCharacter();renderApproved();
$("buildCharacter").onclick=buildCharacter;
["characterStyle","characterBuild","characterHair"].forEach(id=>$(id).onchange=buildCharacter);
["costumeColor","accentColor"].forEach(id=>$(id).oninput=buildCharacter);
$("characterName").oninput=()=>{$("characterPreviewName").textContent=$("characterName").value||"Unnamed";};
$("approveCharacter").onclick=()=>{const c=recordCharacter();approvedCharacters=approvedCharacters.filter(x=>x.name!==c.name);approvedCharacters.push(c);localStorage.setItem("frameforge.characters",JSON.stringify(approvedCharacters));renderApproved();$("characterStatus").textContent="Approved and saved on this device.";};
$("characterIdle").onclick=()=>{characterMotion="idle";$("characterStatus").textContent="Idle preview selected.";};
$("characterWalk").onclick=()=>{characterMotion="walk";$("characterStatus").textContent="Walk preview selected.";};
$("exportCharacter").onclick=()=>{const blob=new Blob([JSON.stringify(recordCharacter(),null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="character-design.json";a.click();URL.revokeObjectURL(url);};

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});

let deferredPrompt;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").hidden=false;});
$("installBtn").onclick=async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").hidden=true;};
