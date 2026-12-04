import { useEffect, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Logo } from '../../../components/Logo/Logo';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Dialog, WebCard } from './_onboarding';
import './X04-force-update-and-maintenance.css';

type Mode = 'update' | 'maintenance';

/** Planned maintenance message (Arizona has no daylight saving, so the end time is always MST) */
const MAINTENANCE_BODY = 'HouseCue is down for planned maintenance until 2:00 AM MST (about 45 minutes).';

/** Active emergency during downtime: the booked pro's own number (HC/Banner Warning) */
function EmergencyBanner() {
  return (
    <Banner tone="warning" title="Active emergency?">
      Call your pro directly: Saguaro Flow Plumbing, (602) 555-0142. If anyone is in danger, call 911.
    </Banner>
  );
}

/**
 * "Check again": checks for about a second (button spinner), then says the app is still down. Nothing comes back up
 * in the prototype.
 */
function useCheckAgain() {
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (!checking) return;
    const t = window.setTimeout(() => {
      setChecking(false);
      setChecked(true);
    }, 1000);
    return () => window.clearTimeout(t);
  }, [checking]);
  return { checking, checked, check: () => setChecking(true) };
}

function StillDownNote() {
  return (
    <p className="hc-small hc-muted hc-x04-center-text" role="status">
      Still down for maintenance. Checked just now.
    </p>
  );
}

/**
 * X04 Force update and maintenance — Figma mobile 210:3881 (force update), state frame "Maintenance" 12:2427; web
 * 210:3882 (maintenance).
 *
 * - Mobile shows the blocking force update by default; ?state=maintenance (or the demo card's shortcut) shows planned
 *   maintenance. Force update is apps only, so web shows maintenance.
 * - "Update now" would open the App Store / Google Play listing; the prototype says so in a small dialog.
 * - "Check again" checks briefly and reports the app is still down.
 */
export default function ForceUpdateAndMaintenance(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const [mode, setMode] = useState<Mode>((screenState as string) === 'maintenance' ? 'maintenance' : 'update');
  const [storeOpen, setStoreOpen] = useState(false);
  const { checking, checked, check } = useCheckAgain();

  useEffect(() => {
    setMode((screenState as string) === 'maintenance' ? 'maintenance' : 'update');
  }, [screenState]);

  useDemoActions(
    device === 'mobile'
      ? [mode === 'update' ? { label: 'Show maintenance', onClick: () => setMode('maintenance') } : { label: 'Show force update', onClick: () => setMode('update') }]
      : [],
  );

  if (device === 'mobile') {
    const update = mode === 'update';
    return (
      <MobileShell
        padding="none"
        bottom={
          <BottomActions
            primaryLabel={update ? 'Update now' : 'Check again'}
            onPrimary={update ? () => setStoreOpen(true) : check}
            primaryLoading={!update && checking}
          />
        }
      >
        <div className={`hc-x04-mobile${update ? ' hc-x04-mobile--update' : ''}`}>
          <Logo />
          {update && <span className="hc-x04-spacer" aria-hidden />}
          <div className="hc-x04-center">
            <ImagePlaceholder
              label={update ? 'Illustration: phone with an update arrow' : 'Illustration: tools on a workbench'}
              height={update ? 200 : 180}
            />
            <h1 className="hc-h3 hc-x04-center-text">{update ? 'Update required' : 'We’ll be right back'}</h1>
            <p className="hc-medium hc-muted hc-x04-center-text">
              {update ? 'This version of HouseCue is no longer supported. Update to keep your home record in sync.' : MAINTENANCE_BODY}
            </p>
          </div>
          {!update && <EmergencyBanner />}
          {!update && checked && !checking && <StillDownNote />}
          {update && <span className="hc-x04-spacer" aria-hidden />}
        </div>
        {storeOpen && (
          <Dialog
            title="Opens the App Store"
            onClose={() => setStoreOpen(false)}
            actions={
              <Button fullWidth onClick={() => setStoreOpen(false)}>
                OK
              </Button>
            }
          >
            <p className="hc-medium hc-muted">
              On a phone, Update now opens HouseCue’s listing in the App Store (iPhone) or Google Play (Android). The
              prototype doesn’t leave this page.
            </p>
          </Dialog>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web">
      <WebCard width={600}>
        <ImagePlaceholder label="Illustration: tools on a workbench" />
        <h1 className="hc-h2 hc-x04-center-text">We’ll be right back</h1>
        <p className="hc-large hc-muted hc-x04-center-text">{MAINTENANCE_BODY}</p>
        <EmergencyBanner />
        <div className="hc-x04-web-actions">
          <Button fullWidth onClick={check} loading={checking}>
            Check again
          </Button>
          {checked && !checking && <StillDownNote />}
        </div>
      </WebCard>
    </WebShell>
  );
}
