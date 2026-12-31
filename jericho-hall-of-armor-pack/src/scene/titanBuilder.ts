import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ARMOR_TRACKS, type ArmorTrackId } from './suitUpTimeline';

export interface SuitFinishPreset {
  id: string;
  label: string;
  /** 12 AEGIS material slots: rubber, dark, shell, edge, accent, underplate, vent, strip, light, brass, gold, alloy */
  colors: readonly number[];
  accentSwatch: string;
}

/** Authentic finish palettes sourced directly from theshinyboi/aegis src/suits.js. */
export const SUIT_FINISHES: readonly SuitFinishPreset[] = [
  {
    id: 'titan',
    label: 'Titan',
    colors: [0x08070b, 0x363339, 0xbe0712, 0x79767a, 0xd9131c, 0x6e0713, 0x050408, 0x7ae2ff, 0xcdfaff, 0xb59c6f, 0xfce6a0, 0x80683c],
    accentSwatch: '#be0712',
  },
  {
    id: 'mark85',
    label: 'Mark 85',
    colors: [0x10090b, 0x29252a, 0x9f1823, 0xd5a64c, 0xf6d47d, 0x570e17, 0x07080d, 0x7be9ff, 0xf1fdff, 0xc08c3c, 0xffedc4, 0x73502d],
    accentSwatch: '#d5a64c',
  },
  {
    id: 'stealth',
    label: 'Stealth',
    colors: [0x050608, 0x161920, 0x1c2028, 0x3c4554, 0x526073, 0x0e1117, 0x030406, 0x2ec4e6, 0xbaf4ff, 0x343d4b, 0x1f3645, 0x252c38],
    accentSwatch: '#3c4554',
  },
  {
    id: 'starboost',
    label: 'Starboost',
    colors: [0x090b10, 0x1d2028, 0xeef2f7, 0x2a2f3a, 0xd8a84a, 0x9aa4b2, 0x05070c, 0x5be4ff, 0xe6fbff, 0xc29542, 0xffd772, 0x6d7786],
    accentSwatch: '#e6ebf2',
  },
  {
    id: 'centurion',
    label: 'Centurion',
    colors: [0x0e0c10, 0x2c3038, 0xa81722, 0xdce2ea, 0xf2f6fa, 0x5c0d15, 0x08090c, 0x66e6ff, 0xf0fcff, 0xbac2cc, 0xe8eef5, 0x6d7682],
    accentSwatch: '#dce2ea',
  },
];

// Material finish specs: [roughness, metalness, clearcoat, baseEmissiveIntensity]
// Tuned to match AEGIS hangar contrast (deep candy-apple crimson, rich dark gunmetal, warm forged gold).
const SLOT_PBR: readonly [number, number, number, number][] = [
  [0.64, 0.15, 0.0, 0.0],  // 0: rubber gasket
  [0.38, 0.82, 0.12, 0.0], // 1: dark gunmetal
  [0.23, 0.80, 0.78, 0.0], // 2: primary shell
  [0.24, 0.88, 0.32, 0.0], // 3: edge trim
  [0.19, 0.78, 0.82, 0.0], // 4: accent plate
  [0.27, 0.75, 0.50, 0.0], // 5: underplate
  [0.66, 0.14, 0.0, 0.0],  // 6: vents
  [0.14, 0.25, 0.35, 1.3], // 7: light pipe
  [0.12, 0.18, 0.20, 2.4], // 8: hot core
  [0.29, 0.82, 0.28, 0.0], // 9: brass frame
  [0.24, 0.86, 0.55, 0.0], // 10: gold visor/faceplate
  [0.34, 0.86, 0.20, 0.0], // 11: joint collar / alloy
];

export const TITAN_SCALE = 0.975;

export interface TitanAnimatedPart {
  group: THREE.Group;
  trackId: ArmorTrackId;
  side: -1 | 0 | 1;
  jointOrigin: THREE.Vector3;
}

