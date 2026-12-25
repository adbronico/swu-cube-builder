import { MAIN, SIDE } from '../../logic/cards.ts';
import { cap } from '../../logic/text.ts';
import { toggleAspect, toggleSide } from '../../state/store.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { Dot } from '../shared/Dot.tsx';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { useCubeCards } from './useCubeCards.ts';

/** The alignment and primary aspects the cube uses. */
export function AspectChoice() {
  const { cube, sides } = useCubeCards();

  return (
    <>
      <Section title="Alignment">
        <ButtonGroup label="Cube alignment">
          {SIDE.map((side) => (
            <Toggle key={side} on={sides.includes(side)} onClick={() => toggleSide(side)}>
              <Dot aspect={side} />
              {cap(side)}
            </Toggle>
          ))}
        </ButtonGroup>
      </Section>
      <Section title="Aspects">
        <ButtonGroup label="Aspects in this cube">
          {MAIN.map((aspect) => (
            <Toggle
              key={aspect}
              on={cube.aspects.includes(aspect)}
              onClick={() => toggleAspect(aspect)}
            >
              <Dot aspect={aspect} />
              {cap(aspect)}
            </Toggle>
          ))}
        </ButtonGroup>
      </Section>
    </>
  );
}
