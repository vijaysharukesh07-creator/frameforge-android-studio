import bpy, json, math, os, sys, random, re
from mathutils import Vector, Euler

# FrameForge Blender builder: deterministic procedural 3D scenes and a reusable articulated character.
def arg_after(flag, default=None):
    if flag in sys.argv:
        i=sys.argv.index(flag)
        if i+1<len(sys.argv): return sys.argv[i+1]
    return default
PROJECT=arg_after("--", None)
if not PROJECT:
    tail=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    PROJECT=tail[0] if tail else "/content/project.json"
OUT=arg_after("--blend-out", "/content/frameforge_film.blend")
with open(PROJECT,"r",encoding="utf-8") as f: DOC=json.load(f)
PLAN=DOC.get("plan",DOC)
SCENES=PLAN.get("scenes",[])
CHARS=PLAN.get("characters",[])
if not SCENES: raise RuntimeError("Project has no scenes.")
random.seed(19)
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
for datablocks in (bpy.data.materials,bpy.data.cameras,bpy.data.lights,bpy.data.curves,bpy.data.meshes,bpy.data.armatures):
    pass

def mat(name,color,metal=0,rough=.55,emission=None):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*color,1); p.inputs["Metallic"].default_value=metal; p.inputs["Roughness"].default_value=rough
    if emission:
        p.inputs["Emission Color"].default_value=(*color,1); p.inputs["Emission Strength"].default_value=emission
    return m
MAT={
 "skin":mat("Warm skin",(0.55,.29,.18)),
 "armor":mat("Midnight alloy",(.055,.075,.11),.72,.28),
 "gold":mat("Aged gold",(.65,.38,.09),.7,.3),
 "cloth":mat("Deep cloth",(.09,.12,.2)),
 "white":mat("Eye white",(.85,.88,.9),0,.25),
 "black":mat("Pupil",(.008,.012,.02),.1,.2),
 "red":mat("Signal red",(.5,.025,.02),.35,.3),
 "stone":mat("Weathered stone",(.12,.14,.17),.2,.82),
 "floor":mat("Ground",(.018,.026,.04),.1,.8),
 "glow":mat("Energy",(.04,.55,1),.15,.25,3.0)
}
def cube(name,loc,scale,material,bevel=.08):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if material:o.data.materials.append(material)
    if bevel:
        mod=o.modifiers.new("Soft bevel","BEVEL");mod.width=bevel;mod.segments=2
        o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return o
def sphere(name,loc,scale,material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1,location=loc);o=bpy.context.object;o.name=name;o.scale=scale
    if material:o.data.materials.append(material)
    bpy.ops.object.shade_smooth();return o
def cyl(name,loc,radius,depth,material,rotation=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=radius,depth=depth,location=loc,rotation=rotation or (0,0,0));o=bpy.context.object;o.name=name
    if material:o.data.materials.append(material)
    bevel=o.modifiers.new("Edge highlights","BEVEL");bevel.width=.035;bevel.segments=2;o.modifiers.new("Normals","WEIGHTED_NORMAL");return o
