// Synergy groups: what an editor makes, and what everyone filters by.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { makeList } from '../src/logic/card-list.ts';
import { cards } from '../src/logic/cards.ts';
import { NO_FILTERS, clearFilters, togglePick, type Filters } from '../src/logic/filters.ts';
import { freshCube } from '../src/logic/merge.ts';
import {
  cardsForTrait,
  cleanGroups,
  moveGroup,
  newGroup,
  synergyTraits,
  withCards,
  withoutCard,
} from '../src/logic/synergy.ts';
import type { Card } from '../src/types.ts';
import { fakeStorage, idsWhere } from './helpers.ts';

fakeStorage();
const { draftStore, editDraft, editGroup, isUnsaved, saveDraft, undoDraft } =
  await import('../src/state/synergy-draft.ts');

const idsOf = (list: Card[]) => list.map((card) => card.id).sort();
const units = idsWhere((card) => card.type === 'unit' && card.arena === 'ground', 6);
const item = {
  ...newGroup(),
  id: 'one',
  name: 'One',
  cards: units.slice(0, 4),
};
const cube = { ...freshCube('Test'), alignment: 'both' as const };
const shown = (filters: Filters, groups = [item]) =>
  idsOf(makeList(filters, { cube, removal: {}, synergyGroups: groups }).shown);

test('a group shows its own cards until the filters are cleared', () => {
  const open = togglePick({ ...NO_FILTERS, views: new Set(['all']) }, 'synergy', 'one');
  assert.deepEqual(shown(open), item.cards.toSorted());
  assert.ok(shown(clearFilters(open)).length > 1000);
});

test('two groups show the cards of both, and a group that was deleted hides nothing', () => {
  const other = { ...item, id: 'two', cards: units.slice(3) };
  const open = togglePick({ ...NO_FILTERS, views: new Set(['all']) }, 'synergy', 'one');
  assert.deepEqual(shown(togglePick(open, 'synergy', 'two'), [item, other]), units.toSorted());
  assert.ok(shown(open, []).length > 1000);
});

test('a trait finds its likely payoffs, and apart from those the others that have it', () => {
  const { payoffs, others } = cardsForTrait('mandalorian');
  assert.ok(payoffs.some((card) => card.title === 'Foundling Rescue')); // creates such a token
  assert.ok(payoffs.some((card) => card.traits.includes('mandalorian'))); // helps the others
  assert.ok(others.length > 0 && others.every((card) => card.traits.includes('mandalorian')));
  assert.ok(!payoffs.some((card) => others.includes(card)));
  const all = cards.filter((card) => card.traits.includes('mandalorian'));
  assert.ok(all.every((card) => payoffs.includes(card) || others.includes(card)));
});

test('a card that only names a trait in passing is not suggested as a payoff', () => {
  const isPayoff = (title: string, trait: string) =>
    cardsForTrait(trait).payoffs.some((card) => card.title === title);
  assert.ok(isPayoff('Punch It', 'vehicle')); // attacks with one
  assert.ok(!isPayoff('Jedi Lightsaber', 'vehicle')); // attaches to a non-Vehicle unit
  assert.ok(!isPayoff('Bacta Tank', 'vehicle')); // the same with another kind of hyphen
  assert.ok(!isPayoff('Dorsal Turret', 'vehicle')); // attaches to one
  assert.ok(!isPayoff('Interceptor Ace', 'vehicle')); // has Piloting, which is explained in brackets
  assert.ok(isPayoff('Corvus', 'pilot')); // takes a Pilot on board
  assert.ok(!isPayoff('Commandeer', 'pilot')); // needs a unit without one
  assert.ok(isPayoff('Bounty Posting', 'bounty'));
  assert.ok(!isPayoff('Bounty Guild Initiate', 'bounty')); // is about Bounty Hunters
});

