# Accounts

People can sign in with Google to have their cubes on every device. It is optional: without an account, cubes stay in the browser. The home version does not use accounts. It syncs through the home server.

GitHub Pages serves the page, and the page talks to Firebase directly: Authentication for signing in, and Firestore for the cubes. The same database holds the copies of cubes that people share, and the synergy groups. Those can be read without an account.

## What is stored

| Document | Contents |
|---|---|
| `users/{account id}/cubes/{cube id}` | One cube as JSON text (`data`), whether it was deleted (`deleted`), its save number (`rev`) and when it was saved (`updated`) |
| `users/{account id}` | Corrections to which cards count as removal, with the same `data`, `rev` and `updated` |
| `users/{account id}/shared/{cube id}` | A copy of a cube that its owner shares by link: the cube as JSON text without its ruled-out cards (`data`), whether the notes are in it (`withNotes`), the save it was made from (`rev`) and when it was written (`updated`) |
| `links/{short code}` | Which cube a short link leads to: the account id (`uid`) and the cube id (`cubeId`). It stays when the cube is no longer shared, so that sharing it again gives the same link |
| `site/synergy` | The synergy groups that everyone can use, as JSON text (`data`), with `rev` and `updated` |
| `editors/{account id}` | Empty. That it exists makes that person an editor of the synergy groups |

A deleted cube stays as an empty document, so that a device that was offline does not bring it back. Google's sign-in system keeps the person's name, email address and picture link.

## What keeps people out of each other's cubes

`conf/firestore.rules`. Google's servers check every read and write against it, so it holds even for someone who does not use this page at all:

- People can only reach documents under their own account id. Nobody can list accounts.
- The one exception is a copy that its owner shares. Whoever has the link can read that copy, without signing in. Only the owner can list, change or delete it.
- Whoever has a short link can look up whose cube it leads to. Nobody can list the short links, and people can only make ones to their own cubes.
- Everyone can read the synergy groups, and only editors can change them. Nobody can make themselves an editor.
- Only the expected fields, types and sizes are accepted.
- Each save must have the next `rev`, so an old copy cannot overwrite a newer one.

`npm run test-rules` tries to get around them. It needs Java (tested with 25). GitHub runs it on every push.

**Changing the file does not change the live rules.** Publish them in the Firebase console, under **Firestore Database > Rules**. Do that before the page that needs them goes live.

## The Firebase config

It is kept out of the repo, in two places:

- `conf/.env.local` on your computer, for `npm run dev`. See `conf/.env.example`. Git ignores it.
- A GitHub secret named `FIREBASE_CONFIG`, for publishing: **Settings > Secrets and variables > Actions**.

Without it, the page is built without accounts. The config is not a password: the published page sends it to every visitor, as Firebase intends. A **service account key** would be a real secret. Nothing here needs one.

## Limits

The free Spark plan has no payment card. When a daily limit is reached, saving to accounts stops until the next day, and cubes are still kept in the browser. Saves run out first, at 20,000 a day, so the page only saves to an account when someone presses Save. Until then, changes are kept in the browser. Opening the page or returning to it only reads what is new.

Each visit reads the synergy groups once, and each visit to a shared cube is one more read, or two with a short link. Both are out of the same 50,000 a day that accounts use. For someone who is signed in, looking up whether they are an editor is another one.

## Share links that follow the cube

Someone who is signed in can share a cube with **Share link**. The page then keeps a copy of it for others, and updates it with each save. **Stop sharing**, deleting the cube or deleting the account takes the copy away. Sharing the cube again gives the same link.

The link is short, such as `#s=k7Rm2xQp`. The code is worked out from the account id and the cube id, and a document in `links` says where it leads. If that document cannot be made, the page gives the long link instead: `#shared={account id}/{cube id}`. Long links that people shared before keep working.

If the copy cannot be updated, the cube itself is still saved, and the next save tries again.

To take down someone's shared cube, delete its document in the Firebase console, under **Firestore Database > Data**. A long link shows where it is: `#shared={account id}/{cube id}`. For a short one, open the document with that code in `links` first. Delete the copy in `shared`, not the one in `links`: the page would make that again.

## Synergy groups

All groups are in one document. Editors change them on a page of their own, and nobody else sees that until they press **Save for everyone**. If two editors work at the same time, the second one to save is told to reload. The browser keeps a copy of the groups, so they also show without a connection.

To make someone an editor, yourself included:

1. In the Firebase console, open **Authentication > Users** and copy the **User UID** next to their email address. They must have signed in to the page once.
2. Open **Firestore Database > Data** and start a collection named `editors`, or open it if it is there.
3. Add a document with that UID as its **Document ID**. It needs no fields. If the console asks for one, any will do.

After reloading the page, they have an **Edit groups** button in the filters, under **Synergy groups**. To take that away, delete the document.

## Ideas for later

- **App Check**, which makes it harder for other programs to use up the free limits.
- **Shared editing.** Each cube already has its own document, so this mostly needs new rules.
