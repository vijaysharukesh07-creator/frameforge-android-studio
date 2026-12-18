/* FrameForge Movie Director — Gemini-powered script breakdown.
   API keys are kept only in this page's memory and are never saved to localStorage. */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const state={plan:null,script:"",model:"gemini-3.8-flash"};
 const status=s=>{const n=$("movieDirectorStatus");if(n)n.textContent=s;};
 const SCRIPT_MAX=1000000;
 function updateScriptCount(){const field=$("movieScript"),counter=$("movieScriptCount");if(!field)return;if(field.value.length>SCRIPT_MAX)field.value=field.value.slice(0,SCRIPT_MAX);if(counter)counter.textContent=field.value.length.toLocaleString()+" / 1,000,000 characters";}
 const apiTestButton=$("testGeminiConnection"),apiStatus=$("geminiConnectionStatus");
 function setApiStatus(message,stateName){if(!apiStatus)return;apiStatus.textContent=message;apiStatus.className="api-status"+(stateName?" "+stateName:"");}
 if(apiTestButton){apiTestButton.addEventListener("click",async()=>{
  const key=$("movieGeminiKey")?.value.trim();
  if(!key){setApiStatus("Enter an API key first","error");return;}
  apiTestButton.disabled=true;apiTestButton.textContent="Testing…";setApiStatus("Checking Google AI API…","");
  try{
   const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",{method:"GET",headers:{"x-goog-api-key":key}});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error?.message||("Google API returned "+response.status));
   setApiStatus("✓ Connected · API key valid","connected");
  }catch(error){setApiStatus("✕ Not connected · "+(error.message||"Connection failed"),"error");}
  finally{apiTestButton.disabled=false;apiTestButton.textContent="Test connection";}
 });}
 const scriptField=$("movieScript");if(scriptField){scriptField.maxLength=SCRIPT_MAX;scriptField.addEventListener("input",updateScriptCount);updateScriptCount();}
 const scriptFile=$("movieScriptFile");if(scriptFile){scriptFile.addEventListener("change",async()=>{const file=scriptFile.files?.[0];if(!file)return;try{const content=await file.text();if(content.length>SCRIPT_MAX){status("Text file has "+content.length.toLocaleString()+" characters. Maximum allowed is 1,000,000.");scriptFile.value="";return;}scriptField.value=content;updateScriptCount();status("Script loaded from "+file.name+" · "+content.length.toLocaleString()+" characters.");}catch(err){status("Could not read script file: "+err.message);}});}
 const cleanJson=s=>{let t=String(s||"").trim().replace(/^\x60\x60\x60(?:json)?/i,"").replace(/\x60\x60\x60$/,"").trim();const a=t.indexOf("{"),b=t.lastIndexOf("}");if(a>=0&&b>a)t=t.slice(a,b+1);return JSON.parse(t);};
 const esc=s=>String(s??"");
 function renderPlan(plan){
  state.plan=plan;
  $("moviePlanTitle").textContent=plan.projectTitle||"Untitled film";
  $("moviePlanSummary").textContent=plan.logline||"";
  const chars=$("movieCharacters");chars.replaceChildren();
  const assetPanel=$("movieCharacterAssets");if(assetPanel)assetPanel.replaceChildren();
  (plan.characters||[]).forEach((c,i)=>{
   const card=document.createElement("article");card.className="movie-card";const h=document.createElement("b");h.textContent=c.name||"Character";
   const p=document.createElement("p");p.textContent=[c.description,c.costume,"Emotional arc: "+(c.emotionalArc||"")].filter(Boolean).join(" · ");card.append(h,p);chars.append(card);
   if(assetPanel){const upload=document.createElement("article");upload.className="movie-card";const label=document.createElement("label");label.textContent=(c.name||("Character "+(i+1)))+" · rigged GLB";
    const input=document.createElement("input");input.type="file";input.accept=".glb,model/gltf-binary";input.id="characterAsset_"+i;label.append(input);upload.append(label);
    const animLabel=document.createElement("label");animLabel.textContent="Animation FBX files (Mixamo / compatible skeleton)";
    const animInput=document.createElement("input");animInput.type="file";animInput.accept=".fbx,application/octet-stream";animInput.multiple=true;animInput.id="characterAnimations_"+i;animLabel.append(animInput);upload.append(animLabel);assetPanel.append(upload);}
  });
  const scenes=$("movieScenes");scenes.replaceChildren();
  (plan.scenes||[]).forEach((s,i)=>{const card=document.createElement("article");card.className="movie-card";const h=document.createElement("b");h.textContent="Scene "+(s.number||i+1)+": "+(s.title||"Untitled");const meta=document.createElement("small");meta.textContent=(s.start??0)+"s – "+((Number(s.start)||0)+(Number(s.duration)||0))+"s · "+(s.location||"Location not specified");const p=document.createElement("p");p.textContent=s.summary||s.visualAction||"";const detail=document.createElement("p");detail.className="movie-detail";detail.textContent="Action: "+(s.visualAction||"—")+" | Camera: "+(s.camera||"—")+" | Sound: "+[s.music,s.sfx].filter(Boolean).join(", ");card.append(h,meta,p,detail);scenes.append(card);});
  $("moviePlanPanel").hidden=false;
  $("movieApprove").disabled=false;
  window.dispatchEvent(new CustomEvent("frameforge:director-plan",{detail:{plan}}));
 }
 async function direct(){
  const key=$("movieGeminiKey").value.trim(),script=$("movieScript").value.trim();
  if(!key){status("Add your Gemini API key. It is used only for this page session.");return;}
  if(script.length<80){status("Paste the complete script (at least 80 characters) first.");return;}
  state.script=script;
  const correction=$("movieCorrection").value.trim();
  const target=Number($("movieTargetMinutes").value)||30;
  const style=$("movieVisualStyle").value;
  const prior=state.plan?JSON.stringify(state.plan):"No previous plan.";
  const prompt=`You are the lead director and production planner for FrameForge, a cinematic 3D animated-film pipeline. Turn the user's COMPLETE script into a production-ready storyboard plan. Do not rewrite or omit story events. Preserve character identities and continuity. Prioritize visible physical action, expressive acting, staging, detailed environments, cinematic camera language, motivated lighting, VFX, narration coverage, music and sound effects. This plan will be reviewed by the filmmaker before production.

Return ONLY valid JSON (no markdown) with this exact shape:
{
 "projectTitle":"string","logline":"string","visualStyle":"string",
 "characters":[{"name":"string","description":"distinct appearance, age range if script supports it, body, face, personality","costume":"materials, layers, colors, symbols","emotionalArc":"string"}],
 "scenes":[{"number":1,"title":"string","location":"specific set location","environment":"space|city|ruins|storm|ocean|underwater|forest|desert|mountain|interior","environmentDetails":"architecture, materials, terrain, foreground/midground/background landmarks, set dressing","weather":"weather and atmospheric conditions","timeOfDay":"time and lighting motivation","setDressing":["specific visible props"],"summary":"story beat","visualAction":"specific visible action, acting, movement and interaction","shotSize":"establishing wide|wide|medium|close-up|extreme close-up|over-the-shoulder|low angle|high angle|top down|insert","camera":"composition and camera language","cameraMove":"locked|dolly in|dolly out|truck left|truck right|crane up|crane down|orbit","cameraLens":42,"cameraHeight":4.5,"focusHeight":1.15,"lighting":"motivated key, fill, rim and practical lighting","narration":"exact relevant script excerpt or concise matching line","start":0,"duration":20,"fx":"specific VFX, particles and atmosphere","music":"music mood and intensity","sfx":"specific sound effects"}]
}
Rules: act as a feature-animation director and senior character animator. Split into coherent shots with cumulative timing. For every character in a scene, write a separate characterActions entry using the exact character name, physical action, emotion, optional animationClip label matching an uploaded animation filename, screenPositionX and facing. Use opposing screen positions for fight participants. Describe anticipation, silhouette, center of gravity, foot planting, arcs, timing, spacing, contact, recoil, secondary motion, follow-through and recovery. In fights, specify attacker, defender, target body part, dodge/block, impact reaction and who moves where; do not describe impossible simultaneous actions. Include eyelines, facial performance, hand acting and continuity. blocking must be explicit and camera coverage must vary in shot size, lens and movement. Do not invent a clip name if not known. Preserve script facts and all unaffected content when correcting.

ENVIRONMENT AND CINEMATOGRAPHY RULES: Treat each scene as a real film set, not a backdrop. Specify foreground, midground and background, architecture/terrain, scale cues, props, materials, weather, atmosphere and motivated practical lights. Use the expanded environment categories only when appropriate; if a location is not covered, choose the closest category and describe exact set dressing. Direct every shot with a clear shotSize, lens, camera height, focus target and one cameraMove. Vary shot sizes and camera angles deliberately; do not repeat the same framing for consecutive shots. Wide shots establish geography, close-ups capture emotion, inserts show story-critical details. Keep screen direction and eyelines continuous across cuts. Avoid generic descriptions such as "cinematic environment"; name visible objects and their positions. Do not claim the renderer creates assets it cannot represent: describe a set that can be built from procedural geometry and reusable assets.

VISUAL STYLE: ${style}
TARGET RUNTIME: ${target} minutes.
USER SCRIPT:
${script}

PREVIOUS PLAN:
${prior}

USER CORRECTIONS:
${correction||"None. Create the first complete plan."}`;
  const btn=$("movieAnalyze");btn.disabled=true;status("Gemini is reading the script and building the film plan…");
  try{
   const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(state.model)+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({contents:[{role:"user",parts:[{text:prompt}]}],generationConfig:{responseMimeType:"application/json",temperature:.35,maxOutputTokens:16000}})});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error?.message||("Gemini API returned "+response.status));
   const raw=data.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("")||"";
   const plan=cleanJson(raw);
   if(!Array.isArray(plan.scenes)||!plan.scenes.length)throw new Error("Gemini returned no scenes. Try again or shorten the script.");
   plan.scenes=plan.scenes.map((s,i)=>({...s,number:s.number||i+1,start:Number(s.start)||0,duration:Math.max(1,Number(s.duration)||20)}));
   renderPlan(plan);status("Plan ready: "+plan.characters?.length+" characters, "+plan.scenes.length+" scenes. Review it before applying.");
  }catch(e){status("Director error: "+e.message);}
  finally{btn.disabled=false;}
 }
 function approve(){
  if(!state.plan)return;
  const plan=state.plan;
  const cues=(plan.scenes||[]).map(s=>({time:Number(s.start)||0,type:"scene",value:["space","ruins","storm","ocean"].includes(s.environment)?s.environment:"space",actorFrame:1,note:[s.title,s.visualAction,s.camera,s.lighting,s.fx].filter(Boolean).join(" — ")}));
  const duration=Math.max(1,...(plan.scenes||[]).map(s=>(Number(s.start)||0)+(Number(s.duration)||0)));
  window.dispatchEvent(new CustomEvent("frameforge:director-plan",{detail:{plan,cues,duration}}));
  status("Approved storyboard sent to the Cinematic Sequencer. Note: this applies scene timing and environment cues; detailed generated assets and character animation still need the production renderer.");
 }
 function exportPlan(){
  if(!state.plan)return;
  const payload={format:"frameforge-movie-director-v1",script:state.script,plan:state.plan,approvedAt:new Date().toISOString()};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="frameforge-movie-plan.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
 }

 async function exportRenderPackage(){
  if(!state.plan){status("Generate or load a storyboard first.");return;}
  const button=$("movieExportPackage");button.disabled=true;status("Packaging the Blender project and optional audio tracks…");
  try{
   const JSZip=(await import("https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm")).default;
   const zip=new JSZip();
   const assets={characters:{},animations:{}};
    (state.plan.characters||[]).forEach((ch,i)=>{
     const safe=(ch.name||("character_"+(i+1))).replace(/[^a-z0-9_-]+/gi,"_");
     const input=document.getElementById("characterAsset_"+i),file=input?.files?.[0];
     if(file){const path="assets/characters/"+safe+".glb";zip.file(path,file);assets.characters[ch.name]=path;}
     const animationInput=document.getElementById("characterAnimations_"+i);
     const animationFiles=Array.from(animationInput?.files||[]);
     if(animationFiles.length){assets.animations[ch.name]=[];animationFiles.forEach((anim,j)=>{const path="assets/animations/"+safe+"/clip_"+(j+1)+".fbx";zip.file(path,anim);assets.animations[ch.name].push(path);});}
    });
    const payload={format:"frameforge-blender-render-v3",script:state.script,plan:state.plan,assets,approvedAt:new Date().toISOString()};
   zip.file("project.json",JSON.stringify(payload,null,2));
   for(const [id,name] of [["movieNarrationFile","narration"],["movieMusicFile","music"],["movieSfxFile","sfx"]]){
    const file=$(id).files?.[0];if(file)zip.file(name+file.name.slice(file.name.lastIndexOf(".")),file);
   }
   zip.file("README.txt","FrameForge Blender Render Package. Upload this ZIP to the FrameForge Colab Blender renderer. No AI-generated video clips are used; Blender builds and renders code-generated 3D scenes.\n");
   const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE"});
   const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="frameforge-blender-render-package.zip";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
   status("Render package exported. Open the Colab notebook and upload this ZIP.");
  }catch(e){status("Package export failed: "+e.message);}
  finally{button.disabled=false;}
 }
 $("movieAnalyze").addEventListener("click",direct);
 $("movieCorrect").addEventListener("click",()=>{if(!state.plan){status("Create a first plan before requesting corrections.");return;}direct();});
 $("movieApprove").addEventListener("click",approve);
 $("movieExportPlan").addEventListener("click",exportPlan);
 $("movieExportPackage").addEventListener("click",exportRenderPackage);
 $("movieLoadPlan").addEventListener("change",async e=>{const f=e.target.files?.[0];if(!f)return;try{const d=JSON.parse(await f.text());state.script=d.script||"";$("movieScript").value=state.script;renderPlan(d.plan||d);status("Saved storyboard loaded. You can correct or approve it.");}catch(err){status("Could not load plan: "+err.message);}});
})();