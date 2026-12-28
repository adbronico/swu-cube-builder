// Which cards the list shows, and that it keeps your place.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { followCube, makeList, remakeInPlace } from '../src/logic/card-list.ts';
import { cards } from '../src/logic/cards.ts';
import {
  addCards,
  cycleCard,
  isPackCard,
  removeCards,
  ruleOut,
  ruleOutUndecided,
  saveChoices,
} from '../src/logic/cube.ts';
import {
  NO_FILTERS,
  clearFilters,
  closeSlot,
  cycleAspect,
  dropOverrides,
  inSlot,
  timesPicked,
  togglePick,
  toggleSlot,
  toggleView,
  type Filters,
  type ViewKey,
} from '../src/logic/filters.ts';
import { freshCube } from '../src/logic/merge.ts';
import type { Cube } from '../src/types.ts';

const ROOM = { rows: 1, columns: 15, hasWideLeaders: false };
const ALL: Filters = { ...NO_FILTERS, views: new Set(['all']) };
const heroic: Cube = { ...freshCube('Test'), alignment: 'heroism' };
const sourceOf = (cube: Cube) => ({ cube, removal: {} });
const listOf = (cube: Cube, filters = ALL) => makeList(filters, sourceOf(cube));

test("the list follows the cube's alignment and aspects, until something else is asked for", () => {
  const villains = listOf({ ...heroic, alignment: 'villainy' }).shown;
  assert.ok(villains.length > 100 && villains.every((card) => card.col !== 'heroism'));

  const twoAspects: Cube = { ...heroic, aspects: ['command', 'aggression'] };
  const isVigilance = (card: (typeof cards)[number]) => card.aspects.includes('vigilance');
  const limited = listOf(twoAspects).shown;
  assert.ok(limited.length > 100 && !limited.some(isVigilance));
  const askedFor = listOf(twoAspects, togglePick(ALL, 'aspect', 'vigilance')).shown;
  assert.ok(askedFor.length > 0 && askedFor.every(isVigilance));
});

test('cards must have every aspect picked, until that is turned off', () => {
  const both = togglePick(togglePick(ALL, 'aspect', 'command'), 'aspect', 'heroism');
  const hasBoth = (card: (typeof cards)[number]) =>
    card.aspects.includes('command') && card.aspects.includes('heroism');
  const strict = listOf(heroic, both).shown;
  assert.ok(strict.length > 0 && strict.every(hasBoth));
  const loose = listOf(heroic, togglePick(both, 'mode', 'all')).shown;
  assert.ok(loose.length > strict.length);
});

test('multi-aspect finds cards with two different primary aspects, and narrows down the other aspects', () => {
  const mainsOf = (card: (typeof cards)[number]) =>
    new Set(card.aspects.filter((aspect) => aspect !== 'heroism' && aspect !== 'villainy'));
  const multi = togglePick(ALL, 'aspect', 'multi');
  const everyone: Cube = { ...heroic, alignment: 'both' };
  const { shown } = listOf(everyone, multi);
  const expected = cards.filter((card) => card.type !== 'base' && mainsOf(card).size > 1);
  assert.ok(shown.length > 0);
  assert.equal(shown.length, expected.length);
  assert.ok(shown.every((card) => mainsOf(card).size > 1));

  const withCommand = listOf(everyone, togglePick(multi, 'aspect', 'command')).shown;
  assert.ok(withCommand.length > 0 && withCommand.length < shown.length);
  assert.ok(withCommand.every((card) => mainsOf(card).size > 1 && mainsOf(card).has('command')));
  const onlyMulti = listOf(everyone, togglePick(multi, 'mode', 'only')).shown;
  assert.equal(onlyMulti.length, shown.length);
});

