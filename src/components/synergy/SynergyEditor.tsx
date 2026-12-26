import { useState } from 'react';
import { useLeaveWarning } from '../../hooks/useLeaveWarning.ts';
import { newGroup } from '../../logic/synergy.ts';
import {
  editDraft,
  isUnsaved,
  saveDraft,
  undoDraft,
  type SynergyDraft,
} from '../../state/synergy-draft.ts';
import { toast } from '../../state/toast.ts';
import { showBuilder } from '../../state/view.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { FindCards } from './FindCards.tsx';
import { GroupCards } from './GroupCards.tsx';
import { SynergyFields } from './SynergyFields.tsx';

/** Making and changing the synergy groups. */
export function SynergyEditor({ draft }: { draft: SynergyDraft }) {
  const { groups, past } = draft;
  const [openId, setOpenId] = useState<string>();
  const [isAdding, setIsAdding] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState('');
  // Chosen here, because both lists of cards use it.
  const [trait, setTrait] = useState('');
  const open = groups.find((item) => item.id === openId) ?? groups[0];
  const unsaved = isUnsaved(draft);
  useLeaveWarning(unsaved);

  const add = () => {
    const item = newGroup();
    editDraft((old) => [...old, item]);
    setOpenId(item.id);
    setIsAdding(true);
  };
  const save = async () => {
    setIsSaving(true);
    const failure = await saveDraft();
    setIsSaving(false);
    setProblem(failure ?? '');
    if (!failure) {
      toast('Groups saved for everyone');
    }
  };

  return (
    <main className="shared">
      <header className="shared-bar">
        <div className="shared-actions">
          <button onClick={showBuilder}>My cubes</button>
          <button disabled={!past.length} onClick={undoDraft}>
            Undo
          </button>
          <button className="main-action" disabled={!unsaved || isSaving} onClick={save}>
            {isSaving ? 'Saving…' : 'Save for everyone'}
          </button>
        </div>
      </header>
      <h1>Synergy groups</h1>
      <p className="over" role="alert">
        {problem}
      </p>
      <ButtonGroup label="Group to change">
        {groups.map((item) => (
          <Toggle key={item.id} on={item === open} onClick={() => setOpenId(item.id)}>
            {item.name || 'No name'} <span className="small">{item.cards.length}</span>
          </Toggle>
        ))}
        <button onClick={add}>+ New group</button>
      </ButtonGroup>
      {open ? (
        <>
          <SynergyFields key={open.id} item={open} groups={groups} />
          <ButtonGroup label="Cards to show">
            <Toggle on={isAdding} onClick={() => setIsAdding(true)}>
              Find cards
            </Toggle>
            <Toggle on={!isAdding} onClick={() => setIsAdding(false)}>
              In this group ({open.cards.length})
            </Toggle>
          </ButtonGroup>
          {isAdding ? (
            <FindCards item={open} trait={trait} setTrait={setTrait} />
          ) : (
            <GroupCards item={open} trait={trait} />
          )}
        </>
      ) : (
        <p className="dim">There are no groups yet. Make the first one.</p>
      )}
    </main>
  );
}
