import { draftRules, modificationsOf } from '../../logic/overview.ts';
import type { Cube } from '../../types.ts';
import { Section } from '../shared/Section.tsx';
import { SharedBreakdown } from './SharedBreakdown.tsx';

/** The basics of a cube: how it is drafted, its extra rules, and what cards it has. */
export function SharedOverview({ cube }: { cube: Cube }) {
  const modifications = modificationsOf(cube);

  return (
    <div className="shared-overview">
      <div>
        <Section title="Drafting">
          <Sentences list={draftRules(cube)} />
        </Section>
        {modifications.length > 0 && (
          <Section title="Cube modifications">
            <Sentences list={modifications} />
          </Section>
        )}
      </div>
      <SharedBreakdown cube={cube} />
    </div>
  );
}

function Sentences({ list }: { list: string[] }) {
  return list.map((sentence) => <p key={sentence}>{sentence}</p>);
}
