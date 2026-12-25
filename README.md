# SWU Cube Builder

Design a singleton cube for Star Wars: Unlimited in your browser. Filter the full card list, pick cards, track targets by aspect, cost and card type, and export to CSV.

- Cubes are saved in your own browser. There are no accounts, and nothing is sent to a server. Use **Export** for a backup.
- **Copy share link** puts the whole cube in a link. Whoever opens it gets their own copy.
- Leaders have a target that can be switched off. Bases are a pool of any size for everyone to use. Rare bases can go in the draft packs instead, where they count with the main deck cards of their aspect.

## Running it

Everything is plain HTML, CSS and JavaScript, with no build step and nothing to install. Any web host can serve the folder as it is, including GitHub Pages. Opening `index.html` as a file does not work, because browsers only load scripts like these from a server.

To run it on your own computer, install [Node.js](https://nodejs.org) 22 or newer, then:

```
git clone https://github.com/adbronico/swu-cube-builder
cd swu-cube-builder
npm start
```

The page is then at http://localhost:4173, and the address for your phone is printed too.

| Command | What it does |
|---|---|
| `npm start` | Serves the page on your home network, on port 4173, and keeps every device's cubes in sync |
| `npm test` | Runs the tests |
| `npm run update-cards` | Refreshes `data/cards.js` from the official card database, for when a set comes out |

`npm start` lets anyone on your network change the cubes, which it saves in `cubes.json`. That file is ignored by Git. The server is not meant for the internet.

`update-cards` also applies [Forceteki](https://github.com/SWU-Karabast/forceteki)'s data corrections if it finds a checkout next to this folder, in `FORCETEKI_DIR`, or at a path given after `--`.

## Publishing

GitHub tests every push. To publish the site, open **Actions > Test and publish > Run workflow** on GitHub. It only publishes if the tests pass, and only the files the page needs.

This needs one setting first: under **Settings > Pages**, set **Source** to **GitHub Actions**.

## Where things are

| Path | What it is |
|---|---|
| `index.html`, `css/style.css` | The page and its styles |
| `js/main.js` | Startup, and what each button does |
| `js/store.js` | The saved cubes. Every change to a cube goes through here |
| `js/merge.js` | What a cube contains, checking of cubes from elsewhere, and merging of changes from several devices |
| `js/cards.js`, `js/filters.js`, `js/targets.js` | The card list, which cards are shown, and the target numbers |
| `js/lists.js`, `js/share.js` | Import and export, and share links |
| `js/grid.js`, `js/panel.js`, `js/dialogs.js`, `js/images.js`, `js/gestures.js`, `js/toast.js` | What is on screen |
| `js/sync.js`, `scripts/serve.mjs` | Syncing at home. The public site does not use it |
| `data/cards.js`, `scripts/update-cards.mjs` | The card data, and the script that writes it |

To add a setting to cubes, add it to `freshCube` and `clean` in `js/merge.js`, and to both functions in `js/share.js`. Saving, syncing, copies and backups then include it.

To show text cards instead of pictures, set `SHOW_IMAGES` to `false` in `js/images.js`.

## Legal

This is an unofficial fan project, free to use. It is not affiliated with or endorsed by Fantasy Flight Games, Asmodee, Lucasfilm or Disney. Star Wars: Unlimited, its card images and its card text belong to their owners. Card images are linked from the publisher's site and are not stored here. The six aspect icons in `icons/` are stored here.
