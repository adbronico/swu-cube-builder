/** How far a finger moves before it is clear whether it swipes or scrolls. */
const DECIDE_PX = 10;
/** A swipe this long turns the page. A quick flick may be shorter. */
const TURN_PX = 70;
const FLICK_PX = 30;
const FLICK_MS = 250;
/** Browsers send a click after a touch. One that comes this soon after a swipe is ignored. */
const IGNORE_CLICK_MS = 350;
const SLIDE_BACK_MS = 150;
const SLIDE_IN_MS = 180;

interface Swipe {
  startX: number;
  startY: number;
  startedAt: number;
  /** How far the finger is to the right of where it started. */
  distance: number;
  /** False until it is clear that the finger is not scrolling. */
  isSideways: boolean;
}

interface Options {
  stage: HTMLElement;
  grid: HTMLElement;
  /** Turns the page, or gives false if there is none that way. */
  turn: (step: number) => boolean;
  canTurn: (step: number) => boolean;
}

/** A sideways swipe turns the page and the cards follow the finger. Up and down still scroll. Gives a way to stop. */
export function watchSwipes({ stage, grid, turn, canTurn }: Options): () => void {
  let swipe: Swipe | null = null;
  let swipedAt = -Infinity;

  /** Moves the cards to this distance from their place, over this time. */
  const slideTo = (distance: number, ms = 0) => {
    grid.style.transition = ms ? `transform ${ms}ms ease-out` : '';
    grid.style.transform = distance ? `translateX(${distance}px)` : '';
  };

  const cancel = () => {
    if (swipe?.isSideways) {
      slideTo(0, SLIDE_BACK_MS);
    }
    swipe = null;
  };

  const onTouchStart = (event: TouchEvent) => {
    cancel();
    if (event.touches.length > 1) {
      return; // zooming
    }
    const [{ clientX, clientY }] = event.touches;
    swipe = {
      startX: clientX,
      startY: clientY,
      startedAt: event.timeStamp,
      distance: 0,
      isSideways: false,
    };
  };

  const onTouchMove = (event: TouchEvent) => {
    if (!swipe) {
      return;
    }
    const x = event.touches[0].clientX - swipe.startX;
    const y = event.touches[0].clientY - swipe.startY;

    if (!swipe.isSideways) {
      if (Math.max(Math.abs(x), Math.abs(y)) < DECIDE_PX) {
        return;
      }
      if (Math.abs(x) < Math.abs(y) * 1.2) {
        swipe = null; // scrolling
        return;
      }
      swipe.isSideways = true;
    }

    swipe.distance = x;
    slideTo(canTurn(-Math.sign(x)) ? x : x / 4); // resists when there is no page that way
  };

  const onTouchEnd = (event: TouchEvent) => {
    const finished = swipe;
    swipe = null;
    if (!finished?.isSideways) {
      return;
    }
    swipedAt = performance.now();

    const step = -Math.sign(finished.distance); // swiping to the left goes forward
    const length = Math.abs(finished.distance);
    const isFlick = length > FLICK_PX && event.timeStamp - finished.startedAt < FLICK_MS;
    const turned = (length > TURN_PX || isFlick) && turn(step);

    if (turned && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      slideTo(step * innerWidth); // the new page comes in from the side
      grid.getBoundingClientRect(); // makes the browser apply that before the slide starts
    }
    slideTo(0, SLIDE_IN_MS);
  };

  /** So that a swipe never picks a card. */
  const onClick = (event: MouseEvent) => {
    if (performance.now() - swipedAt < IGNORE_CLICK_MS) {
      event.stopPropagation();
      event.preventDefault();
    }
  };

  const listeners = new AbortController(); // removes all of them at once
  const { signal } = listeners;
  stage.addEventListener('touchstart', onTouchStart, { passive: true, signal });
  stage.addEventListener('touchmove', onTouchMove, { passive: true, signal });
  stage.addEventListener('touchend', onTouchEnd, { signal });
  stage.addEventListener('touchcancel', cancel, { signal });
  stage.addEventListener('click', onClick, { capture: true, signal });

  return () => {
    listeners.abort();
    slideTo(0);
  };
}
