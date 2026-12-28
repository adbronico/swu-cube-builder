// Finding cards in a shared cube.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureGroups } from '../src/logic/card-groups.ts';
import { cards } from '../src/logic/cards.ts';
import { freshCube } from '../src/logic/merge.ts';
import { NO_SHARED_FILTERS, sharedMatcher, toggled } from '../src/logic/shared-filters.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const found = (picks: { aspects?: string[]; costs?: string[]; text?: string }) =>
  cards.filter(
    sharedMatcher({
      text: picks.text ?? '',
      aspects: new Set(picks.aspects),
      costs: new Set(picks.costs),
    }),
  );

test('without filters, a shared cube shows every card', () => {
  assert.equal(cards.filter(sharedMatcher(NO_SHARED_FILTERS)).length, cards.length);
});

test('two colors show the cards of either, and a side narrows them down', () => {
  const both = found({ aspects: ['command', 'cunning'] });
  assert.ok(
    both.some((card) => card.row === 'command') && both.some((card) => card.row === 'cunning'),
  );
  assert.ok(
    both.every(({ aspects }) => aspects.includes('command') || aspects.includes('cunning')),
  );

  const heroic = found({ aspects: ['command', 'cunning', 'heroism'] });
  assert.ok(heroic.length > 0);
  assert.deepEqual(
    heroic,
    both.filter(({ aspects }) => aspects.includes('heroism')),
  );
  assert.ok(found({ aspects: ['none'] }).every((card) => card.row === 'none'));
});

test('the last cost also finds everything above it, and leaders and bases have no cost', () => {
  const high = found({ costs: ['8'] });
  assert.ok(high.some((card) => card.cost! > 8) && high.every((card) => card.cost! >= 8));
  const costs = ['0', '1', '2', '3', '4', '5', '6', '7', '8'];
  assert.ok(found({ costs }).every(({ type }) => type !== 'leader' && type !== 'base'));
});

test('aspect, cost and text must all fit', () => {
  const [some] = found({ aspects: ['command'], costs: ['2'] });
  const exact = found({ aspects: ['command'], costs: ['2'], text: some.name });
  assert.ok(exact.includes(some));
  assert.ok(!found({ aspects: ['command'], costs: ['3'], text: some.name }).includes(some));
});

test('a cost finds a packaged card together with its leader', () => {
  const [leader, other] = idsWhere((card) => card.type === 'leader', 2);
  const [unit] = idsWhere((card) => card.type === 'unit' && card.cost === 2, 1);
  const cube: Cube = {
    ...freshCube('Packaged', [leader, other]),
    modifications: { packagedCards: true, packages: { [leader]: { [unit]: 1 } } },
  };
  const matcher = sharedMatcher({ ...NO_SHARED_FILTERS, costs: new Set(['2']) });
  const lines = pictureGroups(cube, 'cost', matcher).flatMap(({ parts }) =>
    parts.flatMap((part) => part.lines),
  );
  assert.deepEqual(
    lines.map(({ card }) => card.id),
    [leader],
  );
});

test('clicking a filter twice takes it off again', () => {
  assert.deepEqual([...toggled(toggled(new Set(['2']), '3'), '3')], ['2']);
});
