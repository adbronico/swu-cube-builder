import { MAX_ABOUT, MAX_GROUP_NAME, moveGroup, type SynergyGroup } from '../../logic/synergy.ts';
import { editDraft, editGroup } from '../../state/synergy-draft.ts';

interface Props {
  item: SynergyGroup;
  groups: SynergyGroup[];
}

/** A group's name and description, its place among the others, and a button to delete it. */
export function SynergyFields({ item, groups }: Props) {
  const { id, name, about } = item;
  const position = groups.indexOf(item);
  const rename = (text: string) => editGroup(id, (old) => ({ ...old, name: text }), `name ${id}`);
  const describe = (text: string) =>
    editGroup(id, (old) => ({ ...old, about: text }), `about ${id}`);
  const move = (step: -1 | 1) => editDraft((old) => moveGroup(old, id, step));
  const remove = () => editDraft((old) => old.filter((other) => other.id !== id));

  return (
    <div className="synergy-fields">
      <input
        aria-label="Name"
        placeholder="Name"
        maxLength={MAX_GROUP_NAME}
        value={name}
        onChange={(event) => rename(event.target.value)}
      />
      <input
        aria-label="Description"
        placeholder="How do these cards play together?"
        maxLength={MAX_ABOUT}
        value={about}
        onChange={(event) => describe(event.target.value)}
      />
      <div className="chips">
        <button disabled={position === 0} onClick={() => move(-1)}>
          Move earlier
        </button>
        <button disabled={position === groups.length - 1} onClick={() => move(1)}>
          Move later
        </button>
        <button onClick={remove}>Delete group</button>
      </div>
    </div>
  );
}
