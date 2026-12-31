// Chess.com-inspired Stark Chess Minigame UI
// Classic Green (#769656) & Cream (#eeeed2) board, Neo glossy vector pieces,
// animated Evaluation Bar, adjustable ELO Bot (250–2600), and Chess.com Move Grading icons.

import {
  createChessGame,
  getLegalMoves,
  applyMove,
  isInCheck,
  getGameStatus,
  searchBestMove,
  chooseBotMove,
  analyzeMove,
  computeAccuracy,
  centipawnsToWinPercent,
  formatEvalScore,
  pieceColor,
  squareName,
  MOVE_GRADES,
  ELO_PRESETS,
  getEloProfile,
} from './chess-engine.js';

const STYLE_ID = 'stark-chess-styles';

// =========================================================================
// NEO-STYLE CHESS.COM VECTOR PIECES (inline SVG matching classic Neo set)
// =========================================================================
function pieceSvg(piece) {
  if (!piece) return '';
  const isW = piece === piece.toUpperCase();
  const type = piece.toLowerCase();
  const fill = isW ? '#ffffff' : '#575452';
  const shade = isW ? '#d7dad5' : '#3a3836';
  const hi = isW ? '#ffffff' : '#75716e';
  const stroke = isW ? '#2c2a28' : '#1f1d1b';
  const detail = isW ? '#2c2a28' : '#e6e2dc';

  if (type === 'p') {
    return `<svg viewBox="0 0 45 45" class="sc-piece-svg" aria-hidden="true">
      <path d="M22.5 9.2c-2.9 0-5.2 2.3-5.2 5.2 0 1.8.9 3.4 2.3 4.3-2.5 1.1-4.3 3.4-4.7 6.2-.2 1.2-.1 2.2.3 3.1-2.5 1.4-4.5 4.2-4.9 7.8-.1.9.6 1.7 1.5 1.7h21.4c.9 0 1.6-.8 1.5-1.7-.4-3.6-2.4-6.4-4.9-7.8.4-.9.5-1.9.3-3.1-.4-2.8-2.2-5.1-4.7-6.2 1.4-.9 2.3-2.5 2.3-4.3 0-2.9-2.3-5.2-5.2-5.2z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M23.5 9.5c2.2.4 3.9 2.4 3.9 4.9 0 1.7-.9 3.2-2.2 4.1 2.3 1.2 4 3.4 4.3 6.1.2 1.2.1 2.2-.3 3 2.3 1.3 4.1 3.9 4.5 7.2.1.6-.3 1.1-.9 1.1h-6.6c1.5-3.4 1.3-7.6-.5-11.2-.8-1.6-1.9-3-2.2-4.7v-10.5z" fill="${shade}" opacity="0.65"/>
      <path d="M16.5 27.6h12" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>
      <ellipse cx="20.4" cy="13.2" rx="1.6" ry="1.2" fill="${hi}" opacity="${isW ? '0' : '0.42'}"/>
    </svg>`;
  }

  if (type === 'r') {
    return `<svg viewBox="0 0 45 45" class="sc-piece-svg" aria-hidden="true">
      <path d="M11 38.2h23v-3.5l-3.2-2.6V18.8l3.1-3.1V8.6h-4.7v3h-4.2v-3h-5v3h-4.2v-3H11v7.1l3.1 3.1v13.3L11 34.7v3.5z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M25.5 11.6h3.7v-3h4.7v7.1l-3.1 3.1v13.3l3.2 2.6v3.5h-8.5V11.6z" fill="${shade}" opacity="0.62"/>
      <path d="M13.5 18.8h18M13.8 32.1h17.4M11.6 35.1h21.8" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M13.5 15.6h18" stroke="${detail}" stroke-width="1.2" stroke-linecap="round" opacity="${isW ? '0.28' : '0.35'}"/>
    </svg>`;
  }

  if (type === 'n') {
    return `<svg viewBox="0 0 45 45" class="sc-piece-svg" aria-hidden="true">
      <path d="M11.8 38.2h21.6c.8 0 1.4-.6 1.3-1.4-.4-3.7-2-6.4-4-8.4 2.5-3.4 3.7-8.1 2.7-12.9-1-4.8-4.7-7.7-9.8-8.1-.5-1.2-1.5-2.1-2.8-2.4-.5-.1-1 .3-.9.9l.5 2.4c-3.7 1.4-6.9 4.7-8.7 8.8-.8 1.9-1.1 3.4-.3 4.5.8 1.1 2.4 1.3 3.8.7 1.6-.7 3.3-1.9 4.7-2.8-.2 2.3-1.7 4.7-4.4 7-2.7 2.2-4.6 5.4-4.9 10.3-.1.8.5 1.4 1.2 1.4z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M23.5 7.4c4.7.5 8.1 3.3 9.1 7.9 1 4.8-.2 9.4-2.7 12.8 2 2 3.5 4.7 3.9 8.4.1.8-.5 1.4-1.3 1.4h-7.8c2.1-3.3 3.5-7.4 3.5-12.1 0-5.1-1.9-9.5-5.6-12.5 1.1-1.6 1.4-3.7.9-5.9z" fill="${shade}" opacity="0.65"/>
      <circle cx="17.8" cy="14.7" r="1.45" fill="${detail}"/>
      <path d="M13.6 20.1c.5-.5 1.1-.8 1.8-.9" stroke="${detail}" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M12.8 34.8h19.6" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>
    </svg>`;
  }

  if (type === 'b') {
    return `<svg viewBox="0 0 45 45" class="sc-piece-svg" aria-hidden="true">
      <circle cx="22.5" cy="7.5" r="2.6" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <path d="M22.5 10.5c-5.4 3.4-8.8 8.3-8.8 13.4 0 3.1 1.3 5.5 3.4 7.1-2.6 1.4-4.8 3.6-5.6 6.2-.2.6.3 1.2.9 1.2h20.2c.6 0 1.1-.6.9-1.2-.8-2.6-3-4.8-5.6-6.2 2.1-1.6 3.4-4 3.4-7.1 0-5.1-3.4-10-8.8-13.4z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M22.8 10.9c5.1 3.4 8.2 8.1 8.2 13 0 3.1-1.3 5.5-3.4 7.1 2.5 1.3 4.6 3.5 5.4 6 .1.5-.2 1-.8 1h-6.7c1.6-2.9 2.3-6.5 1.9-10.3-.5-5.2-2.2-10.4-4.6-16.8z" fill="${shade}" opacity="0.65"/>
      <path d="M19.8 18.2l5.8 5.8" stroke="${detail}" stroke-width="2" stroke-linecap="round"/>
      <path d="M16.4 31h12.2M13.5 34.8h18" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>
    </svg>`;
  }

  if (type === 'q') {
    return `<svg viewBox="0 0 45 45" class="sc-piece-svg" aria-hidden="true">
      <circle cx="8" cy="14" r="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.9"/>
      <circle cx="15" cy="10.2" r="2.3" fill="${fill}" stroke="${stroke}" stroke-width="1.9"/>
      <circle cx="22.5" cy="8.5" r="2.4" fill="${fill}" stroke="${stroke}" stroke-width="1.9"/>
      <circle cx="30" cy="10.2" r="2.3" fill="${fill}" stroke="${stroke}" stroke-width="1.9"/>
      <circle cx="37" cy="14" r="2.2" fill="${fill}" stroke="${stroke}" stroke-width="1.9"/>
      <path d="M12.5 37.8h20c.8 0 1.4-.7 1.3-1.5l-.7-4.1 3.7-15.8-6.4 6.6-.9-10.3-5.3 9.2-1.7-10.8-1.7 10.8-5.3-9.2-.9 10.3-6.4-6.6 3.7 15.8-.7 4.1c-.1.8.5 1.5 1.3 1.5z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M24.2 21.9l5.3-9.2.9 10.3 6.4-6.6-3.7 15.8.7 4.1c.1.8-.5 1.5-1.3 1.5h-7.8l-.5-15.9z" fill="${shade}" opacity="0.62"/>
      <path d="M12.4 32.1h20.2M12.1 35.1h20.8" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>
    </svg>`;
  }

  // King
  return `<svg viewBox="0 0 45 45" class="sc-piece-svg" aria-hidden="true">
    <path d="M22.5 5.4v7.6M18.8 8.8h7.4" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M13 37.8h19c.8 0 1.5-.7 1.4-1.5l-.6-4.2c3.2-2.7 5.2-6.6 5.2-10.5 0-4.3-3.1-7.4-7.2-7.4-3.1 0-5.8 1.8-7.2 4.3-.4-.9-1.1-1.9-1.1-3.2 0-1.1.4-2.1 1-2.8h-2c.6.7 1 1.7 1 2.8 0 1.3-.7 2.3-1.1 3.2-1.4-2.5-4.1-4.3-7.2-4.3-4.1 0-7.2 3.1-7.2 7.4 0 3.9 2 7.8 5.2 10.5l-.6 4.2c-.1.8.6 1.5 1.4 1.5z" fill="${fill}" stroke="${stroke}" stroke-width="2.1" stroke-linejoin="round"/>
    <path d="M24.2 18.2c1.4-2.4 4-4 6.6-4 4.1 0 7.2 3.1 7.2 7.4 0 3.9-2 7.8-5.2 10.5l.6 4.2c.1.8-.6 1.5-1.4 1.5h-7.8V18.2z" fill="${shade}" opacity="0.62"/>
    <path d="M22.5 17.5v13.8" stroke="${detail}" stroke-width="1.6" stroke-linecap="round" opacity="${isW ? '0.42' : '0.45'}"/>
    <path d="M12.7 32.1h19.6M12.4 35.1h20.2" stroke="${stroke}" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`;
}

