/** A mouse wheel moves at least this far per notch. Smaller steps come from a trackpad. */
const NOTCH_PX = 40;
/** A trackpad swipe has ended when nothing came for this long. */
const PAUSE_MS = 180;
/** The shortest time between two pages, so that a fast wheel does not skip past them. */
const MIN_GAP_MS = 60;
/** What one step is worth in pixels, when the browser counts in pixels, lines or pages. */
const PIXELS_PER_UNIT = [1, 33, 100];

/** The wheel turns one page per notch. A trackpad sends many small steps, so one swipe turns one page. Gives a way to stop. */
export function watchWheel(
  area: HTMLElement,
  stage: HTMLElement,
  turn: (step: number) => void,
): () => void {
  let lastEventAt = 0;
  let lastTurnAt = 0;
  let swipedPx = 0;
  let swipeTurned = false;

  /** Adds a small step to the trackpad swipe. Gives true at the moment the swipe is far enough to turn the page. */
  const swipeCompletes = (delta: number) => {
    swipedPx += delta;
    if (swipeTurned || Math.abs(swipedPx) < NOTCH_PX) {
      return false;
    }
    swipeTurned = true;
    return true;
  };

  const onWheel = (event: WheelEvent) => {
    const isZooming = event.ctrlKey;
    const isSideways = event.shiftKey || !event.deltaY;
    const stageScrolls = stage.scrollHeight > stage.clientHeight + 1; // in a narrow window
    if (isZooming || isSideways || stageScrolls) {
      return;
    }
    event.preventDefault();

    const now = performance.now();
    if (now - lastEventAt > PAUSE_MS) {
      swipedPx = 0;
      swipeTurned = false;
    }
    lastEventAt = now;

    const delta = event.deltaY * PIXELS_PER_UNIT[event.deltaMode];
    const isNotch = Math.abs(delta) >= NOTCH_PX;
    if (isNotch ? now - lastTurnAt >= MIN_GAP_MS : swipeCompletes(delta)) {
      lastTurnAt = now;
      turn(Math.sign(delta));
    }
  };

  area.addEventListener('wheel', onWheel, { passive: false }); // passive listeners cannot prevent the default
  return () => area.removeEventListener('wheel', onWheel);
}
