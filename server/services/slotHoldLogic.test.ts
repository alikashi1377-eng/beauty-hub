import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SLOT_HOLD_TTL_MS,
  doTimeWindowsOverlap,
  findSlotWindowConflict,
  createSlotConflictError,
  generateSlotHoldToken,
  pickNearestAvailableSlots,
  InMemorySpecialistSlotLock,
  type ActiveSlotWindow,
} from './slotHoldLogic';

test('doTimeWindowsOverlap detects partial and buffer overlaps accurately', () => {
  // 10:00-11:00 vs 10:30-11:30 overlaps
  assert.equal(doTimeWindowsOverlap(600, 660, 630, 690), true);
  // 10:00-11:00 vs 11:00-12:00 adjacent back-to-back does NOT overlap
  assert.equal(doTimeWindowsOverlap(600, 660, 660, 720), false);
  // 10:00-11:15 (with 15m buffer) vs 11:00-12:00 DOES overlap
  assert.equal(doTimeWindowsOverlap(600, 675, 660, 720), true);
});

test('findSlotWindowConflict ignores expired holds and caller own hold token, prefers APPOINTMENT conflict', () => {
  const nowMs = 1_000_000;
  const windows: ActiveSlotWindow[] = [
    { source: 'HOLD', holdToken: 'expired-1', startMs: 100, endMs: 200, expiresAtMs: nowMs - 1 },
    { source: 'HOLD', holdToken: 'mine', startMs: 100, endMs: 200, expiresAtMs: nowMs + 60_000 },
    { source: 'HOLD', holdToken: 'other', startMs: 300, endMs: 400, expiresAtMs: nowMs + 60_000 },
    { source: 'APPOINTMENT', startMs: 320, endMs: 380 },
  ];

  // Caller own active hold does NOT block caller
  assert.equal(
    findSlotWindowConflict({
      slotStartMs: 100,
      slotOccupiedEndMs: 200,
      activeWindows: windows,
      excludeHoldToken: 'mine',
      nowMs,
    }),
    null
  );

  // Another user hits caller's active hold
  const holdHit = findSlotWindowConflict({
    slotStartMs: 150,
    slotOccupiedEndMs: 250,
    activeWindows: windows,
    excludeHoldToken: 'someone-else',
    nowMs,
  });
  assert.equal(holdHit?.source, 'HOLD');
  assert.equal(holdHit?.holdToken, 'mine');

  // When both HOLD and APPOINTMENT overlap, APPOINTMENT wins
  const aptHit = findSlotWindowConflict({
    slotStartMs: 300,
    slotOccupiedEndMs: 400,
    activeWindows: windows,
    nowMs,
  });
  assert.equal(aptHit?.source, 'APPOINTMENT');
});

test('concurrent Promise.all requests on same specialist slot allow exactly 1 winner and return 409 for all others', async () => {
  const lock = new InMemorySpecialistSlotLock();
  const activeHolds: ActiveSlotWindow[] = [];
  const nowMs = Date.now();

  const tryAcquire = async (userId: string, startMs: number, endMs: number) => {
    return lock.runExclusive('biz-1:spec-1', async () => {
      // Simulate tiny async DB round-trip
      await new Promise((r) => setTimeout(r, 5));
      const conflict = findSlotWindowConflict({
        slotStartMs: startMs,
        slotOccupiedEndMs: endMs,
        activeWindows: activeHolds,
        nowMs,
      });
      if (conflict) {
        throw createSlotConflictError({
          errorCode: 'SLOT_TEMPORARILY_HELD',
          holdExpiresAtMs: conflict.expiresAtMs,
          suggestedSlots: ['۱۲:۰۰', '۱۳:۰۰'],
        });
      }
      const token = generateSlotHoldToken();
      activeHolds.push({
        source: 'HOLD',
        holdToken: token,
        startMs,
        endMs,
        expiresAtMs: nowMs + SLOT_HOLD_TTL_MS,
      });
      return { userId, token };
    });
  };

  // 5 users simultaneously request overlapping slots (10:00-11:00 and 10:30-11:30)
  const results = await Promise.allSettled([
    tryAcquire('u1', 600, 660),
    tryAcquire('u2', 600, 660),
    tryAcquire('u3', 630, 690),
    tryAcquire('u4', 600, 660),
    tryAcquire('u5', 600, 660),
  ]);

  const winners = results.filter((r) => r.status === 'fulfilled');
  const conflicts = results.filter((r) => r.status === 'rejected');

  assert.equal(winners.length, 1);
  assert.equal(conflicts.length, 4);
  for (const rej of conflicts) {
    const err = rej.reason as { statusCode?: number; errorCode?: string; code?: string };
    assert.equal(err.statusCode, 409);
    assert.equal(err.code, '23P01');
    assert.equal(err.errorCode, 'SLOT_TEMPORARILY_HELD');
  }
});

test('pickNearestAvailableSlots returns closest free alternatives', () => {
  const slots = [
    { time: '۰۹:۰۰', available: true },
    { time: '۱۰:۰۰', available: false },
    { time: '۱۰:۳۰', available: true },
    { time: '۱۱:۰۰', available: false },
    { time: '۱۲:۰۰', available: true },
    { time: '۱۳:۰۰', available: true },
  ];
  assert.deepEqual(pickNearestAvailableSlots(slots, '۱۱:۰۰', 3), [
    '۱۰:۳۰',
    '۱۲:۰۰',
    '۱۳:۰۰',
  ]);
});
