import { useLayoutEffect, useRef, type ReactNode } from 'react';
import './_sticky-title.css';

/**
 * Review change: a record's title (a task, a quote, a project; the pro's job page too) stays at the top while the page
 * scrolls, and the tabs stop right under it. What else sticks (the tabs, Actions, the quotes' names over the comparison)
 * reads how far down to stop from --hc-title-h, set here on the page around it: the title's height, more when a long one
 * takes two lines.
 */
export function StickyTitle({ className, children }: { className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const page = el?.parentElement;
    if (!el || !page) return;
    // 8px between it and the tabs
    const measure = () => page.style.setProperty('--hc-title-h', `${el.offsetHeight + 8}px`);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => (watch.disconnect(), void page.style.removeProperty('--hc-title-h'));
  }, []);
  return (
    <div ref={box} className={className ? `hc-sticky-title ${className}` : 'hc-sticky-title'}>
      {children}
    </div>
  );
}