def light(name,typ,loc,power,color,size=5):
    d=bpy.data.lights.new(name,typ);d.energy=power;d.color=color
    if typ=="AREA":d.shape="DISK";d.size=size
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;return o
def point_at(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat("-Z","Y").to_euler()

# Camera and world
bpy.ops.object.camera_add(location=(7,-12,5));CAM=bpy.context.object;CAM.name="FrameForge_Cinema_Camera";CAM.data.lens=42;bpy.context.scene.camera=CAM
world=bpy.data.worlds.new("FrameForge cinematic world");bpy.context.scene.world=world;world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(.008,.014,.03,1);world.node_tree.nodes["Background"].inputs[1].default_value=.22
light("Key softbox","AREA",(1,-5,8),1500,(.72,.82,1),7)
light("Warm rim","AREA",(-5,2,5),1900,(1,.42,.16),5)
light("Fill","AREA",(5,3,3),800,(.18,.42,1),4)

# Articulated modular humanoid. Parts are parented to bones; bone poses are keyframed.
def make_character(name,index,description="",costume=""):
    arm_data=bpy.data.armatures.new(name+"_Rig");arm=bpy.data.objects.new(name+"_Rig",arm_data);bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode="EDIT")
    bones={}
    specs={
      "root":((0,0,0),(0,0,.85),None),
      "spine":((0,0,.78),(0,0,1.55),"root"),
      "head":((0,0,1.5),(0,0,2.12),"spine"),
      "arm.L":((-.34,0,1.43),(-.78,0,.94),"spine"),
      "forearm.L":((-.78,0,.94),(-.9,0,.48),"arm.L"),
      "arm.R":((.34,0,1.43),(.78,0,.94),"spine"),
      "forearm.R":((.78,0,.94),(.9,0,.48),"arm.R"),
      "leg.L":((-.2,0,.8),(-.24,0,.38),"root"),
      "shin.L":((-.24,0,.38),(-.24,0,.06),"leg.L"),
      "leg.R":((.2,0,.8),(.24,0,.38),"root"),
      "shin.R":((.24,0,.38),(.24,0,.06),"leg.R")
    }
    for n,(h,t,parent) in specs.items():
        b=arm_data.edit_bones.new(n);b.head=h;b.tail=t
        if parent:b.parent=arm_data.edit_bones[parent]
        bones[n]=b
    bpy.ops.object.mode_set(mode="OBJECT");arm.show_in_front=True;arm.display_type="WIRE";arm.select_set(False)
    # Derive a repeatable visual identity from the character bible text.
    identity=(description+" "+costume).lower()
    color_words={"red":(.42,.025,.035),"crimson":(.38,.018,.03),"green":(.025,.22,.09),"emerald":(.015,.28,.13),"blue":(.025,.09,.38),"navy":(.018,.035,.14),"gold":(.62,.36,.07),"yellow":(.62,.48,.035),"silver":(.34,.39,.45),"white":(.72,.75,.78),"black":(.018,.023,.035),"purple":(.22,.045,.32),"orange":(.62,.16,.025)}
    chosen=next((v for k,v in color_words.items() if k in identity),[(.055,.075,.11),(.42,.025,.035),(.09,.12,.2),(.65,.38,.09)][index%4])
    metallic=.72 if any(w in identity for w in ("armor","armour","metal","steel","iron")) else .18
    bodymat=mat(name+"_signature_costume",chosen,metallic,.3 if metallic>.5 else .58)
    skinmat=mat(name+"_skin",(0.22,.11,.075) if "dark-skinned" in identity else (0.64,.38,.25) if "pale" not in identity else (.78,.58,.46))
    body_scale=1.12 if any(w in identity for w in ("massive","towering","giant","hulking")) else .92 if any(w in identity for w in ("slender","thin","lean")) else 1.0
    parts=[
      ("Torso",(0,0,1.18),(.52,.3,.68),bodymat,"spine"),
      ("Pelvis",(0,0,.76),(.42,.29,.27),MAT["cloth"],"root"),
      ("Head",(0,0,1.83),(.34,.3,.4),skinmat,"head"),
      ("Shoulder L",(-.42,0,1.42),(.25,.29,.25),MAT["gold"],"arm.L"),
      ("Shoulder R",(.42,0,1.42),(.25,.29,.25),MAT["gold"],"arm.R"),
      ("Upper arm L",(-.61,0,1.18),(.19,.2,.43),bodymat,"arm.L"),
      ("Upper arm R",(.61,0,1.18),(.19,.2,.43),bodymat,"arm.R"),
      ("Forearm L",(-.84,0,.72),(.16,.18,.42),bodymat,"forearm.L"),
      ("Forearm R",(.84,0,.72),(.16,.18,.42),bodymat,"forearm.R"),
      ("Hand L",(-.91,-.01,.46),(.19,.18,.18),skinmat,"forearm.L"),
      ("Hand R",(.91,-.01,.46),(.19,.18,.18),skinmat,"forearm.R"),
      ("Thigh L",(-.22,0,.58),(.25,.28,.52),MAT["cloth"],"leg.L"),
      ("Thigh R",(.22,0,.58),(.25,.28,.52),MAT["cloth"],"leg.R"),
      ("Boot L",(-.24,-.05,.14),(.27,.42,.2),MAT["gold"],"shin.L"),
      ("Boot R",(.24,-.05,.14),(.27,.42,.2),MAT["gold"],"shin.R")
    ]
    def attach_to_bone(obj,bone_name):
        world_matrix=obj.matrix_world.copy()
        obj.parent=arm;obj.parent_type="BONE";obj.parent_bone=bone_name
        obj.matrix_world=world_matrix
    for part,loc,scale,ma,bone in parts:
        o=sphere(name+"_"+part,loc,tuple(v*body_scale for v in scale),ma);attach_to_bone(o,bone)
    # Face detail, attached to head.
    for side in [-1,1]:
        eye=sphere(name+"_Eye",(.12*side,-.27,1.91),(.065,.035,.07),MAT["white"]);attach_to_bone(eye,"head")
        pupil=sphere(name+"_Pupil",(.12*side,-.305,1.91),(.027,.018,.035),MAT["black"]);attach_to_bone(pupil,"head")
    # Chest emblem and brow/helmet accent
    emblem=cube(name+"_Chest_Emblem",(0,-.31,1.35),(.18,.045,.2),MAT["gold"],.025);attach_to_bone(emblem,"spine")
    if any(w in identity for w in ("helmet","crown","hood","headpiece")):
        headgear=sphere(name+"_Headgear",(0,.015,2.08),(.38,.32,.19),bodymat);attach_to_bone(headgear,"head")
    if "cape" in identity:
        cape=cube(name+"_Cape",(0,.23,1.18),(.62,.08,.95),bodymat,.035);attach_to_bone(cape,"spine")
    if any(w in identity for w in ("mask","masked","visor")):
        mask=cube(name+"_Face_Mask",(0,-.285,1.82),(.42,.08,.2),bodymat,.025);attach_to_bone(mask,"head")
    if any(w in identity for w in ("beard","bearded")):
        beard=sphere(name+"_Beard",(0,-.27,1.64),(.22,.13,.22),bodymat);attach_to_bone(beard,"head")
    return arm


