import type { KeyboardEvent } from 'react';

interface Props {
  text: string;
  onSearch: (text: string) => void;
  label?: string;
}

/** A box to search the cards' names, text and traits. */
export function SearchBox({ text, onSearch, label = 'Search name, text or trait' }: Props) {
  return (
    <input
      type="search"
      placeholder={label}
      aria-label={label}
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
