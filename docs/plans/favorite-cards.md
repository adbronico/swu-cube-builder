# Plan: favorite cards

Status: researched on 25 December 2026, and updated on 26 December for shared cubes and synergy groups. Nothing is
built.

Each part starts in plain words. The **Technical details** under it are for whoever builds it, and can be skipped.

## In short

**The idea:** put a star on cards you like, and find them again whenever you build a cube.

**The recommendation:** a star button on every card, and an **Only favorites** filter. Stars belong to you, not to one
cube, so they are there in every cube you open.

|                          |                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------- |
| Size                     | Medium. The buttons are easy, and keeping stars safe across devices is most of the work |
| Running cost             | None                                                                                    |
| Works without an account | Yes, in that browser. With an account, stars go to your other devices                   |

## Part 1: starring a card

Each card gets a small star under its info button. Press it to star the card, and again to take the star off. It does
not add the card to your cube or rule it out.

- **On a PC,** the empty star appears when you point at a card. A star you have set always shows.
- **On a phone,** the star always shows, faint until you press it, because there is no pointing.

The card's details also get a **Favorite** checkbox.

### Technical details

- New `src/components/cards/FavoriteButton.tsx`, used in `Tile.tsx`. The checkbox goes in `CardDetails.tsx`, above
  "Counts as removal", for all card types. Not in `CardFacts.tsx`: the page for a shared cube uses that too, and nothing
  is changed there.
- The place under the info button is the free one. The top left has the mark for in cube or ruled out, and the bottom
  has the copy controls, which are larger on a phone.
- 26 pixels on a PC and about 36 on touch screens, since a near miss would add the card to the cube.
  [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) asks for at least 24.
