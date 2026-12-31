/**
 * Pure, deterministic 24.0-second cinematic suit-up timeline choreography.
 * Inspired by the opening 24 seconds of the Marvel's Iron Man reveal trailer:
 * Gantry wake-up -> Boots & calves -> Legs & waist -> Torso, arms & core ignition
 * -> Helmet & faceplate seal -> Eye flare & hero reveal.
 *
 * Zero DOM or Three.js dependencies so all timing curves are unit-testable.
 */

export const SEQUENCE_DURATION = 24.0;

export interface SequenceChapter {
  id: string;
  label: string;
  time: number;
  endTime: number;
  subtitle: string;
}

export const SEQUENCE_CHAPTERS: readonly SequenceChapter[] = [
  {
    id: 'stand',
    label: 'Gantry',
    time: 0.0,
    endTime: 3.8,
    subtitle: 'Turntable calibration and arm deployment',
  },
  {
    id: 'boots',
    label: 'Boots',
    time: 3.8,
    endTime: 8.2,
    subtitle: 'Foot stabilizers, calves, and shin plates latch',
  },
  {
    id: 'legs',
    label: 'Legs & Waist',
    time: 8.2,
    endTime: 12.6,
    subtitle: 'Thigh armor, hip frame, and waist rings seal',
  },
  {
    id: 'torso',
    label: 'Torso & Core',
    time: 12.6,
    endTime: 16.4,
    subtitle: 'Gauntlets, chest chassis, and reactor ignition',
  },
  {
    id: 'helmet',
    label: 'Helmet',
    time: 16.4,
    endTime: 20.5,
    subtitle: 'Collar lock and hinged faceplate seal',
  },
  {
    id: 'reveal',
    label: 'Power Up',
    time: 20.5,
    endTime: 24.0,
    subtitle: 'Optical boot and full-suit reveal',
  },
];

export type ArmorTrackId =
  | 'boot'
  | 'calf'
  | 'shin'
  | 'kneeFixed'
  | 'cap'
  | 'thighFixed'
  | 'thighBack'
  | 'thigh'
  | 'hip'
  | 'waist0'
  | 'waist1'
  | 'waist2'
  | 'rear'
  | 'hatch'
  | 'scoop'
  | 'spineFixed'
  | 'collar'
  | 'arm'
  | 'shoulder'
  | 'elbow'
  | 'wrist'
  | 'wristBack'
  | 'hands'
  | 'chest'
  | 'core'
  | 'helmet'
  | 'mask'
  | 'eyes';

export interface ArmorTrackSpec {
  id: ArmorTrackId;
  /** Time (seconds) when the piece begins moving from its gantry mount toward Tony. */
  start: number;
  /** Time (seconds) when the piece latches onto Tony's frame. */
  latch: number;
  /** Starting offset [x, y, z] in Tony's local space (+Z forward, +Y up). */
  offset: readonly [number, number, number];
  /** Starting Euler rotation [rx, ry, rz] in radians. */
  rot: readonly [number, number, number];
  /** Index of the robotic gantry arm (0..5) visually escorting this plate. */
  armIndex: number;
  /** Subtle mechanical lock rebound amplitude (meters). */
  rebound: number;
  /** Whether to trigger a weld spark burst on latch. */
  sparks: boolean;
  /** Audio cue type on latch. */
  sound: 'heavy' | 'snap' | 'latch' | 'core' | 'visor';
}

/**
 * NOTE: Coordinate convention for offsets is Tony-facing (+Z forward, +Y up, +X is Tony's left).
 * For mirrored left/right parts, X offset and Y/Z rotations are signed by side (+1 / -1).
 */
