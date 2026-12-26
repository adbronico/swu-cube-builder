import { use, useState, type KeyboardEvent } from 'react';
import { deckGoals, withTheme } from '../../logic/cube.ts';
import { inSlot } from '../../logic/filters.ts';
import { themeGoals } from '../../logic/targets.ts';
import { cap, listOf } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import { Dot } from '../shared/Dot.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { SlotContext } from './SlotContext.ts';
import { useCubeCards } from './useCubeCards.ts';

/** The word for one theme, and how many cards fit it. A theme is written as "command|cunning|heroism". */
export function ThemeRow({ theme }: { theme: string }) {
  const { cube, main, source } = useCubeCards();
  const slots = use(SlotContext);
  const word = cube.themes[theme] ?? '';
  const [draft, setDraft] = useState<string | null>(null); // null when not typing

  const slot = `theme:${theme}`;
  const count = main.filter((card) => inSlot(card, slot, source)).length;
  const [low, high] = themeGoals(deckGoals(cube));
  const aspects = theme.split('|');
  const name = listOf(aspects.map(cap));

  const commit = () => {
    if (draft !== null && draft.trim() !== word) {
      editCube((current) => withTheme(current, theme, draft.trim()));
    }
    setDraft(null);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      commit();
    }
  };

  return (
    <div className="theme">
      <span title={name}>
        {aspects.map((aspect) => (
          <Dot key={aspect} aspect={aspect} />
        ))}
      </span>
      <input
        list="themeWords"
        placeholder="Trait, keyword or word"
        maxLength={40}
        aria-label={`${name} theme`}
        value={draft ?? word}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
      />
      <Toggle
        on={slots.slot === slot}
        disabled={!word}
        className={word && count >= low ? 'done' : ''}
        aria-label={`Show cards for the ${name} theme`}
        onClick={() => slots.toggle(slot)}
      >
        {word && `${count} / `}
        {low}–{high}
      </Toggle>
    </div>
  );
}
