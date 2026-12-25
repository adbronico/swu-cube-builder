import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import { AspectColumns, type AspectRow } from './AspectColumns.tsx';
import { useCubeCards } from './useCubeCards.ts';

const ROWS: AspectRow[] = [{ name: 'Common', slot: (a) => `base:${a}` }, { name: 'Rare', slot: (a) => `rareBase:${a}` }];

/** Bases have no targets: the pool can be any size. */
export function Bases() {
  const { cube, all } = useCubeCards();
  const common = all.filter((c) => c.kind === 'base').length, rare = all.filter((c) => c.kind === 'rareBase').length;
  return <>
    <h2>Bases</h2>
    <AspectColumns rows={ROWS} />
    <label className="check"><input type="checkbox" checked={cube.rareBases} onChange={(e) => editCube({ rareBases: e.target.checked })} /> Include rare bases in the draft packs</label>
    <div className="dim small">{cube.rareBases
      ? `${plural(common, 'common base')} for anyone to use. ${plural(rare, 'rare base')} in the draft packs, counted with the main deck cards of the same aspect.`
      : `${plural(common + rare, 'base')} for anyone to use.`}</div>
  </>;
}
