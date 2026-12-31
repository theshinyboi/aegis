// Stark Tower Penthouse Arcade Minigames
// Pure decoupled logic for STARK TETRIS (10x20) & ARC BREAKER (Brick Breaker)
// plus lightweight Canvas2D + accessible DOM modal controller.

export const TETRIS_COLS = 10
export const TETRIS_ROWS = 20

export const TETROMINOES = {
  I: { color: '#38ecff', glow: '#9ff8ff', cells: [[0,1],[1,1],[2,1],[3,1]] },
  O: { color: '#ffca4a', glow: '#fff0a8', cells: [[1,0],[2,0],[1,1],[2,1]] },
  T: { color: '#b478ff', glow: '#e0c4ff', cells: [[1,0],[0,1],[1,1],[2,1]] },
  S: { color: '#3dff9b', glow: '#a8ffd0', cells: [[1,0],[2,0],[0,1],[1,1]] },
  Z: { color: '#ff4e50', glow: '#ffa2a4', cells: [[0,0],[1,0],[1,1],[2,1]] },
  J: { color: '#4c8dff', glow: '#a8c8ff', cells: [[0,0],[0,1],[1,1],[2,1]] },
  L: { color: '#ff8a36', glow: '#ffc794', cells: [[2,0],[0,1],[1,1],[2,1]] }
}

export const PIECE_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L']

const TETRIS_BEST_KEY = 'jericho.arcade.tetris.best'
const BREAKER_BEST_KEY = 'jericho.arcade.breaker.best'

function readBest(key) {
  try {
    const v = Number(globalThis.localStorage?.getItem(key) || 0)
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
  } catch { return 0 }
}

function writeBest(key, value) {
  try {
    globalThis.localStorage?.setItem(key, String(Math.max(0, Math.floor(value))))
  } catch {}
}

function makeRng(seed = 1337) {
  let s = (seed >>> 0) || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function shuffleBag(rand) {
  const bag = [...PIECE_KEYS]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp
  }
  return bag
}

function cloneCells(type) {
  return TETROMINOES[type].cells.map(([x, y]) => [x, y])
}

function rotateCellsCW(cells, type) {
  if (type === 'O') return cells.map(([x, y]) => [x, y])
  const size = type === 'I' ? 4 : 3
  return cells.map(([x, y]) => [size - 1 - y, x])
}

function emptyBoard() {
  return Array.from({ length: TETRIS_ROWS }, () => Array(TETRIS_COLS).fill(null))
}

export function canPlacePiece(board, cells, px, py) {
  for (const [cx, cy] of cells) {
    const x = px + cx
    const y = py + cy
    if (x < 0 || x >= TETRIS_COLS || y >= TETRIS_ROWS) return false
    if (y >= 0 && board[y][x]) return false
  }
  return true
}

export function computeGhostY(board, piece) {
  let gy = piece.y
  while (canPlacePiece(board, piece.cells, piece.x, gy + 1)) gy++
  return gy
}

export function createTetrisGame({ seed = Date.now() & 0xfffffff } = {}) {
  const rand = makeRng(seed)
  let bag = shuffleBag(rand)
  const pull = () => {
    if (!bag.length) bag = shuffleBag(rand)
    return bag.pop()
  }
  const nextType = pull()
  const game = {
    board: emptyBoard(),
    active: null,
    nextType,
    holdType: null,
    holdUsed: false,
    score: 0,
    best: readBest(TETRIS_BEST_KEY),
    lines: 0,
    level: 1,
    dropTimer: 0,
    paused: false,
    gameOver: false,
    lastClear: 0,
    _pull: pull
  }
  spawnNextPiece(game)
  return game
}

function spawnNextPiece(game) {
  const type = game.nextType
  game.nextType = game._pull()
  const cells = cloneCells(type)
  const startX = type === 'I' ? 3 : 3
  const startY = type === 'I' ? -1 : 0
  game.active = { type, cells, x: startX, y: startY }
  game.holdUsed = false
  if (!canPlacePiece(game.board, cells, startX, startY)) {
    game.gameOver = true
    if (game.score > game.best) {
      game.best = game.score
      writeBest(TETRIS_BEST_KEY, game.best)
    }
  }
}

