import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-group-lock-fit-test-'));
const outFile = join(outDir, 'group-lock.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/group-lock.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

function fakeGroup({ id = 'group-1', x = 0, y = 0, width = 500, height = 400, unknownData = {} } = {}) {
  return {
    id,
    x,
    y,
    width,
    height,
    unknownData,
    nodeEl: { classList: { contains: (cls) => cls === 'canvas-node-group' } },
  };
}

function node(id, x, y, width, height) {
  return { id, x, y, width, height };
}

test('lock records remain compatible: old records have no padding, new records persist it', () => {
  const unknownData = { enhancerGroupLock: { version: 1, members: ['b', 'a', 'group-1', 'a'] } };
  const group = fakeGroup({ unknownData });
  assert.deepEqual(M.readGroupLock(group), { version: 1, members: ['b', 'a'] });

  M.writeGroupLock(group, ['b', 'a', 'a'], 40.12345);
  assert.deepEqual(group.unknownData[M.GROUP_LOCK_KEY], {
    version: 1,
    members: ['a', 'b'],
    padding: 40.123,
  });
  assert.deepEqual(M.readGroupLock(group), {
    version: 1,
    members: ['a', 'b'],
    padding: 40.123,
  });

  M.writeGroupLock(group, ['a'], -5);
  assert.deepEqual(M.readGroupLock(group), { version: 1, members: ['a'] });

  M.writeGroupLock(group, null);
  assert.equal(M.readGroupLock(group), null);
  assert.equal(Object.hasOwn(group.unknownData, M.GROUP_LOCK_KEY), false);
});

test('padding is derived from the group geometry at lock time', () => {
  const before = fakeGroup({ x: -3620, y: -3780, width: 530, height: 340 });
  const members = [
    node('aaa', -3580, -3740, 250, 60),
    node('bbb', -3380, -3540, 250, 60),
  ];
  assert.equal(M.deriveGroupLockPadding(before, members, 40), 40);
  assert.equal(M.deriveGroupLockPadding(before, [], 40), 40);
  assert.equal(
    M.deriveGroupLockPadding(before, [node('outside', 500, 500, 100, 100)], 40),
    40,
  );
});

test('the fitted frame matches the before and after states drawn in the demo canvas', () => {
  const a0 = node('aaa', -3580, -3740, 250, 60);
  const b0 = node('bbb', -3380, -3540, 250, 60);
  assert.deepEqual(M.lockedGroupBoundsForMembers([a0, b0], 40), {
    x: -3620,
    y: -3780,
    width: 530,
    height: 340,
  });

  const a1 = node('aaa', -2680, -3740, 250, 60);
  const b1 = node('bbb', -2080, -3160, 250, 60);
  assert.deepEqual(M.lockedGroupBoundsForMembers([a1, b1], 40), {
    x: -2720,
    y: -3780,
    width: 930,
    height: 720,
  });
});

test('frame follows a moved member outward immediately and still contains it at any distance', () => {
  const a = node('aaa', 100, 100, 120, 60);
  const b = node('bbb', 400, 300, 100, 50);
  assert.deepEqual(M.lockedGroupBoundsForMembers([a, b], 20), {
    x: 80,
    y: 80,
    width: 440,
    height: 290,
  });
  b.x = 2000;
  b.y = 1500;
  const far = M.lockedGroupBoundsForMembers([a, b], 20);
  assert.deepEqual(far, { x: 80, y: 80, width: 2040, height: 1490 });
  for (const member of [a, b]) {
    assert.ok(far.x <= member.x && far.y <= member.y);
    assert.ok(far.x + far.width >= member.x + member.width);
    assert.ok(far.y + far.height >= member.y + member.height);
  }
});

test('frame shrinks when members move inward or become smaller', () => {
  const a = node('aaa', 0, 0, 100, 50);
  const b = node('bbb', 300, 200, 100, 50);
  assert.deepEqual(M.lockedGroupBoundsForMembers([a, b], 10), {
    x: -10,
    y: -10,
    width: 420,
    height: 270,
  });
  b.x = 150;
  b.y = 120;
  assert.deepEqual(M.lockedGroupBoundsForMembers([a, b], 10), {
    x: -10,
    y: -10,
    width: 270,
    height: 190,
  });
  a.width = 60;
  a.height = 30;
  assert.deepEqual(M.lockedGroupBoundsForMembers([a, b], 10), {
    x: -10,
    y: -10,
    width: 270,
    height: 190,
  });
  b.width = 40;
  b.height = 20;
  assert.deepEqual(M.lockedGroupBoundsForMembers([a, b], 10), {
    x: -10,
    y: -10,
    width: 210,
    height: 160,
  });
});

test('no existing member leaves the previous frame alone; missing members are ignored', () => {
  assert.equal(M.lockedGroupBoundsForMembers([], 40), null);
  assert.equal(M.lockedGroupBoundsForMembers([node('bad', NaN, 0, 10, 10)], 40), null);
  assert.deepEqual(
    M.lockedGroupBoundsForMembers([node('ok', 50, 60, 100, 40), node('missing', NaN, NaN, NaN, NaN)], 5),
    { x: 45, y: 55, width: 110, height: 50 },
  );
});

test('extra padding is kept on every side as the member hull changes', () => {
  const member = node('aaa', 100, 100, 250, 60);
  assert.deepEqual(M.lockedGroupBoundsForMembers([member], 40), {
    x: 60,
    y: 60,
    width: 330,
    height: 140,
  });
  member.x = 1000;
  member.y = 600;
  assert.deepEqual(M.lockedGroupBoundsForMembers([member], 40), {
    x: 960,
    y: 560,
    width: 330,
    height: 140,
  });
});

test('batch action includes every selected group and ignores ordinary nodes or duplicates', () => {
  const groupA = fakeGroup({ id: 'outer' });
  const groupB = fakeGroup({ id: 'inner' });
  const groupC = fakeGroup({ id: 'overlap' });
  const ordinaryNode = { ...node('text', 0, 0, 100, 100), nodeEl: { classList: { contains: () => false } } };
  assert.equal(M.resolveGroupLockBatchState([]), null);
  assert.equal(M.resolveGroupLockBatchState([ordinaryNode]), null);
  const action = M.resolveGroupLockBatchState([groupA, groupB, ordinaryNode, groupA, groupC]);
  assert.equal(action.mode, 'lock');
  assert.deepEqual(action.targets.map((g) => g.id), ['outer', 'inner', 'overlap']);
  assert.deepEqual(action.locked, []);
  assert.deepEqual(action.unlocked.map((g) => g.id), ['outer', 'inner', 'overlap']);
});

test('mixed batch only locks the unlocked groups and keeps existing lock data intact', () => {
  const locked = fakeGroup({ id: 'already-locked' });
  M.writeGroupLock(locked, ['old-member'], 40);
  const lockedBefore = JSON.stringify(locked.unknownData);
  const freshA = fakeGroup({ id: 'fresh-a' });
  const freshB = fakeGroup({ id: 'fresh-b' });
  const action = M.resolveGroupLockBatchState([locked, freshA, freshB]);
  assert.equal(action.mode, 'lock');
  assert.deepEqual(action.locked, [locked]);
  assert.deepEqual(action.unlocked, [freshA, freshB]);
  assert.equal(JSON.stringify(locked.unknownData), lockedBefore);
});

test('batch only switches to unlock when every selected group is already locked', () => {
  const a = fakeGroup({ id: 'a' });
  const b = fakeGroup({ id: 'b' });
  M.writeGroupLock(a, ['m1'], 40);
  M.writeGroupLock(b, ['m2'], 20);
  const action = M.resolveGroupLockBatchState([a, b]);
  assert.equal(action.mode, 'unlock');
  assert.deepEqual(action.targets, [a, b]);
  assert.deepEqual(action.locked, [a, b]);
  assert.deepEqual(action.unlocked, []);
});
