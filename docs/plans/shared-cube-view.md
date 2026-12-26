# Plan: viewing a shared cube

Status: built on 26 December 2026, except charts and a preview picture. See "Decisions" at the end for what changed.

Each part starts in plain words. The **Technical details** under it are for whoever builds it, and can be skipped.

## In short

**The idea:** when you send someone your cube, they see it right away, as pictures. Nothing is added to their own cubes
unless they ask for it.

**The recommendation:** keep the share links you have today, and make them open a page to look at instead of a small
question window.

|                              |                       |
| ---------------------------- | --------------------- |
| Size                         | Medium                |
| Running cost                 | None                  |
| Works for links already sent | Yes                   |
| Needs an account             | No, for either person |

## Part 1: what the visitor sees

Today, opening a share link asks one question: do you want to add a copy of this cube? You cannot look at it first.

With this plan, the link opens a page of its own:

1. A bar at the top with **My cubes**, **Add a copy** and **Copy link**.
2. The cube's name and description, and a line such as "540 cards, 1 of each".
3. Every card as a picture, sorted the way the cube pane sorts them: leaders, bases, ground units, space units, events
   and upgrades, each split by cost, with counts.

If the cube has more than one of a card, its picture has a small mark such as "×3". Pressing a card shows it large with
its text. It has no buttons to change anything, because it is not the visitor's cube.

On a PC, the page uses the full width. On a phone, it shows three cards in a row, with links at the top to jump to each
group.

Pictures load as you scroll to them. A 540-card cube is roughly 20 MB of pictures, which is too much to load at once on
a phone.

### Technical details

- New components in `src/components/shared-cube/`: `SharedCubeView` (the page), `SharedCubeBar` (the three buttons),
  `SharedCardGroup` (one group with its costs) and `SharedTile` (one card with its count).
- `Tile`, `CardGrid` and `Copies` exist to edit a cube, so the view does not reuse them.
- The groups and `byCost` move from `CubeCards.tsx` to a new `src/logic/card-groups.ts`, so that both places sort the
  same way.
- `CardDetails.tsx` is split. The pictures and facts become `src/components/cards/CardFacts.tsx`, which takes a card. A
  new `SharedCardDetails.tsx` shows them with only a **Close** button.
- `CardImage` gets an option for
  [`loading="lazy"`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img). Three pictures that were
  checked were 31 to 40 KB each.
- An `ErrorBoundary` goes around the view, because someone else wrote its contents. Its message offers a way back to the
  builder.
- Names and descriptions are shown as plain text. The pictures come from the publisher's site, which the security policy
  already allows.

## Part 2: keeping it apart from the visitor's own cubes

Looking must be safe. The visitor's own cubes, their Undo button and their account must not notice that another cube was
opened.

So the shared cube is never put in with their cubes. The page reads it from the link, shows it, and forgets it when they
leave. Only **Add a copy** saves anything.

### Technical details

- `state/store.ts` keeps holding only the visitor's own cubes. The shared cube is worked out from the address and passed
  to the view as an input, so saving, syncing and Undo cannot reach it.
- `App.tsx` chooses between the view and the builder. What it draws now moves to a new `Builder.tsx`. The dialogs and
  the corner message stay in `App`, for both.
- `useUndoKey` moves to the builder. Otherwise Ctrl+Z would undo a change in a cube that is not on screen. The corner
  message with an Undo button must be cleared too (`clearUndoToast`).
- **Add a copy** must give every copy a new id with `newId()`. If someone adds the same cube twice, two cubes with one
  id would break merging.
- If someone pastes a link while writing notes, that window must stay open. Today it is replaced and the text is lost.
- Going to the view and back starts the builder fresh, so filters in use are cleared. Cubes are not affected.
- `useCubeCards.ts`, which the tables and charts use, can stay as it is until the view shows charts.

## Part 3: the link itself

