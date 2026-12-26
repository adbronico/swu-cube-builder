# Plan: random packs

Status: researched on 25 December 2026, not built. The idea is in the [roadmap](../roadmap.md).

## What it does for you

You press **Open sample packs** in the cube panel. The page shuffles your cube and deals it out, as you would at a table.
You see one pack with its card pictures, and can go to the next pack or the next player. A few counts tell you whether
the pack has something for everyone. **Deal again** shuffles everything anew.

It answers questions that the totals cannot. Does a pack offer real choices? Is there anything cheap in it? How often is
an aspect missing? Dealing never changes your cube, and nothing is saved.

## Recommendation

Build a small window that deals fully random packs, and three leaders per player beside them. Show one pack at a time.
Take all numbers from the cube's own settings. Add copying the packs as text later. Leave out balanced packs, a visible
seed and a practice draft for now.

## What people do at the table

**Official draft.** From the [official draft page](https://www.starwarsunlimited.com/draft):

- Leaders come first. Each player starts with three, keeps one and passes the rest to the right, until all have three.
- Then each player drafts three packs, one at a time. That gives 42 other cards.
- A deck is one leader, one base and at least 30 other cards. Any common base of the set may be used, or a rare base you
  drafted.

**Cubes.** I found no official cube rules. Two community examples agree with each other and with this page:

- The [Jodo Cast cube plan](https://www.jodocast.com/2024/04/17/unlimited-power-cube-drafting-swu/) shuffles 336 cards into
  plain stacks of 14, three per player. Each player is dealt three leaders for a leader draft. Common bases lie in the
  middle of the table for anyone.
- [Kyber Cube's draft page](https://kybercube.com/cube/3b60d230-a386-48ce-b047-ca5d92ef56a8/draft) drafts three leaders
  each first, then three packs of 15. Unless its owner sets up something else, a pack is 15 cards from the whole cube.

This page's settings already fit: three dealt leaders each, a shared pool of bases, and rare bases in the packs if the
cube says so. Five packs of 9 for small groups is the owner's own choice, and stays.

## How the cards are dealt

**The numbers** come from the cube. Nothing new needs to be set.

| What | Where it comes from | 4 players | 8 players |
|---|---|---|---|
| Packs per player, cards per pack | `draftFormat` in `targets.ts` | 5 packs of 9 | 3 packs of 15 |
| Players | The main target divided by 45, rounded down, at least 1 | 4 | 8 |
| Packs in total | Players times packs | 20 | 24 |
| Cards for the packs | `deckOf`, then `isPackCard`, as the cube panel counts them | 180 | 360 |

**The packs.** Take every pack card, once per copy if the cube is not singleton. Shuffle. Cut off one full pack after
another. No card is dealt twice, but two copies can end up in one pack, just as at a table.

**Which pack goes to whom.** Everyone gets a first pack, then everyone a second one, and so on. If the cards run out, the
first rounds are still complete.

- **Too small:** only full packs are dealt. The window says "Your cube fills 14 of 20 packs". With less than one pack it
  says how many cards are needed.
- **Larger than needed:** the rest stays out, and it is a different rest each time. The window says "24 cards were not
  dealt".

**The leaders** are shuffled on their own. Each player is dealt three, the hand they start the leader draft with. If
there are too few, everyone gets the same smaller number, because a leader draft needs equal hands. With 10 leaders for
4 players that is 2 each. The window says so.

**The bases** are not dealt. One line says how many are in the pool for anyone. Rare bases are in the packs if the cube's
setting says so.

## Random or balanced?

**Fully random, with no option for now.** It is what happens when someone shuffles a real cube, so it shows the truth.

It does make uneven packs. I simulated 20,000 deals of a cube that follows this page's guidelines (40 cards of each
primary aspect and 20 without):

| | Pack of 9 | Pack of 15 |
|---|---|---|
| Lacks at least one of the four primary aspects | 37% | 8% |
| Half or more of the pack is one aspect | 11% | 3% |

So with packs of 9, a missing aspect is normal. The counts under a pack show it, and that is the point: it is a fact
about the cube that you would otherwise find out during the draft.

Alternatives:

- **One card of each aspect in every pack.** [Draftmancer](https://draftmancer.com/cubeformat.html) has such a setting
  for Magic. It only helps if the real packs are built the same way, which means sorting the cube before each draft. If
  the owner does that, add one checkbox later. It would deal one card per aspect to each pack first, then shuffle in the
  rest.
- **Fixed numbers by type or rarity.** Official boosters are
  [fixed by rarity](https://www.starwarsunlimited.com/news/behind-unlimited-designing-for-draft). A singleton cube has no
  need for that, and it would need a settings screen of its own.

## A seed?

A seed is a number that always gives the same shuffle. **Not worth showing.** It only repeats the packs while nothing
else changes. Add one card to the cube, and every pack is different. A share link does not keep the order of the cards
either, so the list would have to be sorted first. And the link would need a new letter that must work forever.

Copying the packs as text does the same job better. It stays right when the cube changes, and needs no page to read it.

Tests do need repeatable packs. So the dealing function is handed its source of random numbers. The page passes
`Math.random`, a test passes a small function that always counts out the same numbers. If a seed is ever wanted, only the
caller changes.

## What the window shows

- **Which pack:** a menu for the player, buttons for the pack ("1" to "5"), and one button for the leaders.
- **The cards** as pictures, sorted by aspect and then cost, so a gap is easy to see.
- **Counts for this pack:** cards per primary aspect, units, events and upgrades, and how many cost 2 or less, 3 to 4,
  and 5 or more. Rare bases are left out of the costs.
- **One line on the whole deal:** packs filled, cards left over, bases for anyone.
- **Buttons:** Close, Deal again, and later Copy as text.

Pressing a card shows it large in the same window, with a **Back** button. It does not open the card's details. Only one
window can be open, so that would lose the packs. It also has buttons that change the cube.

**Not all packs at once.** That is 180 to 360 pictures from the publisher's site, slow on a phone and hard to read.

**PC:** the usual window with five cards per row. Nine cards are two rows, fifteen are three.
**Phone:** three small cards per row, so a pack of 9 fits on one screen. Pressing one makes it large. The buttons stay
easy to hit.

**The button** goes under "Enough for 4 players: 5 packs…" in **Size and targets**. That line already talks about packs.
The rows at the top of the panel are full, and are for keeping and sharing cubes. The button is off while the cube has no
pack cards.

**Nothing is saved.** Closing the window forgets the deal. Opening it again deals anew.

## How it would be built

New files:

- `src/logic/packs.ts`: all the dealing. No React.
- In `src/components/dialogs/packs/`: `PacksDialog.tsx` (the window, which holds the deal), `PackCards.tsx` (the pictures
  of one pack or one hand of leaders) and `PackCounts.tsx`.
- `test/packs.test.ts`

Changed files:

- `src/state/dialog.ts` and `Dialogs.tsx`: one more kind of window, `packs`. `Targets.tsx`: the button.
- `src/logic/targets.ts`: `playersFor(goals)`, next to `draftFormat`.
- `src/style.css`: the grid in the window, for both layouts. A rare base is landscape and must fit an upright space.
- `README.md` and `docs/roadmap.md`: one line each.

The functions:

```ts
/** Gives a number from 0 up to, but not including, 1. Math.random is one. */
type Random = () => number;

interface Deal {
  /** Each player's packs, in the order they are opened. */
  packs: Card[][][];
  /** Each player's leaders at the start of the leader draft. */
  leaders: Card[][];
  /** How many packs there would be if the cube were large enough. */
  packsWanted: number;
  /** Pack cards that were not dealt. */
  leftOver: number;
}

function shuffled<T>(items: T[], random: Random): T[]; // a new list
function dealCube(cube: Cube, random: Random): Deal;
function countsOf(pack: Card[]): PackCounts; // by aspect, type and cost
function packsText(deal: Deal): string; // step 3
```

`shuffled` is a Fisher-Yates shuffle: about five lines, and every order is equally likely. Sorting by random numbers in
the comparison is shorter, but not fair.

`PackCards` uses `CardImage`, not `Tile`. Clicking a `Tile` adds or removes the card. Two copies of a card can be in one
pack, so the list key is the place in the pack, not the card's id.

## What must not break

- **The cube.** The window never calls `editCube`, so dealing adds no Undo step and nothing to save.
- **Saved data and share links.** No new field and no new letter, so older cubes and links work as they are.
- **Security policy.** No new address. The pictures come from the same place as now.
- **Card ids and access rules.** Not touched.

## Steps

Each can go live alone.

1. **Packs.** `packs.ts` with tests, the button, and the window with one pack at a time, Deal again, and the notes for a
   cube that is too small or too large. Pressing a card makes it large.
2. **Leaders and counts.** The leaders' hands, the line about bases, and the counts for each pack.
3. **Copy as text.** All packs as a list per player. Paste it into any document to print it. This helps people who put
   packs together beforehand. `ExportDialog` already has a way to copy that works without https; share that code.

Later, as an idea of its own: **a practice draft with picks.** It needs passing, other players that choose cards, a view
of your picks, and a way to go on after closing the page. That is several times this work. Kyber Cube has one with bots,
marked as beta. `dealCube` would be its first step, so nothing here is wasted.

## Tests worth having

- No card is dealt more often than the cube has it, and dealt cards plus left-over cards are all of the pack cards.
- Leaders and common bases are never in a pack. Rare bases are, only if the cube says so.
- Four players get 5 packs of 9 each, and eight get 3 packs of 15.
- A cube that is too small gives full packs only, first rounds first, and equal hands of leaders.
- An empty cube, or a target of 0, gives no packs and no error.
- Dealing leaves the cube exactly as it was.
- The same random numbers give the same packs.

## Size and cost

**Small to medium.** Step 1 is most of it, and the window's two layouts are the largest part. Steps 2 and 3 are small.
There is no running cost: it all happens in the browser, without the database or a new library.

## Questions for the owner

1. Do you shuffle the whole cube for a real draft, or sort it so that each pack has every aspect? The plan assumes you
   shuffle.
2. Should the leaders be the three each player starts with, for a leader draft with passing? The plan assumes so. If
   players simply keep what they are dealt, only the wording changes.
3. Is step 3, copying the packs as text, useful to you, or do you never put packs together beforehand?
4. Would you want a practice draft some day? Then it should get its own line in the roadmap.
