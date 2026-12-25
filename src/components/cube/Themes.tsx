import { use, useState } from 'react';
import { cards } from '../../logic/cards.ts';
import { withTheme } from '../../logic/cube.ts';
import { inSlot } from '../../logic/filters.ts';
import { THEMES, themeGoals } from '../../logic/targets.ts';
import { cap, listOf } from '../../logic/text.ts';
import { editCube, setShowThemes, useCubes } from '../../state/store.ts';
import { Dot } from '../shared/Dot.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { SlotContext } from './SlotContext.ts';
import { useCubeCards } from './useCubeCards.ts';

const WORDS = [...new Set(cards.flatMap((c) => [...c.traits, ...c.keywords]))].sort().map(cap);

/** A word for each pair of aspects in each alignment, to build that pair around. Folded away until it is wanted. */
export function Themes() {
  const { cube, sides } = useCubeCards(), { showThemes } = useCubes(), slots = use(SlotContext);
  const used: string[] = [...cube.aspects, ...sides];
  const onToggle = (open: boolean) => {
    if (open !== showThemes) setShowThemes(open);
    if (!open && slots.slot?.startsWith('theme')) slots.clear();
  };
  return <details open={showThemes} onToggle={(e) => onToggle(e.currentTarget.open)}>
    <summary>Themes</summary>
    {THEMES.filter((theme) => theme.split('|').every((a) => used.includes(a))).map((theme) => <Theme key={`${cube.id} ${theme}`} theme={theme} />)}
    <datalist id="themeWords">{WORDS.map((word) => <option key={word} value={word} />)}</datalist>
  </details>;
}

function Theme({ theme }: { theme: string }) {
  const { cube, main, source } = useCubeCards(), slots = use(SlotContext);
  const word = cube.themes[theme] ?? '', [draft, setDraft] = useState<string | null>(null);
  const slot = `theme:${theme}`, n = main.filter((c) => inSlot(c, slot, source)).length, [low, high] = themeGoals(cube.goals);
  const aspects = theme.split('|'), name = listOf(aspects.map(cap));
  const commit = () => {
    if (draft !== null && draft.trim() !== word) editCube((q) => withTheme(q, theme, draft.trim()));
    setDraft(null);
  };
  return <div className="theme">
    <span title={name}>{aspects.map((a) => <Dot key={a} aspect={a} />)}</span>
    <input list="themeWords" placeholder="Trait, keyword or word" maxLength={40} aria-label={`${name} theme`} value={draft ?? word}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />
    <Toggle on={slots.slot === slot} disabled={!word} className={word && n >= low ? 'done' : ''} aria-label={`Show cards for the ${name} theme`}
      onClick={() => slots.toggle(slot)}>{word && `${n} / `}{low}–{high}</Toggle>
  </div>;
}
