import test from 'node:test';
import assert from 'node:assert/strict';

import { CITY_LANDMARKS_CONFIG } from '../src/city-landmarks.js';
import { DISTRICT20_HEADHOUSES, DISTRICT20_CLOCKS, DISTRICT20_STRUCTURES } from '../src/district20.js';
import {
  createChessGame,
  parseFen,
  getLegalMoves,
  applyMove,
  isInCheck,
  getGameStatus,
  searchBestMove,
  chooseBotMove,
  analyzeMove,
  computeAccuracy,
  MOVE_GRADES,
  ELO_PRESETS,
  getEloProfile,
  moveToUci,
} from '../src/chess-engine.js';

// =========================================================================
// 1. METRO REMOVAL VERIFICATION
// =========================================================================
test('Metro viaducts, trains, and street-level subway entrances are removed', () => {
  assert.equal(CITY_LANDMARKS_CONFIG.hasMetro, false);
  assert.equal(CITY_LANDMARKS_CONFIG.hasViaducts, false);
  assert.equal(CITY_LANDMARKS_CONFIG.hasBridgeTrusses, true);
  assert.equal(DISTRICT20_HEADHOUSES.length, 0);
  assert.equal(DISTRICT20_CLOCKS.length, 3);
  assert.equal(DISTRICT20_STRUCTURES.some((s) => s.kind === 'subway'), false);
});

// =========================================================================
// 2. CHESS ENGINE — FIDE RULES
// =========================================================================
test('Initial position has exactly 20 legal moves', () => {
  const g = createChessGame();
  assert.equal(getLegalMoves(g).length, 20);
  assert.equal(isInCheck(g), false);
  assert.equal(getGameStatus(g).over, false);
});

test('Fool’s Mate results in immediate checkmate for Black', () => {
  let g = createChessGame();
  for (const m of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) {
    g = applyMove(g, m);
    assert.ok(g, `Move ${m} should be legal`);
  }
  const status = getGameStatus(g);
  assert.equal(status.over, true);
  assert.equal(status.reason, 'checkmate');
  assert.equal(status.winner, 'b');
  assert.equal(g.history.at(-1).san, 'Qh4#');
});