export interface TitanSuitRig {
  root: THREE.Group;
  pivot: THREE.Group;
  parts: TitanAnimatedPart[];
  materials: THREE.MeshPhysicalMaterial[];
  eyeMaterial: THREE.MeshStandardMaterial;
  coreMaterial: THREE.MeshStandardMaterial;
  repulsorMaterial: THREE.MeshStandardMaterial;
  chestCoreWorldRef: THREE.Object3D;
  headWorldRef: THREE.Object3D;
  applyFinish: (preset: SuitFinishPreset) => void;
  setGlowLevels: (reactorGlow: number, eyeGlow: number, thrusterGlow: number) => void;
  setIdleBreathing: (time: number, weight: number) => void;
  dispose: () => void;
}

/** Generate a seamless tileable brushed-metal bump & roughness CanvasTexture. */
function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 640; i++) {
      const y = Math.floor((i * 97) % size);
      const x = Math.floor((i * 53) % size);
      const len = 28 + (i % 74);
      const v = 112 + ((i * 29) % 34);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, len, 1);
      if (x + len > size) ctx.fillRect(0, y, x + len - size, 1);
    }
    for (let i = 0; i < 220; i++) {
      const x = (i * 71) % size;
      const y = (i * 113) % size;
      const v = 104 + (i % 40);
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Reflects a BufferGeometry across the X axis with flipped triangle winding so normals stay outward. */
function mirrorGeometryX(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = src.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
  }
  pos.needsUpdate = true;

  const norm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (norm) {
    for (let i = 0; i < norm.count; i++) {
      norm.setX(i, -norm.getX(i));
    }
    norm.needsUpdate = true;
  }

  const index = geo.index;
  if (index) {
    const arr = index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  } else {
    for (const key of Object.keys(geo.attributes)) {
      const attr = geo.attributes[key] as THREE.BufferAttribute;
      const itemSize = attr.itemSize;
      for (let i = 0; i < attr.count; i += 3) {
        for (let k = 0; k < itemSize; k++) {
          const i1 = (i + 1) * itemSize + k;
          const i2 = (i + 2) * itemSize + k;
          const tmp = attr.array[i1];
          (attr.array as Float32Array)[i1] = attr.array[i2];
          (attr.array as Float32Array)[i2] = tmp;
        }
      }
      attr.needsUpdate = true;
    }
  }
  geo.computeBoundingSphere();
  return geo;
}

function mapPartToTrackId(jointName: string, trackName: string): ArmorTrackId {
  if (jointName === 'head') {
    if (trackName === 'mask') return 'mask';
    if (trackName === 'eyes') return 'eyes';
    return 'helmet';
  }
  if (jointName === 'collarLeft' || jointName === 'collarRight') return 'collar';
  if (jointName === 'spine') {
    if (trackName === 'core') return 'core';
    if (trackName === 'chest') return 'chest';
    if (trackName === 'rear') return 'rear';
    if (trackName === 'waist0') return 'waist0';
    if (trackName === 'waist1') return 'waist1';
    if (trackName === 'waist2') return 'waist2';
    return 'spineFixed';
  }
  if (jointName === 'hatch') return 'hatch';
  if (jointName === 'scoop') return 'scoop';
  if (jointName === 'hip') return 'hip';
  if (jointName === 'thigh') {
    if (trackName === 'thigh') return 'thigh';
    if (trackName === 'thighBack') return 'thighBack';
    return 'thighFixed';
  }
  if (jointName === 'knee') {
    if (trackName === 'cap') return 'cap';
    if (trackName === 'shin') return 'shin';
    if (trackName === 'calf') return 'calf';
    return 'kneeFixed';
  }
  if (jointName === 'boot') return 'boot';
  if (jointName === 'guard') return 'shoulder';
  if (jointName === 'arm') return 'arm';
  if (jointName === 'elbow') {
    if (trackName === 'wrist') return 'wrist';
    if (trackName === 'wristBack') return 'wristBack';
    return 'elbow';
  }
  if (jointName === 'wrist') return 'wrist';
  return 'hands';
}

