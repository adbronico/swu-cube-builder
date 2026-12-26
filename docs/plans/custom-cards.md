# Plan: custom cards

Status: researched on 25 December 2026, and updated on 26 December for shared cubes and synergy groups. Nothing is
built. Limits and prices were looked up on that day.

Each part starts in plain words. The **Technical details** under it are for whoever builds it, and can be skipped.

## In short

**The idea:** make your own cards and use them in a cube next to the official ones.

**The recommendation:** start with cards you fill in on a form, which the page draws as text. Pictures can come later,
and only you would see them.

|                  |                                                        |
| ---------------- | ------------------------------------------------------ |
| Size             | Medium for text cards, and another medium for pictures |
| Running cost     | None, within Firebase's free plan                      |
| Needs an account | No for text cards, yes for pictures                    |

## Part 1: making a card

You press **New custom card** and fill in a form: name, type, cost, power, HP, aspects, traits, rules text and so on. A
preview next to it shows the card while you type.

The new card goes straight into your cube and behaves like any other. It counts towards your targets and charts, and
search and filters find it. You can change or delete it later, and Undo works.

**Why not simply upload a picture?** The page cannot read a picture. It would not know the card's cost or aspects, so it
could not count it or filter it. The form is needed either way.

### Technical details

| Field             | Needed                | Notes                                                                                 |
| ----------------- | --------------------- | ------------------------------------------------------------------------------------- |
| Title, subtitle   | Only the title        | Up to 60 characters each. The longest official one has 33                             |
| Type              | Yes                   | Leader, base, unit, event or upgrade. It decides which other fields show              |
| Cost              | Yes, except for bases | 0 to 99                                                                               |
| Power and HP      | By type               | Units and leaders have both, bases only HP, upgrades what they add                    |
| Arena             | Units and leaders     | Ground or space                                                                       |
| Aspects           | No                    | A primary one can be picked twice                                                     |
| Rarity            | Yes                   | Starts at Common. A base that is not common counts as a rare base                     |
| Unique, traits    | No                    | Up to 8 traits                                                                        |
| Rules text        | No                    | Up to 500 characters of plain text. Leaders have a second one for their deployed side |
| Counts as removal | No                    | Main deck cards only. Starts at the page's own estimate                               |

- Keywords are not asked for, because the page can look for them in the rules text. On the 2,547 official cards that
  gives exactly the listed keywords for 2,453. The rest get one or more too many, and none too few.
- The form is a new `src/components/dialogs/CustomCardDialog.tsx`. It loads when first opened, inside an
  `ErrorBoundary`. The preview is the existing `TextCard`, which already draws official cards whose picture does not
  load.
- `CardDetails.tsx` gets buttons to edit, delete and copy to another cube. `CardFacts.tsx`, which shows what is printed
  on a card, stays without them, because the page for a shared cube uses it too. It must also cope with a card that
  another device deleted while it was open.
- A new card goes into the cube at once, because the list only shows undecided cards at first and the card could seem
  lost.
- Changes go through `editCube` and `editCubeById`, so Undo and saving need no extra code.

## Part 2: where your cards live

A custom card belongs to the cube you made it in. If you want it in a second cube, you copy it there.

That sounds like a limit, but it has a big advantage: the card goes wherever the cube goes. Your other devices, share
links and backups all have it, and there is nothing extra to manage. With one library for all cubes, changing a card
would quietly change your older cubes too.

### Technical details

`Cube` in `src/types.ts` gets one new field, `custom`:

```json
{
  "cards": ["vanquish", "custom:mjk2x9a1b7c3de"],
  "custom": {
    "custom:mjk2x9a1b7c3de": {
      "title": "Hondo Ohnaka",
      "subtitle": "Open for Business",
      "type": "unit",
      "arena": "ground",
      "cost": 4,
      "power": 3,
      "hp": 5,
      "aspects": ["cunning"],
      "traits": ["underworld"],
      "rarity": "rare",
      "unique": true,
      "text": "Raid 1",
      "backText": "",
      "removal": false
    }
  }
}
```

