import { cap } from '../../logic/text.ts';
import { Section } from '../shared/Section.tsx';

interface Props {
  title: string;
  words: string[];
  /** The word picked, or an empty text for any. */
  value: string;
  onChange: (word: string) => void;
}

/** A menu of words to filter by, such as traits. */
export function WordSelect({ title, words, value, onChange }: Props) {
  return (
    <Section title={title}>
      <select aria-label={title} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Any</option>
        {words.map((word) => (
          <option key={word} value={word}>
            {cap(word)}
          </option>
        ))}
      </select>
    </Section>
  );
}
