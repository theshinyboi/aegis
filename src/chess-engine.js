// Pure FIDE Chess Engine, Adjustable ELO Bot (250–2600), Opening Book,
// and Chess.com-inspired Move Classifier & CAPS Accuracy Calculator.

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const MOVE_GRADES = {
  brilliant: {
    id: 'brilliant',
    label: 'Brilliant',
    symbol: '!!',
    color: '#1baca6',
    bg: '#1baca6',
    text: '#ffffff',
    order: 0,
  },
  great: {
    id: 'great',
    label: 'Great',
    symbol: '!',
    color: '#5c8bb0',
    bg: '#5c8bb0',
    text: '#ffffff',
    order: 1,
  },
  best: {
    id: 'best',
    label: 'Best',
    symbol: '★',
    color: '#96bc4b',
    bg: '#81b64c',
    text: '#ffffff',
    order: 2,
  },
  excellent: {
    id: 'excellent',
    label: 'Excellent',
    symbol: '✓',
    color: '#96bc4b',
    bg: '#96bc4b',
    text: '#ffffff',
    order: 3,
  },
  good: {
    id: 'good',
    label: 'Good',
    symbol: '✓',
    color: '#96af8b',
    bg: '#95b776',
    text: '#ffffff',
    order: 4,
  },
  book: {
    id: 'book',
    label: 'Book',
    symbol: 'B',
    color: '#a88865',
    bg: '#a88865',
    text: '#ffffff',
    order: 5,
  },
  inaccuracy: {
    id: 'inaccuracy',
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f7c631',
    bg: '#f7c631',
    text: '#1f1d1a',
    order: 6,
  },
  mistake: {
    id: 'mistake',
    label: 'Mistake',
    symbol: '?',
    color: '#e6912c',
    bg: '#e58f2a',
    text: '#ffffff',
    order: 7,
  },
  miss: {
    id: 'miss',
    label: 'Miss',
    symbol: '✕',
    color: '#ff7769',
    bg: '#ff7769',
    text: '#ffffff',
    order: 8,
  },
  blunder: {
    id: 'blunder',
    label: 'Blunder',
    symbol: '??',
    color: '#ca3431',
    bg: '#ca3431',
    text: '#ffffff',
    order: 9,
  },
};

export const ELO_PRESETS = [
  { elo: 400, name: 'Martin', title: 'Beginner' },
  { elo: 800, name: 'Elena', title: 'Novice' },
  { elo: 1200, name: 'Nelson', title: 'Club' },
  { elo: 1600, name: 'Antonio', title: 'Intermediate' },
  { elo: 2000, name: 'Wally', title: 'Master' },
  { elo: 2400, name: 'J.A.R.V.I.S.', title: 'Grandmaster' },
];

export function getEloProfile(elo) {
  const clamped = Math.max(250, Math.min(2600, Math.round(elo)));
  if (clamped < 600) return { elo: clamped, name: 'Starter Bot', title: 'Beginner', color: '#96af8b' };
  if (clamped < 1000) return { elo: clamped, name: 'Casual Bot', title: 'Novice', color: '#81b64c' };
  if (clamped < 1400) return { elo: clamped, name: 'Club Bot', title: 'Club Player', color: '#5c8bb0' };
  if (clamped < 1800) return { elo: clamped, name: 'Tactical Bot', title: 'Intermediate', color: '#1baca6' };
  if (clamped < 2150) return { elo: clamped, name: 'Stark Expert', title: 'Candidate Master', color: '#e6912c' };
  if (clamped < 2400) return { elo: clamped, name: 'F.R.I.D.A.Y.', title: 'Master', color: '#ca3431' };
  return { elo: clamped, name: 'J.A.R.V.I.S.', title: 'Grandmaster', color: '#f7c631' };
}

const FILES = 'abcdefgh';
const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const MATE_SCORE = 30000;

// Piece-square tables (from White's perspective, index 0 = a8 .. 63 = h1)
const PST_PAWN_MG = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 12, 22, 32, 32, 22, 12, 12,
  6, 6, 12, 27, 27, 12, 6, 6,
  0, 0, 4, 24, 24, 4, 0, 0,
  5, -4, -8, 2, 2, -8, -4, 5,
  5, 10, 10, -22, -22, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_PAWN_EG = [
  0, 0, 0, 0, 0, 0, 0, 0,
  80, 80, 80, 80, 80, 80, 80, 80,
  50, 50, 50, 50, 50, 50, 50, 50,
  30, 30, 30, 30, 30, 30, 30, 30,
  16, 16, 16, 16, 16, 16, 16, 16,
  6, 6, 6, 6, 6, 6, 6, 6,
  4, 4, 4, 4, 4, 4, 4, 4,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 2, 2, 0, -20, -40,
  -30, 4, 14, 18, 18, 14, 4, -30,
  -30, 6, 18, 24, 24, 18, 6, -30,
  -30, 2, 16, 22, 22, 16, 2, -30,
  -30, 6, 12, 16, 16, 12, 6, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 8, 14, 14, 8, 6, -10,
  -10, 2, 12, 14, 14, 12, 2, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const PST_ROOK = [
  0, 0, 2, 4, 4, 2, 0, 0,
  8, 14, 14, 14, 14, 14, 14, 8,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 4, 10, 10, 4, 0, 0,
];

const PST_QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 6, 6, 5, 0, -5,
  0, 0, 5, 6, 6, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const PST_KING_MG = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  18, 22, 0, 0, 0, 0, 22, 18,
  20, 32, 12, 0, 0, 12, 32, 20,
];

const PST_KING_EG = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30,
  -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

export function squareName(sq) {
  const r = sq >> 3;
  const c = sq & 7;
  return FILES[c] + String(8 - r);
}

export function parseSquare(str) {
  if (!str || str.length < 2) return -1;
  const c = FILES.indexOf(str[0].toLowerCase());
  const rank = parseInt(str[1], 10);
  if (c < 0 || Number.isNaN(rank) || rank < 1 || rank > 8) return -1;
  return ((8 - rank) << 3) | c;
}