export function tetrisDropInterval(level = 1) {
  return Math.max(0.09, 0.78 - (Math.max(1, level) - 1) * 0.065)
}

export function moveTetris(game, dx, dy = 0) {
  if (!game || game.gameOver || game.paused || !game.active) return false
  const nx = game.active.x + dx
  const ny = game.active.y + dy
  if (!canPlacePiece(game.board, game.active.cells, nx, ny)) return false
  game.active.x = nx
  game.active.y = ny
  if (dy > 0) game.score += 1
  return true
}

export function rotateTetris(game) {
  if (!game || game.gameOver || game.paused || !game.active) return false
  const rotated = rotateCellsCW(game.active.cells, game.active.type)
  // Standard simple wall-kick offsets
  const kicks = [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1]]
  for (const [kx, ky] of kicks) {
    if (canPlacePiece(game.board, rotated, game.active.x + kx, game.active.y + ky)) {
      game.active.cells = rotated
      game.active.x += kx
      game.active.y += ky
      return true
    }
  }
  return false
}

export function holdTetris(game) {
  if (!game || game.gameOver || game.paused || !game.active || game.holdUsed) return false
  const curType = game.active.type
  if (game.holdType) {
    const swapType = game.holdType
    game.holdType = curType
    const cells = cloneCells(swapType)
    game.active = { type: swapType, cells, x: 3, y: swapType === 'I' ? -1 : 0 }
  } else {
    game.holdType = curType
    spawnNextPiece(game)
  }
  game.holdUsed = true
  return true
}

function lockPieceAndClear(game) {
  const { active, board } = game
  for (const [cx, cy] of active.cells) {
    const x = active.x + cx
    const y = active.y + cy
    if (y >= 0 && y < TETRIS_ROWS && x >= 0 && x < TETRIS_COLS) {
      board[y][x] = active.type
    }
  }
  let cleared = 0
  for (let y = TETRIS_ROWS - 1; y >= 0; y--) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1)
      board.unshift(Array(TETRIS_COLS).fill(null))
      cleared++
      y++
    }
  }
  game.lastClear = cleared
  if (cleared > 0) {
    const pts = [0, 100, 300, 500, 800][cleared] || cleared * 250
    game.score += pts * game.level
    game.lines += cleared
    game.level = 1 + Math.floor(game.lines / 10)
    if (game.score > game.best) {
      game.best = game.score
      writeBest(TETRIS_BEST_KEY, game.best)
    }
  }
  spawnNextPiece(game)
  return cleared
}

export function hardDropTetris(game) {
  if (!game || game.gameOver || game.paused || !game.active) return { dropped: 0, cleared: 0 }
  const targetY = computeGhostY(game.board, game.active)
  const dropped = Math.max(0, targetY - game.active.y)
  game.active.y = targetY
  game.score += dropped * 2
  if (game.score > game.best) {
    game.best = game.score
    writeBest(TETRIS_BEST_KEY, game.best)
  }
  game.dropTimer = 0
  const cleared = lockPieceAndClear(game)
  return { dropped, cleared }
}

export function stepTetris(game, dt) {
  if (!game || game.gameOver || game.paused || !game.active) return { locked: false, cleared: 0 }
  const step = Math.min(Math.max(0, dt), 0.1)
  game.dropTimer += step
  const interval = tetrisDropInterval(game.level)
  if (game.dropTimer >= interval) {
    game.dropTimer -= interval
    if (!moveTetris(game, 0, 1)) {
      const cleared = lockPieceAndClear(game)
      return { locked: true, cleared }
    }
  }
  return { locked: false, cleared: 0 }
}

// =========================================================================
// ARC BREAKER (Secondary Stark Penthouse Arcade Minigame)
// =========================================================================
export const BREAKER_W = 360
export const BREAKER_H = 440

