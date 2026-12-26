# Plan: favorite cards

Status: researched, not built.

## What it does

You put a star on any card you like. The star belongs to you, not to one cube, so it is there in every cube you open. A **Favorites** filter then shows only starred cards, and "Add all" can put them in a cube in one click.

Without an account, stars stay in the browser. With one, they go along to your other devices when you press Save.

## Recommendation

- Keep favorites next to the removal choices in the saved data, as one list per person.
- In an account, give them **a document of their own**, stored beside the cubes. The access rules do not change.
- Remember a removed star as "off" instead of deleting it from the list. A list that lost its stars by accident can then never pass for one where you removed them.
- Mark cards with a star button on the card and a checkbox in the card's details. Find them with a filter.

Size: **medium**. The buttons and the filter are small. The care goes into saving and merging. Running cost: none.

## How removal choices work today

They are the closest example. `removal` in `CubeData` holds `{ "card id": true or false }`.

| Part | What happens today | Same for favorites? |
|---|---|---|
| Browser | Stored at once, under the key `swu-cube-builder` | Yes |
| Two devices | Merged card by card, against the last agreed copy | Yes, with one extra rule |
| Account | One settings document per person, replaced as a whole | No, see below |
| Undo | Takes the last change back | Yes |
| "Reset unsaved changes" | Leaves them alone, as it only resets the open cube | Yes |

**Why not the same account document?** A tab opened before the update does not know about favorites. If someone corrects a removal choice there and saves, it replaces the whole settings document, and the favorites in it are gone. A document of its own is never written by an old tab.

## Data

In the browser, `CubeData` gets one more field:

```json
{
  "cubes": [],
  "removal": { "some-card#some-subtitle": true },
  "favorites": {
    "the-armorer#steel-shapes-us": true,
    "fennec-shand#ready-for-war": false
  }
}
```

`true` is a star. `false` is a star that was removed. A card that is not listed was never starred.

In the account, the document `users/{account id}/cubes/favorites` holds the same list:

```json
{ "rev": 3, "deleted": false, "updated": "(time of saving)", "data": "{\"favorites\":{\"the-armorer#steel-shapes-us\":true}}" }
```

It sits in the `cubes` folder on purpose, although it is not a cube:

- The current access rules already allow it, with the same checks on owner, save number and size.
- The page already asks that folder for "everything new", so no extra question is needed.
- An old tab reads it, sees that it has no card list, and skips it. I checked this with today's `receive` and `changesTo`: no cube appears, and nothing is saved over it.
- "Delete account" already deletes everything in that folder.

New cubes get long random ids, so none will be called `favorites`. A comment in the code must explain this choice.

## When devices disagree

Each device compares its list with the last copy both agreed on.

- One device adds a star, another removes a different one: both changes are kept.
- One device removes a star that the other did not touch: it is removed on both.
- The same card, changed on both: since a star is only on or off, both made the same change. There is no conflict.
- No agreed copy, as when signing in for the first time: the lists are added together, and a star wins over "off".
- **The extra rule:** a card missing from one list means "this copy does not know", never "removed". The other copy's answer is used. `mergeKeys`, used for removal, treats missing as removed, so favorites need a small function of their own.

### Older saved data and old tabs

- Saved data without the field opens with no stars.
- An old tab in the same browser drops the field when it stores a change. Someone signed in gets the stars they saved back at the next check. **Someone without an account would lose the stars in that browser.** It takes an old tab that is used after starring cards in a new one, so it can only happen shortly after the update.
- A separate storage key would prevent that. But an old tab that signs out would then leave the stars behind, and they could end up in the next person's account. Losing a few stars once is the smaller harm.
- One trap: an old tab can note "I have seen version 3 of `favorites`" without keeping its contents. The new page would then never read it again. So when the stored agreement (`swu-cube-builder-account`) has no `favorites` field, the page must forget that number and read the account from the start. This happens once per browser for each person signed in, and costs one read per cube, deleted ones included.
- At home (`npm start`), an old tab can send the server a copy without favorites. The extra rule restores them from any updated device.

