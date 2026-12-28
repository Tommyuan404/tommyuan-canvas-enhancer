import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-outline-colors-test-'));
const outFile = join(outDir, 'outline-colors.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/outline-colors.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

function settings(overrides = {}) {
  return {
    enableOutlineColorCustomization: true,
    enableDarkOutlineColors: false,
    darkOutlineColorAll: '',
    darkOutlineColorNodes: '',
    darkOutlineColorGroups: '',
    darkOutlineColorEdges: '',
    darkGroupLabelBackground: '',
    enableLightOutlineColors: false,
    lightOutlineColorAll: '',
    lightOutlineColorNodes: '',
    lightOutlineColorGroups: '',
    lightOutlineColorEdges: '',
    lightGroupLabelBackground: '',
    ...overrides,
  };
}

test('normalizes opaque RGB hex colors and rejects everything else', () => {
  assert.equal(M.normalizeHexColor('#ABC'), '#aabbcc');
  assert.equal(M.normalizeHexColor('  #12AbEf '), '#12abef');
  assert.equal(M.normalizeHexColor('# CD5C5C'), '#cd5c5c');
  assert.equal(M.normalizeHexColor(' # C D 5 C 5 C '), '#cd5c5c');
  assert.equal(M.normalizeHexColor('#\tA B C\n'), '#aabbcc');
  assert.equal(M.normalizeHexColor('000000'), '#000000');
  assert.equal(M.normalizeHexColor('#00000080'), '');
  assert.equal(M.normalizeHexColor('#12'), '');
  assert.equal(M.normalizeHexColor('#GGGGGG'), '');
  assert.equal(M.normalizeHexColor('rgb(0,0,0)'), '');
  assert.equal(M.normalizeHexColor('#'), '');
  assert.equal(M.normalizeHexColor(''), '');
  assert.equal(M.normalizeHexColor(null), '');
  assert.equal(M.normalizeHexColor(123), '');
});

test('compacts hex input whitespace while preserving typed letter case', () => {
  assert.equal(M.compactHexColorInput('# CD5C5C'), '#CD5C5C');
  assert.equal(M.compactHexColorInput('  # cd 5c 5c  '), '#cd5c5c');
  assert.equal(M.compactHexColorInput('#\tCD5C5C\n'), '#CD5C5C');
  assert.equal(M.compactHexColorInput('   '), '');
});

test('recognizes unfinished hex color prefixes so typing does not flash an error', () => {
  for (const value of ['#', 'C', 'CD', 'CD5C', 'CD5C5', '# CD5C', ' cd 5c ']) {
    assert.equal(M.isIncompleteHexColorInput(value), true, value);
  }
  for (const value of ['#12G', '#1234567', '##12', 'rgb(', '#CD5C5C']) {
    assert.equal(M.isIncompleteHexColorInput(value), false, value);
  }
});

test('master switch off removes every class and CSS variable, even with both themes configured', () => {
  const plan = M.resolveOutlineColorPlan(
    settings({
      enableOutlineColorCustomization: false,
      enableDarkOutlineColors: true,
      darkOutlineColorAll: '#ffffff',
      enableLightOutlineColors: true,
      lightOutlineColorAll: '#000000',
    }),
  );
  assert.deepEqual(plan, { classes: [], variables: {} });
});

test('theme switches are independent: dark colors only activate dark classes and variables', () => {
  const plan = M.resolveOutlineColorPlan(
    settings({
      enableDarkOutlineColors: true,
      darkOutlineColorAll: '#AABBCC',
      enableLightOutlineColors: false,
      lightOutlineColorAll: '#000000',
    }),
  );
  assert.deepEqual(plan.classes, [
    'ce-outline-color-custom',
    'ce-outline-custom-dark',
    'ce-outline-custom-dark-nodes',
    'ce-outline-custom-dark-groups',
    'ce-outline-custom-dark-edges',
  ]);
  assert.deepEqual(plan.variables, {
    '--ce-outline-dark-nodes-color': '#aabbcc',
    '--ce-outline-dark-groups-color': '#aabbcc',
    '--ce-outline-dark-edges-color': '#aabbcc',
  });
});

test('light colors only activate light classes and variables when dark theme is off', () => {
  const plan = M.resolveOutlineColorPlan(
    settings({
      enableDarkOutlineColors: false,
      darkOutlineColorAll: '#ffffff',
      enableLightOutlineColors: true,
      lightOutlineColorAll: '#000000',
    }),
  );
  assert.deepEqual(plan.classes, [
    'ce-outline-color-custom',
    'ce-outline-custom-light',
    'ce-outline-custom-light-nodes',
    'ce-outline-custom-light-groups',
    'ce-outline-custom-light-edges',
  ]);
  assert.deepEqual(plan.variables, {
    '--ce-outline-light-nodes-color': '#000000',
    '--ce-outline-light-groups-color': '#000000',
    '--ce-outline-light-edges-color': '#000000',
  });
});

test('precedence is individual color > shared color > native default', () => {
  const state = M.resolveOutlineThemeColors(
    settings({
      enableDarkOutlineColors: true,
      darkOutlineColorAll: '#abc',
      darkOutlineColorNodes: '#FF0000',
      darkOutlineColorGroups: '',
      darkOutlineColorEdges: 'not-a-color',
    }),
    'dark',
  );
  assert.deepEqual(state, {
    active: true,
    nodes: '#ff0000',
    groups: '#aabbcc',
    edges: '#aabbcc',
  });

  const native = M.resolveOutlineThemeColors(
    settings({
      enableDarkOutlineColors: true,
      darkOutlineColorAll: '',
      darkOutlineColorNodes: '',
      darkOutlineColorGroups: 'invalid',
      darkOutlineColorEdges: '',
    }),
    'dark',
  );
  assert.deepEqual(native, { active: true, nodes: '', groups: '', edges: '' });
});

test('plan only emits classes and variables for categories that resolve to a real color', () => {
  const plan = M.resolveOutlineColorPlan(
    settings({
      enableDarkOutlineColors: true,
      darkOutlineColorNodes: '#123',
      darkOutlineColorEdges: '#445566',
      enableLightOutlineColors: true,
      lightOutlineColorAll: '',
      lightOutlineColorGroups: '#777',
    }),
  );
  assert.deepEqual(plan.classes, [
    'ce-outline-color-custom',
    'ce-outline-custom-dark',
    'ce-outline-custom-dark-nodes',
    'ce-outline-custom-dark-edges',
    'ce-outline-custom-light',
    'ce-outline-custom-light-groups',
  ]);
  assert.deepEqual(plan.variables, {
    '--ce-outline-dark-nodes-color': '#112233',
    '--ce-outline-dark-edges-color': '#445566',
    '--ce-outline-light-groups-color': '#777777',
  });
});

test('enabled theme with all colors blank has no visual category classes or variables', () => {
  assert.deepEqual(
    M.resolveOutlineColorPlan(settings({ enableDarkOutlineColors: true })),
    { classes: ['ce-outline-color-custom', 'ce-outline-custom-dark'], variables: {} },
  );
});

test('automatic label text color picks the higher-contrast pure black or pure white', () => {
  assert.equal(M.outlineLabelTextColor('#000000'), '#ffffff');
  assert.equal(M.outlineLabelTextColor('#123'), '#ffffff');
  assert.equal(M.outlineLabelTextColor('#000080'), '#ffffff');
  assert.equal(M.outlineLabelTextColor('#ffffff'), '#000000');
  assert.equal(M.outlineLabelTextColor('#ffff00'), '#000000');
  assert.equal(M.outlineLabelTextColor('#ff0000'), '#000000');
  assert.equal(M.outlineLabelTextColor('not-a-color'), '');
  assert.equal(M.outlineLabelTextColor(''), '');
});

test('group label background is independent from the shared outline color', () => {
  const base = settings({
    enableDarkOutlineColors: true,
    darkOutlineColorAll: '#aaddff',
    darkGroupLabelBackground: '',
  });
  assert.deepEqual(M.resolveOutlineGroupLabelColors(base, 'dark'), {
    background: '',
    text: '',
  });
  const withoutLabel = M.resolveOutlineColorPlan(base);
  assert.equal(withoutLabel.classes.includes('ce-outline-custom-dark-group-label'), false);
  assert.equal('--ce-outline-dark-group-label-bg' in withoutLabel.variables, false);

  const withLabel = settings({
    ...base,
    darkGroupLabelBackground: '#123',
  });
  assert.deepEqual(M.resolveOutlineGroupLabelColors(withLabel, 'dark'), {
    background: '#112233',
    text: '#ffffff',
  });
  const plan = M.resolveOutlineColorPlan(withLabel);
  assert.equal(plan.classes.includes('ce-outline-custom-dark-group-label'), true);
  assert.equal(plan.variables['--ce-outline-dark-group-label-bg'], '#112233');
  assert.equal(plan.variables['--ce-outline-dark-group-label-text'], '#ffffff');
  // The shared color still controls the three outline categories only.
  assert.equal(plan.variables['--ce-outline-dark-nodes-color'], '#aaddff');
  assert.equal(plan.variables['--ce-outline-dark-groups-color'], '#aaddff');
  assert.equal(plan.variables['--ce-outline-dark-edges-color'], '#aaddff');
});

test('group label colors respect theme and master switches independently', () => {
  const darkLabel = settings({
    enableDarkOutlineColors: true,
    darkGroupLabelBackground: '#000000',
    enableLightOutlineColors: true,
    lightGroupLabelBackground: '#ffffff',
  });
  const both = M.resolveOutlineColorPlan(darkLabel);
  assert.equal(both.variables['--ce-outline-dark-group-label-bg'], '#000000');
  assert.equal(both.variables['--ce-outline-dark-group-label-text'], '#ffffff');
  assert.equal(both.variables['--ce-outline-light-group-label-bg'], '#ffffff');
  assert.equal(both.variables['--ce-outline-light-group-label-text'], '#000000');

  const darkOff = M.resolveOutlineColorPlan({ ...darkLabel, enableDarkOutlineColors: false });
  assert.equal('--ce-outline-dark-group-label-bg' in darkOff.variables, false);
  assert.equal(darkOff.classes.includes('ce-outline-custom-dark-group-label'), false);
  assert.equal(darkOff.variables['--ce-outline-light-group-label-bg'], '#ffffff');

  assert.deepEqual(
    M.resolveOutlineColorPlan({ ...darkLabel, enableOutlineColorCustomization: false }),
    { classes: [], variables: {} },
  );
});
