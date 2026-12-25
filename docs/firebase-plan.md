# Plan: optional accounts with Firebase

Status: planned, nothing built. Limits were checked against Firebase's documentation in December 2026.

## Goal

People can sign in to have their cubes on every device. Signing in stays optional: without it, the site works as it does today. Nobody can read or change another person's cubes.

## How it would work

| Piece | Choice | Why |
|---|---|---|
| Hosting | GitHub Pages, unchanged | Firebase is called from the page, so no server is needed |
| Sign-in | Firebase Authentication, with Google | No passwords for us to handle |
| Storage | Cloud Firestore, one document per person | Fits the way syncing at home already works |
| Access control | Firestore security rules | Google's servers enforce them, whatever the page does |

Syncing at home already reads the saved copy, merges changes, and saves only if nobody else saved in between. The same steps work with Firestore, so `merge.ts` stays as it is and `sync.ts` gets a second place to save to.

### What is stored

`users/{account id}`:

| Field | Contents |
|---|---|
| `rev` | A number that goes up by one with each save |
| `data` | All of the person's cubes, as JSON text |
| `updated` | When it was saved |

A document can hold 1 MiB. A 200-card cube takes roughly 6 KB, so that is well over 100 cubes.

### The rules that keep people out of each other's cubes

A draft, to be tested before use:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      function isOwner() { return request.auth != null && request.auth.uid == uid; }
      function isValid() {
        let d = request.resource.data;
        return d.keys().hasOnly(['rev', 'data', 'updated']) && d.keys().hasAll(['rev', 'data', 'updated'])
          && d.rev is int && d.data is string && d.data.size() < 900000 && d.updated == request.time;
      }
      allow get, delete: if isOwner();
      allow create: if isOwner() && isValid() && request.resource.data.rev == 1;
      allow update: if isOwner() && isValid() && request.resource.data.rev == resource.data.rev + 1;
    }
  }
}
```

Anything not listed is refused, including listing who has an account. The rule on `rev` stops an old copy from overwriting a newer one.

## Cost

Firebase's free Spark plan needs no payment card. When a daily limit is reached, syncing stops until the next day instead of running up a bill. Cubes are still saved in the browser meanwhile.

| Free limit | Amount |
|---|---|
| Saves (writes) | 20,000 a day |
| Loads (reads) | 50,000 a day |
| Storage | 1 GiB |
| Data sent | 10 GiB a month |
| People signing in | 50,000 a month |

Saves are likely to run out first. Someone picking cards for a whole evening might cause a few hundred, so the free plan should carry dozens of busy builders a day. To stay within it, the page must:

- wait a few seconds after an edit, so that a run of clicks is one save
- check for changes when the page opens or is returned to, not every 3 seconds as at home

## Steps

### 1. Set up Firebase (repo owner, in the browser)

1. Create a project at https://console.firebase.google.com on the free Spark plan. Google Analytics is not needed.
2. **Authentication > Sign-in method:** turn on Google.
3. **Authentication > Settings > Authorized domains:** add `adbronico.github.io`, and `localhost` for testing.
4. **Firestore Database > Create database:** pick a location near most users, as it cannot be changed later, and start in **production mode**, which refuses everything until the rules are in place.
5. **Project settings > Your apps > Web:** register an app and copy its `firebaseConfig`.

The config, including its `apiKey`, is meant to be public and can go in the repo. A **service account key** is a real secret. This plan does not need one, so do not create one.

### 2. Rules first (code)

- Add `firestore.rules`, and tests that try to break them: signed out, signed in as someone else, too large, extra fields, an old `rev`.
- The tests need Firebase's local emulator, which needs Java 25. GitHub can run them on each push, so nobody has to install Java.
- Repo owner: publish the tested rules in the Firebase console.

### 3. Sign-in and syncing (code)

- `src/state/account.ts`: sign in and out. Use Google's pop-up window. The full-page redirect needs extra setup on a site hosted outside Firebase, because browsers block the storage it relies on.
- `src/state/cloud.ts`: read and save the document, in a transaction that checks `rev`.
- `src/state/sync.ts`: use the home server or the cloud, through the same merge steps.
- `vite.config.ts`: allow Firebase's and Google's addresses in the security policy.
- `src/components/cube/`: a sign-in button and status in the cube panel.
- Load the Firebase code only when someone signs in or is already signed in, so that everyone else's page stays light.

Cases to get right:

- **First sign-in:** cubes already in the browser are added to the account, not replaced.
- **Signing out:** ask whether to remove the cubes from this browser, for shared computers.
- **Switching accounts:** one person's cubes must never merge into another's. The sync position is kept per account.
- **Offline or over the limit:** keep saving in the browser, say so, and try again later.

### 4. Before announcing it

- A **Delete my account** button that removes the document and the sign-in.
- A short privacy page: what is stored (Google account name, email address, cubes), why, and how to delete it.
- Try it with two accounts on two devices.

### Later, if wanted

- **App Check**, which makes it harder for other programs to use up the free limits.
- **Public cube pages or shared editing.** These need cubes stored separately, with their own rules. Share links already cover sending someone a copy.

## Decisions

1. **Sign-in:** Google only (recommended to start), or GitHub or email as well?
2. **Location:** a US region, unless most users are elsewhere.
3. **Home version:** keep it on the home server (recommended), or move it to accounts too? Export or a share link can carry a cube from one to the other.