export const ARMOR_TRACKS: Record<ArmorTrackId, ArmorTrackSpec> = {
  // Beat 2: Boots & lower legs (3.8s – 8.2s)
  boot: {
    id: 'boot',
    start: 3.4,
    latch: 5.1,
    offset: [0.56, -0.02, 0.62],
    rot: [-0.18, 0.25, -0.08],
    armIndex: 0,
    rebound: 0.014,
    sparks: true,
    sound: 'heavy',
  },
  calf: {
    id: 'calf',
    start: 4.9,
    latch: 6.25,
    offset: [0.42, -0.04, -0.78],
    rot: [0.32, -0.22, -0.14],
    armIndex: 1,
    rebound: 0.012,
    sparks: true,
    sound: 'latch',
  },
  kneeFixed: {
    id: 'kneeFixed',
    start: 5.2,
    latch: 6.65,
    offset: [0.52, -0.06, -0.52],
    rot: [0.22, 0.16, 0.08],
    armIndex: 1,
    rebound: 0.01,
    sparks: false,
    sound: 'latch',
  },
  shin: {
    id: 'shin',
    start: 5.7,
    latch: 7.2,
    offset: [0.34, -0.08, 0.86],
    rot: [-0.36, 0.2, 0.1],
    armIndex: 0,
    rebound: 0.015,
    sparks: true,
    sound: 'snap',
  },
  cap: {
    id: 'cap',
    start: 6.9,
    latch: 7.95,
    offset: [0.16, 0.06, 0.68],
    rot: [-0.52, 0.08, 0.0],
    armIndex: 0,
    rebound: 0.016,
    sparks: true,
    sound: 'snap',
  },

  // Beat 3: Thighs, hips, waist & back (8.2s – 12.6s)
  thighFixed: {
    id: 'thighFixed',
    start: 7.6,
    latch: 9.0,
    offset: [0.68, 0.08, -0.18],
    rot: [0.06, 0.28, -0.22],
    armIndex: 2,
    rebound: 0.012,
    sparks: false,
    sound: 'latch',
  },
  thighBack: {
    id: 'thighBack',
    start: 8.1,
    latch: 9.45,
    offset: [0.46, 0.04, -0.78],
    rot: [0.28, -0.32, 0.16],
    armIndex: 2,
    rebound: 0.012,
    sparks: true,
    sound: 'latch',
  },
  thigh: {
    id: 'thigh',
    start: 8.6,
    latch: 9.95,
    offset: [0.58, 0.12, 0.72],
    rot: [-0.14, 0.26, -0.18],
    armIndex: 3,
    rebound: 0.015,
    sparks: true,
    sound: 'heavy',
  },
  hip: {
    id: 'hip',
    start: 9.3,
    latch: 10.65,
    offset: [0.76, -0.05, 0.16],
    rot: [0.08, 0.18, -0.2],
    armIndex: 2,
    rebound: 0.016,
    sparks: true,
    sound: 'heavy',
  },
  waist0: {
    id: 'waist0',
    start: 10.1,
    latch: 11.15,
    offset: [0.56, -0.06, 0.62],
    rot: [0.16, 0.34, -0.08],
    armIndex: 3,
    rebound: 0.011,
    sparks: false,
    sound: 'latch',
  },
  waist1: {
    id: 'waist1',
    start: 10.5,
    latch: 11.55,
    offset: [0.58, -0.02, 0.66],
    rot: [0.14, 0.36, -0.06],
    armIndex: 3,
    rebound: 0.011,
    sparks: false,
    sound: 'latch',
  },
  waist2: {
    id: 'waist2',
    start: 10.9,
    latch: 11.95,
    offset: [0.62, 0.02, 0.7],
    rot: [0.12, 0.38, -0.04],
    armIndex: 3,
    rebound: 0.012,
    sparks: true,
    sound: 'snap',
  },
  rear: {
    id: 'rear',
    start: 10.4,
    latch: 12.15,
    offset: [0.46, 0.24, -1.05],
    rot: [-0.28, -0.3, -0.14],
    armIndex: 4,
    rebound: 0.018,
    sparks: true,
    sound: 'heavy',
  },
  scoop: {
    id: 'scoop',
    start: 11.3,
    latch: 12.38,
    offset: [0.34, 0.22, -0.82],
    rot: [-0.25, -0.24, -0.12],
    armIndex: 4,
    rebound: 0.01,
    sparks: false,
    sound: 'latch',
  },
  hatch: {
    id: 'hatch',
    start: 11.5,
    latch: 12.55,
    offset: [0.22, 0.28, -0.9],
    rot: [-0.34, -0.14, -0.08],
    armIndex: 4,
    rebound: 0.012,
    sparks: true,
    sound: 'snap',
  },

  // Beat 4: Torso, arms, gauntlets, chest & Arc Reactor core (12.6s – 16.4s)
  spineFixed: {
    id: 'spineFixed',
    start: 11.6,
    latch: 13.15,
    offset: [0.62, 0.32, -0.58],
    rot: [-0.14, 0.22, -0.14],
    armIndex: 4,
    rebound: 0.016,
    sparks: true,
    sound: 'heavy',
  },
  arm: {
    id: 'arm',
    start: 11.95,
    latch: 13.35,
    offset: [0.64, 0.14, 0.04],
    rot: [0.06, 0.12, -0.22],
    armIndex: 2,
    rebound: 0.014,
    sparks: true,
    sound: 'latch',
  },
  elbow: {
    id: 'elbow',
    start: 12.05,
    latch: 13.45,
    offset: [0.68, 0.02, 0.08],
    rot: [-0.06, 0.14, -0.18],
    armIndex: 3,
    rebound: 0.012,
    sparks: true,
    sound: 'snap',
  },
  wrist: {
    id: 'wrist',
    start: 12.05,
    latch: 13.45,
    offset: [0.68, 0.02, 0.08],
    rot: [-0.06, 0.14, -0.18],
    armIndex: 3,
    rebound: 0.012,
    sparks: false,
    sound: 'latch',
  },
  wristBack: {
    id: 'wristBack',
    start: 12.05,
    latch: 13.45,
    offset: [0.68, 0.02, 0.08],
    rot: [-0.06, 0.14, -0.18],
    armIndex: 2,
    rebound: 0.012,
    sparks: false,
    sound: 'latch',
  },
  hands: {
    id: 'hands',
    start: 12.05,
    latch: 13.45,
    offset: [0.68, 0.02, 0.08],
    rot: [-0.06, 0.14, -0.18],
    armIndex: 3,
    rebound: 0.01,
    sparks: true,
    sound: 'snap',
  },
  shoulder: {
    id: 'shoulder',
    start: 13.2,
    latch: 14.65,
    offset: [0.66, 0.30, -0.06],
    rot: [0.12, 0.14, -0.32],
    armIndex: 5,
    rebound: 0.018,
    sparks: true,
    sound: 'heavy',
  },
  chest: {
    id: 'chest',
    start: 13.6,
    latch: 15.2,
    offset: [0.82, 0.14, 0.96],
    rot: [0.14, 0.44, -0.24],
    armIndex: 5,
    rebound: 0.02,
    sparks: true,
    sound: 'heavy',
  },
  core: {
    id: 'core',
    start: 14.8,
    latch: 16.05,
    offset: [0.0, 0.02, 0.72],
    rot: [0.04, 0.0, 0.0],
    armIndex: 5,
    rebound: 0.018,
    sparks: true,
    sound: 'core',
  },

  // Beat 5: Collar, Helmet shell & hinged Gold Faceplate (16.4s – 20.5s)
  collar: {
    id: 'collar',
    start: 16.1,
    latch: 17.25,
    offset: [0.46, 0.36, 0.46],
    rot: [-0.26, 0.32, -0.2],
    armIndex: 4,
    rebound: 0.012,
    sparks: true,
    sound: 'latch',
  },
  helmet: {
    id: 'helmet',
    start: 16.9,
    latch: 18.45,
    offset: [0.0, 0.54, -0.58],
    rot: [-0.32, 0.0, 0.0],
    armIndex: 4,
    rebound: 0.016,
    sparks: true,
    sound: 'heavy',
  },
  // Special temple-hinge swing for the gold faceplate (angle handled in evaluatePartTransform)
  mask: {
    id: 'mask',
    start: 18.6,
    latch: 20.35,
    offset: [0, 0, 0],
    rot: [0, 0, 0],
    armIndex: 5,
    rebound: 0.0,
    sparks: true,
    sound: 'visor',
  },
  eyes: {
    id: 'eyes',
    start: 18.6,
    latch: 20.35,
    offset: [0, 0, 0],
    rot: [0, 0, 0],
    armIndex: 5,
    rebound: 0.0,
    sparks: false,
    sound: 'visor',
  },
};

