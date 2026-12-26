# AEGIS Update Notes — Stark Expansion, Marvel Rivals Iron Man & Boss Encounters

This update resolves every gameplay, rendering, and layout issue identified in the Stark fork and expands the game to a 37-suit roster—including a faithful **Marvel Rivals Iron Man** armor with his authentic exclusive ability kit, **House Party Protocol**, **Open-City Civilian Tony Stark & Mark 42 Prehensile Remote Suit-Up**, **Hall of Armor Suit Walking Animations**, **High-Altitude Icing & Supersonic Mach Cones**, **Charged Unibeam Overdrive**, **Multi-Phase Armored Boss Encounters**, and **J.A.R.V.I.S. / F.R.I.D.A.Y. Voice Callouts & Dynamic Emergency Alerts**.

## 37-Suit Roster & Procedural 3D Hardware

- **Expanded to 37 suits** with bespoke finish palettes, propulsion profiles, movement tuning, and 37 distinct procedural Web Audio synthesizer profiles (`src/suits.js`, `src/sound.js`, `src/gear30.js`):
  - **Mark 50** (`28`), **Bleeding Edge** (`29`), **Mark 47** (`30`), **Mark 85** (`31`), **Starboost / Mark 39** (`32`)
  - **Hulkbuster / Mark 44** (`33`): Heavy exo-frame cowl, hydraulic chest yoke, piston gauntlets, twin dorsal boosters, `+65%` punch force, `94%` frontal guard, Juggernaut Charge bulldozing, Seismic Slam (`8`), and Seismic Overdrive Breaker (`Enter`).
  - **Rescue / Mark 49** (`34`): Blue-and-champagne gold armor with 6 dorsal wing-pack drones that detach into an autonomous 3D orbiting escort halo (`0`, zapping nearby threats and trickling repairs) plus a wide repair barrier (`9`, `+30` Armor HP).
  - **Stealth / Mark 15 "Sneaky"** (`35`): Matte gunmetal armor with dorsal radar-deflecting chines, deployable translucent stealth forearm blades (`Y`), and zero-freeze shader-driven active optical camouflage (`Enter`).
  - **Silver Centurion / Mark 33** (`36`): Crimson-and-brushed-silver heavy munitions armor with terraced pauldrons, glowing energizer forearm blades (`Y`), wrist rotary gun (`7`), missile pods (`I`), and an autonomous swiveling 4-barrel shoulder gatling turret (`0`).
  - **Marvel Rivals Iron Man / Chronovium Nanosuit** (`37`): Sleek streamlined scarlet-crimson, bright champagne-gold, and dark carbon tactical armor with a flush low-profile diamond Chronovium chest Arc Reactor inlay (`src/gear30.js`, `src/rivals.js`). Base silhouette stays clean and streamlined in idle, walking, showcase, and standard flight—sculpted beveled **Chronovium Nanotech X-Wings**, **Forearm Nano-Pulse Accelerators**, and **Shoulder Micro-Missile Pods** materialize **exclusively** when **Armor Overdrive (`E`)** (or **`F` Micro-Missile Barrage** for pods) is activated. Strictly enforces **only** his authentic *Marvel Rivals* skill set (blocking non-Rivals AEGIS keys):
    - `Left Click`: **Repulsor Blast** (Nano Pulse Cannons — 1-2-Twin 3-shot cadence with Chronovium shader plasma bolts, wake trails, and 5 m spherical Spell Field AoE splash, sharing a 100 Nano Core ammo pool with auto-reload and `R` manual reload).
    - `Right Click` / `1`: **Unibeam** (28.5 m continuous `beamFactory` + `coreFlux` chest beam sharing the 100-ammo pool, boosted from `140 DPS` to `192 DPS` during Armor Overdrive).
    - `Shift`: **Hyper-Velocity** (swift forward flight state consuming rechargeable energy; infinite during Armor Overdrive).
    - `E`: **Armor Overdrive** (`10 s` supercharged state, `20 s` CD: `+50` Bonus Shield HP, infinite ammo & Hyper-Velocity, `+36%` weapon damage, nanotech X-wings / forearm accelerators / shoulder pods deployed, and `+2.4 s` duration extension per KO).
    - `F` / `2`: **Micro-Missile Barrage** (`8 s` CD: 10 real guided homing micro-missiles **exclusively usable during Hyper-Velocity or Armor Overdrive**; `Alt + F` toggles flight).
    - `Q` / `Enter`: **Invincible Pulse Cannon** (*"MAXIMUM PULSE!"* Ultimate: `0.56 s` hover windup firing a helical Chronovium plasma warhead with a dispersive wake DoT and `26 m` catastrophic impact blast).
- **Veronica Orbital Hulkbuster Drop**: Pressing `Enter` on **Mark 47** (or `Shift + Enter` on **Mark 85**) calls down an orbital pod strike that deals area slam damage, repairs armor, recharges boost, and hot-swaps live into **Hulkbuster** (`Shift + Enter` ejects back into the prior suit).

## Laptop-Friendly Controls (Zero `=` or `-` Bindings)

All punctuation/symbol combat bindings (`=` and `-`) remain completely eliminated in favor of standard laptop keys:

