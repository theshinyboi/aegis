import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { TonyClipWeights } from './suitUpTimeline';

export interface TonyRig {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  headMesh: THREE.Object3D | null;
  handMeshes: THREE.Object3D[];
  bodyMesh: THREE.Object3D | null;
  setPoseWeights: (weights: TonyClipWeights) => void;
  setSequenceTime: (t: number, weights: TonyClipWeights) => void;
  setVisibilityGates: (
    hideHead: boolean,
    hideHands: boolean,
    helmetTuck: number,
    bodyClipY: number,
  ) => void;
  dispose: () => void;
}

export const TONY_SCALE = 1.035;

export async function loadTonyModel(
  onProgress?: (fraction: number) => void,
): Promise<TonyRig> {
  const loader = new GLTFLoader();
  const gltf = await new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>(
    (resolve, reject) => {
      loader.load(
        '/models/aegis_tony_claude.glb',
        resolve,
        (ev) => {
          if (ev.total > 0 && onProgress) onProgress(ev.loaded / ev.total);
        },
        reject,
      );
    },
  );

  const root = gltf.scene;
  root.name = 'TonyStarkRoot';
  // Scale Tony from 1.81m -> 1.87m so hip, knees, and eyes align cleanly inside Titan (TITAN_SCALE = 0.975 -> 1.93m).
  root.scale.setScalar(TONY_SCALE);
  // Nudge Tony slightly toward viewer's right (+X) so his legs center dead-on inside Titan's stance.
  root.position.x = 0.022;

  let headMesh: THREE.Object3D | null = null;
  const handMeshes: THREE.Object3D[] = [];
  let bodyMesh: THREE.Object3D | null = null;
  let headBone: THREE.Object3D | null = null;

  // Rising horizontal clipping plane in world space (+Y normal keeps vertices ABOVE bodyClipY).
  // Clips Tony's sneakers/baggy pants/cargo pockets cleanly inside each locked armor plate!
  const bodyClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.1);

  const materialsToDispose = new Set<THREE.Material>();
  const geometriesToDispose = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    if (obj.name === 'tony_claude_head') headMesh = obj;
    if (obj.name === 'tony_claude_handL' || obj.name === 'tony_claude_handR') handMeshes.push(obj);
    if (obj.name === 'tony_claude_body') bodyMesh = obj;
    if (obj.name === 'head') headBone = obj;

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    if (mesh.geometry) geometriesToDispose.add(mesh.geometry);

    const isBodyMesh = mesh.name === 'tony_claude_body' || mesh.parent?.name === 'tony_claude_body';
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const outMats = srcMats.map((m) => {
      if (!m) return m;
      // Clone body material so rising clipping plane ONLY clips Tony's clothing/sneakers, never his head/hands!
      const mat = (isBodyMesh ? m.clone() : m) as THREE.MeshStandardMaterial;
      materialsToDispose.add(mat);
      if (mat.emissiveMap) {
        mat.emissiveIntensity = Math.max(mat.emissiveIntensity ?? 1, 1.35);
      }
      mat.roughness = Math.max(mat.roughness ?? 0.6, 0.45);
      mat.envMapIntensity = 0.8;
      if (isBodyMesh) {
        mat.clippingPlanes = [bodyClipPlane];
        mat.clipShadows = true;
        mat.side = THREE.DoubleSide;
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? outMats : outMats[0];
  });

  // Ground Tony's boots strictly flush to y = 0.000
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(box.min.y)) {
    root.position.y -= box.min.y;
  }

  const headRestPos = (headBone as THREE.Object3D | null)?.position.clone() ?? new THREE.Vector3();

  const mixer = new THREE.AnimationMixer(root);
  const findClip = (name: string) => THREE.AnimationClip.findByName(gltf.animations, name);

  const idleClip = findClip('idle') ?? gltf.animations[0];
  const checkWristClip = findClip('check_wrist') ?? idleClip;
  const lookAroundClip = findClip('look_around') ?? idleClip;

  const idleAction = mixer.clipAction(idleClip);
  const checkWristAction = mixer.clipAction(checkWristClip);
  const lookAroundAction = mixer.clipAction(lookAroundClip);

  idleAction.play();
  checkWristAction.play();
  lookAroundAction.play();

  const setPoseWeights = (weights: TonyClipWeights) => {
    idleAction.setEffectiveWeight(weights.idle);
    checkWristAction.setEffectiveWeight(weights.checkWrist);
    lookAroundAction.setEffectiveWeight(weights.lookAround);
  };

  /** Deterministic scrubbing: sets exact clip times from sequence clock `t`. */
  const setSequenceTime = (t: number, weights: TonyClipWeights) => {
    idleAction.paused = false;
    checkWristAction.paused = false;
    lookAroundAction.paused = false;

    idleAction.time = t % Math.max(0.01, idleClip.duration);
    checkWristAction.time = Math.max(0, t - 0.6) % Math.max(0.01, checkWristClip.duration);
    lookAroundAction.time = Math.max(0, t - 8.2) % Math.max(0.01, lookAroundClip.duration);

    setPoseWeights(weights);
    mixer.update(0);
  };

  const setVisibilityGates = (
    hideHead: boolean,
    hideHands: boolean,
    helmetTuck: number,
    bodyClipY: number,
  ) => {
    // World plane equation: 0*x + 1*y + 0*z + constant >= 0  =>  y >= bodyClipY
    bodyClipPlane.constant = -bodyClipY;

    if (headMesh) headMesh.visible = !hideHead;
    for (const h of handMeshes) h.visible = !hideHands;

    // Retract, center, and scale Tony's head bone gently inside the helmet cavity ONLY as the helmet closes
    if (headBone) {
      const tuck = Math.max(0, Math.min(1, helmetTuck));
      const hScaleXZ = 1 - tuck * 0.34;
      const hScaleY = 1 - tuck * 0.14;
      headBone.scale.set(hScaleXZ, hScaleY, hScaleXZ);
      headBone.position.set(
        headRestPos.x - tuck * 0.018,
        headRestPos.y + tuck * 0.008,
        headRestPos.z - tuck * 0.058,
      );
    }

    // Hide Tony's streetwear completely once upper chest & collar seal (y > 1.70m)
    if (bodyMesh) {
      bodyMesh.visible = bodyClipY < 1.69;
    }
  };

  const dispose = () => {
    mixer.stopAllAction();
    geometriesToDispose.forEach((g) => g.dispose());
    materialsToDispose.forEach((m) => m.dispose());
  };

  return {
    root,
    mixer,
    headMesh,
    handMeshes,
    bodyMesh,
    setPoseWeights,
    setSequenceTime,
    setVisibilityGates,
    dispose,
  };
}