export function pieceColor(piece) {
  if (!piece) return null;
  return piece === piece.toUpperCase() ? 'w' : 'b';
}

export function pieceType(piece) {
  return piece ? piece.toLowerCase() : null;
}

export function oppositeColor(color) {
  return color === 'w' ? 'b' : 'w';
}

function mirrorSquare(sq) {
  const r = sq >> 3;
  const c = sq & 7;
  return ((7 - r) << 3) | c;
}

export function positionKey(state) {
  let rows = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = state.board[(r << 3) | c];
      if (!p) {
        empty++;
      } else {
        if (empty) {
          rows += empty;
          empty = 0;
        }
        rows += p;
      }
    }
    if (empty) rows += empty;
    if (r < 7) rows += '/';
  }
  const c = state.castling;
  const castleStr =
    (c.wK ? 'K' : '') + (c.wQ ? 'Q' : '') + (c.bK ? 'k' : '') + (c.bQ ? 'q' : '') || '-';
  const epStr = state.ep !== null ? squareName(state.ep) : '-';
  return `${rows} ${state.turn} ${castleStr} ${epStr}`;
}

export function toFen(state) {
  return `${positionKey(state)} ${state.halfmove} ${state.fullmove}`;
}

export function parseFen(fen = INITIAL_FEN) {
  const parts = fen.trim().split(/\s+/);
  const board = new Array(64).fill(null);
  const rows = parts[0].split('/');
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += parseInt(ch, 10);
      } else {
        board[(r << 3) | c] = ch;
        c++;
      }
    }
  }
  const turn = parts[1] === 'b' ? 'b' : 'w';
  const castlePart = parts[2] || '-';
  const castling = {
    wK: castlePart.includes('K'),
    wQ: castlePart.includes('Q'),
    bK: castlePart.includes('k'),
    bQ: castlePart.includes('q'),
  };
  const ep = parts[3] && parts[3] !== '-' ? parseSquare(parts[3]) : null;
  const halfmove = parseInt(parts[4] || '0', 10) || 0;
  const fullmove = parseInt(parts[5] || '1', 10) || 1;
  const state = {
    board,
    turn,
    castling,
    ep: ep >= 0 ? ep : null,
    halfmove,
    fullmove,
    history: [],
    positionCounts: {},
  };
  const key = positionKey(state);
  state.positionCounts[key] = 1;
  return state;
}

export function createChessGame(fen = INITIAL_FEN) {
  return parseFen(fen);
}

export function cloneState(state) {
  return {
    board: state.board.slice(),
    turn: state.turn,
    castling: { ...state.castling },
    ep: state.ep,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
    history: state.history.slice(),
    positionCounts: { ...state.positionCounts },
  };
}

const KNIGHT_OFFSETS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_OFFSETS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function findKing(board, color) {
  const target = color === 'w' ? 'K' : 'k';
  for (let i = 0; i < 64; i++) {
    if (board[i] === target) return i;
  }
  return -1;
}

export function isSquareAttacked(board, sq, byColor) {
  const r = sq >> 3;
  const c = sq & 7;

  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1;
  const pawnPiece = byColor === 'w' ? 'P' : 'p';
  const pr = r + pawnDir;
  if (pr >= 0 && pr < 8) {
    if (c > 0 && board[(pr << 3) | (c - 1)] === pawnPiece) return true;
    if (c < 7 && board[(pr << 3) | (c + 1)] === pawnPiece) return true;
  }

  // Knight attacks
  const knightPiece = byColor === 'w' ? 'N' : 'n';
  for (let i = 0; i < 8; i++) {
    const nr = r + KNIGHT_OFFSETS[i][0];
    const nc = c + KNIGHT_OFFSETS[i][1];
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      if (board[(nr << 3) | nc] === knightPiece) return true;
    }
  }

  // King attacks
  const kingPiece = byColor === 'w' ? 'K' : 'k';
  for (let i = 0; i < 8; i++) {
    const kr = r + KING_OFFSETS[i][0];
    const kc = c + KING_OFFSETS[i][1];
    if (kr >= 0 && kr < 8 && kc >= 0 && kc < 8) {
      if (board[(kr << 3) | kc] === kingPiece) return true;
    }
  }

  // Bishop / Queen diagonals
  const bishopPiece = byColor === 'w' ? 'B' : 'b';
  const queenPiece = byColor === 'w' ? 'Q' : 'q';
  for (let d = 0; d < 4; d++) {
    let dr = r + BISHOP_DIRS[d][0];
    let dc = c + BISHOP_DIRS[d][1];
    while (dr >= 0 && dr < 8 && dc >= 0 && dc < 8) {
      const p = board[(dr << 3) | dc];
      if (p) {
        if (p === bishopPiece || p === queenPiece) return true;
        break;
      }
      dr += BISHOP_DIRS[d][0];
      dc += BISHOP_DIRS[d][1];
    }
  }

  // Rook / Queen orthogonals
  const rookPiece = byColor === 'w' ? 'R' : 'r';
  for (let d = 0; d < 4; d++) {
    let dr = r + ROOK_DIRS[d][0];
    let dc = c + ROOK_DIRS[d][1];
    while (dr >= 0 && dr < 8 && dc >= 0 && dc < 8) {
      const p = board[(dr << 3) | dc];
      if (p) {
        if (p === rookPiece || p === queenPiece) return true;
        break;
      }
      dr += ROOK_DIRS[d][0];
      dc += ROOK_DIRS[d][1];
    }
  }

  return false;
}

export function isInCheck(state, color = state.turn) {
  const kingSq = findKing(state.board, color);
  if (kingSq < 0) return false;
  return isSquareAttacked(state.board, kingSq, oppositeColor(color));
}

