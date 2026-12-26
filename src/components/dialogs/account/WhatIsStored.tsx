/** What signing in stores about a person. Keep this true when that changes. */
export function WhatIsStored() {
  return (
    <p className="dim small">
      Stored with Google Firebase: your Google account's name, email address and picture link, which
      are only used to sign you in, and your cubes. Other visitors cannot see any of it, except the
      cubes you share a link to. You can delete it all here at any time.
    </p>
  );
}