test('traits that cards pay off are apart from the others, and most planets are left out', () => {
  const { rewarded, others } = synergyTraits();
  const names = (list: { trait: string }[]) => list.map(({ trait }) => trait);
  // Resistance is only rewarded by cards that have it themselves. Endor is only on bases.
  for (const trait of ['mandalorian', 'resistance', 'endor', 'naboo']) {
    assert.ok(names(rewarded).includes(trait), trait);
  }
  assert.ok(names(others).includes('supply'));
  assert.ok(!names([...rewarded, ...others]).includes('coruscant'));
  assert.equal(new Set(names([...rewarded, ...others])).size, rewarded.length + others.length);
  assert.ok(others.every(({ payoffs, having }) => payoffs === 0 && having > 1));
  // A card that has the trait and pays it off counts for both numbers.
  const counts = rewarded.find(({ trait }) => trait === 'mandalorian')!;
  const { payoffs, others: rest } = cardsForTrait('mandalorian');
  assert.equal(counts.payoffs, payoffs.length);
  assert.ok(counts.having > rest.length);
});

test('a card can be added once and taken out again', () => {
  const twice = withCards(withCards(item, [units[5]]), [units[5]]);
  assert.deepEqual(twice.cards, [...item.cards, units[5]]);
  assert.deepEqual(withoutCard(twice, units[5]), item);
});

test('a group stays in the list when it cannot move further', () => {
  const list = [item, { ...item, id: 'two' }];
  assert.deepEqual(moveGroup(list, 'one', -1), list);
  assert.deepEqual(
    moveGroup(list, 'one', 1).map(({ id }) => id),
    ['two', 'one'],
  );
});

test('damaged groups are cleaned, and cards from a newer version of the page are kept', () => {
  assert.deepEqual(cleanGroups('nonsense'), []);
  assert.deepEqual(cleanGroups([null, 5, { name: 'No id' }]), []);
  const [cleaned] = cleanGroups([{ id: 'x', cards: ['new-card', 5], keyCards: ['other'] }]);
  // Groups saved in the first version of the editor still list key cards, which do not exist anymore.
  assert.deepEqual(cleaned, { id: 'x', name: 'Group', about: '', cards: ['new-card'] });
});

beforeEach(() => {
  draftStore.set({ rev: 1, saved: [item], groups: [item], past: [], typingIn: null, sent: [] });
});

test('undo takes back adding many cards at once, and then nothing is unsaved', () => {
  editGroup('one', (old) => withCards(old, units));
  assert.ok(isUnsaved(draftStore.get()));
  undoDraft();
  assert.deepEqual(draftStore.get()?.groups, [item]);
  assert.ok(!isUnsaved(draftStore.get()));
});

test('typing a name is undone at once, without the change before it', () => {
  editDraft((old) => [...old, { ...item, id: 'two' }]);
  for (const name of ['R', 'Re', 'Reb']) {
    editGroup('two', (old) => ({ ...old, name }), 'name two');
  }
  undoDraft();
  assert.equal(draftStore.get()?.groups[1].name, 'One');
});

/** The database, where the groups were saved once. */
function fakeDrive() {
  const drive = {
    online: { rev: 1, groups: [item] },
    losesAnswers: false,
    read: async () => drive.online,
    save: async ({ rev, data }: { rev: number; data: string }) => {
      if (rev !== drive.online.rev + 1) {
        return false;
      }
      drive.online = { rev, groups: cleanGroups(JSON.parse(data)) };
      if (drive.losesAnswers) {
        throw new Error('no answer');
      }
      return true;
    },
  };
  return drive;
}
const rename = (name: string) => editGroup('one', (old) => ({ ...old, name }));

test('saving again works after a save arrived without an answer, and keeps what changed since', async () => {
  const drive = fakeDrive();
  drive.losesAnswers = true;
  rename('First');
  assert.match((await saveDraft(drive))!, /could not be saved/);
  assert.ok(isUnsaved(draftStore.get()));

  drive.losesAnswers = false;
  rename('Second');
  assert.equal(await saveDraft(drive), null);
  assert.equal(drive.online.groups[0].name, 'Second');
  assert.ok(!isUnsaved(draftStore.get()));
  rename('Third');
  assert.equal(await saveDraft(drive), null);
  assert.equal(drive.online.groups[0].name, 'Third');
});

test('groups that someone else saved are never overwritten', async () => {
  const drive = fakeDrive();
  drive.online = { rev: 2, groups: [{ ...item, name: 'Theirs' }] };
  rename('Mine');
  assert.match((await saveDraft(drive))!, /Someone else/);
  assert.equal(drive.online.groups[0].name, 'Theirs');
  assert.equal(draftStore.get()?.groups[0].name, 'Mine');
});
