import * as T from 'three'

// Fused Stark Tower Launch Hangar & Garage configuration (y = 146m, dry-land block x=52, z=144).
// The separate underground B1 Garage & its duplicate launch tunnel have been retired;
// the Suit-Up Gantry, Hall of Armor, workshop stations, supercar showcase, and sole
// Launch Pad runway now live together directly behind Stark Tower's south diamond shutter door.
export const STARK_GARAGE = {
  x: 52,
  y: 146,
  z: 144,
  halfW: 31,
  halfD: 31,
  ceilingH: 20.4,
  fusedWithHangar: true,
  hasGarageLaunchPad: false,
  gantryLocalX: 0,
  gantryLocalZ: -21.5,
  elevatorLocalX: -22.5,
  elevatorLocalZ: -24.0
}

// World position of the circular Suit-Up Gantry dais inside the fused Launch Hangar & Garage.
// Placed at y = 146.08 so deckOffsetY (0.16) aligns flush onto the 0.24m turntable top (146.24).
export const STARK_GARAGE_GANTRY_POS = {
  x: STARK_GARAGE.x + STARK_GARAGE.gantryLocalX,
  y: STARK_GARAGE.y + 0.08,
  z: STARK_GARAGE.z + STARK_GARAGE.gantryLocalZ
}

// 3-floor Stark Tower Glass Elevator roster (separate underground B1 Garage floor removed).
export const STARK_TOWER_FLOORS = [
  {id: 'penthouse', code: 'PH', label: 'Penthouse Deck', meta: '188 m · Balcony launch, lab & bar'},
  {id: 'hangar', code: 'HG', label: 'Launch Hangar & Garage', meta: '146 m · Suit gantry, Hall of Armor, forge, supercars & sole launch pad'},
  {id: 'lobby', code: 'L', label: 'Plaza Lobby', meta: 'Ground · Manhattan dry-land plaza access'}
]

// Interactive stations inside the fused Launch Hangar & Garage (local to Stark Tower center 52, 144).
export const STARK_GARAGE_STATIONS = [
  {id: 'elevator', x: STARK_GARAGE.elevatorLocalX, z: STARK_GARAGE.elevatorLocalZ, r: 4.8, prompt: '[G] Stark Elevator · Choose Floor (PH / HG / L)'},
  {id: 'forge', x: -16.8, z: -4.5, r: 5.2, prompt: '[G] Suit Forge Holo-Desk · Craft & Tune Armor'},
  {id: 'tech', x: -17.5, z: 10.5, r: 4.6, prompt: '[G] Stark Tech Terminal · Upgrade Systems'},
  {id: 'bench', x: 14.5, z: -17.5, r: 4.8, prompt: '[G] Diagnostic Rig · Full Repair & Overcharge'},
  {id: 'hall', x: 23.0, z: -1.0, r: 7.0, prompt: '[G] Hall of Armor · Enter Showcase Gallery'},
  {id: 'cars', x: 17.0, z: 20.5, r: 5.6, prompt: '[G] Supercar Bay · Test-Drive on Grand Prix Circuit'},
  {id: 'launch', x: 0, z: 12.0, r: 6.8, prompt: '[W + SHIFT] Launch Pad Runway · Catapult Out to Manhattan ([G] Launch Now)'}
]

// Default 7 iconic armor indices shown inside the glowing Hall of Armor bays
export const HALL_DISPLAY_SUITS = [0, 27, 30, 31, 33, 34, 35]

export function findGarageStation(localX, localZ) {
  let best = null
  let bestDistSq = Infinity
  for (const st of STARK_GARAGE_STATIONS) {
    const dx = localX - st.x
    const dz = localZ - st.z
    const d2 = dx * dx + dz * dz
    if (d2 <= st.r * st.r && d2 < bestDistSq) {
      best = st
      bestDistSq = d2
    }
  }
  return best
}

/**
 * Lightweight Stark Tower Glass Elevator controller & compatibility adapter.
 * All 3D garage architecture (gantry dais, 7-bay Hall of Armor, Suit Forge, Diagnostic Rig,
 * Stark Tech Terminal, Supercar Bay, Dum-E, and sole Launch Pad runway) now lives directly
 * inside Stark Tower's fused Launch Hangar at y = 146m.
 */
