import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARMOR_TRACKS,
  ARMOR_TRACK_LIST,
  SEQUENCE_CHAPTERS,
  SEQUENCE_DURATION,
  evaluateBodyClipY,
  evaluateCamera,
  evaluateEnergyState,
  evaluatePartTransform,
  evaluateTonyClipWeights,
  formatTimecode,
  getChapterForTime,
} from './suitUpTimeline';

test('sequence duration is exactly 24.0 seconds with ordered chapters', () => {
  assert.equal(SEQUENCE_DURATION, 24.0);
  assert.ok(SEQUENCE_CHAPTERS.length >= 5);
  assert.equal(SEQUENCE_CHAPTERS[0].time, 0);
  for (let i = 1; i < SEQUENCE_CHAPTERS.length; i++) {
    assert.ok(
      SEQUENCE_CHAPTERS[i].time > SEQUENCE_CHAPTERS[i - 1].time,
      `chapter ${SEQUENCE_CHAPTERS[i].id} must follow previous chapter`,
    );
  }
  assert.equal(SEQUENCE_CHAPTERS.at(-1)?.endTime, SEQUENCE_DURATION);
});

test('all armor tracks latch cleanly inside [0, 24] and rest at zero offset at sequence end', () => {
  for (const track of ARMOR_TRACK_LIST) {
    assert.ok(track.start >= 0, `${track.id} start >= 0`);
    assert.ok(track.latch > track.start, `${track.id} latch > start`);
    assert.ok(track.latch < SEQUENCE_DURATION, `${track.id} latch < 24s`);

    const endLeft = evaluatePartTransform(track, SEQUENCE_DURATION, -1);
    const endRight = evaluatePartTransform(track, SEQUENCE_DURATION, 1);

    for (const s of [endLeft, endRight]) {
      assert.ok(Math.abs(s.px) < 1e-4, `${track.id} px settled at end`);
      assert.ok(Math.abs(s.py) < 1e-4, `${track.id} py settled at end`);
      assert.ok(Math.abs(s.pz) < 1e-4, `${track.id} pz settled at end`);
      assert.ok(Math.abs(s.rx) < 1e-4, `${track.id} rx settled at end`);
      assert.ok(Math.abs(s.ry) < 1e-4, `${track.id} ry settled at end`);
      assert.ok(Math.abs(s.rz) < 1e-4, `${track.id} rz settled at end`);
      assert.equal(s.visible, true, `${track.id} visible at end`);
    }
  }
});

test('boots latch before waist, waist before chest core, chest core before helmet faceplate', () => {
  assert.ok(ARMOR_TRACKS.boot.latch < ARMOR_TRACKS.waist0.latch);
  assert.ok(ARMOR_TRACKS.waist2.latch < ARMOR_TRACKS.chest.latch);
  assert.ok(ARMOR_TRACKS.chest.latch < ARMOR_TRACKS.core.latch);
  assert.ok(ARMOR_TRACKS.core.latch < ARMOR_TRACKS.helmet.latch);
  assert.ok(ARMOR_TRACKS.helmet.latch < ARMOR_TRACKS.mask.latch);
});

test('eyes remain dark until after faceplate seals, then ignite brightly', () => {
  const beforeSeal = evaluatePartTransform(ARMOR_TRACKS.eyes, 19.5, 0);
  const afterSeal = evaluatePartTransform(ARMOR_TRACKS.eyes, 21.2, 0);
  assert.equal(beforeSeal.visible, false);
  assert.equal(afterSeal.visible, true);

  const energyBefore = evaluateEnergyState(19.5);
  const energyPeak = evaluateEnergyState(20.92);
  assert.equal(energyBefore.eyeGlow, 0);
  assert.ok(energyPeak.eyeGlow > 2.5);
});

test('gantry arms deploy during suit-up and retract smoothly for hero reveal', () => {
  const start = evaluateEnergyState(0.0);
  const mid = evaluateEnergyState(12.0);
  const end = evaluateEnergyState(23.8);
  assert.ok(start.gantryEngage < 0.05);
  assert.ok(mid.gantryEngage > 0.95);
  assert.ok(end.gantryEngage < 0.05);
});