/**
 * Parse a GLTF mesh or parent group node name from titan.glb.
 * Multi-primitive GLTF nodes are imported by Three.js as Group("joint__track__tier")
 * containing child Meshes named "joint__track__tier_1", "joint__track__tier_2", etc.
 */
function parseTitanNodeName(mesh: THREE.Mesh): {
  jointName: string;
  trackName: string;
  tier: string;
} | null {
  const candidates = [mesh.parent?.name ?? '', mesh.name ?? ''];
  for (const raw of candidates) {
    const cleaned = raw.replace(/_\d+$/, '');
    const parts = cleaned.split('__');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return {
        jointName: parts[0],
        trackName: parts[1],
        tier: parts[2] ?? '0',
      };
    }
  }
  return null;
}

interface LimbRig {
  s: -1 | 1;
  arm: THREE.Group;
  guard: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  knuckles: THREE.Group;
  tips: THREE.Group;
  distal: THREE.Group;
  thumb: THREE.Group;
  thumbTip: THREE.Group;
  thigh: THREE.Group;
  knee: THREE.Group;
  boot: THREE.Group;
}

/** Exact makeGlove.flex(grip) math sourced from theshinyboi/aegis src/hero.js line 805. */
function applyHandFlex(limb: LimbRig, amount: number) {
  const s = limb.s;
  const grip = THREE.MathUtils.clamp(amount, 0, 1);
  const bend = 0.42 * grip + 0.58 * THREE.MathUtils.smoothstep(grip, 0.25, 0.965);
  limb.knuckles.rotation.x = 0.045 + 1.235 * bend;
  limb.tips.rotation.x = 0.072 + 1.405 * bend;
  limb.distal.rotation.x = 0.036 + 0.395 * bend;
  const oppose = THREE.MathUtils.smoothstep(bend, 0.69, 0.97);
  const arch =
    THREE.MathUtils.smoothstep(bend, 0.54, 0.79) *
    (1 - THREE.MathUtils.smoothstep(bend, 0.88, 1));
  limb.thumb.position.set(
    s * (0.043 + 0.0105 * arch),
    -0.043 + 0.008 * arch,
    -0.014 - 0.008 * arch - 0.0025 * oppose,
  );
  limb.thumb.rotation.set(0.16 + 1.12 * bend + 0.04 * arch, 0, s * (0.575 - 0.12 * bend - 0.65 * oppose), 'ZXY');
  limb.thumbTip.rotation.set(0.33 - 0.07 * oppose + 0.41 * arch, 0, s * (0.37 - 0.27 * bend - 1.11 * oppose), 'ZXY');
  const invParent = new THREE.Quaternion().copy(limb.thumb.quaternion).invert();
  limb.thumbTip.quaternion.premultiply(invParent);
}

/**
 * Apply the authentic AEGIS hangar showcase hero stance (src/motion.js lines 310, 663, 729, 745, 762, 818).
 * Flared shoulders, subtle elbow bend, curled fists, wide planted legs with outward toe yaw.
 */