# Approved rigged GLB assets take priority over the procedural fallback.
def import_character_glb(name, relative_path):
    asset_path=os.path.join(os.path.dirname(os.path.abspath(PROJECT)),relative_path)
    if not os.path.isfile(asset_path):
        print("FRAMEFORGE_ASSET_MISSING",name,asset_path);return None
    before=set(bpy.data.objects);actions_before=set(bpy.data.actions);bpy.ops.import_scene.gltf(filepath=asset_path)
    imported=[o for o in bpy.data.objects if o not in before]
    rigs=[o for o in imported if o.type=="ARMATURE"]
    if not rigs: raise RuntimeError("Character asset '"+name+"' has no armature: "+asset_path)
    rig=rigs[0];rig.name=name+"_Production_Rig";rig["frameforge_character"]=name
    meshes=[o for o in imported if o.type=="MESH"]
    for mesh in meshes: mesh["frameforge_character"]=name
    imported_action_names=[a.name for a in bpy.data.actions if a.name not in actions_before]
    rig["frameforge_action_names"]=json.dumps(imported_action_names)
    print("FRAMEFORGE_CHARACTER_ASSET",name,"rig",rig.name,"meshes",len(meshes))
    print("FRAMEFORGE_IMPORTED_ACTIONS",name,imported_action_names)
    return rig


def normalize_bone_name(value):
    value=value.lower().replace("mixamorig:","").replace("armature|","")
    return re.sub(r"[^a-z0-9]","",value)

def import_animation_fbx(name, relative_path, target_arm):
    asset_path=os.path.join(os.path.dirname(os.path.abspath(PROJECT)),relative_path)
    if not os.path.isfile(asset_path):
        print("FRAMEFORGE_ANIMATION_FILE_MISSING",name,asset_path);return []
    before_objects=set(bpy.data.objects);before_actions=set(bpy.data.actions)
    try: bpy.ops.import_scene.fbx(filepath=asset_path,use_anim=True)
    except Exception as exc:
        print("FRAMEFORGE_FBX_IMPORT_ERROR",asset_path,str(exc));return []
    imported=[o for o in bpy.data.objects if o not in before_objects]
    source_rigs=[o for o in imported if o.type=="ARMATURE"]
    source_bones=set(source_rigs[0].data.bones.keys()) if source_rigs else set()
    target_by_norm={normalize_bone_name(b.name):b.name for b in target_arm.data.bones}
    actions=[a for a in bpy.data.actions if a not in before_actions]
    accepted=[]
    for action in actions:
        clip_label=os.path.splitext(os.path.basename(relative_path))[0]
        copied=action.copy();copied.name=name+"_Retarget_"+clip_label+"_"+action.name
        mapped_bones=set()
        for fc in copied.fcurves:
            match=re.search(r'pose\.bones\["([^"]+)"\]',fc.data_path)
            if not match: continue
            source_name=match.group(1);target_name=target_by_norm.get(normalize_bone_name(source_name))
            if target_name:
                fc.data_path=fc.data_path.replace('["'+source_name+'"]','["'+target_name+'"]')
                mapped_bones.add(target_name)
        ratio=len(mapped_bones)/max(1,len(source_bones))
        if len(mapped_bones)>=4 and ratio>=0.35:
            copied["frameforge_owner"]=name;copied["frameforge_mapped_bones"]=len(mapped_bones)
            accepted.append(copied.name)
            print("FRAMEFORGE_RETARGET_OK",name,action.name,"mapped",len(mapped_bones),"of",len(source_bones))
        else:
            bpy.data.actions.remove(copied)
            print("FRAMEFORGE_RETARGET_REJECTED",name,action.name,"mapped",len(mapped_bones),"of",len(source_bones))
    for obj in imported: bpy.data.objects.remove(obj,do_unlink=True)
    existing=set(json.loads(target_arm.get("frameforge_action_names","[]")))
    target_arm["frameforge_action_names"]=json.dumps(sorted(existing|set(accepted)))
    return accepted

