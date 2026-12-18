import { useEffect, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { KIND_LABEL, RESOURCE_TOPICS, RESOURCES, resourceMeta, type Resource, type ResourceKind, type ResourceTopic } from '../../data/resources';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FormDialog } from '../../shells/EditDialog';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C96-resource-hub.css';

/**
 * C96 Resource Hub — new screen, not in Figma (review change, Dec 2026). Opened from the Help menu (shells/HelpMenu.tsx).
 * A place to learn about the home: DIY guides (time, difficulty, what you need, a safety note where it matters, steps
 * you can tick), videos (a stand-in player with chapters) and articles, each about one topic. Search (title, summary,
 * topic) and the topic and kind chips narrow the list; with nothing picked the page shows the featured video, then
 * DIY Guides, Videos and Articles in rows of cards. A card opens the resource in a pop-up; a DIY guide ends with "Rather
 * not do it yourself? Get a pro instead" (Find a Pro). A last card says more is on the way. Content in data/resources.ts.
 */

const KIND_ICON: Record<ResourceKind, IconName> = { 'DIY Guide': 'tasks', Video: 'play', Article: 'read' };
/** Each topic's colour on its cards */
const TOPIC_TONE: Record<ResourceTopic, string> = {
  'Heating & Cooling': 'info',
  Plumbing: 'info',
  Electrical: 'warning',
  Appliances: 'neutral',
  'Outdoor & Pool': 'success',
  Safety: 'danger',
  'Saving Money': 'success',
  'Using HouseCue': 'brand',
};
const KINDS: ResourceKind[] = ['DIY Guide', 'Video', 'Article'];

