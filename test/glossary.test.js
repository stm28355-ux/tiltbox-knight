import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from '../src/ui/glossary-data.js';
import { KINDS } from '../src/core/board.js';
import { ITEMS, CHARMS } from '../src/core/game.js';

const items = GLOSSARY.flatMap((g) => g.items);

test('用語集の項目は、図があり、説明は3行まで', () => {
  for (const it of items) {
    assert.match(it.fig(), /<svg/, it.name);
    assert.ok(it.text.length >= 1 && it.text.length <= 3, it.name);
  }
});

test('先頭は遊びのサイクルの図', () => {
  assert.equal(items[0].id, 'cycle');
});

test('駒・道具・お守りは全部、用語集にある', () => {
  for (const k of Object.values(KINDS)) assert.ok(items.some((it) => it.name === k.name), k.name);
  for (const k of [...Object.values(ITEMS), ...Object.values(CHARMS)]) assert.ok(items.some((it) => it.name === k.name), k.name);
});
