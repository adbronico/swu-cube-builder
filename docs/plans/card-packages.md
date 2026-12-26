# Plan: synergy groups

Status: built on 26 December 2026. This idea was called "card packages" at first.

## In short

**The idea:** ready-made groups such as **Mandalorian** that show the cards which work well together. You make them, and
everyone can use them.

The first plan was a rule in the code that filled each group by trait. That changed: **you choose the cards by hand**,
on a page with tools that do the tedious part. The groups are saved in the database.

## What everyone sees

The filters have a new part, **Synergy groups**, just above Trait. Each button says how many of its cards the open cube
has, such as "Mandalorian 12 / 30". Press it to see only those cards. All other filters still work with it.

- A group's description appears below the buttons once it is on.
- A card's details say which groups it is part of.
- The cube's own alignment and aspects still limit the list, as always.
- Without any groups, that part of the filters is not there.

## The page to make them

Editors have a button **Edit groups** below the filter buttons. On that page you can:

1. Make, name, describe, reorder and delete groups.
2. **Find cards** by trait, by words, or both. A trait first gives its likely payoffs, with an **Add all**. Those are
   what a group is for: a search already finds the cards that only have the trait. They are behind a button, in pages,
   with aspect filters. One menu has the traits that cards pay off, and the other the rest.
3. Press a card to add it or take it out.
4. **Undo** any step. Others see nothing until you press **Save for everyone**.

**After a new set:** choose the trait again and tick **Hide cards that are in the group already**. What is left is what
is new.

## What you have to do once

The steps are in [accounts.md](../accounts.md), under "Synergy groups": publish the access rules, and make yourself an
editor.

## Technical details

- Payoffs are guessed from a card's text. It counts if it names the trait, but not if that is only in reminder text,
  after "non-" or "without a", in where an upgrade can go, or as part of a longer trait. It cannot tell a card that
  helps Vehicles from one that defeats them, so an editor has to look.
- All groups are in one document, `site/synergy`, as JSON text. The largest it can be is 300,000 characters, or roughly
  10,000 card entries.
- Everyone may read it. Only accounts with a document in `editors` may write it, and those can only be added in the
  Firebase console. That keeps account ids out of the public repo.
- Each visit reads the document once, out of the 50,000 free reads a day. The browser keeps a copy, so the groups are
  there at once and without a connection.
- Being an editor is one more read when a signed-in person opens the page.
- Each save must have the next number. If two devices edit at the same time, the second one is told to reload.
- `src/logic/synergy.ts` has the rules, `src/state/synergy.ts` reads the groups, `src/state/synergy-draft.ts` holds the
  changes that are not saved yet, and `src/components/synergy/` is the page.

## Ideas for later

| Idea                         | Why                                                               |
| ---------------------------- | ----------------------------------------------------------------- |
| **Use as a theme**           | One press sets a group's trait as the theme for a pair of aspects |
| **Add all on the phone**     | There is no Add all button in the phone's card list               |
| **Let users make their own** | Close to [favorites](favorite-cards.md) with named lists          |
