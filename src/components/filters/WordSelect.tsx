import { cap } from '../../logic/text.ts';

interface Props { title: string; words: string[]; value: string; onChange: (word: string) => void }

/** A menu of traits or keywords. */
export function WordSelect({ title, words, value, onChange }: Props) {
  return <>
    <h2>{title}</h2>
    <select aria-label={title} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Any</option>
      {words.map((word) => <option key={word} value={word}>{cap(word)}</option>)}
    </select>
  </>;
}