| Key | Action |
|---|---|
| `Shift + H` | **House Party Protocol** — summon / recall 3 autonomous AI Iron Legion wingmen |
| `Shift + X` | **Step Out of Armor** anywhere in the city as civilian Tony Stark (`E` / `Y` / `Enter` calls Mark 42 Prehensile Remote Suit-Up) |
| `Shift + B` | **Boss Encounter** — summon / cycle Iron Monger, Whiplash Mk II, Hammer Drone Vanguard, and Crimson Dynamo (also `[7]` at Hall Console) |
| `Shift + M` | **J.A.R.V.I.S. / F.R.I.D.A.Y. Emergency Alert** — dispatch a live 3D city emergency beacon & radio callout |
| `Hold 1` | **Charged Unibeam Overdrive** — continuous 85 m chest thermal cutting laser (`Tap 1` fires quick Core Burst on release; thaws high-altitude icing) |
| `Z` | 180° Flight Reversal (all 37 suits) |
| `7` | Retractable rotary gun (`Alt + 7` or non-gun suits visit Skyport Meridian) |
| `I` | Guided rocket pods / micro-rockets (recalls to Aegis Tower on non-rocket suits) |
| `Backspace` / `Home` | Recall to Aegis Tower on all 37 suits |
| `Y` | Physical nanoblades / stealth blades / energizer forearm blades |
| `8` | Nanohammer / Refocused Nanohammer / Hulkbuster Seismic Slam |
| `9` | Nanoshield / Rescue Wide Repair Barrier (`+30` Armor HP) |
| `0` | Crab Cannon Array / Rescue 6-Drone Escort Halo / Silver Centurion Auto-Tracking Shoulder Gatling |
| `Enter` | Energy Displacer / Veronica Drop / Hulkbuster Breaker / Stealth Camo / Marvel Rivals Ultimate (`Q` / `Enter`) |
| `F3` | Toggle F.R.I.D.A.Y. / J.A.R.V.I.S. / VERONICA Third-Person Tactical AR HUD |
| `CapsLock` / `F2` | Toggle J.A.R.V.I.S. / F.R.I.D.A.Y. / VERONICA First-Person Tactical Helmet Visor |
| `F4` / `Shift + F3` | Toggle FPS, frame time, and resolution counter |
| `←` / `→` *(on Stark Gantry)* | Live field armor hot-swap on Aegis Tower's service pad |

## Overhauled Systems, Shader VFX & Bug Fixes

- **House Party Protocol (`Shift + H`)**: Deploys 3 autonomous AI Iron Legion wingmen from the Hall of Armor roster (`src/legion.js`) with GLSL ion-thruster plumes and clean GPU resource disposal that fly V-formation flanks, orbit and fire repulsors at nearby hostiles and bosses, and draw incoming fire.
- **Open-City Civilian Tony Stark & Mark 42 Prehensile Remote Suit-Up (`Shift + X`)**: Step out of your armor anywhere in the city as NPC-based Tony Stark (`src/prehensile.js`), leaving your empty suit standing sentry, walk/sprint/jump on foot, and press `E` / `Y` / `Enter` to summon 8 sculpted armor modules with GLSL micro-thruster plumes flying across the skyline onto Tony's body—even mid-air!
- **Hall of Armor Suit Walking Animations & 3-Wing 37-Suit Exhibition**: Fixed world-space motion propagation on `hero.root` inside Hall of Armor (`src/hall.js`) so every equipped Iron Man armor animates its full 26-channel walking, turning, and sprinting stride alongside civilian Tony Stark (`Wing I 01–13`, `Wing II 14–26`, `Wing III 27–37`, plus `[7] Boss fight` at the central holo-table).
- **High-Altitude Icing, Supersonic Mach Vapor Collar & Re-Entry Bow-Shock Plasma**: Sustained flight above `250 m` in standard alloy armors builds crystalline frost (`#frostHud`) until thrusters ice over and stall—resisted by space, nanotech, Starboost, and Marvel Rivals armors, and thawed by dropping altitude or firing **Unibeam Overdrive** (`Hold 1`, `beamFactory` + `coreFlux`) (`src/atmosphere.js`). Crossing `52 m/s` deploys a custom Fresnel/Gaussian GLSL Prandtl-Glauert Mach vapor collar with sonic boom, plus a GLSL re-entry bow-shock plasma sheath on high-altitude dives.
- **Enemy-Rigged Multi-Phase Armored Boss Encounters (`Shift + B` / Hall Console `[7]` / Combat Sim / Emergency Alerts)**: Rebuilt **Iron Monger**, **Whiplash Mk II**, **Hammer Drone Vanguard**, and **Crimson Dynamo** onto AEGIS's 15-bone `patrolKit` `SkinnedMesh` armored rigs (`warden`, `enforcer`, `wing`) with `titanSurface` `MeshPhysicalMaterial` finishes, 2-bone IK stride/combat animation, real `Fleet33` `fighter` assault craft escorts on Hammer Drone Vanguard, 18-segment dynamic GLSL electric plasma whips on Whiplash, GLSL Fresnel hexagonal EM barriers on Crimson Dynamo, GLSL radial slam telegraphs, full boss damage/aim-lock integration across all 37 suits' weapons/melee/drones/missiles, and boss retry respawn (`src/bosses.js`, `src/main.js`, `src/pilot-actions.js`).
- **J.A.R.V.I.S. / F.R.I.D.A.Y. Voice Callouts & Holographic Emergency Alerts (`Shift + M`)**: Synthesized Web Speech API radio callouts tuned to J.A.R.V.I.S. or F.R.I.D.A.Y. (with clean speech cancellation on pause/mute/menu and free-roam-only auto-dispatch) + procedural Web Audio comm-chirps and GLSL holographic sky-pillar emergency beacons (`src/jarvis-voice.js`).
- **Zero-Freeze Stealth Optical Camo, Free No-Click Mouse Look & Third-Person `F3` HUD**: Precompiled `stealthCloak` dither uniform (`src/hero.js`, `src/gear30.js`), effortless mouse-move look (`src/main.js`, `src/hall.js`), third-person holographic AR HUD (`src/jarvis-visor.js`), Stark Tower roof service gantry (`src/gantry.js`), and Combat Simulation wave combo/repair overhaul (`src/arena.js`).