test('Castling kingside & queenside works when clear and blocks when passing through check', () => {
  const clear = parseFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const ucis = getLegalMoves(clear).map(moveToUci);
  assert.ok(ucis.includes('e1g1'), 'White O-O should be legal');
  assert.ok(ucis.includes('e1c1'), 'White O-O-O should be legal');

  const afterCastle = applyMove(clear, 'e1g1');
  assert.equal(afterCastle.board[62], 'K');
  assert.equal(afterCastle.board[61], 'R');
  assert.equal(afterCastle.history[0].san, 'O-O');

  // Rook on f8 attacks f1 -> blocks kingside castling
  const attacked = parseFen('5r1k/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  const ucisAtt = getLegalMoves(attacked).map(moveToUci);
  assert.equal(ucisAtt.includes('e1g1'), false, 'Cannot castle through check on f1');
  assert.ok(ucisAtt.includes('e1c1'), 'Queenside castle still legal');
});

test('En passant capture removes passed pawn cleanly', () => {
  let g = parseFen('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
  const legal = getLegalMoves(g).map(moveToUci);
  assert.ok(legal.includes('e5d6'));
  g = applyMove(g, 'e5d6');
  assert.equal(g.board[19], 'P'); // d6
  assert.equal(g.board[27], null); // d5 captured pawn removed
});

test('Pawn promotion supports Queen and Knight underpromotion', () => {
  const g = parseFen('8/4P2k/8/8/8/8/8/4K3 w - - 0 1');
  const promoMoves = getLegalMoves(g).filter((m) => m.promotion);
  assert.equal(promoMoves.length, 4);
  const gQ = applyMove(g, 'e7e8q');
  assert.equal(gQ.board[4], 'Q');
  const gN = applyMove(g, 'e7e8n');
  assert.equal(gN.board[4], 'N');
});

test('Stalemate is detected as draw', () => {
  const g = parseFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  const st = getGameStatus(g);
  assert.equal(st.over, true);
  assert.equal(st.reason, 'stalemate');
  assert.equal(st.result, '1/2-1/2');
});

// =========================================================================
// 3. ADJUSTABLE ELO BOT (250–2600)
// =========================================================================
test('Adjustable ELO bot returns valid legal moves across 400 / 1200 / 2400 ELO and high ELO finds mate-in-1', () => {
  assert.equal(ELO_PRESETS.length, 6);
  assert.equal(getEloProfile(400).title, 'Beginner');
  assert.equal(getEloProfile(2450).title, 'Grandmaster');

  const start = createChessGame();
  for (const elo of [400, 1200, 2400]) {
    const pick = chooseBotMove(start, elo);
    assert.ok(pick && pick.move, `Bot at ${elo} ELO must return a move`);
    assert.ok(applyMove(start, pick.move), `Bot move at ${elo} ELO must be legal`);
  }

  // Forced mate in 1 (Qg7# defended by Bishop on f6)
  const matePos = parseFen('6k1/5ppp/5BQ1/8/8/8/5PPP/6K1 w - - 0 1');
  const gmPick = chooseBotMove(matePos, 2400, () => 0.5);
  assert.equal(moveToUci(gmPick.move), 'g6g7', '2400 ELO bot must play mate-in-1');

  // High ELO captures an undefended hanging queen
  const freeQueen = parseFen('4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1');
  const best = searchBestMove(freeQueen, { depth: 2 });
  assert.equal(moveToUci(best.bestMove), 'd2d5');
});

// =========================================================================
// 4. CHESS.COM MOVE GRADING & ACCURACY
// =========================================================================
test('Move analyzer classifies Book, Best, and Blunder accurately and computes valid CAPS accuracy', () => {
  assert.equal(Object.keys(MOVE_GRADES).length, 10);

  // Book opening move (1. e4)
  const g0 = createChessGame();
  const mBook = getLegalMoves(g0).find((m) => moveToUci(m) === 'e2e4');
  const g1 = applyMove(g0, mBook);
  const anBook = analyzeMove(g0, mBook, g1);
  assert.equal(anBook.gradeId, 'book');
  assert.ok(anBook.openingName, 'Book move should identify an opening');

  // Blunder: leaving Queen hanging to a pawn in an equal middlegame
  const hangPos = parseFen('4k3/ppp2ppp/8/3p4/8/2Q5/PPP2PPP/4K3 w - - 0 1');
  const hangQueenMove = getLegalMoves(hangPos).find((m) => moveToUci(m) === 'c3c6');
  assert.ok(hangQueenMove);
  const afterHang = applyMove(hangPos, hangQueenMove);
  const anBlunder = analyzeMove(hangPos, hangQueenMove, afterHang);
  assert.equal(anBlunder.gradeId, 'blunder', `Hanging Queen on c6 should be blunder, got ${anBlunder.gradeId}`);
  assert.ok(anBlunder.bestSan, 'Blunder analysis should suggest best move');

  // Best move: delivering forced checkmate (Qxg7# defended by Bishop on f6)
  const matePos = parseFen('6k1/5ppp/5BQ1/8/8/8/5PPP/6K1 w - - 0 1');
  const mateMove = getLegalMoves(matePos).find((m) => moveToUci(m) === 'g6g7');
  const afterMate = applyMove(matePos, mateMove);
  const anBest = analyzeMove(matePos, mateMove, afterMate);
  assert.ok(
    ['best', 'great', 'brilliant'].includes(anBest.gradeId),
    `Checkmate should be best/great/brilliant, got ${anBest.gradeId}`
  );

  // Accuracy calculation bounds
  const acc = computeAccuracy([anBook, anBest, anBlunder], 'w');
  assert.ok(acc >= 0 && acc <= 100, `Accuracy ${acc} must be within 0..100`);
});

// =========================================================================
// 5. BOOSTED-ONLY FLIGHT SCREEN SHAKE
// =========================================================================
test('Screen shake occurs strictly while boosted flying and is zero otherwise', async () => {
  const { computeFlightShakeFactor, createCameraFeelController } = await import('../src/camera-feel.js');
  const { flightShakeLoad } = await import('../src/flight-camera.js');

  // Unboosted high-speed flight -> strictly 0 shake
  assert.equal(computeFlightShakeFactor(450, { flying: true, boost: 0 }), 0);
  assert.equal(computeFlightShakeFactor(450, { flying: true, boost: 1, boosting: false }), 0);
  assert.equal(flightShakeLoad({ flying: true, speed: 120, boost: 0 }), 0);
  assert.equal(flightShakeLoad({ flying: true, speed: 120, boost: 1, boosting: false }), 0);

  // Grounded even if boost > 0 -> strictly 0 shake
  assert.equal(computeFlightShakeFactor(450, { flying: false, boost: 1, boosting: true }), 0);
  assert.equal(flightShakeLoad({ flying: false, speed: 120, boost: 1, boosting: true }), 0);

  // Boosted flying above 150 km/h -> scales smoothly up to max speed (500 km/h)
  assert.equal(computeFlightShakeFactor(120, { flying: true, boost: 1, boosting: true }), 0);
  const midBoost = computeFlightShakeFactor(325, { flying: true, boost: 1, boosting: true });
  const maxBoost = computeFlightShakeFactor(500, { flying: true, boost: 1, boosting: true });
  assert.ok(midBoost > 0.45 && midBoost < 0.55, `Expected ~0.5 at 325 km/h, got ${midBoost}`);
  assert.equal(maxBoost, 1);
  assert.ok(flightShakeLoad({ flying: true, speed: 138, boost: 1, boosting: true }) > 0);

  // CameraFeelController produces shake only while boosted flying and immediately zeroes when boost stops
  const ctrl = createCameraFeelController();
  const unboostedState = ctrl.update({ dt: 0.05, speedMs: 120, flying: true, boost: 0, boosting: false });
  assert.equal(unboostedState.shakeX, 0);
  assert.equal(unboostedState.shakeY, 0);
  assert.equal(unboostedState.shakePitch, 0);

  let boostedPeak = 0;
  for (let i = 0; i < 6; i++) {
    const s = ctrl.update({ dt: 0.05, speedMs: 130, flying: true, boost: 1, boosting: true });
    boostedPeak = Math.max(boostedPeak, Math.abs(s.shakeX) + Math.abs(s.shakeY) + Math.abs(s.shakePitch));
  }
  assert.ok(boostedPeak > 0, 'Boosted high-speed flight should produce screen shake');

  const afterBoostStop = ctrl.update({ dt: 0.05, speedMs: 130, flying: true, boost: 0.8, boosting: false });
  assert.equal(afterBoostStop.shakeX, 0);
  assert.equal(afterBoostStop.shakeY, 0);
  assert.equal(afterBoostStop.shakePitch, 0);
});
