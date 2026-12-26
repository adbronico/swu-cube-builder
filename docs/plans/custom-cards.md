# Plan: custom cards

Status: a plan. Nothing here is built. Limits and prices were looked up on 2026-12-25.

## What it does for you

You make a card of your own by filling in a form: name, type, cost, aspects, rules text and so on. The page draws it as
a text card, the same way it already draws an official card whose picture does not load.

The card then works like any other. It is counted in the targets, the cost curve and the aspect table. Filters and
search find it. It comes along to your other devices, into share links, and into backups.

A custom card belongs to one cube. To use it in a second cube, you copy it there.

## Recommendation

1. **Text cards first, without pictures.** The filters, counts and targets need the facts about a card, and a picture
   does not give them. So the form is needed either way, and it is useful alone.
2. **Keep the cards inside the cube.** They then travel wherever the cube goes. No new database documents or access
   rules are needed, and deleting an account already deletes them.
3. **Pictures later, only if people ask, and only for their owner.** Shrink them in the browser and store them in
   Firestore, one small document each. Showing them to others is a separate decision, because the owner of the site
   would then be publishing strangers' pictures.

Size: **medium** for text cards, and another **medium** for private pictures. Running cost: **none** for both, as long
as they stay within the free plan.

### Why not another way to keep the cards

| Alternative | Why not |
|---|---|
| A library for each person, shared by all their cubes | A share link, a backup or a viewer would still need a copy of each card. It also needs its own merging, access rules and deleting. Editing a card would change old cubes without asking |
| Only a picture, with no facts | The card could not be filtered or counted, and would have no name for screen readers |
| Cards added to `data/` | Those files are written by a script, are the same for everyone, and are public in the repo |

## The form

| Field | Needed | Notes |
|---|---|---|
| Title, subtitle | Only the title | Up to 60 characters each. The longest official one has 33 |
| Type | Yes | Leader, base, unit, event or upgrade. It decides which other fields are shown |
| Cost | Yes, except for bases | 0 to 99 |
| Power and HP | By type | Units and leaders have both, bases only HP, upgrades what they add |
| Arena | Units and leaders | Ground or space |
| Aspects | No | The six aspects. A primary one can be picked twice |
| Rarity | Yes | Starts at Common. For a base it matters: common ones are in the shared pool, and others count as rare bases |
| Unique, traits | No | Up to 8 traits, separated by commas |
| Rules text | No | Up to 500 characters of plain text. Leaders have a second one for their deployed side |
| Counts as removal | No | Main deck cards only. Starts at the page's own estimate |

Keywords are not asked for. The page can look for the known ones in the rules text. Tried on the 2,547 official cards,
that gives exactly the listed keywords for 2,453 of them. The rest get one or more too many, and none too few.
A preview beside the form shows the text card while you type.

## How it would work

### The data

`Cube` in `src/types.ts` gets one new field, `custom`. It holds the cards by id:

```json
{
  "cards": ["vanquish", "custom:mjk2x9a1b7c3de"],
  "custom": {
    "custom:mjk2x9a1b7c3de": {
      "title": "Hondo Ohnaka", "subtitle": "Open for Business", "type": "unit", "arena": "ground",
      "cost": 4, "power": 3, "hp": 5, "aspects": ["cunning"], "traits": ["underworld"],
      "rarity": "rare", "unique": true, "text": "Raid 1", "backText": "", "removal": false
    }
  }
}
```

- Older cubes have no such field. `cleanCube` gives them the standard value, `{}`.
- Being in `custom` means the card exists. Being in `cards` means it is in the cube. So a custom card can also be
  undecided or ruled out.
- Holding them by id lets the existing `mergeKeys` combine two devices' changes card by card. If both change the same
  card, one version of the whole card wins, as with other settings.
- Removal is stored on the card. The shared `removal` list drops ids that are not official.

### Ids that never clash

An id is `custom:` plus the result of `newId()`. Official ids only use small letters, digits, `-` and `#`. This was
checked on all of them. The colon can therefore never appear in one. A test should guard this whenever `data/` changes.

`clean` only accepts ids of exactly this shape. A made-up link can then not replace an official card.

Two cubes can hold the same id with different text, for example after copying a cube and editing the copy. When cubes
are combined (`addDeck`), an identical card is reused and a different one gets a new id.

### Finding a card

Today `cards` and `byId` are fixed when the page loads. They stay that way, for official cards. Two new functions also
look in a cube: `cardIn(cube, id)` gives one card, and `cardsIn(cube)` all cards that can be picked for this cube.

A custom card goes through the same `describe` function as an official one, which works out its row, column and search
text. It gets a made-up printing with the set code `CUSTOM` and no picture. That set sorts last.

### Files

