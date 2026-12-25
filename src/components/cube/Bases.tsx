import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import { Checkbox } from '../shared/Checkbox.tsx';
import { Section } from '../shared/Section.tsx';
import { AspectColumns, type AspectRow } from './AspectColumns.tsx';
import { useCubeCards } from './useCubeCards.ts';

const ROWS: AspectRow[] = [
  { name: 'Common', slot: (aspect) => `base:${aspect}` },
  { name: 'Rare', slot: (aspect) => `rareBase:${aspect}` },
];

/** Bases have no targets: the pool can be any size. */
export function Bases() {
  const { cube, all } = useCubeCards();
  const common = all.filter((card) => card.kind === 'base').length;
  const rare = all.filter((card) => card.kind === 'rareBase').length;

  return (
    <Section title="Bases">
      <AspectColumns rows={ROWS} />
      <Checkbox checked={cube.rareBases} onChange={(rareBases) => editCube({ rareBases })}>
        Include rare bases in the draft packs
      </Checkbox>
      <p className="hint">
        {cube.rareBases
          ? `${plural(common, 'common base')} for anyone to use. ${plural(rare, 'rare base')} in the draft packs, counted with the main deck cards of the same aspect.`
          : `${plural(common + rare, 'base')} for anyone to use.`}
      </p>
    </Section>
  );
}
