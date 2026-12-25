// Turning pages with the mouse wheel, a trackpad, a finger or the arrow keys.
import { useEffect, useEffectEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';

interface Options {
  /** Where the wheel turns pages. */
  area: RefObject<HTMLElement | null>;
  /** The part that scrolls, where swipes turn pages. */
  stage: RefObject<HTMLElement | null>;
  /** The cards, which follow the finger. */
  grid: RefObject<HTMLElement | null>;
  page: number;
  lastPage: number;
  goTo: (page: number) => void;
  phone: boolean;
}

export function usePageTurning({ area, stage, grid, page, lastPage, goTo, phone }: Options): void {
  /** Turns the page and shows it at once. Gives false if there is no page that way. */
  const turn = useEffectEvent((step: number) => {
    if (page + step < 0 || page + step > lastPage) return false;
    flushSync(() => goTo(page + step));
    return true;
  });
  const canTurn = useEffectEvent((step: number) => page + step >= 0 && page + step <= lastPage);

  useEffect(() => watchWheel(area.current!, stage.current!, (step) => turn(step)), [area, stage]);
  useEffect(() => watchArrows((step) => turn(step)), []);
  useEffect(() => (phone ? watchSwipes(stage.current!, grid.current!, (step) => turn(step), (step) => canTurn(step)) : undefined), [phone, stage, grid]);
}

/** The wheel turns one page per notch. A trackpad sends many small steps, so one swipe turns one page. */
function watchWheel(area: HTMLElement, stage: HTMLElement, turn: (step: number) => void) {
  const NOTCH = 40, PAUSE_MS = 180, MIN_GAP_MS = 60, UNIT = [1, 33, 100]; // pixels, lines, pages
  let sum = 0, last = 0, turned = 0, swipeDone = false;
  const onWheel = (e: WheelEvent) => {
    const scrolls = stage.scrollHeight > stage.clientHeight + 1;
    if (e.ctrlKey || e.shiftKey || !e.deltaY || scrolls) return; // zooming, or a narrow window that scrolls
    e.preventDefault();
    const now = performance.now(), delta = e.deltaY * UNIT[e.deltaMode];
    if (now - last > PAUSE_MS) { sum = 0; swipeDone = false; }
    last = now;
    if (Math.abs(delta) >= NOTCH) {
      if (now - turned < MIN_GAP_MS) return;
    } else {
      sum += delta;
      if (swipeDone || Math.abs(sum) < NOTCH) return;
      swipeDone = true;
    }
    turned = now;
    turn(Math.sign(delta));
  };
  area.addEventListener('wheel', onWheel, { passive: false });
  return () => area.removeEventListener('wheel', onWheel);
}

/** Left and right turn the page, except while editing text or in a dialog. */
function watchArrows(turn: (step: number) => void) {
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const editing = e.target instanceof HTMLInputElement && e.target.value;
    if (!step || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || editing || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    turn(step);
  };
  document.addEventListener('keydown', onKeyDown);
  return () => document.removeEventListener('keydown', onKeyDown);
}

/** A sideways swipe turns the page and the cards follow the finger. Up and down still scroll. */
function watchSwipes(stage: HTMLElement, grid: HTMLElement, turn: (step: number) => boolean, canTurn: (step: number) => boolean) {
  const DECIDE_PX = 10, TURN_PX = 70, FLICK_PX = 30, FLICK_MS = 250, IGNORE_CLICK_MS = 350;
  let swipe: { x: number; y: number; start: number; dx: number; sideways: boolean } | null = null;
  let swipedAt = -Infinity;
  const slide = (x: number, ms = 0) => {
    grid.style.transition = ms ? `transform ${ms}ms ease-out` : '';
    grid.style.transform = x ? `translateX(${x}px)` : '';
  };
  const listeners = new AbortController(), { signal } = listeners;

  stage.addEventListener('touchstart', (e) => {
    if (swipe?.sideways) slide(0, 150);
    const [touch] = e.touches;
    swipe = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, start: e.timeStamp, dx: 0, sideways: false } : null;
  }, { passive: true, signal });

  stage.addEventListener('touchmove', (e) => {
    if (!swipe) return;
    const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
    if (!swipe.sideways) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_PX) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { swipe = null; return; } // scrolling
      swipe.sideways = true;
    }
    swipe.dx = dx;
    slide(canTurn(-Math.sign(dx)) ? dx : dx / 4); // resists when there is no page that way
  }, { passive: true, signal });

  stage.addEventListener('touchend', (e) => {
    const done = swipe;
    swipe = null;
    if (!done?.sideways) return;
    swipedAt = performance.now();
    const step = -Math.sign(done.dx), far = Math.abs(done.dx);
    const turned = (far > TURN_PX || (far > FLICK_PX && e.timeStamp - done.start < FLICK_MS)) && turn(step);
    if (turned && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      slide(step * innerWidth); // the new page comes in from the side
      grid.getBoundingClientRect(); // makes the browser apply that before the slide starts
    }
    slide(0, 180);
  }, { signal });

  stage.addEventListener('touchcancel', () => {
    if (swipe?.sideways) slide(0, 150);
    swipe = null;
  }, { signal });

  stage.addEventListener('click', (e) => { // a swipe never picks a card
    if (performance.now() - swipedAt < IGNORE_CLICK_MS) { e.stopPropagation(); e.preventDefault(); }
  }, { capture: true, signal });

  return () => { listeners.abort(); slide(0); };
}
