import type { KeyboardEvent } from 'react';

interface Props {
  text: string;
  onSearch: (text: string) => void;
}

/** A box to search the cards' names, text and traits. */
export function SearchBox({ text, onSearch }: Props) {
  return (
    <input
      type="search"
      placeholder="Search name, text or trait"
      aria-label="Search name, text or trait"
      value={text}
      onChange={(event) => onSearch(event.target.value)}
      onKeyDown={hidePhoneKeyboard}
    />
  );
}

/** Enter puts a phone's keyboard away. The list has followed every letter already, so there is nothing to submit. */
function hidePhoneKeyboard(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === 'Enter') {
    event.currentTarget.blur();
  }
}