- A real button with the name "Favorite The Armorer" and `aria-pressed`. The name stays the same when it is on, as the
  [W3C advises](https://www.w3.org/WAI/ARIA/apg/patterns/button/). It adds one Tab stop for each card.
- The position comes from reading the styles, so it needs a try on a real phone.

## Part 2: finding your favorites

A new **Only favorites** button in the filters shows just the cards with a star. It works together with everything else,
so you can ask for favorite Command cards that cost 3.

The list starts with undecided cards, as always. So you first see the favorites you have not decided on in this cube. If
you ruled a card out here, it stays out, and keeps its star for your other cubes.

On a PC, **Add all** then puts all of them in your cube at once.

### Technical details

- A new pick group in `src/logic/filters.ts` and `src/components/filters/pick-groups.ts`, right below "Show". On the
  phone it is in the Filters tab.
- `useCardList.ts` and `useCubeCards.ts` pass the favorites on to the filters. `useCardList.ts` already does so for the
  synergy groups, and favorites can follow that example.
- **Add all** and **Clear filters** need no change.
- Taking a star off while the filter is on leaves the card in place until the list is made again. No card should move
  under your finger.

## Part 3: saving, Undo and Reset

- A star is kept in your browser at once.
- With an account, it reaches your other devices when you press **Save choices**, the same as your cubes. Until then,
  the page tells you something is not saved.
- **Undo** takes a star back.
- **Reset unsaved changes** leaves stars alone, because it is about the open cube.

One thing to know: Save choices also hides the cards you ruled out in the open cube. That happens even if you only
wanted to save a star.

### Technical details

- `CubeData` in `src/types.ts` gets a field `favorites`, next to `removal`: `{ "the-armorer#steel-shapes-us": true }`.
  `setFavorite` in `store.ts` works like `setRemoval`.
- Without an account, a star does not light up the Save button.
- `undo` must write "off" for a star that was not there before. See part 4 for why. Only cards with a star on are
  compared when the page works out whether something is unsaved.
- Signing out saves first, then takes the stars out of the browser along with the cubes.

## Part 4: more than one device

If you star one card on your phone and another on your PC, you get both. If you take a star off on one device, it goes
away on the other.

The one danger is a page that was left open since before this feature. It knows nothing about stars, and could drop them
when it saves. The plan avoids that for people with an account. Someone **without** an account could lose their stars if
they star cards in a new tab and then go on in a very old one. That can only happen shortly after the update.

### Technical details

- In an account, favorites get a document of their own, `users/{account id}/cubes/favorites`. The settings document will
  not do: a page from before the update would replace it, and the stars in it.
- It is in the `cubes` folder on purpose. The access rules allow it already, the page already asks that folder for news,
  and deleting an account already empties it. Today's `receive` and `changesTo` were run on such a document, and skip it
  safely.
- A star that was taken off is stored as `false`, not deleted. A card that is missing from a list then means "this copy
  does not know", never "removed". `mergeKeys`, used for removal, treats missing as removed, so favorites need a small
  `mergeFavorites`.
- Signing in for the first time adds both lists together, and a star wins over "off".
- An old page can note that it has seen the document without keeping what is in it. So if the stored sync point has no
  `favorites`, `getPoint` must make the page read the account again from the start. That happens once per browser.
- `clean` keeps ids it does not know, so that a page from before a new set does not drop stars.
- **Limits:** the access rules allow 300,000 characters per document. A star on every one of the 2,547 cards takes about
  75,000. A save with changed favorites uses one more read and one more write of the
  [free daily limits](https://cloud.google.com/firestore/pricing).

## Worth adding while we are at it

These were not in the original idea. "Now" means it costs little if it is built together with the star.

| Idea                              | Why                                                                                                                                          | Extra work                                                                          | Suggestion                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------- |
| **"Never show me this"**          | The opposite of a star: a card you do not want in any cube. Today you rule it out again in every new cube                                    | Medium. But it changes how stars are stored, so **decide this before building**     | Decide now, build next        |
| **"Also in" for a card**          | A card's details list which of your cubes have it. Useful when you own one copy and have several cubes                                       | Very small. It needs nothing new to be saved                                        | Now                           |
| **Make a cube from my favorites** | Gives you a starting point. It also lets you export or share your favorites, because cubes can already do that                               | Small                                                                               | Now                           |
| **Tell people to reload**         | A page left open for days could say "A new version is ready. Reload". That makes the danger in part 4 rarer, for this and every later change | Small                                                                               | First, before everything else |
| **Favorites first**               | A sort order, for those who want to see everything with their favorites on top                                                               | Very small                                                                          | Next                          |
| **Named lists**                   | "Pauper ideas", "Cards I own". They would be like [synergy groups](card-packages.md), but your own                                           | Medium, and stored differently. The page for editing groups can be a starting point | Only if you want it           |
| **Notes on a card**               | "Great with Hera"                                                                                                                            | Medium                                                                              | Later                         |

### Technical details

- **Never show me this:** store a word instead of true or false, such as `"favorite"`, `"never"` or `"none"`, in a field
  and document called `marks`. The same card changed on two devices can then really differ, and this device's change
  wins, as with other settings. The list needs a way to show these cards again.
- **Also in:** looks through `state.cubes` for the card's id. No new data.
- **Cube from favorites:** `newCube`, then the favorites as its cards.
- **Named lists:** the parts in `src/components/synergy/` find and pick cards, but change the groups directly. They
  would need to be told what to change. Unlike the groups, the lists would be stored with each person's own cubes.
- **Reload notice:** when someone returns to the page, it fetches its own `index.html` without the cache and compares
  the name of the main script. The security policy already allows that. Pages that are open now do not have the notice,
  so it should go live well before the favorites. [Custom cards](custom-cards.md) need it even more.

## What must keep working

- **Share links and exports.** Your favorites are private and are never in them. They are not part of a cube, so the
  copy behind a link that follows a cube does not get them either.
- **Saved cubes and removal choices.** Their format and both storage keys stay the same.
- **Access rules.** No change, so nothing to publish by hand.
- **Saving.** Nothing goes to the account until you press Save, or when you sign in for the first time or sign out, as
  now.

## Build order

1. **The reload notice** (small). On its own, and early.
2. **Saving stars, with the checkbox in the details** (medium). Browser, merging, home server, account and Undo
   together. Without the account part, signing out would erase stars.
3. **The filter** (small). Publish it close to step 2, because stars are only useful with it.
4. **The star on each card** (small).
5. **"Also in" and a cube from favorites** (small).

### Technical details

Other files to change: `src/logic/favorites.ts` (new: `isFavorite`, `withFavorite` and the list of starred cards),
`src/logic/merge.ts`, `src/logic/cloud.ts` (`newPoint`, `receive`, `changesTo`, `saved`), `src/state/store.ts` (`load`,
`sharedData`, `showCubes`, `undo`, `resetCubes`), `WhatIsStored.tsx`, `docs/accounts.md` and `README.md`.

Tests worth having:

- Stars added on two devices are both kept, and a star taken off on one is off on the other.
- A copy without favorites never removes anyone's stars.
- Signing in adds the stars in this browser to those in the account.
- A browser where an old page had already seen the favorites document still gets its contents.
- Saving a cube leaves the favorites alone, and the other way around.
- Undo takes back a star and leaves nothing unsaved. Resetting a cube keeps the stars.
- The filter works together with "Show", and Add all skips a ruled-out favorite.
- Neither kind of share link contains favorites.
- In `test/rules`: a person can save their favorites, and nobody else can read them.

The stand-in account in `test/cloud.test.ts` treats every document but the settings as a cube, so it must learn to skip
this one.

## Why not another way

| Idea                                    | Why not                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| Favorites in each cube                  | You would have to star cards again for every cube                                     |
| A special cube called "Favorites"       | Works today without any code, but shows no star in other cubes and cannot be a filter |
| Saving each star to the account at once | Uses up the daily limit that the Save button protects                                 |
| A separate folder in the account        | Tidier, but needs new access rules and one more read on each visit                    |

## Questions for you

1. Do you want "Never show me this"? _It is best to know before building, because it changes how stars are stored._
2. Is one list of favorites enough, or do you want several named lists? _The same reason._
3. Should the faint empty star always show on phone cards? _I suggest yes. Without it, you would star cards from their
   details._
4. Is it fine that saving a star also hides the open cube's ruled-out cards?
5. Should "Only favorites" also show the ones already in your cube? _I suggest no, since "Show" already covers that._
