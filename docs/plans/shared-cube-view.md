# Plan: viewing a shared cube

Status: researched on 25 December 2026, nothing built.

## What it does

Someone opens your share link and sees your cube: its name, description, counts, and every card as a picture. Nothing is added to their own cubes. They can press **Add a copy** if they want one, or **My cubes** to go to their own.

Today the same link only opens a small window that offers to add a copy.

## Recommendation

**Use the share links that exist, and show the cube when one is opened.** No server, no account, no running cost and no change to the access rules. Every link that people have already shared gets the new view too.

A **published cube** with a short link can come later, as an extra. It is the only way to have a link that follows later changes, or that can be taken back.

### The two ways compared

| | The link holds the cube (first) | Published cube in Firestore (maybe later) |
|---|---|---|
| Later changes | Not shown. It is a frozen copy | Shown after the author publishes again |
| Who can share | Everyone | Only people who are signed in |
| Taking it back | Not possible. Whoever has the link has the cube | Delete it, and the link stops working. Copies people made stay |
| Link length | About 800 to 3,200 characters | Under 100 |
| Privacy | The cube is not sent to any server by opening the link | Stored on Google's servers. Anyone with the link can read it |
| Abuse | Little: nothing is stored on this site | Strangers can use up the free limits. People can publish rude text |
| Access rules | No change | New rules for a new, public place |
| Effort | Medium | Large |
| Cost | None | None within the free plan, but it shares the daily limits with accounts |

Opening a link does not send the cube anywhere, because browsers [do not send the part after `#`](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment). The chat app that carries the link does see all of it.

### Other ideas, and why not

- **Add the shared cube to the viewer's cubes, marked as "not mine".** It would be saved, synced and undone with the rest, and every one of those would need an exception. That is where bugs would come from.
- **A larger version of today's window.** Quick, but a window over someone's own cubes is a poor place for 500 pictures.
- **A separate page (`view.html`).** Old links point to the main page, so that page must handle them anyway.

## What the link leaves out today

| Part of the cube | In the link? |
|---|---|
| Name, description, targets, alignment, aspects, themes, rare base and leader settings | Yes |
| Copies of each card | Yes, unless the cube is singleton |
| Notes | No |
| Ruled-out cards | No, on purpose. They are the author's own business |
| Corrections to which cards count as removal | No. They belong to a person, not to a cube |
| Cards newer than the viewer's version of the page | They are counted as "not in this card list" |

I measured the part after `#` with random cubes and a short name:

| Cube | Singleton | 1 to 4 copies of each |
|---|---|---|
| 90 cards | 761 characters | 2,322 |
| 540 cards | 844 | 2,990 |
| All 2,547 cards | 857 | 3,168 |

A full description of 500 plain letters adds about 700. The page refuses more than 20,000. An ordinary cube is far below that. Only an extreme one goes over: a cube of all cards with counts from 1 to 30 has 22,040. It gets the message to use Export, as it does now.

