# Plan: common card packages

Status: researched on 2026-12-25, not built. The idea is in [the roadmap](../roadmap.md).

## What it does for the person using the page

The filters get a new group of buttons, such as **Rebel**, **Mandalorian** and **Republic**. Pressing one shows the cards
that belong to that package. All other filters still work with it, such as cost, aspect and set.

A second button, **Key cards only**, narrows this to the cards that make the package work: "Other friendly Rebel units
get +1/+1", or "Create a Mandalorian token".

On a PC, the existing **Add all** button then adds what is shown. Undo takes it back. Everyone sees the packages, but
only the site's owner can change them.

## Recommendation

1. A package is **a rule plus a short hand-picked list**. The rule is a trait and some words to look for in the card
   text. The list adds cards the rule misses, and leaves out cards it gets wrong.
2. Packages live in **a file in the repo**, `src/packages.ts`. There is no owner screen and no database.
3. A package is **a filter**. "Add all" needs no new button, because the existing one already follows the filters.

Size: **small**. Running cost: **none**.

## What the card data says

Counted in `data/` on 2026-12-25, over all 2,547 cards. All sets in it are out.

| | Rebel | Mandalorian | Republic |
|---|---|---|---|
| Cards with the trait | 247 | 92 | 213 |
| Cards whose text names it | 17 | 30 | 13 |
| Of those, cards without the trait | 0 | 7 | 0 |
| All cards, with the rules proposed below | 247 | 99 | 221 |
| Key cards, with the rules proposed below | 17 | 30 | 34 |

**Traits alone find nearly every member, and most of the synergy.** The seven Mandalorian cards they miss are:

- Five that create Mandalorian tokens: Buy Time, Foundling Rescue, Stronger Together, Warrior's Legacy, and Greef Karga
  (Introductions are in Order).
- Two upgrades for a Mandalorian: Mandalorian Armor and The Mandalorian's Rifle.

