// Optimized alternating 2× WebGL Frame Generation controller.
// Decides when a cheap GPU camera+depth reprojection frame can safely replace
// a full scene/shadow/reflection/post render pass without visual pop or HUD warp.

export const FRAME_GEN_DEFAULTS = Object.freeze({
  maxPosDistSq: 14 * 14,
  minQuatDot: 0.85,
  maxFovDelta: 10,
  maxFrameGapSec: 0.12
})

export function createFrameGenState() {
  return {
    enabled: true,
    hasRealFrame: false,
    lastWasGenerated: false,
    lastTime: -1,
    lastMap: '',
    lastInGarage: false,
    lastW: 0,
    lastH: 0,
    lastPos: [0, 0, 0],
    lastQuat: [0, 0, 0, 1],
    lastFov: 56,
    generatedFrames: 0,
    realFrames: 0
  }
}

export function shouldGenerateFrame(state, next, cfg = FRAME_GEN_DEFAULTS) {
  if (!state || !state.enabled) return { generate: false, reason: 'disabled' }
  if (next.isSoftwareGl) return { generate: false, reason: 'software-gl' }
  if (!next.allow) return { generate: false, reason: 'mode-disallowed' }
  if (!state.hasRealFrame) return { generate: false, reason: 'no-real-frame' }
  if (state.lastWasGenerated) return { generate: false, reason: 'cadence-real' }
  if (next.width !== state.lastW || next.height !== state.lastH) {
    return { generate: false, reason: 'resized' }
  }
  if (next.activeMap !== state.lastMap) return { generate: false, reason: 'map-changed' }
  if (!!next.inGarage !== !!state.lastInGarage) return { generate: false, reason: 'garage-changed' }
  if (next.time - state.lastTime > cfg.maxFrameGapSec || next.time < state.lastTime) {
    return { generate: false, reason: 'time-gap' }
  }
  const dx = next.pos[0] - state.lastPos[0]
  const dy = next.pos[1] - state.lastPos[1]
  const dz = next.pos[2] - state.lastPos[2]
  if (dx * dx + dy * dy + dz * dz > cfg.maxPosDistSq) {
    return { generate: false, reason: 'teleport' }
  }
  const dot = Math.abs(
    next.quat[0] * state.lastQuat[0] +
    next.quat[1] * state.lastQuat[1] +
    next.quat[2] * state.lastQuat[2] +
    next.quat[3] * state.lastQuat[3]
  )
  if (dot < cfg.minQuatDot) return { generate: false, reason: 'snap-turn' }
  if (Math.abs(next.fov - state.lastFov) > cfg.maxFovDelta) {
    return { generate: false, reason: 'fov-jump' }
  }
  return { generate: true, reason: 'reproject' }
}

export function recordRealFrame(state, next) {
  state.hasRealFrame = true
  state.lastWasGenerated = false
  state.lastTime = next.time
  state.lastMap = next.activeMap
  state.lastInGarage = !!next.inGarage
  state.lastW = next.width
  state.lastH = next.height
  state.lastPos[0] = next.pos[0]
  state.lastPos[1] = next.pos[1]
  state.lastPos[2] = next.pos[2]
  state.lastQuat[0] = next.quat[0]
  state.lastQuat[1] = next.quat[1]
  state.lastQuat[2] = next.quat[2]
  state.lastQuat[3] = next.quat[3]
  state.lastFov = next.fov
  state.realFrames++
}

export function recordGeneratedFrame(state) {
  state.lastWasGenerated = true
  state.generatedFrames++
}

export function resetFrameGen(state) {
  state.hasRealFrame = false
  state.lastWasGenerated = false
  state.lastTime = -1
}
