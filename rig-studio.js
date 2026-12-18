import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/TransformControls.js";

const $=id=>document.getElementById(id);
const host=$("rigViewport");
if(host){
 let renderer,scene,camera,orbit,transform,mixer,model,skeletonHelper,clock;
 let clips=[],actions=[],selectedBone=null,playing=false;
 const rigKeys=JSON.parse(localStorage.getItem("frameforge.rigKeys")||"{}");
 let timelineFrame=1,timelinePlaying=false,lastTimelineTime=0;
 const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
 scene=new THREE.Scene();scene.background=new THREE.Color("#090f1b");
 camera=new THREE.PerspectiveCamera(35,1,.01,1000);camera.position.set(3,2.2,5);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 host.appendChild(renderer.domElement);
 orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.07;orbit.target.set(0,1,0);
 transform=new TransformControls(camera,renderer.domElement);transform.setSize(.75);transform.addEventListener("dragging-changed",e=>orbit.enabled=!e.value);transform.addEventListener("objectChange",()=>{if(selectedBone)syncBoneFields();});scene.add(transform.getHelper());
 scene.add(new THREE.HemisphereLight(0xc6dcff,0x202b3d,2));
 const key=new THREE.DirectionalLight(0xffe3c1,3.2);key.position.set(4,7,5);key.castShadow=true;scene.add(key);
 const fill=new THREE.DirectionalLight(0x72aaff,1.4);fill.position.set(-5,3,-4);scene.add(fill);
 const floor=new THREE.GridHelper(10,20,0x3b5877,0x1a2b40);floor.position.y=-.015;scene.add(floor);
 clock=new THREE.Clock();
 function resize(){const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 new ResizeObserver(resize).observe(host);resize();
 function frameObject(obj){const box=new THREE.Box3().setFromObject(obj);if(box.isEmpty())return;const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z);orbit.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(max*1.7,max*1.1,max*2.2));camera.near=Math.max(.001,max/1000);camera.far=max*100;camera.updateProjectionMatrix();orbit.update();}
 function applyLook(){key.intensity=Number($("rigKeyLight").value);fill.intensity=Number($("rigFillLight").value);$("rigKeyOut").textContent=key.intensity.toFixed(1);$("rigFillOut").textContent=fill.intensity.toFixed(1);scene.background.set($("rigBackground").value);const lens=Number($("rigLens").value);camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(36/(2*lens)));camera.updateProjectionMatrix();if(model){const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),radius=box.getBoundingSphere(new THREE.Sphere()).radius;const shot=$("rigShot").value,focus=center.clone();if(shot==="close")focus.y+=size.y*.22;if(shot==="medium")focus.y+=size.y*.08;const factor=shot==="wide"?1.65:shot==="close"?.62:shot==="medium"?.95:1.2;const dir=camera.position.clone().sub(orbit.target).normalize();const dist=radius/Math.max(.1,Math.sin(THREE.MathUtils.degToRad(camera.fov/2)))*factor;orbit.target.copy(focus);camera.position.copy(focus).add(dir.multiplyScalar(dist));orbit.update();}}
 $("rigApplyLook").onclick=applyLook;
 $("rigKeyLight").oninput=applyLook; $("rigFillLight").oninput=applyLook; $("rigBackground").onchange=applyLook; $("rigLens").onchange=applyLook; $("rigShot").onchange=applyLook;
 function buildBoneTree(root){
  const box=$("rigBones");box.innerHTML="";
  const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});
  if(!bones.length){box.textContent="No bones found. This file is not a skinned/armature character.";return;}
  const frag=document.createDocumentFragment();
  bones.forEach((bone,i)=>{const b=document.createElement("button");b.className="rig-bone";b.textContent=bone.name||"Bone_"+i;b.onclick=()=>selectBone(bone,b);frag.appendChild(b);});
  box.appendChild(frag);$("rigStatus").textContent=bones.length+" bones detected. Select a bone, then drag the transform gizmo. Use Rotate/Move/Scale to adjust it.";
 }
 function selectBone(bone,button){selectedBone=bone;transform.attach(bone);document.querySelectorAll(".rig-bone").forEach(x=>x.classList.remove("selected"));button.classList.add("selected");syncBoneFields();$("rigSelectedBone").textContent=bone.name||"Unnamed bone";}
 function syncBoneFields(){if(!selectedBone)return;["x","y","z"].forEach((a,i)=>{$("boneP"+a.toUpperCase()).value=selectedBone.position.getComponent(i).toFixed(3);$("boneR"+a.toUpperCase()).value=THREE.MathUtils.radToDeg(selectedBone.rotation.getComponent(i)).toFixed(1);});}
 function saveRigKeys(){localStorage.setItem("frameforge.rigKeys",JSON.stringify(rigKeys));}
 function renderDope(){const root=$("rigDopeSheet");root.innerHTML="";const names=Object.keys(rigKeys).filter(n=>rigKeys[n]?.length);if(!names.length){root.textContent="No keyed bones yet.";return;}names.forEach(name=>{const row=document.createElement("div");row.className="rig-dope-row";const label=document.createElement("span");label.textContent=name;row.append(label);const lane=document.createElement("div");lane.className="rig-dope-lane";rigKeys[name].forEach(k=>{const dot=document.createElement("button");dot.className="rig-key-dot";dot.style.left=((k.frame-1)/239*100)+"%";dot.title=name+" · frame "+k.frame;dot.onclick=()=>{timelineFrame=k.frame;$("rigTimeline").value=k.frame;applyRigFrame(k.frame);};lane.append(dot);});row.append(lane);root.append(row);});}
 function captureBoneKey(){if(!selectedBone){$("rigStatus").textContent="Select a bone before inserting a key.";return;}const n=selectedBone.name||"Bone";rigKeys[n]=rigKeys[n]||[];rigKeys[n]=rigKeys[n].filter(k=>k.frame!==timelineFrame);rigKeys[n].push({frame:timelineFrame,p:selectedBone.position.toArray(),q:selectedBone.quaternion.toArray(),s:selectedBone.scale.toArray()});rigKeys[n].sort((a,b)=>a.frame-b.frame);saveRigKeys();renderDope();$("rigStatus").textContent="Key inserted: "+n+" at frame "+timelineFrame+".";}
 function applyRigFrame(frame){if(!model)return;timelineFrame=frame;$("rigFrameOut").textContent=frame+" / 240";Object.entries(rigKeys).forEach(([name,keys])=>{const bone=model.getObjectByName(name);if(!bone||!keys.length)return;const a=[...keys].filter(k=>k.frame<=frame).pop()||keys[0],b=keys.find(k=>k.frame>=frame)||keys[keys.length-1];let t=a===b?0:(frame-a.frame)/(b.frame-a.frame||1);if($("rigInterpolation").value==="smooth")t=t*t*(3-2*t);bone.position.fromArray(a.p).lerp(new THREE.Vector3().fromArray(b.p),t);bone.quaternion.fromArray(a.q).slerp(new THREE.Quaternion().fromArray(b.q),t);bone.scale.fromArray(a.s).lerp(new THREE.Vector3().fromArray(b.s),t);});if(selectedBone)syncBoneFields();}
 function populateMeshes(){const box=$("rigMeshes");box.innerHTML="";const meshes=[];model.traverse(o=>{if(o.isMesh)meshes.push(o);});meshes.forEach((m,i)=>{const b=document.createElement("button");b.className="rig-bone";b.textContent=(m.name||"Mesh_"+i)+(m.isSkinnedMesh?" · skinned":"");b.onclick=()=>{const mat=Array.isArray(m.material)?m.material[0]:m.material;const skin=m.geometry.attributes.skinIndex,weights=m.geometry.attributes.skinWeight;$("rigStatus").textContent=(m.name||"Mesh")+" · "+m.geometry.attributes.position.count+" vertices · "+(m.geometry.index?.count||m.geometry.attributes.position.count)+" indices · "+(m.isSkinnedMesh?"skinned mesh":"static mesh")+(skin&&weights?" · skin attributes present":"")+(mat?" · "+mat.type:"");};box.append(b);});
 const bones=[];model.traverse(o=>{if(o.isBone)bones.push(o);});["ikRoot","ikEnd"].forEach(id=>{const sel=$(id);sel.innerHTML="";bones.forEach((bone,i)=>sel.add(new Option(bone.name||"Bone_"+i,bone.uuid)));});}
 function solveCCD(){
  if(!model){$("rigStatus").textContent="Import a rigged character first.";return;}
  const root=model.getObjectByProperty("uuid",$("ikRoot").value),end=model.getObjectByProperty("uuid",$("ikEnd").value);
  if(!root||!end){$("rigStatus").textContent="Choose both a root and end bone.";return;}
  const chain=[];let node=end.parent;while(node){if(node.isBone)chain.push(node);if(node===root)break;node=node.parent;}
  if(chain[chain.length-1]!==root){$("rigStatus").textContent="The selected root must be an ancestor of the end bone.";return;}
  const target=new THREE.Vector3(Number($("ikX").value)||0,Number($("ikY").value)||0,Number($("ikZ").value)||0);
  const effector=new THREE.Vector3(),jointPos=new THREE.Vector3(),toEff=new THREE.Vector3(),toTarget=new THREE.Vector3(),delta=new THREE.Quaternion(),parentQ=new THREE.Quaternion(),worldQ=new THREE.Quaternion();
  for(let iter=0;iter<18;iter++){for(const joint of chain){model.updateMatrixWorld(true);end.getWorldPosition(effector);joint.getWorldPosition(jointPos);toEff.copy(effector).sub(jointPos).normalize();toTarget.copy(target).sub(jointPos).normalize();if(toEff.lengthSq()<1e-8||toTarget.lengthSq()<1e-8)continue;delta.setFromUnitVectors(toEff,toTarget);joint.getWorldQuaternion(worldQ);worldQ.premultiply(delta);if(joint.parent){joint.parent.getWorldQuaternion(parentQ);parentQ.invert();joint.quaternion.copy(parentQ.multiply(worldQ));}else joint.quaternion.copy(worldQ);}}
  model.updateMatrixWorld(true);end.getWorldPosition(effector);$("rigStatus").textContent="CCD IK solved · residual "+effector.distanceTo(target).toFixed(3)+" scene units. Insert keyframes to preserve the pose.";
  if(selectedBone)syncBoneFields();
 }
 $("ikSolve").onclick=solveCCD;
 $("ikReset").onclick=()=>{$("ikX").value=0;$("ikY").value=1;$("ikZ").value=0;};

 function exportRigAnimation(){const data={format:"frameforge-rig-animation-v1",fps:24,frameCount:240,interpolation:$("rigInterpolation").value,character:model?.name||"Imported character",tracks:rigKeys};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="frameforge-animation.json";a.click();URL.revokeObjectURL(url);}

 function stop(){playing=false;if(mixer) mixer.timeScale=0;$("rigPlay").textContent="▶ Play";}
 function loadModel(gltf){
  selectedBone=null;transform.detach();
  if(model){scene.remove(model);model.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});}
  model=gltf.scene;model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  scene.add(model);clips=gltf.animations||[];mixer=clips.length?new THREE.AnimationMixer(model):null;
  const select=$("rigClip");select.innerHTML="";
  if(!clips.length){select.add(new Option("No embedded animation clips",""));}else clips.forEach((clip,i)=>select.add(new Option(clip.name||"Action "+(i+1),String(i))));
  actions=[];if(mixer)clips.forEach(c=>actions.push(mixer.clipAction(c)));
  buildBoneTree(model);populateMeshes();frameObject(model);stop();const hasSkin=!!model.getObjectByProperty("isSkinnedMesh",true);$("rigStatus").textContent="Loaded "+(model.name||"character")+". "+(hasSkin?"Skinned mesh detected.":"No skinned mesh detected; bones may be display-only.");
 }
 $("rigFile").addEventListener("change",async e=>{
  const file=e.target.files?.[0];if(!file)return;
  $("rigStatus").textContent="Reading "+file.name+"…";
  try{const buffer=await file.arrayBuffer();new GLTFLoader().parse(buffer,"",gltf=>loadModel(gltf),err=>{$("rigStatus").textContent="Could not parse model: "+err.message;});}
  catch(err){$("rigStatus").textContent="Import failed: "+err.message;}
 });
 $("rigFrame").onclick=()=>{if(model)frameObject(model);};
 $("rigPlay").onclick=()=>{if(Object.keys(rigKeys).length){timelinePlaying=true;lastTimelineTime=performance.now();$("rigPlay").textContent="Ⅱ Playing timeline";return;}if(!mixer||!clips.length){$("rigStatus").textContent="No keyed animation or embedded animation clip yet.";return;}const i=Number($("rigClip").value||0);actions.forEach((a,n)=>{if(n!==i)a.stop();});actions[i]?.reset().play();mixer.timeScale=Number($("rigSpeed").value);playing=true;$("rigPlay").textContent="Ⅱ Playing";};
 $("rigStop").onclick=()=>{stop();timelinePlaying=false;};
 $("rigClip").onchange=()=>{stop();if(mixer)actions.forEach(a=>a.stop());};
 $("rigSpeed").oninput=e=>{const v=Number(e.target.value);$("rigSpeedOut").textContent=v.toFixed(2)+"×";if(mixer)mixer.timeScale=v;};
 $("rigMode").onchange=e=>transform.setMode(e.target.value);
 $("rigTimeline").oninput=e=>{timelinePlaying=false;applyRigFrame(Number(e.target.value));};
 $("rigAddKey").onclick=captureBoneKey;
 $("rigDeleteKey").onclick=()=>{if(!selectedBone)return;const n=selectedBone.name||"Bone";if(rigKeys[n]){rigKeys[n]=rigKeys[n].filter(k=>k.frame!==timelineFrame);if(!rigKeys[n].length)delete rigKeys[n];saveRigKeys();renderDope();}};
 $("rigExportAnim").onclick=exportRigAnimation;
 $("rigBoneSearch").oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll(".rig-bone").forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q));};
 $("rigApplyTransform").onclick=()=>{if(!selectedBone)return;["x","y","z"].forEach((a,i)=>{selectedBone.position.setComponent(i,Number($("boneP"+a.toUpperCase()).value)||0);selectedBone.rotation.setComponent(i,THREE.MathUtils.degToRad(Number($("boneR"+a.toUpperCase()).value)||0));});selectedBone.updateMatrixWorld(true);};
 ["bonePX","bonePY","bonePZ","boneRX","boneRY","boneRZ"].forEach(id=>$(id).addEventListener("change",()=>{}));
 renderDope();
 renderer.domElement.addEventListener("pointerdown",e=>{if(transform.dragging||!model)return;const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObject(model,true);const boneHit=hits.find(h=>h.object.isBone);if(boneHit){const btn=[...document.querySelectorAll(".rig-bone")].find(b=>b.textContent===(boneHit.object.name||""));if(btn)selectBone(boneHit.object,btn);}});
  window.FrameForgeRig={get model(){return model;},get camera(){return camera;},get keys(){return rigKeys;},get frame(){return timelineFrame;},setFrame(f){timelineFrame=Math.max(1,Math.min(240,Math.round(f)));$("rigTimeline").value=timelineFrame;applyRigFrame(timelineFrame);},applyFrameTo(target,frame){if(!target)return;Object.entries(rigKeys).forEach(([name,keys])=>{const bone=target.getObjectByName(name);if(!bone||!keys.length)return;const a=[...keys].filter(k=>k.frame<=frame).pop()||keys[0],b=keys.find(k=>k.frame>=frame)||keys[keys.length-1];let t=a===b?0:(frame-a.frame)/(b.frame-a.frame||1);if($("rigInterpolation").value==="smooth")t=t*t*(3-2*t);bone.position.fromArray(a.p).lerp(new THREE.Vector3().fromArray(b.p),t);bone.quaternion.fromArray(a.q).slerp(new THREE.Quaternion().fromArray(b.q),t);bone.scale.fromArray(a.s).lerp(new THREE.Vector3().fromArray(b.s),t);});target.updateMatrixWorld(true);},refresh(){renderer.render(scene,camera);}};
 function tick(){requestAnimationFrame(tick);const dt=Math.min(clock.getDelta(),.05);if(mixer&&playing)mixer.update(dt);if(timelinePlaying){timelineFrame+=dt*24;if(timelineFrame>240)timelineFrame=1;$("rigTimeline").value=Math.floor(timelineFrame);applyRigFrame(Math.floor(timelineFrame));}orbit.update();renderer.render(scene,camera);}
 tick();
}
