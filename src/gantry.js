import * as T from 'three'
import {runway} from './runway.js'

export const GANTRY_CATEGORIES = ['all', 'nano', 'speed', 'heavy', 'stealth']

function hexStr(n, fallback = '#66e8ff') {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback
  return '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6)
}

export function classifySuitCategory(suit) {
  if (!suit) return 'standard'
  if (suit.nano || suit.model51 || suit.rivals || suit.rescueDrones || suit.refocuser) return 'nano'
  if (suit.stealthCamo || /stealth|specter|onyx|eclipse/i.test(`${suit.title || ''} ${suit.spec || ''}`)) return 'stealth'
  if ((suit.damage ?? 1) >= 1.2 || suit.centurion || suit.modularPod || /heavy|ironclad|breaker|bastion|atlas|forge|citadel/i.test(`${suit.title || ''} ${suit.spec || ''}`)) return 'heavy'
  if ((suit.boost ?? 0) >= 98 || (suit.cruise ?? 0) >= 40 || suit.highAltitude || /speed|velocity|interceptor|agile|slipstream|rush|comet/i.test(`${suit.title || ''} ${suit.spec || ''}`)) return 'speed'
  return 'standard'
}

export function filterGantrySuits(suits, query = '', category = 'all') {
  if (!Array.isArray(suits)) return []
  const q = String(query || '').trim().toLowerCase()
  const cat = GANTRY_CATEGORIES.includes(category) ? category : 'all'
  const out = []
  for (let i = 0; i < suits.length; i++) {
    const suit = suits[i]
    if (!suit) continue
    const suitCat = classifySuitCategory(suit)
    if (cat !== 'all' && suitCat !== cat) continue
    if (q) {
      const hay = `${suit.title || ''} ${suit.spec || ''} ${suit.tip || ''}`.toLowerCase()
      if (!hay.includes(q)) continue
    }
    out.push({suit, index: i, category: suitCat})
  }
  return out
}

export function formatSuitStats(suit) {
  const cruise = Number(suit?.cruise) || 30
  const boost = Number(suit?.boost) || 80
  const dmg = Number(suit?.damage) || 1
  const guard = Number(suit?.guard)
  const armorRaw = Number.isFinite(guard) ? Math.max(0.1, 1 - guard) : 0.82
  return {
    speedPct: Math.max(12, Math.min(100, Math.round(((cruise - 20) / 26) * 100))),
    boostPct: Math.max(12, Math.min(100, Math.round(((boost - 62) / 48) * 100))),
    powerPct: Math.max(12, Math.min(100, Math.round(((dmg - 0.65) / 0.95) * 100))),
    armorPct: Math.max(12, Math.min(100, Math.round(((armorRaw - 0.65) / 0.30) * 100)))
  }
}

const STYLE_ID = 'stark-gantry-switcher-styles'

function ensureSwitcherStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = `
.sg-prompt{
  position:fixed;left:50%;bottom:26px;transform:translateX(-50%);
  z-index:48;display:none;align-items:center;gap:12px;
  padding:9px 14px;border-radius:6px;
  background:rgba(7,14,26,.93);
  border:1px solid rgba(102,232,255,.52);
  box-shadow:0 10px 28px rgba(0,0,0,.55);
  color:#e8f6ff;font:600 12px/1.2 'JetBrains Mono',ui-monospace,monospace;
  letter-spacing:.04em;white-space:nowrap;
}
.sg-prompt.is-open{display:flex}
.sg-prompt-btn{
  appearance:none;cursor:pointer;
  padding:6px 11px;border-radius:4px;
  background:#123850;border:1px solid #66e8ff;
  color:#e8fbff;font:700 11px/1 ui-sans-serif,system-ui,sans-serif;
  letter-spacing:.06em;text-transform:uppercase;
}
.sg-prompt-btn:hover{background:#1b5273;border-color:#9cf2ff}
.sg-prompt-meta{color:#9fd4ea;font-size:11px;font-weight:600}
.sg-prompt-swatch{width:12px;height:12px;border-radius:2px;border:1px solid rgba(255,255,255,.45);flex:none}
.sg-drawer{
  position:fixed;top:22px;right:20px;bottom:22px;
  width:min(392px,92vw);z-index:62;
  display:none;flex-direction:column;
  background:rgba(7,13,24,.94);
  border:1px solid rgba(102,232,255,.42);
  border-radius:8px;
  box-shadow:0 18px 50px rgba(0,0,0,.68);
  color:#eaf6ff;font-family:'JetBrains Mono',ui-monospace,monospace;
  overflow:hidden;
}
.sg-drawer.is-open{display:flex}
.sg-head{
  padding:14px 16px 12px;
  border-bottom:1px solid rgba(102,232,255,.22);
  background:linear-gradient(180deg,rgba(18,43,68,.92),rgba(9,19,34,.92));
}
.sg-head-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.sg-kicker{font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#66e8ff}
.sg-title{font-size:17px;font-weight:800;letter-spacing:.02em;color:#f4fbff;margin-top:2px}
.sg-close{
  appearance:none;cursor:pointer;
  padding:6px 10px;border-radius:4px;
  background:rgba(255,255,255,.06);border:1px solid rgba(102,232,255,.32);
  color:#d9f4ff;font:700 11px/1 ui-sans-serif,system-ui,sans-serif;
  letter-spacing:.05em;text-transform:uppercase;
}
.sg-close:hover{background:rgba(102,232,255,.18);border-color:#66e8ff}
.sg-vitals{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.sg-vital-lbl{display:flex;justify-content:space-between;font-size:10px;font-weight:700;letter-spacing:.08em;color:#a8cee2;margin-bottom:4px;text-transform:uppercase}
.sg-track{height:5px;border-radius:2px;background:rgba(255,255,255,.11);overflow:hidden}
.sg-fill-hp{height:100%;background:linear-gradient(90deg,#30c9ff,#7ef2ff)}
.sg-fill-pwr{height:100%;background:linear-gradient(90deg,#d89c2e,#ffe07c)}
.sg-controls{padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:8px}
.sg-search{
  width:100%;box-sizing:border-box;padding:8px 11px;border-radius:4px;
  background:rgba(4,9,18,.95);border:1px solid rgba(102,232,255,.28);
  color:#f0faff;font:500 13px/1.2 ui-sans-serif,system-ui,sans-serif;outline:none;
}
.sg-search:focus{border-color:#66e8ff}
.sg-tabs{display:flex;flex-wrap:wrap;gap:5px}
.sg-tab{
  appearance:none;cursor:pointer;
  padding:5px 9px;border-radius:4px;
  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.14);
  color:#b6d2e2;font:700 10px/1 ui-sans-serif,system-ui,sans-serif;
  letter-spacing:.07em;text-transform:uppercase;
}
.sg-tab:hover{border-color:rgba(102,232,255,.45);color:#fff}
.sg-tab.is-active{background:#123c58;border-color:#66e8ff;color:#e8fbff}
.sg-list{
  flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:7px;
  scrollbar-width:thin;scrollbar-color:rgba(102,232,255,.35) transparent;
}
.sg-card{
  appearance:none;text-align:left;width:100%;cursor:pointer;
  display:flex;gap:11px;align-items:center;
  padding:9px 10px;border-radius:5px;
  background:rgba(14,25,42,.88);
  border:1px solid rgba(255,255,255,.1);
  color:#edf7ff;
  transition:border-color .12s ease,background-color .12s ease;
}
.sg-card:hover{background:rgba(22,42,68,.95);border-color:rgba(102,232,255,.55)}
.sg-card.is-equipped{
  background:rgba(22,48,66,.96);
  border-color:#ffc85a;
  box-shadow:inset 3px 0 0 #ffc85a;
}
.sg-swatch{
  width:34px;height:38px;border-radius:4px;flex:none;
  border:1px solid rgba(255,255,255,.28);position:relative;overflow:hidden;
}
.sg-swatch-core{
  position:absolute;left:50%;top:50%;width:12px;height:12px;
  border-radius:50%;transform:translate(-50%,-50%);
  border:2px solid rgba(255,255,255,.72);
}
.sg-card-body{flex:1;min-width:0}
.sg-card-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
.sg-name{font-size:13px;font-weight:750;color:#f5fbff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sg-badge{
  font-size:9px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;
  padding:2px 5px;border-radius:3px;background:#ffc85a;color:#111722;flex:none;
}
.sg-cat{
  font-size:9px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;
  color:#79b9d6;flex:none;
}
.sg-spec{font-size:11px;color:#9cb8ca;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sg-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}
.sg-stat-lbl{display:flex;justify-content:space-between;font-size:9px;font-weight:700;color:#8cb0c7;letter-spacing:.05em;margin-bottom:2px}
.sg-bar{height:3px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden}
.sg-bar > i{display:block;height:100%}
.sg-empty{padding:24px 10px;text-align:center;color:#95b3c6;font-size:12px}
.sg-foot{
  padding:8px 14px;border-top:1px solid rgba(255,255,255,.08);
  background:rgba(5,10,19,.95);
  color:#8fb2c7;font-size:10px;font-weight:600;letter-spacing:.04em;
  display:flex;justify-content:space-between;gap:8px;
}
`
  document.head.appendChild(style)
}