**Republic looks complete, but is not.** The Clone Trooper token has the traits Republic, Clone and Trooper
([card listing](https://www.tcgstacked.com/starwars/card/TS26-T02)), and the text of cards that make it says "Clone
Trooper", not "Republic". Looking for the word "clone" too finds ten more cards without the Republic trait. Eight belong:

- Omega (Part of the Squad), Nala Se (Clone Engineer), Remove the Chip, Manufactured Soldiers, The Clone Wars, Clone
  Cohort, Creative Thinking and Drop In.

Two do not. The unit called "Clone" only copies another unit. Execute Order 66 kills Jedi, and gives tokens to the
player who lost them. This is why a rule needs a list of exceptions.

**The real problem is too many cards, not too few.** A Rebel filter shows 247 cards, and 230 of them never mention
Rebels. The **Trait** menu already gives that same list today. So a Rebel button on its own adds only convenience. "Key
cards only" is what makes packages worth having.

**No rule finds everything.** Seven cards without the Rebel trait create X-Wing tokens. That token is a Vehicle and a
Fighter, not a Rebel (as listed in Forceteki's card data), so a rule rightly skips them. The owner may still want some of them by taste. Cards that care
about upgrades suit Mandalorians too, but 150 cards mention upgrades, so those should also be picked by hand.

## Alternatives, and why not

| Alternative | Why not |
|---|---|
| Only a trait | The Trait menu already does this. It misses the token makers |
| Only a list of card ids | 247 ids for Rebels alone, and every new set makes it out of date. It is right only for a small package with no shared trait or word |
| Reuse the cube's theme words as they are | One word only, no exceptions, and tied to a pair of aspects in one cube |
| Owner-only screen, saved in Firestore | Possible, but a lot of work for a list that changes a few times a year. See below |
| A JSON file in `data/` | `npm run update-cards` deletes every JSON file there that is not a set. `data/json.d.ts` also says that every JSON file is a card set |
| A file in `conf/` | The development server does not hand out that folder, because `.env.local` is in it. That should stay so |

### File or owner screen

| | File in the repo | Owner screen with Firestore |
|---|---|---|
| Work | Small | Medium to large: a form, saving, loading, checking what arrives, new access rules and their tests |
| Changing a package | Edit the file and push to `main`. Live after the tests pass | Edit on the page. Live at once |
| Safety | Only people who can push to the repo can change it. Nothing new to attack | Needs a new rule: everyone reads, only the owner writes |
| Mistakes | The tests stop a wrong card id or trait before it is published. Git keeps every old version | Needs its own checks and its own way back |
| For visitors | Part of the page. Also works at home and without accounts | An extra read per visit. The Firebase code would also have to load for people who never sign in |
| Cost | None | None at this size, but it shares the free daily limits with people's cubes |

The file can be changed from a phone or any browser: GitHub has a pencil button on each file
([Editing files](https://docs.github.com/en/repositories/working-with-files/managing-files/editing-files)). The tests and
publishing run on GitHub's standard machines, which are free for public repositories
([GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)).

If an owner screen is ever wanted, the access rule would compare the signed-in account with the owner's, or check an
"admin" mark on the account ([Basic Security Rules](https://firebase.google.com/docs/rules/basics)). Hiding the screen
is not protection. Only the rule is. The free plan allows 50,000 reads and 20,000 writes a day
([Firestore pricing](https://cloud.google.com/firestore/pricing)). The data shape below could move there unchanged, so
starting with a file closes no doors.

## How it would work

### The list: `src/packages.ts` (new)

This is the only file the owner edits. It is TypeScript, so a misspelled field is caught at once.

```ts
export const PACKAGES: CardPackage[] = [
  { id: 'rebel', name: 'Rebel', traits: ['rebel'], words: ['rebel'] },
  { id: 'mandalorian', name: 'Mandalorian', traits: ['mandalorian'], words: ['mandalorian'] },
  {
    id: 'republic',
    name: 'Republic',
    traits: ['republic'],
    words: ['republic', 'clone'],
    // Clone only copies a unit. Execute Order 66 is played against Jedi.
    never: ['clone', 'execute-order-66'],
  },
];
```

| Field | Meaning |
|---|---|
| `id` | A short name for the code. Never shown |
| `name` | What the button says |
| `traits` | A card with one of these belongs |
| `words` | A card whose text has one of these belongs, and is a key card |
| `always` | Optional card ids that belong and are key cards, whatever the rule says |
| `never` | Optional card ids that do not belong, whatever the rule says. This wins over everything else |

Card ids are the ones in `data/`, such as `greef-karga#introductions-are-in-order`. A package that is only a list has
empty `traits` and `words`.

### Files to change

| File | Change |
|---|---|
| `src/types.ts` | The `CardPackage` shape |
| `src/packages.ts` | New: the list above |
| `src/logic/packages.ts` | New: `isInPackage(card, id)` and `isKeyCard(card, id)` |
| `src/logic/text.ts` | `patternFor` moves here from `filters.ts`, so that packages and themes find whole words in the same way |
| `src/logic/filters.ts` | A new pick group, `package`, and one more line in `matcher`. Later a second group for "Key cards only" |
| `src/components/filters/pick-groups.ts` | The new buttons, made from the list |
| `test/packages.test.ts` | New |
| `README.md` | One line on where packages are, and how to add one |

No new component is needed. `PickButtons` already draws any group of buttons, with names for screen readers and keyboard
use. **Clear filters** already resets every group. No new styles are expected either.

With two packages on, a card in either of them is shown, the same as with two sets.

### On a PC

The group goes in the left column, just above **Trait**, because it answers the same kind of question. "Key cards only"
is on its own row below the package buttons.

**Add all** adds the cards that are shown, so only the open card type: with "Ground units" open, only those. Choosing
**All** first adds leaders too. Its number tells how many cards it covers. Cards that were ruled out stay out.

The cube's alignment and aspects still limit the list. A Heroism cube gets 85 of the 99 Mandalorian cards. If the list is
empty, the page already says how many cards were held back and offers to show them.

### On the phone

The same buttons appear in the **Filters** tab, where they wrap like the set buttons. The person then goes to the
**Cards** tab and picks cards one by one.

The phone layout hides **Add all** on purpose today. This plan leaves that alone. The row above the cards is already
full, so packages should not go there.

### Next to a cube's theme words

They stay separate, because they do different jobs. A theme word is set by the person, counts cards for one pair of
aspects, and is saved in the cube. A package is set by the site's owner, finds cards, and is not saved in a cube.

They work together: open a theme's count, then press a package, and the list shows cards that are in both. A theme word
"Mandalorian" already finds the token makers, because themes look at the card text too. Changing what a theme counts
would change the numbers in people's saved cubes, so packages must not touch it.

## When the cards change

**A new set comes out.** Its cards join by themselves if they have the trait or the word. The owner should then look
through the key cards once, for new exceptions. A set that is not out yet stays hidden, as it does now.

**A new trait or token appears.** Nothing breaks, but the rule may miss it, as "republic" alone missed the Clone Trooper
makers. The owner adds a word.

**A card id disappears or is renamed.** This only matters for ids in `always` and `never`. On the page, an unknown id is
skipped. The new test fails and names the id, so the site is not published until the list is corrected. The version that
is already live keeps working. `update-cards` also warns about lost ids already.

## What must not break

- **Share links, saved cubes and accounts**: not touched. Cubes store cards, not packages, and filters are not saved.
- **Access rules, security policy and keys**: not touched. The page contacts no new address.
- **Card files**: not edited by hand. The list only refers to their ids.
- **Theme counts**: the same as before `patternFor` moves.

## Steps, each of which can be shipped alone

1. **The filter.** The list with the three packages, the rule, the buttons and the tests. On its own this is useful for
   Mandalorian and Republic, and a shortcut for Rebel.
2. **Key cards only.** One more button. It does nothing while no package is on, so it should be greyed out or hidden
   then.
3. **More packages.** Only edits to the list. The same trait-and-word rule was counted for these: Separatist 138 cards,
   Jedi 133, Bounty Hunter 102, Sith 58, Resistance 51, First Order 40. Each needs a look for exceptions first.
4. **Optional: a report for new sets.** `update-cards` prints which new cards joined which package, so the owner knows
   what to look at.

## Tests worth having

- Every card id and trait in the list exists in the card files. Check all card files, not just the sets that are out.
- "The Mandalorian package has cards that create Mandalorian tokens", using one or two named cards.
- "A card the owner left out is not shown, even if its text matches."
- "Key cards only shows cards that name the package, and no others."
- "A package works together with the other filters, and Clear filters turns it off."

Do not test how many cards a package has. That changes with every set.

## Size and running cost

**Small**: roughly 60 lines of code and as many of tests, over steps 1 and 2. The running cost is **zero**, with no new
service. The owner looks over the list after each new set.

## Open questions for the owner

1. What should the group be called? "Packages" is close to "packs", which here means draft packs. **Synergy** is
   shorter and says what it does. This plan suggests it.
2. Which packages should be there at the start? Only the three examples, or some from step 3 too?
3. Should "Key cards only" be off at first? This plan suggests off, so that a package first shows everything.
4. Is it fine that **Add all** is only on the PC? Adding it to the phone would be a separate change.
5. Should cards that hurt a group, such as Execute Order 66 against Jedi, ever be in its package? This plan says no.
