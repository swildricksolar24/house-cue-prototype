import { useNewUser } from '../../prototype/newUser';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { applyDocEdits } from './_doc-edits';
import { itemDetails } from './_item-details';
import { loadLinkedDocs } from './_linked-docs';

/**
 * Review change (task page): a task's guides, the videos and manuals above its steps, and which moment of a video or
 * page of a manual each step points to. HouseCue supplies them for the maintenance plan's tasks (samples here: invented
 * videos with no address, played by a stand-in player); you can add your own, change them or remove them. A transcript is
 * the full text only for HouseCue's own videos or text you pasted; someone else's video gets our summary with key times.
 * sessionStorage, prototype only. The UI is _task-guides.tsx. Not a screen.
 */
export type GuideLine = { /** Seconds in; none for pasted text without times */ at?: number; text: string };
export type TaskGuide = {
  id: string;
  /** A video; a manual (one of your documents, or a PDF on the web); any other web page */
  kind: 'video' | 'manual' | 'page';
  title: string;
  /** Where it is: HouseCue, YouTube, Vimeo, example.com, Your documents */
  site: string;
  /** Its web address (a sample video has none) */
  url?: string;
  /** A video's length in seconds, when known */
  length?: number;
  /** One of the property's documents: its id (one you added) */
  docId?: string;
  /** full: HouseCue's; summary: HouseCue's key moments; captions: pulled from the video's site; yours: pasted or edited by you */
  transcript?: { kind: 'full' | 'summary' | 'captions' | 'yours'; lines: GuideLine[] };
  by: 'HouseCue' | 'You';
};
/** Where a step points: a guide, and the second or page in it (none: its start) */
export type StepSpot = { id: string; guide: string; at?: number };
type TaskGuides = { guides: TaskGuide[]; spots: Record<number, StepSpot[]> };

/* ---------- times ---------- */

