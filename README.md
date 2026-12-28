# SWU Cube Builder

Design a cube for Star Wars: Unlimited in your browser. Filter the full card list, pick cards, track targets by aspect, cost and card type, and export the cube.

- Cubes are saved in your own browser. Sign in with Google to have them on all your devices. That is optional.
- Cubes are singleton unless you switch that off, and then a card can have several copies.
- A new cube asks for the number of players, the packs and the total. There are ready-made choices, such as 3 packs of 15, and all of it can be changed later.
- **Import** reads spreadsheets (.xlsx), CSV files, card lists, pasted cells and backups. It finds cards by name and by set code, guesses the settings, and asks about whatever is unclear before it makes a cube.
- A cube can have a description, and notes in Markdown for things like drafting instructions.
- **Synergy groups** in the filters show cards that work well together, such as those that get better with Mandalorians, and how many of them your cube has. Editors of the site make the groups for everyone, on a page of their own.
- **Share link** gives a link to your cube. Whoever opens it can look through the cube as pictures, and add a copy if they like. If you are signed in, the link shows the version you last saved, until you stop sharing it. Without an account, the link holds the cube as it is at that moment, packed into about 200 characters. **Preview** shows you the page that others see. It starts with how the cube is drafted, its modifications and a table of its cards by type and aspect. Then come the leaders by aspect, each with the cards packaged with it, and then the other cards by cost or aspect. Cards of the same cost are in order of aspect. Visitors can filter them by text, aspect and cost, and fold in each card type.
- **Export** gives a card list, an Excel file (XLSX), a CSV, a CSV for importing into a cube on [KyberCube](https://kybercube.com), or a JSON backup.
- Leaders have a target that can be switched off. They are drafted before the packs, and either come on top of the cube's total or count in it. Bases are a pool of any size for everyone to use. Rare bases can go in the draft packs instead, where they count with the main deck cards of their aspect.

## Finding and picking cards

Click a card to add it to the cube, again to rule it out, and a third time to undo that. The **i** on a card, or a right click, shows its details. On the PC layout, **Add all** and **Rule out all** do that at once for every undecided card in the list.

- **Search** looks for the whole phrase in names, text and traits. Capitals, accents and commas make no difference.
- **Show:** **In cube** shows the cards in the packs, the leaders and the bases. **With leader** shows the cards that are packaged with a leader. **Ruled out** shows the cards you ruled out, in full color so that you can look through them again.
- **Card types:** **All units** shows ground and space units together, and **All bases** common and rare ones.
- **Aspects:** click one twice for cards that have it twice. The second click is skipped when it would not show any cards. **Multi-aspect** finds cards with two or more different aspects, not counting Heroism and Villainy.
- **Keywords:** pick as many as you like. With **Has all** on, a card needs all of them. With it off, one is enough. **Any keyword** finds every card that has one.
- **Bases** only show under their own card types and **All bases**, not under **All**.

| Key or gesture | What it does |
|---|---|
| Left and right arrows, or A and D | Turn the page |
| Mouse wheel, or a swipe on a phone | Turn the page |
| Ctrl+Z | Take back the last change to a cube |

## Cube modifications

Extra rules for one cube, in the cube panel below the themes. They are off until you switch them on, and go along when you share the cube.

**Packaged cards** come with a leader. They are not in the packs and do not count towards the total. To choose them, open the details of a leader that is in the cube, where a search shows pictures of the cards it finds, or package a card from its own details.

- A card can come with several leaders.
- In a singleton cube, a packaged card is only with its leaders, one with each. Without singleton, it can have copies, and be in the packs as well.
- Taking a leader out of the cube takes its packaged cards along. They come back when you add the leader again, except for cards that you put in the packs of a singleton cube meanwhile.
- The Excel file and the JSON backup have them. The other exports leave them out, and only the backup brings them back in an import.

## Import limits

- A cube can have up to 500 copies of a card. A higher count in a list becomes 500.
- A spreadsheet is read up to 100 sheets, with 20,000 rows and 500 columns each. It is refused if a part of it is larger than 50 MB when unpacked.
- Lines that do not name a card take the longest. Thousands of them can keep the page busy for a few seconds.

## Running it

It is written in TypeScript with React, and built with Vite. Install [Node.js](https://nodejs.org) 22.18 or newer, then:

```
git clone https://github.com/adbronico/swu-cube-builder
cd swu-cube-builder
npm install
npm start
```

The page is then at http://localhost:4173, and the address for your phone is printed too.

| Command | What it does |
|---|---|
| `npm start` | Builds the page, serves it on your home network, and keeps every device's cubes in sync |
| `npm run dev` | Serves the page for working on the code: changes show up as you save. Cubes stay in that browser |
| `npm test` | Checks the types, builds the page and runs the tests |
| `npm run format` | Lays out all code the same way, with Prettier |
| `npm run format-check` | Only checks the layout, and changes nothing. GitHub runs it on every push |
| `npm run lint` | Looks for common mistakes in the code, with Oxlint |
| `npm run test-rules` | Tests the database's access rules. Needs Java |
| `npm run build` | Only checks the types and builds the page, into `dist/` |
| `npm run update-cards` | Refreshes the card files from the official card database, for when a set comes out |

`npm start` lets anyone on your network change the cubes, which it saves in `saved/cubes.json`. That folder is ignored by Git. The server is not meant for the internet.

`update-cards` also applies [Forceteki](https://github.com/SWU-Karabast/forceteki)'s data corrections if it finds a checkout next to this folder, in `FORCETEKI_DIR`, or at a path given after `--`.

## Publishing

GitHub tests every push, and a push to `main` publishes the site if the tests pass. Only the files the page needs are published. To publish by hand, open **Actions > Test and publish > Run workflow** on GitHub.

This needs two settings first:

- Under **Settings > Pages**, set **Source** to **GitHub Actions**.
- For accounts, links that follow a cube, and synergy groups, add the secret `FIREBASE_CONFIG`. See [docs/accounts.md](docs/accounts.md). Without it, the page works without those three.

The database's access rules are not published along with the page. After changing `conf/firestore.rules`, publish them by hand first, as that page explains.

## Where things are

| Path | What it is |
|---|---|
| `data/` | The cards: one JSON file per set, with one card per line. A card is in the file of the set it was first printed in |
| `src/types.ts` | What a card and a cube are made of |
| `src/logic/` | The rules: cards, filters, targets, changes to a cube, merging, import and export, share links, synergy groups. No React and no browser here, so all of it is easy to test |
| `src/state/` | What the page remembers: the saved cubes, syncing at home (`sync.ts`) and with an account (`cloud.ts`), what is shown instead of the builder, such as the cube from a share link (`view.ts`), links that follow a cube (`live-links.ts`), the synergy groups (`synergy.ts`) and an editor's unsaved changes to them (`synergy-draft.ts`), the open dialog, the message in the corner |
| `src/hooks/` | What components do besides drawing: the card list and its pages, saving, undo by key, and turning pages by wheel, swipe or key (`page-turning/`) |
| `src/components/` | What is on screen, one component per file: `filters/` is the left column, `cards/` the middle, `cube/` the right, `shared-cube/` is the page a share link opens, `synergy/` the page where editors make synergy groups, then `dialogs/`, and `shared/` for the building blocks used everywhere |
| `src/style.css` | All the styles, for the PC and phone layouts |
| `scripts/` | The home server, and the script that updates the cards |
| `test/` | The tests |
| `docs/` | How accounts, shared cubes and synergy groups are set up and stored (`accounts.md`), suggested features and requests (`roadmap.md`), and in `plans/` how each of those could work. The plans for [shared cubes](docs/plans/shared-cube-view.md) and [synergy groups](docs/plans/card-packages.md) are built, and explain why they are the way they are |
| `conf/` | The settings for the build (`vite.config.ts`) and for code checks (`oxlint.json`), and those for accounts: who may read and change what in the database (`firestore.rules`), and the Firebase config (`.env.local`, which is not in the repo) |

To add a setting to cubes, add it to `Cube` in `src/types.ts`, to `freshCube` and `cleanCube` in `src/logic/merge.ts`, and to `Rest`, `cubeToHash` and `readLink` in `src/logic/share.ts`. An optional rule goes in its `modifications` instead, which `cleanModifications` and `mergeModifications` in `src/logic/merge.ts` look after. Saving, syncing, copies and backups then include it.

To show text cards instead of pictures, set `SHOW_IMAGES` to `false` in `src/components/shared/image-source.ts`.

## Legal

This is an unofficial fan project, free to use. It is not affiliated with or endorsed by Fantasy Flight Games, Asmodee, Lucasfilm or Disney. Star Wars: Unlimited, its card images and its card text belong to their owners. Card images are linked from the publisher's site and are not stored here. The six aspect icons in `icons/` are stored here.