export const ARMOR_TRACK_LIST: readonly ArmorTrackSpec[] = Object.values(ARMOR_TRACKS);

export function clamp01(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Smooth cubic ease-out for mechanical deceleration into lock pins. */
export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

/** Smooth heavy industrial ease-in-out with crisp arrival. */
export function easeInOutQuart(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2;
}

export interface PartTransform {
  /** Normalized progress 0 (stowed on gantry) -> 1 (latched home). */
  progress: number;
  /** Offset position [x, y, z] relative to latched pose. */
  px: number;
  py: number;
  pz: number;
  /** Rotation [rx, ry, rz] relative to latched pose. */
  rx: number;
  ry: number;
  rz: number;
  /** Visibility gate. */
  visible: boolean;
  /** True right on the latch frame (useful for sparks & audio). */
  latchPulse: number;
}

/**
 * Evaluates a single armor track's local offset/rotation at sequence time `t`.
 * Guaranteed: at t >= SEQUENCE_DURATION, all offsets and rotations are exactly 0.
 */
export function evaluatePartTransform(
  track: ArmorTrackSpec,
  t: number,
  side: -1 | 0 | 1,
): PartTransform {
  const s = side === 0 ? 1 : side;
  const clampedT = Math.max(0, Math.min(SEQUENCE_DURATION, t));

  // Staging reveal: pieces are already visible in the gantry from t=0 waiting to engage,
  // except the eyes which ignite right after the faceplate seals!
  if (track.id === 'eyes') {
    const maskP = clamp01((clampedT - track.start) / (track.latch - track.start));
    const eyesOn = clampedT >= 20.68;
    const k = eyesOn ? 0 : 1 - easeInOutQuart(maskP);
    const theta = 1.05 * k;
    const sn = Math.sin(theta);
    const cs = Math.cos(theta);
    return {
      progress: maskP,
      px: 0,
      py: 0.146 * (1 - cs) + 0.068 * sn + 0.045 * k,
      pz: 0.068 * (1 - cs) - 0.146 * sn + 0.04 * k,
      rx: -theta,
      ry: 0,
      rz: 0,
      visible: eyesOn,
      latchPulse: Math.exp(-Math.pow((clampedT - 20.72) / 0.12, 2)),
    };
  }

  // Faceplate temple hinge: swings open forward & upward above Tony's forehead before sealing down.
  if (track.id === 'mask') {
    const raw = clamp01((clampedT - track.start) / (track.latch - track.start));
    // Hold open noticeably while helmet rear shell docks, then snap down decisively in final 0.85s.
    const closeU = smoothstep(0.28, 0.96, raw);
    const snap = Math.pow(closeU, 1.9);
    const k = 1 - snap;
    // Slight latch overshoot rebound at 20.35s
    const rb = clampedT >= track.latch
      ? Math.exp(-(clampedT - track.latch) * 14) * Math.sin((clampedT - track.latch) * 34) * 0.03
      : 0;
    const theta = 1.08 * k + rb;
    const sn = Math.sin(theta);
    const cs = Math.cos(theta);
    return {
      progress: raw,
      px: 0,
      // Rotate upward and forward around temple hinge (+Z forward in Tony space)
      py: 0.152 * (1 - cs) + 0.072 * sn + 0.048 * k,
      pz: 0.072 * (1 - cs) - 0.152 * sn + 0.045 * k + 0.08 * k * (1 - k),
      rx: -theta,
      ry: 0,
      rz: 0,
      visible: true,
      latchPulse: Math.exp(-Math.pow((clampedT - track.latch) / 0.08, 2)),
    };
  }

  // Standard mechanical plate ride-in along gantry guide rails with pneumatic deceleration
  // and a crisp two-beat locking pin rebound right after latching.
  const u = clamp01((clampedT - track.start) / (track.latch - track.start));
  const approach = easeInOutQuart(u);
  const k = 1 - approach;

  // Damped spring micro-rebound after hitting latch stop
  const afterLatch = clampedT - track.latch;
  const reboundFactor =
    afterLatch > 0 && afterLatch < 0.35
      ? Math.sin(clamp01(afterLatch / 0.12) * Math.PI) *
        Math.exp(-afterLatch * 12) *
        (track.rebound / Math.max(0.05, Math.hypot(track.offset[0], track.offset[1], track.offset[2])))
      : 0;

  const mult = k + reboundFactor;
  // Slightly open plates into the air before t=start as gantry arms wake up at 0.6..2.8s
  const gantryWake = smoothstep(0.4, 2.8, clampedT);
  const hoverLift = (1 - gantryWake) * 0.16 * (1 - u);

  return {
    progress: u,
    px: (side === 0 ? 1 : s) * track.offset[0] * mult,
    py: track.offset[1] * mult + hoverLift,
    pz: track.offset[2] * mult,
    rx: track.rot[0] * k,
    ry: (side === 0 ? 1 : s) * track.rot[1] * k,
    rz: (side === 0 ? 1 : s) * track.rot[2] * k,
    visible: true,
    latchPulse: Math.exp(-Math.pow((clampedT - track.latch) / 0.075, 2)),
  };
}

export interface CameraKeyframe {
  time: number;
  /** Camera position [x, y, z] in world space (Tony faces +Z). */
  pos: readonly [number, number, number];
  /** Camera look target [x, y, z]. */
  target: readonly [number, number, number];
  /** Vertical field of view (degrees). */
  fov: number;
}

/**
 * Choreographed cinematic camera path across the 24.0s sequence.
 * Uses smooth segment blending with intentional cut beats matching trailer pacing.
 */
export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  // Beat 1: Wide establishing orbit inside the dark gantry workshop
  { time: 0.0, pos: [2.65, 1.48, 4.45], target: [0, 0.88, 0], fov: 39 },
  { time: 3.7, pos: [1.55, 0.88, 3.05], target: [0, 0.68, 0], fov: 37 },

  // Beat 2: Low heroic angle tracking boots, calves & knee caps locking on
  { time: 4.1, pos: [1.28, 0.42, 1.92], target: [0, 0.34, 0], fov: 38 },
  { time: 6.8, pos: [-0.96, 0.52, 1.95], target: [0, 0.42, 0], fov: 37 },
  { time: 8.1, pos: [-1.42, 0.86, 2.05], target: [0, 0.78, 0], fov: 36 },

  // Beat 3: Rising 3/4 rear-to-side sweep capturing thighs, waist rings & back shutters
  { time: 8.5, pos: [-2.05, 1.18, -1.75], target: [0, 0.96, 0], fov: 37 },
  { time: 11.4, pos: [1.85, 1.38, -1.95], target: [0, 1.18, 0], fov: 36 },
  { time: 12.5, pos: [1.95, 1.42, 1.65], target: [0, 1.24, 0], fov: 35 },

  // Beat 4: Heroic front push-in as arms, chest chassis & Arc Reactor snap home (full head + core headroom)
  { time: 13.0, pos: [1.22, 1.32, 2.58], target: [0, 1.18, 0], fov: 35 },
  { time: 15.6, pos: [0.28, 1.50, 2.18], target: [0, 1.44, 0.04], fov: 34 },
  { time: 16.3, pos: [-0.14, 1.56, 2.08], target: [0, 1.48, 0.04], fov: 33 },

  // Beat 5: Dramatic tight close-up for collar lock, helmet shell & gold faceplate seal
  { time: 16.8, pos: [-0.42, 1.80, 1.34], target: [0, 1.72, 0.02], fov: 30 },
  { time: 19.4, pos: [0.16, 1.79, 1.14], target: [0, 1.74, 0.04], fov: 28 },
  { time: 20.5, pos: [0.04, 1.79, 1.14], target: [0, 1.74, 0.04], fov: 28 },

  // Beat 6: Optical eye flash & sweeping pull-back to monumental full-body hero reveal inside the halo ring
  { time: 21.1, pos: [0.16, 1.74, 1.42], target: [0, 1.62, 0.04], fov: 31 },
  { time: 24.0, pos: [1.45, 1.16, 4.48], target: [0, 0.88, 0], fov: 38 },
];

