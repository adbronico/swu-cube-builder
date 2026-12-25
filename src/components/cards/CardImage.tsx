import { useEffect, useRef, useState } from 'react';
import type { Card } from '../../types.ts';
import { TextCard } from './TextCard.tsx';
import { imageOf } from './image-source.ts';

/** A card's picture, or its text card if it has none. */
export function CardImage({ card, back = false }: { card: Card; back?: boolean }) {
  const src = imageOf(card, back);
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) return <TextCard card={card} back={back} />;

  // Leader fronts and bases are landscape. So is the other side of the one leader that never becomes a unit.
  const landscape = back ? !card.arena : card.kind === 'leader' || card.type === 'base';
  const picture = <Picture key={src} src={src} name={card.name} landscape={landscape} onFail={() => setFailed(src)} />;
  return landscape ? <span className={`landscape${back ? ' back' : ''}`}>{picture}</span> : picture;
}

function Picture({ src, name, landscape, onFail }: { src: string; name: string; landscape: boolean; onFail: () => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const [look, setLook] = useState('');
  useEffect(() => {
    const img = ref.current!;
    if (!img.getAttribute('src')) img.src = src;
    // Stops the download once the page is turned, so that holding an arrow key does not hold up the page you stop on.
    return () => { if (!img.complete) img.removeAttribute('src'); };
  }, [src]);
  // The publisher stores most landscape cards on their side. They are turned once their shape is known.
  const onLoad = () => { if (landscape) setLook(ref.current!.naturalHeight > ref.current!.naturalWidth ? 'ready turned' : 'ready'); };
  return <img ref={ref} src={src} alt={name} className={look} onLoad={onLoad} onError={onFail} />;
}
