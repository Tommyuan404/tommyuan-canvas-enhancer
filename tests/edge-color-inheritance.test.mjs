import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-edge-color-inheritance-test-'));
const outFile = join(outDir, 'edge-color-inheritance.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/edge-color-inheritance.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

test('resolves the exclusive mode from settings', () => {
  assert.equal(M.resolveEdgeColorInheritanceMode(undefined), 'none');
  assert.equal(M.resolveEdgeColorInheritanceMode(null), 'none');
  assert.equal(M.resolveEdgeColorInheritanceMode({}), 'none');
  assert.equal(M.resolveEdgeColorInheritanceMode({ inheritEdgeColor: false, inheritEdgeTargetColor: false }), 'none');
  assert.equal(M.resolveEdgeColorInheritanceMode({ inheritEdgeColor: true }), 'source');
  assert.equal(M.resolveEdgeColorInheritanceMode({ inheritEdgeTargetColor: true }), 'target');
  // 旧数据若异常同时开启，以「继承出口节点颜色」为准，结果仍只有一种模式。
  assert.equal(M.resolveEdgeColorInheritanceMode({ inheritEdgeColor: true, inheritEdgeTargetColor: true }), 'target');
});

test('target mode inherits only the exit (toNode) color, never the source color', () => {
  assert.equal(M.resolveInheritedEdgeColor('target', { from: '#ff0000', to: '#0033ff' }), '#0033ff');
  assert.equal(M.resolveInheritedEdgeColor('target', { from: '#ff0000', to: '#9900ff' }), '#9900ff');
  assert.equal(M.resolveInheritedEdgeColor('target', { from: '#ff0000', to: '#33ff00' }), '#33ff00');
  // 起点有色、终点无色（或终点尚未解析）时保持默认，不回退到起点色。
  assert.equal(M.resolveInheritedEdgeColor('target', { from: '#ff0000', to: '' }), '');
  assert.equal(M.resolveInheritedEdgeColor('target', { from: '#ff0000', to: undefined }), '');
  assert.equal(M.resolveInheritedEdgeColor('target', { from: '#ff0000' }), '');
});

test('source mode keeps the existing behavior and none disables inheritance', () => {
  assert.equal(M.resolveInheritedEdgeColor('source', { from: '#ff0000', to: '#0033ff' }), '#ff0000');
  assert.equal(M.resolveInheritedEdgeColor('source', { from: '#ff0000', to: '' }), '#ff0000');
  assert.equal(M.resolveInheritedEdgeColor('source', { from: '', to: '#0033ff' }), '');
  assert.equal(M.resolveInheritedEdgeColor('none', { from: '#ff0000', to: '#0033ff' }), '');
});

test('normalizes color values without converting native preset colors', () => {
  assert.equal(M.resolveInheritedEdgeColor('target', { to: ' #33ff00 ' }), '#33ff00');
  assert.equal(M.resolveInheritedEdgeColor('target', { to: '4' }), '4');
  assert.equal(M.resolveInheritedEdgeColor('target', { to: '   ' }), '');
  assert.equal(M.resolveInheritedEdgeColor('target', { to: null }), '');
  assert.equal(M.resolveInheritedEdgeColor('target', { to: 123 }), '');
});

test('enabling either switch turns the other off; disabling one leaves both off', () => {
  const settings = { inheritEdgeColor: true, inheritEdgeTargetColor: false };
  assert.equal(M.setEdgeColorInheritanceEnabled(settings, 'target', true), true);
  assert.deepEqual(settings, { inheritEdgeColor: false, inheritEdgeTargetColor: true });

  assert.equal(M.setEdgeColorInheritanceEnabled(settings, 'source', true), true);
  assert.deepEqual(settings, { inheritEdgeColor: true, inheritEdgeTargetColor: false });

  assert.equal(M.setEdgeColorInheritanceEnabled(settings, 'source', false), false);
  assert.deepEqual(settings, { inheritEdgeColor: false, inheritEdgeTargetColor: false });
  assert.equal(M.setEdgeColorInheritanceEnabled(settings, 'target', false), false);
  assert.deepEqual(settings, { inheritEdgeColor: false, inheritEdgeTargetColor: false });
});

test('turning on an already-enabled switch does not disturb the other switch', () => {
  const sourceOn = { inheritEdgeColor: true, inheritEdgeTargetColor: false };
  assert.equal(M.setEdgeColorInheritanceEnabled(sourceOn, 'source', true), false);
  assert.deepEqual(sourceOn, { inheritEdgeColor: true, inheritEdgeTargetColor: false });

  const targetOn = { inheritEdgeColor: false, inheritEdgeTargetColor: true };
  assert.equal(M.setEdgeColorInheritanceEnabled(targetOn, 'target', true), false);
  assert.deepEqual(targetOn, { inheritEdgeColor: false, inheritEdgeTargetColor: true });
});