/** 135 → "2:15"; 3735 → "1:02:15" */
export function timeText(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
/** "2:15" or "1:02:15" → seconds; null when it isn't a time */
export function readTime(text: string): number | null {
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(text.trim());
  if (!m || (m[1] && Number(m[2]) > 59)) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** Pasted transcript text as lines: "2:15 Brush out the hose", or the time on its own line above the words (as YouTube copies it) */
export function readTranscript(text: string): GuideLine[] {
  const out: GuideLine[] = [];
  let waiting: number | undefined;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^[[(]?((?:\d{1,2}:)?\d{1,3}:[0-5]\d)[\])]?\s*[-–—:]?\s*(.*)$/.exec(line);
    const at = m ? readTime(m[1]) : null;
    if (m && at != null) {
      if (m[2]) (out.push({ at, text: m[2] }), (waiting = undefined));
      else waiting = at;
    } else {
      out.push(waiting != null ? { at: waiting, text: line } : { text: line });
      waiting = undefined;
    }
  }
  return out;
}
export const transcriptText = (lines: GuideLine[]) => lines.map((l) => (l.at != null ? `${timeText(l.at)} ${l.text}` : l.text)).join('\n');

/* ---------- links ---------- */

export type LinkInfo = { kind: TaskGuide['kind']; site: string; youtube?: string; vimeo?: { id: string; hash?: string } };
/** What a web address is: a YouTube or Vimeo video (played on the page), a PDF, or a web page (both open in a new tab) */
export function linkInfo(href: string): LinkInfo {
  const u = new URL(href);
  const host = u.hostname.replace(/^(www|m)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? parts[0] : u.searchParams.get('v') ?? (['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : undefined);
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: 'video', site: 'YouTube', youtube: id };
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const n = parts.findIndex((p) => /^\d+$/.test(p));
    if (n >= 0) return { kind: 'video', site: 'Vimeo', vimeo: { id: parts[n], hash: u.searchParams.get('h') ?? (/^[0-9a-f]{6,}$/i.test(parts[n + 1] ?? '') ? parts[n + 1] : undefined) } };
  }
  return { kind: /\.pdf$/i.test(u.pathname) ? 'manual' : 'page', site: host };
}
/** The site's own player, starting at a moment; null when the video isn't on YouTube or Vimeo */
export function playerUrl(href: string, at: number, play: boolean): string | null {
  const i = linkInfo(href);
  if (i.youtube) return `https://www.youtube-nocookie.com/embed/${i.youtube}?start=${at}&rel=0${play ? '&autoplay=1' : ''}`;
  if (i.vimeo) return `https://player.vimeo.com/video/${i.vimeo.id}?dnt=1${i.vimeo.hash ? `&h=${i.vimeo.hash}` : ''}${play ? '&autoplay=1' : ''}#t=${at}s`;
  return null;
}
/** The address to open in a new tab, at the moment or page */
export function outsideUrl(g: TaskGuide, at?: number): string | undefined {
  if (!g.url || !at) return g.url;
  const i = linkInfo(g.url);
  const u = new URL(g.url);
  if (i.youtube) u.searchParams.set('t', `${at}s`);
  else if (i.vimeo) u.hash = `t=${at}s`;
  else if (g.kind === 'manual') u.hash = `page=${at}`;
  return u.href;
}
/** A video's picture (YouTube's; others get an icon) */
export const videoPicture = (g: TaskGuide) => {
  const id = g.url && linkInfo(g.url).youtube;
  return id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : undefined;
};
/** The video's title from its site; null when it can't be looked up (private, removed, offline) */
/**
 * Review change: a video's transcript is pulled in when its link is added, nothing to type. In the product HouseCue's
 * server reads the site's captions (YouTube and Vimeo don't let a page read them itself); the prototype waits a moment
 * and writes one from the video's title and the task's steps (a HouseCue sample keeps its own).
 */
export async function pullTranscript(href: string, title: string, steps: string[], signal?: AbortSignal): Promise<GuideLine[] | null> {
  await new Promise((r) => setTimeout(r, 900));
  if (signal?.aborted) return null;
  const sample = Object.values(SAMPLES)
    .flatMap((s) => s.guides)
    .find((g) => g.url && g.url === href && g.transcript);
  if (sample) return sample.transcript!.lines;
  const said = (s: string) => s.replace(/\s*\.$/, '') + '.';
  const lines: GuideLine[] = [
    { at: 0, text: title ? `Today: ${title.replace(/\s*\.$/, '')}.` : 'Here’s how it’s done.' },
    { at: 18, text: 'First, what you’ll need, and how to stay safe while you work.' },
    ...steps.map((s, i) => ({ at: 40 + i * 65, text: said(s) })),
  ];
  lines.push({ at: 40 + steps.length * 65, text: 'That’s it. Check it again next time it’s due.' });
  return lines;
}

export async function lookUpTitle(href: string, signal?: AbortSignal): Promise<string | null> {
  const i = linkInfo(href);
  const from = i.youtube
    ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${i.youtube}`)}`
    : i.vimeo
      ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(href)}`
      : null;
  if (!from) return null;
  try {
    const r = await fetch(from, { signal });
    return r.ok ? (((await r.json()) as { title?: string }).title ?? null) : null;
  } catch {
    return null;
  }
}
/** Opens in a new tab rather than in the viewer (a PDF or a page on the web) */
export const opensOutside = (g: TaskGuide) => !!g.url && !playerUrl(g.url, 0, false);

/* ---------- the property's documents a guide can be ---------- */

export type GuideDoc = { value: string; title: string; detail: string; docId?: string; url?: string };
/** The task's appliance's documents first, then the other manuals and what you added */
export function guideDocs(fresh: boolean, itemId?: string): GuideDoc[] {
  const added = loadLinkedDocs(fresh).map((d) => ({ value: d.id, title: d.title, detail: `${d.type} · added by you`, docId: d.id, url: d.url, mine: d.links.some((l) => l.id === itemId || l.itemId === itemId) }));
  const samples = fresh
    ? []
    : Object.entries(itemDetails).flatMap(([id, x]) =>
        applyDocEdits(x.documents)
          .filter((d) => d.tag === 'Manual')
          .map((d) => ({ value: `sample:${d.title}`, title: d.title, detail: id === itemId ? 'This appliance’s manual' : `Manual · ${x.brand}`, docId: undefined, url: d.url, mine: id === itemId })),
      );
  return [...samples, ...added].sort((a, b) => Number(b.mine) - Number(a.mine)).map(({ mine: _, ...d }) => d);
}

/* ---------- the samples ---------- */

const SAMPLES: Record<string, TaskGuides> = {
  'dryer-vent': {
    guides: [
      {
        id: 'hc-video',
        kind: 'video',
        title: 'How to Clean a Dryer Vent',
        site: 'HouseCue',
        length: 400,
        by: 'HouseCue',
        transcript: {
          kind: 'full',
          lines: [
            { at: 0, text: 'Lint builds up in the vent behind your dryer. Clearing it once a year keeps the dryer fast and safe.' },
            { at: 25, text: 'You’ll need a vent brush kit, a vacuum and a screwdriver.' },
            { at: 50, text: 'Unplug the dryer. If it’s a gas dryer, turn the valve until its handle sits across the pipe.' },
            { at: 95, text: 'Pull the dryer straight out, far enough to stand behind it.' },
            { at: 135, text: 'Loosen the clamp and slide the vent hose off the back.' },
            { at: 180, text: 'Push the brush into the hose, turning it as you go, and pull the lint out toward you.' },
            { at: 225, text: 'Do the same in the wall duct. Add a rod each time you run out of reach.' },
            { at: 255, text: 'Vacuum up what came loose, and behind the dryer too.' },
            { at: 280, text: 'Go outside and find the vent flap. Clear it by hand until it swings open and shut on its own.' },
            { at: 330, text: 'Slide the hose back on, tighten the clamp and ease the dryer back without crushing the hose.' },
            { at: 365, text: 'Plug it in, turn the gas back on if you have it, and run it for 10 minutes. You should feel strong, warm air outside.' },
          ],
        },
      },
      {
        id: 'web-video',
        kind: 'video',
        title: 'Dryer Vent Cleaning Through a Long Wall Duct',
        site: 'YouTube',
        length: 725,
        by: 'HouseCue',
        transcript: {
          kind: 'summary',
          lines: [
            { at: 40, text: 'Tells a clogged duct from a clogged hose' },
            { at: 200, text: 'Joining rods to reach the end of a long duct' },
            { at: 430, text: 'Getting past a bend without losing the brush' },
            { at: 610, text: 'Checking the airflow outside' },
          ],
        },
      },
      { id: 'manual', kind: 'manual', title: 'Maytag MED6230 owner’s manual', site: 'Your documents', by: 'HouseCue' },
    ],
    spots: {
      0: [{ id: 's0', guide: 'hc-video', at: 50 }],
      1: [{ id: 's1', guide: 'hc-video', at: 95 }],
      2: [{ id: 's2', guide: 'hc-video', at: 180 }, { id: 's2m', guide: 'manual', at: 14 }],
      3: [{ id: 's3', guide: 'hc-video', at: 280 }],
      4: [{ id: 's4', guide: 'hc-video', at: 330 }, { id: 's4m', guide: 'manual', at: 6 }],
    },
  },
  'hvac-filter': {
    guides: [
      {
        id: 'hc-video',
        kind: 'video',
        title: 'How to Replace an HVAC Filter',
        site: 'HouseCue',
        length: 200,
        by: 'HouseCue',
        transcript: {
          kind: 'full',
          lines: [
            { at: 0, text: 'A clean filter keeps your system cooling well and your bills down. This takes about 15 minutes.' },
            { at: 20, text: 'Turn the system off at the thermostat, so it doesn’t pull dust in while the filter is out.' },
            { at: 45, text: 'Find the filter door by the return vent and open it. Press the door in if the latch sticks.' },
            { at: 75, text: 'Before you touch the filter, look for the arrow on its edge. It shows which way the air moves.' },
            { at: 100, text: 'Slide the old filter out slowly and put it straight into a bag.' },
            { at: 125, text: 'Check the size printed on the new one, then slide it in with the arrow pointing toward the unit.' },
            { at: 160, text: 'Close the door, turn the system back on and write today’s date on the filter’s edge.' },
          ],
        },
      },
      { id: 'manual', kind: 'manual', title: 'Trane XR14 owner’s manual', site: 'Your documents', by: 'HouseCue' },
    ],
    spots: {
      0: [{ id: 's0', guide: 'hc-video', at: 20 }],
      1: [{ id: 's1', guide: 'hc-video', at: 45 }],
      2: [{ id: 's2', guide: 'hc-video', at: 75 }],
      3: [{ id: 's3', guide: 'hc-video', at: 125 }, { id: 's3m', guide: 'manual', at: 14 }],
      4: [{ id: 's4', guide: 'hc-video', at: 160 }],
    },
  },
};

/* ---------- a task's guides ---------- */

const signal = createSignal();
const key = (fresh: boolean) => `hc-task-guides${fresh ? '-new' : ''}`;
const all = (fresh: boolean) => loadJson<Record<string, TaskGuides>>('session', key(fresh), {});
const newId = (what: string) => `${what}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** The samples; a new homeowner has no documents yet, so none of the sample manuals */
function sampleFor(fresh: boolean, id: string): TaskGuides {
  const s = SAMPLES[id] ?? { guides: [], spots: {} };
  return fresh ? { ...s, guides: s.guides.filter((g) => g.kind === 'video') } : s;
}

export function useTaskGuides(id: string) {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const now = all(fresh)[id] ?? sampleFor(fresh, id);
  const save = (next: TaskGuides) => {
    saveJson('session', key(fresh), { ...all(fresh), [id]: next });
    signal.emit();
  };
  const spotsWithout = (guide: string) => Object.fromEntries(Object.entries(now.spots).map(([i, list]) => [i, list.filter((s) => s.guide !== guide)]));
  return {
    guides: now.guides,
    /** A step's links whose guide is still there */
    spotsOf: (i: number) => (now.spots[i] ?? []).flatMap((s) => {
      const guide = now.guides.find((g) => g.id === s.guide);
      return guide ? [{ ...s, of: guide }] : [];
    }),
    add: (g: Omit<TaskGuide, 'id'>): TaskGuide => {
      const saved = { ...g, id: newId('guide') };
      save({ ...now, guides: [...now.guides, saved] });
      return saved;
    },
    /** `moved`: it's another video or document now, so the steps' times and pages no longer fit and are dropped */
    update: (g: TaskGuide, moved: boolean) => save({ guides: now.guides.map((x) => (x.id === g.id ? g : x)), spots: moved ? spotsWithout(g.id) : now.spots }),
    remove: (guide: string) => save({ guides: now.guides.filter((g) => g.id !== guide), spots: spotsWithout(guide) }),
    setSpot: (i: number, spot: Omit<StepSpot, 'id'> & { id?: string }) => {
      const list = now.spots[i] ?? [];
      const saved: StepSpot = { ...spot, id: spot.id ?? newId('spot') };
      save({ ...now, spots: { ...now.spots, [i]: list.some((s) => s.id === saved.id) ? list.map((s) => (s.id === saved.id ? saved : s)) : [...list, saved] } });
    },
    removeSpot: (i: number, spot: string) => save({ ...now, spots: { ...now.spots, [i]: (now.spots[i] ?? []).filter((s) => s.id !== spot) } }),
  };
}
