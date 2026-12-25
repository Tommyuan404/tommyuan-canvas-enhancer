import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-group-export-test-'));
const outFile = join(outDir, 'selection.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/features/group-export-selection.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

const isGroup = (n) => n.type === 'group';
const ids = (nodes) => nodes.map((n) => n.id);
const group = (id, x, y, width, height) => ({ id, type: 'group', x, y, width, height });
const card = (id, x, y, width = 250, height = 60) => ({ id, type: 'text', x, y, width, height });

test('selecting a group exports the frame plus all contained cards', () => {
  const g = group('g1', 0, 0, 710, 1190);
  const title = card('title', 40, 30, 342, 60);
  const body = card('body', 40, 140, 390, 657);
  const outside = card('outside', -400, 100);
  const all = [outside, g, title, body];
  const selected = [g];
  const expanded = M.expandExportSelection(all, selected, isGroup);
  assert.deepEqual(ids(expanded), ['g1', 'title', 'body']);
  assert.equal(expanded[1], title, 'keeps original node references');
  assert.ok(!expanded.includes(outside));
});

test('a selected group nested inside an unselected outer group does not pull in siblings or the outer frame', () => {
  const outer = group('outer', 0, 0, 1000, 1000);
  const inner = group('inner', 100, 100, 400, 300);
  const innerCard = card('innerCard', 130, 160);
  const sibling = card('sibling', 650, 160);
  const expanded = M.expandExportSelection([outer, inner, innerCard, sibling], [inner], isGroup);
  assert.deepEqual(ids(expanded), ['inner', 'innerCard']);
});

test('selecting an outer group includes nested groups and their members exactly once', () => {
  const outer = group('outer', 0, 0, 1000, 1000);
  const inner = group('inner', 100, 100, 400, 300);
  const cardA = card('a', 130, 160);
  const outside = card('outside', 1200, 160);
  const all = [outer, inner, cardA, outside];
  assert.deepEqual(ids(M.expandExportSelection(all, [outer], isGroup)), ['outer', 'inner', 'a']);
  assert.deepEqual(ids(M.expandExportSelection(all, [inner], isGroup)), ['inner', 'a']);
  assert.deepEqual(ids(M.expandExportSelection(all, [outer, inner, cardA], isGroup)), ['outer', 'inner', 'a']);
});

test('selecting an ordinary card inside a group does not implicitly export its frame or siblings', () => {
  const g = group('g', 0, 0, 800, 500);
  const cardA = card('a', 40, 40);
  const cardB = card('b', 300, 40);
  const outside = card('outside', 900, 40);
  assert.deepEqual(ids(M.expandExportSelection([g, cardA, cardB, outside], [cardA], isGroup)), ['a']);
});

test('mixed selection keeps explicitly selected outside cards plus group members', () => {
  const g = group('g', 0, 0, 800, 500);
  const a = card('a', 40, 40);
  const outside = card('outside', -500, 40);
  const expanded = M.expandExportSelection([g, a, outside], [outside, g], isGroup);
  assert.deepEqual(ids(expanded), ['outside', 'g', 'a']);
});

test('containment includes cards touching the frame boundary and excludes protruding cards', () => {
  const g = group('g', 0, 0, 800, 500);
  const flush = card('flush', 0, 440, 800, 60);
  const nearly = card('nearly', -0.4, 40, 250, 60);
  const protruding = card('protruding', -1, 40, 250, 60);
  const far = card('far', 900, 40);
  assert.deepEqual(
    ids(M.expandExportSelection([g, flush, nearly, protruding, far], [g], isGroup)),
    ['g', 'flush', 'nearly'],
  );
  assert.equal(M.nodeInsideGroup(flush, g), true);
  assert.equal(M.nodeInsideGroup(protruding, g), false);
});

test('invalid geometry is ignored and groups with no members still export their own frame', () => {
  const g = group('empty', 10, 10, 400, 300);
  const broken = card('broken', Infinity, 0);
  assert.deepEqual(ids(M.expandExportSelection([g, broken], [g, broken], isGroup)), ['empty']);
  assert.equal(M.nodeInsideGroup(broken, g), false);
});