function generatePseudoLegalMoves(state, capturesOnly = false) {
  const moves = [];
  const { board, turn, castling, ep } = state;
  const enemy = oppositeColor(turn);

  for (let sq = 0; sq < 64; sq++) {
    const piece = board[sq];
    if (!piece || pieceColor(piece) !== turn) continue;
    const type = piece.toLowerCase();
    const r = sq >> 3;
    const c = sq & 7;

    if (type === 'p') {
      const dir = turn === 'w' ? -1 : 1;
      const startRank = turn === 'w' ? 6 : 1;
      const promoRank = turn === 'w' ? 0 : 7;
      const oneStepR = r + dir;

      // Forward push
      if (!capturesOnly && oneStepR >= 0 && oneStepR < 8) {
        const to = (oneStepR << 3) | c;
        if (!board[to]) {
          if (oneStepR === promoRank) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              moves.push({ from: sq, to, piece, promotion: promo });
            }
          } else {
            moves.push({ from: sq, to, piece });
            if (r === startRank) {
              const twoStep = ((r + 2 * dir) << 3) | c;
              if (!board[twoStep]) {
                moves.push({ from: sq, to: twoStep, piece, doublePush: true });
              }
            }
          }
        }
      }

      // Captures & En Passant
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (nc < 0 || nc > 7 || oneStepR < 0 || oneStepR > 7) continue;
        const to = (oneStepR << 3) | nc;
        const target = board[to];
        if (target && pieceColor(target) === enemy) {
          if (oneStepR === promoRank) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              moves.push({ from: sq, to, piece, captured: target, promotion: promo });
            }
          } else {
            moves.push({ from: sq, to, piece, captured: target });
          }
        } else if (ep !== null && to === ep) {
          const capSq = (r << 3) | nc;
          const capPiece = board[capSq];
          if (capPiece && pieceColor(capPiece) === enemy && capPiece.toLowerCase() === 'p') {
            moves.push({ from: sq, to, piece, captured: capPiece, enPassant: true });
          }
        }
      }
    } else if (type === 'n') {
      for (let i = 0; i < 8; i++) {
        const nr = r + KNIGHT_OFFSETS[i][0];
        const nc = c + KNIGHT_OFFSETS[i][1];
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const to = (nr << 3) | nc;
        const target = board[to];
        if (!target) {
          if (!capturesOnly) moves.push({ from: sq, to, piece });
        } else if (pieceColor(target) === enemy) {
          moves.push({ from: sq, to, piece, captured: target });
        }
      }
    } else if (type === 'b' || type === 'r' || type === 'q') {
      const dirs =
        type === 'b' ? BISHOP_DIRS : type === 'r' ? ROOK_DIRS : BISHOP_DIRS.concat(ROOK_DIRS);
      for (let d = 0; d < dirs.length; d++) {
        let nr = r + dirs[d][0];
        let nc = c + dirs[d][1];
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = (nr << 3) | nc;
          const target = board[to];
          if (!target) {
            if (!capturesOnly) moves.push({ from: sq, to, piece });
          } else {
            if (pieceColor(target) === enemy) {
              moves.push({ from: sq, to, piece, captured: target });
            }
            break;
          }
          nr += dirs[d][0];
          nc += dirs[d][1];
        }
      }
    } else if (type === 'k') {
      for (let i = 0; i < 8; i++) {
        const nr = r + KING_OFFSETS[i][0];
        const nc = c + KING_OFFSETS[i][1];
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
        const to = (nr << 3) | nc;
        const target = board[to];
        if (!target) {
          if (!capturesOnly) moves.push({ from: sq, to, piece });
        } else if (pieceColor(target) === enemy) {
          moves.push({ from: sq, to, piece, captured: target });
        }
      }

      // Castling
      if (!capturesOnly) {
        if (turn === 'w' && sq === 60) {
          if (
            castling.wK &&
            board[63] === 'R' &&
            !board[61] &&
            !board[62] &&
            !isSquareAttacked(board, 60, 'b') &&
            !isSquareAttacked(board, 61, 'b') &&
            !isSquareAttacked(board, 62, 'b')
          ) {
            moves.push({ from: 60, to: 62, piece, castle: 'K' });
          }
          if (
            castling.wQ &&
            board[56] === 'R' &&
            !board[59] &&
            !board[58] &&
            !board[57] &&
            !isSquareAttacked(board, 60, 'b') &&
            !isSquareAttacked(board, 59, 'b') &&
            !isSquareAttacked(board, 58, 'b')
          ) {
            moves.push({ from: 60, to: 58, piece, castle: 'Q' });
          }
        } else if (turn === 'b' && sq === 4) {
          if (
            castling.bK &&
            board[7] === 'r' &&
            !board[5] &&
            !board[6] &&
            !isSquareAttacked(board, 4, 'w') &&
            !isSquareAttacked(board, 5, 'w') &&
            !isSquareAttacked(board, 6, 'w')
          ) {
            moves.push({ from: 4, to: 6, piece, castle: 'k' });
          }
          if (
            castling.bQ &&
            board[0] === 'r' &&
            !board[3] &&
            !board[2] &&
            !board[1] &&
            !isSquareAttacked(board, 4, 'w') &&
            !isSquareAttacked(board, 3, 'w') &&
            !isSquareAttacked(board, 2, 'w')
          ) {
            moves.push({ from: 4, to: 2, piece, castle: 'q' });
          }
        }
      }
    }
  }
  return moves;
}