- Older cubes get the standard value `{}` from `cleanCube`.
- Being in `custom` means the card exists. Being in `cards` means it is in the cube. So a custom card can also be
  undecided or ruled out.
- **Ids** are `custom:` plus `newId()`. No official id contains a colon, which was checked on all of them. `clean` only
  accepts ids of exactly this shape, so a made-up link cannot replace an official card.
- Two devices' changes are combined card by card with the existing `mergeKeys`. If both change the same card, one whole
  version wins.
- `cards` and `byId` stay fixed, for official cards. Two new functions also look in a cube: `cardIn(cube, id)` and
  `cardsIn(cube)`. Every place that uses `cardsOf` or `byId` for a cube's cards must use these. Synergy groups keep
  using the official cards only, because everyone shares them and a custom card belongs to one cube.
- When cubes are combined (`addDeck`), an identical card is reused, and a different one with the same id gets a new id.
- Removal is stored on the card, because the shared `removal` list drops ids that are not official.

## Part 3: sharing and exporting

- **Share links that follow your cube**, which you get when you are signed in, include all custom cards that are in the
  cube. Nothing goes in the link itself, so it stays short.
- **Share links without an account** hold the cards themselves. About 40 to 50 fit in one link. Beyond that, the page
  suggests a backup file, as it does today for very large cubes.
- **Backup files** include them completely.
- **The spreadsheet** has a row for each.
- **The plain card list** has only their names, so it cannot bring them back. The export window should say so.

Someone who opens your link sees your text cards exactly as you do.

### Technical details

- Links that hold the cube get a new letter `x`, with the custom cards that are in the cube. `c` and `m` name them as
  numbers in a set called `CUSTOM`. The existing letters and packing do not change.
- An older page ignores `x` and says how many cards it is missing. Only a link with nothing but custom cards fails
  there.
- A typical card adds 350 to 400 characters. The page's own limit is 20,000, but Discord's is 2,000, so already four or
  five cards can be too much for one message there.
- Reading a backup must read `custom` before it looks up the ids.
- In the spreadsheet, text that starts with `=`, `+`, `-` or `@` must be made harmless, because a spreadsheet program
  could run it as a formula.
- The page for a [shared cube](shared-cube-view.md) finds cards with `cardsOf` and `byId` today. `groupsOf` in
  `logic/card-groups.ts` and `fromSharedData` in `logic/live-links.ts` must look in the cube too. So must
  `SharedCardDetails.tsx`, which only gets a card's id now and needs the cube with it.
- `forOthers` in `logic/live-links.ts` copies every field it does not know, so it must leave out custom cards that are
  not in the cube. They are the author's own business, like ruled-out cards.

## Part 4: the main risk, old pages

A page that someone left open since before this feature does not know what a custom card is. If they change that cube
there and save, **the custom cards in it are lost**.

The fix is patience: first release a version that understands custom cards but cannot make them yet. A few weeks later,
when hardly anyone still has an older page open, add the form.

### Technical details

- `clean` only keeps fields it knows, so an old page drops `custom`.
- New pages always write the field, even when it is empty. If a document has no such field, an old page wrote it, and
  `receive` in `cloud.ts` keeps the cards this browser knew. That only helps on a device that still has them.
- An old tab can also overwrite a new tab's storage in the same browser. Only waiting helps there.
- If an old page saves a cube that is shared, the copy that others see loses its custom cards too.

## Part 5: pictures, later

If you want pictures, the page can shrink them and keep them in your account. **Only you would see them.** Others see
the text card.

That is on purpose. Once strangers can see uploaded pictures, you are publishing them: film stills, other people's art,
or worse. Shared cubes have a link to report a problem, but you would be the one looking at pictures and removing them.

There is room for roughly 20,000 pictures from all users together before the free plan is full.

### Technical details