A share link holds the whole cube. Nothing is stored on a server. That makes it free and private, and it will work as
long as the site does.

It also means the link is a snapshot. If you change your cube, you send a new link. And once sent, a link cannot be
taken back.

| In the link                           | Not in the link                            |
| ------------------------------------- | ------------------------------------------ |
| Name and description                  | Notes                                      |
| All cards, and how many of each       | Cards you ruled out                        |
| Targets, aspects, themes and settings | Your corrections to what counts as removal |

Reloading the page shows the same cube, and the Back button works as expected.

**One limit to know about:** Discord allows 2,000 characters in a message without Nitro. A singleton cube fits easily. A
cube with many different card counts may not.

### Technical details

- Today the page removes the part after `#` as soon as it opens a link. It should stay in the address. That is what
  makes reloading and passing the address on work.
- **My cubes** and **Add a copy** go to the address without that part, as a new step in the browser's history. Back then
  returns to the shared cube.
- **Copy link** gives the link as it was opened, so cards that this version of the page does not know are not lost.
- `cubeFromHash` in `logic/share.ts` does not change. The meaning of the letters and the way cards are packed must stay
  as they are.
- A damaged link shows today's message and opens the builder.
- `src/state/sharing.ts` gets a small store for the shared cube, or none. The `sharedCube` dialog and
  `SharedCubeDialog.tsx` go away. The texts in `LinkDialog.tsx`, `sharing.ts` and `README.md` that say "whoever opens it
  gets their own copy" change.

Length of the part after `#`, measured with random cubes and a short name:

| Cube            | One of each    | 1 to 4 of each |
| --------------- | -------------- | -------------- |
| 90 cards        | 761 characters | 2,322          |
| 540 cards       | 844            | 2,990          |
| All 2,547 cards | 857            | 3,168          |