function applyMoveFast(state, move) {
  const board = state.board.slice();
  const castling = { ...state.castling };
  const turn = state.turn;
  const enemy = oppositeColor(turn);
  const movedPiece = move.promotion
    ? turn === 'w'
      ? move.promotion.toUpperCase()
      : move.promotion.toLowerCase()
    : move.piece;

  board[move.from] = null;
  if (move.enPassant) {
    const capSq = ((move.from >> 3) << 3) | (move.to & 7);
    board[capSq] = null;
  }
  board[move.to] = movedPiece;

  if (move.castle === 'K') {
    board[63] = null;
    board[61] = 'R';
  } else if (move.castle === 'Q') {
    board[56] = null;
    board[59] = 'R';
  } else if (move.castle === 'k') {
    board[7] = null;
    board[5] = 'r';
  } else if (move.castle === 'q') {
    board[0] = null;
    board[3] = 'r';
  }

  // Update castling rights
  if (move.from === 60 || move.to === 60) {
    castling.wK = false;
    castling.wQ = false;
  }
  if (move.from === 4 || move.to === 4) {
    castling.bK = false;
    castling.bQ = false;
  }
  if (move.from === 63 || move.to === 63) castling.wK = false;
  if (move.from === 56 || move.to === 56) castling.wQ = false;
  if (move.from === 7 || move.to === 7) castling.bK = false;
  if (move.from === 0 || move.to === 0) castling.bQ = false;

  let ep = null;
  if (move.doublePush) {
    ep = (move.from + move.to) >> 1;
  }

  const resetHalf = move.piece.toLowerCase() === 'p' || Boolean(move.captured);

  return {
    board,
    turn: enemy,
    castling,
    ep,
    halfmove: resetHalf ? 0 : state.halfmove + 1,
    fullmove: turn === 'b' ? state.fullmove + 1 : state.fullmove,
    history: state.history,
    positionCounts: state.positionCounts,
  };
}

export function getLegalMoves(state, fromSq = null, capturesOnly = false) {
  const pseudo = generatePseudoLegalMoves(state, capturesOnly);
  const legal = [];
  const turn = state.turn;
  for (let i = 0; i < pseudo.length; i++) {
    const m = pseudo[i];
    if (fromSq !== null && m.from !== fromSq) continue;
    const next = applyMoveFast(state, m);
    if (!isInCheck(next, turn)) {
      legal.push(m);
    }
  }
  return legal;
}

export function moveToUci(move) {
  return squareName(move.from) + squareName(move.to) + (move.promotion || '');
}

export function formatMoveSan(stateBefore, move, legalMovesCache = null) {
  if (move.castle === 'K' || move.castle === 'k') {
    const next = applyMoveFast(stateBefore, move);
    return 'O-O' + checkSuffix(next);
  }
  if (move.castle === 'Q' || move.castle === 'q') {
    const next = applyMoveFast(stateBefore, move);
    return 'O-O-O' + checkSuffix(next);
  }
  const type = move.piece.toLowerCase();
  const dest = squareName(move.to);
  let san = '';
  if (type === 'p') {
    if (move.captured) {
      san += FILES[move.from & 7] + 'x';
    }
    san += dest;
    if (move.promotion) {
      san += '=' + move.promotion.toUpperCase();
    }
  } else {
    san += type.toUpperCase();
    const legal = legalMovesCache || getLegalMoves(stateBefore);
    const sameTarget = legal.filter(
      (m) => m.from !== move.from && m.to === move.to && m.piece === move.piece
    );
    if (sameTarget.length > 0) {
      const sameFile = sameTarget.some((m) => (m.from & 7) === (move.from & 7));
      const sameRank = sameTarget.some((m) => (m.from >> 3) === (move.from >> 3));
      if (!sameFile) {
        san += FILES[move.from & 7];
      } else if (!sameRank) {
        san += String(8 - (move.from >> 3));
      } else {
        san += squareName(move.from);
      }
    }
    if (move.captured) san += 'x';
    san += dest;
  }
  const next = applyMoveFast(stateBefore, move);
  return san + checkSuffix(next);
}

function checkSuffix(stateAfter) {
  if (!isInCheck(stateAfter, stateAfter.turn)) return '';
  const replies = getLegalMoves(stateAfter);
  return replies.length === 0 ? '#' : '+';
}

export function applyMove(state, moveInput) {
  const legal = getLegalMoves(state);
  let move = null;
  if (typeof moveInput === 'string') {
    // Support UCI (e2e4, e7e8q) or SAN (Nf3, O-O)
    const trimmed = moveInput.trim();
    move = legal.find((m) => moveToUci(m) === trimmed.toLowerCase());
    if (!move) {
      move = legal.find((m) => formatMoveSan(state, m, legal) === trimmed);
    }
  } else if (moveInput && typeof moveInput === 'object') {
    move = legal.find(
      (m) =>
        m.from === moveInput.from &&
        m.to === moveInput.to &&
        (m.promotion || null) === (moveInput.promotion || null)
    );
  }
  if (!move) return null;

  const san = formatMoveSan(state, move, legal);
  const fenBefore = toFen(state);
  const next = applyMoveFast(state, move);
  const key = positionKey(next);
  const positionCounts = { ...state.positionCounts };
  positionCounts[key] = (positionCounts[key] || 0) + 1;
  next.positionCounts = positionCounts;
  const fenAfter = toFen(next);
  next.history = state.history.concat([
    {
      move: { ...move },
      uci: moveToUci(move),
      san,
      color: state.turn,
      moveNumber: state.fullmove,
      fenBefore,
      fenAfter,
      captured: move.captured || null,
    },
  ]);
  return next;
}

function isInsufficientMaterial(board) {
  const pieces = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p.toLowerCase() === 'k') continue;
    pieces.push({ p, sq: i, type: p.toLowerCase() });
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
  if (
    pieces.length === 2 &&
    pieces[0].type === 'b' &&
    pieces[1].type === 'b' &&
    pieceColor(pieces[0].p) !== pieceColor(pieces[1].p)
  ) {
    const c0 = ((pieces[0].sq >> 3) + (pieces[0].sq & 7)) & 1;
    const c1 = ((pieces[1].sq >> 3) + (pieces[1].sq & 7)) & 1;
    if (c0 === c1) return true;
  }
  return false;
}

