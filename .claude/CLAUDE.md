# SWU Cube Builder

A TypeScript and React 19 page for designing a Star Wars: Unlimited cube. `README.md` has the folder map and all
commands, and `docs/accounts.md` explains accounts. This file is about keeping the code easy for a person to read.

## Commands

- `npm run format`, then `npm run lint`, then `npm test`. All three must pass before a change is done.
  GitHub checks the same on every push.
- One test file: `npm run build`, then `node --test test/merge.test.ts`. Some tests read the built page in `dist/`.
- `npm run test-rules` after changing `conf/firestore.rules`. It needs Java. GitHub runs it on every push.
- Pushing to `main` publishes the live site. Only push when asked to.

## Where code goes

- `src/logic/`: rules and arithmetic. No React, no browser, no saved state. Put new behavior here first, because it is
  easy to test. A change to a cube returns a new cube.
- `src/state/`: what the page remembers, and everything that reaches storage or the network. Cubes only change through
  `editCube` and the other functions in `store.ts`. That is what makes Undo and saving work. A
  dialog uses `editCubeById`, because another device can delete its cube while it is open.
- `src/hooks/`: behavior that components need besides drawing. A hook that only one folder uses can stay in that folder.
  Move it here once two folders use it.
- `src/components/`: one folder per column of the page, one for each page that is shown instead of the
  builder (`shared-cube/`, `synergy/`), plus `dialogs/` and `shared/`.
- Settings files go in `conf/`. Keep the top level of the repo as empty as possible.

## Names

- Use whole words: `card`, `index`, `event`. The only short names are `a` and `b` in a sort or comparison.
- Name a function after what it gives or does (`countOf`, `ruleOut`), and a boolean as a statement (`isOut`,
  `canReset`).
- Give a number with a meaning a name and a unit: `TIMEOUT_MS`, `PREVIEW_HEIGHT_PX`.
- Components and their files are `PascalCase`, hooks `useThing.ts`, other files `kebab-case.ts`. A function that calls
  no hooks does not start with `use`.
- Use the same word for the same thing everywhere. A **slot** is a clickable count in the cube panel, a **pick** a
  filter button, **out** the ruled-out cards, and a **point** where this browser and an account last agreed.

## Components

- One exported component per file, with a line above it that says what it shows. A small helper that only it uses can
  stay below it.
- Split a component when it does two jobs, not at a line count. Most are under 60 lines. Past 100, look for a part with
  a name of its own.
- Order: hooks, then values worked out from them, then handlers, then the JSX. Give a handler a name if it does more
  than one thing.
- Name a condition before the JSX instead of nesting it there.
- Look in `src/components/shared/` before writing markup: `Section`, `ButtonGroup`, `ButtonRow`, `Toggle`, `Checkbox`,
  `NumberField`, `SearchBox`, `AspectToggle`, `Dot`, `CardImage`, `Copies`, `DraftFields`, `Notes` (Markdown that loads
  when needed) and `Problem` (what went wrong). Dialogs start with `DialogTitle` and end in `DialogActions`. Move
  something to `shared/` once two folders use it.
- No component library. Styles are plain CSS in `src/style.css`, which has a PC and a phone layout. Change only the
  layout that was asked about.
- Put an `ErrorBoundary` around a part that loads later or shows what someone else wrote. A failure there would
  otherwise empty the whole page.
- Every control needs a name for screen readers and must work by keyboard.
- Try a visible change in the browser at PC and phone size before calling it done.

## State, refs and effects

- Work a value out while rendering instead of keeping a second copy in state.
- What a click causes belongs in its handler, not in an effect.
- An effect is for something outside React: a listener on `document`, a timer, `showModal()`, a download. It must undo
  what it did. Say in a comment why it is needed, unless its hook's name already does.
- `useRef` is for reaching an element (scrolling, selecting, measuring), or for a value that never shows on screen.
- To start over when the subject changes, give the component a `key`.
- `useMemo` and `memo` only after measuring something slow.
- Values shared across the page live in a store from `state/create-store.ts`. Do not add a state library.

## Comments

- Plain words and short sentences, for someone who does not know the code.
- Say why, or what would go wrong otherwise. If a comment repeats the code, delete it. If it explains a name, fix the
  name.
- Use `/** */` above things other code uses, and `//` for a note inside.

## TypeScript

- Data from outside (storage, files, links, other devices) is `unknown` until `clean` in `logic/merge.ts` has checked
  it.
- Look up words from outside in a `Map`. A plain object also has names of its own, such as `constructor`.
- Give every number, size and depth from outside a limit, such as `MAX_COPIES`. One absurd count can break the page.
- Avoid `any`, `as` and `!`. If you need one, the reason must be clear from the line or a comment.
- Node runs `scripts/` and `test/` without compiling, so imports include `.ts` and enums do not work.

## Tests

- Test what would hurt to lose: merging, accounts, share links, imports, undo and the access rules. Do not test that a
  constant has its value.
- A fixed bug gets a test that fails without the fix. If only a browser can show it, say how it was checked.
- When rewriting logic to make it faster, measure it before and after, and compare the old and new results on random
  input.
- A test's name is a sentence about what the person using the page can rely on.
- Avoid numbers that change when a new set is added to `data/`.

## Do not change

People have saved cubes and shared links. Old ones must keep working.

- **Share links** (`logic/share.ts`, and `logic/live-links.ts` for links to an account): never change what a letter means, or how cards are packed. New letters are fine,
  if a link without them still opens.
- **Saved data**: the storage keys `swu-cube-builder` and `swu-cube-builder-account`, the fields in `src/types.ts`, the
  starter cube's id and the account documents. A new cube setting needs a standard value for older cubes. The README
  lists the places to add it.
- **Card ids** in `data/`: cubes store them. The files are written by `npm run update-cards`, never by hand.
- **Access rules** (`conf/firestore.rules`): people only reach their own documents, except copies that an owner shares by
  link (`shared/`) and the synergy groups (`site/synergy`), which everyone reads and only `editors` write. An old copy
  never overwrites a newer one. Never loosen them. Editing the file does not publish it.
- **Keys**: none in the repo, not even the Firebase config. It lives in `conf/.env.local` and a GitHub secret.
- **Security policy** (`conf/vite.config.ts`): every address the page contacts must be listed there. Add only what is
  needed. Notes stay free of raw HTML and pictures.
- **Saving to an account** happens when the person presses Save. Saving by itself would use up the free daily limit.