export interface CameraSample {
  px: number;
  py: number;
  pz: number;
  tx: number;
  ty: number;
  tz: number;
  fov: number;
}

export function evaluateCamera(t: number): CameraSample {
  const clamped = Math.max(0, Math.min(SEQUENCE_DURATION, t));
  const kf = CAMERA_KEYFRAMES;

  if (clamped <= kf[0].time) {
    return {
      px: kf[0].pos[0], py: kf[0].pos[1], pz: kf[0].pos[2],
      tx: kf[0].target[0], ty: kf[0].target[1], tz: kf[0].target[2],
      fov: kf[0].fov,
    };
  }
  const last = kf[kf.length - 1];
  if (clamped >= last.time) {
    return {
      px: last.pos[0], py: last.pos[1], pz: last.pos[2],
      tx: last.target[0], ty: last.target[1], tz: last.target[2],
      fov: last.fov,
    };
  }

  for (let i = 0; i < kf.length - 1; i++) {
    const a = kf[i];
    const b = kf[i + 1];
    if (clamped >= a.time && clamped <= b.time) {
      const u = smoothstep(a.time, b.time, clamped);
      return {
        px: lerp(a.pos[0], b.pos[0], u),
        py: lerp(a.pos[1], b.pos[1], u),
        pz: lerp(a.pos[2], b.pos[2], u),
        tx: lerp(a.target[0], b.target[0], u),
        ty: lerp(a.target[1], b.target[1], u),
        tz: lerp(a.target[2], b.target[2], u),
        fov: lerp(a.fov, b.fov, u),
      };
    }
  }

  return {
    px: last.pos[0], py: last.pos[1], pz: last.pos[2],
    tx: last.target[0], ty: last.target[1], tz: last.target[2],
    fov: last.fov,
  };
}