export function getGameStatus(state) {
  const legal = getLegalMoves(state);
  const inCheck = isInCheck(state, state.turn);
  if (legal.length === 0) {
    if (inCheck) {
      return {
        over: true,
        result: state.turn === 'w' ? '0-1' : '1-0',
        winner: oppositeColor(state.turn),
        reason: 'checkmate',
        label: `Checkmate · ${state.turn === 'w' ? 'Black' : 'White'} wins`,
      };
    }
    return {
      over: true,
      result: '1/2-1/2',
      winner: null,
      reason: 'stalemate',
      label: 'Draw by Stalemate',
    };
  }
  const key = positionKey(state);
  if ((state.positionCounts[key] || 0) >= 3) {
    return {
      over: true,
      result: '1/2-1/2',
      winner: null,
      reason: 'repetition',
      label: 'Draw by Threefold Repetition',
    };
  }
  if (state.halfmove >= 100) {
    return {
      over: true,
      result: '1/2-1/2',
      winner: null,
      reason: 'fifty-move',
      label: 'Draw by 50-Move Rule',
    };
  }
  if (isInsufficientMaterial(state.board)) {
    return {
      over: true,
      result: '1/2-1/2',
      winner: null,
      reason: 'insufficient',
      label: 'Draw by Insufficient Material',
    };
  }
  return {
    over: false,
    result: '*',
    winner: null,
    inCheck,
    reason: null,
    label: inCheck
      ? `${state.turn === 'w' ? 'White' : 'Black'} is in check`
      : `${state.turn === 'w' ? 'White' : 'Black'} to move`,
  };
}

