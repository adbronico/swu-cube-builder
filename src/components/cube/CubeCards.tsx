import { useState } from 'react';
import { cardsOf, sorter } from '../../logic/cards.ts';
import { countOf, withCount } from '../../logic/cube.ts';
import { editCube } from '../../state/store.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';
import { CubeCardLine } from './CubeCardLine.tsx';
import { useCubeCards } from './useCubeCards.ts';

/** About as high as the preview gets, to keep it on the screen. */
const PREVIEW_HEIGHT_PX = 410;
/** How far the preview starts above the line it belongs to. */
const PREVIEW_ABOVE_PX = 150;

const GROUPS: { name: string; includes: (card: Card) => boolean }[] = [
  { name: 'Leaders', includes: (card) => card.type === 'leader' },
  { name: 'Common bases', includes: (card) => card.kind === 'base' },
  { name: 'Rare bases', includes: (card) => card.kind === 'rareBase' },
  { name: 'Units', includes: (card) => card.type === 'unit' },
  { name: 'Events', includes: (card) => card.type === 'event' },
  { name: 'Upgrades', includes: (card) => card.type === 'upgrade' },
];

interface Preview {
  card: Card;
  /** Where the line is that the mouse points at. */
  lineTop: number;
}

/** Every card in the cube. Pointing at one shows its picture, and clicking it removes it, one copy at a time. */
export function CubeCards() {
  const { cube } = useCubeCards();
  const [preview, setPreview] = useState<Preview | null>(null);
  const cards = cardsOf(cube.cards);

  if (!cards.length) {
    return (
      <p className="dim">
        Click a card to add it to your cube. Click it again to rule it out, and a third time to undo
        that.
      </p>
    );
  }

  const countAll = (list: Card[]) => list.reduce((sum, card) => sum + countOf(cube, card.id), 0);
  const groups = GROUPS.map(({ name, includes }) => ({
    name,
    list: cards.filter(includes).sort(sorter('aspect')),
  })).filter(({ list }) => list.length);

  const removeOne = (card: Card) => {
    setPreview(null);
    editCube((current) => withCount(current, card.id, countOf(current, card.id) - 1));
  };

  return (
    <div onMouseLeave={() => setPreview(null)}>
      {groups.map(({ name, list }) => (
        <section key={name}>
          <h2 className="group">
            <span>{name}</span>
            <span>{countAll(list)}</span>
          </h2>
          {list.map((card) => (
            <CubeCardLine
              key={card.id}
              card={card}
              count={countOf(cube, card.id)}
              onHover={(lineTop) => setPreview({ card, lineTop })}
              onRemove={() => removeOne(card)}
            />
          ))}
        </section>
      ))}
      {preview && (
        <div id="preview" style={{ top: previewTop(preview.lineTop) }}>
          <CardImage card={preview.card} />
        </div>
      )}
    </div>
  );
}

function previewTop(lineTop: number): number {
  const lowest = innerHeight - PREVIEW_HEIGHT_PX;
  return Math.max(10, Math.min(lowest, lineTop - PREVIEW_ABOVE_PX));
}