test('keywords find cards that combine them, cards with one of them, or cards with any keyword at all', () => {
  const pick = (filters: Filters, ...keywords: string[]) =>
    keywords.reduce((old, keyword) => togglePick(old, 'keyword', keyword), filters);
  const findIn = (filters: Filters) => listOf(heroic, filters).shown;
  const hasRaid = (card: (typeof cards)[number]) => card.keywords.includes('raid');
  const hasSaboteur = (card: (typeof cards)[number]) => card.keywords.includes('saboteur');
  const everything = findIn(ALL);

  const combined = findIn(pick(ALL, 'raid', 'saboteur'));
  assert.ok(combined.length > 0);
  assert.equal(
    combined.length,
    everything.filter((card) => hasRaid(card) && hasSaboteur(card)).length,
  );
  const either = togglePick(ALL, 'keywordMode', 'all');
  assert.equal(
    findIn(pick(either, 'raid', 'saboteur')).length,
    everything.filter((card) => hasRaid(card) || hasSaboteur(card)).length,
  );
  assert.equal(findIn(either).length, everything.length);

  const withAny = findIn(pick(ALL, 'any'));
  assert.ok(withAny.length > 0 && withAny.length < everything.length);
  assert.ok(withAny.every((card) => card.keywords.length > 0));
});

test('a new alignment replaces a filter that was overriding the old one', () => {
  const list = listOf(heroic, togglePick(ALL, 'aspect', 'villainy'));
  const after = followCube(list, sourceOf({ ...heroic, alignment: 'villainy' }), ROOM);
  assert.equal(after.filters.picks.aspect.size, 0);
  assert.ok(after.shown.every((card) => card.col !== 'heroism'));
});

test('rare bases are in the base pool, or in the packs under their own aspect', () => {
  const rareBase = cards.find((card) => card.kind === 'rareBase' && card.row === 'command')!;
  const drafted = { ...heroic, rareBases: true };
  assert.ok(inSlot(rareBase, 'rareBase:command', sourceOf(heroic)));
  assert.ok(!inSlot(rareBase, 'main:command:neutral', sourceOf(heroic)));
  assert.ok(inSlot(rareBase, 'main:command:neutral', sourceOf(drafted)));
  assert.ok(!cards.some((card) => card.kind === 'base' && isPackCard(drafted, card)));
});

test('bases are only listed under their own types, or in a count of the cube panel that has them', () => {
  const isBase = (card: (typeof cards)[number]) => card.type === 'base';
  for (const filters of [ALL, togglePick(ALL, 'cost', '0')]) {
    const { shown, counts } = listOf(heroic, filters);
    assert.ok(shown.length > 0 && !shown.some(isBase));
    assert.equal(counts.all, shown.length);
  }
  for (const view of ['base', 'rareBase'] as const) {
    const { shown } = listOf(heroic, { ...ALL, views: new Set([view]) });
    assert.ok(shown.length > 0 && shown.every(isBase));
  }

  const rareBase = cards.find((card) => card.kind === 'rareBase' && card.row === 'command')!;
  const drafted = addCards({ ...heroic, rareBases: true }, [rareBase.id]);
  const open = toggleSlot(ALL, 'main:command:neutral');
  assert.ok(listOf(drafted, open).shown.includes(rareBase));
});

test('several card types can be shown together, and "All" stands for none picked in particular', () => {
  const click = (filters: Filters, ...views: ViewKey[]) =>
    views.reduce((old, view) => toggleView(old, view, sourceOf(heroic)), filters);
  const viewsOf = (filters: Filters) => [...filters.views].sort();

  const ground = click(ALL, 'ground');
  const both = click(ground, 'space');
  assert.deepEqual(viewsOf(ground), ['ground']);
  assert.deepEqual(viewsOf(both), ['ground', 'space']);
  const { shown, counts } = listOf(heroic, both);
  assert.ok(shown.every((card) => card.type === 'unit'));
  assert.ok(counts.ground > 0 && counts.space > 0);
  assert.equal(shown.length, counts.ground + counts.space);

  assert.deepEqual(viewsOf(click(both, 'ground')), ['space']);
  assert.deepEqual(viewsOf(click(both, 'ground', 'space')), ['all']);
  assert.deepEqual(viewsOf(click(both, 'all')), ['all']);
  assert.deepEqual(viewsOf(click(ALL, 'all')), ['all']);
});

test('adding a card type keeps a count of the cube panel open only if it has cards of that type', () => {
  const open = toggleSlot(ALL, 'main:command:heroism');
  const units = toggleView(open, 'ground', sourceOf(heroic));
  assert.equal(toggleView(units, 'event', sourceOf(heroic)).slot, open.slot);
  assert.equal(toggleView(units, 'leader', sourceOf(heroic)).slot, null);
});