export interface EnergyState {
  /** Ambient Arc Reactor & seam power (0..3+). */
  reactorGlow: number;
  /** Helmet optical eye flare intensity (0..3.5). */
  eyeGlow: number;
  /** Repulsor palm / boot emitter readiness glow (0..2). */
  thrusterGlow: number;
  /** Workshop floodlight intensity multiplier (0.25..1.0). */
  workshopLights: number;
  /** Gantry arm engagement (0 = stowed wide, 1 = actively locking). */
  gantryEngage: number;
  /** Decaying camera micro-shake energy from recent latches (0..1). */
  shake: number;
  /** Fraction (0..1) of Tony Stark's body that is now covered by armor. */
  suitCoverage: number;
  /** Fraction (0..1) to gently tuck/scale Tony's head bone inside the closing helmet cavity (17.55..18.55s). */
  helmetTuck: number;
  /** Whether Tony's head should be hidden inside the sealed helmet to prevent clipping. */
  hideTonyHead: boolean;
  /** Whether Tony's hands should be hidden inside the sealed gauntlets. */
  hideTonyHands: boolean;
}

export function evaluateEnergyState(t: number): EnergyState {
  const c = Math.max(0, Math.min(SEQUENCE_DURATION, t));

  // Workshop warms up as Tony steps on the gantry platform.
  const workshopLights = 0.35 + 0.65 * smoothstep(0.0, 2.2, c);

  // Core ignition surge at 16.05s, sustained hum, second heroic flare at 20.9s.
  const coreSurge = smoothstep(15.5, 16.1, c);
  const corePeak = Math.exp(-Math.pow((c - 16.15) / 0.28, 2)) * 2.2;
  const finalFlare = Math.exp(-Math.pow((c - 20.95) / 0.35, 2)) * 1.4;
  const reactorGlow = 0.08 + coreSurge * 1.15 + corePeak + finalFlare;

  // Optical visor eye flash immediately after faceplate snaps shut (20.35s -> 20.7s).
  const eyeBoot = smoothstep(20.62, 20.88, c);
  const eyePeak = c >= 20.55 ? Math.exp(-Math.pow((c - 20.92) / 0.24, 2)) * 2.6 : 0;
  const eyeGlow = eyeBoot * 1.35 + eyePeak;

  // Thrusters & repulsors pulse gently online in the final reveal.
  const thrusterGlow = smoothstep(20.8, 21.8, c) * (0.9 + 0.35 * Math.sin(c * 5.0));

  // Gantry arms deploy forward 0.6..3.6s, stay engaged through 20.2s, retract smoothly 20.6..23.2s.
  const deploy = smoothstep(0.5, 3.2, c);
  const retract = smoothstep(20.5, 23.0, c);
  const gantryEngage = clamp01(deploy * (1 - retract));

  // Accumulate micro-shake pulses from heavy/snap/core/visor latch events.
  let shake = 0;
  for (const track of ARMOR_TRACK_LIST) {
    if (!track.sparks) continue;
    const dt = c - track.latch;
    if (dt >= 0 && dt < 0.32) {
      const amp = track.sound === 'core' ? 0.9 : track.sound === 'visor' ? 0.75 : track.sound === 'heavy' ? 0.55 : 0.32;
      shake += amp * Math.exp(-dt * 11);
    }
  }
  shake = Math.min(1, shake);

  const suitCoverage = smoothstep(4.2, 20.35, c);
  // Tuck Tony's head bone ONLY as the helmet rear shell actually closes (never early at 16.1s!)
  const helmetTuck = smoothstep(17.55, 18.55, c);
  const hideTonyHead = c >= 19.48;
  // Hide Tony's bare hands right as the forearms/gauntlets close (>97% latched at 13.10s)
  // and before the clothing clip plane climbs past his wrists into his torso.
  const hideTonyHands = c >= 13.06;

  return {
    reactorGlow,
    eyeGlow,
    thrusterGlow,
    workshopLights,
    gantryEngage,
    shake,
    suitCoverage,
    helmetTuck,
    hideTonyHead,
    hideTonyHands,
  };
}