**The limit people will meet is in Discord:** a message has at most [2,000 characters without Nitro](https://support.discord.com/hc/en-us/articles/33694251638295-Discord-Account-Caps-Server-Caps-and-More). A singleton cube fits. A cube with many different copy counts may not.

**Notes** can have 30,000 characters. In today's format, 1,000 characters of notes would add about 1,400 to the link, and 3,000 about 4,100. So they only fit in some links. They were also never shared before, so they must not slip in without the author knowing. Step 4 makes them a choice.

## What the viewer sees

From top to bottom, on both layouts:

1. A bar with **My cubes**, **Add a copy** and **Copy link**.
2. The name, the description, and a line such as "540 cards · 1 of each". If cards are unknown: "3 more are not in this card list."
3. The notes, folded shut, if the link has any (step 4).
4. The cards as pictures, in the groups the cube pane already uses: leaders, common bases, rare bases, ground units, space units, events, upgrades. Each group has its count. Inside it, the cards are split by cost, each with its count.

A card with several copies has a badge such as "×3". Pressing a card opens its details without the editing buttons: no "Add to cube", "Rule out" or "Counts as removal". Those would change the viewer's own cube.

- **PC:** the full width of the window, with as many cards in a row as fit. Leaders and bases get wider tiles.
- **Phone:** three upright cards in a row, or two leaders or bases. Links to each group at the top save a lot of scrolling. The bar stays at the top. The three tabs are not shown, because there is nothing to filter or edit.

**Pictures must load only when they come near the screen.** Three that I checked were 31 to 40 KB, so 540 of them are roughly 20 MB. The browser does this by itself with [`loading="lazy"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img). They come from the publisher's site, which the security policy already allows.

## The address, reloading and the Back button

Now the page removes the `#` part at once. The view should **leave it in the address** instead. Then:

- **Reloading** shows the same cube.
- **Passing it on** works by copying the address, or with **Copy link**. That gives the link as it was opened, so cards this page does not know are not lost.
- **My cubes** and **Add a copy** go to the address without the `#` part, as a new step in the browser's history. **Back** then returns to the shared cube, and a reload of the builder does not open it again.
- **Pasting a link** into a tab that is already open shows the view, as `hashchange` does now. Back leaves it again.

A damaged link gives today's message, opens the builder, and is removed from the address.

## How it works

### Keeping it apart from the viewer's cubes

The store in `state/store.ts` only ever holds the viewer's own cubes. **The shared cube never goes into it.** It is worked out from the address and passed to the view as an input. So saving, syncing, Undo and the account cannot see it. Only **Add a copy** calls `addCube`.

Three things need care:

- **Undo by key.** `useUndoKey` runs in `App`. It must move to the builder, or Ctrl+Z would undo something in the viewer's own cube while they cannot see it. A corner message with an Undo button must be cleared too (`clearUndoToast`).
- **Adding twice.** Someone can add a copy, go back, and add it again. Both would have the same id, which breaks merging. So **Add a copy** must give each copy a new id (`newId()`).
- **An open window.** If someone pastes a link while writing notes, that window should stay open over the view. Today it is replaced, and the text is lost.

Syncing of the viewer's own cubes goes on in the background, as on any visit. It does not involve the shared cube.

### Which code reads the open cube from the store

| Code | What to do |
|---|---|
| `CubeCards.tsx` | Move its groups and `byCost` to `logic/`, so both use the same ones. The rest stays |
| `CardDetails.tsx` | Move the pictures and facts to a part that takes a card. The editing buttons stay behind |
| `Tile.tsx`, `CardGrid.tsx`, `Copies.tsx` | Leave them. They exist to edit. The view gets a small tile of its own |
| `useCubeCards.ts`, used by the tables and charts | Leave it. Only step 5 needs it to take a cube |
| `CardImage.tsx`, `Markdown.tsx`, `logic/cube.ts` | They already take what they need |

### Files

| File | Change |
|---|---|
| `src/logic/card-groups.ts` | New. Splits a cube into groups and costs, with counts |
| `src/state/sharing.ts` | A small store for the shared cube in the address, or none. Opening, leaving and adding it |
| `src/components/App.tsx` | Shows the view or the builder. The windows and the corner message stay here, for both |
| `src/components/Builder.tsx` | New. What `App` draws now: the three columns, tabs and Undo key |
| `src/components/shared-cube/SharedCubeView.tsx` | New. The whole view |
| `src/components/shared-cube/SharedCubeBar.tsx` | New. The three buttons |
| `src/components/shared-cube/SharedCardGroup.tsx` | New. One group, with its costs |
| `src/components/shared-cube/SharedTile.tsx` | New. One card with its badge |
| `src/components/cards/CardFacts.tsx` | New. The part of the details that both use |
| `src/components/dialogs/SharedCardDetails.tsx` | New. A card's details with only **Close** |
| `src/components/cards/CardImage.tsx` | An option to load late |
| `src/state/dialog.ts`, `Dialogs.tsx` | A new kind for those details. `sharedCube` goes away |
| `src/components/dialogs/SharedCubeDialog.tsx` | Removed. The view takes its place |
| `LinkDialog.tsx`, `sharing.ts`, `README.md` | "Whoever opens it gets their own copy" is no longer true |
| `src/style.css` | Styles for the view, on PC and phone |

An `ErrorBoundary` goes around the view, since someone else wrote its contents. Its message offers a way to the builder.

Going to the view and back makes the builder start fresh, so the filters in use are cleared. The cubes are not affected.

## Link previews in chat apps

**The same preview for every cube is possible. One per cube is not, with these links.**

A chat app fetches the address and reads tags in the page's HTML. The `#` part is not sent, so it cannot know which cube it is. GitHub Pages is [static hosting](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), so it cannot make a page for each cube either.

- **Do this:** add the [Open Graph](https://ogp.me/) tags to `src/index.html`, with a title, a sentence and a picture. The picture must be our own drawing, stored here, with no card art or logo. Its address must be written out in full.
- **For later, only with published cubes:** a small program on another service could answer with the cube's name. Cloudflare Workers allows [100,000 requests a day for free](https://developers.cloudflare.com/workers/platform/limits/). It is one more service and account to look after. I would not do it for this alone.

## What must not break

- **Old links.** `cubeFromHash` stays as it is. The letters keep their meaning, and the way cards are packed does not change.
- **Notes in a link (step 4)** get a new letter, `o`. An older copy of the page ignores it and still opens the cube.
- **Everything in a link is untrusted.** It keeps going through `clean`. Names and descriptions are shown as plain text. Notes only go through `Markdown.tsx`, which drops raw HTML and pictures.
- **Saved data, card ids, access rules and the security policy** do not change in steps 1 to 5.

## Steps

Each can be published alone.

1. **Tidy up.** Move the groups to `logic/`, split `CardFacts` out and move `App`'s contents to `Builder`. Nothing changes on screen. *Small.*
2. **The view.** Everything above except notes and previews. *Medium.*
3. **One preview for the site.** The tags and a picture. *Small.*
4. **Notes, if the author wants.** A share window with a checkbox, "Include the notes", off at first. It says so if the link gets longer than a Discord message, and refuses above 20,000. *Small.*
5. **Charts in the view.** The aspect table and cost curve. `useCubeCards` then takes a cube. *Small to medium.*
6. **Published cubes.** Only if people ask for links that update. See below. *Large.*

## If published cubes come later

- **Data:** `shared/{random id}` holds the cube as JSON, `rev` and `updated`, like a saved cube today but without the ruled-out cards. A second, private document `sharedOwners/{same id}` holds the author's account id. That keeps the account id out of what strangers can read. The link would be `#shared=` and the id.
- **Rules:** these are additions. The rules for `users/` stay word for word the same.
  - Anyone may `get` one shared cube by its id. Nobody may `list` them. Firestore [treats these separately](https://firebase.google.com/docs/firestore/security/rules-structure).
  - Only a signed-in owner may create, change or delete one, with the same checks on fields, size and `rev`.
  - An owner document can never be taken over, or someone could claim another person's cube.
  - `test/rules/rules.test.ts` needs a test for each of these. The rules are published by hand in the Firebase console.
- **Un-sharing:** a **Stop sharing** button deletes both documents. Deleting an account must do that for all of them, so `deleteAccount` has to change. `docs/accounts.md` and the "What is stored" text must say that shared cubes are public.
- **Free limits:** [50,000 reads and 20,000 writes a day, 1 GiB stored and 10 GiB sent a month](https://firebase.google.com/docs/firestore/pricing). One view is one read. A cube of 540 cards is about 14 KB, so the reads run out long before the traffic does.
- **The main risk:** strangers' views and people's accounts share those reads. One person with a script could use them all up. Then nobody could load or save to their account until the limit resets, which is [once a day](https://firebase.google.com/docs/firestore/pricing). There is no bill, because the free plan has no payment card. Cubes in the browser stay safe.
- **Making that harder:** [App Check](https://firebase.google.com/docs/app-check) refuses most programs that are not this page, but does not promise to stop them all. On the web it uses reCAPTCHA Enterprise, free for 10,000 checks a month. It would add Google's script for every viewer, and new addresses in the security policy.
- **Rude text:** it would be public under this site's address. The owner would have to remove it in the console when told.
- **A light page:** viewers should not have to load Firebase (about 67 KB compressed). One plain request to [Firestore's web address](https://firebase.google.com/docs/firestore/use-rest-api) should do, and the security policy allows it already. This needs a try first.

## Tests worth having

- Looking at a shared cube changes nothing: the viewer's cubes, Undo and what is stored stay exactly the same.
- Adding a copy twice gives two cubes with different ids.
- Every card of a cube is in exactly one group, and the counts of the groups add up to the whole cube, copies included.
- Links that people already shared keep working. This test exists. Leave it as it is.
- Step 4: notes only travel if asked for, and a link without them still opens.

To check by hand, on PC and phone: reload, Back, a pasted link, a damaged link, and a cube of 540 cards on a slow phone.

## Size and cost

Steps 1 to 3 together are **medium**. They cost **nothing to run**. The pictures come from the publisher's site, as they do now. GitHub Pages has a [soft limit of 100 GB a month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). A first visit takes about 0.3 MB from it, so that is roughly 300,000 first visits.

## Open questions for the owner

1. Is a frozen copy good enough to start with? The author has to send a new link after changes. *I suggest yes.*
2. Should old links open the view too, instead of the window that offers a copy? *I suggest yes.*
3. May authors choose to put their notes in a link? *I suggest yes, off at first.*
4. Should the viewer see the author's targets and theme words? They are in the link already. *I suggest not at first.*
5. Do you have, or want to draw, a picture for the preview? Without one, the tags still give a title and a sentence.
