# Plan: random packs

Status: researched on 25 December 2026, and updated on 26 December for shared cubes and synergy groups. Nothing is
built.

Each part starts in plain words. The **Technical details** under it are for whoever builds it, and can be skipped.

## In short

**The idea:** shuffle your cube, deal it into draft packs, and look at them. You find out what a draft would feel like
before you sleeve a single card.

**The recommendation:** a window that deals fully random packs, one on screen at a time, with a few counts under each.
It never changes your cube, and nothing is saved.

|              |                            |
| ------------ | -------------------------- |
| Size         | Small to medium            |
| Running cost | None                       |
| Works for    | Any cube, signed in or not |

## Part 1: dealing the packs

You press **Open sample packs** in the cube pane, under "Size and targets". The page shuffles all the cards that belong
in packs and deals them out, as you would at a table. If your cube has three copies of a card, all three are in the
shuffle.

Your cube's own settings decide the numbers. These are the ready-made ones, here for 4 players:

| Packs for each player | Cards in a pack | Packs in total | Leaders count in the total |
| --------------------- | --------------- | -------------- | -------------------------- |
| 3                     | 14              | 12             | Yes                        |
| 3                     | 15              | 12             | No                         |
| 5                     | 9               | 20             | No                         |

- **Cube too small?** You get as many full packs as it can fill, and the window says "Your cube fills 14 of 20 packs".
- **Cube larger than needed?** Some cards stay out, different ones each time, and the window says how many.

**Deal again** shuffles everything anew.

### Technical details

- New file `src/logic/packs.ts` with all the dealing and no React. The main function is `dealCube(cube, random)`.
- Pack cards are `deckOf(cube)` filtered with `isPackCard`, the same as the cube pane counts them. That includes rare
  bases if the cube's setting says so.
- Packs per player and cards per pack come from `cube.draft`. A new `playersFor(goals, draft)` in `logic/targets.ts`
  gives the main target divided by the cards each player drafts, rounded down, and at least 1.
- The shuffle is Fisher-Yates: about five lines, and every order is equally likely.
- Everyone gets a first pack before anyone gets a second, so if cards run out, the first rounds are complete.
- The function is handed its source of random numbers. The page passes `Math.random`. A test passes one that repeats, so
  that it can check the result.

```ts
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
```

## Part 2: leaders and bases

Leaders are not in the packs. Each player is dealt three, beside the packs. In an official draft, players then keep one
and pass the rest until everyone has three.

If your cube has too few leaders, everyone gets the same smaller number, because a leader draft needs equal hands. The
window says so.

Common bases are not dealt at all. They lie in the middle for anyone, so the window only says how many there are.

### Technical details

- Leaders are shuffled on their own. The number is `LEADERS_DEALT`, or fewer if there are not enough. With 10 leaders
  for 4 players, that is 2 each.