export default function ResourceHub(_: ScreenProps) {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<ResourceTopic | null>(null);
  const [kind, setKind] = useState<ResourceKind | null>(null);
  const [open, setOpen] = useState<Resource | null>(null);

  const q = query.trim().toLowerCase();
  const filtering = !!q || !!topic || !!kind;
  const list = RESOURCES.filter(
    (r) => (!topic || r.topic === topic) && (!kind || r.kind === kind) && (!q || `${r.title} ${r.summary} ${r.topic}`.toLowerCase().includes(q)),
  );
  const clear = () => {
    setQuery('');
    setTopic(null);
    setKind(null);
  };

  const card = (r: Resource, big = false) => (
    <li key={r.id} className={big ? 'hc-c96-card hc-c96-card--big' : 'hc-c96-card'}>
      <button type="button" className="hc-c96-card__button" onClick={() => setOpen(r)} aria-label={`${r.title}, ${resourceMeta(r)}`}>
        <span className={`hc-c96-thumb hc-c96-thumb--${TOPIC_TONE[r.topic]}`} aria-hidden>
          <Icon name={KIND_ICON[r.kind]} size={big ? 36 : 28} />
          {r.kind === 'Video' && <span className="hc-c96-thumb__length">{r.length}</span>}
        </span>
        <span className="hc-c96-card__body">
          <span className="hc-small hc-muted">
            {r.topic} · {resourceMeta(r)}
          </span>
          <span className={big ? 'hc-large-bold' : 'hc-medium-semibold'}>{r.title}</span>
          <span className="hc-small hc-muted hc-c96-card__summary">{r.summary}</span>
        </span>
      </button>
    </li>
  );
  const soon = (
    <li className="hc-c96-card hc-c96-card--soon">
      <span className="hc-c96-soon">
        <Icon name="sparkle" size={24} />
        <span className="hc-medium-semibold">More on the way</span>
        <span className="hc-small hc-muted">Seasonal checklists, buying guides and how-tos from our pros.</span>
      </span>
    </li>
  );

  const controls = (
    <div className="hc-c96-controls">
      <Input type="search" label="Search the Resource Hub" hideLabel placeholder="Search guides, videos and articles" value={query} onValueChange={setQuery} />
      <ChipGroup scroll={mobile} role="radiogroup" aria-label="Topic">
        <Chip size="small" role="radio" aria-checked={!topic} selected={!topic} onClick={() => setTopic(null)}>
          All topics
        </Chip>
        {RESOURCE_TOPICS.map((t) => (
          <Chip key={t} size="small" role="radio" aria-checked={topic === t} selected={topic === t} onClick={() => setTopic(topic === t ? null : t)}>
            {t}
          </Chip>
        ))}
      </ChipGroup>
      <ChipGroup scroll={mobile} role="radiogroup" aria-label="Kind">
        <Chip size="small" role="radio" aria-checked={!kind} selected={!kind} onClick={() => setKind(null)}>
          Everything
        </Chip>
        {KINDS.map((k) => (
          <Chip key={k} size="small" role="radio" aria-checked={kind === k} selected={kind === k} onClick={() => setKind(kind === k ? null : k)}>
            {KIND_LABEL[k]}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );

  const featured = RESOURCES.find((r) => r.featured);
  const content = filtering ? (
    <section className="hc-c96-section" aria-labelledby="hc-c96-results">
      <div className="hc-c96-section__head">
        <h2 id="hc-c96-results" className="hc-large-bold" aria-live="polite">
          {list.length === 0 ? 'Nothing matches' : list.length === 1 ? '1 result' : `${list.length} results`}
        </h2>
        <Button variant="tertiary" size="small" onClick={clear}>
          Clear
        </Button>
      </div>
      {list.length ? (
        <ul className="hc-c96-grid">{list.map((r) => card(r))}</ul>
      ) : (
        <p className="hc-medium hc-muted">
          Try another word or topic, or{' '}
          <Button variant="link" onClick={() => flow.go('C09')}>
            ask your agent
          </Button>
          .
        </p>
      )}
    </section>
  ) : (
    <>
      {featured && (
        <section className="hc-c96-section" aria-label="Featured">
          <ul className="hc-c96-grid hc-c96-grid--one">{card(featured, true)}</ul>
        </section>
      )}
      {KINDS.map((k, i) => (
        <section key={k} className="hc-c96-section" aria-labelledby={`hc-c96-${k}`}>
          <div className="hc-c96-section__head">
            <h2 id={`hc-c96-${k}`} className="hc-large-bold">
              {KIND_LABEL[k]}
            </h2>
            <Button variant="tertiary" size="small" onClick={() => setKind(k)}>
              See All
            </Button>
          </div>
          <ul className="hc-c96-grid">
            {RESOURCES.filter((r) => r.kind === k && !r.featured).map((r) => card(r))}
            {i === KINDS.length - 1 && soon}
          </ul>
        </section>
      ))}
    </>
  );

  const dialog = open && <ResourceDialog r={open} onClose={() => setOpen(null)} onPro={() => flow.go('C56')} />;

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Resource Hub' }} tab="account" className="hc-c96">
        <p className="hc-medium hc-muted">Guides, DIY steps and videos to help you look after your home.</p>
        {controls}
        {content}
        {dialog}
      </MobileShell>
    );
  }
  return (
    <WebShell nav="help">
      <div className="hc-web hc-c96">
        <div className="hc-c96-head">
          <h1 className="hc-h2">Resource Hub</h1>
          <p className="hc-medium hc-muted">Guides, DIY steps and videos to help you look after your home. More topics are on the way.</p>
        </div>
        {controls}
        {content}
        {dialog}
      </div>
    </WebShell>
  );
}

/** One resource, in a pop-up: a DIY guide's steps, a video's player and chapters, or an article */
function ResourceDialog({ r, onClose, onPro }: { r: Resource; onClose: () => void; onPro: () => void }) {
  const [ticked, setTicked] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [chapter, setChapter] = useState(0);
  // The stand-in player moves through the chapters while it "plays"
  useEffect(() => {
    if (!playing || r.kind !== 'Video') return;
    const id = window.setInterval(() => setChapter((c) => (c + 1) % r.chapters.length), 2500);
    return () => window.clearInterval(id);
  }, [playing, r]);

  return (
    <FormDialog
      title={r.title}
      description={r.summary}
      fields={[]}
      values={{}}
      width="wide"
      countsAsEdit={false}
      submitLabel="Done"
      cancelLabel={null}
      onSave={onClose}
      onCancel={onClose}
    >
      <p className="hc-small hc-muted">
        {r.topic} · {resourceMeta(r)}
      </p>
      {r.kind === 'DIY Guide' && (
        <>
          <div className="hc-c96-need">
            <span className="hc-small-semibold">You’ll need</span>
            <ul>
              {r.tools.map((t) => (
                <li key={t} className="hc-small">
                  {t}
                </li>
              ))}
            </ul>
          </div>
          {r.safety && (
            <Banner tone="warning" title="Safety first">
              {r.safety}
            </Banner>
          )}
          <div className="hc-c96-progress">
            <span className="hc-small-semibold">
              {ticked.length} of {r.steps.length} steps done
            </span>
            <span className="hc-c96-progress__bar" aria-hidden>
              <span style={{ width: `${(ticked.length / r.steps.length) * 100}%` }} />
            </span>
          </div>
          <ol className="hc-c96-steps">
            {r.steps.map((s, i) => (
              <li key={s}>
                <Checkbox
                  label={
                    <>
                      <span className="hc-c96-steps__n">{i + 1}.</span> {s}
                    </>
                  }
                  checked={ticked.includes(i)}
                  onChange={() => setTicked((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))}
                />
              </li>
            ))}
          </ol>
          <p className="hc-medium hc-muted hc-c96-pro">
            Rather not do it yourself?{' '}
            <Button variant="link" onClick={onPro}>
              Get a pro instead
            </Button>
          </p>
        </>
      )}
      {r.kind === 'Video' && (
        <>
          <div className="hc-c96-player">
            <button type="button" className="hc-c96-player__play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'} aria-pressed={playing}>
              {playing ? <span className="hc-c96-player__pause" aria-hidden /> : <Icon name="play" size={36} />}
            </button>
            <span className="hc-c96-player__now hc-small">
              {playing ? `Playing: ${r.chapters[chapter].title}` : `${r.length} · Sample video`}
            </span>
          </div>
          <p className="hc-medium-semibold hc-c96-chapters__head">Chapters</p>
          <ol className="hc-c96-chapters">
            {r.chapters.map((c, i) => (
              <li key={c.at}>
                <button
                  type="button"
                  className={i === chapter && playing ? 'is-on' : undefined}
                  onClick={() => {
                    setChapter(i);
                    setPlaying(true);
                  }}
                >
                  <span className="hc-small hc-muted">{c.at}</span>
                  <span className="hc-medium">{c.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      {r.kind === 'Article' &&
        r.sections.map((s) => (
          <div key={s.heading} className="hc-c96-article">
            <h3 className="hc-medium-semibold">{s.heading}</h3>
            <p className="hc-medium">{s.text}</p>
          </div>
        ))}
    </FormDialog>
  );
}