The page refuses links over 20,000 characters. Discord's limit is on
[its help page](https://support.discord.com/hc/en-us/articles/33694251638295-Discord-Account-Caps-Server-Caps-and-More).

## Part 4: how the link looks in a chat

Chat apps often show a small preview under a link. Yours could show the site's name, a sentence and a picture. It would
be the same for every cube: a preview with the cube's own name is not possible with these links.

### Technical details

- The part after `#` is never sent to a server, so a chat app cannot know which cube it is. GitHub Pages is
  [static hosting](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) and could
  not answer differently for each cube anyway.
- Add [Open Graph](https://ogp.me/) tags to `src/index.html`, with the picture's full address. The picture must be a
  drawing of our own, with no card art or logos.

## Part 5: a later step, published cubes

A different kind of link could always show your latest version, and could be switched off. For that, the cube has to be
stored on a server where strangers can read it.

It is a large job, and it has a real downside: strangers' visits would use the same free daily limit as people's
accounts. Someone with a script could use it up, and nobody could load or save to their account until the next day. **I
would not start here.**

### Technical details

- **Data:** `shared/{random id}` holds the cube without its ruled-out cards. A private document `sharedOwners/{same id}`
  holds the author's account id, so that strangers never see it.
- **Access rules:** only additions. The rules for `users/` stay word for word the same. Anyone may read one shared cube
  by its id, and [nobody may list them](https://firebase.google.com/docs/firestore/security/rules-structure). Only the
  owner may create, change or delete one, and ownership can never be taken over.
- **Taking it back:** a **Stop sharing** button deletes both documents. Deleting an account must do so for all of them.
- **Limits:** [50,000 reads and 20,000 writes a day](https://firebase.google.com/docs/firestore/pricing) on the free
  plan. One visit is one read. There is no bill, because the free plan has no payment card.
- **Protection:** [App Check](https://firebase.google.com/docs/app-check) makes abuse harder, but does not stop all of
  it.
- **Rude text** would be public under this site's address, so there must be a way to report and remove it.

## Worth adding while we are at it

These were not in the original idea. "Now" means it costs little if it is built together with the page.

| Idea                          | Why                                                                                                                                                 | Extra work                                         | Suggestion |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------- |
| **Preview my cube**           | A button that opens your own cube in this page. You see what others will see, and get a picture view of your whole cube, which does not exist today | Very small. It is the same page with your own link | Now        |
| **Share button on phones**    | Opens the phone's own share menu, so the link goes straight to a chat                                                                               | Very small                                         | Now        |
| **Sort by cost or by aspect** | Players often want to see a cube by color                                                                                                           | Small                                              | Now        |
| **Find a card**               | A search box, to answer "is this card in it?" in a big cube                                                                                         | Small                                              | Now        |
| **Include my notes**          | Your drafting instructions could go along. Off unless you tick a box, since notes were never shared before                                          | Small                                              | Next       |
| **Charts**                    | The aspect table and cost curve, for people who judge a cube by its numbers                                                                         | Small to medium                                    | Next       |
| **Open sample packs from it** | With the [random packs](random-packs.md) idea, a visitor could deal packs from your cube before agreeing to draft it                                | Small, once packs exist                            | Next       |
| **Compare with my cube**      | Marks the cards that the visitor's own cube has too                                                                                                 | Medium                                             | Later      |
| **Print or save as PDF**      | A picture list for the table                                                                                                                        | Medium. 500 pictures need a layout of their own    | Later      |

### Technical details

- **Preview:** goes to `cubeToHash(cube)` in the address. A cube too large for a link needs the cube passed in directly.
- **Share button:** [`navigator.share`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), and copying
  the link where a browser does not have it.
- **Notes:** a new letter `o` in the link. An older page ignores it. 1,000 characters of notes add about 1,400 to a
  link, so the window must say when it gets too long for Discord. `Markdown.tsx` already drops raw HTML and pictures.
- **Charts:** `useCubeCards` must then take a cube as input.
- **Sample packs:** `dealCube` takes any cube, so the packs window only needs the shared cube instead of the open one.

## What must keep working

- Every link that was ever shared. The existing test for old links stays as it is.
- Saved cubes, card ids, access rules and the security policy. None of them change, except in part 5.

## Build order

Each step can go live alone.

1. **Tidy up** (small). Move shared code to where both pages can use it. Nothing changes on screen.
2. **The page** (medium). Parts 1 to 3, with preview, phone sharing, sorting and search.
3. **Chat preview** (small). Part 4.
4. **Notes and charts** (small to medium).
5. **Published cubes** (large). Only if people ask for links that update.

### Technical details

Tests worth having:

- Looking at a shared cube changes nothing in the visitor's cubes, Undo or storage.
- Adding a copy twice gives two cubes with different ids.
- Every card is in exactly one group, and the counts add up to the whole cube.
- Notes only travel if asked for, and a link without them still opens.

To try by hand on PC and phone: reload, Back, a pasted link, a damaged link, and a 540-card cube on a slow phone.

## Decisions

Answered on 26 December 2026:

1. **Links show the latest version.** So part 5 was built too, for people who are signed in. A snapshot stays the way to
   share without an account, and old links keep working.
2. **Visitors do not see targets or theme words** on the page. They are part of the cube, so a copy has them.
3. **Notes can go along**, if the author ticks a box.
4. **The preview picture** is still open. Until there is one, chat apps show a title and a sentence.

## What was built differently

- A shared copy is stored at `users/{account id}/shared/{cube id}`, not under a random id with a separate document for
  its owner. The rules are simpler that way, and every device finds it. The link therefore contains the author's account
  id: a meaningless code that gives no access and does not show who they are, but it is the same in all of their links.
- **Preview** has an address of its own (`#preview`), so it also works for a cube that is too large for a link.
- Charts, App Check, comparing with your own cube, and printing are not built. Nor is a way to remove someone's cube
  from within the page. "Report a problem with this cube" leads to the issues on GitHub, and a copy can be deleted in
  the Firebase console.