// =========================================================================
// OPENING BOOK (Popular Named Lines)
// =========================================================================
const OPENING_LINES = [
  { name: 'Italian Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6'] },
  { name: 'Two Knights Defense', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5'] },
  { name: 'Ruy Lopez', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'] },
  { name: 'Scotch Game', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4', 'e5d4', 'f3d4', 'g8f6'] },
  { name: "Petrov's Defense", moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6', 'f3e5', 'd7d6', 'e5f3', 'f6e4'] },
  { name: 'Vienna Game', moves: ['e2e4', 'e7e5', 'b1c3', 'g8f6', 'f1c4', 'f8c5'] },
  { name: "King's Gambit", moves: ['e2e4', 'e7e5', 'f2f4', 'e5f4', 'g1f3', 'g7g5'] },
  { name: 'Sicilian Defense', moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'] },
  { name: 'Sicilian Classical', moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'e7e5'] },
  { name: 'Sicilian Alapin', moves: ['e2e4', 'c7c5', 'c2c3', 'g8f6', 'e4e5', 'f6d5'] },
  { name: 'French Defense', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'g8f6', 'e4e5', 'f6d7'] },
  { name: 'French Advance', moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5', 'c7c5', 'c2c3', 'b8c6'] },
  { name: 'Caro-Kann Defense', moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4', 'c3e4', 'c8f5'] },
  { name: 'Scandinavian Defense', moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5a5'] },
  { name: "Queen's Gambit Declined", moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7'] },
  { name: "Queen's Gambit Accepted", moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4', 'g1f3', 'g8f6', 'e2e3', 'e7e6'] },
  { name: 'Slav Defense', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6', 'g1f3', 'g8f6', 'b1c3', 'd5c4'] },
  { name: 'London System', moves: ['d2d4', 'd7d5', 'c1f4', 'g8f6', 'e2e3', 'c7c5', 'c2c3', 'b8c6'] },
  { name: "King's Indian Defense", moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7', 'e2e4', 'd7d6', 'g1f3', 'e8g8'] },
  { name: 'Nimzo-Indian Defense', moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4', 'e2e3', 'e8g8'] },
  { name: 'English Opening', moves: ['c2c4', 'e7e5', 'b1c3', 'g8f6', 'g2g3', 'd7d5'] },
  { name: 'Réti Opening', moves: ['g1f3', 'd7d5', 'c2c4', 'e7e6', 'g2g3', 'g8f6'] },
];

const OPENING_BOOK = new Map();
function buildOpeningBook() {
  if (OPENING_BOOK.size > 0) return;
  for (const line of OPENING_LINES) {
    let st = createChessGame();
    for (const uci of line.moves) {
      const key = positionKey(st);
      let entry = OPENING_BOOK.get(key);
      if (!entry) {
        entry = { moves: new Map() };
        OPENING_BOOK.set(key, entry);
      }
      if (!entry.moves.has(uci)) {
        entry.moves.set(uci, line.name);
      }
      const next = applyMove(st, uci);
      if (!next) break;
      st = next;
    }
  }
}
buildOpeningBook();

export function lookupBookMoves(state) {
  const entry = OPENING_BOOK.get(positionKey(state));
  if (!entry) return null;
  return entry.moves;
}

// =========================================================================
// EVALUATION & ALPHA-BETA SEARCH
// =========================================================================
export function evaluatePosition(state) {
  const board = state.board;
  let score = 0;
  let phase = 0; // 0 = endgame, 24 = opening
  let wBishops = 0;
  let bBishops = 0;
  const wPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnFiles = [0, 0, 0, 0, 0, 0, 0, 0];

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const type = p.toLowerCase();
    if (type === 'n' || type === 'b') phase += 1;
    else if (type === 'r') phase += 2;
    else if (type === 'q') phase += 4;
    if (p === 'B') wBishops++;
    else if (p === 'b') bBishops++;
    else if (p === 'P') wPawnFiles[sq & 7]++;
    else if (p === 'p') bPawnFiles[sq & 7]++;
  }

  const mgWeight = Math.min(24, phase) / 24;
  const egWeight = 1 - mgWeight;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const isWhite = p === p.toUpperCase();
    const type = p.toLowerCase();
    const pstSq = isWhite ? sq : mirrorSquare(sq);
    let val = PIECE_VALUES[type];

    if (type === 'p') {
      val += PST_PAWN_MG[pstSq] * mgWeight + PST_PAWN_EG[pstSq] * egWeight;
      const f = sq & 7;
      // Passed pawn bonus
      const enemyFiles = isWhite ? bPawnFiles : wPawnFiles;
      const hasBlocker =
        enemyFiles[f] > 0 ||
        (f > 0 && enemyFiles[f - 1] > 0) ||
        (f < 7 && enemyFiles[f + 1] > 0);
      if (!hasBlocker) {
        const advance = isWhite ? 6 - (sq >> 3) : (sq >> 3) - 1;
        val += Math.max(0, advance) * (8 + 14 * egWeight);
      }
    } else if (type === 'n') {
      val += PST_KNIGHT[pstSq];
    } else if (type === 'b') {
      val += PST_BISHOP[pstSq];
    } else if (type === 'r') {
      val += PST_ROOK[pstSq];
      // Open / semi-open file bonus
      const f = sq & 7;
      const ownPawns = isWhite ? wPawnFiles[f] : bPawnFiles[f];
      const oppPawns = isWhite ? bPawnFiles[f] : wPawnFiles[f];
      if (ownPawns === 0) val += oppPawns === 0 ? 18 : 9;
    } else if (type === 'q') {
      val += PST_QUEEN[pstSq];
    } else if (type === 'k') {
      val += PST_KING_MG[pstSq] * mgWeight + PST_KING_EG[pstSq] * egWeight;
    }

    score += isWhite ? val : -val;
  }

  // Bishop pair bonus
  if (wBishops >= 2) score += 32;
  if (bBishops >= 2) score -= 32;

  // Doubled & isolated pawn structure
  for (let f = 0; f < 8; f++) {
    if (wPawnFiles[f] > 1) score -= 14 * (wPawnFiles[f] - 1);
    if (bPawnFiles[f] > 1) score += 14 * (bPawnFiles[f] - 1);
    if (wPawnFiles[f] > 0) {
      const left = f > 0 ? wPawnFiles[f - 1] : 0;
      const right = f < 7 ? wPawnFiles[f + 1] : 0;
      if (left === 0 && right === 0) score -= 12;
    }
    if (bPawnFiles[f] > 0) {
      const left = f > 0 ? bPawnFiles[f - 1] : 0;
      const right = f < 7 ? bPawnFiles[f + 1] : 0;
      if (left === 0 && right === 0) score += 12;
    }
  }

  return Math.round(score);
}

function scoreMoveForOrdering(move) {
  let s = 0;
  if (move.captured) {
    const victim = PIECE_VALUES[move.captured.toLowerCase()] || 100;
    const attacker = PIECE_VALUES[move.piece.toLowerCase()] || 100;
    s += 10000 + victim * 10 - attacker;
  }
  if (move.promotion) {
    s += 9000 + (PIECE_VALUES[move.promotion] || 900);
  }
  if (move.castle) s += 450;
  // Center control bonus for quiet ordering
  const toR = move.to >> 3;
  const toC = move.to & 7;
  if (toR >= 2 && toR <= 5 && toC >= 2 && toC <= 5) s += 25;
  return s;
}

function orderMoves(moves) {
  moves.sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));
  return moves;
}

function quiescence(state, alpha, beta, qDepth, ctx) {
  ctx.nodes++;
  const sign = state.turn === 'w' ? 1 : -1;
  const standPat = sign * evaluatePosition(state);
  if (standPat >= beta) return beta;
  if (standPat > alpha) alpha = standPat;
  if (qDepth <= 0 || ctx.nodes > ctx.maxNodes) return alpha;

  const captures = orderMoves(getLegalMoves(state, null, true));
  for (let i = 0; i < captures.length; i++) {
    const next = applyMoveFast(state, captures[i]);
    const score = -quiescence(next, -beta, -alpha, qDepth - 1, ctx);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(state, depth, alpha, beta, ply, qLimit, ctx) {
  ctx.nodes++;
  const legal = getLegalMoves(state);
  if (legal.length === 0) {
    if (isInCheck(state, state.turn)) {
      return -(MATE_SCORE - ply);
    }
    return 0; // Stalemate
  }
  if (depth <= 0 || ctx.nodes > ctx.maxNodes) {
    return quiescence(state, alpha, beta, qLimit, ctx);
  }
  orderMoves(legal);
  let best = -Infinity;
  for (let i = 0; i < legal.length; i++) {
    const next = applyMoveFast(state, legal[i]);
    const score = -negamax(next, depth - 1, -beta, -alpha, ply + 1, qLimit, ctx);
    if (score > best) best = score;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return best;
}

export function searchBestMove(state, options = {}) {
  const depth = Math.max(1, Math.min(4, options.depth ?? 2));
  const qLimit = options.quiescenceDepth ?? 3;
  const maxNodes = options.maxNodes ?? 26000;
  const legal = orderMoves(getLegalMoves(state));
  if (legal.length === 0) {
    return { bestMove: null, score: 0, candidates: [] };
  }

  const sign = state.turn === 'w' ? 1 : -1;
  const ctx = { nodes: 0, maxNodes };
  const candidates = [];

  // Score every legal root move (full window for top candidates so grader & ELO sampler have accurate values)
  for (let i = 0; i < legal.length; i++) {
    const m = legal[i];
    const next = applyMoveFast(state, m);
    let scoreFromMover;
    const replies = getLegalMoves(next);
    if (replies.length === 0) {
      scoreFromMover = isInCheck(next, next.turn) ? MATE_SCORE - 1 : 0;
    } else if (depth === 1) {
      scoreFromMover = -quiescence(next, -MATE_SCORE, MATE_SCORE, qLimit, ctx);
    } else {
      scoreFromMover = -negamax(next, depth - 1, -MATE_SCORE, MATE_SCORE, 1, qLimit, ctx);
    }
    candidates.push({
      move: m,
      uci: moveToUci(m),
      scoreFromMover,
      whiteScore: scoreFromMover * sign,
    });
  }

  candidates.sort((a, b) => b.scoreFromMover - a.scoreFromMover);
  const top = candidates[0];
  return {
    bestMove: top.move,
    score: top.whiteScore,
    moverScore: top.scoreFromMover,
    candidates,
    nodes: ctx.nodes,
  };
}

// =========================================================================
// ADJUSTABLE ELO BOT (250 – 2600 ELO)
// =========================================================================
export function chooseBotMove(state, elo = 1200, rng = Math.random) {
  const clampedElo = Math.max(250, Math.min(2600, Math.round(elo)));
  const legal = getLegalMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return { move: legal[0], fromBook: false, openingName: null };

  // Opening book usage scales smoothly with ELO
  const book = lookupBookMoves(state);
  if (book && book.size > 0) {
    const bookProb = Math.min(0.95, Math.max(0.05, (clampedElo - 400) / 1400));
    if (rng() < bookProb) {
      const bookChoices = [];
      for (const [uci, openingName] of book.entries()) {
        const match = legal.find((m) => moveToUci(m) === uci);
        if (match) bookChoices.push({ move: match, openingName });
      }
      if (bookChoices.length > 0) {
        const pick = bookChoices[Math.floor(rng() * bookChoices.length)];
        return { move: pick.move, fromBook: true, openingName: pick.openingName };
      }
    }
  }

  // Calibrate search depth & tactical sharpness by ELO
  let depth = 1;
  let qLimit = 1;
  let maxNodes = 8000;
  let noiseSigma = 320;
  let blunderChance = 0;

  if (clampedElo < 550) {
    depth = 1;
    qLimit = 0;
    maxNodes = 4000;
    noiseSigma = 380 - (clampedElo - 250) * 0.45;
    blunderChance = 0.24;
  } else if (clampedElo < 950) {
    depth = 1;
    qLimit = 1;
    maxNodes = 7000;
    noiseSigma = 230 - (clampedElo - 550) * 0.3;
    blunderChance = 0.12;
  } else if (clampedElo < 1350) {
    depth = 2;
    qLimit = 2;
    maxNodes = 14000;
    noiseSigma = 115 - (clampedElo - 950) * 0.16;
    blunderChance = 0.04;
  } else if (clampedElo < 1750) {
    depth = 2;
    qLimit = 3;
    maxNodes = 22000;
    noiseSigma = 52 - (clampedElo - 1350) * 0.08;
    blunderChance = 0.01;
  } else if (clampedElo < 2150) {
    depth = 3;
    qLimit = 3;
    maxNodes = 32000;
    noiseSigma = 20 - (clampedElo - 1750) * 0.035;
  } else if (clampedElo < 2400) {
    depth = 3;
    qLimit = 4;
    maxNodes = 42000;
    noiseSigma = 6;
  } else {
    depth = 3;
    qLimit = 4;
    maxNodes = 55000;
    noiseSigma = 0;
  }

  const res = searchBestMove(state, { depth, quiescenceDepth: qLimit, maxNodes });
  const candidates = res.candidates;

  // High ELO always takes immediate checkmate
  if (clampedElo >= 900 && candidates[0].scoreFromMover >= MATE_SCORE - 5) {
    return { move: candidates[0].move, fromBook: false, openingName: null };
  }

  if (noiseSigma <= 0) {
    return { move: candidates[0].move, fromBook: false, openingName: null };
  }

  // Beginner occasional oversight
  if (blunderChance > 0 && rng() < blunderChance && candidates.length > 2) {
    const idx = Math.min(candidates.length - 1, 1 + Math.floor(rng() * Math.min(6, candidates.length - 1)));
    return { move: candidates[idx].move, fromBook: false, openingName: null };
  }

  // Box-Muller Gaussian perturbation around each candidate's centipawn score
  let chosen = candidates[0];
  let bestNoisy = -Infinity;
  for (let i = 0; i < candidates.length; i++) {
    const u1 = Math.max(1e-6, rng());
    const u2 = rng();
    const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const noisyScore = candidates[i].scoreFromMover + gauss * noiseSigma;
    if (noisyScore > bestNoisy) {
      bestNoisy = noisyScore;
      chosen = candidates[i];
    }
  }
  return { move: chosen.move, fromBook: false, openingName: null };
}

// =========================================================================
// CHESS.COM MOVE CLASSIFICATION & ACCURACY (WIN% MODEL)
// =========================================================================
export function centipawnsToWinPercent(cp) {
  if (cp >= MATE_SCORE - 100) return 100;
  if (cp <= -(MATE_SCORE - 100)) return 0;
  const clamped = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function formatEvalScore(whiteCp) {
  if (Math.abs(whiteCp) >= MATE_SCORE - 100) {
    const plies = Math.max(1, MATE_SCORE - Math.abs(whiteCp));
    const moves = Math.ceil(plies / 2);
    return (whiteCp > 0 ? '+M' : '-M') + moves;
  }
  const pawns = whiteCp / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return sign + pawns.toFixed(1);
}

function materialForColor(board, color) {
  let sum = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || pieceColor(p) !== color) continue;
    const t = p.toLowerCase();
    if (t !== 'k') sum += PIECE_VALUES[t];
  }
  return sum;
}

function isTacticalSacrifice(stateBefore, move, stateAfter, moverColor) {
  const movedType = move.piece.toLowerCase();
  if (movedType === 'p' || movedType === 'k') return false;
  const movedVal = PIECE_VALUES[movedType];
  const capVal = move.captured ? PIECE_VALUES[move.captured.toLowerCase()] : 0;
  // Must risk more material than immediately captured
  if (movedVal <= capVal + 90) return false;
  // Destination square must be attacked by opponent in stateAfter
  const enemy = oppositeColor(moverColor);
  if (!isSquareAttacked(stateAfter.board, move.to, enemy)) return false;
  // Even if defended, if attacked by a lower-value piece or undefended, it is a real sacrifice
  const defended = isSquareAttacked(stateAfter.board, move.to, moverColor);
  if (!defended) return true;
  // Check if opponent attacks with a lower-value piece (e.g. pawn/knight attacking queen/rook)
  const enemyReplies = getLegalMoves(stateAfter, null, true).filter((m) => m.to === move.to);
  return enemyReplies.some((r) => PIECE_VALUES[r.piece.toLowerCase()] < movedVal - 50);
}

export function analyzeMove(stateBefore, move, stateAfter, options = {}) {
  const mover = stateBefore.turn;
  const sign = mover === 'w' ? 1 : -1;
  const uci = moveToUci(move);
  const san = formatMoveSan(stateBefore, move);

  // Check Opening Book first (only up to move 10)
  const book = lookupBookMoves(stateBefore);
  const bookOpening = stateBefore.fullmove <= 10 && book ? book.get(uci) || null : null;

  const searchDepth = options.depth ?? 2;
  const search = searchBestMove(stateBefore, {
    depth: searchDepth,
    quiescenceDepth: 3,
    maxNodes: options.maxNodes ?? 20000,
  });

  const bestCand = search.candidates[0];
  const secondCand = search.candidates[1] || null;
  const playedCand = search.candidates.find((c) => c.uci === uci) || {
    move,
    uci,
    scoreFromMover: evaluatePosition(stateAfter) * sign,
    whiteScore: evaluatePosition(stateAfter),
  };

  const bestMoverCp = bestCand ? bestCand.scoreFromMover : playedCand.scoreFromMover;
  const playedMoverCp = playedCand.scoreFromMover;
  const secondMoverCp = secondCand ? secondCand.scoreFromMover : -MATE_SCORE;
  const bestSan = bestCand ? formatMoveSan(stateBefore, bestCand.move) : san;

  const winBefore = centipawnsToWinPercent(bestMoverCp);
  const winAfter = centipawnsToWinPercent(playedMoverCp);
  const winLoss = Math.max(0, winBefore - winAfter);
  const cpLoss = Math.max(0, bestMoverCp - playedMoverCp);

  const isTopMove = bestCand && bestCand.uci === uci;
  const missedMate =
    bestMoverCp >= MATE_SCORE - 50 && playedMoverCp < MATE_SCORE - 50;
  const allowedMate =
    bestMoverCp > -(MATE_SCORE - 50) && playedMoverCp <= -(MATE_SCORE - 50);

  let gradeId = 'good';
  let coachNote = '';

  if (bookOpening) {
    gradeId = 'book';
    coachNote = `Theory move in the ${bookOpening}.`;
  } else if (allowedMate) {
    gradeId = 'blunder';
    coachNote = `Allows a forced checkmate! ${bestSan} was required to stay in the game.`;
  } else if (missedMate) {
    gradeId = 'miss';
    coachNote = `Missed a forced checkmate with ${bestSan}.`;
  } else if (
    (isTopMove || winLoss <= 1.2) &&
    isTacticalSacrifice(stateBefore, move, stateAfter, mover) &&
    playedMoverCp >= -20 &&
    (secondMoverCp <= playedMoverCp - 60 || playedMoverCp >= 120) &&
    materialForColor(stateBefore.board, mover) >= 1200
  ) {
    gradeId = 'brilliant';
    coachNote = `Brilliant sacrifice! ${san} gives up material to seize a decisive tactical edge.`;
  } else if (
    (isTopMove || winLoss <= 1.0) &&
    secondCand &&
    bestMoverCp - secondMoverCp >= 140 &&
    playedMoverCp >= -80
  ) {
    gradeId = 'great';
    coachNote = `Great move! ${san} was the only move that keeps full control of the position.`;
  } else if (isTopMove || (winLoss <= 0.8 && cpLoss <= 12)) {
    gradeId = 'best';
    coachNote = isTopMove
      ? `${san} is the engine's top choice in this position.`
      : `${san} matches the best continuation (${bestSan}).`;
  } else if (winLoss <= 2.4 && cpLoss <= 30) {
    gradeId = 'excellent';
    coachNote = `Strong, accurate play. ${bestSan} was only marginally sharper.`;
  } else if (winLoss <= 5.5 && cpLoss <= 65) {
    gradeId = 'good';
    coachNote = `Solid move. ${bestSan} offered slightly better activity.`;
  } else if (
    bestMoverCp >= 220 &&
    playedMoverCp >= -40 &&
    playedMoverCp <= bestMoverCp - 180 &&
    winLoss >= 8
  ) {
    gradeId = 'miss';
    coachNote = `Missed a strong winning chance — ${bestSan} would have seized a big advantage.`;
  } else if (winLoss <= 10.5 && cpLoss <= 120) {
    gradeId = 'inaccuracy';
    coachNote = `Slight inaccuracy. ${bestSan} was stronger here.`;
  } else if (winLoss <= 20.5 && cpLoss <= 240) {
    gradeId = 'mistake';
    coachNote = `Mistake that gives up key ground. Better was ${bestSan}.`;
  } else {
    gradeId = 'blunder';
    coachNote = `Blunder! Loses significant material or initiative. ${bestSan} was much better.`;
  }

  // CAPS-style per-move accuracy score (0..100)
  const moveAccuracy = bookOpening
    ? 100
    : Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669));

  return {
    grade: MOVE_GRADES[gradeId],
    gradeId,
    san,
    uci,
    color: mover,
    bestMove: bestCand ? { ...bestCand.move } : { ...move },
    bestSan,
    evalBeforeWhite: bestCand ? bestCand.whiteScore : playedCand.whiteScore,
    evalAfterWhite: playedCand.whiteScore,
    evalDisplay: formatEvalScore(playedCand.whiteScore),
    winLoss: Number(winLoss.toFixed(1)),
    cpLoss: Math.round(cpLoss),
    moveAccuracy: Number(moveAccuracy.toFixed(1)),
    openingName: bookOpening,
    coachNote,
  };
}

export function computeAccuracy(analyses, color) {
  const list = analyses.filter((a) => a && a.color === color);
  if (list.length === 0) return 100;
  const sum = list.reduce((acc, a) => acc + (a.moveAccuracy ?? 100), 0);
  return Number((sum / list.length).toFixed(1));
}
