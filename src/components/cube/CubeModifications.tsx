import { withPackagedCards } from '../../logic/cube.ts';
import { packagesIn } from '../../logic/packages.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import { Checkbox } from '../shared/Checkbox.tsx';
import { Section } from '../shared/Section.tsx';
import { movedOutMessage } from './moved-out.ts';
import { useCubeCards } from './useCubeCards.ts';

/** Extra rules that this cube can have. */
export function CubeModifications() {
  const { cube } = useCubeCards();
  const { packagedCards } = cube.modifications;
  const packages = packagesIn(cube);
  const count = packages.flatMap(({ lines }) => lines).reduce((sum, line) => sum + line.count, 0);

  const toggle = (isOn: boolean) => {
    const next = withPackagedCards(cube, isOn);
    editCube((current) => withPackagedCards(current, isOn), movedOutMessage(cube, next));
  };

  return (
    <Section title="Cube modifications">
      <Checkbox checked={packagedCards} onChange={toggle}>
        Packaged cards: leaders can come with cards of their own
      </Checkbox>
      {packagedCards && (
        <p className="hint">
          {count > 0 &&
            `${plural(count, 'card')} with ${plural(packages.length, 'leader')}, not in the packs or the total. `}
          Open the details of a leader in your cube to choose its cards.
        </p>
      )}
    </Section>
  );
}