export function createStarkGarage(scene) {
  const root = new T.Group()
  root.name = 'StarkTowerFusedGarageController'
  root.visible = false
  if (scene) scene.add(root)

  let elevUI = null
  let elevOpen = false
  let elevCallback = null
  let elevCloseCallback = null
  let elevBusyUntil = 0

  function ensureElevatorUI() {
    if (typeof document === 'undefined') return null
    if (elevUI) return elevUI
    if (!document.getElementById('stark-elevator-styles')) {
      const st = document.createElement('style')
      st.id = 'stark-elevator-styles'
      st.textContent = `
.se-modal{
  position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);
  z-index:80;display:none;flex-direction:column;gap:10px;
  width:min(380px,92vw);padding:18px 20px;border-radius:4px;
  background:rgba(6,13,24,.96);border:1.5px solid rgba(56,236,255,.58);
  box-shadow:0 22px 60px rgba(0,0,0,.78);
  color:#ecfbff;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;
}
.se-modal.is-open{display:flex}
.se-kicker{font:700 10px/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:#62efff}
.se-title{font-size:17px;font-weight:800;letter-spacing:.03em;margin-bottom:2px}
.se-btn{
  appearance:none;cursor:pointer;display:flex;align-items:center;gap:12px;text-align:left;
  padding:11px 12px;border-radius:3px;
  background:rgba(16,32,52,.88);border:1px solid rgba(102,232,255,.32);color:#ecfbff;
  transition:background .12s,border-color .12s;
}
.se-btn:hover{background:rgba(28,62,92,.96);border-color:#62efff}
.se-btn.is-current{border-color:#ffd26a;background:rgba(26,52,72,.94)}
.se-code{
  width:38px;height:38px;border-radius:2px;flex:none;
  display:grid;place-items:center;font:800 13px/1 'JetBrains Mono',ui-monospace,monospace;
  background:#0a3556;border:1.5px solid #38ecff;color:#ecfbff;
}
.se-btn.is-current .se-code{background:#4d3812;border-color:#ffd26a;color:#ffe7a6}
.se-name{font-size:13px;font-weight:800}
.se-meta{font-size:10.5px;color:#9fdbf0;margin-top:2px}
.se-close{
  appearance:none;cursor:pointer;margin-top:2px;padding:9px;border-radius:2px;
  background:rgba(56,236,255,.14);border:1px solid rgba(92,240,255,.52);
  color:#ecfbff;font:700 11px/1 'JetBrains Mono',ui-monospace,monospace;
  letter-spacing:.1em;text-transform:uppercase;
}
.se-close:hover{background:rgba(56,236,255,.3);border-color:#8bf8ff}
`
      document.head.appendChild(st)
    }
    const modal = document.createElement('div')
    modal.className = 'se-modal'
    modal.dataset.starkElevator = '1'
    modal.addEventListener('pointerdown', e => e.stopPropagation())
    modal.addEventListener('mousedown', e => e.stopPropagation())
    modal.addEventListener('click', e => e.stopPropagation())
    modal.addEventListener('wheel', e => e.stopPropagation(), {passive: true})
    const kicker = document.createElement('div'); kicker.className = 'se-kicker'; kicker.textContent = 'Stark Tower · Glass Elevator'
    const title = document.createElement('div'); title.className = 'se-title'; title.textContent = 'Select Floor'
    modal.append(kicker, title)
    const buttons = {}
    STARK_TOWER_FLOORS.forEach((f, idx) => {
      const btn = document.createElement('button')
      btn.type = 'button'; btn.className = 'se-btn'; btn.dataset.floor = f.id
      const code = document.createElement('span'); code.className = 'se-code'; code.textContent = f.code
      const wrap = document.createElement('div')
      const name = document.createElement('div'); name.className = 'se-name'; name.textContent = `${idx + 1}. ${f.label}`
      const meta = document.createElement('div'); meta.className = 'se-meta'; meta.textContent = f.meta
      wrap.append(name, meta)
      btn.append(code, wrap)
      btn.onclick = e => {
        e.stopPropagation()
        if (Date.now() < elevBusyUntil) return
        elevBusyUntil = Date.now() + 260
        const cb = elevCallback
        closeElevator(false)
        cb?.(f.id)
      }
      buttons[f.id] = btn
      modal.appendChild(btn)
    })
    const close = document.createElement('button')
    close.type = 'button'; close.className = 'se-close'; close.textContent = 'Cancel [Esc]'
    close.onclick = e => {
      e.stopPropagation()
      closeElevator(true)
    }
    modal.appendChild(close)
    document.body.appendChild(modal)
    elevUI = {modal, buttons}
    return elevUI
  }

  function openElevator(currentFloor, onSelect, {onReleaseLock, onClose} = {}) {
    if (Date.now() < elevBusyUntil) return false
    elevBusyUntil = 0
    elevCallback = typeof onSelect === 'function' ? onSelect : null
    elevCloseCallback = onClose || null
    elevOpen = true
    onReleaseLock?.()
    const panel = ensureElevatorUI()
    if (panel) {
      const normalized = currentFloor === 'garage' ? 'hangar' : currentFloor
      for (const f of STARK_TOWER_FLOORS) {
        panel.buttons[f.id]?.classList.toggle('is-current', f.id === normalized)
      }
      panel.modal.classList.add('is-open')
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.()
      }
    }
    return true
  }

  function closeElevator(reclaimLock = false) {
    if (!elevOpen) return
    elevOpen = false
    elevCallback = null
    elevUI?.modal?.classList.remove('is-open')
    const cb = elevCloseCallback
    elevCloseCallback = null
    elevBusyUntil = Date.now() + 180
    if (reclaimLock) cb?.()
  }

  return {
    root,
    update() { return false },
    separate() { return false },
    groundAt() { return null },
    isInside() { return false },
    atExitBay() { return false },
    populateArmors() { return 0 },
    stepPopulateArmors() { return 0 },
    prompt() { return null },
    interact() { return false },
    openElevator,
    closeElevator,
    get realArmorsLoaded() { return true },
    get armorPodCount() { return HALL_DISPLAY_SUITS.length },
    get isElevatorOpen() { return elevOpen },
    get spawnPos() { return new T.Vector3(STARK_GARAGE.x, STARK_GARAGE.y + 0.19, STARK_GARAGE.z - 11.5) },
    get gantryPos() { return new T.Vector3(STARK_GARAGE_GANTRY_POS.x, STARK_GARAGE_GANTRY_POS.y, STARK_GARAGE_GANTRY_POS.z) }
  }
}
