import { draftChoices, isSameDraft, withLeadersCounted } from '../../logic/targets.ts';
import type { Draft } from '../../types.ts';
import { ButtonGroup } from './ButtonGroup.tsx';
import { Checkbox } from './Checkbox.tsx';
import { NumberField } from './NumberField.tsx';
import { Toggle } from './Toggle.tsx';

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
  /** False if the cube has no target for leaders. Then nobody can say how many other cards are in the total. */
  canCountLeaders?: boolean;
}

/** How a cube is drafted: ready-made choices, and the same numbers to fill in yourself. */
export function DraftFields({ draft, onChange, canCountLeaders = true }: Props) {
  return (
    <>
      <Checkbox
        checked={draft.leadersInTotal}
        disabled={!canCountLeaders}
        onChange={(isOn) => onChange(withLeadersCounted(draft, isOn))}
      >
        Count leaders towards cube total
      </Checkbox>
      <ButtonGroup label="Packs for each player">
        {draftChoices(draft.leadersInTotal).map((option) => (
          <Toggle
            key={`${option.packs} ${option.size}`}
            type="button"
            on={isSameDraft(option, draft)}
            onClick={() => onChange(option)}
          >
            {option.packs} packs of {option.size}
          </Toggle>
        ))}
      </ButtonGroup>
      <div className="field">
        <span>Packs per player</span>
        <NumberField
          label="Packs per player"
          value={draft.packs}
          min={1}
          max={99}
          onCommit={(packs) => onChange({ ...draft, packs })}
        />
      </div>
      <div className="field">
        <span>Cards per pack</span>
        <NumberField
          label="Cards per pack"
          value={draft.size}
          min={1}
          max={99}
          onCommit={(size) => onChange({ ...draft, size })}
        />
      </div>
    </>
  );
}