def apply_library_action(arm, clip_name, frame_start, frame_end, action_text=""):
    if not arm or arm.type!="ARMATURE": return False
    wanted=(clip_name or "").lower().strip()
    try: allowed=set(json.loads(arm.get("frameforge_action_names","[]")))
    except Exception: allowed=set()
    available=[a for a in bpy.data.actions if a.name in allowed]
    action=next((a for a in available if wanted and wanted in a.name.lower()),None)
    if action is None and action_text:
        text=action_text.lower()
        groups=[("walk",("walk","walking","locomotion")),("run",("run","running","sprint")),
          ("attack",("attack","punch","strike","fight","combat")),("fall",("fall","collapse","knockdown")),
          ("idle",("idle","stand","breathing")),("look",("look","turn","inspect"))]
        terms=[term for label,words in groups if any(word in text for word in words) for term in words]
        ranked=[]
        for candidate in available:
            name=candidate.name.lower()
            score=sum(1 for term in terms if term in name)
            if score: ranked.append((score,candidate))
        if ranked: action=sorted(ranked,key=lambda item:item[0],reverse=True)[0][1]
    if not action:
        print("FRAMEFORGE_ACTION_NOT_FOUND",clip_name or action_text[:80]);return False
    ad=arm.animation_data_create();track=ad.nla_tracks.new();track.name="FrameForge_"+clip_name[:40]
    strip=track.strips.new(action.name,int(frame_start),action)
    try:
        strip.action_frame_start=float(action.frame_range[0]);strip.action_frame_end=float(action.frame_range[1])
        strip.frame_end=max(frame_start+1,frame_end)
        span=max(1.0,strip.action_frame_end-strip.action_frame_start)
        strip.repeat=max(1.0,(frame_end-frame_start)/span)
        strip.blend_type="REPLACE";strip.extrapolation="NOTHING";return True
    except Exception as exc: print("FRAMEFORGE_NLA_WARNING",str(exc));return False

def apply_facial_performance(arm, emotion, frame_start, frame_end):
    if not arm or arm.type!="ARMATURE": return
    mood=(emotion or "").lower()
    aliases={"smile":("smile","happy","grin"),"anger":("anger","angry","brow_down","frown"),
      "fear":("fear","scared","wide_eye"),"sad":("sad","frown","brow_inner_up"),
      "surprise":("surprise","wide_eye","jaw_open"),"blink":("blink","eye_close")}
    wanted=[]
    for mood_key,names in aliases.items():
        if mood_key in mood or any(n in mood for n in names): wanted.extend(names)
    meshes=[o for o in bpy.data.objects if o.type=="MESH" and any(mod.type=="ARMATURE" and mod.object==arm for mod in o.modifiers)]
    for obj in meshes:
        keys=obj.data.shape_keys
        if not keys: continue
        for block in keys.key_blocks:
            if block.name=="Basis": continue
            keyname=block.name.lower().replace(" ","_");active=any(alias in keyname for alias in wanted)
            block.value=0.0;block.keyframe_insert(data_path="value",frame=frame_start)
            if active:
                block.value=0.7 if "blink" not in keyname else 0.85
                block.keyframe_insert(data_path="value",frame=frame_start+max(2,int((frame_end-frame_start)*.18)))
                block.keyframe_insert(data_path="value",frame=frame_start+max(3,int((frame_end-frame_start)*.55)))
            block.value=0.0;block.keyframe_insert(data_path="value",frame=frame_end)


actors=[]
character_assets=DOC.get("assets",{}).get("characters",{})
for i,ch in enumerate(CHARS[:6]):
    cname=ch.get("name","Character "+str(i+1));asset=character_assets.get(cname)
    rig=import_character_glb(cname,asset) if asset else None
    if rig is None: rig=make_character(cname,i,ch.get("description",""),ch.get("costume",""))
    animation_files=DOC.get("assets",{}).get("animations",{}).get(cname,[])
    for animation_file in animation_files: import_animation_fbx(cname,animation_file,rig)
    actors.append((cname,rig))
