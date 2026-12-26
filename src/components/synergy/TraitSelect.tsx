import { useId, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { TraitCount } from '../../logic/synergy.ts';
import { cap } from '../../logic/text.ts';
import { Section } from '../shared/Section.tsx';
import { optionAfter } from './option-after.ts';

interface Props {
  title: string;
  traits: TraitCount[];
  /** The trait picked, which may be one from another menu, or an empty text for none. */
  value: string;
  onChange: (trait: string) => void;
}

/**
 * A menu of traits, with how many cards pay off and have each. The browser's own menus cannot line up the counts on the
 * right.
 */
export function TraitSelect({ title, traits, value, onChange }: Props) {
  const id = useId();
  const options: (Partial<TraitCount> & { trait: string })[] = [{ trait: '' }, ...traits];
  const picked = Math.max(
    0,
    options.findIndex(({ trait }) => trait === value),
  );
  /** The option that the keyboard is at, or null while the menu is closed. */
  const [active, setActive] = useState<number | null>(null);
  const isOpen = active !== null;

  const pick = (index: number) => {
    setActive(null);
    if (index !== picked) {
      onChange(options[index].trait);
    }
  };
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus(); // Safari does not, and leaving the button is what closes the menu
    setActive(isOpen ? null : picked);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.key === 'Tab') {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); // it would also count as a click
      return isOpen ? pick(active) : setActive(picked);
    }
    if (event.key === 'Escape') {
      return setActive(null);
    }
    const next = optionAfter(
      event.key,
      active ?? picked,
      options.map(({ trait }) => trait),
    );
    if (next !== null) {
      event.preventDefault(); // the page would scroll
      setActive(isOpen || event.key.length === 1 ? next : picked);
    }
  };

  return (
    <Section title={title}>
      <div className="trait-select">
        <button
          role="combobox"
          aria-label={title}
          aria-expanded={isOpen}
          aria-controls={`${id}list`}
          aria-activedescendant={isOpen ? `${id}${active}` : undefined}
          onClick={toggle}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {cap(options[picked].trait) || 'Any'}
        </button>
        {/* Pressing the mouse in the list must not take the focus from the button. */}
        <div
          id={`${id}list`}
          role="listbox"
          tabIndex={-1}
          aria-label={title}
          hidden={!isOpen}
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map(({ trait, payoffs, having }, index) => (
            <button
              key={trait}
              id={`${id}${index}`}
              ref={index === active ? showOption : undefined}
              role="option"
              tabIndex={-1} // the arrow keys lead here instead
              aria-selected={index === picked}
              aria-label={
                trait ? `${cap(trait)}, ${payoffs} likely payoffs, ${having} have it` : undefined
              }
              className={index === active ? 'active' : undefined}
              onClick={() => pick(index)}
            >
              <span>{cap(trait) || 'Any'}</span>
              <span>{trait && `(${payoffs} / ${having})`}</span>
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}

/** Scrolls the list to the option that the keyboard is at. */
const showOption = (option: HTMLElement | null) => option?.scrollIntoView({ block: 'nearest' });
