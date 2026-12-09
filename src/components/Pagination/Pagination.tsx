import './Pagination.css';

export type PaginationProps = {
  /** Current page, counting from 1 */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  /** Names the control for screen readers, e.g. "Article pages" */
  label?: string;
  className?: string;
};

/** Page numbers to show: all of them up to 7, else the first, the last and the current page's neighbours, with gaps */
export function pageItems(page: number, pageCount: number): (number | 'gap')[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const from = Math.max(2, Math.min(page - 1, pageCount - 4));
  const to = Math.min(pageCount - 1, Math.max(page + 1, 5));
  const middle = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return [1, ...(from > 2 ? ['gap' as const] : []), ...middle, ...(to < pageCount - 1 ? ['gap' as const] : []), pageCount];
}

/**
 * HC/Pagination — no Figma component yet. Previous, page numbers, Next. It measures its own width: under 400px it
 * shows the arrows and "Page 2 of 3" instead of the numbers and the Previous / Next words.
 */
export function Pagination({ page, pageCount, onPageChange, label = 'Pages', className }: PaginationProps) {
  const go = (p: number) => onPageChange(Math.min(pageCount, Math.max(1, p)));
  return (
    <nav aria-label={label} className={['hc-pagination', className].filter(Boolean).join(' ')}>
      <div className="hc-pagination__inner">
        <button type="button" className="hc-pagination__step" aria-label="Previous page" disabled={page <= 1} onClick={() => go(page - 1)}>
          <span className="hc-pagination__arrow" aria-hidden />
          <span className="hc-pagination__step-label" aria-hidden>
            Previous
          </span>
        </button>
        <ol className="hc-pagination__pages">
          {pageItems(page, pageCount).map((p, i) =>
            p === 'gap' ? (
              <li key={`gap-${i}`} className="hc-pagination__gap" aria-hidden>
                …
              </li>
            ) : (
              <li key={p}>
                <button
                  type="button"
                  className={['hc-pagination__page', p === page && 'hc-pagination__page--current'].filter(Boolean).join(' ')}
                  aria-label={`Page ${p}`}
                  aria-current={p === page ? 'page' : undefined}
                  onClick={() => go(p)}
                >
                  {p}
                </button>
              </li>
            ),
          )}
        </ol>
        <span className="hc-pagination__status">
          Page {page} of {pageCount}
        </span>
        <button
          type="button"
          className="hc-pagination__step hc-pagination__step--next"
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => go(page + 1)}
        >
          <span className="hc-pagination__step-label" aria-hidden>
            Next
          </span>
          <span className="hc-pagination__arrow" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
