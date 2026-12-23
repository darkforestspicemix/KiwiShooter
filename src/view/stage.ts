/**
 * The stage: the rectangle of the page the game is drawn on, always landscape on phones and tablets.
 * Held upright, the page itself is turned a quarter (iPhones don't let a page lock the screen's orientation), so
 * nothing in the game may ask the window for its size or a touch for its page position: both come from here.
 */

export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Stage {
  /** Size on the page (CSS pixels). */
  cssWidth: number;
  cssHeight: number;
  /** Size the game counts in. Small screens count finer, so the same layouts fit. */
  width: number;
  height: number;
  /** Game pixels per CSS pixel. */
  scale: number;
  /** Turned a quarter clockwise, because the screen is upright. */
  turned: boolean;
  /** Game pixels to keep clear of along each edge: notch, rounded corners, home bar. */
  safe: Insets;
}

/** Touch screens never count fewer game pixels down the screen than this. */
export const MIN_HEIGHT = 600;

/** Works out the stage for a window. `insets` are the window's own unsafe edges, in CSS pixels. */
export function layoutStage(winW: number, winH: number, touch: boolean, insets: Insets = NONE): Stage {
  const turned = touch && winH > winW;
  const [cssWidth, cssHeight] = turned ? [winH, winW] : [winW, winH];
  const scale = touch ? Math.max(1, MIN_HEIGHT / Math.max(1, cssHeight)) : 1;
  // Turned clockwise, the stage's left edge lies along the top of the screen, and so on round.
  const i = turned ? { left: insets.top, top: insets.right, right: insets.bottom, bottom: insets.left } : insets;
  return {
    cssWidth,
    cssHeight,
    width: Math.floor(cssWidth * scale),
    height: Math.floor(cssHeight * scale),
    scale,
    turned,
    safe: { left: i.left * scale, right: i.right * scale, top: i.top * scale, bottom: i.bottom * scale },
  };
}

/** A point on the page (CSS pixels) as a point on the stage (game pixels). */
export function pageToStage(s: Stage, x: number, y: number): { x: number; y: number } {
  return s.turned ? { x: y * s.scale, y: (s.cssHeight - x) * s.scale } : { x: x * s.scale, y: y * s.scale };
}

const NONE: Insets = { left: 0, right: 0, top: 0, bottom: 0 };

let touch: boolean | null = null;

/** Played with fingers: phones and tablets. A laptop with a touch screen still counts as a computer. */
export function isTouch(): boolean {
  return (touch ??= !!globalThis.matchMedia?.('(pointer: coarse)').matches && (globalThis.navigator?.maxTouchPoints ?? 0) > 0);
}

let current: Stage | null = null;
const listeners = new Set<(s: Stage) => void>();

export function stage(): Stage {
  return (current ??= measure());
}

/** Calls back whenever the stage changes size or turns. Returns a function that stops it. */
export function onStage(fn: (s: Stage) => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

function measure(): Stage {
  if (!globalThis.window) return layoutStage(1280, 720, false);
  return layoutStage(window.innerWidth, window.innerHeight, isTouch(), readInsets());
}

function readInsets(): Insets {
  const css = getComputedStyle(document.documentElement);
  const px = (side: string) => parseFloat(css.getPropertyValue(`--safe-${side}`)) || 0;
  return { left: px('left'), right: px('right'), top: px('top'), bottom: px('bottom') };
}

/** Keeps `el` (which holds every canvas) laid over the window as the stage. */
export function mountStage(el: HTMLElement): void {
  const place = () => {
    const s = measure();
    const same = current && JSON.stringify(current) === JSON.stringify(s) && el.style.width;
    current = s;
    if (same) return;
    Object.assign(el.style, {
      width: `${s.cssWidth}px`,
      height: `${s.cssHeight}px`,
      left: s.turned ? `${s.cssHeight}px` : '0',
      transform: s.turned ? 'rotate(90deg)' : 'none',
    });
    for (const fn of [...listeners]) fn(s);
  };
  // iOS reports the old size for a moment after a turn, so look again a little later.
  const soon = () => {
    place();
    for (const ms of [120, 400, 900]) setTimeout(place, ms);
  };
  window.addEventListener('resize', isTouch() ? soon : place);
  window.addEventListener('orientationchange', soon);
  document.addEventListener('fullscreenchange', soon);
  place();
}

/**
 * Full screen and locked to landscape, where the browser allows it (Android). Browsers only accept this when a finger
 * lifts, while the game's buttons answer when it lands: so ask now, and it happens as the same tap ends.
 */
export function goFullscreen(): void {
  if (!isTouch() || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  const go = async () => {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.('landscape');
    } catch {
      /* not allowed here: the stage turns itself instead */
    }
  };
  window.addEventListener('touchend', () => void go(), { once: true, capture: true });
}