test('picking a card moves nothing in the list, even when it no longer matches', () => {
  const list = listOf(heroic);
  const [{ id }] = list.shown;
  const picked = followCube(list, sourceOf(addCards(heroic, [id])), ROOM);
  assert.equal(picked.shown, list.shown);
  const ruledOut = followCube(picked, sourceOf(ruleOut(picked.source.cube, id)), ROOM);
  assert.equal(ruledOut.shown, list.shown);
});

test('hiding ruled-out cards keeps your place', () => {
  const list = { ...listOf(heroic), at: 45 };
  const [hidden, next] = list.shown.slice(45);
  const saved = saveChoices(ruleOut(heroic, hidden.id));
  const after = followCube(list, sourceOf(saved), ROOM);
  assert.ok(!after.shown.includes(hidden));
  assert.equal(after.shown[after.at], next);
});

test('saving takes the picked cards out of the undecided ones and keeps your place, and a reset brings them back', () => {
  const list = { ...listOf(heroic), at: 45 };
  const [first, second, next] = list.shown.slice(45);
  const picked = addCards(heroic, [first.id, second.id]);
  const saved = remakeInPlace(followCube(list, sourceOf(picked), ROOM), sourceOf(picked), ROOM);
  assert.ok(!saved.shown.includes(first) && !saved.shown.includes(second));
  assert.equal(saved.shown[saved.at], next);
  assert.deepEqual(remakeInPlace(saved, sourceOf(heroic), ROOM).shown, list.shown);
});

test('a reprinted card is listed under each of its sets, until one printing is in the cube', () => {
  const everyone: Cube = { ...heroic, alignment: 'both' };
  const reprint = cards.find(
    ({ type, printings: [first, second] }) =>
      type !== 'base' && second !== undefined && second.set !== first.set,
  )!;
  const [first, second] = reprint.printings.map((printing) => printing.set);
  const findIn = (cube: Cube, set: string, show = 'maybe') => {
    const undecided = togglePick(ALL, 'set', set);
    const filters = show === 'maybe' ? undecided : togglePick(undecided, 'show', show);
    return listOf(cube, filters).shown.find((card) => card.id === reprint.id);
  };

  const offered = findIn(everyone, first)!;
  assert.equal(offered.printing.set, first);
  assert.equal(findIn(everyone, second)?.printing.set, second);

  const cube = cycleCard(everyone, offered);
  assert.equal(findIn(cube, first), undefined);
  assert.equal(findIn(cube, second), undefined);
  assert.equal(findIn(cube, first, 'in')?.printing.set, first);
  assert.equal(findIn(cube, second, 'in'), undefined);

  const undone = removeCards(cube, [reprint.id]);
  assert.equal(findIn(undone, second)?.printing.set, second);
});

test('no two cards have the same name and subtitle', () => {
  assert.equal(new Set(cards.map((card) => card.name.toLowerCase())).size, cards.length);
});

test('search looks for the whole phrase, and ignores capitals, accents, commas and extra spaces', () => {
  const namesFor = (text: string) =>
    listOf(heroic, { ...ALL, text }).shown.map((card) => card.name);
  const luke = 'Luke Skywalker, Jedi Knight';
  for (const text of [luke, 'luke skywalker jedi knight', ' SKYWALKER  Jedi ']) {
    assert.ok(namesFor(text).includes(luke));
  }
  assert.ok(namesFor('chirrut imwe').some((name) => name.startsWith('Chirrut Îmwe')));
  assert.ok(!namesFor('jedi skywalker').includes(luke));

  const found = listOf(heroic, { ...ALL, text: 'With You' }).shown;
  assert.ok(found.length > 0 && found.every((card) => card.search.includes('with you')));
});

test('the list starts with undecided cards only, and can show the others too', () => {
  const [first, second, third] = listOf(heroic).shown;
  const cube = ruleOut(addCards(heroic, [first.id]), second.id);
  const undecided = listOf(cube);
  assert.ok(!undecided.shown.includes(first) && !undecided.shown.includes(second));
  assert.ok(undecided.shown.includes(third));

  const everything = togglePick(ALL, 'show', 'maybe');
  const all = listOf(cube, everything).shown;
  assert.ok(all.includes(first) && all.includes(second));
  assert.ok(clearFilters(everything).picks.show.has('maybe'));
});

