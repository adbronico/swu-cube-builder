# Accounts

People can sign in with Google to have their cubes on every device. It is optional: without an account, cubes stay in the browser. The home version does not use accounts. It syncs through the home server.

GitHub Pages serves the page, and the page talks to Firebase directly: Authentication for signing in, and Firestore for the cubes.

## What is stored

| Document | Contents |
|---|---|
| `users/{account id}/cubes/{cube id}` | One cube as JSON text (`data`), whether it was deleted (`deleted`), its save number (`rev`) and when it was saved (`updated`) |
| `users/{account id}` | Corrections to which cards count as removal, with the same `data`, `rev` and `updated` |

A deleted cube stays as an empty document, so that a device that was offline does not bring it back. Google's sign-in system keeps the person's name, email address and picture link.

## What keeps people out of each other's cubes

`conf/firestore.rules`. Google's servers check every read and write against it, so it holds even for someone who does not use this page at all:

- People can only reach documents under their own account id. Nobody can list accounts.
- Only the expected fields, types and sizes are accepted.
- Each save must have the next `rev`, so an old copy cannot overwrite a newer one.

`npm run test-rules` tries to get around them. It needs Java (tested with 25). GitHub runs it on every push.

**Changing the file does not change the live rules.** Publish them in the Firebase console, under **Firestore Database > Rules**.

## The Firebase config

It is kept out of the repo, in two places:

- `conf/.env.local` on your computer, for `npm run dev`. See `conf/.env.example`. Git ignores it.
- A GitHub secret named `FIREBASE_CONFIG`, for publishing: **Settings > Secrets and variables > Actions**.

Without it, the page is built without accounts. The config is not a password: the published page sends it to every visitor, as Firebase intends. A **service account key** would be a real secret. Nothing here needs one.

## Limits

The free Spark plan has no payment card. When a daily limit is reached, saving to accounts stops until the next day, and cubes are still kept in the browser. Saves run out first, at 20,000 a day, so the page only saves to an account when someone presses Save. Until then, changes are kept in the browser. Opening the page or returning to it only reads what is new.

## Ideas for later

- **App Check**, which makes it harder for other programs to use up the free limits.
- **Public cube pages or shared editing.** Each cube already has its own document, so this mostly needs new rules.
