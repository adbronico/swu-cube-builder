// Turning pages with the mouse wheel, a trackpad, a finger or the arrow keys.
import { currentPage, goTo, lastPage, phone } from './grid.js';
import { $ } from './util.js';

const turn = (step) => goTo(currentPage() + step);

/** The wheel turns one page per notch. A trackpad sends many small steps, so one swipe turns one page. */
function watchWheel() {
  const NOTCH = 40, PAUSE_MS = 180, MIN_GAP_MS = 60, UNIT = [1, 33, 100]; // pixels, lines, pages
  let sum = 0, last = 0, turned = 0, swipeDone = false;
  $('main').addEventListener('wheel', (e) => {
    const stage = $('#stage'), scrolls = stage.scrollHeight > stage.clientHeight + 1;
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
  }, { passive: false });
}

/** On the phone layout, a sideways swipe turns the page and the cards follow the finger. Up and down still scroll. */
function watchSwipes() {
  const DECIDE_PX = 10, TURN_PX = 70, FLICK_PX = 30, FLICK_MS = 250, IGNORE_CLICK_MS = 350;
  const stage = $('#stage'), grid = $('#grid');
  let swipe = null, swipedAt = -Infinity;
  const slide = (x, ms = 0) => {
    grid.style.transition = ms ? `transform ${ms}ms ease-out` : '';
    grid.style.transform = x ? `translateX(${x}px)` : '';
  };
  stage.addEventListener('touchstart', (e) => {
    if (swipe?.sideways) slide(0, 150);
    const [touch] = e.touches;
    swipe = phone.matches && e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, start: e.timeStamp, dx: 0, sideways: false } : null;
  }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (!swipe) return;
    const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
    if (!swipe.sideways) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_PX) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { swipe = null; return; } // scrolling
      swipe.sideways = true;
    }
    swipe.dx = dx;
    const atEnd = currentPage() === (dx > 0 ? 0 : lastPage());
    slide(atEnd ? dx / 4 : dx); // resists when there is no page that way
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    const done = swipe;
    swipe = null;
    if (!done?.sideways) return;
    swipedAt = performance.now();
    const step = -Math.sign(done.dx), before = currentPage(), far = Math.abs(done.dx);
    if (far > TURN_PX || (far > FLICK_PX && e.timeStamp - done.start < FLICK_MS)) turn(step);
    if (currentPage() !== before && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      slide(step * innerWidth); // the new page comes in from the side
      grid.getBoundingClientRect(); // makes the browser apply that before the slide starts
    }
    slide(0, 180);
  });
  stage.addEventListener('touchcancel', () => {
    if (swipe?.sideways) slide(0, 150);
    swipe = null;
  });
  stage.addEventListener('click', (e) => { // a swipe never picks a card
    if (performance.now() - swipedAt < IGNORE_CLICK_MS) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

/** Left and right turn the page, except while editing text or in a dialog. */
function watchArrows() {
  document.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const editing = e.target.tagName === 'INPUT' && e.target.value;
    if (!step || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || editing || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    turn(step);
  });
}

export function watchGestures() {
  watchWheel();
  watchSwipes();
  watchArrows();
}