/**
 * Returns the world-space Y height below which Tony Stark's streetwear body mesh
 * is cleanly clipped away strictly inside *already-latched* armor shells:
 *   - 0.00..4.92s: -0.10m (full Tony visible while boots descend)
 *   - 4.92..5.14s: -> 0.135m (boot rim = 0.175m; sneakers hidden, pants stay flush inside boots)
 *   - 5.14..6.80s: HELD flat at 0.135m while calves & shins travel in (zero floating shin gap)
 *   - 6.80..7.22s: -> 0.50m (shin top = 0.521m, calf top = 0.546m)
 *   - 7.22..9.58s: HELD flat at 0.50m while kneecap & thigh plates travel in
 *   - 9.58..10.00s: -> 0.94m (thigh top = 1.025m; hides cargo pockets inside thighs)
 *   - 10.42..10.68s: -> 1.00m (hip top = 1.174m; jacket overlaps cleanly inside hip frame)
 *   - 10.68..12.92s: HELD flat at 1.00m while waist front plates, rear & spineFixed close
 *                    (prevents slicing jacket off mid-chest or leaving detached floating hands!)
 *   - 12.92..13.26s: -> 1.56m as spineFixed (13.15s), arms (13.35s) & gauntlets (13.45s) seal
 *   - 14.55..15.05s: -> 1.72m as shoulders (14.65s) & chest plate (15.20s) finish sealing
 */
