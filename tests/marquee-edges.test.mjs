import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-marquee-test-'));
const outFile = join(outDir, 'marquee.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/marquee-edges.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

function rect(minX, minY, maxX, maxY) {
  return { minX, minY, maxX, maxY };
}

test('parses the native straight display path including its leading stub', () => {
  const geometry = M.parseSvgPathToPolylines('M530 -610 L537 -610 M537,-610 C687,-610 723,-610 873,-610');
  assert.ok(geometry);
  assert.deepEqual(geometry.bounds, { minX: 530, maxX: 873, minY: -610, maxY: -610 });
  assert.equal(M.geometryIntersectsRect(geometry, rect(700, -611, 701, -609)), true);
  assert.equal(M.geometryIntersectsRect(geometry, rect(600, -700, 620, -650)), false);
});

test('curved native edges collide with the real curve, not their bounding box', () => {
  const d = 'M-33,-610 C117,-610 123,605 273,605';
  const geometry = M.parseSvgPathToPolylines(d);
  assert.ok(geometry);
  assert.deepEqual(geometry.bounds, { minX: -33, maxX: 273, minY: -610, maxY: 605 });
  // 中点位于曲线上： (P0 + 3P1 + 3P2 + P3) / 8。
  const midX = (-33 + 3 * 117 + 3 * 123 + 273) / 8;
  const midY = (-610 + 3 * -610 + 3 * 605 + 605) / 8;
  assert.ok(M.geometryIntersectsRect(geometry, rect(midX - 0.5, midY - 0.5, midX + 0.5, midY + 0.5)));
  // 外接矩形左上角内部、明显远离弯线的空白：不应误选。
  assert.equal(M.geometryIntersectsRect(geometry, rect(170, -600, 260, -520)), false);
  // 外接矩形右上角内部、远离弯线的另一片空白。
  assert.equal(M.geometryIntersectsRect(geometry, rect(200, -600, 270, -540)), false);
});

test('long bowed cubic is flattened accurately along its entire path', () => {
  const geometry = M.parseSvgPathToPolylines('M537,605 C687,605 723,7120 873,7120');
  assert.ok(geometry);
  for (const t of [0.05, 0.25, 0.5, 0.75, 0.95]) {
    const u = 1 - t;
    const x = u ** 3 * 537 + 3 * u * u * t * 687 + 3 * u * t * t * 723 + t ** 3 * 873;
    const y = u ** 3 * 605 + 3 * u * u * t * 605 + 3 * u * t * t * 7120 + t ** 3 * 7120;
    assert.equal(
      M.geometryIntersectsRect(geometry, rect(x - 0.6, y - 0.6, x + 0.6, y + 0.6)),
      true,
      `curve point at t=${t}`,
    );
  }
  assert.equal(M.geometryIntersectsRect(geometry, rect(560, 3000, 640, 3100)), false);
});

test('wavy edge polyline is parsed from its visible display path', () => {
  const geometry = M.parseSvgPathToPolylines('M0,0 L10,14 L20,0 L30,14 L40,0');
  assert.ok(geometry);
  assert.equal(M.geometryIntersectsRect(geometry, rect(9, 9, 12, 12)), true);
  assert.equal(M.geometryIntersectsRect(geometry, rect(14, -2, 16, 2)), false);
});

test('supports relative, horizontal/vertical, quadratic and smooth curve commands', () => {
  const relative = M.parseSvgPathToPolylines('m10,20 l30,0 v10 h-30 z');
  assert.ok(relative);
  assert.equal(M.geometryIntersectsRect(relative, rect(39, 29, 41, 31)), true);
  assert.equal(M.geometryIntersectsRect(relative, rect(50, 50, 60, 60)), false);
  const smooth = M.parseSvgPathToPolylines('M0,0 C10,0 20,10 30,10 S50,20 60,0 Q80,-20 100,0 T140,0');
  assert.ok(smooth);
  assert.ok(smooth.subpaths[0].length > 10);
  assert.equal(M.segmentIntersectsRect(0, 0, 10, 10, rect(5, -1, 6, 11)), true);
  assert.equal(M.segmentIntersectsRect(0, 0, 10, 10, rect(11, 0, 20, 10)), false);
});

test('circle-rectangle hit test covers arrowheads touching a marquee boundary', () => {
  const arrowCenter = { x: 873, y: -610 };
  assert.equal(M.circleIntersectsRect(arrowCenter, M.ARROW_HIT_RADIUS, rect(880, -616, 890, -604)), true);
  assert.equal(M.circleIntersectsRect(arrowCenter, M.ARROW_HIT_RADIUS, rect(883, -610, 890, -600)), false);
  assert.equal(M.circleIntersectsRect(arrowCenter, M.ARROW_HIT_RADIUS, rect(800, -650, 1000, -616)), true);
});

test('malformed or unsupported path data falls back instead of throwing', () => {
  assert.equal(M.parseSvgPathToPolylines(''), null);
  assert.equal(M.parseSvgPathToPolylines('M 10'), null);
  assert.equal(M.parseSvgPathToPolylines('not a path'), null);
  assert.equal(M.parseSvgPathToPolylines('M0,0 A10,10 0 0 1 20,20'), null);
});