| Place                         | Limits and price                                                                                                                                                                                                   | Verdict                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| A Firestore document          | [1 GiB stored, 50,000 reads and 20,000 writes a day, 1 MiB per document](https://firebase.google.com/docs/firestore/quotas)                                                                                        | **Best fit.** No new service and no payment card                                         |
| Only in the browser           | Free. Not on other devices, and [Safari can delete it](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)                                                          | Only as a cache                                                                          |
| Firebase Storage              | [Needs the paid plan](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024), and [spend caps do not cover it](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills) | Abuse could cost you money                                                               |
| Cloudflare R2                 | [10 GB free](https://developers.cloudflare.com/r2/pricing/), but [needs a subscription](https://developers.cloudflare.com/r2/get-started/) and a small server program                                              | Only at a much larger size                                                               |
| Supabase                      | [1 GB of files free](https://supabase.com/pricing)                                                                                                                                                                 | A second account system for no more room                                                 |
| Cloudinary                    | [25 credits a month free](https://cloudinary.com/pricing)                                                                                                                                                          | One more company, and it needs a server                                                  |
| Imgur                         | [Its terms](https://imgur.com/tos) forbid it                                                                                                                                                                       | No                                                                                       |
| A link to a picture elsewhere | Free                                                                                                                                                                                                               | No. A stranger's server would see who opens a cube, and the picture can be swapped later |

- The browser shrinks a picture to at most 400 x 559 and 100 KB as JPEG. Drawing it again also removes hidden data, such
  as where a photo was taken.
- Each goes in `users/{account id}/pictures/{picture id}`, and the card holds only that id. A picture never changes. A
  new one gets a new id, so a browser can keep it for good.
- New access rules: only the owner reads or writes, only the expected fields, and at most 100 KB.
- Rules cannot count pictures per person. The page can stop at 200, but a script could ignore that and fill the free
  space. Then saving stops for everyone, but there is no bill.
- The security policy needs `blob:` under `img-src`, and no new address.
- `deleteAccount` must delete pictures too. Pictures of deleted cards are best cleaned up during the next Save, so that
  Undo still works.

## Worth adding while we are at it

These were not in the original idea. "Now" means it costs little if it is built together with the form.

| Idea                                        | Why                                                                                                                                             | Extra work                                   | Suggestion                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------ |
| **Print your cards**                        | A custom card only exists on the page, so you cannot draft with it. A sheet of cards at real size, ready to cut and sleeve, makes them playable | Small to medium                              | Now. Without it, custom cards stay an idea on a screen |
| **Start from an official card**             | Copy a card and change one number. Handy for toning down a card that is too strong in your cube                                                 | Small                                        | Now                                                    |
| **Stand-in for a card that is not out yet** | Type in a previewed card, and swap in the real one later with one button. The swap keeps how many you have                                      | Small for the swap. The rest works by itself | Next                                                   |
| **Add many at once**                        | Paste rows from a spreadsheet instead of filling in 40 forms                                                                                    | Medium                                       | Next                                                   |
| **"Made by" and a design note**             | Credit, and a reminder of why the card exists                                                                                                   | Very small                                   | Now                                                    |
| **Balance hint**                            | Shows official cards with the same cost and type next to the form, so you can compare power and HP                                              | Small                                        | Next                                                   |
| **Custom tokens**                           | Cards that create your own tokens need something to print                                                                                       | Small, once printing exists                  | Later                                                  |

### Technical details

- **Printing:** a page of text cards at 63 x 88 mm, nine to a sheet, with print styles in `src/style.css` and
  `window.print()`. No library is needed. Text cards are dark on screen, so printing needs a light version. Only custom
  cards are printed, never official art. Leaders need both sides. A long rules text must shrink to fit, and the size
  must be checked with a ruler on real paper.
- **Start from an official card:** a button in `CardDetails.tsx` that opens the form filled in. The label **Custom**
  stays, so that nobody takes it for the real card.
- **Swap in the real card:** replaces the id in `cards` and `copies`, and removes the entry from `custom`.
- **Add many:** `readList` in `logic/lists.ts` reads names today. It would need to read the columns of the page's own
  spreadsheet export.
- **Made by, design note:** two more text fields. They make links longer, so leave the note out of links.

## Limits and good manners

- **100 custom cards per cube**, and a greatest length for each field.
- Custom cards look different from official ones: a text card with a small **Custom** label. The page should not offer
  the official card frames.
- No policy on fan-made cards was found from Fantasy Flight Games, the publisher of Star Wars: Unlimited. The game's
  site only has general [terms of use](https://www.starwarsunlimited.com/terms-of-use), which reserve its artwork and
  logos. This is not legal advice.

### Technical details

- All custom cards of a cube together may have 80,000 characters. The access rules allow 300,000 per cube. Every
  official card with copies takes about 133,000, and notes up to 60,000. The total is checked when a card is added,
  changed or imported.
- A browser gives a site
  [5 MiB of this kind of storage](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).
  Twenty custom cards take about 12,000 characters.
- React shows card text as plain text, so it cannot contain working HTML or links.

## What must keep working

- Share links, saved cubes and official card ids. A cube without custom cards gives exactly the same link as before.
- Access rules and the security policy. Text cards do not change them. Pictures add a separate part and loosen nothing.
- Saving to an account only happens when you press Save.
- The page stays light. No new library.

## Build order

1. **Tell people to reload** (small). A notice on pages that are out of date. See [favorite cards](favorite-cards.md),
   which needs it too.
2. **Understand custom cards** (medium). Nothing new is visible yet. Then wait a few weeks.
3. **Make them** (medium). The form, starting from an official card, editing, deleting, links and exports. Links are in
   this step so that a shared cube is never quietly incomplete.
4. **Print them** (small to medium).
5. **Find and move them** (small). A **Custom** button among the sets, and copying to another cube.
6. **Private pictures** (medium). Only if wanted. The new access rules go live before the page that uses them.

### Technical details

| File                                                                       | Change                                                                                              |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `src/logic/custom-cards.ts` (new)                                          | Checking a card, its id and limits, turning it into a `Card`, and adding, changing and deleting one |
| `src/logic/cards.ts`                                                       | `describe` is shared, and the `CUSTOM` set sorts last                                               |
| `src/logic/merge.ts`, `cloud.ts`                                           | The new field, and the guard against older pages                                                    |
| `src/logic/cube.ts`, `filters.ts`, `card-list.ts`                          | Use the cube's own cards too                                                                        |
| `src/logic/share.ts`, `lists.ts`                                           | Links, imports and exports                                                                          |
| `src/logic/card-groups.ts`, `live-links.ts`, `src/components/shared-cube/` | The page for a shared cube, and the copies behind links that follow a cube                          |
| `src/components/cube/`, `filters/`                                         | The buttons, and the counts that call `cardsOf`                                                     |

Tests worth having:

- An old cube, link and backup still open, and a cube without custom cards gives the same link as before.
- A custom card survives both kinds of share link, a backup, and a trip through an account.
- A shared copy does not contain custom cards that are not in the cube.
- Two devices that each add or change a card keep both changes.
- A cube saved by an older page does not delete the custom cards this browser knows.
- Undo takes back making, changing and deleting a card, and only that.
- A made-up link cannot replace an official card, use a wrong type, or go past the limits.
- No official card id contains a colon, and no set is called `CUSTOM`.
- The largest cube allowed is still under the 300,000 characters of the access rules.
- For pictures, in `test/rules`: nobody reaches someone else's, and one that is too large is refused.

## Questions for you

1. Are text cards useful to you without pictures at first?
2. Is it fine that a card belongs to one cube and can be copied to others?
3. Would you print your custom cards? _I suggest building that early, because it makes them playable._
4. If pictures come later, is it right that only their owner sees them?
5. Are 100 custom cards per cube enough?
6. Can step 2 go out a few weeks before step 3?
