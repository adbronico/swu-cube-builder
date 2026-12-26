import { useState } from 'react';
import { groupsOf } from '../../logic/card-groups.ts';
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

interface Preview {
  card: Card;
  /** Where the line is that the mouse points at. */
  lineTop: number;
}

/** Every card in the cube. Pointing at one shows its picture, and clicking it opens its details. */
export function CubeCards() {
  const { cube } = useCubeCards();
  const [preview, setPreview] = useState<Preview | null>(null);
  const groups = groupsOf(cube);

  if (!groups.length) {
    return (
      <p className="dim">
        Click a card to add it to your cube. Click it again to rule it out, and a third time to undo
        that.
      </p>
    );
  }

  const showDetails = (card: Card) => {
    setPreview(null);
    openDialog({ kind: 'details', id: card.id });
  };

  return (
    <div onMouseLeave={() => setPreview(null)}>
      {groups.map(({ name, count, parts }) => (
        <section key={name}>
          <h2 className="group">
            <span>{name}</span>
            <span>{count}</span>
          </h2>
          {parts.map((part) => (
            <CostBox key={part.title} title={part.title} count={part.count}>
              {part.cards.map((card) => (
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

function previewTop(lineTop: number): number {
  const lowest = innerHeight - PREVIEW_HEIGHT_PX;
  return Math.max(10, Math.min(lowest, lineTop - PREVIEW_ABOVE_PX));
}