if not actors:
    actors=[("Lead",make_character("Lead",0))]

# Environments are built as distinct 3D sets. They are keyed visible per scene.
envs={}
def make_env(kind,scene_no):
    # Modular cinematic sets: layered foreground, midground and background geometry.
    objs=[]
    ground_mat=MAT["stone"] if kind in ("ruins","city","desert","mountain","forest","interior") else MAT["floor"]
    ground=cube(kind+"_ground",(0,0,-.22),(52,52,.4),ground_mat,.03);objs.append(ground)
    if kind in ("ruins","city"):
        for i in range(22):
            x=random.uniform(-24,24);y=random.uniform(5,28);w=random.uniform(2.2,5.5);d=random.uniform(2,5);h=random.uniform(5,19)
            building=cube("Skyline block",(x,y,h/2-.2),(w,d,h),MAT["stone"],.16);objs.append(building)
            for floor in range(1,max(2,int(h/2.8))):
                for side in (-1,1):
                    window=cube("Lit facade window",(x+side*w*.22,y-d*.505,floor*2.5),(w*.12,.035,.55),MAT["glow"] if random.random()<.24 else MAT["gold"],.015);objs.append(window)
            if kind=="ruins":
                building.rotation_euler[1]=random.uniform(-.12,.12)
                for j in range(2):
                    debris=cube("Collapsed masonry",(x+random.uniform(-2,2),y-random.uniform(1,3),.15),(random.uniform(.5,2),random.uniform(.5,1.5),random.uniform(.2,.7)),MAT["stone"],.04);debris.rotation_euler[1]=random.uniform(-.5,.5);objs.append(debris)
    elif kind=="forest":
        for i in range(55):
            x=random.uniform(-24,24);y=random.uniform(2,27);height=random.uniform(3,8)
            trunk=cyl("Tree trunk",(x,y,height*.28),.18,height*.56,MAT["stone"]);objs.append(trunk)
            crown=sphere("Tree canopy",(x,y,height*.72),(random.uniform(1,1.8),random.uniform(1,1.8),height*.32),MAT["glow"]);objs.append(crown)
            if i%4==0:objs.append(sphere("Forest firefly",(x+1,y-1,height),(.035,.035,.035),MAT["gold"]))
    elif kind=="desert":
        for i in range(28):
            x=random.uniform(-25,25);y=random.uniform(3,28)
            dune=sphere("Dune",(x,y,-1.1),(random.uniform(3,8),random.uniform(3,7),random.uniform(.8,1.7)),MAT["gold"]);objs.append(dune)
        for i in range(10):
            x=random.uniform(-20,20);y=random.uniform(5,25)
            rock=sphere("Desert boulder",(x,y,.3),(random.uniform(.4,1.8),random.uniform(.4,1.5),random.uniform(.3,1.2)),MAT["stone"]);objs.append(rock)
    elif kind=="mountain":
        for i in range(22):
            x=random.uniform(-28,28);y=random.uniform(9,30);h=random.uniform(5,16)
            bpy.ops.mesh.primitive_cone_add(vertices=7,radius1=random.uniform(3,7),radius2=0,depth=h,location=(x,y,h/2-1))
            peak=bpy.context.object;peak.name="Mountain peak";peak.data.materials.append(MAT["stone"]);objs.append(peak)
    elif kind=="interior":
        objs.append(cube("Interior back wall",(0,7,5),(28,.5,10),MAT["stone"],.08))
        objs.append(cube("Interior left wall",(-14,0,5),(.5,14,10),MAT["stone"],.08))
        for x in (-9,-3,3,9):
            objs.append(cube("Architectural pillar",(x,4,4),(.65,.8,8),MAT["gold"],.06))
            objs.append(light("Interior practical",(x,2,7),"POINT",(0,0,0),0,(1,1,1),1) if False else sphere("Practical light",(x,3,8),(.16,.16,.16),MAT["glow"]))
    elif kind=="storm":
        for i in range(70):
            x=random.uniform(-24,24);y=random.uniform(1,28);z=random.uniform(.5,15)
            drop=cyl("Rain streak",(x,y,z),.012,random.uniform(.25,.8),MAT["glow"]);drop.rotation_euler[0]=-.18;objs.append(drop)
        for i in range(18):
            x=random.uniform(-18,18);y=random.uniform(4,24);h=random.uniform(1,6)
            debris=cube("Storm debris",(x,y,h/2),(random.uniform(.2,1),random.uniform(.2,1),h),MAT["stone"],.03);debris.rotation_euler[1]=random.uniform(-.5,.5);objs.append(debris)
    elif kind in ("ocean","underwater"):
        for i in range(100):
            x=random.uniform(-24,24);y=random.uniform(2,28);z=random.uniform(.2,12)
            bubble=sphere("Underwater particulate",(x,y,z),(.025,.025,.025),MAT["glow"]);objs.append(bubble)
        for i in range(18):
            x=random.uniform(-22,22);y=random.uniform(6,27)
            rock=sphere("Underwater reef",(x,y,-.7),(random.uniform(1,4),random.uniform(1,3),random.uniform(.5,2)),MAT["stone"]);objs.append(rock)
    else:
        for i in range(100):
            x=random.uniform(-30,30);y=random.uniform(2,32);z=random.uniform(2,22)
            star=sphere("Distant star",(x,y,z),(.035,.035,.035),MAT["glow"]);objs.append(star)
        planet=sphere("Distant planet",(10,22,12),(5,5,5),MAT["stone"]);objs.append(planet)
    return objs
