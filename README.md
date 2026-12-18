# FrameForge — mobile-first 3D cinematic workspace

FrameForge is a browser-based Three.js companion workspace for building and previewing cinematic scenes on Android. The Galaxy M35 (4 GB RAM) is treated as a control/preview device, not as a workstation for heavy sculpting or long final renders.

## Current production features

### Scene and viewport
- Three.js WebGL viewport with orbit controls, studio lighting, grid and transform gizmos.
- Mobile-friendly responsive layout and conservative pixel ratio.
- Short browser canvas recordings are WebM, not a full offline render pipeline.

### Blender character handoff
- Import a binary `.glb` character exported from Blender.
- Detect imported bones and skinned meshes.
- Select bones from the hierarchy and manipulate them with translate / rotate / scale gizmos.
- Inspect mesh vertex/index counts and whether skinning attributes are present.
- Play embedded glTF animation clips.

### Animation editor
- 240-frame timeline at 24 FPS.
- Per-bone transform keyframes (position, quaternion rotation and scale).
- Dope-sheet style bone tracks; select key markers to jump to frames.
- Smoothstep or linear interpolation.
- Save keyed animation data in browser local storage and export a FrameForge animation JSON file.
- CCD inverse-kinematics solver for a selected root-to-end bone chain.

## Blender character preparation

1. Create or obtain a properly modelled character in Blender.
2. Create an armature and bind the mesh with suitable skin weights (for example, automatic weights followed by manual correction).
3. Create actions in Blender if you want prebuilt clips available in FrameForge.
4. Select the character mesh and armature and export using **File → Export → glTF 2.0**.
5. Choose **GLB** as the format. Enable animation export if you want Blender actions embedded.
6. Open FrameForge → Rig Lab → import the resulting `.glb`.

A GLB should contain the mesh, armature, skin weights and optional animation clips. A static mesh or unweighted armature cannot deform correctly just because it has bones.

## Important current limitations

This is an evolving production tool, **not a complete Blender replacement**. It does not yet provide:
- In-app sculpting, retopology, UV editing, texture painting or full manual weight painting.
- Production-grade facial rig creation, blendshape editing or automatic lip-sync.
- Full IK/FK rig authoring, pole-vector controls, constraint stacks or rig templates.
- A full Bézier Graph Editor with editable handles and NLA editor.
- Multi-camera shot sequencing, compositing nodes, physically based simulation, cloth/hair simulation or a full render farm.
- Export of the custom FrameForge keyframe tracks back into a new GLB animation yet. The JSON export is the current interchange format.
- Narration/music muxing into MP4. Current browser recording is WebM and records the main scene viewport, not the Rig Lab editor viewport.

The CCD IK solver is a basic positional solver. It does not know a character's preferred anatomical limits, pole vectors, twist constraints or foot-grounding rules. Review results before using them in a final shot.

## Android performance guidance

- Start with low-poly GLB assets and small textures.
- Use 720p preview and short shots.
- Keep browser tabs closed and allow the phone to cool.
- 1080p final rendering, complex character scenes and long animations may exceed the phone's memory or thermal limits.
- Heavy modelling, simulation and final rendering are better performed on a desktop Blender workstation or a separately provisioned render machine. GitHub Pages only hosts the website; it does not provide a GPU.

## Hosting

The project is a static site and can be hosted on GitHub Pages. It loads Three.js modules from jsDelivr, so an internet connection is required for the 3D workspace. No paid cloud renderer is included.

## Project files

- `index.html` — application interface
- `styles.css` — responsive interface styles
- `app.js` — original scene and browser recording prototype
- `rig-studio.js` — GLB import, armature controls, animation timeline, IK and rig tools
- `sw.js` — service worker cache


## Production pipeline additions (experimental)
- Production tools now attach to the imported Rig Lab character: per-vertex skin influence editing, morph-target facial sliders, a Bézier handle metadata panel, camera-shot bookmarks, audio level preview controls and GLB export of keyed bone tracks.
- GLB export uses a cloned skinned hierarchy and writes position, quaternion and scale tracks from FrameForge keys. Validate exported files in Blender before relying on them.
- The graph panel currently stores handle metadata but does **not yet drive Bézier-evaluated playback**. Facial sliders only work when the imported GLB already contains morph targets; automatic phoneme alignment/lip-sync is not included. Weight painting is vertex-index based, not a viewport brush. Shot bookmarks are not yet a continuous multi-shot edit timeline. IK/FK selector is a workflow mode switch, not a full auto-rig/constraint authoring system.
- Audio controls provide preview level adjustment only. They do not yet mux narration and music into the final video. The browser render remains a short WebM viewport capture; a full cinematic renderer, shot compositor and final audio/video export pipeline are still outstanding.


