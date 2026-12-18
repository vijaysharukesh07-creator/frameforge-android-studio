import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { clone as cloneSkinned } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/SkeletonUtils.js";

const $=id=>document.getElementById(id),rig=()=>window.FrameForgeRig;
const host=$("viewport");
if(host){
 const panel=document.createElement("section");panel.className="sequence-engine";panel.innerHTML=`
 <h2>FrameForge · Cinematic Sequencer</h2>
 <p class="hint">One project timeline for camera moves, scene changes, character performance, atmosphere, narration cues and deterministic frame export.</p>
 <div class="two"><label>Project FPS<select id="seqFps"><option>24</option><option>25</option><option>30</option></select></label><label>Output<select id="seqSize"><option value="720">720p · mobile-safe</option><option value="1080">1080p · high load</option></select></label></div>
 <div class="two"><label>Sequence duration (seconds)<input id="seqDuration" type="number" min="1" max="1800" value="30"></label><label>Scene preset<select id="seqEnvironment"><option value="space">Deep space</option><option value="ruins">Ancient ruins</option><option value="storm">Storm / ash</option><option value="ocean">Deep ocean</option></select></label></div>
 <div class="two"><button id="seqConnect" class="ghost">Connect rigged character</button><button id="seqAddShot" class="ghost">Add camera key from Rig Lab</button></div>
 <h3>Camera animation</h3>
 <div class="two"><label>Camera key time (sec)<input id="seqCamTime" type="number" min="0" step=".1" value="0"></label><label>Transition (sec)<input id="seqTransition" type="number" min="0" step=".1" value="1.5"></label></div>
 <button id="seqAddCamera" class="ghost full-width">Capture current camera as key</button><div id="seqCameraList" class="seq-list"></div>
 <h3>Scene / action cue timeline</h3>
 <div class="two"><label>Cue time (sec)<input id="seqCueTime" type="number" min="0" step=".1" value="0"></label><label>Cue type<select id="seqCueType"><option value="scene">Change environment</option><option value="action">Character action / frame</option><option value="effect">Environment effect</option></select></label></div>
 <div class="two"><label>Value<select id="seqCueValue"><option value="space">Space</option><option value="ruins">Ruins</option><option value="storm">Storm</option><option value="ocean">Ocean</option><option value="embers">Embers</option><option value="snow">Snow / debris</option><option value="dust">Dust / mist</option><option value="impact">Impact burst</option></select></label><label>Character frame<input id="seqActorFrame" type="number" min="1" max="240" value="1"></label></div>
 <label>Cue note / narration phrase<input id="seqCueNote" placeholder="e.g. Doom enters the shattered throne room"></label>
 <button id="seqAddCue" class="ghost full-width">Add timed cue</button><div id="seqCueList" class="seq-list"></div>
 <h3>Narration synchronization</h3>
 <label>Narration audio<input id="seqVoice" type="file" accept="audio/*"></label>
 <label>Music / ambience<input id="seqMusic" type="file" accept="audio/*"></label>
 <div class="two"><label>Voice gain <output id="seqVoiceOut">100%</output><input id="seqVoiceGain" type="range" min="0" max="150" value="100"></label><label>Music gain <output id="seqMusicOut">12%</output><input id="seqMusicGain" type="range" min="0" max="100" value="12"></label></div>
 <label><input id="seqDuck" type="checkbox" checked> Automatically duck music under narration</label>
 <p class="hint">Add narration cues at exact timestamps to trigger scene, camera, effect and character changes. Cues can be imported from a JSON transcript timing file.</p>
 <label>Import timed cue JSON<input id="seqCueImport" type="file" accept=".json,application/json"></label>
 <h3>Atmosphere & render quality</h3>
 <div class="two"><label>Particle amount<input id="seqParticles" type="range" min="0" max="5000" step="100" value="900"></label><label>Fog density<input id="seqFog" type="range" min="0" max=".04" step=".001" value=".009"></label></div>
 <div class="two"><label>Exposure<input id="seqExposure" type="range" min=".5" max="2" step=".05" value="1"></label><label>Render scale<input id="seqScale" type="range" min=".5" max="1" step=".05" value=".75"></label></div>
 <label>PNG batch start frame<input id="seqFrameStart" type="number" min="1" value="1"></label>\n <div class="two"><button id="seqPreview" class="primary">Preview full sequence</button><button id="seqStop" class="ghost">Stop</button></div>
 <div class="two"><button id="seqRenderMp4" class="primary">Render MP4</button><button id="seqRenderFrames" class="ghost">Export PNG frame batch</button></div>
 <button id="seqSave" class="ghost full-width">Export complete project JSON</button>
 <label>Load project JSON<input id="seqLoad" type="file" accept=".json,application/json"></label>
 <div class="progress"><div id="seqProgress"></div></div><p id="seqStatus" class="hint">Create camera keys and timed cues. Import a real rigged GLB to animate a character.</p>
 <a id="seqDownload" hidden>Download rendered output</a>
 <p class="hint">MP4 uses browser hardware encoding when supported. PNG batches are frame-stepped and packaged locally. This is not Blender Cycles/path tracing; advanced authored assets, physics, simulation and cloud render-farm capacity still require external production resources.</p>`;
 $("export").append(panel);
 const ui=id=>$(id);
 let renderer,scene,camera,actor=null,raf=0,playing=false,voice=null,music=null,voiceUrl="",musicUrl="",audioCtx=null,voiceGain,musicGain;
 let cameras=[],cues=[],particles=null,particleVel=null,environment="space",seed=91;
 const state={fps:24,duration:30,environment:"space",cameraKeys:[],cues:[],quality:720};
 const say=s=>ui("seqStatus").textContent=s;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const smooth=t=>t*t*(3-2*t);
 function init(){
  if(renderer)return;
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power",preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
  host.innerHTML="";host.append(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.05,3000);camera.position.set(0,2.3,8);
  scene.add(new THREE.HemisphereLight(0xa9c8ef,0x171b2b,1.5));
  const key=new THREE.DirectionalLight(0xffdfbb,3.4);key.position.set(5,9,5);key.castShadow=true;scene.add(key);
  const fill=new THREE.DirectionalLight(0x5796e8,2);fill.position.set(-6,3,-6);scene.add(fill);
  resize();new ResizeObserver(resize).observe(host);buildEnvironment("space");draw();
 }
 function resize(){if(!renderer)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 function clearEnvironment(){const remove=[];scene.traverse(o=>{if(o.userData.seqEnv)remove.push(o);});remove.forEach(o=>{scene.remove(o);o.geometry?.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});particles=null;particleVel=null;}
 function buildEnvironment(kind){
  init();clearEnvironment();environment=kind;scene.background=new THREE.Color(kind==="ocean"?"#031a2b":kind==="storm"?"#17151b":kind==="ruins"?"#17131a":"#030714");
  scene.fog=new THREE.FogExp2(scene.background,Number(ui("seqFog").value));
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshStandardMaterial({color:kind==="ocean"?0x082a3b:kind==="ruins"?0x29232a:kind==="storm"?0x28252b:0x111a2b,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-.06;floor.receiveShadow=true;floor.userData.seqEnv=true;scene.add(floor);
  if(kind==="ruins"){for(let i=0;i<12;i++){const h=2.5+(i%4)*.7,p=new THREE.Mesh(new THREE.CylinderGeometry(.32,.48,h,8),new THREE.MeshStandardMaterial({color:0x62534a,roughness:.92}));p.position.set((i%2?1:-1)*(3.4+Math.floor(i/2)*1.7),h/2,-3-Math.floor(i/2)*4);p.userData.seqEnv=true;p.castShadow=true;p.receiveShadow=true;scene.add(p);}}
  if(kind==="ocean"){for(let i=0;i<8;i++){const g=new THREE.Mesh(new THREE.CylinderGeometry(.05,.12,5,7),new THREE.MeshStandardMaterial({color:0x123d52,roughness:.65,metalness:.15}));g.position.set(Math.sin(i*2.2)*8,2,-4-i*3);g.userData.seqEnv=true;scene.add(g);}}
  if(kind==="storm"){const glow=new THREE.PointLight(0xff8a42,35,28);glow.position.set(-4,5,-4);glow.userData.seqEnv=true;scene.add(glow);}
  const count=Number(ui("seqParticles").value),pos=new Float32Array(count*3),vel=new Float32Array(count*3);for(let i=0;i<count;i++){pos[i*3]=(Math.random()-.5)*90;pos[i*3+1]=Math.random()*28;pos[i*3+2]=(Math.random()-.5)*90;vel[i*3]=(Math.random()-.5)*.15;vel[i*3+1]=-.05-Math.random()*.2;vel[i*3+2]=(Math.random()-.5)*.15;}
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));const mat=new THREE.PointsMaterial({color:kind==="ocean"?0x64c6df:kind==="storm"?0xffa05b:0xbdd9ff,size:kind==="storm"?.09:.055,transparent:true,opacity:.62,depthWrite:false});particles=new THREE.Points(geo,mat);particles.userData.seqEnv=true;scene.add(particles);particleVel=vel;
  draw();
 }
 function updateEnvironment(t,fx){
  if(particles){const a=particles.geometry.attributes.position.array;for(let i=0;i<a.length/3;i++){a[i*3]+=particleVel[i*3]/24;a[i*3+1]+=particleVel[i*3+1]/24;a[i*3+2]+=particleVel[i*3+2]/24;if(a[i*3+1]<-1){a[i*3+1]=18+Math.random()*8;a[i*3]= (Math.random()-.5)*90;}}particles.geometry.attributes.position.needsUpdate=true;}
  if(particles){const palette={embers:0xff7838,snow:0xd9efff,dust:0xc9ad83,mist:0x9bb7ca,impact:0xffd18a};particles.material.color.setHex(palette[fx]|| (environment==="ocean"?0x64c6df:environment==="storm"?0xffa05b:0xbdd9ff));particles.material.size=fx==="impact"?.18+Math.sin(t*12)*.07:fx==="embers"?.11:fx==="snow"?.07:.055;particles.material.opacity=fx==="impact"?.9:.62;}
  if(scene.fog)scene.fog.density=Number(ui("seqFog").value);
 }
 function connect(){const r=rig();if(!r?.model){say("Import a rigged GLB in Rig Lab first.");return false;}init();if(actor){scene.remove(actor);}actor=cloneSkinned(r.model);actor.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(actor);r.applyFrameTo(actor,r.frame);say("Connected rigged character: "+(r.model.name||"Imported character"));draw();return true;}
 function captureCamera(time,transition){const r=rig();if(!r?.camera){say("Load a character in Rig Lab and set its camera first.");return;}cameras.push({time:Math.max(0,time),transition:Math.max(0,transition),position:r.camera.position.toArray(),quaternion:r.camera.quaternion.toArray(),fov:r.camera.fov});cameras.sort((a,b)=>a.time-b.time);state.cameraKeys=cameras;renderLists();say("Camera key added at "+time+" seconds.");}
 function cameraAt(t){if(!cameras.length)return;let a=cameras[0],b=cameras[cameras.length-1];for(let i=0;i<cameras.length-1;i++){if(t>=cameras[i].time&&t<=cameras[i+1].time){a=cameras[i];b=cameras[i+1];break;}if(t<cameras[0].time){a=b=cameras[0];break;}}let d=b.time-a.time,u=d>0?clamp((t-a.time)/d,0,1):0;u=smooth(u);camera.position.fromArray(a.position).lerp(new THREE.Vector3().fromArray(b.position),u);camera.quaternion.fromArray(a.quaternion).slerp(new THREE.Quaternion().fromArray(b.quaternion),u);camera.fov=THREE.MathUtils.lerp(a.fov||42,b.fov||42,u);camera.updateProjectionMatrix();}
 function cueAt(t){let active=null;for(const c of cues){if(c.time<=t)active=c;else break;}return active;}
 function evaluate(t,frame){const cue=cueAt(t);let env=state.environment,fx="";for(const c of cues){if(c.time>t)break;if(c.type==="scene")env=c.value;if(c.type==="effect")fx=c.value;}if(env!==environment)buildEnvironment(env);updateEnvironment(t,fx);cameraAt(t);if(actor){const r=rig();let f=1+frame;if(cue?.type==="action")f=clamp((Number(cue.actorFrame)||1)+Math.max(0,t-cue.time)*Number(ui("seqFps").value),1,240);else f=((Math.max(1,Math.round(f))-1)%240)+1;r?.applyFrameTo(actor,clamp(Math.round(f),1,240));}draw();}
 function draw(){if(renderer){renderer.toneMappingExposure=Number(ui("seqExposure").value);renderer.render(scene,camera);}}
 function renderLists(){ui("seqCameraList").innerHTML=cameras.map((c,i)=>'<div class="seq-row"><span>Camera '+(i+1)+' · '+c.time.toFixed(1)+'s</span><button data-cam="'+i+'">×</button></div>').join("");ui("seqCueList").innerHTML=cues.map((c,i)=>'<div class="seq-row"><span>'+c.time.toFixed(1)+'s · '+c.type+' · '+c.value+(c.note?' · '+c.note:'')+'</span><button data-cue="'+i+'">×</button></div>').join("");}
 ui("seqCameraList").onclick=e=>{const b=e.target.closest("[data-cam]");if(b){cameras.splice(Number(b.dataset.cam),1);renderLists();}};
 ui("seqCueList").onclick=e=>{const b=e.target.closest("[data-cue]");if(b){cues.splice(Number(b.dataset.cue),1);renderLists();}};
 ui("seqConnect").onclick=connect;
 ui("seqAddShot").onclick=()=>{const r=rig();if(!r?.camera){say("Set the desired camera in Rig Lab first.");return;}captureCamera(Number(ui("seqCamTime").value),Number(ui("seqTransition").value));};
 ui("seqAddCamera").onclick=()=>captureCamera(Number(ui("seqCamTime").value),Number(ui("seqTransition").value));
 ui("seqAddCue").onclick=()=>{const c={time:Math.max(0,Number(ui("seqCueTime").value)||0),type:ui("seqCueType").value,value:ui("seqCueValue").value,actorFrame:Number(ui("seqActorFrame").value)||1,note:ui("seqCueNote").value};cues.push(c);cues.sort((a,b)=>a.time-b.time);state.cues=cues;renderLists();say("Cue scheduled at "+c.time.toFixed(2)+"s.");};
 ui("seqEnvironment").onchange=()=>{state.environment=ui("seqEnvironment").value;buildEnvironment(state.environment);};
 ui("seqFog").oninput=()=>{if(scene?.fog)scene.fog.density=Number(ui("seqFog").value);};
 ui("seqParticles").onchange=()=>buildEnvironment(environment);
 ui("seqExposure").oninput=draw;
 function setupAudio(){if(!audioCtx){audioCtx=new AudioContext();voiceGain=audioCtx.createGain();musicGain=audioCtx.createGain();voiceGain.connect(audioCtx.destination);musicGain.connect(audioCtx.destination);voice=new Audio();music=new Audio();music.loop=true;voice.preload=music.preload="auto";}voiceGain.gain.value=Number(ui("seqVoiceGain").value)/100;musicGain.gain.value=Number(ui("seqMusicGain").value)/100;ui("seqVoiceOut").textContent=ui("seqVoiceGain").value+"%";ui("seqMusicOut").textContent=ui("seqMusicGain").value+"%";}
 ui("seqVoice").onchange=e=>{const f=e.target.files?.[0];if(!f)return;setupAudio();if(voiceUrl)URL.revokeObjectURL(voiceUrl);voiceUrl=URL.createObjectURL(f);voice.src=voiceUrl;say("Narration loaded: "+f.name);};
 ui("seqMusic").onchange=e=>{const f=e.target.files?.[0];if(!f)return;setupAudio();if(musicUrl)URL.revokeObjectURL(musicUrl);musicUrl=URL.createObjectURL(f);music.src=musicUrl;say("Music loaded: "+f.name);};
 ["seqVoiceGain","seqMusicGain"].forEach(id=>ui(id).oninput=setupAudio);
 window.addEventListener("frameforge:director-plan",event=>{
  const detail=event.detail||{},plan=detail.plan||{};
  const incoming=Array.isArray(detail.cues)?detail.cues:[];
  if(!incoming.length){say("Director plan has no scene cues.");return;}
  cues=incoming.map(c=>({time:Math.max(0,Number(c.time)||0),type:"scene",value:["space","ruins","storm","ocean"].includes(c.value)?c.value:"space",actorFrame:1,note:String(c.note||"")})).sort((a,b)=>a.time-b.time);
  state.cues=cues;state.environment=cues[0].value||"space";
  ui("seqDuration").value=clamp(Math.ceil(Number(detail.duration)||30),1,1800);
  ui("seqEnvironment").value=state.environment;
  buildEnvironment(state.environment);renderLists();
  say("Storyboard imported: "+cues.length+" scene cues from "+(plan.projectTitle||"your film")+". Add/approve a rigged character, then preview the sequence.");
 });
 ui("seqCueImport").onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{const data=JSON.parse(await f.text());const arr=Array.isArray(data)?data:data.cues;if(!Array.isArray(arr))throw Error("Expected a cues array.");cues=arr.map(c=>({time:Number(c.time??c.start??0),type:c.type||"scene",value:c.value||c.scene||"space",actorFrame:Number(c.actorFrame)||1,note:c.note||c.text||""})).sort((a,b)=>a.time-b.time);state.cues=cues;renderLists();say("Imported "+cues.length+" timed narration cues.");}catch(err){say("Cue JSON error: "+err.message);}};
 ui("seqSave").onclick=()=>{const data={format:"frameforge-sequence-v1",fps:Number(ui("seqFps").value),duration:Number(ui("seqDuration").value),quality:Number(ui("seqSize").value),environment:ui("seqEnvironment").value,cameraKeys:cameras,cues,settings:{fog:Number(ui("seqFog").value),particles:Number(ui("seqParticles").value),exposure:Number(ui("seqExposure").value)}};download(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),"frameforge-film-project.json");};
 ui("seqLoad").onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{const d=JSON.parse(await f.text());cameras=d.cameraKeys||[];cues=d.cues||[];state.environment=d.environment||"space";ui("seqFps").value=d.fps||24;ui("seqDuration").value=d.duration||30;ui("seqSize").value=d.quality||720;ui("seqEnvironment").value=state.environment;if(d.settings){ui("seqFog").value=d.settings.fog??.009;ui("seqParticles").value=d.settings.particles??900;ui("seqExposure").value=d.settings.exposure??1;}buildEnvironment(state.environment);renderLists();say("Project loaded. Reconnect your character and reselect audio assets.");}catch(err){say("Project load failed: "+err.message);}};
 function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 async function playPreview(){const duration=Number(ui("seqDuration").value),fps=Number(ui("seqFps").value),start=performance.now();playing=true;if(voice?.src){voice.currentTime=0;voice.volume=clamp(Number(ui("seqVoiceGain").value)/100,0,1);voice.play().catch(()=>{});}if(music?.src){music.currentTime=0;music.volume=clamp(Number(ui("seqMusicGain").value)/100,0,1);music.play().catch(()=>{});}const tick=now=>{if(!playing)return;const t=(now-start)/1000;if(t>=duration){playing=false;voice?.pause();music?.pause();say("Sequence preview complete.");return;}if(music){const duck=ui("seqDuck").checked&&voice&&!voice.paused?0.28:1;music.volume=clamp(Number(ui("seqMusicGain").value)/100,0,1)*duck;}evaluate(t,Math.floor(t*fps));ui("seqProgress").style.width=(t/duration*100)+"%";raf=requestAnimationFrame(tick);};tick(start);}
 ui("seqPreview").onclick=()=>{if(!actor&&!connect())return;cancelAnimationFrame(raf);playPreview();};
 ui("seqStop").onclick=()=>{playing=false;cancelAnimationFrame(raf);voice?.pause();music?.pause();say("Playback stopped.");};
 async function renderMp4(){
  if(!actor&&!connect())return;const fps=Number(ui("seqFps").value),duration=Number(ui("seqDuration").value),total=Math.ceil(fps*duration),size=Number(ui("seqSize").value),w=size===1080?1920:1280,h=size===1080?1080:720,scale=Number(ui("seqScale").value);
  if(total>7200&&!confirm("This is a long render. Browser memory, battery and thermal limits may interrupt it. Continue?"))return;
  if(!("VideoEncoder" in window)){say("MP4 hardware encoding is unavailable in this browser. Use PNG frame batches or WebM fallback.");return;}
  let mux;try{const mod=await import("https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs");mux=new mod.Muxer({target:new mod.ArrayBufferTarget(),video:{codec:"avc",width:w,height:h,frameRate:fps},fastStart:"in-memory"});}catch(e){say("MP4 muxer could not load: "+e.message);return;}
  const encoder=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:e=>say("Encoder error: "+e.message)});
  try{encoder.configure({codec:"avc1.42001f",width:w,height:h,bitrate:size===1080?12000000:6500000,framerate:fps,latencyMode:"quality",hardwareAcceleration:"prefer-hardware"});}catch(e){say("H.264 encoder configuration failed: "+e.message);return;}
  const oldW=renderer.domElement.width,oldH=renderer.domElement.height,oldRatio=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
  const c=renderer.domElement;const out=document.createElement("canvas");out.width=w;out.height=h;const ctx=out.getContext("2d",{alpha:false});
  say("Encoding silent MP4 video. Audio is not muxed into MP4 yet.");
  for(let i=0;i<total;i++){
   if(!playing&&i>0)break;const t=i/fps;evaluate(t,i);ctx.drawImage(c,0,0,w,h);const frame=new VideoFrame(out,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});encoder.encode(frame,{keyFrame:i%Math.max(1,fps*2)===0});frame.close();
   if(encoder.encodeQueueSize>8)await new Promise(r=>setTimeout(r,20));
   if(i%12===0){ui("seqProgress").style.width=(i/total*100)+"%";say("MP4 encoding "+Math.round(i/total*100)+"% · "+(i+1)+"/"+total);await new Promise(r=>setTimeout(r,0));}
  }
  playing=false;voice?.pause();music?.pause();await encoder.flush();encoder.close();mux.finalize();const blob=new Blob([mux.target.buffer],{type:"video/mp4"});download(blob,"frameforge-film.mp4");renderer.setPixelRatio(oldRatio);renderer.setSize(oldW,oldH,false);resize();say("Silent MP4 video export complete · "+(blob.size/1048576).toFixed(1)+" MB. Add the narration/music mix in a video editor; MP4 audio muxing is not yet implemented.");
 }
 ui("seqRenderMp4").onclick=()=>{playing=true;renderMp4().catch(e=>{playing=false;say("MP4 export failed: "+e.message);});};
 async function renderFrameBatch(){
  if(!actor&&!connect())return;const fps=Number(ui("seqFps").value),duration=Number(ui("seqDuration").value),total=Math.ceil(fps*duration),size=Number(ui("seqSize").value),w=size===1080?1920:1280,h=size===1080?1080:720;
  const startFrame=clamp(Math.floor(Number(ui("seqFrameStart").value)||1),1,total),batch=Math.min(120,total-startFrame+1);if(total>batch&&!confirm("This exports frames "+startFrame+"–"+(startFrame+batch-1)+" of "+total+". Increase the batch start frame to export the next chunk. Continue?"))return;
  let JSZip;try{JSZip=(await import("https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm")).default;}catch(e){say("ZIP library unavailable: "+e.message);return;}
  const zip=new JSZip(),old=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(w,h,false);say("Rendering deterministic PNG frame batch…");
  for(let i=0;i<batch;i++){const frameIndex=startFrame-1+i;evaluate(frameIndex/fps,frameIndex);const blob=await new Promise(resolve=>renderer.domElement.toBlob(resolve,"image/png"));if(!blob)throw Error("PNG frame "+i+" could not be encoded.");zip.file("frame_"+String(frameIndex+1).padStart(6,"0")+".png",blob);if(i%6===0){ui("seqProgress").style.width=(i/batch*100)+"%";say("PNG frame "+(i+1)+" / "+batch);await new Promise(r=>setTimeout(r,0));}}
  const blob=await zip.generateAsync({type:"blob",compression:"STORE"});download(blob,"frameforge-frames-"+String(startFrame).padStart(6,"0")+"-"+String(startFrame+batch-1).padStart(6,"0")+".zip");renderer.setPixelRatio(old);resize();say("PNG frame batch ready: "+batch+" sequential frames. Use these as an image sequence in a video editor.");
 }
 ui("seqRenderFrames").onclick=()=>renderFrameBatch().catch(e=>say("Frame export failed: "+e.message));
 init();renderLists();buildEnvironment("space");
}
