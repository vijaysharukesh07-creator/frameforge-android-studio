/* FrameForge resilient UI bootstrap.
   Runs without the 3D module so navigation and basic controls remain usable
   when a CDN import or WebGL initialization fails. */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const setStatus=(id,msg)=>{const n=$(id);if(n)n.textContent=msg;};
 function activateTab(name){
  document.querySelectorAll(".tabs .tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
  document.querySelectorAll("main > .panel").forEach(p=>p.classList.toggle("active",p.id===name));
  window.scrollTo({top:0,behavior:"smooth"});
 }
 document.querySelectorAll(".tabs .tab").forEach(b=>b.addEventListener("click",()=>activateTab(b.dataset.tab)));
 // The stage panel is now accessible even if a page script fails.
 window.FrameForgeUI={activateTab,setStatus};
 const charStatus=msg=>setStatus("characterStatus",msg);
 $("buildCharacter")?.addEventListener("click",()=>charStatus("Character settings saved. Preparing the preview…"));
 $("approveCharacter")?.addEventListener("click",()=>{const name=$("characterName")?.value.trim()||"Unnamed";let list=[];try{list=JSON.parse(localStorage.getItem("frameforge.characters")||"[]")}catch{};if(!list.some(x=>x.name===name))list.push({name,style:$("characterStyle")?.value||"stylized",build:$("characterBuild")?.value||"athletic",notes:$("characterNotes")?.value||"",costume:$("costumeColor")?.value||"#53616f",accent:$("accentColor")?.value||"#c49a42"});try{localStorage.setItem("frameforge.characters",JSON.stringify(list))}catch{};charStatus(name+" design saved in this browser.");});
 $("characterIdle")?.addEventListener("click",()=>{window.FrameForgeFallbackMotion="idle";charStatus("Idle preview selected.");});
 $("characterWalk")?.addEventListener("click",()=>{window.FrameForgeFallbackMotion="walk";charStatus("Walk preview selected.");});
 $("playAnimation")?.addEventListener("click",()=>{window.FrameForgeFallbackMotion=$("animAction")?.value||"idle";charStatus("Animation preview started.");});
 $("stopAnimation")?.addEventListener("click",()=>charStatus("Animation preview stopped."));
 $("addKeyframe")?.addEventListener("click",()=>{const n=$("timelineFrame");charStatus("Keyframe request at frame "+(n?.value||1)+".");});
 $("clearKeyframes")?.addEventListener("click",()=>charStatus("Keyframe clear requested."));
 $("applyPose")?.addEventListener("click",()=>charStatus("Pose selected: "+($("posePreset")?.selectedOptions?.[0]?.textContent||"Neutral")+"."));
 $("applyScene")?.addEventListener("click",()=>setStatus("renderStatus","Scene settings updated."));
 $("playBtn")?.addEventListener("click",()=>setStatus("renderStatus","Preview playback requested."));
 $("resetBtn")?.addEventListener("click",()=>setStatus("renderStatus","Camera reset requested."));
 $("quality")?.addEventListener("change",e=>setStatus("renderStatus",e.target.value==="final"?"1080P FINAL":"720P PREVIEW"));
 // Keep module failures visible instead of leaving infinite loading labels.
 window.addEventListener("error",e=>{if(e.message)setStatus("renderStatus","SCRIPT ERROR · "+e.message.slice(0,100));});
 window.addEventListener("unhandledrejection",e=>{const m=e.reason?.message||String(e.reason||"Unknown error");setStatus("renderStatus","MODULE ERROR · "+m.slice(0,100));});
 // A compact fallback character illustration is shown if the 3D renderer does not start.
 const host=$("characterViewport");
 if(host&&!host.querySelector("canvas")){
  const fallback=document.createElement("div");fallback.className="ff-preview-fallback";fallback.innerHTML='<div class="ff-figure"><div class="ff-head"></div><div class="ff-body"></div><div class="ff-arm left"></div><div class="ff-arm right"></div><div class="ff-leg left"></div><div class="ff-leg right"></div></div><small>Preview fallback · 3D module is starting</small>';host.replaceChildren(fallback);
 }
 // Detect an old offline cache and ask the service worker to refresh.
 if("serviceWorker" in navigator){navigator.serviceWorker.getRegistration().then(r=>r?.update()).catch(()=>{});}
})();
