import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import esbuild from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'ce-group-aware-align-test-'));
const outFile = join(outDir, 'align.cjs');
esbuild.buildSync({
  entryPoints: [
    new URL('../src/canvas/align.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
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

function node(id, x, y, width, height, isGroup = false) {
  return {
    id,
    x,
    y,
    width,
    height,
    color: '',
    unknownData: {},
    nodeEl: { classList: { contains: (cls) => isGroup && cls === 'canvas-node-group' } },
    getBBox() {
      return { minX: this.x, minY: this.y, maxX: this.x + this.width, maxY: this.y + this.height };
    },
    moveTo(pos) {
      this.x = Math.round(pos.x);
      this.y = Math.round(pos.y);
    },
  };
}

/**
 * containment: 分组 id → 该分组内部全部成员的 id（与插件包装后的 getContainingNodes 一样，
 * 锁定分组返回锁记录成员，未锁分组返回几何包含的成员）。
 */
function makeCanvas(nodes, containment = {}) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    readonly: false,
    nodes: byId,
    edges: new Map(),
    selection: new Set(),
    gridSpacing: 20,
    frames: 0,
    saves: 0,
    requestFrame() {
      this.frames++;
    },
    requestSave() {
      this.saves++;
    },
    getContainingNodes(box) {
      for (const [groupId, memberIds] of Object.entries(containment)) {
        const group = byId.get(groupId);
        if (!group) continue;
        const b = group.getBBox();
        if (b.minX === box.minX && b.minY === box.minY && b.maxX === box.maxX && b.maxY === box.maxY) {
          return [group, ...memberIds.map((id) => byId.get(id)).filter(Boolean)];
        }
      }
      return [];
    },
  };
}

function rect(n) {
  return { x: n.x, y: n.y, width: n.width, height: n.height };
}

function demoGroupAndCircle() {
  // 与用户演示白板一致：锁定分组边框 = 成员包围盒 + 35px 留白，右侧另有一个圆形节点。
  const group = node('group', -304, 266, 769, 589, true);
  group.unknownData = {
    enhancerGroupLock: {
      version: 1,
      members: ['red', 'blue', 'purple', 'green'],
      padding: 35,
    },
  };
  const red = node('red', -269, 301, 250, 60);
  const blue = node('blue', 180, 301, 250, 60);
  const purple = node('purple', 180, 420, 250, 60);
  const green = node('green', 180, 760, 250, 60);
  const circle = node('circle', 540, 440, 250, 250);
  const canvas = makeCanvas([group, red, blue, purple, green, circle], {
    group: ['red', 'blue', 'purple', 'green'],
  });
  canvas.selection.add(group);
  canvas.selection.add(circle);
  return { canvas, group, red, blue, purple, green, circle };
}

test('right alignment moves a locked group frame together with every member (demo geometry)', () => {
  const { canvas, group, red, blue, purple, green, circle } = demoGroupAndCircle();
  const result = M.executeAlignAction(canvas, 'right', { groupAware: true });
  assert.equal(result.ok, true);
  // 分组右缘与右侧节点右缘都到 x=790；组内四张卡片随边框一起 +325，内部布局不变。
  assert.deepEqual(rect(group), { x: 21, y: 266, width: 769, height: 589 });
  assert.deepEqual(rect(circle), { x: 540, y: 440, width: 250, height: 250 });
  assert.deepEqual(rect(red), { x: 56, y: 301, width: 250, height: 60 });
  assert.deepEqual(rect(blue), { x: 505, y: 301, width: 250, height: 60 });
  assert.deepEqual(rect(purple), { x: 505, y: 420, width: 250, height: 60 });
  assert.deepEqual(rect(green), { x: 505, y: 760, width: 250, height: 60 });
  assert.equal(group.x + group.width, circle.x + circle.width);
  // 边框与成员的相对位置、锁定留白保持原值。
  assert.equal(group.x - red.x, -35);
  assert.equal(group.x + group.width - blue.x - blue.width, 35);
  assert.equal(canvas.frames, 1);
  assert.equal(canvas.saves, 1);
});

test('turning group-aware alignment off restores the previous frame-only behavior', () => {
  const off = demoGroupAndCircle();
  M.executeAlignAction(off.canvas, 'right', { groupAware: false });
  assert.deepEqual(rect(off.group), { x: 21, y: 266, width: 769, height: 589 });
  // 旧行为只移动分组外框，成员留在原地（锁定分组之后会回弹，表现为对不齐）。
  assert.deepEqual(rect(off.red), { x: -269, y: 301, width: 250, height: 60 });
  assert.deepEqual(rect(off.blue), { x: 180, y: 301, width: 250, height: 60 });
  assert.deepEqual(rect(off.purple), { x: 180, y: 420, width: 250, height: 60 });
  assert.deepEqual(rect(off.green), { x: 180, y: 760, width: 250, height: 60 });

  const defaultsOff = demoGroupAndCircle();
  M.executeAlignAction(defaultsOff.canvas, 'right');
  assert.deepEqual(rect(defaultsOff.group), { x: 21, y: 266, width: 769, height: 589 });
  assert.equal(defaultsOff.red.x, -269);
});

test('node and group center alignment keeps the group rigid and makes centers exactly equal', () => {
  const { canvas, group, red, blue, purple, green, circle } = demoGroupAndCircle();
  M.executeAlignAction(canvas, 'horizontalCenter', { groupAware: true });
  assert.equal(red.x, -106);
  assert.equal(blue.x - red.x, 449);
  assert.equal(purple.x - red.x, 449);
  assert.equal(green.x - red.x, 449);
  assert.equal(group.x - red.x, -35);
  assert.equal(group.x + group.width - blue.x - blue.width, 35);
  const groupCenter = group.x + group.width / 2;
  const circleCenter = circle.x + circle.width / 2;
  assert.equal(circle.x, 118.5);
  assert.equal(groupCenter, circleCenter);
  assert.equal(circle.y, 440);

  // 垂直居中（上下）：分组边框保持不动，圆形节点允许半像素坐标，竖向中心与奇数高度的边框完全重合。
  const vertical = demoGroupAndCircle();
  M.executeAlignAction(vertical.canvas, 'verticalCenter', { groupAware: true });
  assert.deepEqual(rect(vertical.group), { x: -304, y: 266, width: 769, height: 589 });
  assert.deepEqual(rect(vertical.circle), { x: 540, y: 435.5, width: 250, height: 250 });
  assert.deepEqual(
    [vertical.red.y, vertical.blue.y, vertical.purple.y, vertical.green.y],
    [301, 301, 420, 760],
  );
  const groupCenterY = vertical.group.y + vertical.group.height / 2;
  const circleCenterY = vertical.circle.y + vertical.circle.height / 2;
  assert.equal(groupCenterY, circleCenterY);
});

test('ordinary nodes also use half-pixel coordinates when needed for exact centering', () => {
  const a = node('a', 0, 0, 100, 80);
  const b = node('b', 151, 0, 125, 80);
  const canvas = makeCanvas([a, b]);
  canvas.selection.add(a);
  canvas.selection.add(b);
  M.executeAlignAction(canvas, 'horizontalCenter', { groupAware: true });
  assert.equal(a.x, 88);
  assert.equal(b.x, 75.5);
  assert.equal(a.x + a.width / 2, b.x + b.width / 2);
});

test('a non-member node centered inside a locked frame stays independent in later alignments', () => {
  const { canvas, group, circle, red, blue, purple, green } = demoGroupAndCircle();
  // 与运行时管理器一致：锁定分组只返回锁记录里的成员，不把它几何范围内的普通节点当成成员。
  const resolveGroupMembers = (target) =>
    target === group ? [red, blue, purple, green] : [];
  const options = { groupAware: true, resolveGroupMembers };
  M.executeAlignAction(canvas, 'horizontalCenter', options);
  assert.equal(group.x, -141);
  assert.equal(circle.x, 118.5);
  assert.ok(circle.x >= group.x && circle.x + circle.width <= group.x + group.width);

  M.executeAlignAction(canvas, 'right', options);
  assert.equal(group.x + group.width, 628);
  assert.equal(circle.x, 378);
  assert.equal(circle.x + circle.width, group.x + group.width);
});

test('centering inside an enclosing unlocked group uses that outer frame as the shared center', () => {
  const outer = node('outer', -840, 0, 1170, 1340, true);
  const group = node('group', -360, 40, 650, 1260, true);
  group.unknownData = { enhancerGroupLock: { version: 1, members: ['m1', 'm2'], padding: 40 } };
  const m1 = node('m1', -320, 80, 250, 60);
  const m2 = node('m2', 0, 1200, 250, 60);
  const circle = node('circle', -760, 540, 250, 250);
  const canvas = makeCanvas([outer, group, m1, m2, circle], {
    outer: ['group', 'm1', 'm2', 'circle'],
  });
  const resolveGroupMembers = (target) => (target === group ? [m1, m2] : []);
  const options = { groupAware: true, resolveGroupMembers };
  canvas.selection.add(group);
  canvas.selection.add(circle);

  M.executeAlignAction(canvas, 'horizontalCenter', options);
  // 外层分组中心 X = -255；内层锁定分组与圆形节点都移到这条垂直中心线上。
  assert.deepEqual(rect(group), { x: -580, y: 40, width: 650, height: 1260 });
  assert.deepEqual(rect(circle), { x: -380, y: 540, width: 250, height: 250 });
  assert.equal(group.x + group.width / 2, outer.x + outer.width / 2);
  assert.equal(circle.x + circle.width / 2, outer.x + outer.width / 2);
  assert.deepEqual(rect(m1), { x: -540, y: 80, width: 250, height: 60 });
  assert.deepEqual(rect(m2), { x: -220, y: 1200, width: 250, height: 60 });

  M.executeAlignAction(canvas, 'verticalCenter', options);
  // 外层分组中心 Y = 670；两者一起落在同一条水平中心线上。
  assert.equal(circle.y, 545);
  assert.equal(group.y + group.height / 2, outer.y + outer.height / 2);
  assert.equal(circle.y + circle.height / 2, outer.y + outer.height / 2);
  assert.equal(m1.y, 80);
  assert.equal(m2.y, 1200);
});

test('two groups align as rigid units: frames and members move by the same offset', () => {
  const a = node('a', 0, 0, 300, 200, true);
  const a1 = node('a1', 20, 20, 100, 50);
  const a2 = node('a2', 150, 80, 100, 60);
  const b = node('b', 500, 100, 400, 300, true);
  const b1 = node('b1', 520, 120, 250, 60);
  const b2 = node('b2', 600, 250, 200, 80);
  const canvas = makeCanvas([a, a1, a2, b, b1, b2], { a: ['a1', 'a2'], b: ['b1', 'b2'] });
  canvas.selection.add(a);
  canvas.selection.add(b);

  M.executeAlignAction(canvas, 'right', { groupAware: true });
  assert.deepEqual(rect(a), { x: 600, y: 0, width: 300, height: 200 });
  assert.deepEqual(rect(a1), { x: 620, y: 20, width: 100, height: 50 });
  assert.deepEqual(rect(a2), { x: 750, y: 80, width: 100, height: 60 });
  assert.deepEqual(rect(b), { x: 500, y: 100, width: 400, height: 300 });
  assert.deepEqual(rect(b1), { x: 520, y: 120, width: 250, height: 60 });
  assert.equal(a.x + a.width, b.x + b.width);
  assert.equal(a1.x - a.x, 20);
  assert.equal(a2.x - a.x, 150);

  M.executeAlignAction(canvas, 'bottom', { groupAware: true });
  // 右对齐后 b 仍是最低的一组；a 再整体下移，底缘与 b 平齐。
  assert.equal(a.y + a.height, b.y + b.height);
  assert.equal(a1.y - a.y, 20);
  assert.equal(a2.y - a.y, 80);
});

test('a selected member of a selected group is not moved a second time', () => {
  const group = node('g', 0, 0, 300, 200, true);
  const a = node('a', 20, 20, 100, 50);
  const b = node('b', 150, 80, 100, 60);
  const outside = node('n', 500, 0, 100, 50);
  const canvas = makeCanvas([group, a, b, outside], { g: ['a', 'b'] });
  // 故意让成员先于分组出现在选择集合。
  canvas.selection.add(a);
  canvas.selection.add(group);
  canvas.selection.add(outside);
  M.executeAlignAction(canvas, 'right', { groupAware: true });
  assert.deepEqual(rect(group), { x: 300, y: 0, width: 300, height: 200 });
  assert.deepEqual(rect(a), { x: 320, y: 20, width: 100, height: 50 });
  assert.deepEqual(rect(b), { x: 450, y: 80, width: 100, height: 60 });
  assert.deepEqual(rect(outside), { x: 500, y: 0, width: 100, height: 50 });
});

test('nested selected groups are translated once as part of the outer group', () => {
  const outer = node('outer', 0, 0, 600, 400, true);
  const inner = node('inner', 50, 50, 300, 200, true);
  const member = node('member', 80, 80, 100, 60);
  const outside = node('outside', 800, 0, 100, 80);
  const canvas = makeCanvas([outer, inner, member, outside], {
    outer: ['inner', 'member'],
    inner: ['member'],
  });
  canvas.selection.add(inner);
  canvas.selection.add(member);
  canvas.selection.add(outer);
  canvas.selection.add(outside);
  M.executeAlignAction(canvas, 'right', { groupAware: true });
  assert.deepEqual(rect(outer), { x: 300, y: 0, width: 600, height: 400 });
  assert.deepEqual(rect(inner), { x: 350, y: 50, width: 300, height: 200 });
  assert.deepEqual(rect(member), { x: 380, y: 80, width: 100, height: 60 });
  assert.deepEqual(rect(outside), { x: 800, y: 0, width: 100, height: 80 });
  assert.equal(outer.x + outer.width, outside.x + outside.width);
});

test('an outer group also carries a nested locked group excluded by drag-protection containment', () => {
  const outer = node('outer', 0, 0, 1000, 600, true);
  const circle = node('circle', 40, 200, 100, 100);
  const locked = node('locked', 500, 100, 300, 300, true);
  const m1 = node('m1', 520, 120, 80, 50);
  const m2 = node('m2', 700, 300, 80, 50);
  const target = node('target', 1500, 0, 200, 100);
  // 包装后的 getContainingNodes 为保护锁定分组拖拽，只返回外层分组和普通节点。
  const canvas = makeCanvas([outer, circle, locked, m1, m2, target], {
    outer: ['circle'],
    locked: ['m1', 'm2'],
  });
  const fullClosure = {
    outer: ['circle', 'locked', 'm1', 'm2'],
    locked: ['m1', 'm2'],
  };
  canvas.selection.add(outer);
  canvas.selection.add(target);
  M.executeAlignAction(canvas, 'right', {
    groupAware: true,
    resolveGroupMembers: (group) =>
      (fullClosure[group.id] || []).map((id) => canvas.nodes.get(id)).filter(Boolean),
  });
  assert.deepEqual(rect(outer), { x: 700, y: 0, width: 1000, height: 600 });
  assert.deepEqual(rect(circle), { x: 740, y: 200, width: 100, height: 100 });
  assert.deepEqual(rect(locked), { x: 1200, y: 100, width: 300, height: 300 });
  assert.deepEqual(rect(m1), { x: 1220, y: 120, width: 80, height: 50 });
  assert.deepEqual(rect(m2), { x: 1400, y: 300, width: 80, height: 50 });
  assert.deepEqual(rect(target), { x: 1500, y: 0, width: 200, height: 100 });
  assert.equal(outer.x + outer.width, target.x + target.width);
  // 外层分组与其内部锁定分组的相对位置保持不变。
  assert.equal(locked.x - outer.x, 500);
  assert.equal(m1.x - locked.x, 20);
  assert.equal(m2.x - locked.x, 200);
});

test('horizontal distribution and row arrangement move middle groups with their members', () => {
  const a = node('a', 0, 0, 100, 80);
  const g = node('g', 200, 0, 300, 200, true);
  const g1 = node('g1', 220, 20, 100, 60);
  const g2 = node('g2', 350, 100, 120, 60);
  const c = node('c', 800, 0, 100, 80);
  const canvas = makeCanvas([a, g, g1, g2, c], { g: ['g1', 'g2'] });
  canvas.selection.add(a);
  canvas.selection.add(g);
  canvas.selection.add(c);
  M.executeAlignAction(canvas, 'distributeHorizontal', { groupAware: true });
  // 总宽 500、范围 900、两段间距各 200：中间分组平移到 x=300，成员 +100。
  assert.deepEqual(rect(a), { x: 0, y: 0, width: 100, height: 80 });
  assert.deepEqual(rect(g), { x: 300, y: 0, width: 300, height: 200 });
  assert.deepEqual(rect(g1), { x: 320, y: 20, width: 100, height: 60 });
  assert.deepEqual(rect(g2), { x: 450, y: 100, width: 120, height: 60 });
  assert.deepEqual(rect(c), { x: 800, y: 0, width: 100, height: 80 });
  assert.equal(g.x - (a.x + a.width), 200);
  assert.equal(c.x - (g.x + g.width), 200);

  const top = node('top', 0, 0, 100, 80);
  const lower = node('lower', 0, 300, 300, 200, true);
  const m = node('m', 30, 330, 100, 60);
  const other = node('other', 0, 700, 120, 70);
  const canvas2 = makeCanvas([top, lower, m, other], { lower: ['m'] });
  canvas2.selection.add(top);
  canvas2.selection.add(lower);
  canvas2.selection.add(other);
  M.executeAlignAction(canvas2, 'arrangeHorizontal', { groupAware: true });
  // 按行排列：top 留在 (0,0)，lower 整体移到 top 右侧，间距取网格 20；y 跟随 prev.y。
  assert.deepEqual(rect(top), { x: 0, y: 0, width: 100, height: 80 });
  assert.deepEqual(rect(lower), { x: 120, y: 0, width: 300, height: 200 });
  assert.deepEqual(rect(m), { x: 150, y: 30, width: 100, height: 60 });
  assert.deepEqual(rect(other), { x: 440, y: 0, width: 120, height: 70 });
});
