import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-drag-align-snap-test-'));
const outFile = join(outDir, 'drag-align-snap.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/drag-align-snap.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

test('dragging inside an outer group snaps both center axes to the outer frame', () => {
  const outer = { id: 'outer', x: -1000, y: -160, width: 1680, height: 1500, ancestor: true };
  // 圆形节点 250×250；原始位置中心 (-205, 595)，距外层中心 (-160, 590) 分别差 45、5。
  const moving = { x: -330, y: 470, width: 250, height: 250 };
  const snap = M.resolveDragAlignmentSnap(moving, [outer], 60);
  assert.equal(snap.dx, 45);
  assert.equal(snap.dy, -5);
  assert.equal(snap.guideX, -160);
  assert.equal(snap.guideY, 590);
  assert.equal(snap.guideXKind, 'center');
  assert.equal(snap.guideYKind, 'center');
  assert.equal(moving.x + snap.dx + moving.width / 2, -160);
  assert.equal(moving.y + snap.dy + moving.height / 2, 590);
});

test('the enclosing group center is preferred over a slightly closer unrelated line', () => {
  const outer = { id: 'outer', x: -500, y: 0, width: 1000, height: 800, ancestor: true };
  const unrelated = { id: 'other', x: -1, y: 900, width: 100, height: 60 };
  // 被拖对象中心比外层中心偏 3px；左侧边离无关节点左缘只差 2px，但外层中心应优先。
  const moving = { x: -53, y: 300, width: 100, height: 60 };
  const snap = M.resolveDragAlignmentSnap(moving, [unrelated, outer], 10);
  assert.equal(snap.dx, 3);
  assert.equal(snap.guideX, 0);
  assert.equal(snap.guideXKind, 'center');
});

test('edges snap to matching edges of nearby nodes and ignore lines outside the threshold', () => {
  const target = { id: 'target', x: 100, y: 500, width: 200, height: 60 };
  const moving = { x: 83, y: 100, width: 50, height: 40 };
  const snap = M.resolveDragAlignmentSnap(moving, [target], 20);
  assert.equal(snap.dx, 17);
  assert.equal(snap.dy, 0);
  assert.equal(snap.guideX, 100);
  assert.equal(snap.guideXKind, 'edge');
  assert.equal(snap.guideY, undefined);
  assert.equal(snap.guideYKind, undefined);
  assert.equal(moving.x + snap.dx, target.x);

  const far = M.resolveDragAlignmentSnap({ ...moving, x: -500, y: 870 }, [target], 20);
  assert.equal(far.dx, 0);
  assert.equal(far.dy, 0);
  assert.equal(far.guideX, undefined);
});

test('x and y axes can snap independently to different objects', () => {
  const left = { id: 'left', x: 0, y: 1000, width: 200, height: 100 };
  const top = { id: 'top', x: 900, y: 0, width: 100, height: 200 };
  // 左边与 left 左边相差 2；顶边与 top 顶边相差 3；其它线都不在阈值内。
  const moving = { x: 2, y: 3, width: 80, height: 80 };
  const snap = M.resolveDragAlignmentSnap(moving, [left, top], 6);
  assert.equal(snap.dx, -2);
  assert.equal(snap.dy, -3);
  assert.equal(snap.guideX, 0);
  assert.equal(snap.guideY, 0);
  assert.equal(snap.guideXKind, 'edge');
  assert.equal(snap.guideYKind, 'edge');
});
