# AEGIS Character & NPC Integration Note

Drop-in replacement package for **theshinyboi/aegis** containing the custom **Tony Stark** player rig and **11 GTA III city pedestrian NPCs**, pre-rigged on the exact **13-bone AEGIS humanoid skeleton** with baked Three.js `AnimationClip`s.

---

## 1. Pack Contents

All files export cleanly into `models/glb/` (and metadata into `models/manifest.json`):

### Player Model (Tony Stark — Infinity War Stealth Track Suit)
- **File**: `glb/aegis_tony_claude.glb`
- **Target Height**: `1.81 m` (`+Y` up, `+Z` forward, boots resting on `y = 0`)
- **Topology**: 4 `SkinnedMesh` parts (`tony_claude_body`, `tony_claude_head`, `tony_claude_handL`, `tony_claude_handR`), 2,855 triangles, original GTA III Claude face/hair/neck/hands preserved, custom `1024×1024` sRGB diffuse + emissive Mark 50 Arc Reactor texture maps.
- **Baked AnimationClips (8)**:
  - `idle` (`3.20s`) — relaxed weight shift + chest breathing + micro head glance
  - `walk` (`1.02s`) — grounded heel-to-toe stride + counter-swinging arms
  - `run` (`0.66s`) — forward sprint lean + knee drive + flight phase
  - `jump` (`1.24s`) — 5-beat crouch launch, apex tuck, and landing brace
  - `fall` (`1.35s`) — mid-air loop with flared wind-buffeted limbs
  - `wave` (`2.00s`) — expressive right-arm greeting wave
  - `check_wrist` (`2.60s`) — focused left-wrist diagnostic double-tap
  - `look_around` (`3.40s`) — shoulder-led sweeping scan

### City Pedestrian NPCs (11 Models)
- **Baked AnimationClips (2 per NPC)**: `walk` (`1.02s`), `run` (`0.66s`)
- **Root Scale**: Each NPC has its stature scale (`targetHeight / 1.81`) baked on its root node so spawning `gltf.scene` at `scale = 1` produces natural height variety:
  1. `glb/aegis_gta_navy_suit.glb` — Navy Suit Pedestrian (`1.81 m`)
  2. `glb/aegis_gta_olive_suit.glb` — Olive Suit Pedestrian (`1.80 m`)
  3. `glb/aegis_gta_lc_red.glb` — LC Street Guy (`1.78 m`)
  4. `glb/aegis_gta_brown_coat.glb` — Brown Coat Woman (`1.73 m`)
  5. `glb/aegis_gta_dark_jacket.glb` — Dark Jacket Guy (`1.82 m`)
  6. `glb/aegis_gta_dark_blazer.glb` — Businesswoman (Dark Suit) (`1.74 m`)
  7. `glb/aegis_gta_lib_worker.glb` — FBI Agent (`1.82 m`)
  8. `glb/aegis_gta_purple_coat.glb` — Purple Coat Woman (`1.75 m`)
  9. `glb/aegis_gta_charcoal_suit.glb` — Charcoal Suit Guy (`1.80 m`)
  10. `glb/aegis_gta_tan_suit.glb` — Tan Suit Woman (`1.74 m`)
  11. `glb/aegis_gta_bomber_jacket.glb` — Pinstripe Mobster (`1.83 m`)

---

## 2. Skeleton & Coordinate Conventions (Exact Match to AEGIS)

- **Axes**: `+Y` up, `+Z` forward, feet grounded at `y = 0`.
- **13 Bone Names** (matches `TONY_NEW_BONE_SPECS` in `src/tony-new-outfit-rig.js`):
  1. `hip` (root)
  2. `spine` (child of `hip`)
  3. `head` (child of `spine`)
  4. `armL` (child of `spine`), `elbowL` (child of `armL`)
  5. `armR` (child of `spine`), `elbowR` (child of `armR`)
  6. `thighL` (child of `hip`), `kneeL` (child of `thighL`), `ankleL` (child of `kneeL`)
  7. `thighR` (child of `hip`), `kneeR` (child of `thighR`), `ankleR` (child of `kneeR`)
- **Rotation Order**: All procedural clips bake quaternions from `YXZ` Euler angles.

---

