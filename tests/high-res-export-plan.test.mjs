import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

// 测试纯规划模块：先即时打包成 CommonJS，再在 Node 中断言，不依赖 Obsidian。
const outDir = mkdtempSync(join(tmpdir(), 'ce-export-plan-test-'));
const outFile = join(outDir, 'planner.cjs');
esbuild.buildSync({
  entryPoints: [new URL('../src/features/high-res-export-plan.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: outFile,
  logLevel: 'silent',
});
const require = createRequire(import.meta.url);
const P = require(outFile);
test.after(() => rmSync(outDir, { recursive: true, force: true }));

const LIMIT = P.HD_EXPORT_PANEL_LIMITS;
function regionOf(nodes) {
  const x0 = Math.min(...nodes.map((n) => n.x));
  const y0 = Math.min(...nodes.map((n) => n.y));
  const x1 = Math.max(...nodes.map((n) => n.x + n.width));
  const y1 = Math.max(...nodes.map((n) => n.y + n.height));
  return {
    x: Math.floor(x0 - 200),
    y: Math.floor(y0 - 200),
    width: Math.ceil(x1 - x0 + 400),
    height: Math.ceil(y1 - y0 + 400),
  };
}
function assertPanelsValid(selection) {
  for (const plan of selection.panels) {
    const { width, height, cols, rows, tiles, scale } = plan;
    assert.ok(width > 0 && height > 0);
    assert.ok(width <= LIMIT.maxSide && height <= LIMIT.maxSide, `side ${width}x${height}`);
    assert.ok(width * height <= LIMIT.maxPixels, `area ${width}x${height}`);
    assert.ok(cols >= 1 && rows >= 1 && tiles >= 1);
    assert.ok(scale >= 1, `detail scale ${scale}`);
  }
}
function contains(outer, inner) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

test('normalizes unknown quality values to auto', () => {
  assert.equal(P.normalizeHdExportQuality(undefined), 'auto');
  assert.equal(P.normalizeHdExportQuality('bogus'), 'auto');
  assert.equal(P.normalizeHdExportQuality('2'), '2');
  assert.equal(P.normalizeHdExportQuality(1.5), '1.5');
});

test('small card is rendered at native 400% in a single PNG', () => {
  const nodes = [{ x: 3482, y: 449, width: 487, height: 60 }];
  const p = P.planHdExport(regionOf(nodes), nodes, 'auto', 1);
  assert.equal(p.mode, 'single');
  assert.equal(p.scale, 4);
  assert.deepEqual([p.single.width, p.single.height], [3548, 1840]);
  assert.ok(p.single.width * p.single.height <= LIMIT.maxPixels);
});

test('medium selection takes the highest continuous scale within budget', () => {
  const nodes = [{ x: 0, y: 0, width: 8000, height: 5000 }];
  const p = P.planHdExport(regionOf(nodes), nodes, 'auto', 1);
  assert.equal(p.mode, 'single');
  assert.equal(p.scale, 1.72);
  assert.deepEqual([p.single.width, p.single.height], [14448, 9288]);
  assert.ok(p.single.width * p.single.height <= LIMIT.maxPixels);
});

test('an oversized selection becomes bounded detail panels plus an overview, never null', () => {
  // 远大于旧版 8192² 限制的稀疏长白板。
  const nodes = [
    { x: 60, y: 449, width: 487, height: 60 },
    { x: 17458, y: 9000, width: 1000, height: 300 },
    { x: 45500, y: 189000, width: 400, height: 300 },
    { x: 1200, y: 120000, width: 800, height: 600 },
  ];
  const p = P.planHdExport(regionOf(nodes), nodes, 'auto', 1);
  assert.equal(p.mode, 'tiled');
  assert.ok(p.scale >= 1);
  assert.ok(p.panels.length > 0);
  assertPanelsValid(p);
  assert.ok(p.overview);
  assert.ok(p.overview.width <= LIMIT.maxSide && p.overview.height <= LIMIT.maxSide);
  assert.ok(p.overview.width * p.overview.height <= LIMIT.maxPixels);
  for (const node of nodes) {
    assert.ok(p.panels.some((panel) => contains(panel.region, node)), `node ${node.x},${node.y}`);
  }
});

test('a single giant node is sliced into seamless bounded fragments', () => {
  const node = { x: 100, y: 200, width: 18000, height: 9000 };
  const root = regionOf([node]);
  const p = P.planHdExport(root, [node], '1', 1);
  assert.equal(p.mode, 'tiled');
  assert.equal(p.scale, 1);
  assertPanelsValid(p);
  for (const panel of p.panels) {
    assert.ok(contains(root, panel.region), 'every fragment stays inside the padded root region');
  }
  // 1× 时输出像素数等于世界面积；各片段面积之和等于根区域，说明无缝且不重不漏。
  const covered = p.panels.reduce((sum, panel) => sum + panel.width * panel.height, 0);
  assert.equal(covered, root.width * root.height);
});

test('pinned quality is respected for tiling and does not silently downgrade', () => {
  const nodes = [{ x: 0, y: 0, width: 8000, height: 5000 }];
  const p = P.planHdExport(regionOf(nodes), nodes, '4', 1);
  assert.equal(p.mode, 'tiled');
  assert.equal(p.scale, 4);
  assertPanelsValid(p);
  assert.ok(p.overview);
  assert.ok(p.totalPanelPixels > 0);
});

test('sparse far-apart cards do not create blank panels', () => {
  const nodes = [
    { x: 0, y: 0, width: 300, height: 100 },
    { x: 500000, y: 800000, width: 300, height: 100 },
  ];
  const p = P.planHdExport(regionOf(nodes), nodes, 'auto', 1);
  assert.equal(p.mode, 'tiled');
  assert.equal(p.panels.length, 2);
  assertPanelsValid(p);
  assert.ok(p.totalPanelPixels < 10_000_000);
  assert.ok(p.overview.width > 0 && p.overview.height > 0);
});

test('pixel ratio is included in the output budget', () => {
  const nodes = [{ x: 0, y: 0, width: 487, height: 60 }];
  const p = P.planHdExport(regionOf(nodes), nodes, 'auto', 1.25);
  assert.equal(p.mode, 'single');
  assert.equal(p.pixelRatio, 1.25);
  assert.ok(p.single.width * p.single.height <= LIMIT.maxPixels);
  assert.ok(p.single.width <= LIMIT.maxSide && p.single.height <= LIMIT.maxSide);
});
