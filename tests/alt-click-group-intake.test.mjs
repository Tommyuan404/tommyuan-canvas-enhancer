import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-alt-click-intake-test-'));
const outFile = join(outDir, 'alt-click-group-intake.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/alt-click-group-intake.ts', import.meta.url).pathname.replace(
      /^\/([A-Za-z]:)/,
      '$1',
    ),
  ],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: outFile,
  logLevel: 'silent',
});
const require = createRequire(import.meta.url);
const M = require(outFile);
test.after(() => rmSync(outDir, { recursive: true, force: true }));

function target(id, rect, members, extra = {}) {
  const [x, y, width, height] = rect;
  return { id, x, y, width, height, lock: { version: 1, members, padding: 40 }, ...extra };
}

test('dropping a moved node inside a locked frame adds it and keeps every existing member', () => {
  const locked = target('locked', [0, 0, 600, 300], ['a', 'b']);
  const plans = M.planAltClickLockedGroupIntake([locked], { x: 420, y: 210 }, ['new']);
  assert.deepEqual(plans, [
    { targetId: 'locked', memberIds: ['a', 'b', 'new'], addedIds: ['new'] },
  ]);
  // 规划不直接改输入锁数据，由管理器在移动完成后写入。
  assert.deepEqual(locked.lock.members, ['a', 'b']);
});

test('outside clicks do nothing and the whole locked frame including its border counts as inside', () => {
  const locked = target('locked', [100, 50, 600, 300], ['a']);
  const moved = ['new'];
  for (const point of [
    { x: 99.9, y: 100 },
    { x: 500, y: 49.9 },
    { x: 700.1, y: 100 },
    { x: 500, y: 350.1 },
  ]) {
    assert.deepEqual(M.planAltClickLockedGroupIntake([locked], point, moved), []);
  }
  for (const point of [
    { x: 100, y: 50 },
    { x: 700, y: 50 },
    { x: 100, y: 350 },
    { x: 700, y: 350 },
    { x: 400, y: 200 },
  ]) {
    assert.equal(M.planAltClickLockedGroupIntake([locked], point, moved).length, 1);
  }
});

test('moving an existing member within its own lock only moves it and never duplicates membership', () => {
  const locked = target('locked', [0, 0, 600, 300], ['a', 'b']);
  assert.deepEqual(M.planAltClickLockedGroupIntake([locked], { x: 400, y: 200 }, ['a']), []);
  assert.deepEqual(
    M.planAltClickLockedGroupIntake(
      [target('locked', [0, 0, 600, 300], ['a', 'a', 'locked', 'b'])],
      { x: 400, y: 200 },
      ['a', 'a', '', null, 'b'],
    ),
    [],
  );
});

test('a moving group does not adopt itself; an unrelated stationary lock at the same point still can', () => {
  const movingLock = target('moving-lock', [0, 0, 300, 200], ['child']);
  const destinationLock = target('destination', [0, 0, 600, 300], ['host']);
  assert.deepEqual(M.planAltClickLockedGroupIntake([movingLock], { x: 100, y: 100 }, ['moving-lock', 'child']), []);
  const plans = M.planAltClickLockedGroupIntake(
    [movingLock, destinationLock],
    { x: 400, y: 220 },
    ['moving-lock', 'child'],
  );
  assert.deepEqual(plans, [
    {
      targetId: 'destination',
      memberIds: ['host', 'moving-lock', 'child'],
      addedIds: ['moving-lock', 'child'],
    },
  ]);
});

test('moving an unlocked group carries the group itself and every follower into the destination lock', () => {
  const locked = target('locked', [500, 0, 500, 400], ['a', 'b']);
  const plans = M.planAltClickLockedGroupIntake(
    [locked],
    { x: 760, y: 220 },
    ['group', 'child-1', 'child-2', 'child-1'],
  );
  assert.deepEqual(plans, [
    {
      targetId: 'locked',
      memberIds: ['a', 'b', 'group', 'child-1', 'child-2'],
      addedIds: ['group', 'child-1', 'child-2'],
    },
  ]);
});

test('existing shared members are not repeated while genuinely new group members are added', () => {
  const locked = target('locked', [0, 0, 500, 400], ['old', 'shared']);
  const plans = M.planAltClickLockedGroupIntake(
    [locked],
    { x: 240, y: 210 },
    ['group', 'shared', 'new-child'],
  );
  assert.deepEqual(plans, [
    {
      targetId: 'locked',
      memberIds: ['old', 'shared', 'group', 'new-child'],
      addedIds: ['group', 'new-child'],
    },
  ]);
});

test('several overlapping locks at the drop point all adopt, each keeping its own existing members', () => {
  const outer = target('outer', [0, 0, 700, 500], ['outer-old', 'nested']);
  const inner = target('inner', [200, 100, 300, 250], ['inner-old']);
  const other = target('other', [800, 0, 300, 300], ['other-old']);
  const plans = M.planAltClickLockedGroupIntake(
    [outer, inner, other],
    { x: 350, y: 220 },
    ['new-node'],
  );
  assert.deepEqual(plans, [
    { targetId: 'outer', memberIds: ['outer-old', 'nested', 'new-node'], addedIds: ['new-node'] },
    { targetId: 'inner', memberIds: ['inner-old', 'new-node'], addedIds: ['new-node'] },
  ]);
});

test('stale locks and malformed geometry or destinations are ignored safely', () => {
  const stale = target('stale', [500, 0, 500, 300], ['copied-group'], { eligible: false });
  const good = target('good', [500, 0, 500, 300], ['member']);
  assert.deepEqual(
    M.planAltClickLockedGroupIntake([stale, good], { x: 650, y: 150 }, ['new-node']).map(
      (plan) => plan.targetId,
    ),
    ['good'],
  );
  for (const bad of [
    target('zero-width', [0, 0, 0, 300], ['a']),
    target('negative', [0, 0, -50, 300], ['a']),
    target('nan', [0, 0, NaN, 300], ['a']),
  ]) {
    assert.deepEqual(M.planAltClickLockedGroupIntake([bad, stale], { x: 100, y: 100 }, ['x']), []);
  }
  assert.deepEqual(M.planAltClickLockedGroupIntake([good], { x: 650, y: 150 }, []), []);
  assert.deepEqual(M.planAltClickLockedGroupIntake([good], { x: NaN, y: 150 }, ['x']), []);
  assert.deepEqual(M.planAltClickLockedGroupIntake([], { x: 650, y: 150 }, ['x']), []);
});