// =========================================================================
// CHESS.COM OFFICIAL-STYLE MOVE CLASSIFICATION BADGE SVGs
// =========================================================================
export function renderGradeBadgeSvg(gradeId, size = 22) {
  const g = MOVE_GRADES[gradeId] || MOVE_GRADES.good;
  const s = size;

  let inner = '';
  if (gradeId === 'brilliant') {
    inner = `<text x="12" y="16.4" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="13.5" letter-spacing="-0.6">!!</text>`;
  } else if (gradeId === 'great') {
    inner = `<text x="12" y="16.6" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">!</text>`;
  } else if (gradeId === 'best') {
    inner = `<path d="M12 4.9l2.15 4.35 4.8.7-3.48 3.39.82 4.78L12 15.86l-4.29 2.26.82-4.78-3.48-3.39 4.8-.7L12 4.9z" fill="#ffffff"/>`;
  } else if (gradeId === 'excellent') {
    // Classic Chess.com Thumbs-Up icon
    inner = `<path d="M7.4 11.4h2.1v6.2H7.4zM10.7 11.4l2.4-4.5c.3-.5 1-.7 1.5-.3.4.3.6.9.4 1.5l-.6 2.3h2.9c.9 0 1.6.8 1.4 1.7l-.8 4.1c-.1.8-.8 1.4-1.6 1.4h-5.6v-6.2z" fill="#ffffff"/>`;
  } else if (gradeId === 'good') {
    inner = `<path d="M6.8 12.6l3.3 3.4 7.2-7.5" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (gradeId === 'book') {
    // Open book icon
    inner = `<path d="M6.2 7.8c2-.6 4.1-.3 5.8.9 1.7-1.2 3.8-1.5 5.8-.9v8.6c-2-.6-4.1-.3-5.8.9-1.7-1.2-3.8-1.5-5.8-.9V7.8z" fill="none" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 8.7v8.6" stroke="#ffffff" stroke-width="1.7"/>`;
  } else if (gradeId === 'inaccuracy') {
    inner = `<text x="12" y="16.3" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="12.5" letter-spacing="-0.6">?!</text>`;
  } else if (gradeId === 'mistake') {
    inner = `<text x="12" y="16.7" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="15">?</text>`;
  } else if (gradeId === 'miss') {
    inner = `<path d="M8 8l8 8M16 8l-8 8" stroke="#ffffff" stroke-width="2.9" stroke-linecap="round"/>`;
  } else if (gradeId === 'blunder') {
    inner = `<text x="12" y="16.3" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-weight="900" font-size="12.2" letter-spacing="-0.8">??</text>`;
  }

  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" class="sc-grade-svg" aria-label="${g.label}">
    <circle cx="12" cy="12" r="11.2" fill="${g.bg}" stroke="#ffffff" stroke-width="1.3"/>
    ${inner}
  </svg>`;
}

// =========================================================================
// WEB AUDIO CHESS SOUNDS (Crisp Wooden Thock, Capture, Check, Brilliant)
// =========================================================================
function createChessAudio() {
  let ctx = null;
  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function woodThock(freq = 210, dur = 0.065, gainVal = 0.24, delay = 0) {
    try {
      const ac = getCtx();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + dur);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch {}
  }

  return {
    move() {
      woodThock(235, 0.055, 0.22);
    },
    capture() {
      woodThock(310, 0.045, 0.26, 0);
      woodThock(165, 0.075, 0.22, 0.028);
    },
    castle() {
      woodThock(230, 0.05, 0.2, 0);
      woodThock(200, 0.06, 0.2, 0.09);
    },
    check() {
      woodThock(420, 0.07, 0.24, 0);
      woodThock(580, 0.12, 0.14, 0.04);
    },
    brilliant() {
      woodThock(523.25, 0.14, 0.15, 0);
      woodThock(659.25, 0.16, 0.15, 0.08);
      woodThock(783.99, 0.24, 0.16, 0.16);
    },
    gameOver() {
      woodThock(330, 0.16, 0.18, 0);
      woodThock(247, 0.26, 0.18, 0.14);
    },
  };
}

// =========================================================================
// STYLES
// =========================================================================
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #stark-chess-overlay {
      position: fixed;
      inset: 0;
      z-index: 10050;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(14, 15, 17, 0.84);
      backdrop-filter: blur(8px);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: #f0eeeb;
      user-select: none;
      padding: 16px;
      box-sizing: border-box;
    }
    #stark-chess-overlay.open {
      display: flex;
    }
    .sc-shell {
      display: flex;
      gap: 18px;
      width: min(1090px, 98vw);
      max-height: 94vh;
      background: #302e2b;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 12px;
      padding: 16px;
      box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65);
      box-sizing: border-box;
      overflow: hidden;
    }
    .sc-left {
      --sc-board-size: min(560px, 68vh, 52vw);
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1 1 auto;
      min-width: 0;
      align-items: center;
      justify-content: center;
    }
    .sc-player-bar {
      width: calc(var(--sc-board-size) + 34px);
      max-width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 6px 10px;
      background: #262421;
      border-radius: 7px;
      box-sizing: border-box;
    }
    .sc-player-id {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }
    .sc-avatar {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 13px;
      flex-shrink: 0;
      background: #3d3a36;
      color: #eeeed2;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .sc-avatar.bot {
      background: linear-gradient(135deg, #4b6e35 0%, #2f4b21 100%);
      color: #fff;
    }
    .sc-avatar.player {
      background: linear-gradient(135deg, #a6322d 0%, #6b1b18 100%);
      color: #ffd98a;
    }
    .sc-player-meta {
      display: flex;
      align-items: baseline;
      gap: 7px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sc-player-name {
      font-weight: 700;
      font-size: 13.5px;
      color: #ffffff;
    }
    .sc-player-elo {
      font-size: 12px;
      font-weight: 600;
      color: #b7b5b0;
      font-variant-numeric: tabular-nums;
    }
    .sc-captured {
      display: flex;
      align-items: center;
      gap: 2px;
      font-size: 12px;
      color: #c2c0bc;
      font-variant-numeric: tabular-nums;
    }
    .sc-cap-mini {
      width: 15px;
      height: 15px;
      margin-left: -4px;
      display: inline-flex;
    }
    .sc-cap-mini:first-child { margin-left: 0; }
    .sc-mat-diff {
      margin-left: 5px;
      font-weight: 700;
      color: #d6d4cf;
      font-size: 12px;
    }
    .sc-turn-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #81b64c;
      box-shadow: 0 0 8px rgba(129, 182, 76, 0.75);
      opacity: 0;
      transition: opacity 0.2s;
    }
    .sc-turn-dot.active { opacity: 1; }

    .sc-board-stage {
      display: flex;
      align-items: stretch;
      gap: 8px;
    }
    .sc-eval-bar {
      width: 26px;
      height: var(--sc-board-size);
      background: #403d39;
      border-radius: 4px;
      overflow: hidden;
      position: relative;
      flex-shrink: 0;
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.35);
    }
    .sc-eval-fill {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 50%;
      background: #f0f0ed;
      transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .sc-eval-bar.flipped .sc-eval-fill {
      bottom: auto;
      top: 0;
    }
    .sc-eval-text {
      position: absolute;
      left: 0;
      right: 0;
      text-align: center;
      font-size: 9.5px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.3px;
      z-index: 2;
      pointer-events: none;
    }
    .sc-eval-text.bottom {
      bottom: 4px;
      color: #262421;
    }
    .sc-eval-text.top {
      top: 4px;
      color: #f5f5f2;
    }

    .sc-board-wrap {
      position: relative;
      width: var(--sc-board-size);
      height: var(--sc-board-size);
      border-radius: 4px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      flex-shrink: 0;
    }
    .sc-board {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      grid-template-rows: repeat(8, 1fr);
      width: 100%;
      height: 100%;
    }
    .sc-sq {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .sc-sq.light { background: #eeeed2; }
    .sc-sq.dark  { background: #769656; }
    .sc-sq.light.last-move { background: #f5f682; }
    .sc-sq.dark.last-move  { background: #b9ca43; }
    .sc-sq.light.selected  { background: #f6f669; }
    .sc-sq.dark.selected   { background: #baca44; }
    .sc-sq.in-check::before {
      content: "";
      position: absolute;
      inset: 0;
      background: radial-gradient(circle, rgba(255, 42, 32, 0.9) 0%, rgba(212, 16, 16, 0.65) 52%, rgba(212, 16, 16, 0) 78%);
      pointer-events: none;
    }
    .sc-coord-rank {
      position: absolute;
      top: 2px;
      left: 3px;
      font-size: 11px;
      font-weight: 800;
      line-height: 1;
      pointer-events: none;
    }
    .sc-coord-file {
      position: absolute;
      bottom: 2px;
      right: 3px;
      font-size: 11px;
      font-weight: 800;
      line-height: 1;
      pointer-events: none;
    }
    .sc-sq.light .sc-coord-rank,
    .sc-sq.light .sc-coord-file { color: #769656; }
    .sc-sq.dark .sc-coord-rank,
    .sc-sq.dark .sc-coord-file  { color: #eeeed2; }

    .sc-piece-wrap {
      width: 90%;
      height: 90%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      z-index: 2;
      pointer-events: none;
      transition: transform 0.12s ease;
    }
    .sc-sq.has-piece:hover .sc-piece-wrap {
      transform: translateY(-1px);
    }
    .sc-piece-svg {
      width: 100%;
      height: 100%;
      display: block;
      filter: drop-shadow(0 1.5px 1.2px rgba(0, 0, 0, 0.24));
    }

    .sc-legal-dot {
      position: absolute;
      width: 30%;
      height: 30%;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.16);
      z-index: 3;
      pointer-events: none;
    }
    .sc-legal-ring {
      position: absolute;
      inset: 5%;
      border-radius: 50%;
      border: 6px solid rgba(0, 0, 0, 0.17);
      box-sizing: border-box;
      z-index: 3;
      pointer-events: none;
    }

    .sc-sq-grade {
      position: absolute;
      top: 2px;
      right: 2px;
      z-index: 6;
      pointer-events: none;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.52));
      animation: scBadgePop 0.22s cubic-bezier(0.22, 1.4, 0.36, 1);
    }
    .sc-drag-ghost {
      position: fixed;
      width: 64px;
      height: 64px;
      pointer-events: none;
      z-index: 10099;
      transform: translate(-50%, -50%) scale(1.08);
      filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.55));
    }
    @keyframes scBadgePop {
      from { transform: scale(0.45); opacity: 0; }
      to   { transform: scale(1); opacity: 1; }
    }

    .sc-arrow-layer {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 5;
    }

    .sc-promo-modal {
      position: absolute;
      inset: 0;
      z-index: 12;
      display: none;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.56);
    }
    .sc-promo-modal.open { display: flex; }
    .sc-promo-card {
      background: #262421;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: center;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65);
    }
    .sc-promo-title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #cfcdc9;
    }
    .sc-promo-row {
      display: flex;
      gap: 8px;
    }
    .sc-promo-btn {
      width: 56px;
      height: 56px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #eeeed2;
      cursor: pointer;
      padding: 5px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sc-promo-btn:hover {
      background: #f5f682;
      transform: translateY(-2px);
    }

    .sc-gameover-banner {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      z-index: 11;
      background: rgba(34, 32, 29, 0.96);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 10px;
      padding: 16px 22px;
      text-align: center;
      min-width: 240px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72);
      display: none;
    }
    .sc-gameover-banner.open { display: block; }
    .sc-gameover-title {
      font-size: 19px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 4px;
    }
    .sc-gameover-sub {
      font-size: 13px;
      color: #c7c5c0;
      margin-bottom: 12px;
    }
    .sc-gameover-actions {
      display: flex;
      gap: 8px;
      justify-content: center;
    }

    /* RIGHT SIDEBAR — CHESS.COM GAME REVIEW & BOT CONTROL */
    .sc-right {
      width: 356px;
      flex-shrink: 0;
      background: #262421;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.06);
    }
    .sc-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 14px;
      background: #211f1c;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }
    .sc-title-wrap {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }
    .sc-title {
      font-size: 14.5px;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: #ffffff;
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .sc-opening-label {
      font-size: 11.5px;
      color: #a8a6a1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sc-close-btn {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      border: none;
      background: rgba(255, 255, 255, 0.07);
      color: #d6d4cf;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .sc-close-btn:hover {
      background: rgba(255, 255, 255, 0.16);
      color: #fff;
    }

    /* BOT ELO SECTION */
    .sc-section {
      padding: 10px 14px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }
    .sc-elo-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 6px;
    }
    .sc-elo-label {
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #a8a6a1;
    }
    .sc-elo-readout {
      font-size: 14px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: #ffffff;
    }
    .sc-elo-tier {
      font-size: 11.5px;
      font-weight: 600;
      margin-left: 5px;
    }
    .sc-elo-slider {
      width: 100%;
      accent-color: #81b64c;
      height: 6px;
      cursor: pointer;
      margin: 2px 0 8px;
    }
    .sc-presets {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 4px;
      margin-bottom: 8px;
    }
    .sc-preset-btn {
      padding: 4px 0;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.09);
      background: #33302c;
      color: #d6d4cf;
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
    }
    .sc-preset-btn:hover { background: #3f3c37; color: #fff; }
    .sc-preset-btn.active {
      background: #81b64c;
      border-color: #95cc5e;
      color: #ffffff;
    }

    .sc-setup-row {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .sc-side-group {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      background: #1d1b19;
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
      flex: 1;
    }
    .sc-side-btn {
      border: none;
      border-radius: 4px;
      padding: 6px 4px;
      background: transparent;
      color: #b5b3ae;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .sc-side-btn.active {
      background: #3a3733;
      color: #ffffff;
    }
    .sc-btn-primary {
      border: none;
      border-radius: 6px;
      padding: 7px 14px;
      background: #81b64c;
      box-shadow: 0 3px 0 #4f7a28;
      color: #ffffff;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.12s;
    }
    .sc-btn-primary:hover { background: #93c95b; }
    .sc-btn-primary:active { transform: translateY(1px); box-shadow: 0 2px 0 #4f7a28; }

    /* COACH MOVE REVIEW CARD */
    .sc-coach {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 14px;
      background: #2c2926;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      min-height: 62px;
      box-sizing: border-box;
    }
    .sc-coach-icon {
      flex-shrink: 0;
      margin-top: 2px;
    }
    .sc-coach-body {
      flex: 1;
      min-width: 0;
    }
    .sc-coach-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .sc-coach-title {
      font-size: 13px;
      font-weight: 800;
      color: #ffffff;
    }
    .sc-coach-eval {
      font-size: 11.5px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      padding: 1px 6px;
      border-radius: 4px;
      background: #1d1b19;
      color: #e2e0dc;
    }
    .sc-coach-note {
      font-size: 11.8px;
      line-height: 1.38;
      color: #c7c5c0;
    }

    /* ACCURACY & GRADE COUNTS */
    .sc-acc-bar {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      padding: 8px 14px;
      background: #22201d;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }
    .sc-acc-cell {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #2d2a27;
      border-radius: 6px;
      padding: 5px 9px;
      font-size: 11.5px;
      font-weight: 700;
    }
    .sc-acc-val {
      font-variant-numeric: tabular-nums;
      font-size: 13.5px;
      font-weight: 800;
    }
    .sc-acc-cell.white { color: #f0eeeb; border-left: 3px solid #eeeed2; }
    .sc-acc-cell.black { color: #d6d4cf; border-left: 3px solid #769656; }

    .sc-grade-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 6px 14px;
      background: #211f1c;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      min-height: 28px;
      align-items: center;
    }
    .sc-grade-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #d6d4cf;
    }

    /* MOVE LIST */
    .sc-moves {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 6px 8px;
      min-height: 110px;
      scrollbar-width: thin;
      scrollbar-color: #4a4742 transparent;
    }
    .sc-move-row {
      display: grid;
      grid-template-columns: 30px 1fr 1fr;
      align-items: center;
      font-size: 12.5px;
      border-radius: 4px;
      padding: 2px 4px;
    }
    .sc-move-row:nth-child(even) { background: rgba(255, 255, 255, 0.025); }
    .sc-move-num {
      color: #8c8a85;
      font-variant-numeric: tabular-nums;
      font-size: 11.5px;
      font-weight: 600;
    }
    .sc-move-cell {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 3px 6px;
      border-radius: 4px;
      cursor: pointer;
      font-weight: 700;
      color: #eae8e4;
      white-space: nowrap;
    }
    .sc-move-cell:hover { background: rgba(255, 255, 255, 0.08); }
    .sc-move-cell.active { background: rgba(129, 182, 76, 0.28); color: #ffffff; }
    .sc-moves-empty {
      text-align: center;
      color: #8b8984;
      font-size: 12px;
      padding: 24px 12px;
    }

    /* FOOTER ACTIONS */
    .sc-footer {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      padding: 10px 14px;
      background: #211f1c;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
    }
    .sc-tool-btn {
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 6px;
      padding: 7px 4px;
      background: #33302c;
      color: #e4e2de;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
    }
    .sc-tool-btn:hover { background: #413d38; color: #fff; }
    .sc-tool-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .sc-tool-btn.danger:hover { background: #6b2523; border-color: #ca3431; }

    @media (max-width: 920px) {
      .sc-shell {
        flex-direction: column;
        overflow-y: auto;
        max-height: 95vh;
      }
      .sc-board-stage {
        --sc-board-size: min(460px, 78vw);
      }
      .sc-right {
        width: 100%;
      }
    }
  `;
  document.head.appendChild(style);
}

