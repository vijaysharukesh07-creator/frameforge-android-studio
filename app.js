import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
const $=id=>document.getElementById(id);
const safeRead=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback))}catch{return fallback}};
const safeWrite=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
let charRenderer=null,charScene=null,charCamera=null,charRoot=null,charClock=new THREE.Clock(),charMode="idle",charRunning=true;
let mainRenderer=null,mainScene=null,mainCamera=null,mainActor=null,mainClock=new THREE.Clock(),mainPlaying=true;
let orbit={theta:0,phi:1.42,radius:7.2,drag:null};
function material(color,metalness=.35,roughness=.5){return new THREE.MeshStandardMaterial({color,metalness,roughness});}
function addMesh(parent,geometry,mat,pos,scale){const m=new THREE.Mesh(geometry,mat);m.position.set(...pos);if(scale)m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function makeActor(scene,opts={}){
 const root=new THREE.Group(),armor=material(opts.armor||"#53616f",.72,.34),gold=material(opts.accent||"#c49a42",.68,.3),dark=material("#111925",.35,.68),steel=material("#9ba9b8",.82,.25);
 const torso=new THREE.Group();torso.position.y=1.55;root.add(torso);
 addMesh(torso,new THREE.CapsuleGeometry(.39,.72,5,12),dark,[0,0,0],[1.1,1,.78]);
 addMesh(torso,new THREE.CapsuleGeometry(.35,.68,5,12),armor,[0,.02,.08],[1.1,1,.78]);
 addMesh(torso,new THREE.BoxGeometry(.78,.13,.48),gold,[0,.38,.06]);
 addMesh(torso,new THREE.BoxGeometry(.17,.48,.08),dark,[0,.02,.39]);
 const head=new THREE.Group();head.position.set(0,.83,.02);torso.add(head);
 addMesh(head,new THREE.SphereGeometry(.32,24,18),steel,[0,0,0],[.95,1.12,.9]);
 addMesh(head,new THREE.BoxGeometry(.62,.14,.15),armor,[0,.2,.03]);
 addMesh(head,new THREE.BoxGeometry(.7,.1,.17),gold,[0,.31,-.01]);
 for(const x of [-1,1]){addMesh(head,new THREE.BoxGeometry(.14,.045,.04),gold,[x*.12,.04,.29]);addMesh(head,new THREE.BoxGeometry(.1,.23,.12),armor,[x*.3,-.1,.12]);}
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const shoulder=new THREE.Group();shoulder.position.set(side*.45,.28,0);torso.add(shoulder);
  addMesh(shoulder,new THREE.SphereGeometry(.22,16,12),gold,[0,0,0],[1.15,.85,1]);
  const arm=new THREE.Group();arm.position.set(side*.55,.18,0);torso.add(arm);
  addMesh(arm,new THREE.CapsuleGeometry(.13,.42,4,10),armor,[0,-.24,0]);
  addMesh(arm,new THREE.CylinderGeometry(.145,.13,.12,12),gold,[0,-.49,.02]);
  addMesh(arm,new THREE.SphereGeometry(.14,12,10),dark,[0,-.59,.02]);arms.push({pivot:arm,side});
  const leg=new THREE.Group();leg.position.set(side*.2,-.45,0);root.add(leg);
  addMesh(leg,new THREE.CapsuleGeometry(.16,.55,4,10),armor,[0,-.34,0]);
  addMesh(leg,new THREE.BoxGeometry(.33,.17,.48),dark,[0,-.68,.1]);
  addMesh(leg,new THREE.BoxGeometry(.32,.08,.42),gold,[0,-.78,.1]);legs.push({pivot:leg,side});
 }
 addMesh(torso,new THREE.BoxGeometry(.22,.22,.1),gold,[0,-.48,.3]);
 const cape=addMesh(root,new THREE.BoxGeometry(.95,1.35,.06),material("#3a1c2a",.1,.85),[0,1.08,-.32]);cape.rotation.x=-.08;
 root.position.y=-.65;scene.add(root);root.userData={arms,legs,torso,cape};return root;
}
function initView(host,main=false){
 if(!host)return null;
 try{
  const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1));renderer.setSize(Math.max(1,host.clientWidth),Math.max(1,host.clientHeight),false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  host.replaceChildren(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(main?"#030914":"#081323");scene.fog=new THREE.FogExp2(scene.background,.035);
  const camera=new THREE.PerspectiveCamera(main?42:36,Math.max(1,host.clientWidth)/Math.max(1,host.clientHeight),.1,300);
  camera.position.set(0,2.2,main?8:7);camera.lookAt(0,1,0);
  scene.add(new THREE.HemisphereLight(0xc5d9f5,0x202638,1.7));
  const key=new THREE.DirectionalLight(0xffdfb8,3.2);key.position.set(4,8,5);scene.add(key);
  const rim=new THREE.DirectionalLight(0x5a91df,2);rim.position.set(-5,4,-5);scene.add(rim);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x121b2a,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.04;scene.add(floor);
  const grid=new THREE.GridHelper(80,80,0x263d58,0x15263a);grid.position.y=-.025;scene.add(grid);
  if(main){for(let i=0;i<180;i++){const star=new THREE.Mesh(new THREE.SphereGeometry(.018,5,4),new THREE.MeshBasicMaterial({color:0x9fc9ff}));star.position.set((Math.random()-.5)*45,Math.random()*20-2,-Math.random()*35);scene.add(star);}}
  const actor=makeActor(scene,{armor:$("costumeColor")?.value,accent:$("accentColor")?.value});
  const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  return {renderer,scene,camera,actor,resize,ro};
 }catch(err){const loading=host.querySelector("#loading,#characterLoading");if(loading)loading.textContent="3D unavailable: "+err.message;throw err;}
}
function applyActorMotion(actor,mode,t){
 if(!actor?.userData)return;const {arms,legs,torso,cape}=actor.userData,p=t*Math.PI*2;
 let swing=mode==="run"?.85:mode==="walk"?.48:mode==="punch"?.9:mode==="guard"?.18:.035;
 arms.forEach((a,i)=>{a.pivot.rotation.x=mode==="guard"?-1.1:mode==="punch"&&i===1?-Math.max(0,Math.sin(p))*1.25:Math.sin(p)*(i===0?swing:-swing);});
 legs.forEach((a,i)=>{a.pivot.rotation.x=(mode==="walk"||mode==="run")?Math.sin(p)*(i===0?-.5:.5):0;});
 torso.rotation.y=mode==="punch"?-.18*Math.max(0,Math.sin(p)):Math.sin(p*.5)*.015;
 cape.rotation.x=-.08+Math.sin(p)*.035;
}
function rebuildCharacter(){
 if(!charScene)return;
 if(charRoot){charScene.remove(charRoot);charRoot.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material))o.material.dispose();});}
 charRoot=makeActor(charScene,{armor:$("costumeColor").value,accent:$("accentColor").value});
 $("characterPreviewName").textContent=$("characterName").value.trim()||"Unnamed";
 $("characterPreviewStyle").textContent=$("characterStyle").value==="realistic"?"Cinematic metallic 3D":"Stylized 3D";
 $("characterStatus").textContent="Preview rebuilt. Orbit the model and adjust the design.";
}
function loop(){
 requestAnimationFrame(loop);
 const t=charClock.getElapsedTime();
 if(charRenderer&&charScene&&charCamera){if(charRunning)applyActorMotion(charRoot,charMode,t);charRenderer.render(charScene,charCamera);}
 if(mainRenderer&&mainScene&&mainCamera){if(mainPlaying)mainActor.rotation.y=Math.sin(t*.16)*.08;mainRenderer.render(mainScene,mainCamera);}
}
function status(id,msg){const n=$(id);if(n)n.textContent=msg;}
function wire(){
 $("buildCharacter")?.addEventListener("click",rebuildCharacter);
 ["characterName","characterStyle","characterBuild","characterHair","costumeColor","accentColor"].forEach(id=>$(id)?.addEventListener("change",rebuildCharacter));
 $("approveCharacter")?.addEventListener("click",()=>{const item={name:$("characterName").value.trim()||"Unnamed",style:$("characterStyle").value,build:$("characterBuild").value,hair:$("characterHair").value,costume:$("costumeColor").value,accent:$("accentColor").value,notes:$("characterNotes").value};const list=safeRead("frameforge.characters",[]).filter(x=>x.name!==item.name);list.push(item);safeWrite("frameforge.characters",list);status("characterStatus",item.name+" design approved and saved.");status("approvedCharacters",list.map(x=>x.name).join(" · "));});
 $("characterIdle")?.addEventListener("click",()=>{charMode="idle";charRunning=true;status("characterStatus","Idle animation preview.");});
 $("characterWalk")?.addEventListener("click",()=>{charMode="walk";charRunning=true;status("characterStatus","Walk cycle preview.");});
 $("animAction")?.addEventListener("change",e=>charMode=e.target.value);
 $("playAnimation")?.addEventListener("click",()=>{charMode=$("animAction").value;charRunning=true;status("characterStatus","Playing "+$("animAction").selectedOptions[0].text+".");});
 $("stopAnimation")?.addEventListener("click",()=>{charRunning=false;status("characterStatus","Animation paused.");});
 $("applyPose")?.addEventListener("click",()=>{const p=$("posePreset").value;charMode=p==="guard"?"guard":p==="armsUp"?"run":p==="point"?"punch":"idle";charRunning=true;status("characterStatus","Pose applied: "+p+".");});
 $("timelineFrame")?.addEventListener("input",e=>status("frameLabel",e.target.value+" / 120"));
 $("addKeyframe")?.addEventListener("click",()=>{const f=Number($("timelineFrame").value),keys=safeRead("frameforge.keyframes",[]).filter(k=>k.frame!==f);keys.push({frame:f,mode:charMode});safeWrite("frameforge.keyframes",keys);status("keyframeList",keys.length+" saved keyframe(s).");});
 $("clearKeyframes")?.addEventListener("click",()=>{safeWrite("frameforge.keyframes",[]);status("keyframeList","No custom keyframes yet.");});
 $("applyScene")?.addEventListener("click",()=>{const kind=$("atmosphere").value;mainScene.background.set(kind==="night"?"#030713":kind==="mist"?"#34404d":"#030914");mainScene.fog=new THREE.FogExp2(mainScene.background,.035);status("renderStatus","Scene applied · "+kind);});
 $("playBtn")?.addEventListener("click",()=>{mainPlaying=!mainPlaying;status("renderStatus",mainPlaying?"PLAYING":"PAUSED");});
 $("resetBtn")?.addEventListener("click",()=>{if(mainCamera){mainCamera.position.set(0,2.2,8);mainCamera.lookAt(0,1,0);}status("renderStatus","Camera reset.");});
 $("quality")?.addEventListener("change",e=>status("renderStatus",e.target.value==="final"?"1080p final selected":"720p preview selected"));
 const cv=$("characterViewport");cv?.addEventListener("pointerdown",e=>{orbit.drag={x:e.clientX,y:e.clientY};cv.setPointerCapture?.(e.pointerId);});cv?.addEventListener("pointermove",e=>{if(!orbit.drag||!charCamera)return;orbit.theta+=(e.clientX-orbit.drag.x)*.01;orbit.phi=Math.max(.25,Math.min(2.7,orbit.phi+(e.clientY-orbit.drag.y)*.01));orbit.drag={x:e.clientX,y:e.clientY};const target=new THREE.Vector3(0,1,0);charCamera.position.set(Math.sin(orbit.theta)*orbit.radius*Math.sin(orbit.phi),Math.cos(orbit.phi)*orbit.radius,Math.cos(orbit.theta)*orbit.radius*Math.sin(orbit.phi));charCamera.lookAt(target);});["pointerup","pointercancel","pointerleave"].forEach(ev=>cv?.addEventListener(ev,()=>orbit.drag=null));
}
try{
 const a=initView($("characterViewport"),false);charRenderer=a.renderer;charScene=a.scene;charCamera=a.camera;charRoot=a.actor;
 const b=initView($("viewport"),true);mainRenderer=b.renderer;mainScene=b.scene;mainCamera=b.camera;mainActor=b.actor;
 $("characterLoading")?.remove();$("loading")?.remove();
 wire();window.FrameForgeAppReady=true;status("renderStatus","READY · 3D preview running");loop();
}catch(err){console.error("FrameForge startup failed",err);status("renderStatus","3D STARTUP ERROR · "+err.message);status("characterStatus","3D preview could not start. Navigation and basic fallback controls remain available.");}