function applyHeroShowcasePose(
  pivot: THREE.Group,
  hip: THREE.Group,
  spine: THREE.Group,
  head: THREE.Group,
  limbs: LimbRig[],
  breathe = 0,
  wave = 0,
) {
  pivot.rotation.set(0.025, 0, 0, 'ZXY');
  hip.rotation.set(0, -0.055, 0);
  spine.rotation.set(0.01 + breathe * 0.012, -0.075, 0.012, 'YXZ');
  head.position.set(0, 0.612, -0.018);
  head.rotation.set(-0.045 - breathe * 0.008, 0.085, -0.01);

  for (const limb of limbs) {
    const s = limb.s;
    // Match Tony's neutral planted stance cleanly while preserving heroic contrapposto attitude
    const isLeadLeg = s === -1; // viewer's right leg slightly forward like ref_hangar.jpg
    const thighX = isLeadLeg ? 0.065 : -0.025;
    const kneeX = isLeadLeg ? -0.105 : -0.04;
    const bootX = -(thighX + kneeX) - 0.02; // keep sole planted flat on floor!
    const spreadZ = s * (isLeadLeg ? 0.076 : 0.072);
    const toeYaw = -s * 0.125;

    limb.thigh.rotation.set(thighX, toeYaw, spreadZ, 'YXZ');
    limb.knee.rotation.set(kneeX, 0, 0);
    limb.boot.rotation.set(bootX, 0, -spreadZ * 0.65, 'ZXY');

    // Exact showcase arm stance from src/motion.js line 310 (clenched hero fists, flared deltoids)
    limb.arm.position.set(s * 0.221, 0.458 + breathe * 0.004, 0);
    limb.arm.rotation.set(
      -0.25 + 0.045 * s + 0.01 * wave,
      0.38 * s,
      s * (0.205 + 0.012 * s + 0.006 * wave),
      'YXZ',
    );
    // Keep shoulder pauldron slightly higher & flared horizontally across deltoid
    limb.guard.rotation.set(0, 0, -s * 0.05);
    limb.elbow.rotation.set(0.43 - 0.03 * s, 0, 0);
    limb.wrist.rotation.set(-0.08, s * 1.82, 0, 'XYZ');
    applyHandFlex(limb, 0.968);
  }
}