function makeBreakerBricks(level = 1) {
  const rows = Math.min(7, 4 + (level - 1))
  const cols = 8
  const palette = ['#ff4e50', '#ff8a36', '#ffca4a', '#3dff9b', '#38ecff', '#4c8dff', '#b478ff']
  const bricks = []
  const padX = 16
  const gap = 5
  const bw = (BREAKER_W - padX * 2 - gap * (cols - 1)) / cols
  const bh = 18
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      bricks.push({
        x: padX + c * (bw + gap),
        y: 44 + r * (bh + gap),
        w: bw,
        h: bh,
        hp: r === 0 && level > 1 ? 2 : 1,
        color: palette[r % palette.length],
        alive: true
      })
    }
  }
  return bricks
}

export function createBreakerGame() {
  return {
    paddleX: BREAKER_W * 0.5,
    paddleW: 78,
    paddleY: BREAKER_H - 30,
    ballX: BREAKER_W * 0.5,
    ballY: BREAKER_H - 46,
    ballVX: 145,
    ballVY: -215,
    ballR: 6.5,
    launched: true,
    bricks: makeBreakerBricks(1),
    score: 0,
    best: readBest(BREAKER_BEST_KEY),
    lives: 3,
    level: 1,
    combo: 0,
    paused: false,
    gameOver: false
  }
}

export function stepBreaker(game, dt, moveDir = 0) {
  if (!game || game.gameOver || game.paused) return { hitBrick: false, hitPaddle: false, lostLife: false }
  const step = Math.min(Math.max(0, dt), 0.04)
  const speed = 310
  game.paddleX = Math.max(game.paddleW * 0.5 + 8, Math.min(BREAKER_W - game.paddleW * 0.5 - 8, game.paddleX + moveDir * speed * step))

  game.ballX += game.ballVX * step
  game.ballY += game.ballVY * step

  let hitBrick = false
  let hitPaddle = false
  let lostLife = false

  if (game.ballX - game.ballR < 6) {
    game.ballX = 6 + game.ballR
    game.ballVX = Math.abs(game.ballVX)
  } else if (game.ballX + game.ballR > BREAKER_W - 6) {
    game.ballX = BREAKER_W - 6 - game.ballR
    game.ballVX = -Math.abs(game.ballVX)
  }
  if (game.ballY - game.ballR < 8) {
    game.ballY = 8 + game.ballR
    game.ballVY = Math.abs(game.ballVY)
  }

  // Paddle collision
  const pLeft = game.paddleX - game.paddleW * 0.5
  const pRight = game.paddleX + game.paddleW * 0.5
  if (game.ballVY > 0 &&
      game.ballY + game.ballR >= game.paddleY - 5 &&
      game.ballY - game.ballR <= game.paddleY + 8 &&
      game.ballX >= pLeft - 4 && game.ballX <= pRight + 4) {
    const rel = Math.max(-1, Math.min(1, (game.ballX - game.paddleX) / (game.paddleW * 0.5)))
    const mag = Math.min(390, Math.hypot(game.ballVX, game.ballVY) * 1.012)
    const ang = rel * 1.08
    game.ballVX = Math.sin(ang) * mag
    game.ballVY = -Math.abs(Math.cos(ang) * mag)
    game.ballY = game.paddleY - 5 - game.ballR
    game.combo = 0
    hitPaddle = true
  }

  // Brick collisions
  for (const b of game.bricks) {
    if (!b.alive) continue
    if (game.ballX + game.ballR >= b.x && game.ballX - game.ballR <= b.x + b.w &&
        game.ballY + game.ballR >= b.y && game.ballY - game.ballR <= b.y + b.h) {
      b.hp -= 1
      if (b.hp <= 0) b.alive = false
      game.combo += 1
      game.score += 50 * Math.min(4, game.combo)
      if (game.score > game.best) {
        game.best = game.score
        writeBest(BREAKER_BEST_KEY, game.best)
      }
      const overlapX = Math.min(game.ballX + game.ballR - b.x, b.x + b.w - (game.ballX - game.ballR))
      const overlapY = Math.min(game.ballY + game.ballR - b.y, b.y + b.h - (game.ballY - game.ballR))
      if (overlapX < overlapY) game.ballVX = -game.ballVX
      else game.ballVY = -game.ballVY
      hitBrick = true
      break
    }
  }

  // Level clear check
  if (game.bricks.every(b => !b.alive)) {
    game.level += 1
    game.score += 500
    if (game.score > game.best) {
      game.best = game.score
      writeBest(BREAKER_BEST_KEY, game.best)
    }
    game.bricks = makeBreakerBricks(game.level)
    game.ballX = game.paddleX
    game.ballY = game.paddleY - 16
    game.ballVX = 155 + game.level * 12
    game.ballVY = -(220 + game.level * 14)
  }

  // Bottom miss
  if (game.ballY - game.ballR > BREAKER_H) {
    game.lives -= 1
    lostLife = true
    game.combo = 0
    if (game.lives <= 0) {
      game.gameOver = true
    } else {
      game.ballX = game.paddleX
      game.ballY = game.paddleY - 16
      game.ballVX = 140 * (Math.random() < 0.5 ? -1 : 1)
      game.ballVY = -215
    }
  }

  return { hitBrick, hitPaddle, lostLife }
}

