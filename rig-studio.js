import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/TransformControls.js";

const $=id=>document.getElementById(id);
const host=$("rigViewport");
if(host){
 let renderer,scene,camera,orbit,transform,mixer,model,skeletonHelper,clock;
 let clips=[],actions=[],selectedBone=null,playing=false;
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
 scene=new THREE.Scene();scene.background=new THREE.Color("#090f1b");
 camera=new THREE.PerspectiveCamera(35,1,.01,1000);camera.position.set(3,2.2,5);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 host.appendChild(renderer.domElement);
 orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.07;orbit.target.set(0,1,0);
 transform=new TransformControls(camera,renderer.domElement);transform.setSize(.75);transform.addEventListener("dragging-changed",e=>orbit.enabled=!e.value);scene.add(transform.getHelper());
 scene.add(new THREE.HemisphereLight(0xc6dcff,0x202b3d,2));
 const key=new THREE.DirectionalLight(0xffe3c1,3.2);key.position.set(4,7,5);key.castShadow=true;scene.add(key);
 const fill=new THREE.DirectionalLight(0x72aaff,1.4);fill.position.set(-5,3,-4);scene.add(fill);
 const floor=new THREE.GridHelper(10,20,0x3b5877,0x1a2b40);floor.position.y=-.015;scene.add(floor);
 clock=new THREE.Clock();
 function resize(){const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 new ResizeObserver(resize).observe(host);resize();
 function frameObject(obj){const box=new THREE.Box3().setFromObject(obj);if(box.isEmpty())return;const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z);orbit.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(max*1.7,max*1.1,max*2.2));camera.near=Math.max(.001,max/1000);camera.far=max*100;camera.updateProjectionMatrix();orbit.update();}
 function buildBoneTree(root){
  const box=$("rigBones");box.innerHTML="";
  const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});
  if(!bones.length){box.textContent="No bones found. This file is not a skinned/armature character.";return;}
  const frag=document.createDocumentFragment();
  bones.forEach((bone,i)=>{const b=document.createElement("button");b.className="rig-bone";b.textContent=bone.name||"Bone_"+i;b.onclick=()=>selectBone(bone,b);frag.appendChild(b);});
  box.appendChild(frag);$("rigStatus").textContent=bones.length+" bones detected. Select a bone, then drag the transform gizmo. Use Rotate/Move/Scale to adjust it.";
 }
 function selectBone(bone,button){selectedBone=bone;transform.attach(bone);document.querySelectorAll(".rig-bone").forEach(x=>x.classList.remove("selected"));button.classList.add("selected");}
 function stop(){playing=false;if(mixer) mixer.timeScale=0;$("rigPlay").textContent="▶ Play";}
 function loadModel(gltf){
  if(model){scene.remove(model);model.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});}
  model=gltf.scene;model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  scene.add(model);clips=gltf.animations||[];mixer=clips.length?new THREE.AnimationMixer(model):null;
  const select=$("rigClip");select.innerHTML="";
  if(!clips.length){select.add(new Option("No embedded animation clips",""));}else clips.forEach((clip,i)=>select.add(new Option(clip.name||"Action "+(i+1),String(i))));
  actions=[];if(mixer)clips.forEach(c=>actions.push(mixer.clipAction(c)));
  buildBoneTree(model);frameObject(model);stop();const hasSkin=!!model.getObjectByProperty("isSkinnedMesh",true);$("rigStatus").textContent="Loaded "+(model.name||"character")+". "+(hasSkin?"Skinned mesh detected.":"No skinned mesh detected; bones may be display-only.");
 }
 $("rigFile").addEventListener("change",async e=>{
  const file=e.target.files?.[0];if(!file)return;
  $("rigStatus").textContent="Reading "+file.name+"…";
  try{const buffer=await file.arrayBuffer();new GLTFLoader().parse(buffer,"",gltf=>loadModel(gltf),err=>{$("rigStatus").textContent="Could not parse model: "+err.message;});}
  catch(err){$("rigStatus").textContent="Import failed: "+err.message;}
 });
 $("rigFrame").onclick=()=>{if(model)frameObject(model);};
 $("rigPlay").onclick=()=>{if(!mixer||!clips.length){$("rigStatus").textContent="This character has no embedded animation clips. Create actions in Blender and export them with the GLB.";return;}const i=Number($("rigClip").value||0);actions.forEach((a,n)=>{if(n!==i)a.stop();});actions[i]?.reset().play();mixer.timeScale=Number($("rigSpeed").value);playing=true;$("rigPlay").textContent="Ⅱ Playing";};
 $("rigStop").onclick=stop;
 $("rigClip").onchange=()=>{stop();if(mixer)actions.forEach(a=>a.stop());};
 $("rigSpeed").oninput=e=>{const v=Number(e.target.value);$("rigSpeedOut").textContent=v.toFixed(2)+"×";if(mixer)mixer.timeScale=v;};
 $("rigMode").onchange=e=>transform.setMode(e.target.value);
 renderer.domElement.addEventListener("pointerdown",e=>{if(transform.dragging||!model)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObject(model,true);const boneHit=hits.find(h=>h.object.isBone);if(boneHit){const btn=[...document.querySelectorAll(".rig-bone")].find(b=>b.textContent===(boneHit.object.name||""));if(btn)selectBone(boneHit.object,btn);}});
 function tick(){requestAnimationFrame(tick);const dt=Math.min(clock.getDelta(),.05);if(mixer&&playing)mixer.update(dt);orbit.update();renderer.render(scene,camera);}
 tick();
}
