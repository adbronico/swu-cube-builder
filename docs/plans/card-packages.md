# Plan: common card packages

Status: researched on 25 December 2026. Nothing is built.

Each part starts in plain words. The **Technical details** under it are for whoever builds it, and can be skipped.

## In short

**The idea:** ready-made buttons such as **Rebel**, **Mandalorian** and **Republic** that show the cards which work well
together. You decide what is in them, and everyone can use them.

**The recommendation:** a new group of filter buttons, set up in one small file that only you edit. There is no owner
screen to build and no database to protect.

|                             |                                                       |
| --------------------------- | ----------------------------------------------------- |
| Size                        | Small                                                 |
| Running cost                | None                                                  |
| Who can change the packages | Only people who can change the code on GitHub, so you |

## Part 1: what it looks like

The filters get a new group with one button for each package. Press **Mandalorian**, and the list shows only Mandalorian
cards. All other filters still work with it, such as cost, aspect and set.

A second button, **Key cards only**, narrows the list to the cards that make the group worth playing: the ones that say
things like "Other friendly Rebel units get +1/+1".

- **On a PC,** the buttons go in the left column. The **Add all** button you already have then adds everything the list
  shows, and Undo takes it back.
- **On a phone,** the buttons go in the Filters tab. There is no Add all button on the phone today, and this plan does
  not add one.

### Technical details

- `PickButtons` already draws any group of filter buttons, with keyboard support and names for screen readers. The new
  group only needs an entry in `src/components/filters/pick-groups.ts`.
- `src/logic/filters.ts` gets a new pick group `package` and one more line in `matcher`. **Clear filters** already
  resets every group.
- With two packages on, a card in either of them is shown, the same as with two sets.
- The group goes just above **Trait**, because it answers the same kind of question.
- The cube's own alignment and aspects still limit the list. A Heroism cube gets 85 of the 99 Mandalorian cards. If the
  list is empty, the page already says how many cards were held back.
- **Add all** only covers the open card type. Choosing **All** first adds leaders too. Cards that were ruled out stay
  out.

## Part 2: how a card gets into a package

Listing hundreds of cards by hand would be tedious, and out of date with every new set. So a package is a simple rule,
plus a short list of exceptions:

1. Cards with a certain **trait**, such as Mandalorian.
2. Cards whose **text** has a certain word. This finds cards that create Mandalorian tokens without being Mandalorian
   themselves.
3. Cards you **always** want in.
4. Cards you **never** want in, even if the rule finds them.

Cards from new sets join by themselves.

I tried this on all 2,547 cards:

|                      | Rebel | Mandalorian | Republic |
| -------------------- | ----- | ----------- | -------- |
| Cards with the trait | 247   | 92          | 213      |
| Cards in the package | 247   | 99          | 221      |
| Key cards            | 17    | 30          | 34       |

**What this shows:** the trait finds nearly everything, and the Trait menu already does that today. The hard part is
that 247 Rebel cards is too many to look through. **Key cards only** brings that down to 17, which is what makes
packages worth having.

### Technical details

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

| Field    | Meaning                                                                 |
| -------- | ----------------------------------------------------------------------- |
| `id`     | A short name for the code. Never shown                                  |
| `name`   | What the button says                                                    |
| `traits` | A card with one of these belongs                                        |
| `words`  | A card whose text has one of these belongs, and is a key card           |
| `always` | Optional card ids that belong and are key cards, whatever the rule says |
| `never`  | Optional card ids that do not belong. This wins over everything else    |

- A new `src/logic/packages.ts` answers `isInPackage(card, id)` and `isKeyCard(card, id)`.
- `patternFor`, which finds whole words and plurals, moves from `filters.ts` to `text.ts`, so that packages and theme
  words search in the same way.
- Seven Mandalorian cards lack the trait. Five create tokens: Buy Time, Foundling Rescue, Stronger Together, Warrior's
  Legacy and Greef Karga (Introductions are in Order). Two are upgrades: Mandalorian Armor and The Mandalorian's Rifle.