test('an empty list tells how many cards are in the cube or ruled out already', () => {
  const [first, second] = listOf(heroic).shown;
  const cube = ruleOut(addCards(heroic, [first.id]), second.id);
  const search = (card: typeof first) => listOf(cube, { ...ALL, text: card.name });
  const chosen = search(first);
  assert.deepEqual([chosen.shown.length, chosen.inCube, chosen.putAway], [0, 1, 0]);
  const cut = search(second);
  assert.deepEqual([cut.shown.length, cut.inCube, cut.putAway], [0, 0, 1]);
});

test('a count in the cube panel shows its cards that are in the cube, and closing it brings back the filter', () => {
  const unit = listOf(heroic).shown.find((card) => card.type === 'unit')!;
  const cube = addCards(heroic, [unit.id]);
  const open = toggleSlot(toggleSlot(ALL, 'space'), 'unit');
  assert.ok(listOf(cube, open).shown.includes(unit));

  const closings = [
    toggleSlot(open, 'unit'),
    closeSlot(open),
    toggleView(open, 'event', sourceOf(cube)),
    dropOverrides(open, []),
  ];
  for (const closed of closings) {
    assert.equal(closed.slot, null);
    assert.deepEqual([...closed.picks.show], ['maybe']);
  }

  const everything = togglePick(ALL, 'show', 'maybe');
  assert.equal(closeSlot(toggleSlot(everything, 'unit')).picks.show.size, 0);
});

test('a primary aspect goes from off to once, twice and off again, and the others only on and off', () => {
  const timesAfterClicks = (aspect: string) => {
    const once = cycleAspect(ALL, aspect, sourceOf(heroic));
    const twice = cycleAspect(once, aspect, sourceOf(heroic));
    return [once, twice, cycleAspect(twice, aspect, sourceOf(heroic))].map((filters) =>
      timesPicked(filters, aspect),
    );
  };
  assert.deepEqual(timesAfterClicks('aggression'), [1, 2, 0]);
  assert.deepEqual(timesAfterClicks('heroism'), [1, 0, 1]);
  assert.deepEqual(timesAfterClicks('none'), [1, 0, 1]);
});

test('a double aspect only finds cards that have it twice, with every way of matching', () => {
  const click = (filters: Filters, ...aspects: string[]) =>
    aspects.reduce((old, aspect) => cycleAspect(old, aspect, sourceOf(heroic)), filters);
  const has = (card: (typeof cards)[number], aspect: string, times: number) =>
    card.aspects.filter((own) => own === aspect).length >= times;
  const double = click(ALL, 'aggression', 'aggression');
  const anyOf = togglePick(double, 'mode', 'all');
  const onlyThese = togglePick(double, 'mode', 'only');
  for (const filters of [double, anyOf, onlyThese]) {
    const { shown } = listOf(heroic, filters);
    assert.ok(shown.length > 0 && shown.every((card) => has(card, 'aggression', 2)));
  }

  // With a second aspect, "Has all" needs both on one card, and the other two take either.
  const isEither = (card: (typeof cards)[number]) =>
    has(card, 'aggression', 2) || has(card, 'command', 1);
  assert.ok(
    listOf(heroic, click(double, 'command')).shown.every(
      (card) => has(card, 'aggression', 2) && has(card, 'command', 1),
    ),
  );
  for (const filters of [anyOf, onlyThese]) {
    const { shown } = listOf(heroic, click(filters, 'command'));
    assert.ok(shown.every(isEither));
    assert.ok(shown.some((card) => has(card, 'aggression', 2)));
    assert.ok(shown.some((card) => has(card, 'command', 1)));
  }
});

test('a double aspect the cube does not use is found, until the aspects of the cube change', () => {
  const cube: Cube = { ...heroic, aspects: ['command', 'cunning'] };
  const double = cycleAspect(
    cycleAspect(ALL, 'aggression', sourceOf(cube)),
    'aggression',
    sourceOf(cube),
  );
  const list = listOf(cube, double);
  assert.ok(list.shown.length > 0);
  const changed = sourceOf({ ...cube, aspects: ['command', 'vigilance'] });
  const { filters } = followCube(list, changed, ROOM);
  assert.equal(timesPicked(filters, 'aggression'), 0);
  assert.equal(timesPicked(cycleAspect(filters, 'aggression', sourceOf(cube)), 'aggression'), 1);
});

