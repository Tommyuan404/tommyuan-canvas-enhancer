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

test('pulling one member outside removes only that member and leaves the rest in their original order', () => {
  const locked = target('locked', [-620, -60, 830, 620], ['dc41', '17e7', 'f0e7']);
  const plans = M.planAltClickLockedGroupDetach([locked], { x: 400, y: 200 }, ['f0e7']);
  assert.deepEqual(plans, [
    { targetId: 'locked', memberIds: ['dc41', '17e7'], removedIds: ['f0e7'] },
  ]);
  assert.deepEqual(locked.lock.members, ['dc41', '17e7', 'f0e7']);
});

test('a destination inside or on the original frame keeps membership and is not a pull-out', () => {
  const locked = target('locked', [0, 0, 600, 300], ['a', 'b']);
  for (const point of [
    { x: 0, y: 0 },
    { x: 600, y: 300 },
    { x: 0, y: 150 },
    { x: 599.9, y: 299.9 },
    { x: 300, y: 1 },
  ]) {
    assert.deepEqual(M.planAltClickLockedGroupDetach([locked], point, ['b']), []);
  }
});

test('moving a locked group as a whole never detaches its own children from its own lock', () => {
  const moving = target('moving-lock', [0, 0, 300, 200], ['child-a', 'child-b']);
  assert.deepEqual(
    M.planAltClickLockedGroupDetach([moving], { x: 900, y: 800 }, ['moving-lock', 'child-a', 'child-b']),
    [],
  );
  // 同一成员集合若落点仍在原框内，也不会重复并入自己的锁。
  assert.deepEqual(M.planAltClickLockedGroupIntake([moving], { x: 150, y: 100 }, ['moving-lock', 'child-a']), []);
});

test('pulling out a nested group removes the group itself and every member carried with it', () => {
  const outer = target('outer', [0, 0, 1000, 800], ['old', 'inner', 'child-a', 'child-b', 'leftover']);
  const inner = target('inner', [100, 100, 400, 300], ['child-a', 'child-b']);
  const plans = M.planAltClickLockedGroupDetach(
    [outer, inner],
    { x: 1500, y: 1200 },
    ['inner', 'child-a', 'child-b'],
  );
  assert.deepEqual(plans, [
    {
      targetId: 'outer',
      memberIds: ['old', 'leftover'],
      removedIds: ['inner', 'child-a', 'child-b'],
    },
  ]);
});

test('pulling an ordinary member out of an inner lock can leave it inside the outer lock', () => {
  const outer = target('outer', [0, 0, 1000, 800], ['outer-a', 'inner', 'member']);
  const inner = target('inner', [100, 100, 400, 300], ['inner-b', 'member']);
  // 落点 (700,400)：仍在外层内，但已离开内层原边框。
  const detach = M.planAltClickLockedGroupDetach([outer, inner], { x: 700, y: 400 }, ['member']);
  assert.deepEqual(detach, [
    { targetId: 'inner', memberIds: ['inner-b'], removedIds: ['member'] },
  ]);
  const intake = M.planAltClickLockedGroupIntake([outer, inner], { x: 700, y: 400 }, ['member']);
  // member 原本就是外层的直接成员，不需要重复添加，也没有加入已经离开的内层。
  assert.deepEqual(intake, []);
});

test('overlapping locks release a shared member only where the destination is outside their original frame', () => {
  const outer = target('outer', [0, 0, 1000, 800], ['a', 'shared']);
  const inner = target('inner', [200, 100, 300, 250], ['shared', 'b']);
  const outsideBoth = M.planAltClickLockedGroupDetach([outer, inner], { x: 1200, y: 500 }, ['shared']);
  assert.deepEqual(outsideBoth, [
    { targetId: 'outer', memberIds: ['a'], removedIds: ['shared'] },
    { targetId: 'inner', memberIds: ['b'], removedIds: ['shared'] },
  ]);
  const onlyInner = M.planAltClickLockedGroupDetach([outer, inner], { x: 700, y: 400 }, ['shared']);
  assert.deepEqual(onlyInner, [
    { targetId: 'inner', memberIds: ['b'], removedIds: ['shared'] },
  ]);
  const insideBoth = M.planAltClickLockedGroupDetach([outer, inner], { x: 350, y: 220 }, ['shared']);
  assert.deepEqual(insideBoth, []);
});

test('a direct transfer detaches from the source lock and is planned for intake by the destination lock', () => {
  const source = target('source', [0, 0, 400, 300], ['moved-member', 'remain']);
  const destination = target('destination', [1000, 0, 600, 400], ['host']);
  const moved = ['moved-member', 'carried-group'];
  const detach = M.planAltClickLockedGroupDetach([source, destination], { x: 1250, y: 200 }, moved);
  const intake = M.planAltClickLockedGroupIntake([source, destination], { x: 1250, y: 200 }, moved);
  assert.deepEqual(detach, [
    { targetId: 'source', memberIds: ['remain'], removedIds: ['moved-member'] },
  ]);
  assert.deepEqual(intake, [
    {
      targetId: 'destination',
      memberIds: ['host', 'moved-member', 'carried-group'],
      addedIds: ['moved-member', 'carried-group'],
    },
  ]);
});

test('pulling out the final members returns an empty membership so the emptied lock can be released', () => {
  const locked = target('locked', [0, 0, 400, 300], ['a', 'b']);
  assert.deepEqual(M.planAltClickLockedGroupDetach([locked], { x: -300, y: -200 }, ['a', 'b']), [
    { targetId: 'locked', memberIds: [], removedIds: ['a', 'b'] },
  ]);
});

test('detach ignores nonmembers, stale locks, malformed inputs and duplicate moved ids', () => {
  const locked = target('locked', [0, 0, 400, 300], ['a', 'b']);
  assert.deepEqual(M.planAltClickLockedGroupDetach([locked], { x: 900, y: 900 }, ['not-a-member']), []);
  assert.deepEqual(M.planAltClickLockedGroupDetach([locked], { x: 900, y: 900 }, ['a', 'a', '', null]), [
    { targetId: 'locked', memberIds: ['b'], removedIds: ['a'] },
  ]);
  const stale = target('stale', [0, 0, 400, 300], ['other'], { eligible: false });
  assert.deepEqual(M.planAltClickLockedGroupDetach([stale], { x: 900, y: 900 }, ['other']), []);
  assert.deepEqual(M.planAltClickLockedGroupDetach([locked], { x: NaN, y: 900 }, ['a']), []);
  assert.deepEqual(M.planAltClickLockedGroupDetach([locked], { x: 900, y: 900 }, []), []);
  const bad = target('bad', [0, 0, Infinity, 300], ['c']);
  assert.deepEqual(M.planAltClickLockedGroupDetach([bad], { x: 900, y: 900 }, ['c']), []);
});