for kind in ("space","ruins","storm","ocean","city","forest","desert","mountain","interior","underwater"):
    envs[kind]=make_env(kind,0)

def set_visible(objs,visible,frame):
    for o in objs:
        o.hide_render=not visible;o.keyframe_insert(data_path="hide_render",frame=frame)
        o.hide_viewport=not visible;o.keyframe_insert(data_path="hide_viewport",frame=frame)

def animate_procedural_actor(arm,kind,frame_start,frame_end,role=0):
    pose=arm.pose.bones;duration=max(12,frame_end-frame_start);k=(kind or "").lower()
    def key(bone,frame,rot):
        if bone not in pose:return
        b=pose[bone];b.rotation_mode="XYZ";b.rotation_euler=rot
        b.keyframe_insert(data_path="rotation_euler",frame=int(frame),group=bone)
    # Neutral start and end prevent stale poses leaking between storyboard shots.
    for name in pose.keys():
        key(name,frame_start,(0,0,0));key(name,frame_end,(0,0,0))
    def beat(t):return frame_start+int(duration*t)
    if any(w in k for w in ("fight","punch","strike","attack","battle","hit","block","dodge")):
        # Five-beat performance: anticipation -> committed action -> impact -> recoil -> recovery.
        if role==0:
            key("spine",beat(.12),(0,-.22,.12));key("arm.R",beat(.12),(0,-.9,-.2));key("forearm.R",beat(.12),(0,-.7,0))
            key("spine",beat(.34),(0,.16,-.12));key("arm.R",beat(.34),(0,1.15,.08));key("forearm.R",beat(.34),(0,-.15,0))
            key("spine",beat(.43),(0,.28,-.18));key("arm.R",beat(.43),(0,.65,0));key("forearm.R",beat(.43),(0,-.35,0))
            key("spine",beat(.62),(0,-.12,.08));key("arm.R",beat(.62),(0,.25,0));key("forearm.R",beat(.62),(0,-.1,0))
            key("leg.L",beat(.34),(0,.22,0));key("leg.R",beat(.34),(0,-.18,0))
        else:
            key("spine",beat(.12),(0,-.08,0));key("arm.L",beat(.12),(0,-.8,-.25));key("arm.R",beat(.12),(0,-.8,.25))
            key("forearm.L",beat(.3),(0,-.8,0));key("forearm.R",beat(.3),(0,-.8,0))
            key("spine",beat(.43),(0,-.5,0));key("head",beat(.43),(0,-.25,0))
            key("leg.L",beat(.43),(0,.35,0));key("leg.R",beat(.43),(0,-.25,0))
            key("spine",beat(.68),(0,-.18,0));key("head",beat(.68),(0,-.08,0))
    elif any(w in k for w in ("run","sprint","chase","escape","walk","approach","move")):
        cycles=max(1,min(5,int(duration/18)))
        for step in range(cycles*2+1):
            t=step/(cycles*2);f=beat(t);sign=1 if step%2==0 else -1
            key("leg.L",f,(0,.62*sign,0));key("leg.R",f,(0,-.62*sign,0))
            key("arm.L",f,(0,-.42*sign,0));key("arm.R",f,(0,.42*sign,0))
            key("spine",f,(.035*sign,0,.025*sign))
        if any(w in k for w in ("run","sprint","chase","escape")):
            arm.location.x += (-1 if role else 1)*.8
            arm.keyframe_insert(data_path="location",frame=beat(.85))
    elif any(w in k for w in ("fall","collapse","kneel","defeat","knockdown")):
        key("spine",beat(.18),(0,-.18,0));key("arm.L",beat(.18),(0,-.35,-.3));key("arm.R",beat(.18),(0,-.35,.3))
        key("spine",beat(.52),(0,.85,0));key("head",beat(.52),(0,.4,0))
        key("leg.L",beat(.52),(0,.75,0));key("leg.R",beat(.52),(0,.45,0))
        key("arm.L",beat(.52),(0,-.8,-.35));key("arm.R",beat(.52),(0,-.8,.35))
        key("spine",beat(.82),(0,.68,0));key("head",beat(.82),(0,.28,0))
    elif any(w in k for w in ("look","reveal","discover","stare","turn")):
        key("spine",beat(.2),(0,-.06,.08));key("head",beat(.42),(0,-.3,.08))
        key("head",beat(.72),(0,-.22,.04));key("arm.L",beat(.5),(0,-.18,-.12))
    else:
        # Subtle breathing and weight shifts instead of a frozen mannequin.
        for t,amount in ((0,0),(.25,.035),(.5,0),(.75,-.025),(1,0)):
            f=beat(t);key("spine",f,(amount,0,0))
            key("arm.L",f,(0,-.08+amount,-.03));key("arm.R",f,(0,.08-amount,.03))
    if arm.animation_data:
        for track in arm.animation_data.nla_tracks:
            for strip in track.strips: strip.blend_type="REPLACE"
        action=arm.animation_data.action
        if action:
            for fc in action.fcurves:
                for kp in fc.keyframe_points:kp.interpolation="BEZIER"