- Clone Trooper tokens are Republic, but the cards that make them only say "Clone Trooper"
  ([token card](https://www.tcgstacked.com/starwars/card/TS26-T02)). That is why Republic also looks for "clone". It
  finds eight more cards that belong and two that do not, which are in `never`.
- Seven cards without the Rebel trait create X-Wing tokens. Those tokens are not Rebels, so the rule skips them. Add
  them to `always` if you want them.

## Part 3: where you edit them

You would edit one file on GitHub, which you can also do from your phone with the pencil button. The site updates a
minute or two later. If you misspell a card or a trait, the tests stop the change before it goes live and tell you what
is wrong.

An owner-only screen on the site is possible too. It needs a form, a database, and rules that let only you save. That is
several times the work for a list that changes a few times a year. If you want it later, the same setup can move there.

### Technical details

- The list goes in a new file, `src/packages.ts`. It cannot be a JSON file in `data/`, because `npm run update-cards`
  deletes files there that are not card sets. It cannot be in `conf/`, because the development server does not hand out
  that folder.
- GitHub's help on
  [editing files](https://docs.github.com/en/repositories/working-with-files/managing-files/editing-files). Tests and
  publishing are
  [free for public repositories](https://docs.github.com/en/billing/concepts/product-billing/github-actions).
- An owner screen would need a new access rule that compares the signed-in account with yours
  ([security rules](https://firebase.google.com/docs/rules/basics)). Hiding the screen is not protection. Every visitor
  would also load the list from the database, which counts towards the
  [free daily limits](https://cloud.google.com/firestore/pricing).

## Part 4: packages and your cube's theme words

The cube pane already lets you type a theme word for each pair of aspects. The two stay separate:

- A **theme word** is yours. It belongs to one cube and counts cards.
- A **package** is the same for everyone. It finds cards, and is not saved in a cube.

They work together: open a theme's count, press a package, and you see the cards that are in both.

### Technical details

- Packages must not change what a theme counts. That would change the numbers in people's saved cubes.

## Part 5: when new cards come out

Cards from a new set join by themselves. Look through the key cards once after each set, in case the rule caught
something odd or missed a new kind of card.

### Technical details

- A set that is not out yet stays hidden, as now.
- If a card id in `always` or `never` disappears, the page skips it, and a test fails and names it. The version that is
  live keeps working.
- `update-cards` already warns about lost ids.

## Worth adding while we are at it

These were not in the original idea. "Now" means it costs little if it is built together with the buttons.

| Idea                             | Why                                                                                                                              | Extra work                                                                          | Suggestion |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------- |
| **How many you already have**    | "Mandalorian 12 / 99" on the button tells you at a glance whether the group is strong enough in your cube                        | Small                                                                               | Now        |
| **Packages in a card's details** | "Part of: Mandalorian" explains why a card is in the list, and lets you discover packages                                        | Very small                                                                          | Now        |
| **More packages from the start** | Separatist (138 cards), Jedi (133), Bounty Hunter (102), Sith (58), Resistance (51) and First Order (40) work with the same rule | Very small each, plus a look for exceptions                                         | Now        |
| **A short description**          | One sentence on how the group plays, shown when you point at the button                                                          | Very small. You write the text                                                      | Now        |
| **Use as a theme**               | One press sets a package's word as the theme for a pair of aspects                                                               | Small to medium                                                                     | Next       |
| **Report for new sets**          | When you update the cards, a list of which new cards joined which package                                                        | Small                                                                               | Next       |
| **Add all on the phone**         | Packages make adding many cards at once more useful there                                                                        | Small, but it changes the phone layout                                              | Your call  |
| **Let users make their own**     | People would want this eventually                                                                                                | Medium. It is close to [favorites](favorite-cards.md), and you asked for owner-only | Not now    |

### Technical details

- **How many you have:** counts cards of the package that are in the open cube, once each, with `cardsOf(cube.cards)`.
  The second number is everything in the package that is out, whatever the cube's aspects. The numbers sit in the
  button's `label`, so `PICK_GROUPS` can no longer be a fixed list for this group.
- **In a card's details:** a line in `CardFacts` in `CardDetails.tsx`.
- **Description:** one more field, `about`, shown through the existing `tip`. A phone has no pointing, so it would need
  a line of text under the buttons there.
- **Use as a theme:** `cube.themes` holds one word for each pair and side. A package with several words does not fit
  that, so it could only use the first.

## What must keep working

- Share links, saved cubes and accounts. Packages are not stored in any of them.
- Access rules and the security policy. The page contacts no new address.
- The numbers next to people's theme words.

## Build order

Each step can go live alone.

1. **The buttons** (small). The list, the rule, the filter, and the packages in a card's details.
2. **Key cards only, and counts** (small). The button does nothing without a package, so it is greyed out until one is
   on.
3. **More packages** (very small each).
4. **Report for new sets** (small).

### Technical details

Tests worth having:

- Every card id and trait in the list exists in the card files, including sets that are not out.
- The Mandalorian package has cards that create Mandalorian tokens, using one or two named cards.
- A card you left out is not shown, even if its text matches.
- Key cards only shows cards that name the package, and no others.
- A package works together with the other filters, and Clear filters turns it off.

Do not test how many cards a package has. That changes with every set. `README.md` needs one line on how to add a
package.

## Questions for you

1. What should the group be called? "Packages" sounds a lot like draft "packs". _I suggest "Synergy"._
2. Which packages should be there on day one?
3. Should "Key cards only" be off at first? _I suggest yes, so that a package first shows everything._
4. Should cards that hurt a group, such as Execute Order 66 against Jedi, be in its package? _I suggest no._
5. Do you want Add all on the phone?
