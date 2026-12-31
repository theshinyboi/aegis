# Jericho Hall of Armor — Suit-Up Sequence Integration Guide

This note is a handoff guide for any AI or engineer integrating this 24-second Titan armor suit-up sequence into **Jericho** (`https://github.com/theshinyboi/aegis`) as an in-game Hall of Armor cinematic.

---

## 1. Files to Copy Into the Game

The scene is cleanly split so you can drop the animation engine directly into Three.js without copying the preview UI:

| File | Responsibility | Keep for In-Game? |
| --- | --- | --- |
| `public/models/titan.glb` | Authentic Titan armor GLB (multi-primitive named parts, material slots `0..11`) | Yes |
| `public/models/aegis_tony_claude.glb` | Authentic Tony Stark SkinnedMesh rig with `idle`, `check_wrist`, `look_around` clips | Yes |
| `src/scene/suitUpTimeline.ts` | **Pure, zero-DOM/zero-Three.js** 24.0s choreography math (`ARMOR_TRACKS`, camera path, energy/glow states, `evaluateBodyClipY`, `helmetTuck`, `hideTonyHead`, `hideTonyHands`, clip weights) | Yes |
| `src/scene/suitUpTimeline.test.ts` | `node:test` invariants guarding track ordering, clip plane seams, hand/head gating, and camera finiteness | Recommended |
| `src/scene/titanBuilder.ts` | Hierarchical articulated joint rig, exact GLB slot material preservation, `SUIT_FINISHES` presets, hero showcase stance, boot grounding | Yes |
| `src/scene/tonyBuilder.ts` | Loads Tony, applies `localClippingEnabled` plane on cloned body material only, runs `mixer.update(0)`, applies post-mixer `headBone` tuck | Yes |
| `src/scene/suitUpAudio.ts` | Procedural Web Audio latch/core/visor SFX (no external audio files) | Optional (or trigger Jericho's own SFX on latch crossings) |
| `src/scene/workshopEnvironment.ts` | Standalone dark gantry, vertical halo arch, 6 robotic arms, 3-point lights + dynamic Arc/eye PointLights | Replace room geometry with your Hall of Armor bay; reuse the gantry arm logic + `reactorPointLight`/`eyePointLight`! |
| `src/scene/SuitUpCanvas.tsx`, `src/App.tsx` | Preview viewer shell, scrubber HUD, finish swatches | Replace with your in-game cutscene controller |

---

## 2. Critical Coordinate & Scale Alignment (Do NOT Change Casually)

Both models come from different forward conventions and slightly different heights. If you change any of these without re-checking the seams, parts will clip or hover:

- **`titan.glb` faces `-Z` native**, while **`aegis_tony_claude.glb` faces `+Z` native**.
  - `titan.root.rotation.y = Math.PI` flips Titan to face `+Z`.
  - When converting `evaluatePartTransform()` offsets (`+Z` forward, `+X` Tony's left) into Titan-local space (`-Z` forward), **negate X and Z and negate rx/rz**:
    ```ts
    part.group.position.set(
      part.jointOrigin.x - tf.px,
      part.jointOrigin.y + tf.py,
      part.jointOrigin.z - tf.pz,
    );
    part.group.rotation.set(-tf.rx, tf.ry, -tf.rz, 'YXZ');
    ```
- **Matched scales & grounding**:
  - `TITAN_SCALE = 0.975` (~1.93m posed height), boot soles mathematically grounded to `y = 0.000` via `Box3` *after* `applyHeroShowcasePose()`.
  - `TONY_SCALE = 1.035` (~1.87m height), `tony.root.position.x = 0.022` (centers Tony's legs inside Titan's contrapposto stance), boots grounded to `y = 0.000` via `Box3`.
- **Mounting inside a Hall of Armor bay**:
  - Put `tony.root`, `titan.root`, and any bay-local lights/sparks inside a single parent `bayGroup = new THREE.Group()`.
  - Position & rotate **`bayGroup`** to match the Hall of Armor pad (never move `tony.root` and `titan.root` separately!).
  - **IMPORTANT for world-space clipping plane (`bodyClipPlane`)**: `tonyBuilder.ts` clips `tony_claude_body` using a world-space horizontal plane `new THREE.Plane(new THREE.Vector3(0, 1, 0), -bodyClipY)`.
    - If the Hall of Armor pad is elevated at `padWorldY = h`, pass `padWorldY + evaluateBodyClipY(t)` to `setVisibilityGates(...)`!
    - Also ensure **`renderer.localClippingEnabled = true`** in Jericho's main renderer.
    - If you want Tony to walk into a tilted/rotated pad, transform the plane normal by the pad's up vector (usually still `(0, 1, 0)` in flat floors).

---

## 3. Exact Armor Hierarchy & Multi-Primitive GLTF Rules

Two bugs bitten hard during development — preserve both fixes:

1. **Multi-primitive material slot preservation (`parseTitanNodeName` in `titanBuilder.ts`)**:
   - Three.js `GLTFLoader` imports multi-primitive GLTF nodes as `Group("joint__track__tier")` containing child meshes named `joint__track__tier_1`, `joint__track__tier_2`, etc.
   - Always check `mesh.parent?.name` first and strip trailing `/_\d+$/` before splitting on `__`.
   - Read each primitive's material slot index `0..11` directly from `srcMat.name` so `SUIT_FINISHES` (rubber, dark gunmetal, crimson shell, edge trim, accent, underplate, vents, light pipe, hot core, brass, gold faceplate, alloy) stays faithful across all 5 presets (`Titan`, `Mark 85`, `Stealth`, `Starboost`, `Centurion`).
   - Do NOT add fake extra Arc Reactor geometry — `titan.glb` already contains the real diamond core mesh on `spine__core`.

2. **Rigid `forearmAnim` assembly (prevents floating detached fingers)**:
   - Under `elbow`, all `elbow` shells plus `wrist`, `knuckles`, `tips`, `distal`, `thumb`, and `thumbTip` are nested inside one `forearmAnim` group driven by the `'elbow'` track.
   - `arm`, `elbow`, `wrist`, `wristBack`, and `hands` tracks MUST keep matching lock timing (`arm: 11.95..13.35`, `elbow/wrist/wristBack/hands: 12.05..13.45`) so gauntlets and posed fists always ride in as one solid unit.

---

## 4. Exact World-Y Seam Table & Clothing Clipping Rules

`tony_claude_body` is **one single SkinnedMesh** containing pants, cargo pockets, sneakers, jacket, **and sleeves**. A horizontal clip plane hides sneakers/baggy cloth inside latched armor — **but if it moves too early it slices Tony's legs/torso off in mid-air and leaves his bare hands floating detached**.

Exact `titan.glb` world-Y armor bounds (at `TITAN_SCALE = 0.975`, pad at `y = 0`):

| Armor Piece | World Y (`min .. max`) | Track `start .. latch` | Clip Plane Hold Rule |
| --- | --- | --- | --- |
| `boot__fixed` | `-0.003 .. 0.175` | `3.40 .. 5.10` | `-0.10` until `4.92s`, rise to **`0.135m`** by `5.14s` (inside `0.175m` boot rim). **Hold flat `0.135m` until `6.80s`!** |
| `knee__calf` / `knee__shin` | `0.170 .. 0.546` / `0.175 .. 0.521` | `4.90 .. 6.25` / `5.70 .. 7.20` | Rise `0.135 -> 0.500m` over `6.80 .. 7.22s`. **Hold flat `0.500m` until `9.58s`.** |
| `thigh__thigh` / `hip__fixed` | `0.591 .. 1.025` / `0.872 .. 1.174` | `8.60 .. 9.95` / `9.30 .. 10.65` | Rise `0.500 -> 0.940m` (`9.58..10.00s`), then `-> 1.000m` (`10.42..10.68s`). |
| `waist0..2` (front abs only!) | `1.071 .. 1.386` (Z `-0.143..-0.050`) | `10.10 .. 11.95` | **HOLD flat `1.000m` through `12.92s`!** `waist0..2` are open on the sides/back — never cut torso before `spine__fixed` wraps it! |
| `spine__fixed` + `arm` + `elbow`/fists | `1.047 .. 1.789` / `0.836 .. 1.601` | `11.60 .. 13.15` / `12.05 .. 13.45` | Hide bare hands at **`13.06s`** right before clip rises `1.000 -> 1.560m` (`12.92..13.26s`). |
| `guard__shoulder` + `spine__chest` | `1.345 .. 1.664` | `13.20 .. 15.20` | Rise `1.560 -> 1.720m` (`14.55..15.05s`); `bodyMesh.visible = bodyClipY < 1.69`. |
| `head__fixed` / `head__mask` | `1.665 .. 1.934` | `16.90 .. 18.45` / `18.60 .. 20.35` | `helmetTuck` ramps `0 -> 1` strictly during `17.55..18.55s` (never early!). `hideTonyHead = c >= 19.48`. |

**SkinnedMesh rule**: Never scale `tony_claude_body` or `tony_claude_head` mesh nodes directly — it does nothing on Three.js `SkinnedMesh`. Always mutate `headBone` **after** `mixer.update(0)` (already implemented in `tonyBuilder.ts`).

---

## 5. Minimal In-Game Cutscene Loop (Hall of Armor Example)

```ts
// 1. Setup once inside your Hall of Armor bay group
renderer.localClippingEnabled = true;
const bayGroup = new THREE.Group();
bayGroup.position.copy(padWorldPos); // e.g. Hall bay floor at y = padY
bayGroup.rotation.y = padYaw;
scene.add(bayGroup);

const [tony, titan] = await Promise.all([
  loadTonyModel(),
  loadTitanSuit(renderer.capabilities.getMaxAnisotropy(), selectedFinishPreset),
]);
bayGroup.add(tony.root, titan.root);

// 2. Per-frame cutscene tick (t goes 0 -> SEQUENCE_DURATION = 24.0)
function updateSuitUpFrame(t: number, prevT: number, camera: THREE.PerspectiveCamera) {
  const energy = evaluateEnergyState(t);
  const clipWeights = evaluateTonyClipWeights(t);

  // Offset body clip plane if the Hall of Armor floor isn't at world Y = 0!
  const bodyClipY = bayGroup.position.y + evaluateBodyClipY(t);
  tony.setSequenceTime(t, clipWeights);
  tony.setVisibilityGates(energy.hideTonyHead, energy.hideTonyHands, energy.helmetTuck, bodyClipY);

  titan.setIdleBreathing(t, energy.suitCoverage > 0.92 ? 1 : 0.25);
  for (const part of titan.parts) {
    const tf = evaluatePartTransform(ARMOR_TRACKS[part.trackId], t, part.side);
    part.group.position.set(
      part.jointOrigin.x - tf.px,
      part.jointOrigin.y + tf.py,
      part.jointOrigin.z - tf.pz,
    );
    part.group.rotation.set(-tf.rx, tf.ry, -tf.rz, 'YXZ');
    part.group.visible = tf.visible;
  }
  titan.setGlowLevels(energy.reactorGlow, energy.eyeGlow, energy.thrusterGlow);

  // Trigger latch sparks & audio when crossing any track.latch forward
  if (t > prevT) {
    for (const track of ARMOR_TRACK_LIST) {
      if (prevT < track.latch && t >= track.latch) {
        // emitSparks(partWorldPos, track.sound) & triggerGameAudio(track.sound)
      }
    }
  }

  // Transform cinematic camera keyframes from bay-local space into world space
  const cam = evaluateCamera(t);
  camera.position.copy(bayGroup.localToWorld(new THREE.Vector3(cam.px, cam.py, cam.pz)));
  camera.lookAt(bayGroup.localToWorld(new THREE.Vector3(cam.tx, cam.ty, cam.tz)));
  camera.fov = cam.fov;
  camera.updateProjectionMatrix();
}

// 3. Hand back control at t >= 24.0
// Swap to Jericho's playable Titan actor positioned at bayGroup.position & bayGroup.rotation.y,
// hide Tony, and dispose the cutscene rigs.
```

### Playing Faster In-Game
- For quick mid-mission / Hall of Armor suit-ups, multiply your advancing clock by `playbackSpeed` (e.g. `1.5x` -> 16s or `2.0x` -> 12s) — because **every single track, camera keyframe, spark, clip plane, and glow curve is pure deterministic `f(t)`**, speed scaling works automatically with zero drift!

### Lighting Tip for In-Game
- Keep `eyePointLight` subtle (`intensity ≈ eyeGlow * 0.42`) and `reactorPointLight` moderate (`reactorGlow * 1.1`) so the forged gold faceplate stays metallic and never clips to flat white during the optical boot flare (`20.6..21.2s`).
- Mount `RoomEnvironment` (or Jericho's existing PMREM environment map) so the clearcoat crimson shell (`clearcoat: 0.78`) and gold visor reflect crisp studio highlights.

---

## 6. Quick Checklist Before Shipping Inside Jericho
- [ ] `renderer.localClippingEnabled = true` enabled on the game renderer.
- [ ] `bodyClipY` adds `bayGroup.position.y` if the Hall of Armor pad is elevated.
- [ ] Camera keyframes transformed through `bayGroup.localToWorld(...)` (and check neighboring bay walls don't block the `t = 8.5..11.4s` rear sweep!).
- [ ] `loadTonyModel` and `loadTitanSuit` disposed cleanly once player control resumes.
- [ ] Run `npx --yes tsx --test src/scene/suitUpTimeline.test.ts` after any timing tweak.
- [ ] Swap finish preset dynamically via `titan.applyFinish(preset)` to match whichever Hall of Armor bay the player stepped into.