## 3. Critical Integration Notes for Tony Stark (`aegis_tony_claude.glb`)

1. **Use Baked `AnimationMixer` Clips First (Recommended)**:
   ```js
   import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
   import * as THREE from 'three';

   const gltf = await new GLTFLoader().loadAsync('/models/glb/aegis_tony_claude.glb');
   const tonyRoot = gltf.scene;
   const mixer = new THREE.AnimationMixer(tonyRoot);
   const actions = Object.fromEntries(
     gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)])
   );
   actions.idle.play();
   ```
   - All `AnimationClip`s already compensate `hip.position` relative to Claude's native `Swaist_00` joint rest height so boots stay flush on `y = 0`.

2. **If Driving Bones Procedurally via `src/tony-new-outfit-rig.js`**:
   - **CRITICAL**: Do **NOT** assign `bones.hip.position.y = p.hipY` directly using a hardcoded `0.90` baseline! Claude's native GTA III waist pivot (`hipRestPos`, listed in `aegis_pack_manifest.json`) sits slightly higher/lower than synthetic `0.90`. Apply it as a delta from rest:
     ```js
     const hipRest = bones.hip.userData.restPos ?? bones.hip.position.clone();
     bones.hip.userData.restPos = hipRest;
     bones.hip.position.set(
       hipRest.x + p.hipX,
       hipRest.y + (p.hipY - 0.90),
       hipRest.z,
     );
     ```
   - Check `bodyYaw`: this GLB natively faces `+Z`. Notice `src/tony-new-outfit-model.js` sets `root.rotation.set(0, args.bodyYaw ?? Math.PI, 0)`. Adjust `bodyYaw` by `+Math.PI` if your game camera assumes `-Z` local model forward, or pass your world heading directly if `+Z` is forward.

3. **Arc Reactor Glow Material**:
   - The torso/head material includes an isolated `emissiveMap` + `KHR_materials_emissive_strength` (`1.35`). Keep `toneMapped = true` and avoid overwriting `mat.emissive` to `0x000000`, otherwise the chest Arc Reactor glow turns off.

---

## 4. Critical Integration Notes for NPCs (`src/pedestrians.js`)

1. **Always Clone with `SkeletonUtils.clone`**:
   - Because each NPC GLB uses `THREE.SkinnedMesh`, **never** call `gltf.scene.clone()` — cloned meshes would share the template skeleton bones and freeze or snap into one corner.
   - Always use Three.js `SkeletonUtils.clone`:
     ```js
     import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

     // Load once per NPC archetype, cache { scene, animations }:
     const npcInstance = SkeletonUtils.clone(template.scene);
     const mixer = new THREE.AnimationMixer(npcInstance);
     const walkAction = mixer.clipAction(THREE.AnimationClip.findByName(template.animations, 'walk'));
     const runAction = mixer.clipAction(THREE.AnimationClip.findByName(template.animations, 'run'));
     ```

2. **Match Stride Speed to Ground Velocity (Prevents Foot Skating)**:
   - `walk` is authored at `~1.42 m/s` stride pace (`1.02s` cycle). Scale playback rate with pedestrian walking speed: `walkAction.timeScale = speed / 1.42`.
   - `run` is authored at `~4.8 m/s` sprint pace (`0.66s` cycle). Scale playback rate with sprint speed: `runAction.timeScale = speed / 4.8`.
   - Crossfade smoothly between `walkAction` and `runAction` over `0.20s` when pedestrians scatter or sprint in `src/pedestrians.js`.

3. **Preserving Varied Statures**:
   - Each NPC GLB root already encodes its stature scale (`1.73 m` – `1.83 m`). Keep the loaded `npcInstance.scale` untouched (or multiply rather than overwriting `scale.setScalar(...)`).

---

## 5. Manifest & Verification

- `aegis_pack_manifest.json` lists every exported `glb/*.glb` path, SHA-256 hash, byte size, triangle/vertex count, `hipRestPos`, bone hierarchy, and clip durations so you can update `models/manifest.json` in one pass.
- Notice none of these GLBs rely on `KHR_materials_pbrSpecularGlossiness` or external textures — every diffuse and emissive map is embedded inside each `.glb` binary using standard PBR `MeshStandardMaterial`.