## Connected cinematic scene and render pipeline
- `cinema-pipeline.js` creates a separate Three.js film scene in the main viewport with environment lighting, fog, floor and a star field.
- Connects a cloned imported skinned GLB character from Rig Lab. It applies the same keyed bone tracks through the Rig Lab frame evaluator, so the cinematic character follows the authored animation.
- Reads camera shot bookmarks from the multi-shot list. Each shot applies its stored camera transform and timeline start; shot durations determine sequence playback and render length.
- Preview and capture render the cinematic scene rather than the Rig Lab editor. WebM capture combines the viewport canvas stream with Web Audio narration/music output when supported, with music ducking based on narration playback.
- Browser capture runs in real time. It is not an offline frame renderer; 1080p, long durations and mobile thermal/memory constraints may interrupt capture. MP4 encoding, offline rendering, cloud GPU scheduling, advanced environment assets, compositing and frame-accurate narration cue alignment remain future work.


## Integrated cinematic sequencing engine (v10)
- `sequencing-engine.js` adds a dedicated sequence timeline with time-based camera keys and smooth position/quaternion interpolation between keys.
- Timed cues can switch between procedural scene presets (space, ruins, storm, ocean), trigger particle effects, and set a character pose frame. Cues can be imported from a JSON array or a `{ "cues": [...] }` object.
- A deterministic frame evaluator drives camera, scene, effects and the connected skinned GLB character at an exact requested timestamp.
- Browser preview plays narration and music with adjustable levels; cue timestamps are evaluated against the same sequence clock. Music ducking is applied during voice playback.
- MP4 video export uses WebCodecs H.264 when the browser supports it. PNG frame-batch export creates a ZIP of up to 120 sequential frames per batch, suitable for external editing/compositing.
- Projects can be saved/loaded as JSON, including camera keys, cue events and environment settings.

### Export and production limits
- The MP4 path currently encodes the rendered video stream; narration/music are available in synchronized preview but are **not yet muxed into the MP4 file**. Do not treat that MP4 as a finished narrated film.
- PNG batches are deterministic raster frames, not physically based offline rendering; they are capped at 120 frames per ZIP batch to protect mobile memory.
- Procedural scene presets and particles are a starter environment system, not a Blender-grade asset library, path tracer, compositor, fluid/cloth/rigid-body simulation or authored VFX package.
- Smooth camera interpolation and timed scene/action/effect cues are implemented. True per-phoneme lip-sync, automatic transcript alignment, advanced transitions, full audio muxing, remote render workers and reliable 30-minute mobile exports remain outstanding.
- MP4 requires WebCodecs/H.264 support and the external mp4-muxer module. The page requires an internet connection to load its modules. The Galaxy M35 4 GB device should use short 720p tests; long/high-resolution jobs may fail from memory, heat, battery or browser limits.


## Script-to-storyboard Movie Director (new)
- Paste a full screenplay/narration script and ask Gemini to produce a character bible plus timed scene-by-scene storyboard with action, camera, lighting, narration coverage, VFX, music and SFX notes.
- Submit correction notes to regenerate the plan while preserving unaffected material.
- Approve the storyboard to send scene-start and environment cues into the Cinematic Sequencer.
- Export/load a director project JSON containing the original script and plan.
- Gemini model default: `gemini-3.8-flash` through the Gemini Developer API. This uses an API key, not the consumer Gemini mobile app. The key is held in page memory only and sent directly to Google's API; do not use a sensitive key in a public browser app. A server-side proxy with secret storage and rate limits is required before public deployment.
- Important: storyboard generation is not 3D asset generation. The current sequencer only consumes scene/environment cues; character meshes, detailed motion, phoneme lip-sync, automatic camera execution, professional VFX and a remote Blender render farm are still separate unfinished integrations.