test('a double aspect is skipped once all its cards the cube can use are ruled out, unless those are shown', () => {
  const once = cycleAspect(ALL, 'command', sourceOf(heroic));
  const double = cycleAspect(once, 'command', sourceOf(heroic));
  const [first, ...others] = listOf(heroic, double).shown.map((card) => card.id);
  const timesNext = (filters: Filters, cube: Cube) =>
    timesPicked(cycleAspect(filters, 'command', sourceOf(cube)), 'command');

  const oneLeft = ruleOutUndecided(heroic, others);
  assert.equal(timesNext(once, oneLeft), 2);
  const noneLeft = ruleOut(oneLeft, first);
  assert.equal(timesNext(once, noneLeft), 0);
  assert.equal(timesNext(double, noneLeft), 0);
  assert.equal(timesNext(togglePick(once, 'show', 'cut'), noneLeft), 2);
});

test('a double aspect is skipped when the only cards left are in the cube, of another type, or filtered away', () => {
  const both: Cube = { ...freshCube('Test'), alignment: 'both' };
  const units: Filters = { ...NO_FILTERS, views: new Set(['ground']) };
  const timesNext = (filters: Filters, cube: Cube) => {
    const once = togglePick(filters, 'aspect', 'cunning');
    return timesPicked(cycleAspect(once, 'cunning', sourceOf(cube)), 'cunning');
  };
  const doubles = cards.filter(
    (card) => card.aspects.filter((aspect) => aspect === 'cunning').length > 1,
  );
  const idsOf = (isUnit: boolean) =>
    doubles
      .filter((card) => (card.type === 'unit' && card.arena === 'ground') === isUnit)
      .map((card) => card.id);
  assert.ok(idsOf(true).length > 0 && idsOf(false).length > 0);
  assert.equal(timesNext(units, both), 2);

  // The doubles of other types are still undecided, and show under their own type.
  const noUnits = ruleOutUndecided(both, idsOf(true));
  assert.equal(timesNext(units, noUnits), 0);
  assert.equal(timesNext({ ...units, views: ALL.views }, noUnits), 2);

  const inCube = addCards(both, idsOf(true));
  assert.equal(timesNext(units, inCube), 0);
  assert.equal(timesNext(togglePick(units, 'show', 'in'), inCube), 2);
  assert.equal(timesNext({ ...units, text: 'no card says this' }, both), 0);
});

test('looking at a villain cube, a double aspect is skipped if the only such card left is outside the cube', () => {
  const doubles = cards.filter(
    (card) => card.aspects.filter((aspect) => aspect === 'cunning').length > 1,
  );
  const leader = doubles.find((card) => card.type === 'leader')!; // it is neither hero nor villain
  const others = doubles.filter((card) => card !== leader).map((card) => card.id);
  const villain: Cube = { ...freshCube('Test'), alignment: 'villainy' };
  const cube = ruleOutUndecided(villain, others);
  const isDoubled = (filters: Filters, looked: Cube) => {
    const once = togglePick(filters, 'aspect', 'cunning');
    return timesPicked(cycleAspect(once, 'cunning', sourceOf(looked)), 'cunning') === 2;
  };

  const inCube = togglePick(ALL, 'show', 'in');
  assert.equal(isDoubled(inCube, cube), false);
  assert.equal(isDoubled(ALL, cube), false);
  assert.equal(isDoubled(inCube, addCards(cube, [leader.id])), true); // it was added by hand
});

test('ruling out all cards leaves the ones in the cube, and the ones that were put away before', () => {
  const [first, second, third] = listOf(heroic).shown.map((card) => card.id);
  const before = addCards(saveChoices(ruleOut(heroic, first)), [second]);
  const after = ruleOutUndecided(before, [first, second, third]);
  assert.deepEqual(after.cards, [second]);
  assert.deepEqual(after.out, { [first]: true, [third]: false });
});
