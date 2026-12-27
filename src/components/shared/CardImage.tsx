import { useEffect, useRef, useState } from 'react';
import type { Card } from '../../types.ts';
import { TextCard } from './TextCard.tsx';
import { imageOf } from './image-source.ts';

interface Props {
  card: Card;
  /** Whether to show a leader's deployed side. */
  back?: boolean;
  /** Whether to wait with loading until the picture comes near the screen, for a page with hundreds of them. */
  lazy?: boolean;
}

/** A card's picture, or its text card if it has none. */
export function CardImage({ card, back = false, lazy = false }: Props) {
  const src = imageOf(card, back);
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || src === failedSrc) {
    return <TextCard card={card} back={back} />;
  }

  const landscape = isLandscape(card, back);
  // The key gives each address a new picture, so that the old card never shows while the next one loads.
  const picture = (
    <Picture
      key={src}
      src={src}
      name={card.name}
      landscape={landscape}
      lazy={lazy}
      onFail={() => setFailedSrc(src)}
    />
  );
  if (!landscape) {
    return picture;
  }
  return <span className={back ? 'landscape back' : 'landscape'}>{picture}</span>;
}

/** Leader fronts and bases are landscape. So is the other side of the one leader that never becomes a unit. */
function isLandscape(card: Card, back: boolean): boolean {
  return back ? !card.arena : card.type === 'leader' || card.type === 'base';
}

interface PictureProps {
  src: string;
  name: string;
  landscape: boolean;
  lazy: boolean;
  onFail: () => void;
}

function Picture({ src, name, landscape, lazy, onFail }: PictureProps) {
  const image = useRef<HTMLImageElement>(null);
  const [look, setLook] = useState('');

  // Stops the download once the page is turned, so that holding an arrow key does not hold up the page you stop on.
  // React has no way to do that, so it is done to the element itself.
  useEffect(() => {
    const element = image.current!;
    if (!element.getAttribute('src')) {
      element.src = src; // the effect ran again, after it stopped the download
    }
    return () => {
      if (!element.complete) {
        element.removeAttribute('src');
      }
    };
  }, [src]);

  // The publisher stores most landscape cards on their side. They are turned once their shape is known.
  const onLoad = () => {
    if (!landscape) {
      return;
    }
    const { naturalWidth, naturalHeight } = image.current!;
    setLook(naturalHeight > naturalWidth ? 'ready turned' : 'ready');
  };

  return (
    <img
      ref={image}
      loading={lazy ? 'lazy' : undefined} // before the address, or some browsers start loading at once
      src={src}
      alt={name}
      className={look}
      onLoad={onLoad}
      onError={onFail}
    />
  );
}