test('camera trajectory stays finite and smooth across the entire 24s sequence', () => {
  for (let t = 0; t <= SEQUENCE_DURATION; t += 0.25) {
    const cam = evaluateCamera(t);
    for (const val of [cam.px, cam.py, cam.pz, cam.tx, cam.ty, cam.tz, cam.fov]) {
      assert.ok(Number.isFinite(val), `camera value finite at t=${t}`);
    }
    assert.ok(cam.fov >= 20 && cam.fov <= 60, `camera fov reasonable at t=${t}`);
  }
});

test('Tony Stark animation weights are normalized and chapter/timecode helpers format properly', () => {
  for (let t = 0; t <= SEQUENCE_DURATION; t += 1.0) {
    const w = evaluateTonyClipWeights(t);
    const total = w.idle + w.checkWrist + w.lookAround;
    assert.ok(Math.abs(total - 1) < 1e-5, `weights normalized at t=${t}`);
  }
  assert.equal(getChapterForTime(0).id, 'stand');
  assert.equal(getChapterForTime(5.0).id, 'boots');
  assert.equal(getChapterForTime(15.0).id, 'torso');
  assert.equal(getChapterForTime(19.0).id, 'helmet');
  assert.equal(getChapterForTime(23.0).id, 'reveal');
  assert.equal(formatTimecode(0), '00:00.0');
  assert.equal(formatTimecode(16.45), '00:16.4');
  assert.equal(formatTimecode(24), '00:24.0');
});

test('body clipping plane waits strictly behind actually-latched armor rims with no premature slicing', () => {
  const yStart = evaluateBodyClipY(0.0);
  const yBootMid = evaluateBodyClipY(5.8);
  const yBootHold = evaluateBodyClipY(6.5);
  const yShin = evaluateBodyClipY(7.3);
  const yThigh = evaluateBodyClipY(10.2);
  const yWaistMid = evaluateBodyClipY(12.3);
  const yTorso = evaluateBodyClipY(15.2);
  assert.ok(yStart < 0, 'full Tony visible before armor latches');
  assert.ok(yBootMid >= 0.12 && yBootMid <= 0.16, 'at 5.8s clip holds inside boot ankle rim (no floating shin gap)');
  assert.ok(yBootHold <= 0.16, 'at 6.5s clip stays inside boot rim until shin closes');
  assert.ok(yShin >= 0.48 && yShin <= 0.53, 'at 7.3s lower pants tucked cleanly inside latched shins');
  assert.ok(yThigh >= 0.92 && yThigh <= 0.99, 'at 10.2s cargo pockets tucked inside latched thighs with zero waist gap');
  assert.ok(yWaistMid >= 0.98 && yWaistMid <= 1.03, 'at 12.3s torso jacket stays intact inside hip armor (no floating chest or hands)');
  assert.ok(yTorso >= 1.69, 'body mesh hidden cleanly after chest/shoulder seal');
  assert.ok(yStart < yBootMid && yBootHold < yShin && yShin < yThigh && yThigh <= yWaistMid && yWaistMid < yTorso);
});

test('Tony bare hands stay visible until gauntlets enclose forearms, then hide before torso clip rises', () => {
  assert.equal(evaluateEnergyState(12.3).hideTonyHands, false);
  assert.equal(evaluateEnergyState(13.0).hideTonyHands, false);
  assert.equal(evaluateEnergyState(13.15).hideTonyHands, true);
  assert.ok(evaluateBodyClipY(13.0) <= 1.15, 'sleeves stay mostly intact while bare hands are still visible');
});

test('Tony head stays full size through core ignition and only tucks as the helmet closes', () => {
  assert.equal(evaluateEnergyState(16.1).helmetTuck, 0);
  assert.equal(evaluateEnergyState(17.5).helmetTuck, 0);
  assert.ok(evaluateEnergyState(18.6).helmetTuck >= 0.99);
  assert.equal(evaluateEnergyState(19.0).hideTonyHead, false);
  assert.equal(evaluateEnergyState(19.5).hideTonyHead, true);
});


