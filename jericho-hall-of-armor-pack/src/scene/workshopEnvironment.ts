import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

export interface GantryArm {
  root: THREE.Group;
  turret: THREE.Group;
  lowerBoom: THREE.Group;
  upperBoom: THREE.Group;
  clampJawL: THREE.Mesh;
  clampJawR: THREE.Mesh;
  tipAnchor: THREE.Object3D;
  baseAngle: number;
  baseRadius: number;
  targetHeight: number;
}

export interface WorkshopRig {
  group: THREE.Group;
  arms: GantryArm[];
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  reactorPointLight: THREE.PointLight;
  eyePointLight: THREE.PointLight;
  turntableRingMat: THREE.MeshStandardMaterial;
  overheadStripMat: THREE.MeshStandardMaterial;
  updateGantry: (
    time: number,
    gantryEngage: number,
    workshopLights: number,
    reactorGlow: number,
    eyeGlow: number,
    chestWorldPos: THREE.Vector3,
    headWorldPos: THREE.Vector3,
  ) => void;
  dispose: () => void;
}

function createFloorConcreteTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c111a';
    ctx.fillRect(0, 0, size, size);
    // Subtle dark honed concrete variation
    for (let i = 0; i < 4000; i++) {
      const x = (i * 197) % size;
      const y = (i * 313) % size;
      const r = 1 + (i % 4);
      const v = 10 + (i % 14);
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 8},0.22)`;
      ctx.fillRect(x, y, r, r);
    }
    // Architectural radial grid joints
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.75)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

/**
 * Builds one articulated 6-part mechanical gantry robot arm with dual clamp jaws.
 */
function buildGantryArm(
  index: number,
  angle: number,
  radius: number,
  targetHeight: number,
  darkSteel: THREE.MeshStandardMaterial,
  machinedMetal: THREE.MeshStandardMaterial,
  amberAccent: THREE.MeshStandardMaterial,
  disposables: { geos: THREE.BufferGeometry[] },
): GantryArm {
  const root = new THREE.Group();
  root.name = `GantryArm_${index}`;
  root.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
  // Face inward toward the turntable center (0, 0, 0)
  root.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));

  // Base rail carriage flush on floor
  const baseGeo = new THREE.BoxGeometry(0.46, 0.22, 0.62);
  const pedestalGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.34, 10);
  const boomGeo = new THREE.BoxGeometry(0.11, 1.05, 0.13);
  const pistonGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.72, 8);
  const foreGeo = new THREE.BoxGeometry(0.08, 0.85, 0.095);
  const knuckleGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.17, 12);
  knuckleGeo.rotateZ(Math.PI / 2);
  const collarGeo = new THREE.BoxGeometry(0.15, 0.1, 0.15);
  const jawGeo = new THREE.BoxGeometry(0.028, 0.04, 0.18);
  const stripeGeo = new THREE.BoxGeometry(0.13, 0.036, 0.036);

  disposables.geos.push(baseGeo, pedestalGeo, boomGeo, pistonGeo, foreGeo, knuckleGeo, collarGeo, jawGeo, stripeGeo);

  const baseMesh = new THREE.Mesh(baseGeo, darkSteel);
  baseMesh.position.y = 0.11;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  const turret = new THREE.Group();
  turret.position.y = 0.22;
  root.add(turret);

  const pedestal = new THREE.Mesh(pedestalGeo, machinedMetal);
  pedestal.position.y = 0.17;
  pedestal.castShadow = true;
  turret.add(pedestal);

  // Lower boom pivoted at y=0.34 above base
  const lowerBoom = new THREE.Group();
  lowerBoom.position.set(0, 0.34, 0);
  turret.add(lowerBoom);

  const lowerMesh = new THREE.Mesh(boomGeo, darkSteel);
  lowerMesh.position.set(0, 0.525, 0);
  lowerMesh.castShadow = true;
  lowerBoom.add(lowerMesh);

  // Hydraulic cylinder strut parallel to lower boom
  const piston = new THREE.Mesh(pistonGeo, machinedMetal);
  piston.position.set(0, 0.44, 0.1);
  lowerBoom.add(piston);

  const accentBar = new THREE.Mesh(stripeGeo, amberAccent);
  accentBar.position.set(0, 0.74, 0.072);
  lowerBoom.add(accentBar);

  const elbowKnuckle = new THREE.Mesh(knuckleGeo, machinedMetal);
  elbowKnuckle.position.set(0, 1.05, 0);
  lowerBoom.add(elbowKnuckle);

  // Upper telescoping forearm
  const upperBoom = new THREE.Group();
  upperBoom.position.set(0, 1.05, 0);
  lowerBoom.add(upperBoom);

  const foreMesh = new THREE.Mesh(foreGeo, darkSteel);
  foreMesh.position.set(0, 0.425, 0);
  foreMesh.castShadow = true;
  upperBoom.add(foreMesh);

  const headCollar = new THREE.Mesh(collarGeo, machinedMetal);
  headCollar.position.set(0, 0.85, 0);
  upperBoom.add(headCollar);

  const clampJawL = new THREE.Mesh(jawGeo, machinedMetal);
  clampJawL.position.set(-0.052, 0.85, 0.12);
  upperBoom.add(clampJawL);

  const clampJawR = new THREE.Mesh(jawGeo, machinedMetal);
  clampJawR.position.set(0.052, 0.85, 0.12);
  upperBoom.add(clampJawR);

  const tipAnchor = new THREE.Object3D();
  tipAnchor.position.set(0, 0.85, 0.2);
  upperBoom.add(tipAnchor);

  return {
    root,
    turret,
    lowerBoom,
    upperBoom,
    clampJawL,
    clampJawR,
    tipAnchor,
    baseAngle: angle,
    baseRadius: radius,
    targetHeight,
  };
}

export function buildWorkshopEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): WorkshopRig {
  const disposables: { geos: THREE.BufferGeometry[]; mats: THREE.Material[]; texs: THREE.Texture[] } = {
    geos: [],
    mats: [],
    texs: [],
  };

  // Deep atmospheric workshop backdrop + horizon fog matching AEGIS hangar contrast
  const bgColor = new THREE.Color(0x060a12);
  scene.background = bgColor;
  scene.fog = new THREE.FogExp2(0x060a12, 0.048);

  // Mandatory procedural RoomEnvironment for razor-sharp metallic armor reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();
  disposables.texs.push(envTex);

  const group = new THREE.Group();
  group.name = 'WorkshopGantry';
  scene.add(group);

  // Shared PBR workshop materials (dark glossy steel so bright crimson armor pops!)
  const floorTex = createFloorConcreteTexture();
  floorTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  disposables.texs.push(floorTex);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x627082,
    map: floorTex,
    roughness: 0.46,
    metalness: 0.42,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    roughness: 0.42,
    metalness: 0.85,
  });
  const machinedMetal = new THREE.MeshStandardMaterial({
    color: 0x424c5c,
    roughness: 0.26,
    metalness: 0.90,
  });
  const bronzeTrim = new THREE.MeshStandardMaterial({
    color: 0x9c7b4d,
    roughness: 0.3,
    metalness: 0.88,
  });
  const amberAccent = new THREE.MeshStandardMaterial({
    color: 0xd98a2b,
    emissive: 0xd98a2b,
    emissiveIntensity: 0.4,
    roughness: 0.35,
    metalness: 0.3,
  });
  const turntableRingMat = new THREE.MeshStandardMaterial({
    color: 0x52d4ff,
    emissive: 0x45caff,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.2,
  });
  const overheadStripMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: 0xffd28f,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.1,
  });
  const contactShadowTex = createContactShadowTexture();
  disposables.texs.push(contactShadowTex);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });

  disposables.mats.push(
    floorMat, darkSteel, machinedMetal, bronzeTrim,
    amberAccent, turntableRingMat, overheadStripMat, contactShadowMat,
  );

  // Main hangar floor (slightly below y=0 so stepped podium sits cleanly at y=0)
  const mainFloorGeo = new THREE.CircleGeometry(28, 64);
  mainFloorGeo.rotateX(-Math.PI / 2);
  disposables.geos.push(mainFloorGeo);
  const mainFloor = new THREE.Mesh(mainFloorGeo, floorMat);
  mainFloor.position.y = -0.06;
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Stepped circular assembly turntable — top surface flush at y = 0.000
  const outerPlinthGeo = new THREE.CylinderGeometry(2.65, 2.85, 0.06, 64);
  const innerDeckGeo = new THREE.CylinderGeometry(1.52, 1.56, 0.04, 64);
  const glowRingGeo = new THREE.TorusGeometry(1.55, 0.016, 10, 80);
  glowRingGeo.rotateX(Math.PI / 2);
  const midRingGeo = new THREE.TorusGeometry(2.15, 0.022, 10, 80);
  midRingGeo.rotateX(Math.PI / 2);
  const railRingGeo = new THREE.TorusGeometry(2.72, 0.04, 10, 80);
  railRingGeo.rotateX(Math.PI / 2);
  const contactGeo = new THREE.CircleGeometry(0.95, 32);
  contactGeo.rotateX(-Math.PI / 2);
  disposables.geos.push(outerPlinthGeo, innerDeckGeo, glowRingGeo, midRingGeo, railRingGeo, contactGeo);

  const outerPlinth = new THREE.Mesh(outerPlinthGeo, darkSteel);
  outerPlinth.position.y = -0.03;
  outerPlinth.receiveShadow = true;
  group.add(outerPlinth);

  const innerDeck = new THREE.Mesh(innerDeckGeo, machinedMetal);
  innerDeck.position.y = -0.019;
  innerDeck.receiveShadow = true;
  group.add(innerDeck);

  const glowRing = new THREE.Mesh(glowRingGeo, turntableRingMat);
  glowRing.position.y = 0.005;
  group.add(glowRing);

  const midRing = new THREE.Mesh(midRingGeo, bronzeTrim);
  midRing.position.y = 0.004;
  group.add(midRing);

  const railRing = new THREE.Mesh(railRingGeo, darkSteel);
  railRing.position.y = 0.025;
  group.add(railRing);

  const contactDisc = new THREE.Mesh(contactGeo, contactShadowMat);
  contactDisc.position.y = 0.008;
  group.add(contactDisc);

  // Towering circular overhead gantry truss & lighting ring
  const overheadRingGeo = new THREE.TorusGeometry(4.1, 0.16, 10, 64);
  overheadRingGeo.rotateX(Math.PI / 2);
  const overheadLightRingGeo = new THREE.TorusGeometry(3.85, 0.038, 8, 64);
  overheadLightRingGeo.rotateX(Math.PI / 2);
  const innerHaloGeo = new THREE.TorusGeometry(2.2, 0.025, 8, 64);
  innerHaloGeo.rotateX(Math.PI / 2);
  disposables.geos.push(overheadRingGeo, overheadLightRingGeo, innerHaloGeo);

  const overheadRing = new THREE.Mesh(overheadRingGeo, darkSteel);
  overheadRing.position.y = 4.65;
  group.add(overheadRing);

  const overheadLightRing = new THREE.Mesh(overheadLightRingGeo, overheadStripMat);
  overheadLightRing.position.y = 4.5;
  group.add(overheadLightRing);

  const innerHalo = new THREE.Mesh(innerHaloGeo, turntableRingMat);
  innerHalo.position.y = 4.9;
  group.add(innerHalo);

  // Iconic vertical circular gantry halo arch framing Titan behind the turntable (matching AEGIS hangar)
  const heroArchGroup = new THREE.Group();
  heroArchGroup.name = 'HeroHaloArch';
  heroArchGroup.position.set(0, 1.28, -0.78);
  const outerArchGeo = new THREE.TorusGeometry(1.36, 0.048, 12, 96);
  const thinArchGeo = new THREE.TorusGeometry(1.48, 0.016, 8, 96);
  const segArcGeo = new THREE.TorusGeometry(1.29, 0.018, 8, 48, Math.PI * 0.72);
  const railStripGeo = new THREE.BoxGeometry(0.032, 0.008, 11.5);
  disposables.geos.push(outerArchGeo, thinArchGeo, segArcGeo, railStripGeo);

  const outerArch = new THREE.Mesh(outerArchGeo, darkSteel);
  const thinArch = new THREE.Mesh(thinArchGeo, machinedMetal);
  const arcL = new THREE.Mesh(segArcGeo, turntableRingMat);
  arcL.rotation.z = Math.PI * 0.64;
  const arcR = new THREE.Mesh(segArcGeo, turntableRingMat);
  arcR.rotation.z = -Math.PI * 0.36;
  heroArchGroup.add(outerArch, thinArch, arcL, arcR);
  group.add(heroArchGroup);

  // Subtle amber floor guide rails leading symmetrically toward the hero turntable
  for (const s of [-1, 1] as const) {
    const rail = new THREE.Mesh(railStripGeo, amberAccent);
    rail.position.set(s * 1.48, -0.055, 2.2);
    group.add(rail);
  }

  // Background architectural workshop ribs (8 radial steel columns framing the silhouette)
  const columnGeo = new THREE.BoxGeometry(0.42, 6.2, 0.55);
  const braceGeo = new THREE.BoxGeometry(0.24, 2.2, 0.28);
  disposables.geos.push(columnGeo, braceGeo);
  const colRadius = 8.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const colGroup = new THREE.Group();
    colGroup.position.set(Math.cos(a) * colRadius, 0, Math.sin(a) * colRadius);
    colGroup.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));

    const col = new THREE.Mesh(columnGeo, darkSteel);
    col.position.y = 3.1;
    colGroup.add(col);

    const lightStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 3.6, 0.04),
      i % 2 === 0 ? overheadStripMat : turntableRingMat,
    );
    disposables.geos.push(lightStrip.geometry);
    lightStrip.position.set(0, 2.8, 0.29);
    colGroup.add(lightStrip);

    const brace = new THREE.Mesh(braceGeo, machinedMetal);
    brace.position.set(0, 5.2, 0.85);
    brace.rotation.x = 0.72;
    colGroup.add(brace);

    group.add(colGroup);
  }

  // 6 articulated robotic gantry arms arranged strictly on the flanks & rear arc
  // so the front hero camera corridor stays 100% unobstructed during close-ups.
  const armConfigs: readonly [number, number, number][] = [
    [Math.PI * 0.14, 2.72, 0.45], // 0: right flank
    [-Math.PI * 0.14, 2.72, 0.65], // 1: rear-right flank
    [Math.PI * 0.92, 2.78, 1.05], // 2: left flank
    [-Math.PI * 0.92, 2.78, 1.08], // 3: rear-left flank
    [Math.PI * 0.68, 2.86, 1.48], // 4: left-rear high
    [-Math.PI * 0.68, 2.86, 1.42], // 5: right-rear high
  ];

  const arms: GantryArm[] = armConfigs.map(([angle, radius, targetH], i) => {
    const arm = buildGantryArm(i, angle, radius, targetH, darkSteel, machinedMetal, amberAccent, disposables);
    group.add(arm.root);
    return arm;
  });

  // High-contrast 3-point warm/cool studio lighting rig (1 shadow caster!)
  const hemiLight = new THREE.HemisphereLight(0x6e8cb8, 0x16100b, 0.36);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe6c4, 3.0);
  keyLight.position.set(4.2, 5.8, 4.4);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -3.8;
  keyLight.shadow.camera.right = 3.8;
  keyLight.shadow.camera.top = 3.8;
  keyLight.shadow.camera.bottom = -3.8;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x70d0ff, 2.5);
  rimLight.position.set(-4.0, 4.0, -4.6);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0x88a8cc, 0.42);
  fillLight.position.set(-3.5, 2.2, 3.4);
  scene.add(fillLight);

  // Dynamic Arc Reactor & visor optical glow PointLights
  const reactorPointLight = new THREE.PointLight(0x5ae4ff, 0.4, 5.5, 2);
  reactorPointLight.position.set(0, 1.38, 0.35);
  scene.add(reactorPointLight);

  const eyePointLight = new THREE.PointLight(0x8ceeff, 0.0, 2.6, 2);
  eyePointLight.position.set(0, 1.66, 0.25);
  scene.add(eyePointLight);

  // Soft studio area reflections on hardware GPUs only (skipped on software WebGL)
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const softboxL = new THREE.RectAreaLight(0xffdfba, 3.5, 2.8, 1.2);
    softboxL.position.set(3.4, 2.6, 2.4);
    softboxL.lookAt(0, 1.1, 0);
    scene.add(softboxL);

    const softboxR = new THREE.RectAreaLight(0x7acbff, 3.0, 2.8, 1.2);
    softboxR.position.set(-3.4, 2.8, -2.0);
    softboxR.lookAt(0, 1.1, 0);
    scene.add(softboxR);
  }

  const updateGantry = (
    time: number,
    gantryEngage: number,
    workshopLights: number,
    reactorGlow: number,
    eyeGlow: number,
    chestWorldPos: THREE.Vector3,
    headWorldPos: THREE.Vector3,
  ) => {
    keyLight.intensity = 1.5 + 1.65 * workshopLights;
    rimLight.intensity = 1.1 + 1.45 * workshopLights;
    overheadStripMat.emissiveIntensity = 0.45 + 1.05 * workshopLights;
    turntableRingMat.emissiveIntensity = 0.4 + 0.55 * workshopLights + reactorGlow * 0.35;

    reactorPointLight.position.copy(chestWorldPos).addScaledVector(_fwd, 0.22);
    reactorPointLight.intensity = reactorGlow * 1.1;

    eyePointLight.position.copy(headWorldPos).addScaledVector(_fwd, 0.18);
    eyePointLight.intensity = eyeGlow * 0.42;

    // Choreograph the 6 articulated gantry arms smoothly around Tony Stark
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i];
      const phase = i * 1.15 + time * 0.85;
      const sway = Math.sin(phase) * 0.08 * gantryEngage;
      const pulse = Math.cos(phase * 0.7) * 0.06 * gantryEngage;

      // Slide base carriages smoothly along the outer ring track (always outside r >= 2.35m)
      const r = THREE.MathUtils.lerp(arm.baseRadius + 0.35, arm.baseRadius - 0.32, gantryEngage);
      arm.root.position.set(Math.cos(arm.baseAngle) * r, 0, Math.sin(arm.baseAngle) * r);

      // Lean booms gracefully toward the suit while keeping clamp jaws safely clear of Tony
      arm.turret.rotation.y = sway;
      const baseTilt = THREE.MathUtils.lerp(-0.34, 0.38 + pulse, gantryEngage);
      const upperTilt = THREE.MathUtils.lerp(0.68, 0.92 - pulse * 0.6, gantryEngage);
      arm.lowerBoom.rotation.x = baseTilt;
      arm.upperBoom.rotation.x = upperTilt;

      // Slight clamp jaw grip animation
      const jawGap = THREE.MathUtils.lerp(0.08, 0.044, gantryEngage);
      arm.clampJawL.position.x = -jawGap;
      arm.clampJawR.position.x = jawGap;
    }
  };

  const dispose = () => {
    disposables.geos.forEach((g) => g.dispose());
    disposables.mats.forEach((m) => m.dispose());
    disposables.texs.forEach((t) => t.dispose());
  };

  return {
    group,
    arms,
    keyLight,
    rimLight,
    reactorPointLight,
    eyePointLight,
    turntableRingMat,
    overheadStripMat,
    updateGantry,
    dispose,
  };
}

const _fwd = new THREE.Vector3(0, 0, 1);