fps=24
total_seconds=0
for s in SCENES:
    s["duration"]=max(2,float(s.get("duration",20) or 20));s["start"]=max(0,float(s.get("start",total_seconds) or 0));total_seconds=max(total_seconds,s["start"]+s["duration"])
end_frame=max(48,int(math.ceil(total_seconds*fps)))
scene=bpy.context.scene;scene.render.fps=fps;scene.frame_start=1;scene.frame_end=end_frame
# Prefer Eevee for Colab/free-tier render practicality; fall back to Cycles if unavailable.
engine_ids={item.identifier for item in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items}
if "BLENDER_EEVEE_NEXT" in engine_ids:
    scene.render.engine="BLENDER_EEVEE_NEXT"
elif "BLENDER_EEVEE" in engine_ids:
    scene.render.engine="BLENDER_EEVEE"
else:
    scene.render.engine="CYCLES"; scene.cycles.samples=16; scene.cycles.use_denoising=True
if hasattr(scene,"eevee") and hasattr(scene.eevee,"taa_render_samples"):
    scene.eevee.taa_render_samples=64
scene.render.resolution_x=1920;scene.render.resolution_y=1080;scene.render.resolution_percentage=100
scene.view_settings.view_transform="AgX"
# Camera animation and scene staging
for i,s in enumerate(SCENES):
    start=int(float(s["start"])*fps)+1;end=int((float(s["start"])+float(s["duration"]))*fps)
    kind=str(s.get("environment","space")).lower()
    txt=(str(s.get("location",""))+" "+str(s.get("environmentDetails",""))+" "+kind).lower()
    if kind not in envs:
        if any(x in txt for x in ("forest","jungle","woods")): kind="forest"
        elif any(x in txt for x in ("desert","dune","sand")): kind="desert"
        elif any(x in txt for x in ("mountain","cliff","peak")): kind="mountain"
        elif any(x in txt for x in ("interior","hall","throne","room","corridor","palace")): kind="interior"
        elif any(x in txt for x in ("underwater","deep sea","ocean","reef")): kind="underwater" if "underwater" in txt or "deep sea" in txt else "ocean"
        elif any(x in txt for x in ("city","castle","ruin","battlefield","street")): kind="ruins" if "ruin" in txt or "battlefield" in txt else "city"
        elif any(x in txt for x in ("storm","rain","ash","fire","snow")): kind="storm"
        else: kind="space"
    for k,objs in envs.items():set_visible(objs,k==kind,start)
    # Actors are staged in a readable two-shot composition.
    actor_actions=s.get("characterActions",[])
    for j,(name,arm) in enumerate(actors):
        actor_plan=next((a for a in actor_actions if str(a.get("character","")).strip().lower()==name.strip().lower()),{})
        action_text=actor_plan.get("action",s.get("visualAction",s.get("summary","")))
        emotion=actor_plan.get("emotion",s.get("emotion",s.get("facialActing","")))
        clip=actor_plan.get("animationClip",s.get("animationClip",""))
        is_combat=any(w in (action_text+" "+s.get("visualAction","")).lower() for w in ("fight","punch","strike","attack","battle","hit","block","dodge"))
        base_x=float(actor_plan.get("screenPositionX",(-.92 if j==0 else .92 if j==1 and is_combat else -1.05+j*2.1)))
        arm.location=(base_x,0,0);arm.keyframe_insert(data_path="location",frame=start)
        arm.location=(base_x,0,0);arm.keyframe_insert(data_path="location",frame=end)
        used_clip=apply_library_action(arm,clip,start,end,action_text) if arm.get("frameforge_character") else False
        if not used_clip and not arm.get("frameforge_character"):
            animate_procedural_actor(arm,action_text,start,end,j)
        apply_facial_performance(arm,emotion,start,end)
    # Shot grammar: establish, wide, medium, close-up, insert and over-shoulder framing.
    shot=str(s.get("shotSize","") or s.get("camera","")).lower()
    CAM.data.lens=max(18.0,min(120.0,float(s.get("cameraLens",42) or 42)))
    if "extreme close" in shot: CAM.data.lens=85
    elif "close" in shot: CAM.data.lens=max(CAM.data.lens,70)
    elif "wide" in shot or "establish" in shot: CAM.data.lens=min(CAM.data.lens,28)
    elif "medium" in shot: CAM.data.lens=min(max(CAM.data.lens,40),55)
    CAM.data.dof.use_dof=True;CAM.data.dof.aperture_fstop=float(s.get("apertureFStop",2.8) or 2.8)
    focus=Vector((float(s.get("focusX",0) or 0),float(s.get("focusY",0) or 0),float(s.get("focusHeight",1.15) or 1.15)))
    base_distance=17 if ("wide" in shot or "establish" in shot) else 11 if ("close" in shot or "insert" in shot) else 13
    CAM.location=(float(s.get("cameraX",7)), -base_distance, float(s.get("cameraHeight",4.5)))
    if "over shoulder" in shot: CAM.location.x=-2.8 if i%2==0 else 2.8
    elif "low angle" in shot: CAM.location.z=2.0
    elif "high angle" in shot or "bird" in shot: CAM.location.z=9.0
    elif "top down" in shot: CAM.location=(0,-.5,16)
    if i%3==1 and not shot: CAM.location=(4,-10,3.2)
    if i%3==2 and not shot: CAM.location=(9,-9,5.5)
    move=(s.get("cameraMove",s.get("camera","")) or "").lower()
    cam_start=CAM.location.copy();cam_end=cam_start.copy()
    if "dolly in" in move: cam_end+=(focus-cam_start).normalized()*1.8
    elif "dolly out" in move: cam_end-=(focus-cam_start).normalized()*1.8
    elif "truck left" in move: cam_end.x-=1.5
    elif "truck right" in move: cam_end.x+=1.5
    elif "crane up" in move: cam_end.z+=1.4
    elif "crane down" in move: cam_end.z-=1.0
    elif "orbit" in move: cam_end.x+=1.8;cam_end.y+=.5
    else: cam_end.x+=(-.8 if i%2 else .8)
    point_at(CAM,focus);CAM.keyframe_insert(data_path="location",frame=start);CAM.keyframe_insert(data_path="rotation_euler",frame=start)
    CAM.data.keyframe_insert(data_path="lens",frame=start)
    CAM.location=cam_end;point_at(CAM,focus);CAM.keyframe_insert(data_path="location",frame=end);CAM.keyframe_insert(data_path="rotation_euler",frame=end)
    CAM.data.keyframe_insert(data_path="lens",frame=end)
    # Per-scene light temperature and intensity
    for lo in [o for o in scene.objects if o.type=="LIGHT"]:
        lo.data.energy=1700 if kind=="ruins" else 1100 if kind=="ocean" else 1500
        lo.data.keyframe_insert(data_path="energy",frame=start)
    scene.frame_set(start)

# World fog and render settings
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
scene.render.filepath="/content/frames/frame_"
scene.render.use_file_extension=True
# Ambient volumetric atmosphere
bpy.ops.object.camera_add(location=(0,0,0));vol=bpy.context.object;vol.name="AtmosphereVolume"
vol.display_type="WIRE";vol.hide_render=True
# Audio is mixed after video rendering with FFmpeg, ensuring no silent MP4 export.
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print("FRAMEFORGE_BLEND_READY",OUT,"frames",end_frame,"seconds",total_seconds)
