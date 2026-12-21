import { useRef, type PointerEvent, type ReactNode, type MouseEvent } from 'react';
import './SectionSwitcher.css';

/**
 * Review change: on the phone, swipe the section's content left or right to go to the next or previous section (the
 * section bar, SectionSwitcher.tsx, stays: it shows where you are and its ‹ › and sheet still work). The content follows
 * the finger (a mouse drag works too, for the prototype on a computer) and, past a quarter of its width or with a quick
 * flick, slides off while the next section slides in from that side; otherwise it springs back. At the first or last
 * section it only gives a little. A swipe is ignored when it starts on something that scrolls sideways (a photo strip,
 * a wide table), on a field or slider, or by the screen's edge (the phone's own Back swipe). Up-and-down scrolling is
 * left to the page. Moving sections any way (swipe, ‹ ›, the sheet) slides the new one in from the side it came from.
 */
export function SwipeSections({ index, count, onGo, children }: { index: number; count: number; onGo: (index: number) => void; children: ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; t: number; dx: number; on: boolean } | null>(null);
  const swallowClick = useRef(false);
  // Which side the section on screen came from
  const seen = useRef({ index, from: '' as '' | 'next' | 'prev' });
  if (seen.current.index !== index) seen.current = { index, from: index > seen.current.index ? 'next' : 'prev' };
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const set = (x: number, animate: boolean) => {
    const el = inner.current;
    if (!el) return;
    el.style.transition = animate && !reduce ? 'transform 0.18s ease-out' : 'none';
    el.style.transform = x ? `translateX(${x}px)` : '';
  };

  const ignore = (e: PointerEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable="true"], [data-no-swipe], [role="slider"]')) return true;
    // By the phone's edges: its own Back swipe
    const frame = (area.current?.closest('.hc-mobile-shell') ?? document.documentElement).getBoundingClientRect();
    if (e.clientX - frame.left < 24 || frame.right - e.clientX < 24) return true;
    // On something that scrolls sideways
    for (let el: HTMLElement | null = t; el && el !== area.current; el = el.parentElement) {
      const ox = getComputedStyle(el).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true;
    }
    return false;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (count < 2 || (e.pointerType === 'mouse' && e.button !== 0) || ignore(e)) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (drag.current = null);
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      d.on = true;
      area.current?.setPointerCapture(e.pointerId);
      area.current?.classList.add('is-swiping');
      window.getSelection()?.removeAllRanges();
    }
    // No section that way: it only gives a little
    const edge = (dx > 0 && index === 0) || (dx < 0 && index === count - 1);
    d.dx = edge ? dx / 4 : dx;
    set(d.dx, false);
  };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.on) return;
    area.current?.classList.remove('is-swiping');
    swallowClick.current = true;
    // (a touch may end with no click: don't hold on to it)
    window.setTimeout(() => (swallowClick.current = false), 60);
    const width = area.current?.offsetWidth ?? 320;
    const fast = Math.abs(d.dx) > 40 && Math.abs(d.dx) / Math.max(1, e.timeStamp - d.t) > 0.4;
    const to = d.dx < 0 ? index + 1 : index - 1;
    if (e.type === 'pointerup' && (Math.abs(d.dx) > width / 4 || fast) && to >= 0 && to < count) {
      set(d.dx < 0 ? -width : width, true);
      window.setTimeout(() => onGo(to), reduce ? 0 : 150);
    } else set(0, true);
  };
  // After a swipe, the click that ends it doesn't open the row it started on
  const onClickCapture = (e: MouseEvent) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div ref={area} className="hc-swipe" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={end} onPointerCancel={end} onClickCapture={onClickCapture}>
      <div key={index} ref={inner} className={seen.current.from ? `hc-swipe__inner hc-swipe__inner--from-${seen.current.from}` : 'hc-swipe__inner'}>
        {children}
      </div>
    </div>
  );
}