## Limits and cost

- The rules allow 300,000 characters per document. There are 2,547 cards today. Starring **every one** takes about 75,000 characters, and 200 stars take about 6,000. No cap is needed.
- Firestore allows 1 MiB per document ([Firestore limits](https://firebase.google.com/docs/firestore/quotas)), so the rules' own limit is reached first.
- The free plan has 50,000 reads and 20,000 writes a day ([Firestore pricing](https://cloud.google.com/firestore/pricing)). A save that includes changed favorites uses one more write and one more read, however many stars changed. Each other device then reads that document when it is new. Opening the page without news costs nothing extra, apart from the existing one-minute look-back.

## Saving, reset and undo

- **Save choices**: starring stores in the browser at once. When signed in, it also counts as an unsaved change, so the Save button lights up, as with removal choices. Otherwise people would think the stars had reached their other devices.
- Pressing Save also hides the cards ruled out in the open cube. That is how it works today for every change. Someone who only wants to save a star may not expect it.
- **Without an account**, a star needs no Save and does not light up the button.
- **Reset unsaved changes** puts the open cube back, and its tooltip says "this cube". Favorites are not part of the cube, so they stay.
- **Undo** takes a star back, like any other change. If it did not, Undo after a mistaken star would take back a card choice from before it. `undo` must fill in "off" for a star that was not there before, because of the extra rule.
- After such an undo, the page should not claim that something is unsaved. So compare only the cards with a star on.
- **Signing out** saves first, then takes the stars out of the browser along with the cubes.

## Marking a card

**On the card.** The top left has the mark for in cube or ruled out, the top right the info button, and the bottom middle the copy controls. The free place is **directly under the info button**. The bottom right looks free too, but on a phone it is too close to the copy controls, which have larger buttons there.

- PC: an empty star appears when you point at the card, like the info button. A filled star always shows.
- Phone: the star always shows, faint when empty, because there is no pointing.
- It is a separate button, so clicking it does not add the card or rule it out. A filled star stays bright on a ruled-out card.
- Size: 26 pixels like the info button, with a gap. That is above the 24 pixels that [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) asks for. On touch screens, make it about 36 pixels, as a near miss adds the card to the cube.

**Screen readers and keyboard.** The button is named "Favorite The Armorer" and has `aria-pressed`. The name stays the same when it is on, as the [W3C's button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/) advises. It is a real button, so Tab reaches it, Enter and Space press it, and it becomes visible when focused. The cost is one more Tab stop per card. A shortcut key is not needed at first.

**In the details.** A "Favorite" checkbox above "Counts as removal", for all card types, leaders and bases included.

## Finding favorites

Add a filter group **Favorites** with one button, "Only favorites", right below "Show". On the phone it is in the Filters tab. The toolbar above the cards is already full there.

- It works **together with** "Show", and does not replace it. "Show" starts at "Undecided", so the filter first gives the favorites that still need a decision in this cube. Pick "In cube" or "Ruled out" for the others.
- **Ruled out wins inside a cube.** You can like a card and still not want it in this cube. The star stays.
- **Add all** needs no change. It adds what the list shows, and skips ruled-out cards. Choose the card type "All" to add favorites of every type at once. Undo takes it back.
- The cube's own aspects and alignment still limit the list. If nothing is left, the page already says how many cards are held back, and offers to show them.
- Removing a star while the filter is on leaves the card in place until the list is made again. This is how picking works, so that no card moves under your finger.
- "Clear filters" turns it off.

## Alternatives, and why not

| Idea | Why not |
|---|---|
| Favorites in each cube | You would have to star cards again for every cube |
| In the settings document | An old tab can wipe them, as explained above |
| A new `users/{id}/settings/favorites` document | Tidier, but needs new access rules, published by hand before the page, and an extra read on each visit |
| One document per favorite | Each star would use up a write |
| Saving a star to the account at once | Uses up the daily limit that Save protects |
| A special cube called "Favorites" | Needs no code, and works today. But it shows no star in other cubes, and cannot be used as a filter |
| A plain list of ids | Cannot tell "removed" from "lost" |
| Sort by favorites | The filter does the same job more clearly. It can come later |
| Right-click or long press | Hard to discover. Right-click already opens the details |

## Files to change

| File | Change |
|---|---|
| `src/types.ts` | `favorites` in `CubeData` |
| `src/logic/merge.ts` | Check it in `clean`; add `mergeFavorites`. Keep ids that this card list does not know, so that a tab from before a new set does not drop stars |
| `src/logic/favorites.ts` (new) | `isFavorite`, `withFavorite`, and the list of cards with a star on |
| `src/logic/cloud.ts` | The `favorites` document in `newPoint`, `receive`, `changesTo` and `saved` |
| `src/state/cloud.ts` | `getPoint` reads the account again if its copy is from before favorites |
| `src/state/store.ts` | `setFavorite`, like `setRemoval`; carry the field in `load`, `sharedData`, `showCubes`, `undo` and `resetCubes` |
| `src/logic/filters.ts`, `src/components/filters/pick-groups.ts` | The new filter group |
| `src/hooks/useCardList.ts`, `src/components/cube/useCubeCards.ts` | Pass the favorites on to the filters |
| `src/components/cards/FavoriteButton.tsx` (new), `Tile.tsx`, `CardGrid.tsx`, `src/style.css` | The star on a card |
| `src/components/dialogs/CardDetails.tsx` | The checkbox |
| `src/components/dialogs/account/WhatIsStored.tsx`, `docs/accounts.md`, `README.md` | Say that favorites are stored |

## What must not break

- **Share links:** no change. Favorites are private and are never put in a link or a cube export.
- **Saved cubes:** cubes, their ids and both storage keys stay as they are. The new field is optional when reading.
- **Access rules:** no change and nothing to publish. The new document follows the existing rules for cubes.
- **Removal choices:** their document and format stay the same, so old tabs keep working.
- **Card ids:** favorites store them as cubes do.
- **Saving:** nothing goes to the account until Save is pressed (or on signing in the first time or signing out, as now).

## Steps

Each can be published alone.

1. **Save favorites, with the checkbox in the details.** Browser, merging, home server, account and Undo together. Do not publish it without the account part: signing out would erase stars that were never saved.
2. **The filter.** From here on the feature is useful, so steps 1 and 2 are best published close together.
3. **The star on the card**, for PC and phone. Try it on a real phone, in a cube that is not singleton, and with leaders.
4. Later, if people ask for it: a sort order, or a shortcut key.

## Tests worth having

- Stars added on two devices are both kept, and a star removed on one is removed on the other.
- A copy without favorites never removes anyone's stars.
- Signing in adds the stars in this browser to those in the account.
- A browser where an old tab had already seen the favorites document still gets its contents, and saving a new star there keeps the others.
- Saving a cube or a removal choice leaves the favorites document alone, and the other way around.
- Undo takes back a star, keeps stars made elsewhere since, and leaves nothing unsaved.
- Resetting a cube keeps the stars. Signing out removes them from the browser.
- The filter works together with "Show", and "Add all" skips a ruled-out favorite.
- A share link does not contain favorites.
- In `test/rules`: a person can save their favorites document, and nobody else can read it.

The stand-in account in `test/cloud.test.ts` treats every document but the settings as a cube. It must learn to skip `favorites`.

## Open questions for the owner

1. Should the empty star always show on phone cards? The plan says yes. The other choice is to show only filled stars, and star cards from the details, which is calmer but takes more taps.
2. Is it fine that saving a star also hides the open cube's ruled-out cards, as Save does now?
3. Should "Only favorites" leave "Show" at "Undecided", or also show favorites that are already in the cube? The plan leaves it alone.
4. Is one list enough? Several named lists, such as "Pauper cube ideas", would need a different data shape, so it is better to know now.