| File | Change |
|---|---|
| `src/types.ts` | `CustomCard`, and `custom` in `Cube` |
| `src/logic/custom-cards.ts` (new) | Checking a card, its id and limits, turning it into a `Card`, and adding, changing and deleting one |
| `src/logic/cards.ts` | `describe` is shared, and the `CUSTOM` set gets a place in the order |
| `src/logic/merge.ts` | `freshCube`, `cleanCube` and `mergeCube` |
| `src/logic/cloud.ts` | The guard against older pages, described below |
| `src/logic/cube.ts` | `deckOf` and `addDeck` use the cube's own cards too |
| `src/logic/filters.ts`, `card-list.ts` | Look through `cardsIn(cube)`. Make the list again when a custom card changes |
| `src/logic/share.ts`, `lists.ts` | Links, imports and exports |
| `src/components/dialogs/CustomCardDialog.tsx` (new) | The form and its preview |
| `src/components/dialogs/CardDetails.tsx` | Buttons to edit, delete, and copy to another cube. It must also cope with a card that another device deleted while it was open: it now counts on finding the card |
| `src/components/cube/` | A **New custom card** button, and the counts that call `cardsOf` |
| `src/components/filters/` | A **Custom** set button if the cube has any. Trait and keyword lists that include theirs |

A new card goes straight into the cube, with a message that offers Undo. The middle list only shows undecided cards at
first, so without this the new card could seem lost.

Changes go through `editCube` and `editCubeById`, so Undo and saving work without extra code.

## How custom cards travel

**Between devices.** They are part of the cube's document. Nothing new is needed.

**In share links.** The packing cannot hold them, as it only stores card numbers per set. Two additions solve it, and
neither changes what is there:

- A new letter `x` holds the list of custom cards that are in the cube, with short field names.
- `c` and `m` name them like any other card, as numbers in a set called `CUSTOM`. Number 1 is the first card in `x`.

An older page ignores `x`, does not know the set `CUSTOM`, and says how many cards it is missing. The other cards still
open. Only a link with nothing but custom cards fails there, as "incomplete or damaged".

A typical custom card adds about 350 to 400 characters to a link. The limit is 20,000, so roughly 40 to 50 fit. After
that, the page already suggests a JSON backup instead. Long links can also be cut off by some chat apps.

**In exports.**

- JSON backup: complete. The import must read `custom` before it looks up the ids. An older page lists the custom ids as
  not found and imports the rest.
- Spreadsheet: a row like the others, with a code such as `CUSTOM_001`. A title that starts with `=`, `+`, `-` or `@`
  must be made harmless. A spreadsheet program could run it as a formula, and the cube may come from a stranger.
- Card list: only the names. Reading it back cannot recreate the cards, and the export window should say so.

**To someone viewing your cube.** A shared-cube page needs nothing extra if it shows the whole cube, since the cards are
in it. React shows their text as plain text, so it cannot contain working HTML or links.

## What an older page does

An open tab or a phone that has been asleep may still run the old version.

- It keeps ids it does not know. It says "1 card in this cube not found in the current card list".
- **It drops the `custom` field**, because `clean` only keeps fields it knows. If someone then edits that cube there and
  saves it, the account's copy loses the custom cards.

What helps:

1. Release the version that understands and keeps `custom` a few weeks before anyone can make a card (step 1).
2. New pages always write the field, even when it is empty. So when a document has no such field, an old page wrote it.
   `receive` in `cloud.ts` then keeps the cards this browser knew instead of deleting them.
3. That repair only works on a device that still has the cards, and the account gets them back with its next save of
   that cube. This is the reason to do step 1 early as well.

An old tab can also overwrite the storage of a new tab in the same browser. Only step 1 helps there.

## Limits

- **100 custom cards per cube**, and a greatest length for each field. `clean` enforces both.
- **80,000 characters for all custom cards of a cube together.** The access rules allow 300,000 per cube. Every official
  card with copies takes about 133,000, and notes up to 60,000 once written as JSON. The total is checked when a card is
  added, edited or imported, with a clear message.
- A browser gives a site [5 MiB of this kind of storage](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria),
  and a cube can be in it up to three times. Twenty custom cards take about 12,000 characters, which is far from that.

## Where pictures could go

Official pictures on this page are about 400 x 559 pixels. One that was checked is 39 KB. The sums below use 50 KB.