// Mechanical Stark Auto-Repair & Interactive Suit Switcher Gantry mounted on
// Stark/Aegis Tower's open rear apron (behind the runway launch point so
// runway takeoff stays completely clear).
// Landing on the pad repairs Armor HP, recharges Boost, enables instant ← / →
// hot-swap, and lets players press [G] (or click the prompt) to open the full
// Stark Gantry Suit Switcher with search, categories, stats, and live equip.
export function createGantry(scene, {suits, finishes, padPos, isInterior = false, omitArms = isInterior, isBusy, checkIntact, heal, recharge, getPower, getHp, getSuit, onSwap, onReleaseLock, onClose, notify, sound, fx} = {}) {
  const padX = padPos ? padPos.x : runway.x
  const padY = padPos ? padPos.y : runway.top + 0.185
  const padZ = padPos ? padPos.z : 184.5
  const root = new T.Group()
  root.name = isInterior ? 'Stark Garage Suit Gantry' : 'Stark Tower Service Gantry'
  root.position.set(padX, padY, padZ)
  scene.add(root)

  const steel = new T.MeshStandardMaterial({color: 0x1e2938, metalness: 0.84, roughness: 0.28})
  const gold = new T.MeshStandardMaterial({color: 0xe4b352, metalness: 0.88, roughness: 0.22})
  const cyan = new T.MeshStandardMaterial({color: 0x66e8ff, emissive: 0x1994c2, emissiveIntensity: 1.8, metalness: 0.25, roughness: 0.2})
  const warm = new T.MeshStandardMaterial({color: 0xffc766, emissive: 0xb86b14, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.2})

  const base = new T.Mesh(new T.CylinderGeometry(3.85, 4.15, 0.12, 32), steel)
  base.position.y = 0.06; base.receiveShadow = true; base.updateMatrix(); base.matrixAutoUpdate = false; root.add(base)

  const outerRing = new T.Mesh(new T.TorusGeometry(3.55, 0.055, 8, 40), cyan)
  outerRing.rotation.x = Math.PI / 2; outerRing.position.y = 0.13; outerRing.updateMatrix(); outerRing.matrixAutoUpdate = false; root.add(outerRing)
  const innerRing = new T.Mesh(new T.TorusGeometry(2.15, 0.04, 8, 32), gold)
  innerRing.rotation.x = Math.PI / 2; innerRing.position.y = 0.135; innerRing.updateMatrix(); innerRing.matrixAutoUpdate = false; root.add(innerRing)

  const scanRing = new T.Mesh(new T.TorusGeometry(1.45, 0.032, 8, 32), cyan)
  scanRing.rotation.x = Math.PI / 2; scanRing.visible = false; root.add(scanRing)

  // Subtle vertical holo-beacon (exterior only; indoors the grated pit core & halo illuminate it cleanly)
  const beaconMat = new T.MeshBasicMaterial({
    color: 0x4ad8ff, transparent: true, opacity: isInterior ? 0.05 : 0.11,
    side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending
  })
  const beacon = new T.Mesh(new T.CylinderGeometry(2.35, 3.35, isInterior ? 4.2 : 9.5, 24, 1, true), beaconMat)
  beacon.position.y = isInterior ? 2.2 : 4.9; beacon.updateMatrix(); beacon.matrixAutoUpdate = false; root.add(beacon)

  const haloRing = new T.Mesh(new T.TorusGeometry(2.55, 0.038, 6, 36), gold)
  haloRing.rotation.x = Math.PI / 2; haloRing.position.y = 2.9; root.add(haloRing)

  const arms = []
  if (!omitArms) {
    for (let i = 0; i < 4; i++) {
      const angle = Math.PI / 4 + i * Math.PI / 2
      const post = new T.Group()
      post.position.set(Math.sin(angle) * 3.45, 0.12, Math.cos(angle) * 3.45)
      post.rotation.y = angle + Math.PI
      post.updateMatrix(); post.matrixAutoUpdate = false
      const baseBox = new T.Mesh(new T.BoxGeometry(0.36, 0.28, 0.42), steel)
      baseBox.position.y = 0.14; baseBox.updateMatrix(); baseBox.matrixAutoUpdate = false; post.add(baseBox)
      const lower = new T.Group(); lower.position.y = 0.26; post.add(lower)
      const strut = new T.Mesh(new T.BoxGeometry(0.16, 1.45, 0.18), steel)
      strut.position.y = 0.72; strut.castShadow = true; strut.updateMatrix(); strut.matrixAutoUpdate = false; lower.add(strut)
      const trim = new T.Mesh(new T.BoxGeometry(0.18, 0.22, 0.2), gold)
      trim.position.y = 1.35; trim.updateMatrix(); trim.matrixAutoUpdate = false; lower.add(trim)
      const upper = new T.Group(); upper.position.y = 1.42; lower.add(upper)
      const boom = new T.Mesh(new T.BoxGeometry(0.12, 0.12, 1.15), steel)
      boom.position.z = 0.52; boom.updateMatrix(); boom.matrixAutoUpdate = false; upper.add(boom)
      const head = new T.Mesh(new T.CylinderGeometry(0.075, 0.095, 0.16, 10), cyan)
      head.rotation.x = Math.PI / 2; head.position.z = 1.1; head.updateMatrix(); head.matrixAutoUpdate = false; upper.add(head)
      root.add(post)
      arms.push({post, lower, upper, head})
    }
  }

  let occupied = false, deploy = 0, sparkTimer = 0, intactTimer = 0, intact = true, announced = false
  let switcherOpen = false, searchQuery = '', activeCategory = 'all', lastRenderedSuit = -1, lastVitalTick = 0
  const sparkPos = new T.Vector3()

  // Lazy DOM overlay refs
  let ui = null

  function getPaletteColors(idx) {
    const pal = finishes?.[idx]
    return {
      primary: hexStr(pal?.[2], '#8e1b24'),
      edge: hexStr(pal?.[3], '#d8b45c'),
      core: hexStr(pal?.[7], '#66e8ff')
    }
  }

  function renderSuitList() {
    if (!ui) return
    const current = getSuit ? getSuit() : 0
    lastRenderedSuit = current
    const filtered = filterGantrySuits(suits, searchQuery, activeCategory)
    ui.list.textContent = ''
    if (!filtered.length) {
      const empty = document.createElement('div')
      empty.className = 'sg-empty'
      empty.textContent = 'No suits match your filter.'
      ui.list.appendChild(empty)
      return
    }
    const frag = document.createDocumentFragment()
    for (const item of filtered) {
      const {suit: s, index, category} = item
      const isEquipped = index === current
      const colors = getPaletteColors(index)
      const st = formatSuitStats(s)

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = isEquipped ? 'sg-card is-equipped' : 'sg-card'
      btn.dataset.suitIndex = String(index)
      btn.onclick = () => {
        swapTo(index)
        renderSuitList()
      }

      const sw = document.createElement('div')
      sw.className = 'sg-swatch'
      sw.style.background = `linear-gradient(135deg, ${colors.primary} 0%, ${colors.primary} 62%, ${colors.edge} 100%)`
      const core = document.createElement('div')
      core.className = 'sg-swatch-core'
      core.style.background = colors.core
      sw.appendChild(core)

      const body = document.createElement('div')
      body.className = 'sg-card-body'
      const top = document.createElement('div')
      top.className = 'sg-card-top'
      const name = document.createElement('span')
      name.className = 'sg-name'
      name.textContent = s.title || `Suit ${index + 1}`
      top.appendChild(name)

      const tag = document.createElement('span')
      if (isEquipped) {
        tag.className = 'sg-badge'
        tag.textContent = 'Equipped'
      } else {
        tag.className = 'sg-cat'
        tag.textContent = category
      }
      top.appendChild(tag)

      const spec = document.createElement('div')
      spec.className = 'sg-spec'
      spec.textContent = s.spec || 'Stark Armor'

      const statsRow = document.createElement('div')
      statsRow.className = 'sg-stats'
      for (const [lbl, pct, col] of [
        ['SPD', st.speedPct, '#66e8ff'],
        ['PWR', st.powerPct, '#ffc85a'],
        ['ARM', st.armorPct, '#74e8a6']
      ]) {
        const box = document.createElement('div')
        const sl = document.createElement('div')
        sl.className = 'sg-stat-lbl'
        const lt = document.createElement('span'); lt.textContent = lbl
        const lv = document.createElement('span'); lv.textContent = String(pct)
        sl.appendChild(lt); sl.appendChild(lv)
        const bar = document.createElement('div'); bar.className = 'sg-bar'
        const fill = document.createElement('i'); fill.style.width = `${pct}%`; fill.style.background = col
        bar.appendChild(fill)
        box.appendChild(sl); box.appendChild(bar)
        statsRow.appendChild(box)
      }

      body.appendChild(top)
      body.appendChild(spec)
      body.appendChild(statsRow)
      btn.appendChild(sw)
      btn.appendChild(body)
      frag.appendChild(btn)
    }
    ui.list.appendChild(frag)
    const activeEl = ui.list.querySelector('.is-equipped')
    activeEl?.scrollIntoView?.({block: 'nearest'})
  }

  function updateVitalsUI(hp, pwr) {
    if (!ui) return
    const hpPct = Math.max(0, Math.min(100, Math.round(hp)))
    const pwrPct = Math.max(0, Math.min(100, Math.round(pwr * 100)))
    ui.hpVal.textContent = `${hpPct}%`
    ui.hpFill.style.width = `${hpPct}%`
    ui.pwrVal.textContent = `${pwrPct}%`
    ui.pwrFill.style.width = `${pwrPct}%`

    const cur = getSuit ? getSuit() : 0
    const col = getPaletteColors(cur)
    ui.promptSwatch.style.background = col.primary
    ui.promptSwatch.style.boxShadow = `inset 0 0 0 2px ${col.core}`
    ui.promptSuit.textContent = suits?.[cur]?.title || 'Suit'
    ui.promptMeta.textContent = hpPct < 100 ? `Repair ${hpPct}%` : `Ready ${pwrPct}%`
    if (switcherOpen && cur !== lastRenderedSuit) {
      renderSuitList()
    }
  }

  function ensureUI() {
    if (ui || typeof document === 'undefined') return ui
    ensureSwitcherStyles()

    const prompt = document.createElement('div')
    prompt.className = 'sg-prompt'
    prompt.dataset.gantryPrompt = '1'
    const promptSwatch = document.createElement('span')
    promptSwatch.className = 'sg-prompt-swatch'
    const promptSuit = document.createElement('span')
    const promptMeta = document.createElement('span')
    promptMeta.className = 'sg-prompt-meta'
    const promptBtn = document.createElement('button')
    promptBtn.type = 'button'
    promptBtn.className = 'sg-prompt-btn'
    promptBtn.textContent = '[G] Suit Switcher'
    promptBtn.onclick = () => openSwitcher()
    prompt.append(promptSwatch, promptSuit, promptMeta, promptBtn)

    const drawer = document.createElement('aside')
    drawer.className = 'sg-drawer'
    drawer.dataset.gantrySwitcher = '1'
    drawer.setAttribute('aria-label', 'Stark Gantry Suit Switcher')

    const head = document.createElement('div')
    head.className = 'sg-head'
    const headRow = document.createElement('div')
    headRow.className = 'sg-head-row'
    const titleWrap = document.createElement('div')
    const kicker = document.createElement('div')
    kicker.className = 'sg-kicker'
    kicker.textContent = 'Stark Tower · Service Bay'
    const title = document.createElement('div')
    title.className = 'sg-title'
    title.textContent = 'Suit Switcher'
    titleWrap.append(kicker, title)
    const closeBtn = document.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = 'sg-close'
    closeBtn.textContent = 'Close [Esc]'
    closeBtn.onclick = () => closeSwitcher()
    headRow.append(titleWrap, closeBtn)

    const vitals = document.createElement('div')
    vitals.className = 'sg-vitals'
    const mkVital = (label, fillCls) => {
      const box = document.createElement('div')
      const row = document.createElement('div')
      row.className = 'sg-vital-lbl'
      const l = document.createElement('span'); l.textContent = label
      const val = document.createElement('span'); val.textContent = '100%'
      row.append(l, val)
      const track = document.createElement('div'); track.className = 'sg-track'
      const fill = document.createElement('div'); fill.className = fillCls; fill.style.width = '100%'
      track.appendChild(fill)
      box.append(row, track)
      return {box, val, fill}
    }
    const hpV = mkVital('Armor', 'sg-fill-hp')
    const pwrV = mkVital('Boost', 'sg-fill-pwr')
    vitals.append(hpV.box, pwrV.box)
    head.append(headRow, vitals)

    const controls = document.createElement('div')
    controls.className = 'sg-controls'
    const search = document.createElement('input')
    search.type = 'search'
    search.className = 'sg-search'
    search.placeholder = `Search ${suits?.length || 0} armors...`
    search.setAttribute('aria-label', 'Search armors')
    search.oninput = () => {
      searchQuery = search.value
      renderSuitList()
    }
    search.onkeydown = e => {
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation()
        closeSwitcher()
      }
    }
    const tabs = document.createElement('div')
    tabs.className = 'sg-tabs'
    const tabButtons = []
    for (const cat of GANTRY_CATEGORIES) {
      const tb = document.createElement('button')
      tb.type = 'button'
      tb.className = cat === activeCategory ? 'sg-tab is-active' : 'sg-tab'
      tb.textContent = cat
      tb.onclick = () => {
        activeCategory = cat
        for (const b of tabButtons) b.classList.toggle('is-active', b.dataset.cat === cat)
        renderSuitList()
      }
      tb.dataset.cat = cat
      tabButtons.push(tb)
      tabs.appendChild(tb)
    }
    controls.append(search, tabs)

    const list = document.createElement('div')
    list.className = 'sg-list'

    const foot = document.createElement('div')
    foot.className = 'sg-foot'
    const f1 = document.createElement('span'); f1.textContent = 'Click a suit to equip'
    const f2 = document.createElement('span'); f2.textContent = '[G] / [Esc] Close'
    foot.append(f1, f2)

    drawer.append(head, controls, list, foot)
    document.body.append(prompt, drawer)

    ui = {
      prompt, promptSwatch, promptSuit, promptMeta,
      drawer, search, list, tabs: tabButtons,
      hpVal: hpV.val, hpFill: hpV.fill,
      pwrVal: pwrV.val, pwrFill: pwrV.fill
    }
    return ui
  }

  function syncOverlayVisibility() {
    if (!ui) return
    const busy = !!isBusy?.()
    ui.prompt.classList.toggle('is-open', !busy && occupied && !switcherOpen)
    ui.drawer.classList.toggle('is-open', !busy && occupied && switcherOpen)
  }

  function openSwitcher() {
    if (!occupied || !intact || isBusy?.()) return false
    switcherOpen = true
    const panel = ensureUI()
    if (panel) {
      renderSuitList()
      updateVitalsUI(getHp ? getHp() : 100, getPower ? getPower() : 1)
      syncOverlayVisibility()
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        onReleaseLock?.()
        document.exitPointerLock?.()
      }
    }
    sound?.click?.()
    return true
  }

  function closeSwitcher(reclaimLock = true) {
    if (!switcherOpen) return false
    switcherOpen = false
    if (ui?.search && typeof document !== 'undefined' && document.activeElement === ui.search) {
      ui.search.blur()
    }
    syncOverlayVisibility()
    if (reclaimLock) onClose?.()
    return true
  }

  function toggleSwitcher() {
    return switcherOpen ? closeSwitcher() : openSwitcher()
  }

  function atPad(pos, flying, landed) {
    if (!intact || flying || !landed) return false
    const dx = pos.x - padX, dz = pos.z - padZ, dy = Math.abs(pos.y - padY)
    const radius = isInterior ? 4.45 : 4.1
    return dx * dx + dz * dz <= radius * radius && dy < 1.9
  }

  function update(dt, time, pos, flying, landed) {
    intactTimer -= dt
    if (intactTimer <= 0) {
      intactTimer = 0.8
      intact = checkIntact ? !!checkIntact() : true
      root.visible = intact
    }
    if (!intact) {
      occupied = false
      if (switcherOpen) closeSwitcher()
      syncOverlayVisibility()
      return false
    }

    const inside = atPad(pos, flying, landed)
    if (inside && !occupied) {
      occupied = true; announced = false
      sound?.click?.()
      ensureUI()
      syncOverlayVisibility()
    } else if (!inside && occupied) {
      occupied = false; announced = false
      if (switcherOpen) switcherOpen = false
      syncOverlayVisibility()
    }

    deploy += (+(occupied ? 1 : 0) - deploy) * (1 - Math.exp(-dt * 7.5))
    outerRing.material = occupied ? warm : cyan
    beaconMat.color.setHex(occupied ? 0xffc766 : 0x4ad8ff)
    const baseOp = isInterior ? 0.045 : 0.09
    beaconMat.opacity = occupied ? (isInterior ? 0.06 : 0.08) + 0.025 * Math.sin(time * 3.2) : baseOp + 0.02 * Math.sin(time * 1.6)
    haloRing.rotation.z = time * (occupied ? 1.15 : 0.42)
    haloRing.position.y = (occupied ? 2.55 : 2.95) + 0.14 * Math.sin(time * 2.1)

    for (let i = 0; i < arms.length; i++) {
      const a = arms[i]
      a.lower.rotation.x = -0.48 * (1 - deploy) + 0.12 * deploy
      a.upper.rotation.x = 0.78 * (1 - deploy) + (0.18 + 0.08 * Math.sin(time * 3.2 + i)) * deploy
    }

    const busy = !!isBusy?.()
    if (ui) syncOverlayVisibility()

    beacon.visible = !busy
    scanRing.visible = !busy && deploy > 0.08
    if (scanRing.visible) {
      const sweep = 0.5 + 0.5 * Math.sin(time * 3.4)
      scanRing.position.y = 0.24 + sweep * 1.65 * deploy
      scanRing.scale.setScalar(0.72 + 0.34 * deploy)
    }

    if (occupied && !busy) {
      const healed = heal ? heal(32 * dt) : 0
      recharge?.(0.9 * dt)
      const hp = getHp ? getHp() : 100, pwr = getPower ? getPower() : 1
      const repairing = healed > 0.001 || pwr < 0.995
      sparkTimer -= dt
      if (repairing && sparkTimer <= 0) {
        sparkTimer = 0.16
        const a = time * 4.5
        sparkPos.set(padX + Math.cos(a) * 1.1, padY + 0.9 + 0.4 * Math.sin(time * 6), padZ + Math.sin(a) * 1.1)
        fx?.flash?.(sparkPos, 0x7beeff, 1.35, 0.08)
      }
      if (time - lastVitalTick > 0.12 || time < lastVitalTick) {
        lastVitalTick = time
        updateVitalsUI(hp, pwr)
      }
      const suitIdx = getSuit ? getSuit() : 0
      const title = suits?.[suitIdx]?.title || 'Suit'
      if (!switcherOpen && (!announced || repairing)) {
        announced = true
        const stateText = hp < 99.5 ? `Repairing armor ${Math.ceil(hp)}%` : 'Systems 100%'
        notify?.(`Stark Gantry · ${title} · ${stateText} · [G] Suit Switcher`, 0.45)
      }
    }
    return occupied
  }

  function swapTo(index) {
    if (!occupied || !suits?.length || isBusy?.()) return false
    const len = suits.length
    const next = ((Math.trunc(Number(index) || 0) % len) + len) % len
    const cinematicHandled = onSwap?.(next)
    if (cinematicHandled === true) {
      if (switcherOpen) closeSwitcher(false)
      else syncOverlayVisibility()
      return true
    }
    sparkPos.set(padX, padY + 1.1, padZ)
    fx?.flash?.(sparkPos, 0xffcf6e, 2.4, 0.14)
    fx?.wave?.(sparkPos, 4.2)
    sound?.latch?.(Math.abs(next) % 4)
    notify?.(`Stark Gantry   /   Equipped ${suits[next].title}`, 1.35)
    if (ui) updateVitalsUI(getHp ? getHp() : 100, getPower ? getPower() : 1)
    return true
  }

  function swap(delta) {
    if (!occupied || !suits?.length || isBusy?.()) return false
    const cur = getSuit ? getSuit() : 0
    return swapTo(cur + delta)
  }

  return {
    root, update, swap, swapTo,
    openSwitcher, closeSwitcher, toggleSwitcher,
    position: new T.Vector3(padX, padY, padZ),
    get occupied() { return occupied },
    get intact() { return intact },
    get isSwitcherOpen() { return switcherOpen }
  }
}