// =========================================================================
// STARK ARCADE MODAL UI CONTROLLER
// =========================================================================
export function mountStarkArcade({
  dialog = typeof document !== 'undefined' ? document.getElementById('starkArcade') : null,
  closeButton = typeof document !== 'undefined' ? document.getElementById('arcadeClose') : null,
  sound,
  onClose
} = {}) {
  let isOpen = false
  let activeGame = 'tetris'
  let tetris = createTetrisGame()
  let breaker = createBreakerGame()
  let rafId = 0
  let lastTs = 0
  let moveDir = 0
  let keysHeld = new Set()

  let canvas = null
  let ctx = null
  let scoreEl = null
  let bestEl = null
  let metaEl = null
  let statusEl = null
  let controlsEl = null
  let pauseBtn = null

  function beep(freq = 440, dur = 0.045, type = 'square', vol = 0.04) {
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!AC) return
      if (!beep._ctx) beep._ctx = new AC()
      const ac = beep._ctx
      if (ac.state === 'suspended') ac.resume?.().catch(() => {})
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      osc.type = type
      osc.frequency.value = freq
      gain.gain.setValueAtTime(vol, ac.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0008, ac.currentTime + dur)
      osc.connect(gain); gain.connect(ac.destination)
      osc.start(); osc.stop(ac.currentTime + dur)
    } catch {}
  }

  function buildBody() {
    if (!dialog) return
    const body = dialog.querySelector('.arcade-body')
    if (!body || body.dataset.built === '1') return
    body.dataset.built = '1'
    body.innerHTML = `
      <div class="arcade-stage">
        <canvas id="arcadeCanvas" width="360" height="440" data-testid="arcade-canvas"></canvas>
      </div>
      <aside class="arcade-side">
        <div class="arcade-stats">
          <div class="arcade-stat"><small>SCORE</small><strong id="arcadeScore">0</strong></div>
          <div class="arcade-stat"><small>BEST</small><strong id="arcadeBest">0</strong></div>
          <div class="arcade-stat"><small id="arcadeMetaLabel">LEVEL / LINES</small><strong id="arcadeMeta">1 · 0</strong></div>
        </div>
        <div id="arcadeStatus" class="arcade-status">READY · STARK HOLO-GRID</div>
        <div class="arcade-actions">
          <button type="button" id="arcadePauseBtn">Pause [P]</button>
          <button type="button" id="arcadeRestartBtn">New Game [R]</button>
        </div>
        <div id="arcadeTouch" class="arcade-touch" role="group" aria-label="Arcade controls">
          <button type="button" data-act="left" aria-label="Move Left">◀</button>
          <button type="button" data-act="rotate" aria-label="Rotate">↻</button>
          <button type="button" data-act="right" aria-label="Move Right">▶</button>
          <button type="button" data-act="down" aria-label="Soft Drop">▼</button>
          <button type="button" data-act="drop" aria-label="Hard Drop">DROP</button>
          <button type="button" data-act="hold" aria-label="Hold Piece">HOLD</button>
        </div>
        <div id="arcadeControls" class="arcade-controls"></div>
      </aside>
    `
    canvas = body.querySelector('#arcadeCanvas')
    ctx = canvas?.getContext('2d') || null
    scoreEl = body.querySelector('#arcadeScore')
    bestEl = body.querySelector('#arcadeBest')
    metaEl = body.querySelector('#arcadeMeta')
    statusEl = body.querySelector('#arcadeStatus')
    controlsEl = body.querySelector('#arcadeControls')
    pauseBtn = body.querySelector('#arcadePauseBtn')

    pauseBtn?.addEventListener('click', () => togglePause())
    body.querySelector('#arcadeRestartBtn')?.addEventListener('click', () => restartCurrent())

    body.querySelector('#arcadeTouch')?.addEventListener('click', e => {
      const btn = e.target.closest('button[data-act]')
      if (!btn) return
      const act = btn.dataset.act
      if (activeGame === 'tetris') {
        if (act === 'left' && moveTetris(tetris, -1, 0)) beep(320, 0.03)
        else if (act === 'right' && moveTetris(tetris, 1, 0)) beep(320, 0.03)
        else if (act === 'down' && moveTetris(tetris, 0, 1)) beep(240, 0.02)
        else if (act === 'rotate' && rotateTetris(tetris)) beep(520, 0.04)
        else if (act === 'drop') {
          const res = hardDropTetris(tetris)
          beep(res.cleared ? 740 : 190, res.cleared ? 0.11 : 0.05)
        } else if (act === 'hold' && holdTetris(tetris)) beep(420, 0.04)
        syncHud()
        draw()
      } else {
        if (act === 'left') breaker.paddleX = Math.max(breaker.paddleW * 0.5 + 8, breaker.paddleX - 34)
        else if (act === 'right') breaker.paddleX = Math.min(BREAKER_W - breaker.paddleW * 0.5 - 8, breaker.paddleX + 34)
        draw()
      }
    })

    canvas?.addEventListener('pointermove', e => {
      if (!isOpen || activeGame !== 'breaker') return
      const rect = canvas.getBoundingClientRect()
      if (!rect.width) return
      const nx = ((e.clientX - rect.left) / rect.width) * BREAKER_W
      breaker.paddleX = Math.max(breaker.paddleW * 0.5 + 8, Math.min(BREAKER_W - breaker.paddleW * 0.5 - 8, nx))
    })

    for (const tab of dialog.querySelectorAll('[data-arcade-game]')) {
      tab.addEventListener('click', () => switchGame(tab.dataset.arcadeGame))
    }
  }

  function switchGame(id) {
    activeGame = id === 'breaker' ? 'breaker' : 'tetris'
    if (dialog) {
      for (const tab of dialog.querySelectorAll('[data-arcade-game]')) {
        tab.setAttribute('aria-selected', String(tab.dataset.arcadeGame === activeGame))
      }
    }
    sound?.click?.()
    syncHud()
    draw()
  }

  function togglePause() {
    const g = activeGame === 'tetris' ? tetris : breaker
    if (g.gameOver) return
    g.paused = !g.paused
    syncHud()
    draw()
  }

  function restartCurrent() {
    if (activeGame === 'tetris') tetris = createTetrisGame()
    else breaker = createBreakerGame()
    beep(620, 0.07, 'triangle')
    syncHud()
    draw()
  }

  function syncHud() {
    if (!scoreEl) return
    const metaLabel = dialog?.querySelector('#arcadeMetaLabel')
    if (activeGame === 'tetris') {
      scoreEl.textContent = String(tetris.score)
      bestEl.textContent = String(tetris.best)
      if (metaLabel) metaLabel.textContent = 'LVL · LINES'
      metaEl.textContent = `${tetris.level} · ${tetris.lines}`
      statusEl.textContent = tetris.gameOver
        ? 'GAME OVER · PRESS [R] TO RETRY'
        : tetris.paused
          ? 'PAUSED · PRESS [P] TO RESUME'
          : 'STARK TETRIS · LIVE'
      if (controlsEl) {
        controlsEl.innerHTML = '<span>← / →</span> Move · <span>↑</span> Rotate · <span>↓</span> Soft Drop · <span>Space</span> Hard Drop · <span>C</span> Hold · <span>Esc</span> Exit'
      }
      if (pauseBtn) pauseBtn.textContent = tetris.paused ? 'Resume [P]' : 'Pause [P]'
    } else {
      scoreEl.textContent = String(breaker.score)
      bestEl.textContent = String(breaker.best)
      if (metaLabel) metaLabel.textContent = 'LVL · LIVES'
      metaEl.textContent = `${breaker.level} · ${'♥'.repeat(Math.max(0, breaker.lives)) || '0'}`
      statusEl.textContent = breaker.gameOver
        ? 'GAME OVER · PRESS [R] TO RETRY'
        : breaker.paused
          ? 'PAUSED · PRESS [P] TO RESUME'
          : 'ARC BREAKER · LIVE'
      if (controlsEl) {
        controlsEl.innerHTML = '<span>← / →</span> or <span>Mouse</span> Paddle · <span>P</span> Pause · <span>R</span> Restart · <span>Esc</span> Exit'
      }
      if (pauseBtn) pauseBtn.textContent = breaker.paused ? 'Resume [P]' : 'Pause [P]'
    }
  }

  function drawCell(x, y, size, color, glow, alpha = 1) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2)
    ctx.fillStyle = glow
    ctx.fillRect(x + 3, y + 3, size - 6, 4)
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'
    ctx.lineWidth = 1
    ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3)
    ctx.restore()
  }

  function drawMiniPiece(type, ox, oy, label) {
    ctx.fillStyle = '#091522'
    ctx.fillRect(ox, oy, 92, 82)
    ctx.strokeStyle = '#38ecff55'
    ctx.lineWidth = 1.2
    ctx.strokeRect(ox + 0.5, oy + 0.5, 91, 81)
    ctx.fillStyle = '#7bd9f8'
    ctx.font = '700 10px "JetBrains Mono", monospace'
    ctx.fillText(label, ox + 8, oy + 15)
    if (!type || !TETROMINOES[type]) return
    const spec = TETROMINOES[type]
    const s = 15
    for (const [cx, cy] of spec.cells) {
      drawCell(ox + 16 + cx * s, oy + 26 + cy * s, s, spec.color, spec.glow, 1)
    }
  }

  function drawTetris() {
    ctx.fillStyle = '#050c14'
    ctx.fillRect(0, 0, BREAKER_W, BREAKER_H)

    const cell = 20
    const boardX = 24
    const boardY = 20
    const boardW = TETRIS_COLS * cell
    const boardH = TETRIS_ROWS * cell

    ctx.fillStyle = '#081320'
    ctx.fillRect(boardX, boardY, boardW, boardH)
    ctx.strokeStyle = '#153147'
    ctx.lineWidth = 1
    for (let x = 0; x <= TETRIS_COLS; x++) {
      ctx.beginPath(); ctx.moveTo(boardX + x * cell, boardY); ctx.lineTo(boardX + x * cell, boardY + boardH); ctx.stroke()
    }
    for (let y = 0; y <= TETRIS_ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(boardX, boardY + y * cell); ctx.lineTo(boardX + boardW, boardY + y * cell); ctx.stroke()
    }

    // Locked blocks
    for (let y = 0; y < TETRIS_ROWS; y++) {
      for (let x = 0; x < TETRIS_COLS; x++) {
        const t = tetris.board[y][x]
        if (t && TETROMINOES[t]) {
          drawCell(boardX + x * cell, boardY + y * cell, cell, TETROMINOES[t].color, TETROMINOES[t].glow, 1)
        }
      }
    }

    // Ghost & active piece
    if (tetris.active && !tetris.gameOver) {
      const spec = TETROMINOES[tetris.active.type]
      const gy = computeGhostY(tetris.board, tetris.active)
      for (const [cx, cy] of tetris.active.cells) {
        const px = tetris.active.x + cx
        const py = gy + cy
        if (py >= 0) drawCell(boardX + px * cell, boardY + py * cell, cell, spec.color, spec.glow, 0.22)
      }
      for (const [cx, cy] of tetris.active.cells) {
        const px = tetris.active.x + cx
        const py = tetris.active.y + cy
        if (py >= 0) drawCell(boardX + px * cell, boardY + py * cell, cell, spec.color, spec.glow, 1)
      }
    }

    ctx.strokeStyle = '#38ecff'
    ctx.lineWidth = 2
    ctx.strokeRect(boardX - 1, boardY - 1, boardW + 2, boardH + 2)

    // Side previews (Next + Hold)
    drawMiniPiece(tetris.nextType, boardX + boardW + 16, boardY, 'NEXT')
    drawMiniPiece(tetris.holdType, boardX + boardW + 16, boardY + 98, 'HOLD [C]')

    if (tetris.gameOver || tetris.paused) {
      ctx.fillStyle = 'rgba(4,10,18,0.78)'
      ctx.fillRect(boardX, boardY, boardW, boardH)
      ctx.fillStyle = tetris.gameOver ? '#ff7b72' : '#5cecff'
      ctx.font = '700 18px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(tetris.gameOver ? 'GRID OVERLOAD' : 'PAUSED', boardX + boardW / 2, boardY + boardH / 2 - 6)
      ctx.fillStyle = '#c8e9ff'
      ctx.font = '600 11px "JetBrains Mono", monospace'
      ctx.fillText(tetris.gameOver ? 'PRESS [R] TO RETRY' : 'PRESS [P] TO RESUME', boardX + boardW / 2, boardY + boardH / 2 + 18)
      ctx.textAlign = 'left'
    }
  }

  function drawBreaker() {
    ctx.fillStyle = '#050c14'
    ctx.fillRect(0, 0, BREAKER_W, BREAKER_H)
    ctx.strokeStyle = '#38ecff66'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, BREAKER_W - 8, BREAKER_H - 8)

    for (const b of breaker.bricks) {
      if (!b.alive) continue
      ctx.fillStyle = b.color
      ctx.fillRect(b.x, b.y, b.w, b.h)
      ctx.fillStyle = 'rgba(255,255,255,0.3)'
      ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 4)
      if (b.hp > 1) {
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.5
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2)
      }
    }

    // Paddle
    const px = breaker.paddleX - breaker.paddleW * 0.5
    ctx.fillStyle = '#38ecff'
    ctx.fillRect(px, breaker.paddleY - 5, breaker.paddleW, 10)
    ctx.fillStyle = '#dffbff'
    ctx.fillRect(px + 8, breaker.paddleY - 3, breaker.paddleW - 16, 3)

    // Ball
    ctx.beginPath()
    ctx.arc(breaker.ballX, breaker.ballY, breaker.ballR, 0, Math.PI * 2)
    ctx.fillStyle = '#ffdf78'
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.5
    ctx.stroke()

    if (breaker.gameOver || breaker.paused) {
      ctx.fillStyle = 'rgba(4,10,18,0.78)'
      ctx.fillRect(6, 6, BREAKER_W - 12, BREAKER_H - 12)
      ctx.fillStyle = breaker.gameOver ? '#ff7b72' : '#5cecff'
      ctx.font = '700 20px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(breaker.gameOver ? 'REACTOR OFFLINE' : 'PAUSED', BREAKER_W / 2, BREAKER_H / 2 - 8)
      ctx.fillStyle = '#c8e9ff'
      ctx.font = '600 11px "JetBrains Mono", monospace'
      ctx.fillText(breaker.gameOver ? 'PRESS [R] TO RETRY' : 'PRESS [P] TO RESUME', BREAKER_W / 2, BREAKER_H / 2 + 18)
      ctx.textAlign = 'left'
    }
  }

  function draw() {
    if (!ctx) return
    if (activeGame === 'tetris') drawTetris()
    else drawBreaker()
  }

  function loop(ts) {
    if (!isOpen) return
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016
    lastTs = ts
    if (activeGame === 'tetris') {
      const res = stepTetris(tetris, dt)
      if (res.cleared > 0) beep(660 + res.cleared * 90, 0.12, 'triangle')
      else if (res.locked) beep(200, 0.03)
    } else {
      moveDir = (keysHeld.has('ArrowRight') || keysHeld.has('KeyD') ? 1 : 0) -
                (keysHeld.has('ArrowLeft') || keysHeld.has('KeyA') ? 1 : 0)
      const res = stepBreaker(breaker, dt, moveDir)
      if (res.hitBrick) beep(580, 0.035, 'triangle')
      else if (res.hitPaddle) beep(360, 0.035, 'sine')
      else if (res.lostLife) beep(150, 0.15, 'sawtooth')
    }
    syncHud()
    draw()
    rafId = requestAnimationFrame(loop)
  }

  function onKeyDown(e) {
    if (!isOpen) return
    const k = e.code
    keysHeld.add(k)
    if (k === 'Escape') {
      e.preventDefault(); e.stopPropagation()
      close()
      return
    }
    if (k === 'KeyP') {
      e.preventDefault(); e.stopPropagation()
      togglePause()
      return
    }
    if (k === 'KeyR') {
      e.preventDefault(); e.stopPropagation()
      restartCurrent()
      return
    }
    if (k === 'Digit1') { e.preventDefault(); switchGame('tetris'); return }
    if (k === 'Digit2') { e.preventDefault(); switchGame('breaker'); return }
    if (activeGame === 'tetris') {
      if (k === 'ArrowLeft' || k === 'KeyA') {
        e.preventDefault(); e.stopPropagation()
        if (moveTetris(tetris, -1, 0)) beep(300, 0.025)
      } else if (k === 'ArrowRight' || k === 'KeyD') {
        e.preventDefault(); e.stopPropagation()
        if (moveTetris(tetris, 1, 0)) beep(300, 0.025)
      } else if (k === 'ArrowDown' || k === 'KeyS') {
        e.preventDefault(); e.stopPropagation()
        if (moveTetris(tetris, 0, 1)) beep(220, 0.02)
      } else if (k === 'ArrowUp' || k === 'KeyW' || k === 'KeyX' || k === 'KeyZ') {
        e.preventDefault(); e.stopPropagation()
        if (rotateTetris(tetris)) beep(520, 0.04)
      } else if (k === 'Space') {
        e.preventDefault(); e.stopPropagation()
        const res = hardDropTetris(tetris)
        beep(res.cleared ? 740 : 190, res.cleared ? 0.11 : 0.05)
      } else if (k === 'KeyC' || k === 'ShiftLeft' || k === 'ShiftRight') {
        e.preventDefault(); e.stopPropagation()
        if (holdTetris(tetris)) beep(420, 0.04)
      }
      syncHud()
      draw()
    } else if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space'].includes(k)) {
      e.preventDefault(); e.stopPropagation()
    }
  }

  function onKeyUp(e) {
    keysHeld.delete(e.code)
  }

  function open(gameId = 'tetris') {
    if (!dialog) return
    buildBody()
    isOpen = true
    keysHeld.clear()
    activeGame = gameId === 'breaker' ? 'breaker' : 'tetris'
    if (tetris.gameOver) tetris = createTetrisGame()
    if (breaker.gameOver) breaker = createBreakerGame()
    tetris.paused = false
    breaker.paused = false
    dialog.hidden = false
    try { if (!dialog.open && dialog.showModal) dialog.showModal() } catch {}
    for (const tab of dialog.querySelectorAll('[data-arcade-game]')) {
      tab.setAttribute('aria-selected', String(tab.dataset.arcadeGame === activeGame))
    }
    syncHud()
    draw()
    lastTs = 0
    cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(loop)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    sound?.click?.()
  }

  function close() {
    if (!isOpen) return
    isOpen = false
    keysHeld.clear()
    cancelAnimationFrame(rafId)
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('keyup', onKeyUp, true)
    if (dialog) {
      try { if (dialog.open && dialog.close) dialog.close() } catch {}
      dialog.hidden = true
    }
    sound?.click?.()
    onClose?.()
  }

  closeButton?.addEventListener('click', close)
  dialog?.addEventListener('cancel', e => { e.preventDefault(); close() })

  return {
    open,
    close,
    switchGame,
    get isOpen() { return isOpen },
    get activeGame() { return activeGame },
    get tetris() { return tetris },
    get breaker() { return breaker }
  }
}