// =========================================================================
// MAIN MOUNT FUNCTION
// =========================================================================
export function mountStarkChess({ notify, onClose } = {}) {
  injectStyles();
  const audio = createChessAudio();

  const overlay = document.createElement('div');
  overlay.id = 'stark-chess-overlay';
  overlay.innerHTML = `
    <div class="sc-shell" role="dialog" aria-label="Stark Chess Lounge">
      <div class="sc-left">
        <div class="sc-player-bar" data-slot="top">
          <div class="sc-player-id">
            <div class="sc-avatar bot" data-el="top-avatar">AI</div>
            <div class="sc-player-meta">
              <span class="sc-player-name" data-el="top-name">Club Bot</span>
              <span class="sc-player-elo" data-el="top-elo">(1200)</span>
            </div>
            <div class="sc-turn-dot" data-el="top-turn"></div>
          </div>
          <div class="sc-captured" data-el="top-cap"></div>
        </div>

        <div class="sc-board-stage">
          <div class="sc-eval-bar" data-el="eval-bar">
            <div class="sc-eval-fill" data-el="eval-fill"></div>
            <div class="sc-eval-text top" data-el="eval-top"></div>
            <div class="sc-eval-text bottom" data-el="eval-bottom">0.0</div>
          </div>

          <div class="sc-board-wrap">
            <div class="sc-board" data-el="board"></div>
            <svg class="sc-arrow-layer" viewBox="0 0 800 800" data-el="arrows"></svg>

            <div class="sc-promo-modal" data-el="promo-modal">
              <div class="sc-promo-card">
                <div class="sc-promo-title">Promote Pawn</div>
                <div class="sc-promo-row" data-el="promo-row"></div>
              </div>
            </div>

            <div class="sc-gameover-banner" data-el="gameover">
              <div class="sc-gameover-title" data-el="gameover-title">Checkmate</div>
              <div class="sc-gameover-sub" data-el="gameover-sub">White wins</div>
              <div class="sc-gameover-actions">
                <button type="button" class="sc-btn-primary" data-action="rematch">Play Again</button>
                <button type="button" class="sc-tool-btn" data-action="review-dismiss">Review Board</button>
              </div>
            </div>
          </div>
        </div>

        <div class="sc-player-bar" data-slot="bottom">
          <div class="sc-player-id">
            <div class="sc-avatar player" data-el="bot-avatar">TS</div>
            <div class="sc-player-meta">
              <span class="sc-player-name" data-el="bot-name">Tony Stark</span>
              <span class="sc-player-elo" data-el="bot-elo">Penthouse Lounge</span>
            </div>
            <div class="sc-turn-dot" data-el="bot-turn"></div>
          </div>
          <div class="sc-captured" data-el="bot-cap"></div>
        </div>
      </div>

      <div class="sc-right">
        <div class="sc-header">
          <div class="sc-title-wrap">
            <div class="sc-title">Stark Chess · Game Review</div>
            <div class="sc-opening-label" data-el="opening">Starting Position</div>
          </div>
          <button type="button" class="sc-close-btn" data-action="close" title="Close (Esc)">×</button>
        </div>

        <div class="sc-section">
          <div class="sc-elo-top">
            <span class="sc-elo-label">Bot ELO Rating</span>
            <div>
              <span class="sc-elo-readout" data-el="elo-val">1200</span>
              <span class="sc-elo-tier" data-el="elo-tier">Club Player</span>
            </div>
          </div>
          <input type="range" class="sc-elo-slider" data-el="elo-slider" min="250" max="2600" step="50" value="1200" />
          <div class="sc-presets" data-el="presets"></div>
          <div class="sc-setup-row">
            <div class="sc-side-group" data-el="side-group">
              <button type="button" class="sc-side-btn active" data-side="w">White</button>
              <button type="button" class="sc-side-btn" data-side="r">Random</button>
              <button type="button" class="sc-side-btn" data-side="b">Black</button>
            </div>
            <button type="button" class="sc-btn-primary" data-action="new-game">New Game</button>
          </div>
        </div>

        <div class="sc-coach" data-el="coach">
          <div class="sc-coach-icon" data-el="coach-icon"></div>
          <div class="sc-coach-body">
            <div class="sc-coach-head">
              <span class="sc-coach-title" data-el="coach-title">Ready to play</span>
              <span class="sc-coach-eval" data-el="coach-eval">0.0</span>
            </div>
            <div class="sc-coach-note" data-el="coach-note">Pick your Bot ELO above and make the opening move. Every move is graded in real time.</div>
          </div>
        </div>

        <div class="sc-acc-bar">
          <div class="sc-acc-cell white">
            <span>White Acc.</span>
            <span class="sc-acc-val" data-el="acc-w">—</span>
          </div>
          <div class="sc-acc-cell black">
            <span>Black Acc.</span>
            <span class="sc-acc-val" data-el="acc-b">—</span>
          </div>
        </div>

        <div class="sc-grade-strip" data-el="grade-strip"></div>

        <div class="sc-moves" data-el="moves">
          <div class="sc-moves-empty">Moves &amp; Chess.com ratings appear here as you play.</div>
        </div>

        <div class="sc-footer">
          <button type="button" class="sc-tool-btn" data-action="hint">Hint</button>
          <button type="button" class="sc-tool-btn" data-action="undo">Undo</button>
          <button type="button" class="sc-tool-btn" data-action="flip">Flip</button>
          <button type="button" class="sc-tool-btn danger" data-action="resign">Resign</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const $ = (sel) => overlay.querySelector(`[data-el="${sel}"]`);
  const boardEl = $('board');
  const arrowsEl = $('arrows');
  const evalBarEl = $('eval-bar');
  const evalFillEl = $('eval-fill');
  const evalTopEl = $('eval-top');
  const evalBottomEl = $('eval-bottom');
  const eloSliderEl = $('elo-slider');
  const eloValEl = $('elo-val');
  const eloTierEl = $('elo-tier');
  const presetsEl = $('presets');
  const openingEl = $('opening');
  const movesEl = $('moves');
  const coachIconEl = $('coach-icon');
  const coachTitleEl = $('coach-title');
  const coachEvalEl = $('coach-eval');
  const coachNoteEl = $('coach-note');
  const accWEl = $('acc-w');
  const accBEl = $('acc-b');
  const gradeStripEl = $('grade-strip');
  const promoModalEl = $('promo-modal');
  const promoRowEl = $('promo-row');
  const gameoverEl = $('gameover');
  const gameoverTitleEl = $('gameover-title');
  const gameoverSubEl = $('gameover-sub');

  // State
  let isOpen = false;
  let botElo = 1200;
  let sidePref = 'w'; // 'w' | 'b' | 'r'
  let playerColor = 'w';
  let flipped = false;
  let game = createChessGame();
  let snapshots = [game]; // index 0 = initial, index k = state after move k-1
  let analyses = []; // analysis record per move (length = game.history.length)
  let viewIndex = 0; // which snapshot is being inspected (snapshots.length - 1 = live)
  let selectedSq = null;
  let legalForSelected = [];
  let hintArrow = null; // { from, to, color }
  let pendingPromo = null; // { from, to }
  let botThinking = false;
  let botTimer = null;
  let resignedBy = null;
  let lastOpeningName = 'Starting Position';

  // Render ELO preset buttons
  presetsEl.innerHTML = ELO_PRESETS.map(
    (p) => `<button type="button" class="sc-preset-btn" data-elo="${p.elo}" title="${p.name} (${p.title})">${p.elo}</button>`
  ).join('');

  function clearBotTimer() {
    if (botTimer !== null) {
      clearTimeout(botTimer);
      botTimer = null;
    }
    botThinking = false;
  }

  function updateEloDisplay() {
    const prof = getEloProfile(botElo);
    eloSliderEl.value = String(botElo);
    eloValEl.textContent = `${prof.elo} ELO`;
    eloTierEl.textContent = prof.title;
    eloTierEl.style.color = prof.color;
    presetsEl.querySelectorAll('.sc-preset-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.elo) === botElo);
    });
    renderPlayerBars();
  }

  function computeCaptured(state) {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const counts = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    };
    const vals = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    let matW = 0;
    let matB = 0;
    for (let i = 0; i < 64; i++) {
      const p = state.board[i];
      if (!p) continue;
      const t = p.toLowerCase();
      if (t === 'k') continue;
      if (p === p.toUpperCase()) {
        counts.w[t]++;
        matW += vals[t];
      } else {
        counts.b[t]++;
        matB += vals[t];
      }
    }
    // Pieces captured BY white are missing black pieces
    const order = ['q', 'r', 'b', 'n', 'p'];
    const capByWhite = [];
    const capByBlack = [];
    for (const t of order) {
      for (let i = 0; i < Math.max(0, start[t] - counts.b[t]); i++) capByWhite.push(t);
      for (let i = 0; i < Math.max(0, start[t] - counts.w[t]); i++) capByBlack.push(t.toUpperCase());
    }
    return { capByWhite, capByBlack, diff: matW - matB };
  }

  function renderPlayerBars() {
    const state = snapshots[viewIndex] || game;
    const prof = getEloProfile(botElo);
    const botColor = playerColor === 'w' ? 'b' : 'w';
    const topColor = flipped ? 'w' : 'b';
    const bottomColor = flipped ? 'b' : 'w';
    const cap = computeCaptured(state);
    const liveStatus = getGameStatus(game);

    function fillBar(prefix, color) {
      const isBot = color === botColor;
      const avatar = $(`${prefix}-avatar`);
      const nameEl = $(`${prefix}-name`);
      const eloEl = $(`${prefix}-elo`);
      const turnDot = $(`${prefix}-turn`);
      const capEl = $(`${prefix}-cap`);

      avatar.className = `sc-avatar ${isBot ? 'bot' : 'player'}`;
      avatar.textContent = isBot ? (botElo >= 2350 ? 'JV' : 'AI') : 'TS';
      nameEl.textContent = isBot ? prof.name : 'Tony Stark';
      eloEl.textContent = isBot
        ? `(${prof.elo} ELO)${botThinking && viewIndex === snapshots.length - 1 ? ' · thinking…' : ''}`
        : `(${color === 'w' ? 'White' : 'Black'})`;
      turnDot.classList.toggle(
        'active',
        !liveStatus.over && !resignedBy && state.turn === color && viewIndex === snapshots.length - 1
      );

      const capturedList = color === 'w' ? cap.capByWhite : cap.capByBlack;
      const adv = color === 'w' ? cap.diff : -cap.diff;
      capEl.innerHTML =
        capturedList
          .map((p) => `<span class="sc-cap-mini">${pieceSvg(p)}</span>`)
          .join('') + (adv > 0 ? `<span class="sc-mat-diff">+${adv}</span>` : '');
    }

    fillBar('top', topColor);
    fillBar('bot', bottomColor);
  }

  function renderEvalBar() {
    const analysis = viewIndex > 0 ? analyses[viewIndex - 1] : null;
    const whiteCp = analysis ? analysis.evalAfterWhite : 0;
    const winWhite = centipawnsToWinPercent(whiteCp);
    const clampedPct = Math.max(4, Math.min(96, winWhite));
    const display = formatEvalScore(whiteCp);

    evalBarEl.classList.toggle('flipped', flipped);
    evalFillEl.style.height = `${clampedPct}%`;

    const whiteLeading = whiteCp >= 0;
    if (!flipped) {
      evalBottomEl.textContent = whiteLeading ? display : '';
      evalTopEl.textContent = whiteLeading ? '' : display;
    } else {
      evalTopEl.textContent = whiteLeading ? display : '';
      evalBottomEl.textContent = whiteLeading ? '' : display;
    }
  }

  function renderArrows() {
    const arrows = [];
    const analysis = viewIndex > 0 ? analyses[viewIndex - 1] : null;
    // Show Chess.com green best-move arrow automatically on Inaccuracy / Mistake / Miss / Blunder
    if (
      analysis &&
      ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(analysis.gradeId) &&
      analysis.bestMove &&
      (analysis.bestMove.from !== game.history[viewIndex - 1]?.move.from ||
        analysis.bestMove.to !== game.history[viewIndex - 1]?.move.to)
    ) {
      arrows.push({
        from: analysis.bestMove.from,
        to: analysis.bestMove.to,
        color: 'rgba(129, 182, 76, 0.86)',
      });
    }
    if (hintArrow && viewIndex === snapshots.length - 1) {
      arrows.push(hintArrow);
    }

    if (arrows.length === 0) {
      arrowsEl.innerHTML = '';
      return;
    }

    const sqCenter = (sq) => {
      const r = sq >> 3;
      const c = sq & 7;
      const vr = flipped ? 7 - r : r;
      const vc = flipped ? 7 - c : c;
      return { x: vc * 100 + 50, y: vr * 100 + 50 };
    };

    arrowsEl.innerHTML = arrows
      .map((a) => {
        const p1 = sqCenter(a.from);
        const p2 = sqCenter(a.to);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const startX = p1.x + ux * 16;
        const startY = p1.y + uy * 16;
        const tipX = p2.x - ux * 10;
        const tipY = p2.y - uy * 10;
        const headLen = 30;
        const headW = 24;
        const shaftEndX = tipX - ux * headLen;
        const shaftEndY = tipY - uy * headLen;
        const px = -uy;
        const py = ux;
        const leftX = shaftEndX + px * headW;
        const leftY = shaftEndY + py * headW;
        const rightX = shaftEndX - px * headW;
        const rightY = shaftEndY - py * headW;
        return `
          <line x1="${startX}" y1="${startY}" x2="${shaftEndX}" y2="${shaftEndY}" stroke="${a.color}" stroke-width="18" stroke-linecap="round"/>
          <polygon points="${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}" fill="${a.color}"/>
        `;
      })
      .join('');
  }

  function renderBoard() {
    const state = snapshots[viewIndex] || game;
    const isLive = viewIndex === snapshots.length - 1;
    const lastHist = viewIndex > 0 ? game.history[viewIndex - 1] : null;
    const lastAnalysis = viewIndex > 0 ? analyses[viewIndex - 1] : null;
    const checkedColor = isInCheck(state, state.turn) ? state.turn : null;
    const legalTargets = new Map();
    if (isLive && selectedSq !== null) {
      for (const m of legalForSelected) {
        legalTargets.set(m.to, m);
      }
    }

    let html = '';
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;
        const sq = (r << 3) | c;
        const isLight = ((r + c) & 1) === 0;
        const piece = state.board[sq];
        const isLast = lastHist && (lastHist.move.from === sq || lastHist.move.to === sq);
        const isSel = isLive && selectedSq === sq;
        const isCheckKing =
          checkedColor &&
          ((checkedColor === 'w' && piece === 'K') || (checkedColor === 'b' && piece === 'k'));
        const legalMove = legalTargets.get(sq);

        let cls = `sc-sq ${isLight ? 'light' : 'dark'}`;
        if (isLast) cls += ' last-move';
        if (isSel) cls += ' selected';
        if (isCheckKing) cls += ' in-check';
        if (piece) cls += ' has-piece';

        const rankLabel = vc === 0 ? `<span class="sc-coord-rank">${8 - r}</span>` : '';
        const fileLabel = vr === 7 ? `<span class="sc-coord-file">${'abcdefgh'[c]}</span>` : '';
        const pieceHtml = piece ? `<div class="sc-piece-wrap">${pieceSvg(piece)}</div>` : '';
        const legalHtml = legalMove
          ? piece || legalMove.enPassant
            ? '<span class="sc-legal-ring"></span>'
            : '<span class="sc-legal-dot"></span>'
          : '';
        const badgeHtml =
          lastHist && lastHist.move.to === sq && lastAnalysis
            ? `<div class="sc-sq-grade">${renderGradeBadgeSvg(lastAnalysis.gradeId, 23)}</div>`
            : '';

        html += `<div class="${cls}" data-sq="${sq}">${rankLabel}${fileLabel}${pieceHtml}${legalHtml}${badgeHtml}</div>`;
      }
    }
    boardEl.innerHTML = html;
    renderArrows();
    renderEvalBar();
    renderPlayerBars();
  }

  function renderCoachAndStats() {
    openingEl.textContent = lastOpeningName || 'Standard Game';

    const analysis = viewIndex > 0 ? analyses[viewIndex - 1] : null;
    if (!analysis) {
      coachIconEl.innerHTML = renderGradeBadgeSvg('best', 32);
      coachTitleEl.textContent =
        playerColor === 'w' ? 'Your move as White' : 'Bot opens as White';
      coachEvalEl.textContent = '0.0';
      coachNoteEl.textContent =
        'Adjust Bot ELO anytime above. Every move is analyzed with Chess.com ratings and best-move suggestions.';
    } else {
      coachIconEl.innerHTML = renderGradeBadgeSvg(analysis.gradeId, 34);
      coachTitleEl.textContent = `${analysis.san} — ${analysis.grade.label}`;
      coachTitleEl.style.color = analysis.grade.color;
      coachEvalEl.textContent = analysis.evalDisplay;
      coachNoteEl.textContent = analysis.coachNote;
    }

    const wMoves = analyses.filter((a) => a.color === 'w');
    const bMoves = analyses.filter((a) => a.color === 'b');
    accWEl.textContent = wMoves.length ? `${computeAccuracy(analyses, 'w').toFixed(1)}%` : '—';
    accBEl.textContent = bMoves.length ? `${computeAccuracy(analyses, 'b').toFixed(1)}%` : '—';

    // Player grade summary chips
    const counts = {};
    for (const a of analyses) {
      if (a.color !== playerColor) continue;
      counts[a.gradeId] = (counts[a.gradeId] || 0) + 1;
    }
    const order = [
      'brilliant',
      'great',
      'best',
      'excellent',
      'good',
      'book',
      'inaccuracy',
      'mistake',
      'miss',
      'blunder',
    ];
    const activeGrades = order.filter((id) => counts[id] > 0);
    if (activeGrades.length === 0) {
      gradeStripEl.innerHTML =
        '<span style="font-size:11px;color:#8e8c87;">Your move grades summary will build here</span>';
    } else {
      gradeStripEl.innerHTML = activeGrades
        .map(
          (id) =>
            `<span class="sc-grade-chip" title="${MOVE_GRADES[id].label}">${renderGradeBadgeSvg(id, 16)}<span>${counts[id]}</span></span>`
        )
        .join('');
    }
  }

  function renderMoveList() {
    if (game.history.length === 0) {
      movesEl.innerHTML =
        '<div class="sc-moves-empty">Moves &amp; Chess.com ratings appear here as you play.</div>';
      return;
    }
    let html = '';
    for (let i = 0; i < game.history.length; i += 2) {
      const num = (i >> 1) + 1;
      const wHist = game.history[i];
      const wAn = analyses[i];
      const bHist = game.history[i + 1];
      const bAn = analyses[i + 1];

      const wCell = wHist
        ? `<div class="sc-move-cell ${viewIndex === i + 1 ? 'active' : ''}" data-ply="${i + 1}">
            ${wAn ? renderGradeBadgeSvg(wAn.gradeId, 16) : ''}
            <span>${wHist.san}</span>
          </div>`
        : '<div></div>';

      const bCell = bHist
        ? `<div class="sc-move-cell ${viewIndex === i + 2 ? 'active' : ''}" data-ply="${i + 2}">
            ${bAn ? renderGradeBadgeSvg(bAn.gradeId, 16) : ''}
            <span>${bHist.san}</span>
          </div>`
        : '<div></div>';

      html += `<div class="sc-move-row"><span class="sc-move-num">${num}.</span>${wCell}${bCell}</div>`;
    }
    movesEl.innerHTML = html;
    movesEl.scrollTop = movesEl.scrollHeight;
  }

  function renderAll() {
    renderBoard();
    renderCoachAndStats();
    renderMoveList();
  }

  function checkAndShowGameOver() {
    if (resignedBy) {
      const winner = resignedBy === 'w' ? 'Black' : 'White';
      gameoverTitleEl.textContent = `${winner} Wins`;
      gameoverSubEl.textContent = `${resignedBy === 'w' ? 'White' : 'Black'} resigned · Accuracy W ${accWEl.textContent} / B ${accBEl.textContent}`;
      gameoverEl.classList.add('open');
      return true;
    }
    const status = getGameStatus(game);
    if (status.over) {
      gameoverTitleEl.textContent =
        status.reason === 'checkmate'
          ? status.winner === playerColor
            ? 'Victory by Checkmate!'
            : 'Checkmate'
          : 'Draw';
      gameoverSubEl.textContent = `${status.label} · Accuracy W ${accWEl.textContent} / B ${accBEl.textContent}`;
      gameoverEl.classList.add('open');
      audio.gameOver();
      return true;
    }
    gameoverEl.classList.remove('open');
    return false;
  }

  function commitMove(moveObj) {
    const stateBefore = game;
    const next = applyMove(stateBefore, moveObj);
    if (!next) return false;

    const analysis = analyzeMove(stateBefore, moveObj, next, { depth: 2 });
    if (analysis.openingName) {
      lastOpeningName = analysis.openingName;
    }

    game = next;
    snapshots.push(game);
    analyses.push(analysis);
    viewIndex = snapshots.length - 1;
    selectedSq = null;
    legalForSelected = [];
    hintArrow = null;

    // Audio feedback
    if (analysis.gradeId === 'brilliant') {
      audio.brilliant();
    } else if (isInCheck(game, game.turn)) {
      audio.check();
    } else if (moveObj.castle) {
      audio.castle();
    } else if (moveObj.captured) {
      audio.capture();
    } else {
      audio.move();
    }

    renderAll();
    const ended = checkAndShowGameOver();
    if (!ended && game.turn !== playerColor) {
      scheduleBotReply();
    }
    return true;
  }

  function scheduleBotReply() {
    clearBotTimer();
    const status = getGameStatus(game);
    if (status.over || resignedBy) return;
    botThinking = true;
    renderPlayerBars();
    const delayMs = 260 + Math.floor(Math.random() * 190);
    botTimer = setTimeout(() => {
      botTimer = null;
      botThinking = false;
      if (!isOpen && snapshots.length === 1) return;
      const pick = chooseBotMove(game, botElo);
      if (pick && pick.move) {
        commitMove(pick.move);
      } else {
        renderAll();
      }
    }, delayMs);
  }

  function openPromotionPicker(from, to) {
    pendingPromo = { from, to };
    const choices = ['q', 'r', 'b', 'n'];
    promoRowEl.innerHTML = choices
      .map((p) => {
        const pieceChar = playerColor === 'w' ? p.toUpperCase() : p;
        return `<button type="button" class="sc-promo-btn" data-promo="${p}">${pieceSvg(pieceChar)}</button>`;
      })
      .join('');
    promoModalEl.classList.add('open');
  }

  function handleSquareClick(sq) {
    if (botThinking || pendingPromo || resignedBy) return;
    // Jump back to live board if viewing history
    if (viewIndex !== snapshots.length - 1) {
      viewIndex = snapshots.length - 1;
      renderAll();
      return;
    }
    const status = getGameStatus(game);
    if (status.over || game.turn !== playerColor) return;

    const clickedPiece = game.board[sq];

    // Execute legal move if target square matches
    if (selectedSq !== null) {
      const matching = legalForSelected.filter((m) => m.to === sq);
      if (matching.length > 0) {
        if (matching.some((m) => m.promotion)) {
          openPromotionPicker(selectedSq, sq);
        } else {
          commitMove(matching[0]);
        }
        return;
      }
    }

    // Select own piece
    if (clickedPiece && pieceColor(clickedPiece) === playerColor) {
      if (selectedSq === sq) {
        selectedSq = null;
        legalForSelected = [];
      } else {
        selectedSq = sq;
        legalForSelected = getLegalMoves(game, sq);
      }
      renderBoard();
    } else {
      selectedSq = null;
      legalForSelected = [];
      renderBoard();
    }
  }

  function startNewGame() {
    clearBotTimer();
    resignedBy = null;
    pendingPromo = null;
    promoModalEl.classList.remove('open');
    gameoverEl.classList.remove('open');

    if (sidePref === 'r') {
      playerColor = Math.random() < 0.5 ? 'w' : 'b';
    } else {
      playerColor = sidePref;
    }
    flipped = playerColor === 'b';
    game = createChessGame();
    snapshots = [game];
    analyses = [];
    viewIndex = 0;
    selectedSq = null;
    legalForSelected = [];
    hintArrow = null;
    lastOpeningName = 'Starting Position';

    renderAll();
    if (playerColor === 'b') {
      scheduleBotReply();
    }
  }

  function undoTurn() {
    clearBotTimer();
    if (snapshots.length <= 1) return;
    resignedBy = null;
    gameoverEl.classList.remove('open');

    // Undo back to player's turn (usually 2 plies, or 1 if bot hasn't moved yet)
    let pliesToUndo = 1;
    if (game.turn === playerColor && snapshots.length >= 3) {
      pliesToUndo = 2;
    }
    snapshots = snapshots.slice(0, snapshots.length - pliesToUndo);
    analyses = analyses.slice(0, analyses.length - pliesToUndo);
    game = snapshots[snapshots.length - 1];
    viewIndex = snapshots.length - 1;
    selectedSq = null;
    legalForSelected = [];
    hintArrow = null;
    renderAll();
    if (game.turn !== playerColor && snapshots.length === 1) {
      scheduleBotReply();
    }
  }

  function showHint() {
    if (botThinking || resignedBy) return;
    viewIndex = snapshots.length - 1;
    const status = getGameStatus(game);
    if (status.over || game.turn !== playerColor) return;
    const res = searchBestMove(game, { depth: 2, quiescenceDepth: 3 });
    if (res.bestMove) {
      hintArrow = {
        from: res.bestMove.from,
        to: res.bestMove.to,
        color: 'rgba(27, 172, 166, 0.88)',
      };
      coachTitleEl.textContent = `Hint: ${squareName(res.bestMove.from)} → ${squareName(res.bestMove.to)}`;
      coachTitleEl.style.color = '#1baca6';
      coachNoteEl.textContent = `Engine recommends moving from ${squareName(res.bestMove.from)} to ${squareName(res.bestMove.to)}.`;
      renderBoard();
    }
  }

  // Event bindings (click-to-move + smooth pointer drag-and-drop)
  let dragFromSq = null;
  let dragGhost = null;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let suppressNextClick = false;

  function clearDrag() {
    if (dragGhost) {
      dragGhost.remove();
      dragGhost = null;
    }
    dragFromSq = null;
    dragMoved = false;
  }

  boardEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || botThinking || pendingPromo || resignedBy) return;
    if (viewIndex !== snapshots.length - 1) return;
    if (getGameStatus(game).over || game.turn !== playerColor) return;
    const sqEl = e.target.closest('.sc-sq');
    if (!sqEl) return;
    const sq = Number(sqEl.dataset.sq);
    const piece = game.board[sq];
    if (!piece || pieceColor(piece) !== playerColor) return;

    dragFromSq = sq;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    selectedSq = sq;
    legalForSelected = getLegalMoves(game, sq);
    renderBoard();
  });

  window.addEventListener('pointermove', (e) => {
    if (dragFromSq === null) return;
    if (!dragMoved && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 6) {
      dragMoved = true;
      const piece = game.board[dragFromSq];
      if (piece) {
        dragGhost = document.createElement('div');
        dragGhost.className = 'sc-drag-ghost';
        dragGhost.innerHTML = pieceSvg(piece);
        document.body.appendChild(dragGhost);
      }
    }
    if (dragGhost) {
      dragGhost.style.left = `${e.clientX}px`;
      dragGhost.style.top = `${e.clientY}px`;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (dragFromSq === null) return;
    const wasDrag = dragMoved;
    const fromSq = dragFromSq;
    clearDrag();
    if (!wasDrag) return;
    suppressNextClick = true;
    setTimeout(() => {
      suppressNextClick = false;
    }, 30);
    const elUnder = document.elementFromPoint(e.clientX, e.clientY);
    const targetSqEl = elUnder ? elUnder.closest('.sc-sq') : null;
    if (!targetSqEl) return;
    const toSq = Number(targetSqEl.dataset.sq);
    if (toSq === fromSq) return;
    const matching = getLegalMoves(game, fromSq).filter((m) => m.to === toSq);
    if (matching.length > 0) {
      if (matching.some((m) => m.promotion)) {
        openPromotionPicker(fromSq, toSq);
      } else {
        commitMove(matching[0]);
      }
    }
  });

  boardEl.addEventListener('click', (e) => {
    if (suppressNextClick) return;
    const sqEl = e.target.closest('.sc-sq');
    if (!sqEl) return;
    handleSquareClick(Number(sqEl.dataset.sq));
  });

  promoRowEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.sc-promo-btn');
    if (!btn || !pendingPromo) return;
    const promo = btn.dataset.promo;
    const { from, to } = pendingPromo;
    const match = getLegalMoves(game, from).find(
      (m) => m.to === to && m.promotion === promo
    );
    pendingPromo = null;
    promoModalEl.classList.remove('open');
    if (match) commitMove(match);
  });

  movesEl.addEventListener('click', (e) => {
    const cell = e.target.closest('.sc-move-cell');
    if (!cell) return;
    const ply = Number(cell.dataset.ply);
    if (!Number.isNaN(ply) && ply >= 0 && ply < snapshots.length) {
      viewIndex = ply;
      selectedSq = null;
      legalForSelected = [];
      renderAll();
    }
  });

  eloSliderEl.addEventListener('input', () => {
    botElo = Number(eloSliderEl.value);
    updateEloDisplay();
  });

  presetsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.sc-preset-btn');
    if (!btn) return;
    botElo = Number(btn.dataset.elo);
    updateEloDisplay();
  });

  $('side-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.sc-side-btn');
    if (!btn) return;
    sidePref = btn.dataset.side;
    $('side-group')
      .querySelectorAll('.sc-side-btn')
      .forEach((b) => b.classList.toggle('active', b === btn));
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      close();
      return;
    }
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const act = actionEl.dataset.action;
    if (act === 'close') close();
    else if (act === 'new-game' || act === 'rematch') startNewGame();
    else if (act === 'review-dismiss') gameoverEl.classList.remove('open');
    else if (act === 'undo') undoTurn();
    else if (act === 'flip') {
      flipped = !flipped;
      renderBoard();
    } else if (act === 'hint') showHint();
    else if (act === 'resign') {
      if (getGameStatus(game).over || resignedBy) return;
      clearBotTimer();
      resignedBy = playerColor;
      checkAndShowGameOver();
      renderAll();
    }
  });

  function open() {
    if (isOpen) return;
    isOpen = true;
    overlay.classList.add('open');
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {}
    }
    updateEloDisplay();
    renderAll();
    notify?.('Stark Chess Lounge', `Bot set to ${botElo} ELO — Play & review every move`);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    clearBotTimer();
    overlay.classList.remove('open');
    onClose?.();
  }

  // Initial render
  updateEloDisplay();
  renderAll();

  return {
    open,
    close,
    get isOpen() {
      return isOpen;
    },
    setElo(elo) {
      botElo = Math.max(250, Math.min(2600, Math.round(elo)));
      updateEloDisplay();
    },
    getElo() {
      return botElo;
    },
    startNewGame,
    playUci(uci, waitForBot = false) {
      const legal = getLegalMoves(game);
      const match = legal.find(
        (m) => squareName(m.from) + squareName(m.to) + (m.promotion || '') === uci.toLowerCase()
      );
      if (!match) return false;
      const ok = commitMove(match);
      if (ok && !waitForBot && botTimer !== null) {
        // Allow immediate bot move in automated test calls when requested
        clearBotTimer();
        const pick = chooseBotMove(game, botElo);
        if (pick && pick.move) commitMove(pick.move);
      }
      return ok;
    },
    getState() {
      return {
        isOpen,
        botElo,
        playerColor,
        moveCount: game.history.length,
        lastAnalysis: analyses[analyses.length - 1] || null,
        analyses: analyses.slice(),
        whiteAccuracy: computeAccuracy(analyses, 'w'),
        blackAccuracy: computeAccuracy(analyses, 'b'),
      };
    },
  };
}