## Remote Blender rendering (new)
1. In FrameForge, generate the Gemini storyboard and approve it.
2. Optionally select narration, music and SFX audio files.
3. Choose **Export Blender Render Package (.zip)**.
4. Open the [FrameForge Google Colab Blender renderer](https://colab.research.google.com/github/vijaysharukesh07-creator/frameforge-android-studio/blob/main/colab/FrameForge_Blender_Renderer.ipynb), upload the ZIP and run the notebook cells.
5. The notebook builds a Blender project from the character bible and scene plan, renders 5-minute frame-range chunks, encodes each chunk, joins them and muxes available audio into one MP4. It can generate scene narration using Edge TTS if no narration file is supplied.
6. Download each checkpoint ZIP. To resume after a disconnect, upload the latest checkpoint and set `RESUME_FROM_CHUNK` to the first missing chunk.

### Honest current limits
- This is a real Blender rendering path using procedural 3D sets and a modular articulated character starter rig; it is not yet professional character sculpting, full facial acting/lip sync, motion capture, complex fight choreography, cloth/hair/rigid-body destruction simulation or a polished asset library.
- Scene action is currently selected from Gemini's visual-action descriptions using basic action categories; it does not yet create exact bespoke choreography for every shot.
- Edge TTS requires internet and voice availability. It is scene-timed, not phoneme-synced. Optional music and SFX are user-supplied tracks; the notebook does not compose a custom soundtrack or synthesize each designed effect.
- Colab is a temporary session, not a guaranteed free render farm. 1080p long-film rendering may take many hours or exceed free session limits. Five-minute chunks and checkpoint downloads reduce lost work but do not remove compute limits.
- The mobile website does not directly run Blender. The phone controls the project; Colab or a persistent remote workstation performs the heavy render.


## Rigged character asset and animation upgrade
- The Movie Director accepts an optional rigged GLB upload for each character. These files are included under assets/characters/ in the render package, and the Blender builder imports them in place of the procedural fallback.
- Imported GLB assets must contain an armature and weighted meshes. Embedded animation actions are available to the scene builder; it can select an explicitly named animationClip, or attempt a best-effort match between the scene action description and imported action names. The Blender build log prints imported action names to help diagnose mismatches.
- If imported meshes contain facial shape keys, the builder can key simple emotion-related controls when their names include terms such as smile, anger, fear, sad, surprise or blink. This is not a universal facial rig and does not provide dialogue phoneme lip-sync.
- Gemini's scene plan now carries animation intent, emotional direction, blocking notes and camera lens values. A camera lens value is applied per scene. Blocking notes currently guide the director but are not yet converted into full-body spatial choreography.
- For high-quality results, use professionally modeled, rigged and weighted characters with compatible action clips (for example, Mixamo humanoid clips after testing skeleton compatibility). This is asset-driven rendering, not automatic professional sculpting or automatic motion capture. Validate each imported asset and action in Blender before a long render.


## Production animation asset workflow
- The character review panel accepts a rigged GLB per character plus multiple FBX animation clips per character. FBX clips are imported in Blender, matched to the target rig by normalized bone names, and copied onto the target skeleton only when enough bones match. The filename becomes part of the action name, so name clips clearly (for example Walk.fbx, Run.fbx, Punch.fbx, Fall.fbx, Block.fbx).
- This is basic bone-name retargeting, not a full rest-pose-aware retarget solver. Different skeleton proportions, bone roll, twist bones and root conventions can still produce distortion; inspect the test render before production.
- The storyboard can now describe per-character actions, emotions, facing and screen position. Procedural fallback characters receive multi-beat anticipation/action/impact/recoil/recovery animation. Camera movement supports dolly, truck, crane and orbit beats, with per-shot lens and depth-of-field settings.
- Recommended free humanoid asset prep: AccuRIG can create a rig from a clean A/T-pose model; Mixamo provides free humanoid auto-rigging and animation clips. Both have format and skeleton constraints, and are external preparation tools rather than embedded FrameForge services.


## Free Production Control Center (v16)
- Added a Production tab with an eight-stage free-first workflow checklist covering rigging/retargeting, fight choreography, facial acting/lip-sync, environments, shot review, character creation handoff, simulations and sound design.
- Added per-shot approval/revision notes. The Blender render package export is gated until every storyboard shot is marked approved; the review status and notes travel with the scene objects in project.json.
- Added export of a structured character modeling/rigging brief from the approved character bible.
- Added links to free/open-source tools and documented service limitations.
- Important: this stage manager coordinates work and review. It does not magically provide professional text-to-mesh character generation, full rest-pose retargeting, physical fight solving, phoneme-level facial rigs or automatic soundtrack composition. Those require real assets, Blender-side systems and tested integrations. No paid service is required by the stage manager itself.
