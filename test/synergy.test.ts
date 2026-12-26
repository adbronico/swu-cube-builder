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
  likelyKeyCards,
  moveGroup,
  newGroup,
  toggleKeyCard,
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
  keyCards: [units[0]],
};
const cube = { ...freshCube('Test'), alignment: 'both' as const };
const shown = (filters: Filters, groups = [item]) =>
  idsOf(makeList(filters, { cube, removal: {}, synergyGroups: groups }).shown);

test('a group shows its own cards, or only its key cards, until the filters are cleared', () => {
  const open = togglePick({ ...NO_FILTERS, view: 'all' }, 'synergy', 'one');
  assert.deepEqual(shown(open), item.cards.toSorted());
  const onlyKey = togglePick(open, 'keyCards', 'only');
  assert.deepEqual(shown(onlyKey), item.keyCards);
  assert.ok(shown(clearFilters(onlyKey)).length > 1000);
});

test('two groups show the cards of both, and a group that was deleted hides nothing', () => {
  const other = { ...item, id: 'two', cards: units.slice(3) };
  const open = togglePick({ ...NO_FILTERS, view: 'all' }, 'synergy', 'one');
  assert.deepEqual(shown(togglePick(open, 'synergy', 'two'), [item, other]), units.toSorted());
  assert.ok(shown(open, []).length > 1000);
});

test('a trait finds the cards that have it, and apart from those the cards that mention it', () => {
  const { having, mentioning } = cardsForTrait('mandalorian');
  assert.ok(having.every((card) => card.traits.includes('mandalorian')));
  assert.equal(having.length, cards.filter((card) => card.traits.includes('mandalorian')).length);
  assert.ok(mentioning.some((card) => card.title === 'Foundling Rescue')); // creates such a token
  assert.ok(!mentioning.some((card) => having.includes(card)));
});

test('the suggested key cards are in the group, and are not marked yet', () => {
  const { having, mentioning } = cardsForTrait('mandalorian');
  const full = withCards(newGroup(), idsOf(having));
  const likely = likelyKeyCards(full, 'mandalorian');
  assert.ok(likely.length > 0 && likely.every((id) => full.cards.includes(id)));
  assert.ok(!likely.includes(mentioning[0].id));
  assert.ok(!likelyKeyCards(toggleKeyCard(full, likely[0]), 'mandalorian').includes(likely[0]));
});

test('a card that is taken out is no longer a key card', () => {
  const without = withoutCard(item, units[0]);
  assert.deepEqual(without.keyCards, []);
  assert.deepEqual(toggleKeyCard(without, units[0]).keyCards, []);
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
  assert.deepEqual(cleaned, {
    id: 'x',
    name: 'Group',
    about: '',
    cards: ['new-card'],
    keyCards: [],
  });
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
