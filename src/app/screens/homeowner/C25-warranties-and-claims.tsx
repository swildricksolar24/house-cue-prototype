import { useRef, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TaskRow, type TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import { useFlow } from '../../prototype/flow';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { homeItems } from '../../data/sample';
import type { ScreenProps } from '../registry';
import { itemDetails } from './_item-details';
import { loadAddedItems } from './_items';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { PhotoThumbs, type MediaPhoto } from './_media-dialogs';
import './C25-warranties-and-claims.css';

type Coverage = { id: string; title: string; mobile?: string; web: string; status: 'Active' | 'Expired' | 'Not added' };

/**
 * Review change: every item on Systems and appliances with its warranty (_item-details.ts, also on the item's page), active
 * first (was 4 invented rows: water heater, pool pump repair, garage door opener, AC)
 */
const coverage: Coverage[] = homeItems
  .filter((i) => itemDetails[i.id])
  .map((i) => {
    const w = itemDetails[i.id].warranty;
    const [kind, ends] = w.meta.split(' · ');
    const line = `${w.title} · ${kind.toLowerCase()} · ${ends}`;
    return { id: i.id, title: i.name, mobile: line, web: line, status: w.tag as Coverage['status'] };
  })
  .sort((x, y) => (x.status === y.status ? 0 : x.status === 'Active' ? -1 : 1));

const tone: Record<Coverage['status'], TaskRowTagTone> = { Active: 'success', Expired: 'info', 'Not added': 'info' };

type Tab = 'Coverage' | 'Claims';

/**
 * C25 Warranties and claims — Figma mobile 216:15351, web 216:17150 (J1 Home record step 4; also Warranty dispute step 1,
 * same frame). Empty / Loading / Error frames 110:5873… on B2.
 */
export default function WarrantiesAndClaims(_: ScreenProps) {
  const { device, screenState: rawState, setScreenState } = usePrototype();
  // Review change: a new user (prototype/newUser.ts) sees the empty state, not the sample data
  const pageState = useNewUserState(rawState, ['homeowner']);
  // Review change: the new homeowner has no claims either
  const noClaims = useNewUser() === 'homeowner';
  // Review change: the items saved on Add an item (_items.ts) are listed after the sample coverage with no warranty on
  // file yet ("Not added"); a new homeowner who has saved items sees them instead of "No warranties yet"
  const added = loadAddedItems(noClaims);
  const screenState = pageState === 'empty' && noClaims && added.length ? 'default' : pageState;
  const addedCoverage: Coverage[] = added.map((i) => {
    const line = ['No warranty on file', i.model !== 'Not added' && i.model, i.where].filter(Boolean).join(' · ');
    return { id: i.id, title: i.name, mobile: line, web: line, status: 'Not added' };
  });
  const noClaimsNote = <p className="hc-medium hc-muted">No claims yet. Claims you start on a warranty show up here.</p>;
  const flow = useFlow();
  const [tab, setTab] = useState<Tab>('Coverage');
  const fileRef = useRef<HTMLInputElement>(null);
  // Review change: the claim's photos show as thumbnails, each with Remove (was only a count on the button)
  const [photos, setPhotos] = useState<MediaPhoto[]>([]);
  const addPhotos = (list: FileList | null) =>
    setPhotos((ps) => [
      ...ps,
      ...Array.from(list ?? [])
        .filter((f) => f.type.startsWith('image/') || !f.type)
        .map((f, i) => ({ id: `claim-${Date.now()}-${i}`, name: f.name, url: URL.createObjectURL(f) })),
    ]);
  const removePhoto = (id: string) =>
    setPhotos((ps) => {
      const gone = ps.find((p) => p.id === id);
      if (gone?.url) URL.revokeObjectURL(gone.url);
      return ps.filter((p) => p.id !== id);
    });
  const inDispute = flow.journey.slug === 'warranty-dispute';
  // The open claim leads into the dispute flow (next step there); elsewhere it opens Issues and disputes.
  const openClaim = () => (inDispute ? flow.goNext() : flow.go('C31'));

  const rows = [...(noClaims ? [] : coverage), ...addedCoverage]
    .filter((c) => device === 'web' || c.mobile)
    .map((c) => (
      <TaskRow
        key={c.id}
        className={c.status !== 'Active' ? 'hc-c25-row--neutral' : undefined}
        icon="shield"
        title={c.title}
        meta={device === 'mobile' ? c.mobile : c.web}
        tag={c.status}
        tagTone={tone[c.status]}
      />
    ));

  /** Coverage list, replaced by the Empty / Loading / Error frame */
  const coverageBody =
    screenState === 'loading' ? (
      <>
        <SkeletonCard label="Loading warranties" />
        <SkeletonCard label="Loading warranties" />
        <SkeletonCard label="Loading warranties" />
      </>
    ) : screenState === 'empty' ? (
      <StateBlock
        title="No warranties yet"
        body="Add a warranty or receipt and we’ll track coverage for you."
        actionLabel="Add a warranty"
        onAction={() => flow.go('C95', '?tab=documents')}
      />
    ) : screenState === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load warranties and claims"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : (
      rows
    );

  if (device === 'mobile') {
    const showCoverage = tab === 'Coverage';
    return (
      <MobileShell header={{ title: 'Warranties and claims' }} tab="home">
        <ChipGroup role="group" aria-label="Show">
          {(['Coverage', 'Claims'] as Tab[]).map((t) => (
            <Chip key={t} selected={tab === t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </Chip>
          ))}
        </ChipGroup>
        {showCoverage && (
          <>
            {/* Saved items without a warranty aren't active coverage, so the heading is just Coverage then (as on web) */}
            <h2 className="hc-large-bold">{addedCoverage.length ? 'Coverage' : 'Active coverage'}</h2>
            {coverageBody}
          </>
        )}
        {noClaims && !showCoverage && (
          <>
            <h2 className="hc-large-bold">Claims</h2>
            {noClaimsNote}
          </>
        )}
        {!noClaims && (screenState === 'default' || !showCoverage) && (
          <>
            <h2 className="hc-large-bold">Open claim</h2>
            <TaskRow
              icon="in-process"
              title="Pool pump leak"
              meta="Callback sent Nov 4 · reply due Nov 7"
              tag="Waiting"
              tagTone="warning"
              onClick={openClaim}
            />
          </>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        <div className="hc-c25-web__head">
          <h1 className="hc-h2">Warranties and claims</h1>
          <Button onClick={flow.goNext}>Start a claim</Button>
        </div>
        <div className="hc-web__cols">
          <Card className="hc-c25-web__main" padding="large" gap={1}>
            <h2 className="hc-large-bold">Coverage</h2>
            {coverageBody}
          </Card>
          {noClaims ? (
            <Card className="hc-c25-web__side" padding="large" gap={1}>
              <h2 className="hc-large-bold">Claims</h2>
              {noClaimsNote}
            </Card>
          ) : (
          <Card className="hc-c25-card--claim hc-c25-web__side" padding="large" gap={1}>
            <div className="hc-c25-card__head">
              <h2 className="hc-large-bold">Pool pump leak</h2>
              <StatusPill label="Waiting on the pro" tone="warning" />
            </div>
            <DetailRow label="Type" value="Workmanship callback" />
            <DetailRow label="Original project" value="Pool pump repair · Feb 10, 2026" />
            <DetailRow label="Sent to the pro" value="Nov 4, 2026" />
            <DetailRow label="Reply due" value="Nov 7 · then support steps in" />
            <p className="hc-small hc-muted">
              If the pro says it isn’t covered, you can appeal for free, ask the same pro for a quote, or start a new request.
            </p>
            <PhotoThumbs photos={photos} onRemove={removePhoto} label="Claim photos" />
            <div className="hc-c25-actions">
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                {photos.length ? 'Add more photos' : 'Add photos'}
              </Button>
              <Button variant="secondary" onClick={inDispute ? flow.goNext : () => flow.go('C32')}>
                Message support
              </Button>
              <input
                ref={fileRef}
                className="hc-c25-file"
                aria-label="Add photos"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  addPhotos(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
          </Card>
          )}
        </div>
      </div>
    </WebShell>
  );
}