export function evaluateBodyClipY(t: number): number {
  const c = Math.max(0, Math.min(SEQUENCE_DURATION, t));
  const boot = smoothstep(4.92, 5.14, c) * 0.235;  // -0.10 -> 0.135
  const shin = smoothstep(6.80, 7.22, c) * 0.365;  // 0.135 -> 0.500
  const thigh = smoothstep(9.58, 10.00, c) * 0.440; // 0.500 -> 0.940
  const hip = smoothstep(10.42, 10.68, c) * 0.060;  // 0.940 -> 1.000
  const torso = smoothstep(12.92, 13.26, c) * 0.560; // 1.000 -> 1.560
  const chest = smoothstep(14.55, 15.05, c) * 0.160; // 1.560 -> 1.720
  return -0.10 + boot + shin + thigh + hip + torso + chest;
}

export function getChapterForTime(t: number): SequenceChapter {
  const c = Math.max(0, Math.min(SEQUENCE_DURATION, t));
  for (let i = SEQUENCE_CHAPTERS.length - 1; i >= 0; i--) {
    if (c >= SEQUENCE_CHAPTERS[i].time) return SEQUENCE_CHAPTERS[i];
  }
  return SEQUENCE_CHAPTERS[0];
}

export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.min(SEQUENCE_DURATION, seconds));
  const whole = Math.floor(s);
  const tenths = Math.floor((s - whole) * 10);
  return `00:${String(whole).padStart(2, '0')}.${tenths}`;
}

export interface TonyClipWeights {
  idle: number;
  checkWrist: number;
  lookAround: number;
}

/**
 * Coordinates Tony Stark's baked AnimationClips from aegis_tony_claude.glb
 * across the 24.0s suit-up sequence.
 */
export function evaluateTonyClipWeights(t: number): TonyClipWeights {
  const c = Math.max(0, Math.min(SEQUENCE_DURATION, t));
  const checkWrist =
    smoothstep(0.6, 1.3, c) * (1 - smoothstep(3.1, 3.8, c));
  const lookAround =
    smoothstep(8.2, 9.0, c) * (1 - smoothstep(11.4, 12.2, c));
  const idle = clamp01(1 - Math.max(checkWrist, lookAround));
  const sum = idle + checkWrist + lookAround;
  if (sum <= 0.0001) return { idle: 1, checkWrist: 0, lookAround: 0 };
  return {
    idle: idle / sum,
    checkWrist: checkWrist / sum,
    lookAround: lookAround / sum,
  };
}
