/** Where a key leads to in the list, or null if it does nothing. A letter goes to the next trait that starts with it. */
export function optionAfter(key: string, from: number, traits: string[]): number | null {
  const last = traits.length - 1;
  switch (key) {
    case 'ArrowDown':
      return Math.min(last, from + 1);
    case 'ArrowUp':
      return Math.max(0, from - 1);
    case 'Home':
      return 0;
    case 'End':
      return last;
  }
  const starts = (trait: string) => key.length === 1 && trait.startsWith(key.toLowerCase());
  const later = traits.findIndex((trait, index) => index > from && starts(trait));
  const found = later < 0 ? traits.findIndex(starts) : later;
  return found < 0 ? null : found;
}