- Sources: the [official draft page](https://www.starwarsunlimited.com/draft) describes the leader draft. No official
  cube rules were found. Two community examples agree with each other and with this page: the
  [Jodo Cast cube plan](https://www.jodocast.com/2024/04/17/unlimited-power-cube-drafting-swu/) and
  [Kyber Cube](https://kybercube.com/cube/3b60d230-a386-48ce-b047-ca5d92ef56a8/draft).
- Five packs of 9 for small groups is this cube's own format, and stays.

## Part 3: what the window shows

You see one pack at a time, as pictures sorted by aspect and then cost, so that a gap is easy to spot. A menu picks the
player and buttons pick the pack.

Under the pack are a few counts: cards of each aspect, units, events and upgrades, and how many are cheap, medium or
expensive.

Pressing a card shows it large, with a **Back** button. On a PC, five cards fit in a row. On a phone it is three, so a
pack of 9 fits on one screen.

It does not show all packs at once. That would be 180 to 360 pictures, which is slow on a phone and hard to read.

### Technical details

- New components in `src/components/dialogs/packs/`: `PacksDialog` (the window, which holds the deal), `PackCards` (the
  pictures) and `PackCounts`.
- `state/dialog.ts` and `Dialogs.tsx` get one more kind of window, `packs`. The button goes in `Targets.tsx`, and is off
  while the cube has no pack cards.
- `PackCards` uses `CardImage`. Clicking a `Tile` changes the cube, and clicking a `SharedTile` opens the card in
  another window.
- The enlarged card is shown inside the same window. Only one window can be open, so opening the card's details would
  lose the packs. `CardFacts.tsx` shows a card without any buttons of its own, so it can be used here with a **Back**
  button.
- Two copies of a card can be in one pack, so the list key is the place in the pack, not the card's id.
- Cost groups are 2 or less, 3 to 4, and 5 or more. Rare bases are left out of those.
- A rare base is a sideways card and must fit an upright space.

## Part 4: random or balanced?

Real shuffling gives uneven packs, and that is worth seeing. In a test with 20,000 deals of a cube that follows this
page's guidelines:

|                                                     | Packs of 9 | Packs of 15 |
| --------------------------------------------------- | ---------- | ----------- |
| Packs missing at least one of the four main aspects | 37%        | 8%          |
| Packs where half or more is one aspect              | 11%        | 3%          |

So with small packs, a missing aspect is normal. If the page quietly evened the packs out, you would only find that out
at the table.

Evening them out makes sense only if you also sort your real cube before each draft. If you do, it could become a
checkbox.

### Technical details

- A balanced deal would first give each pack one card of each primary aspect, then shuffle in the rest.
  [Draftmancer](https://draftmancer.com/cubeformat.html) has a setting like it for Magic.
- Official boosters are [fixed by rarity](https://www.starwarsunlimited.com/news/behind-unlimited-designing-for-draft).
  A singleton cube has no need for that.

## Part 5: taking the packs with you

**Copy as text** gives all the packs as a list for each player. You can print it and put real packs together before
people arrive.

A code that brings back the same packs later sounds handy, but it would break as soon as you change one card. The text
list stays right.

### Technical details

- `packsText(deal)` writes the list. `ExportDialog` already has a way to copy that also works without https. Move that
  code to a place both can use. The one in `state/sharing.ts` is for links.
- The dealing function takes its random numbers from outside, so a repeatable code could still be added without
  rewriting it.

## Worth adding while we are at it

These were not in the original idea. "Now" means it costs little if it is built together with the window.

| Idea                             | Why                                                                                                                                                                                       | Extra work                                                          | Suggestion            |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------- |
| **How even is my cube?**         | One pack can be bad luck. The page could deal your cube 1,000 times and tell you "37% of packs miss an aspect" or "1 in 5 packs has nothing cheap". That is real advice for tuning a cube | Small. The dealing and counting exist already                       | Now                   |
| **Choose the number of players** | Six people show up for your 8-player cube. Change the number in the window, without touching the cube's targets                                                                           | Small                                                               | Now                   |
| **One player's whole pool**      | See everything a player opens together, by cost. It also shows what a sealed game with the cube would look like                                                                           | Small                                                               | Now                   |
| **Packs from a shared cube**     | A visitor to a [shared cube](shared-cube-view.md) can try its packs before agreeing to draft it                                                                                           | Small. The page for shared cubes exists now                         | Next                  |
| **Checklist for real packs**     | The text list with a box to tick for each card                                                                                                                                            | Very small                                                          | Next                  |
| **Keep a card aside**            | Mark a card in a pack as "too strong" or "does not fit", and rule it out afterwards                                                                                                       | Medium. It changes the cube, which this window otherwise never does | Later                 |
| **Practice draft**               | Pick a card, pass the pack, and play against simple computer players                                                                                                                      | Large, several times this plan                                      | Its own roadmap entry |

### Technical details

- **How even:** call `dealCube` many times and add up `countsOf` for each pack. A thousand deals of 180 cards is little
  work, but it should run when a button is pressed, not on every change.
- **Number of players:** `dealCube` gets the player count as an input, starting at `playersFor(goals, draft)`. Pack size stays
  what the cube's targets say. The number is kept in the window only.
- **Packs from a shared cube:** `dealCube` takes any cube, so `PacksDialog` should be given its cube and not read the
  open one from the store. Then a button in `SharedCubeBar.tsx` is all that is missing. The window must close when the
  visitor leaves that page, as `show` in `state/view.ts` does for card details.
- **Whole pool:** joins one player's packs and sorts them. At most 45 pictures.
- **Practice draft:** needs passing, computer players that choose, a view of your picks, and a way to go on after
  closing the page. `dealCube` would be its first step.

## What must keep working

- **Your cube.** The window never edits it, so there is nothing to undo or save.
- Saved cubes, share links, the security policy and the access rules. None of them change.

## Build order

Each step can go live alone.

1. **Packs** (medium). Dealing, the button, the window, Deal again, the number of players, and the notes for a cube that
   is too small or too large.
2. **Leaders, counts and the whole pool** (small).
3. **How even is my cube?** (small).
4. **Copy as text** (small).

### Technical details

Tests worth having:

- No card is dealt more often than the cube has it, and dealt cards plus left-over cards are all of the pack cards.
- Leaders and common bases are never in a pack. Rare bases are, only if the cube says so.
- Every player gets as many packs, of as many cards, as the cube asks for.
- A cube that is too small gives full packs only, first rounds first, and equal hands of leaders.
- An empty cube, or a target of 0, gives no packs and no error.
- Dealing leaves the cube exactly as it was, and the same random numbers give the same packs.

`README.md` needs one line, and the entry in `docs/roadmap.md` goes away.

## Questions for you

1. For a real draft, do you shuffle the whole cube, or sort it so that each pack has every aspect? _The plan assumes you
   shuffle._
2. Do players pass their three leaders around, or keep what they are dealt? _The plan assumes passing._
3. With six players and an 8-player cube, should packs stay at 15 cards? _I suggest yes._
4. Would you like a practice draft some day? _Then it gets its own line in the roadmap._
5. Which of the "Now" ideas would you leave out, if any?
