import { togglePick, type Filters } from '../../logic/filters.ts';
import { progressOf } from '../../logic/synergy.ts';
import { isEditorStore } from '../../state/account.ts';
import { useStore } from '../../state/create-store.ts';
import { draftStore, isUnsaved } from '../../state/synergy-draft.ts';
import { synergyStore } from '../../state/synergy.ts';
import { cubeOf, useCubes } from '../../state/store.ts';
import { openSynergyEditor } from '../../state/view.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import type { SetFilters } from './pick-groups.ts';

interface Props {
  filters: Filters;
  setFilters: SetFilters;
}

/** Buttons for the synergy groups, with how many of each the cube has. Editors also get a way to change them. */
export function SynergyFilter({ filters, setFilters }: Props) {
  const groups = useStore(synergyStore);
  const isEditor = useStore(isEditorStore);
  const hasUnsaved = isUnsaved(useStore(draftStore));
  const cube = cubeOf(useCubes());
  const picked = filters.picks.synergy;
  const open = groups.filter((item) => picked.has(item.id));

  if (!groups.length && !isEditor) {
    return null;
  }
  return (
    <Section title="Synergy groups">
      <ButtonGroup label="Synergy groups">
        {groups.map((item) => {
          const { inCube, total } = progressOf(item, cube.cards);
          return (
            <Toggle
              key={item.id}
              on={picked.has(item.id)}
              title={item.about || undefined}
              aria-label={`${item.name}, ${inCube} of ${total} in this cube`}
              onClick={() => setFilters((old) => togglePick(old, 'synergy', item.id))}
            >
              {item.name}{' '}
              <span className="small">
                {inCube} / {total}
              </span>
            </Toggle>
          );
        })}
      </ButtonGroup>
      {open.map((item) => item.about && <AboutGroup key={item.id} text={item.about} />)}
      {groups.length > 0 && (
        <div className="chips key-filter">
          <Toggle
            on={filters.picks.keyCards.has('only')}
            disabled={!open.length}
            title="Only the cards that make the group worth playing"
            onClick={() => setFilters((old) => togglePick(old, 'keyCards', 'only'))}
          >
            Key cards only
          </Toggle>
        </div>
      )}
      {isEditor && (
        <button className="full" onClick={openSynergyEditor}>
          Edit groups{hasUnsaved && ' (not saved yet)'}
        </button>
      )}
    </Section>
  );
}

const AboutGroup = ({ text }: { text: string }) => <p className="hint about-group">{text}</p>;
