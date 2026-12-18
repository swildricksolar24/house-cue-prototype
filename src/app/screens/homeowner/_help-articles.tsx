import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Pagination } from '../../../components/Pagination/Pagination';
import type { HelpArticle, HelpSection } from '../../data/helpArticles';
import { FormDialog } from '../../shells/EditDialog';
import './_help-articles.css';

/**
 * Help article list, shared by the homeowner Help (C32, signed in and signed out) and the pro Help and support (V28).
 * Review change: the pro Popular card is formatted like the signed-out Help's Popular articles, so the list moved here.
 *
 * Each article is a row: the document icon, title and description, then Published (date), Author and Rating (five stars,
 * 1 to 5 filled, then how many rated) in columns of their own when the row is wide enough (760px), or under the
 * description when it isn't, and View at the right. Column names sit over the rows on web. View opens the article in
 * the shared dialog (centred on web, a bottom sheet on the phone; Done, Esc or a click outside closes it and focus
 * goes back to View), which ends with Was this helpful? rated with 1 to 5 stars (click, or the arrow keys), then a
 * thank-you; the rating stays while you're on the page. Search filters by title, description and author and starts
 * back on page 1; a page stepper (Pagination) sits under the last row when there's more than one page.
 */
export function useHelpArticles({
  articles,
  bodies,
  perPage,
  columns,
  startQuery,
  startArticle,
}: {
  articles: HelpArticle[];
  /** Article text by title, shown in the View dialog */
  bodies: Record<string, HelpSection[]>;
  perPage: number;
  /** Show the column names (web); the phone never has room for columns */
  columns: boolean;
  /** Review change (Help menu): a search to start with (?q=) and an article to open (?read=, its title) */
  startQuery?: string | null;
  startArticle?: string | null;
}) {
  const [query, setQueryState] = useState(startQuery ?? '');
  const [page, setPage] = useState(1);
  // The article open in the dialog (View), if any
  const [reading, setReading] = useState<HelpArticle | null>(() => articles.find((a) => a.title === startArticle) ?? null);
  // Was this helpful? answers (1 to 5) by article title; hover previews a rating
  const [helpful, setHelpful] = useState<Record<string, number>>({});
  const [hovered, setHovered] = useState(0);

  const q = query.trim().toLowerCase();
  const setQuery = (v: string) => {
    setQueryState(v);
    setPage(1);
  };
  const list = q ? articles.filter((a) => `${a.title} ${a.description} ${a.author}`.toLowerCase().includes(q)) : articles;
  const pageCount = Math.ceil(list.length / perPage);
  const current = Math.min(page, Math.max(1, pageCount));

  // Five stars (1 to 5 filled), how many readers rated, and the same as one sentence for screen readers
  const rating = (a: HelpArticle) => (
    <>
      <span className="hc-help-stars" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= a.stars ? 'hc-help-star hc-help-star--on' : 'hc-help-star'}>
            ★
          </span>
        ))}
      </span>{' '}
      <span className="hc-help-article__count" aria-hidden>
        ({a.ratings})
      </span>
      <span className="hc-visually-hidden">
        Rated {a.stars} out of 5 stars by {a.ratings} readers
      </span>
    </>
  );

  // Column names over the date, author and rating columns; only shown when the rows are wide enough for columns
  const head = (
    <div key="head" className="hc-help-article hc-help-article--head" aria-hidden>
      <div className="hc-help-article__inner">
        <span className="hc-help-article__name">Article</span>
        <span className="hc-help-article__date">Published</span>
        <span className="hc-help-article__author">Author</span>
        <span className="hc-help-article__rating">Rating</span>
      </div>
    </div>
  );

  const shown = list.slice((current - 1) * perPage, current * perPage);
  const rows: ReactNode = list.length ? (
    [
      // An empty header would add a gap between the phone's stacked rows
      columns ? head : null,
      ...shown.map((a) => (
        <div key={a.title} className="hc-help-article">
          <div className="hc-help-article__inner">
            <ListRow icon="document" title={a.title} description={a.description} />
            <span className="hc-help-article__meta">
              <span className="hc-help-article__date">
                <span className="hc-help-article__label">Published </span>
                {a.published}
              </span>
              <span className="hc-help-article__sep" aria-hidden>
                {' · '}
              </span>
              <span className="hc-help-article__author">{a.author}</span>
              <span className="hc-help-article__rating">{rating(a)}</span>
            </span>
            <Button variant="secondary" size="tiny" aria-label={`View ${a.title}`} onClick={() => setReading(a)}>
              View
            </Button>
          </div>
        </div>
      )),
    ]
  ) : (
    <p className="hc-small hc-muted">No articles match “{query.trim()}”.</p>
  );

  const stepper = pageCount > 1 && (
    <Pagination className="hc-help-pages" page={current} pageCount={pageCount} onPageChange={setPage} label="Article pages" />
  );

  const given = reading ? (helpful[reading.title] ?? 0) : 0;
  const dialog = reading && (
    <FormDialog
      title={reading.title}
      description={reading.description}
      fields={[]}
      values={{}}
      width="wide"
      submitLabel="Done"
      cancelLabel={null}
      countsAsEdit={false}
      onSave={() => setReading(null)}
      onCancel={() => setReading(null)}
    >
      <p className="hc-help-read__meta">
        <span>Published {reading.published}</span>
        <span aria-hidden>{' · '}</span>
        <span>{reading.author}</span>
        <span aria-hidden>{' · '}</span>
        <span className="hc-help-article__rating">{rating(reading)}</span>
      </p>
      <div className="hc-help-read">
        {(bodies[reading.title] ?? []).map((sec) => (
          <section key={sec.heading} className="hc-help-read__section">
            <h3 className="hc-medium-semibold">{sec.heading}</h3>
            <p className="hc-medium">{sec.text}</p>
          </section>
        ))}
      </div>
      <div className="hc-help-helpful">
        <p id="hc-help-helpful-q" className="hc-medium-semibold">
          Was this helpful?
        </p>
        <div
          className="hc-help-rate"
          role="radiogroup"
          aria-labelledby="hc-help-helpful-q"
          onMouseLeave={() => setHovered(0)}
          onKeyDown={(e) => {
            // Arrow keys move the rating, like any radio group
            const step =
              e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            const next = Math.min(5, Math.max(1, given + step));
            setHelpful((h) => ({ ...h, [reading.title]: next }));
            e.currentTarget.querySelectorAll<HTMLElement>('button')[next - 1]?.focus();
          }}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={given === n}
              aria-label={n === 1 ? '1 star' : `${n} stars`}
              tabIndex={given ? (given === n ? 0 : -1) : n === 1 ? 0 : -1}
              className={n <= (hovered || given) ? 'hc-help-rate__star hc-help-rate__star--on' : 'hc-help-rate__star'}
              onMouseEnter={() => setHovered(n)}
              onClick={() => setHelpful((h) => ({ ...h, [reading.title]: n }))}
            >
              ★
            </button>
          ))}
        </div>
        {given ? (
          <p className="hc-help-helpful__thanks" role="status">
            <Icon name="check" size={20} />
            Thanks! You rated this article {given} out of 5.
          </p>
        ) : null}
      </div>
    </FormDialog>
  );

  return { query, setQuery, searching: q !== '', rows, stepper, dialog };
}
