/* FrameForge Free Production Stages — approval and free-workflow control center.
   This coordinates the pipeline; it does not claim to replace Blender's full rigging,
   sculpting, simulation or a professional animation package. */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const stages=[
  ["Rigging & retargeting","Prepare a weighted character rig, normalize bone names, test rest pose and verify foot/root motion.","Blender + Rigify; AccuRIG/Mixamo optional free asset-prep services."],
  ["Fight choreography","Plan each beat: anticipation, attack, dodge/block, contact, recoil, stagger and recovery. Validate spacing and contact in Blender.","Blender Actions, constraints, IK and rigid-body tools."],
  ["Facial acting & lip-sync","Prepare facial shape keys/visemes, map dialogue phonemes, then review mouth timing, eyes and emotional performance.","Blender shape keys; free Blender lip-sync extensions; Rhubarb as an optional local tool."],
  ["Cinematic environments","Build reusable sets, lighting, weather, particles and controlled destruction; preview simulations at low quality.","Blender Geometry Nodes, particles, smoke/fire, cloth and rigid-body systems."],
  ["Shot-by-shot approval","Review each scene independently. Reject shots with notes and revise before packaging the final render.","FrameForge review queue + Blender preview renders."],
  ["Character creation from text","Turn the character bible into a detailed modeling brief, visual reference and asset checklist. Final mesh quality still needs modeling/asset generation.","Blender; free/open-source base meshes and locally available image/model tools."],
  ["Cloth, hair & physics","Add cloth/hair systems and collision-aware rigid-body effects only after character scale and collision proxies are stable.","Blender native simulation systems."],
  ["Soundtrack & sound design","Place narration first, then add scene-specific music, impacts, ambience and transitions; mix and mux with the final picture.","Audacity, FFmpeg, and appropriately licensed free audio assets."]
 ];
 let currentPlan=null;
 const statusKey="frameforge.production.stagechecks.v1";
 let checks={}; try{checks=JSON.parse(localStorage.getItem(statusKey)||"{}")}catch{}
 const save=()=>{try{localStorage.setItem(statusKey,JSON.stringify(checks))}catch{}};
 function renderStages(){
  const root=$("productionStageList");if(!root)return;root.replaceChildren();
  stages.forEach((s,i)=>{
   const card=document.createElement("article");card.className="stage-card";
   const head=document.createElement("div");head.className="stage-head";
   const title=document.createElement("b");title.textContent=(i+1)+". "+s[0];
   const label=document.createElement("label");label.className="stage-check";const cb=document.createElement("input");cb.type="checkbox";cb.checked=!!checks[i];cb.addEventListener("change",()=>{checks[i]=cb.checked;save();});label.append(cb,document.createTextNode(" I have checked this stage"));
   head.append(title,label);const p=document.createElement("p");p.textContent=s[1];const tools=document.createElement("small");tools.textContent="Free workflow: "+s[2];card.append(head,p,tools);root.append(card);
  });
 }
 function renderShots(){
  const root=$("shotReviewList");if(!root)return;root.replaceChildren();
  const scenes=currentPlan?.scenes||[];
  $("shotReviewSummary").textContent=scenes.length?scenes.filter(s=>s.frameforgeReview?.status==="approved").length+" / "+scenes.length+" shots approved":"Generate or load a storyboard to begin shot review.";
  scenes.forEach((s,i)=>{
   s.frameforgeReview=s.frameforgeReview||{status:"pending",notes:""};
   const card=document.createElement("article");card.className="stage-card shot-review-card";
   const title=document.createElement("b");title.textContent="Shot "+(s.number||i+1)+" · "+(s.title||"Untitled");
   const meta=document.createElement("small");meta.textContent=(Number(s.start)||0)+"s · "+(Number(s.duration)||0)+"s · "+(s.location||"Location not specified");
   const summary=document.createElement("p");summary.textContent=s.visualAction||s.summary||"No action description.";
   const notes=document.createElement("textarea");notes.rows=2;notes.placeholder="Revision notes: pose, timing, camera, contact, facial acting, environment…";notes.value=s.frameforgeReview.notes||"";
   notes.addEventListener("input",()=>{s.frameforgeReview.notes=notes.value;s.frameforgeReview.status="revision-requested";renderShotStatus(status);});
   const status=document.createElement("small");status.className="shot-status";status.textContent="Status: "+s.frameforgeReview.status;
   const actions=document.createElement("div");actions.className="two";
   const approve=document.createElement("button");approve.textContent="Approve shot";approve.addEventListener("click",()=>{s.frameforgeReview.status="approved";s.frameforgeReview.approvedAt=new Date().toISOString();renderShots();});
   const revise=document.createElement("button");revise.className="ghost";revise.textContent="Request revision";revise.addEventListener("click",()=>{s.frameforgeReview.status="revision-requested";renderShots();});
   actions.append(approve,revise);card.append(title,meta,summary,notes,status,actions);root.append(card);
  });
 }
 function renderShotStatus(node){if(node)node.textContent="Status: "+(node.parentElement?.querySelector("textarea")?.value?"revision notes saved":"pending review");}
 window.addEventListener("frameforge:director-plan",e=>{currentPlan=e.detail?.plan||null;renderShots();});
 $("approveAllShots")?.addEventListener("click",()=>{(currentPlan?.scenes||[]).forEach(s=>{s.frameforgeReview=s.frameforgeReview||{};s.frameforgeReview.status="approved";s.frameforgeReview.approvedAt=new Date().toISOString();});renderShots();});
 $("resetShotReviews")?.addEventListener("click",()=>{(currentPlan?.scenes||[]).forEach(s=>{s.frameforgeReview={status:"pending",notes:""};});renderShots();});
 $("downloadCharacterBrief")?.addEventListener("click",()=>{
  const brief={format:"frameforge-character-production-brief-v1",characters:(currentPlan?.characters||[]).map(c=>({name:c.name,description:c.description,costume:c.costume,emotionalArc:c.emotionalArc,requirements:["front/side/back turnaround","neutral A-pose","clean topology and UVs","PBR materials","facial shape keys or facial rig","deformation-tested humanoid armature","separate reusable animation actions"]}))};
  const blob=new Blob([JSON.stringify(brief,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="frameforge-character-production-brief.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
 });
 // Enforce the requested shot approval gate before the render package is exported.
 $("movieExportPackage")?.addEventListener("click",e=>{
  const scenes=currentPlan?.scenes||[];
  const waiting=scenes.filter(s=>s.frameforgeReview?.status!=="approved");
  if(waiting.length){e.preventDefault();e.stopImmediatePropagation();alert("Shot approval required: "+waiting.length+" shot(s) still need approval. Open Production → Shot-by-shot review.");document.querySelector('[data-tab="production"]')?.click();}
 },true);
 renderStages();renderShots();
})();