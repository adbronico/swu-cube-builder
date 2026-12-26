import { useState } from 'react';
import { cardsOf, sorter } from '../../logic/cards.ts';
import { countOf } from '../../logic/cube.ts';
import { openDialog } from '../../state/dialog.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';
import { CostBox } from './CostBox.tsx';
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
  { name: 'Ground units', includes: (card) => card.type === 'unit' && card.arena === 'ground' },
  { name: 'Space units', includes: (card) => card.type === 'unit' && card.arena === 'space' },
  { name: 'Events', includes: (card) => card.type === 'event' },
  { name: 'Upgrades', includes: (card) => card.type === 'upgrade' },
];

interface Preview {
  card: Card;
  /** Where the line is that the mouse points at. */
  lineTop: number;
}

/** Every card in the cube. Pointing at one shows its picture, and clicking it opens its details. */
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
    list: cards.filter(includes).sort(sorter('cost')),
  })).filter(({ list }) => list.length);

  const showDetails = (card: Card) => {
    setPreview(null);
    openDialog({ kind: 'details', id: card.id });
  };

  return (
    <div onMouseLeave={() => setPreview(null)}>
      {groups.map(({ name, list }) => (
        <section key={name}>
          <h2 className="group">
            <span>{name}</span>
            <span>{countAll(list)}</span>
          </h2>
          {byCost(list).map(({ cost, cards: sameCost }) => (
            <CostBox key={cost} cost={cost} count={countAll(sameCost)}>
              {sameCost.map((card) => (
                <CubeCardLine
                  key={card.id}
                  card={card}
                  count={countOf(cube, card.id)}
                  onHover={(lineTop) => setPreview({ card, lineTop })}
                  onClick={() => showDetails(card)}
                />
              ))}
            </CostBox>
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

/** Bases are listed with a cost of 0, but nobody pays for them. */
const costOf = (card: Card) => (card.type === 'base' ? null : card.cost);

/** Splits a list into the cards of each cost, in the order the list has them. */
function byCost(list: Card[]): { cost: number | null; cards: Card[] }[] {
  const costs = [...new Set(list.map(costOf))];
  return costs.map((cost) => ({ cost, cards: list.filter((card) => costOf(card) === cost) }));
}

function previewTop(lineTop: number): number {
  const lowest = innerHeight - PREVIEW_HEIGHT_PX;
  return Math.max(10, Math.min(lowest, lineTop - PREVIEW_ABOVE_PX));
}
