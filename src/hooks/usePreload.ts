import { useEffect } from 'react';

const DELAY_MS = 250;

/** Fetches the next page's pictures, so that they are ready before it is turned to. */
export function usePreload(sources: string[]): void {
  // Effects compare their inputs by identity, and a list is a new one each time. Text is compared by its contents.
  const key = sources.join('\n');

  useEffect(() => {
    let images: HTMLImageElement[] = [];
    // Waits a moment, so that turning pages quickly does not fetch every page on the way.
    const timer = setTimeout(() => {
      images = key.split('\n').filter(Boolean).map(fetchImage);
    }, DELAY_MS);

    return () => {
      clearTimeout(timer);
      images.forEach(stopFetching);
    };
  }, [key]);
}

function fetchImage(src: string): HTMLImageElement {
  const image = new Image();
  image.src = src;
  return image;
}

function stopFetching(image: HTMLImageElement): void {
  if (!image.complete) {
    image.removeAttribute('src');
  }
}
