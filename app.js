import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const $ = id => document.getElementById(id);
let viewport = $("characterViewport");
let renderer, scene, camera, pod, stars, clock, playing=true, raf=0, startTime=0;
let audioVoiceUrl=null, audioMusicUrl=null, mediaRecorder=null, recordedChunks=[];
let characterRoot=null, characterParts={}, characterMotion="idle";
let characterView=false, orbitTheta=0, orbitPhi=1.48, orbitRadius=7.2, dragPoint=null;
let animMode="idle", animPlaying=false, animStart=0, animFrame=1, customKeys=JSON.parse(localStorage.getItem("frameforge.keyframes")||"[]");
let approvedCharacters=JSON.parse(localStorage.getItem("frameforge.characters")||"[]");
const lowMemory = true; // conservative default for Galaxy M35 / 4 GB RAM
const state = {title:"Escape from the Void",motion:"cinematic",atmosphere:"space",cameraMove:"push",quality:"preview"};

function cpart(parent,geo,mat,pos,scale){const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(scale)m.scale.set(...scale);parent.add(m);return m;}
function cmat(color,rough=.6,metal=.1){return new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});}
function buildCharacter(){
 if(!scene)return;
 if(characterRoot){scene.remove(characterRoot);characterRoot.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 const stylized=$("characterStyle").value==="stylized",build=$("characterBuild").value,wide=build==="powerful"?1.18:build==="lean"?.9:1;
 const armor=cmat($("costumeColor").value,stylized?.42:.28,.78),edge=cmat($("accentColor").value,.3,.72),dark=cmat("#101722",.48,.65),steel=cmat("#8796a7",.26,.88),black=cmat("#171c25",.82,.12);
 const glow=new THREE.MeshStandardMaterial({color:0x8eeaff,emissive:0x1685b5,emissiveIntensity:1.8,metalness:.5,roughness:.2});
 characterRoot=new THREE.Group();characterRoot.position.set(0,-1.45,1.1);scene.add(characterRoot);
 const torso=new THREE.Group();torso.position.y=1.8;characterRoot.add(torso);
 const add=(p,g,m,x,y,z,sx=1,sy=1,sz=1)=>cpart(p,g,m,[x,y,z],[sx,sy,sz]);
 add(torso,new THREE.CapsuleGeometry(.43,.78,5,12),black,0,0,0,wide,.95,.72);
 add(torso,new THREE.CapsuleGeometry(.39,.72,5,12),armor,0,.04,.12,wide,.95,.72);
 add(torso,new THREE.BoxGeometry(.78,.16,.52),edge,0,.43,.08);
 add(torso,new THREE.BoxGeometry(.22,.58,.1),dark,0,.04,.43);
 add(torso,new THREE.BoxGeometry(.13,.46,.06),edge,0,.03,.49);
 add(torso,new THREE.BoxGeometry(.34,.22,.12),steel,0,-.48,.32);
 add(torso,new THREE.CylinderGeometry(.16,.19,.22,12),dark,0,.57,0);
 const head=new THREE.Group();head.position.set(0,.91,.03);torso.add(head);
 add(head,new THREE.SphereGeometry(.35,24,18),dark,0,0,0,.94,1.12,.9);
 add(head,new THREE.SphereGeometry(.325,24,18),steel,0,-.015,.075,.94,1.08,.92);
 add(head,new THREE.BoxGeometry(.5,.13,.12),armor,0,.23,.12);
 add(head,new THREE.BoxGeometry(.48,.07,.11),dark,0,.11,.355);
 add(head,new THREE.BoxGeometry(.095,.25,.1),dark,0,-.035,.39);
 for(const s of [-1,1]){add(head,new THREE.BoxGeometry(.15,.035,.035),glow,s*.125,.065,.405,1,1,.65);add(head,new THREE.BoxGeometry(.12,.24,.09),armor,s*.245,-.13,.28,.8,1,1);add(head,new THREE.BoxGeometry(.12,.08,.1),edge,s*.19,-.31,.28);}
 add(head,new THREE.BoxGeometry(.25,.1,.12),dark,0,-.34,.32);
 characterParts={arms:[],legs:[],torso,head};
 for(const s of [-1,1]){
  const shoulder=new THREE.Group();shoulder.position.set(s*.48,.38,0);torso.add(shoulder);
  add(shoulder,new THREE.SphereGeometry(.27,16,12),armor,0,0,0,1.2,.78,1.05);add(shoulder,new THREE.BoxGeometry(.34,.12,.42),edge,0,.08,.02);
  const arm=new THREE.Group();arm.position.set(s*.57,.25,0);torso.add(arm);characterParts.arms.push({pivot:arm,side:s});
  add(arm,new THREE.CapsuleGeometry(.13,.42,4,10),dark,0,-.25,0);add(arm,new THREE.CapsuleGeometry(.145,.4,4,10),armor,0,-.25,.04);add(arm,new THREE.CylinderGeometry(.16,.14,.13,12),edge,0,-.49,.04);add(arm,new THREE.CapsuleGeometry(.15,.22,4,10),steel,0,-.65,.06);
  for(let k=0;k<3;k++)add(arm,new THREE.BoxGeometry(.24,.045,.2),dark,0,-.57-k*.065,.17);
  const leg=new THREE.Group();leg.position.set(s*.22,-.55,0);characterRoot.add(leg);characterParts.legs.push({pivot:leg,side:s});
  add(leg,new THREE.CapsuleGeometry(.17,.58,4,10),dark,0,-.35,0);add(leg,new THREE.CapsuleGeometry(.18,.56,4,10),armor,0,-.34,.035);add(leg,new THREE.BoxGeometry(.34,.12,.34),edge,0,-.12,.08);add(leg,new THREE.BoxGeometry(.32,.25,.43),dark,0,-.72,.12);add(leg,new THREE.BoxGeometry(.35,.12,.48),steel,0,-.79,.12);
 }
 add(torso,new THREE.CylinderGeometry(.36,.39,.15,12),dark,0,-.55,0,1,1,.8);add(torso,new THREE.BoxGeometry(.2,.18,.08),edge,0,-.55,.34);
 const capeShape=new THREE.Shape();capeShape.moveTo(-.36,.48);capeShape.quadraticCurveTo(-.55,-.2,-.72,-1.35);capeShape.lineTo(-.42,-1.23);capeShape.lineTo(0,-1.48);capeShape.lineTo(.42,-1.23);capeShape.lineTo(.72,-1.35);capeShape.quadraticCurveTo(.55,-.2,.36,.48);capeShape.closePath();
 const cape=new THREE.Mesh(new THREE.ShapeGeometry(capeShape,10),new THREE.MeshStandardMaterial({color:0x421d2b,roughness:.9,side:THREE.DoubleSide}));cape.position.set(0,1.05,-.32);cape.rotation.x=-.08;characterRoot.add(cape);
 add(torso,new THREE.SphereGeometry(.13,12,8),edge,0,.48,-.16);
 $("characterPreviewName").textContent=$("characterName").value||"Unnamed";$("characterPreviewStyle").textContent=stylized?"Stylized cinematic armour":"Realistic metallic armour";$("characterStatus").textContent="Armoured character rebuilt. Drag the preview to inspect the design.";
}
function currentPose(t){
 const phase=t*2*Math.PI;
 let arms=[0,0],legs=[0,0],torso=0;
 if(animMode==="idle"){arms=[Math.sin(phase*.5)*.035,-Math.sin(phase*.5)*.035];torso=Math.sin(phase*.5)*.018;}
 if(animMode==="walk"){arms=[Math.sin(phase)*.48,-Math.sin(phase)*.48];legs=[-Math.sin(phase)*.48,Math.sin(phase)*.48];torso=Math.sin(phase*2)*.025;}
 if(animMode==="run"){arms=[Math.sin(phase*1.5)*.8,-Math.sin(phase*1.5)*.8];legs=[-Math.sin(phase*1.5)*.82,Math.sin(phase*1.5)*.82];torso=.08;}
 if(animMode==="punch"){const hit=Math.max(0,Math.sin(phase));arms=[-.12, -1.05*hit];torso=-.22*hit;}
 if(animMode==="custom"&&customKeys.length){
  const frame=Math.max(1,Math.min(120,animFrame)),keys=[...customKeys].sort((x,y)=>x.frame-y.frame),before=keys.filter(k=>k.frame<=frame).pop()||keys[0],after=keys.find(k=>k.frame>=frame)||keys[keys.length-1],mix=before===after?0:(frame-before.frame)/(after.frame-before.frame||1);
  const lerp=(x,y)=>x+(y-x)*mix;return {arms:before.arms.map((v,i)=>lerp(v,after.arms[i])),legs:before.legs.map((v,i)=>lerp(v,after.legs[i])),torso:lerp(before.torso,after.torso)};
 }
 return {arms,legs,torso};
}
function applyPoseToRig(pose){
 if(!characterParts.arms)return;
 characterParts.arms.forEach(({pivot},i)=>pivot.rotation.x=pose.arms[i]||0);
 characterParts.legs.forEach(({pivot},i)=>pivot.rotation.x=pose.legs[i]||0);
 characterParts.torso.rotation.y=pose.torso||0;
}
function animateCharacter(t){applyPoseToRig(currentPose(t));}
function capturePose(){return {frame:animFrame,arms:characterParts.arms.map(x=>x.pivot.rotation.x),legs:characterParts.legs.map(x=>x.pivot.rotation.x),torso:characterParts.torso.rotation.y};}
function renderKeyframes(){
 const box=$("keyframeList");if(!box)return;box.innerHTML="";
 if(!customKeys.length){box.textContent="No custom keyframes yet.";return;}
 customKeys.sort((a,b)=>a.frame-b.frame).forEach(k=>{const tag=document.createElement("button");tag.className="keyframe-chip";tag.textContent="◆ F"+k.frame;tag.onclick=()=>{$("timelineFrame").value=k.frame;animFrame=k.frame;updateTimeline();animMode="custom";applyPoseToRig(k);};box.append(tag);});
}
function updateTimeline(){if($("frameLabel"))$("frameLabel").textContent=animFrame+" / 120";}
function initAnimationDesk(){
 $("animAction").onchange=()=>{animMode=$("animAction").value;animPlaying=false;};
 $("playAnimation").onclick=()=>{animMode=$("animAction").value;animPlaying=true;animStart=clock.getElapsedTime()-(animFrame-1)/24;playing=true;$("playAnimation").textContent="Ⅱ Playing";};
 $("stopAnimation").onclick=()=>{animPlaying=false;playing=false;$("playAnimation").textContent="▶ Play animation";};
 $("timelineFrame").oninput=e=>{animFrame=Number(e.target.value);animMode="custom";$("animAction").value="custom";updateTimeline();applyPoseToRig(currentPose(animFrame/24));};
 $("addKeyframe").onclick=()=>{const pose=capturePose();customKeys=customKeys.filter(k=>k.frame!==animFrame);customKeys.push(pose);localStorage.setItem("frameforge.keyframes",JSON.stringify(customKeys));animMode="custom";$("animAction").value="custom";renderKeyframes();};
 $("clearKeyframes").onclick=()=>{customKeys=[];localStorage.removeItem("frameforge.keyframes");renderKeyframes();};
 $("applyPose").onclick=()=>{const p=$("posePreset").value;let arms=[0,0],legs=[0,0],torso=0;if(p==="armsUp")arms=[-2.4,-2.4];if(p==="guard")arms=[-1.25,-1.25];if(p==="point")arms=[0,-1.5];applyPoseToRig({arms,legs,torso});};
 renderKeyframes();updateTimeline();
}
