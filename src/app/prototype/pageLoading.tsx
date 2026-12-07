import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

/**
 * Review change: every page plays a short load when it opens, like X02 Loading and skeletons. For LOAD_MS the page's
 * content area (the web shell's main column, or the phone's body) shows skeletons shaped like that page: the page is
 * laid out underneath with its text hidden, then each line of text becomes a grey bar the length of the line, and each
 * picture, icon, button, checkbox, switch, pill and avatar becomes a grey block of its size and corner radius. Cards,
 * tables, text fields and dividers keep their own outlines, so the skeleton matches the content it stands for. The shell itself
 * (side menu, top bar, phone header, tab bar) stays. Then the real page shows, with nothing moving.
 * Only a change of page plays it (new path), not a change of ?state, ?task or other query. Skipped on X02 (it has its
 * own load) and C92 (a dialog over the task page). Turned off with the "Page loading" switch on the Prototype
 * shortcuts card; remembered in this browser. Prototype only: nothing is actually fetched.
 */
export const LOAD_MS = 600;
const SKIP = new Set(['X02', 'C92']);

const KEY = 'hc-proto-page-loading';
const listeners = new Set<() => void>();
const read = () => {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
};
let on = read();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function setPageLoading(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? '1' : '0');
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((fn) => fn());
}

export const usePageLoadingSetting = () => useSyncExternalStore(subscribe, () => on, () => on);

/** The content area of whichever shell the page uses */
const findBody = () => document.querySelector<HTMLElement>('.hc-web-shell__main, .hc-mobile-shell__body');

/** Shown as one solid block (the text and pictures inside them aren't measured separately). Text fields aren't:
 *  they keep their own outline, with the text in them hidden */
const BLOCK = [
  'img',
  'svg',
  'video',
  'canvas',
  'iframe',
  'button',
  'input[type="checkbox"]',
  'input[type="radio"]',
  'input[type="range"]',
  '[role="switch"]',
  '[role="img"]',
  '[class*="pill"]',
  '[class*="avatar"]',
  '[class*="chip"]',
  '[class*="badge"]',
].join(',');

type Shape = { x: number; y: number; w: number; h: number; r: string; kind: 'line' | 'block' };

const MAX_SHAPES = 600;

/** The skeleton shapes for what's in `root`, in `root`'s own coordinates (scroll included) */
function measure(root: HTMLElement, layer: HTMLElement | null): Shape[] {
  const base = root.getBoundingClientRect();
  const ox = root.scrollLeft - base.left - root.clientLeft;
  const oy = root.scrollTop - base.top - root.clientTop;
  const shapes: Shape[] = [];
  const visible = (r: DOMRect) => r.width >= 2 && r.height >= 4 && r.bottom > 0 && r.top < window.innerHeight * 2;

  const blocks: Element[] = [];
  root.querySelectorAll(BLOCK).forEach((el) => {
    if (layer?.contains(el)) return;
    if (blocks.some((b) => b.contains(el))) return; // an icon inside a button: the button covers it
    const r = el.getBoundingClientRect();
    if (!visible(r) || getComputedStyle(el).visibility === 'hidden') return;
    // A big button is a card (Home's quick actions): keep its outline and shape what's inside it
    if (el.tagName === 'BUTTON' && r.width > 160 && r.height > 64) return;
    blocks.push(el);
    const radius = getComputedStyle(el).borderRadius;
    const small = r.width <= 32 && r.height <= 32;
    shapes.push({
      x: r.left + ox,
      y: r.top + oy,
      w: r.width,
      h: r.height,
      r: small && radius === '0px' ? '6px' : radius,
      kind: 'block',
    });
  });
  // Pictures set as backgrounds (hero photos)
  root.querySelectorAll<HTMLElement>('*').forEach((el) => {
    if (shapes.length > MAX_SHAPES || layer?.contains(el) || blocks.some((b) => b.contains(el))) return;
    const s = getComputedStyle(el);
    if (!s.backgroundImage.includes('url(')) return;
    const r = el.getBoundingClientRect();
    if (!visible(r)) return;
    blocks.push(el);
    shapes.push({ x: r.left + ox, y: r.top + oy, w: r.width, h: r.height, r: s.borderRadius, kind: 'block' });
  });

  // Each line of text: one bar the length of the line, a little shorter than the line's height
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode(); n && shapes.length < MAX_SHAPES; n = walker.nextNode()) {
    if (!n.textContent?.trim()) continue;
    const parent = n.parentElement;
    if (!parent || layer?.contains(parent) || blocks.some((b) => b.contains(parent))) continue;
    if (getComputedStyle(parent).visibility === 'hidden') continue;
    range.selectNodeContents(n);
    for (const r of Array.from(range.getClientRects())) {
      if (!visible(r)) continue;
      const h = Math.max(8, Math.min(r.height * 0.62, 22));
      shapes.push({ x: r.left + ox, y: r.top + oy + (r.height - h) / 2, w: r.width, h, r: '4px', kind: 'line' });
    }
  }
  return shapes;
}

/** Render with key={pathname}: plays the load once for each page opened */
export function PageLoading({ code }: { code: string }) {
  const enabled = usePageLoadingSetting();
  const active = enabled && !SKIP.has(code);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [done, setDone] = useState(false);

  // Find the shell's content area (lazy screens may take a frame or two to appear)
  useLayoutEffect(() => {
    if (!active) return;
    let frame = 0;
    const start = performance.now();
    const look = () => {
      const el = findBody();
      if (el) setTarget(el);
      else if (performance.now() - start < LOAD_MS) frame = requestAnimationFrame(look); // a page with no shell: skip
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [active]);

  // Hide the page's text and pictures while the skeletons show, then let it through
  useLayoutEffect(() => {
    if (!target || done) return;
    target.classList.add('hc-page-loading');
    target.setAttribute('aria-busy', 'true');
    return () => {
      target.classList.remove('hc-page-loading');
      target.removeAttribute('aria-busy');
    };
  }, [target, done]);

  // Shape the skeletons from the page as laid out; again a few times in case it shifts while it settles
  useLayoutEffect(() => {
    if (!target || done) return;
    setShapes(measure(target, layer));
    const timers = [80, 200, 380].map((ms) => window.setTimeout(() => setShapes(measure(target, layer)), ms));
    return () => timers.forEach(clearTimeout);
  }, [target, layer, done]);

  useEffect(() => {
    if (!target) return;
    const t = window.setTimeout(() => setDone(true), LOAD_MS);
    return () => window.clearTimeout(t);
  }, [target]);

  if (!active || !target || done) return null;
  return createPortal(
    <div ref={setLayer} className="hc-page-skeleton" role="status" aria-label="Loading page">
      {shapes.map((s, i) => (
        <span
          key={i}
          className={`hc-page-skeleton__shape hc-page-skeleton__shape--${s.kind} hc-skeleton-card__shape`}
          style={{ left: s.x, top: s.y, width: s.w, height: s.h, borderRadius: s.r }}
        />
      ))}
    </div>,
    target,
  );
}
