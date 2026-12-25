import type { KeyboardEvent } from 'react';
import type { SetFilters } from '../filters/pick-groups.ts';

interface Props {
  text: string;
  setFilters: SetFilters;
}

/** The box that searches the cards' names, text and traits. */
export function SearchBox({ text, setFilters }: Props) {
  const search = (words: string) => setFilters((old) => ({ ...old, text: words }));

  return (
    <div id="search">
      <input
        type="search"
        placeholder="Search name, text or trait"
        aria-label="Search name, text or trait"
        value={text}
        onChange={(event) => search(event.target.value)}
        onKeyDown={hidePhoneKeyboard}
      />
    </div>
  );
}

/** Enter puts a phone's keyboard away. The list has followed every letter already, so there is nothing to submit. */
function hidePhoneKeyboard(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === 'Enter') {
    event.currentTarget.blur();
  }
}
