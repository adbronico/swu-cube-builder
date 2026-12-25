import { use } from 'react';
import { cards } from '../../logic/cards.ts';
import { THEMES } from '../../logic/targets.ts';
import { cap } from '../../logic/text.ts';
import { setShowThemes, useCubes } from '../../state/store.ts';
import { SlotContext } from './SlotContext.ts';
import { ThemeRow } from './ThemeRow.tsx';
import { useCubeCards } from './useCubeCards.ts';

/** Every trait and keyword, to suggest while typing. */
const WORDS = [...new Set(cards.flatMap((card) => [...card.traits, ...card.keywords]))]
  .sort()
  .map(cap);

/** A word for each pair of aspects in each alignment, to build that pair around. Folded away until it is wanted. */
export function Themes() {
  const { cube, sides } = useCubeCards();
  const { showThemes } = useCubes();
  const slots = use(SlotContext);

  const used: string[] = [...cube.aspects, ...sides];
  const themes = THEMES.filter((theme) => theme.split('|').every((part) => used.includes(part)));

  const onToggle = (isOpen: boolean) => {
    if (isOpen !== showThemes) {
      setShowThemes(isOpen);
    }
    // Otherwise the list would stay limited to a theme that can no longer be seen or switched off.
    if (!isOpen && slots.slot?.startsWith('theme')) {
      slots.clear();
    }
  };

  return (
    <details open={showThemes} onToggle={(event) => onToggle(event.currentTarget.open)}>
      <summary>Themes</summary>
      {themes.map((theme) => (
        // With the cube in the key, opening another cube drops a word that was only half typed.
        <ThemeRow key={`${cube.id} ${theme}`} theme={theme} />
      ))}
      <datalist id="themeWords">
        {WORDS.map((word) => (
          <option key={word} value={word} />
        ))}
      </datalist>
    </details>
  );
}