| Place | Limits and price | Verdict |
|---|---|---|
| Only in the browser (IndexedDB) | Free, with plenty of room. Not on other devices. [Safari can delete it](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) after seven days of browser use without a visit | Good as a cache, not as the only copy |
| In a Firestore document | Free plan: [1 GiB stored, 50,000 reads and 20,000 writes a day, 10 GiB sent a month, 1 MiB per document](https://firebase.google.com/docs/firestore/quotas) | **Best fit.** Room for about 20,000 pictures from everyone together. No new service or payment card |
| Firebase Storage | [Needs the paid Blaze plan](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024). [5 GB stays free in three US regions](https://firebase.google.com/pricing), then you pay for use | Made for files, but needs a payment card. [Spend caps do not cover Storage or Firestore](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills), so abuse could cost money |
| Cloudflare R2 | [10 GB free, no charge for sending](https://developers.cloudflare.com/r2/pricing/), then $0.0185 per GB a month from 2027. [Needs a subscription](https://developers.cloudflare.com/r2/get-started/), and [your own domain](https://developers.cloudflare.com/r2/buckets/public-buckets/) for real use | Cheapest at a large size. But a small server program must check who uploads, which the site does not have today |
| Supabase | [1 GB of files and 5 GB sent a month free](https://supabase.com/pricing), then from $25 a month | A second account system beside Firebase, for no more room |
| Cloudinary | [25 credits a month free, no payment card](https://cloudinary.com/pricing). A credit is about 1 GB stored or sent | Works, but is one more company that gets people's pictures, and signed uploads need a server |
| Imgur | [Its terms](https://imgur.com/tos) forbid using it for a website's content | No |
| A link to a picture elsewhere | Free | No, see below |

**Why not links to pictures elsewhere.** The security policy only allows pictures from this site and the publisher. To
allow any address, it would have to allow all of them. Whoever opens a shared cube would then contact a server chosen by
a stranger, which learns their internet address and when they looked. The picture can also vanish, or be swapped for
another one later.

### How private pictures would work

- The browser shrinks the picture to at most 400 x 559 and saves it as JPEG, trying lower quality until it is under
  100 KB. [Not every browser can write WebP](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob).
  Drawing it again also removes hidden data, such as where a photo was taken.
- Each goes in `users/{account id}/pictures/{picture id}`, as bytes. The card only holds the picture's id. The cube's
  document stays small, and text changes do not send the picture again.
- A picture never changes. A new one gets a new id, so a browser can cache it forever and read it once per device.
- New access rules: only the owner reads or writes, only the expected fields, at most 100 KB, and no changing.
- Rules cannot count documents, so they cannot limit how many pictures one person has. The page can limit it, for
  example to 200, but a program could ignore that and fill the free gigabyte. App Check, already listed in
  `docs/accounts.md`, makes that harder. On the free plan the worst case is that saving stops, not a bill.
- The rules cannot tell whether the bytes are really a picture. That is safe enough while only the owner sees them.
- The security policy needs `blob:` under `img-src`, and no new address.
- Without an account, and in links, backups and for other people, the card is a text card.
- `deleteAccount` must delete the pictures too. Deleting a cube or card must delete them only when no other cube uses
  them, and not while Undo can still bring them back. The simplest way is to clean up during the next Save.

## Copyright and unsuitable content

This is not legal advice.

- Text typed by a person can still be offensive. In a link it reaches only those who get the link, as cube names and
  descriptions already do.
- Text and pictures that everyone can open on a public page are different. The site then needs at least a way to report
  a cube, a way for the owner to take it down, and a short set of rules. That belongs to the plan for shared cubes.
- Most pictures people would upload belong to someone else, such as film stills or fan art. Keeping pictures private
  avoids publishing them.
- No policy on fan-made cards was found from Fantasy Flight Games, the publisher of Star Wars: Unlimited. The game's site only
  has general [terms of use](https://www.starwarsunlimited.com/terms-of-use), which reserve its artwork and logos.
- Custom cards should look different from official ones. The text card with a small **Custom** label does that. Do not
  offer the official card frames.

## What must not break

- **Share links.** No existing letter or packing changes. A cube without custom cards gives the same link as before.
- **Saved data and card ids.** Storage keys, existing fields and `data/` stay. The new field has a standard value.
- **Access rules and security policy.** Not changed for text cards. Pictures add a separate part, and loosen nothing.
- **Saving to an account** still only happens when someone presses Save.
- **A light page.** No new library. The form can load when it is first opened, inside an `ErrorBoundary`.

## Steps

Each can be shipped alone.

1. **Understand and keep them.** Types, `clean`, merging, the guard in `cloud.ts`, finding cards, and reading links and
   backups that have them. Nothing new is visible. Then wait a few weeks. *(medium)*
2. **Make them.** The form, editing, deleting, the **Custom** label, and writing them to links and exports. Links are
   in this step, so that a shared cube is never quietly incomplete. *(medium)*
3. **Find them.** The **Custom** set button, and their traits and keywords in the lists. *(small)*
4. **Copy to another cube.** *(small)*
5. **Private pictures**, if wanted. Test and publish the new access rules before the page that uses them. *(medium)*

## Tests worth having

- An old cube, link and backup still open, and a cube without custom cards gives the same link as before.
- A custom card survives a share link, a backup, and a trip through an account.
- Two devices that each add or edit a card keep both changes.
- A cube saved by an older page does not delete the custom cards this browser knows.
- Undo takes back making, changing and deleting a card, and only that.
- A made-up link cannot replace an official card, use a wrong type, or go past the limits.
- Combining two cubes keeps both cards when they share an id but differ.
- No official card id contains a colon, and no set is called `CUSTOM`.
- The largest cube allowed is still under the 300,000 characters of the access rules.
- For pictures, in `test/rules`: nobody reaches someone else's, and one that is too large is refused.

## Open questions for the owner

1. Is a card per cube fine, with **Copy to another cube**, or do you expect one library for all cubes?
2. Is the first version useful to you without pictures?
3. If pictures come later, is it right that only their owner sees them? Showing them to others means handling reports.
4. Is 100 custom cards per cube enough? Someone may want a cube of only custom cards, and its link would be too long.
5. Can step 1 go out a few weeks before step 2, so that older open pages do not lose cards?