export async function loadTitanSuit(
  maxAnisotropy: number,
  initialPreset: SuitFinishPreset = SUIT_FINISHES[0],
  onProgress?: (fraction: number) => void,
): Promise<TitanSuitRig> {
  const loader = new GLTFLoader();
  const gltf = await new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>(
    (resolve, reject) => {
      loader.load(
        '/models/titan.glb',
        resolve,
        (ev) => {
          if (ev.total > 0 && onProgress) onProgress(ev.loaded / ev.total);
        },
        reject,
      );
    },
  );

  const brushTex = createBrushedMetalTexture();
  brushTex.anisotropy = Math.min(8, maxAnisotropy);

  const materials: THREE.MeshPhysicalMaterial[] = SLOT_PBR.map(([rough, metal, clearcoat, emis], idx) => {
    const color = initialPreset.colors[idx];
    const isLight = idx === 7 || idx === 8;
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color),
      roughness: rough,
      metalness: metal,
      clearcoat,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
      bumpMap: isLight ? null : brushTex,
      bumpScale: isLight ? 0 : 0.0018,
      emissive: isLight ? new THREE.Color(color) : new THREE.Color(0x000000),
      emissiveIntensity: emis,
      envMapIntensity: isLight ? 0.35 : 0.95,
    });
  });

  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xbaf6ff),
    emissive: new THREE.Color(0x7ae2ff),
    emissiveIntensity: 0.0,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const coreMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd2f9ff),
    emissive: new THREE.Color(0x7ae2ff),
    emissiveIntensity: 0.35,
    roughness: 0.1,
    metalness: 0.12,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const repulsorMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xcff7ff),
    emissive: new THREE.Color(0x7ae2ff),
    emissiveIntensity: 0.0,
    roughness: 0.14,
    metalness: 0.18,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  // Rotate root PI on Y so Titan's native -Z front faces +Z (matching aegis_tony_claude.glb)
  const root = new THREE.Group();
  root.name = 'TitanArmorRoot';
  root.rotation.y = Math.PI;
  root.scale.setScalar(TITAN_SCALE);

  // Build TRUE hierarchical articulated joint rig matching src/hero.js
  const pivot = new THREE.Group();
  pivot.name = 'pivot';
  pivot.position.set(0, 1.035, 0);
  root.add(pivot);

  const hip = new THREE.Group();
  hip.name = 'hip';
  pivot.add(hip);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.085, 0);
  pivot.add(spine);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.612, -0.006);
  spine.add(head);

  const makeNode = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const makeLimb = (s: -1 | 1): LimbRig => {
    const arm = makeNode(`arm_${s}`, spine, s * 0.221, 0.458, 0);
    const guard = makeNode(`guard_${s}`, arm, 0, 0, 0);
    const elbow = makeNode(`elbow_${s}`, arm, 0, -0.325, 0);
    // Single cohesive forearmAnim wrapper holds elbow shells + posed wrist + complete articulated fist
    // so hands NEVER detach or flip 104 deg sideways during approach!
    const forearmAnim = makeNode(`forearmAnim_${s}`, elbow, 0, 0, 0);
    const wrist = makeNode(`wrist_${s}`, forearmAnim, 0, -0.287, 0);
    const knuckles = makeNode(`knuckles_${s}`, wrist, 0, -0.099, -0.001);
    const tips = makeNode(`tips_${s}`, knuckles, 0, -0.047, 0);
    const distal = makeNode(`distal_${s}`, tips, 0, -0.026, 0);
    const thumb = makeNode(`thumb_${s}`, wrist, s * 0.043, -0.043, -0.014);
    const thumbTip = makeNode(`thumbTip_${s}`, thumb, 0, -0.061, 0);

    const thigh = makeNode(`thigh_${s}`, hip, s * 0.093, 0, 0);
    const knee = makeNode(`knee_${s}`, thigh, 0, -0.451, 0);
    const boot = makeNode(`boot_${s}`, knee, 0, -0.445, 0);

    return { s, arm, guard, elbow, wrist, knuckles, tips, distal, thumb, thumbTip, thigh, knee, boot };
  };

  const limbRight = makeLimb(1);
  const limbLeft = makeLimb(-1);
  const limbs: LimbRig[] = [limbRight, limbLeft];

  const getLimb = (s: -1 | 1) => (s === 1 ? limbRight : limbLeft);

  const shutters: Record<string, THREE.Group> = {
    'hatch_1': makeNode('hatch_1', spine, 0.059, 0.49, 0.236),
    'hatch_-1': makeNode('hatch_-1', spine, -0.059, 0.49, 0.236),
    'scoop_1': makeNode('scoop_1', spine, 0.107, 0.433, 0.168),
    'scoop_-1': makeNode('scoop_-1', spine, -0.107, 0.433, 0.168),
  };

  const forearmAnimFor = (s: -1 | 1): THREE.Group => getLimb(s).wrist.parent as THREE.Group;

  const parentJointFor = (jointName: string, side: -1 | 0 | 1): THREE.Group => {
    const s: -1 | 1 = side === -1 ? -1 : 1;
    switch (jointName) {
      case 'head': return head;
      case 'spine':
      case 'collarLeft':
      case 'collarRight': return spine;
      case 'hatch': return shutters[`hatch_${s}`];
      case 'scoop': return shutters[`scoop_${s}`];
      case 'hip': return hip;
      case 'arm': return getLimb(s).arm;
      case 'guard': return getLimb(s).guard;
      case 'elbow': return forearmAnimFor(s);
      case 'wrist': return getLimb(s).wrist;
      case 'knuckles': return getLimb(s).knuckles;
      case 'tips': return getLimb(s).tips;
      case 'distal': return getLimb(s).distal;
      case 'thumb': return getLimb(s).thumb;
      case 'thumbTip': return getLimb(s).thumbTip;
      case 'thigh': return getLimb(s).thigh;
      case 'knee': return getLimb(s).knee;
      case 'boot': return getLimb(s).boot;
      default: return spine;
    }
  };

  // Batch sub-primitives sharing the exact same (jointName, trackName, side) into one animated group
  const partGroupMap = new Map<string, TitanAnimatedPart>();
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const bootMeshes: THREE.Mesh[] = [];
  let coreGroupRef: THREE.Group | null = null;
  let headGroupRef: THREE.Group | null = null;

  const FOREARM_RIGID_JOINTS = new Set(['wrist', 'knuckles', 'tips', 'distal', 'thumb', 'thumbTip']);

  // Register both complete forearm+fist rigs once on the 'elbow' track
  for (const s of [-1, 1] as const) {
    partGroupMap.set(`forearmAnim__${s}`, {
      group: forearmAnimFor(s),
      trackId: 'elbow',
      side: s,
      jointOrigin: new THREE.Vector3(0, 0, 0),
    });
  }

  const getOrCreatePartGroup = (
    jointName: string,
    trackName: string,
    side: -1 | 0 | 1,
  ): TitanAnimatedPart => {
    const key = `${jointName}__${trackName}__${side}`;
    const existing = partGroupMap.get(key);
    if (existing) return existing;

    const parent = parentJointFor(jointName, side);
    const trackId = mapPartToTrackId(jointName, trackName);
    const group = new THREE.Group();
    group.name = key;
    parent.add(group);

    const part: TitanAnimatedPart = {
      group,
      trackId,
      side,
      jointOrigin: new THREE.Vector3(0, 0, 0),
    };
    // Keep all forearm, wrist, and finger parts nested rigidly inside forearmAnim so ZERO pieces ever detach!
    if (jointName !== 'elbow' && !FOREARM_RIGID_JOINTS.has(jointName)) {
      partGroupMap.set(key, part);
    }

    if (trackId === 'core' && !coreGroupRef) coreGroupRef = group;
    if (trackId === 'helmet' && !headGroupRef) headGroupRef = group;
    return part;
  };

  const addPrimitiveMesh = (
    jointName: string,
    trackName: string,
    side: -1 | 0 | 1,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    mirrorX: boolean,
  ) => {
    const useGeo = mirrorX ? mirrorGeometryX(geo) : geo.clone();
    geometriesToDispose.push(useGeo);
    const part = getOrCreatePartGroup(jointName, trackName, side);

    const mesh = new THREE.Mesh(useGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (part.trackId === 'eyes') {
      mesh.renderOrder = 4;
    }
    if (jointName === 'boot') {
      bootMeshes.push(mesh);
    }
    part.group.add(mesh);
  };

  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const parsed = parseTitanNodeName(mesh);
    if (!parsed) return;
    const { jointName, trackName } = parsed;

    // Preserve EXACT GLB material slot index (0..11) for every primitive!
    const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const slotNum = Number.parseInt(srcMat?.name ?? '2', 10);
    const safeSlot = Number.isInteger(slotNum) && slotNum >= 0 && slotNum < materials.length ? slotNum : 2;

    let mat: THREE.Material = materials[safeSlot];
    const isEmitterSlot = safeSlot === 7 || safeSlot === 8;
    if (jointName === 'head' && trackName === 'eyes' && isEmitterSlot) {
      mat = eyeMaterial;
    } else if (jointName === 'spine' && trackName === 'core' && isEmitterSlot) {
      mat = coreMaterial;
    } else if ((jointName === 'wrist' || jointName === 'boot') && isEmitterSlot) {
      mat = repulsorMaterial;
    }

    // Mirroring rules matching src/titan19.js exactly
    const isFullHead = jointName === 'head';
    const isCollar = jointName === 'collarLeft' || jointName === 'collarRight';
    const isAxialHalf = (jointName === 'spine' || jointName === 'hip') && !isCollar;

    if (isFullHead) {
      addPrimitiveMesh(jointName, trackName, 0, mesh.geometry, mat, false);
    } else if (isCollar) {
      addPrimitiveMesh(jointName, trackName, jointName === 'collarLeft' ? -1 : 1, mesh.geometry, mat, false);
    } else if (isAxialHalf) {
      const sideTag: -1 | 0 | 1 = trackName === 'core' ? 0 : 1;
      addPrimitiveMesh(jointName, trackName, sideTag, mesh.geometry, mat, false);
      addPrimitiveMesh(jointName, trackName, sideTag === 0 ? 0 : -1, mesh.geometry, mat, true);
    } else {
      addPrimitiveMesh(jointName, trackName, 1, mesh.geometry, mat, false);
      addPrimitiveMesh(jointName, trackName, -1, mesh.geometry, mat, true);
    }
  });

  // Apply authentic heroic showcase stance right before measuring boot grounding!
  applyHeroShowcasePose(pivot, hip, spine, head, limbs, 0, 0);
  root.updateMatrixWorld(true);

  // Mathematically ground the lowest posed boot sole flush to y = 0.000
  const bootBox = new THREE.Box3();
  const tempBox = new THREE.Box3();
  for (const bm of bootMeshes) {
    tempBox.setFromObject(bm);
    bootBox.union(tempBox);
  }
  if (Number.isFinite(bootBox.min.y)) {
    pivot.position.y -= bootBox.min.y / TITAN_SCALE;
  }

  // World reference anchors for dynamic PointLights (seated directly on the real GLB diamond core & eyes!)
  const chestCoreWorldRef = new THREE.Object3D();
  chestCoreWorldRef.position.set(0, 0.369, -0.215);
  (coreGroupRef ?? spine).add(chestCoreWorldRef);

  const headWorldRef = new THREE.Object3D();
  headWorldRef.position.set(0, 0.115, -0.155);
  (headGroupRef ?? head).add(headWorldRef);

  const parts = Array.from(partGroupMap.values());
  for (const p of parts) {
    if (!ARMOR_TRACKS[p.trackId]) {
      p.trackId = 'spineFixed';
    }
  }

  const basePivotY = pivot.position.y;

  const setIdleBreathing = (time: number, weight: number) => {
    const breathe = Math.sin(time * 2.2) * weight;
    const wave = Math.cos(time * 1.45) * weight;
    pivot.position.y = basePivotY + breathe * 0.0025;
    applyHeroShowcasePose(pivot, hip, spine, head, limbs, breathe, wave);
    pivot.position.y = basePivotY + breathe * 0.0025;
  };

  const applyFinish = (preset: SuitFinishPreset) => {
    preset.colors.forEach((hex, idx) => {
      const m = materials[idx];
      if (!m) return;
      m.color.setHex(hex);
      if (idx === 7 || idx === 8) {
        m.emissive.setHex(hex);
      }
    });
    const emitterHex = preset.colors[7];
    eyeMaterial.emissive.setHex(emitterHex);
    coreMaterial.emissive.setHex(emitterHex);
    repulsorMaterial.emissive.setHex(emitterHex);
  };

  const setGlowLevels = (reactorGlow: number, eyeGlow: number, thrusterGlow: number) => {
    coreMaterial.emissiveIntensity = 0.25 + reactorGlow * 0.92;
    eyeMaterial.emissiveIntensity = eyeGlow * 1.15;
    repulsorMaterial.emissiveIntensity = thrusterGlow * 1.25;
    materials[7].emissiveIntensity = 0.3 + reactorGlow * 0.55;
    materials[8].emissiveIntensity = 0.45 + reactorGlow * 0.85;
  };

  const dispose = () => {
    brushTex.dispose();
    geometriesToDispose.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    eyeMaterial.dispose();
    coreMaterial.dispose();
    repulsorMaterial.dispose();
  };

  return {
    root,
    pivot,
    parts,
    materials,
    eyeMaterial,
    coreMaterial,
    repulsorMaterial,
    chestCoreWorldRef,
    headWorldRef,
    applyFinish,
    setGlowLevels,
    setIdleBreathing,
    dispose,
  };
}
