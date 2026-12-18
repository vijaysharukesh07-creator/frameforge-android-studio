import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { clone as cloneSkinned } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/SkeletonUtils.js";
const $=id=>document.getElementById(id),rig=()=>window.FrameForgeRig,host=$("viewport");
if(host){
 const ui=document.createElement("section");ui.className="cinema-pipeline";ui.innerHTML=`
 <h3>Connected cinematic scene & renderer</h3>
 <p class="hint">Connects the imported rigged character, its authored animation and camera bookmarks to a separate film scene.</p>
 <button id="connectFilm" class="primary">Connect imported character to film scene</button>
 <button id="previewFilm" class="ghost full-width">Preview multi-shot sequence</button>
 <div class="two"><label>Resolution<select id="filmRes"><option value="720">1280 × 720</option><option value="1080">1920 × 1080</option></select></label><label>Frame rate<select id="filmFps"><option>24</option><option>30</option></select></label></div>
 <div class="two"><label>Narration<input id="filmVoiceFile" type="file" accept="audio/*"></label><label>Music<input id="filmMusicFile" type="file" accept="audio/*"></label></div>
 <div class="two"><label>Voice level <output id="filmVoiceOut">100%</output><input id="filmVoiceLevel" type="range" min="0" max="150" value="100"></label><label>Music level <output id="filmMusicOut">14%</output><input id="filmMusicLevel" type="range" min="0" max="100" value="14"></label></div>
 <label><input id="filmDuck" type="checkbox" checked> Duck music while narration plays</label>
 <button id="renderFilm" class="primary">Render shot sequence with audio</button><button id="stopFilm" class="ghost full-width">Stop render</button>
 <div class="progress"><div id="filmProgress"></div></div><p id="filmStatus" class="hint">Import a GLB in Rig Lab, create camera shots, then connect it here.</p><a id="filmDownload" hidden download="frameforge-film.webm">Download rendered film</a>
 <p class="hint">Real-time WebM capture, not offline path tracing. Keep the app open. Long 1080p renders may exceed mobile memory. MP4 and cloud GPU rendering are not included.</p>`;
 $("export").append(ui);
 let renderer=null,scene=null,camera=null,actor=null,raf=0,recorder=null,chunks=[],audioCtx=null,audioOut=null,voice=null,music=null,voiceGain=null,musicGain=null,voiceUrl=null,musicUrl=null,recording=false;
 const getShots=()=>window.FrameForgeShots||[];
 function status(s){$("filmStatus").textContent=s;}
 function init(){
  if(renderer)return;
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;
  host.innerHTML="";host.append(renderer.domElement);
  scene=new THREE.Scene();scene.background=new THREE.Color("#050914");scene.fog=new THREE.FogExp2("#07101e",.009);
  camera=new THREE.PerspectiveCamera(38,1,.05,2000);camera.position.set(0,2.2,7);camera.lookAt(0,1,0);
  scene.add(new THREE.HemisphereLight(0xa9c6ed,0x171b29,1.6));
  const key=new THREE.DirectionalLight(0xffe3c5,3.2);key.position.set(5,9,6);key.castShadow=true;scene.add(key);
  const rim=new THREE.DirectionalLight(0x478bd8,2);rim.position.set(-5,4,-5);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshStandardMaterial({color:0x141c2a,roughness:.92}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;floor.receiveShadow=true;scene.add(floor);
  const pts=[];for(let i=0;i<1100;i++)pts.push((Math.random()-.5)*160,(Math.random()-.5)*90,(Math.random()-.5)*160);
  const sg=new THREE.BufferGeometry();sg.setAttribute("position",new THREE.Float32BufferAttribute(pts,3));scene.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xb7d4ff,size:.075,transparent:true,opacity:.8})));
  resize();new ResizeObserver(resize).observe(host);
 }
 function resize(){if(!renderer)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 function connect(){const r=rig();if(!r?.model){status("Import a rigged GLB in Rig Lab first.");return false;}init();if(actor){scene.remove(actor);actor.traverse(o=>{if(o.geometry)o.geometry.dispose();});}actor=cloneSkinned(r.model);actor.position.set(0,0,0);actor.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(actor);r.applyFrameTo(actor,r.frame);draw();status("Connected "+(r.model.name||"character")+" · "+Object.keys(r.keys).length+" keyed bone tracks.");return true;}
 function draw(){if(renderer)renderer.render(scene,camera);}
 function shots(){const s=getShots();return s.length?s.slice().sort((a,b)=>(a.start||1)-(b.start||1)):[{name:"Preview",start:1,duration:120,camera:{position:[0,2.2,7],quaternion:[0,0,0,1],fov:38}}];}
 function atTime(seconds,fps){const list=shots();let f=seconds*fps,shot=list[list.length-1],offset=shot.duration;for(const s of list){if(f<s.duration){shot=s;offset=f;break;}f-=s.duration;}if(shot.camera){camera.position.fromArray(shot.camera.position);camera.quaternion.fromArray(shot.camera.quaternion);camera.fov=shot.camera.fov||38;camera.updateProjectionMatrix();}const frame=Math.max(1,Math.min(240,Math.round((shot.start||1)+offset)));if(actor)rig()?.applyFrameTo(actor,frame);draw();return {shot,frame,total:list.reduce((a,s)=>a+s.duration,0)};}
 function initAudio(){if(!audioCtx){audioCtx=new AudioContext();voiceGain=audioCtx.createGain();musicGain=audioCtx.createGain();audioOut=audioCtx.createMediaStreamDestination();voiceGain.connect(audioCtx.destination);musicGain.connect(audioCtx.destination);voiceGain.connect(audioOut);musicGain.connect(audioOut);voice=new Audio();music=new Audio();voice.loop=false;music.loop=true;voice.preload=music.preload="auto";}return audioCtx;}
 $("filmVoiceFile").onchange=e=>{const f=e.target.files?.[0];if(!f)return;initAudio();if(voiceUrl)URL.revokeObjectURL(voiceUrl);voiceUrl=URL.createObjectURL(f);voice.src=voiceUrl;if(!voice.__ffSource){audioCtx.createMediaElementSource(voice).connect(voiceGain);voice.__ffSource=true;}status("Narration loaded: "+f.name);};
 $("filmMusicFile").onchange=e=>{const f=e.target.files?.[0];if(!f)return;initAudio();if(musicUrl)URL.revokeObjectURL(musicUrl);musicUrl=URL.createObjectURL(f);music.src=musicUrl;if(!music.__ffSource){audioCtx.createMediaElementSource(music).connect(musicGain);music.__ffSource=true;}status("Music loaded: "+f.name);};
 function mix(){if(!audioCtx)return;const v=Number($("filmVoiceLevel").value)/100,m=Number($("filmMusicLevel").value)/100;voiceGain.gain.setTargetAtTime(v,audioCtx.currentTime,.04);musicGain.gain.setTargetAtTime(m*($("filmDuck").checked&&voice&&!voice.paused?.28:1),audioCtx.currentTime,.08);$("filmVoiceOut").textContent=Math.round(v*100)+"%";$("filmMusicOut").textContent=Math.round(m*100)+"%";}
 ["filmVoiceLevel","filmMusicLevel","filmDuck"].forEach(id=>$(id).addEventListener("input",mix));
 $("connectFilm").onclick=connect;
 $("previewFilm").onclick=()=>{if(!actor&&!connect())return;const total=shots().reduce((a,s)=>a+s.duration,0),fps=24,start=performance.now();cancelAnimationFrame(raf);const tick=now=>{const t=(now-start)/1000;if(t*fps>=total){atTime((total-1)/fps,fps);status("Shot preview complete.");return;}const p=atTime(t,fps);status("Preview: "+p.shot.name+" · frame "+p.frame);raf=requestAnimationFrame(tick);};tick(start);};
 $("stopFilm").onclick=()=>{recording=false;cancelAnimationFrame(raf);if(recorder?.state==="recording")recorder.stop();voice?.pause();music?.pause();status("Stop requested; captured video is being finalized.");};
 $("renderFilm").onclick=async()=>{
  if(recording)return;if(!actor&&!connect())return;
  const list=shots(),frames=list.reduce((a,s)=>a+s.duration,0),fps=Number($("filmFps").value),seconds=frames/fps,size=Number($("filmRes").value),w=size===1080?1920:1280,h=size===1080?1080:720;
  if(seconds>1800&&!confirm("This is longer than 30 minutes. Mobile capture may fail. Continue?"))return;
  const oldRatio=renderer.getPixelRatio();renderer.setPixelRatio(1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const video=renderer.domElement.captureStream(fps);let combined=video;
  try{if(voice?.src||music?.src){initAudio();await audioCtx.resume();combined=new MediaStream([...video.getVideoTracks(),...audioOut.stream.getAudioTracks()]);}}catch(e){status("Audio capture unavailable: "+e.message+"; video-only render.");}
  const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x))||"";
  try{chunks=[];recorder=new MediaRecorder(combined,mime?{mimeType:mime,videoBitsPerSecond:size===1080?10000000:5000000}:undefined);}catch(e){status("Browser recorder unavailable: "+e.message);renderer.setPixelRatio(oldRatio);resize();return;}
  recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
  recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType||"video/webm"}),url=URL.createObjectURL(blob),a=$("filmDownload");a.href=url;a.hidden=false;a.download="frameforge-cinematic-sequence.webm";a.textContent="Download film · "+(blob.size/1048576).toFixed(1)+" MB";video.getTracks().forEach(t=>t.stop());combined.getAudioTracks().forEach(t=>t.stop());renderer.setPixelRatio(oldRatio);resize();draw();$("filmProgress").style.width="100%";status("Finished "+frames+" frames at "+fps+" FPS. Review the WebM and audio sync.");};
  if(audioCtx){mix();voice.currentTime=0;music.currentTime=0;if(voice.src)voice.play().catch(()=>{});if(music.src)music.play().catch(()=>{});}
  await new Promise(resolve=>setTimeout(resolve,120));recording=true;recorder.start(1000);const start=performance.now();
  const tick=now=>{if(!recording)return;const t=(now-start)/1000,p=atTime(t,fps);$("filmProgress").style.width=Math.min(100,t/seconds*100)+"%";status("Rendering "+p.shot.name+" · "+Math.floor(t/seconds*100)+"%");if(t>=seconds){recording=false;recorder.stop();voice?.pause();music?.pause();return;}raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);
 };
 init();draw();
}
