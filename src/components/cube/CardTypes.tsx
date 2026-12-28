import { plural } from '../../logic/text.ts';
import { Section } from '../shared/Section.tsx';
import { AspectColumns, type AspectRow } from './AspectColumns.tsx';
import { useCubeCards } from './useCubeCards.ts';

const ROWS: AspectRow[] = [
  { name: 'Ground units', slot: (aspect) => `ground:${aspect}` },
  { name: 'Space units', slot: (aspect) => `space:${aspect}` },
  { name: 'Events', slot: (aspect) => `event:${aspect}` },
  { name: 'Upgrades', slot: (aspect) => `upgrade:${aspect}` },
];

/** How many units, events and upgrades each aspect has. These have no targets. */
export function CardTypes() {
  const { main } = useCubeCards();
  const multi = main.filter((card) => card.row === 'multi').length;
  const none = main.filter((card) => card.row === 'none').length;

  return (
    <Section title="Card types by aspect">
      <AspectColumns rows={ROWS} />
      {multi + none > 0 && (
        <p className="hint">
          Not counted here: {plural(multi, 'card')} with two or more primary aspects, and {none}{' '}
          with none.
        </p>
      )}
    </Section>
  );
}
