import { useState, type ReactNode } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DataTable } from '../../../components/DataTable/DataTable';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C47-map-devices.css';

type Link = { id: string; device: string; room: string; mobileLabel: string; item: string | null; ignored?: boolean };

const DEVICES: Link[] = [
  { id: 'nest', device: 'Nest thermostat', room: 'Hallway', mobileLabel: 'Nest thermostat', item: 'HVAC system' },
  { id: 'leak', device: 'Leak sensor', room: 'Garage', mobileLabel: 'Leak sensor · garage', item: 'Water Heater' },
  { id: 'smoke', device: 'Smoke alarm', room: 'Hallway', mobileLabel: 'Smoke alarm · hallway', item: null },
  { id: 'doorbell', device: 'Doorbell camera', room: 'Front door', mobileLabel: 'Doorbell camera', item: null, ignored: true },
];

/** Item a device can be linked to when the user taps Link (prototype stand-in for the picker) */
const SUGGESTED: Record<string, string> = { smoke: 'Smoke Alarms', nest: 'HVAC system', leak: 'Water Heater', doorbell: 'Front door' };

/** "Water heater" → "water heater" mid-sentence; acronyms (HVAC) stay as they are */
const inSentence = (item: string) => (/^[A-Z]{2,}/.test(item) ? item : item.charAt(0).toLowerCase() + item.slice(1));

/** The Link to item pill's text: the item, Ignored or Not linked */
const linkLabel = (l: Link) => (l.ignored ? 'Ignored' : (l.item ?? 'Not linked'));

/**
 * C47 Connected devices, map devices — Figma mobile 215:13067 (batch 211:38866), web 215:16189 (batch 211:38867).
 * J1 Onboarding step 17. Link / Undo toggle locally; Save goes to the next step.
 */
export default function MapDevices(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [links, setLinks] = useState(DEVICES);

  const toggle = (id: string) =>
    setLinks((ls) =>
      ls.map((l) => {
        if (l.id !== id) return l;
        if (l.ignored) return { ...l, ignored: false };
        if (!l.item) return { ...l, item: SUGGESTED[l.id] };
        return l;
      }),
    );
  // Review change: the devices through the shared DataTable (web table, phone list via renderList)
  const devicesTable = (deviceCell: (l: Link) => ReactNode, linkCell: (l: Link) => ReactNode, renderList?: (shown: Link[]) => ReactNode) => (
    <DataTable<Link>
      id="map-devices"
      label="devices"
      layout={renderList ? 'list' : 'table'}
      renderList={renderList}
      rows={links}
      rowKey={(l) => l.id}
      searchText={(l) => l.mobileLabel}
      wrapClassName="hc-c47-table"
      tableClassName="hc-c47-dt"
      columns={[
        { key: 'device', label: 'Device', value: (l) => l.device, render: deviceCell },
        { key: 'room', label: 'Room', className: 'hc-c47-dt__room', filter: true, value: (l) => l.room, render: (l) => l.room },
        { key: 'link', label: 'Link to item', className: 'hc-c47-dt__link', filter: true, value: linkLabel, render: linkCell },
      ]}
    />
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Link your devices' }} bottom={<BottomActions primaryLabel="Save" onPrimary={flow.goNext} />}>
        <div className="hc-c47-content">
          <h2 className="hc-medium-semibold">Found 4 devices</h2>
          {/* Review change: the rows through the shared DataTable's list layout: search, filter (Room, Link to item) and Sort by */}
          {devicesTable(
            (l) => l.device,
            (l) => linkLabel(l),
            (shown) => (
              <div>
                {shown.map((l) => (
                  <DetailRow
                    key={l.id}
                    label={l.mobileLabel}
                    value={l.ignored ? 'Ignored' : l.item ? `Linked to ${inSentence(l.item)}` : 'Not linked'}
                    actionLabel={l.ignored ? 'Undo' : l.item ? 'Edit' : 'Link'}
                    onAction={() => toggle(l.id)}
                  />
                ))}
              </div>
            ),
          )}
          <p className="hc-small hc-muted">Linked items show live readings, and your maintenance plan adjusts to real use.</p>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="account">
      <div className="hc-web">
        <header className="hc-c47-web__head">
          <div>
            <h1 className="hc-h2">Link your devices to items</h1>
            <p className="hc-medium hc-muted">Google Home / Nest · 4 devices found</p>
          </div>
          <Button onClick={flow.goNext}>Save</Button>
        </header>
        {/* Review change: through the shared DataTable (a real table, styled like the grid rows in the screen CSS):
            search, sort by any column, filter (Room, Link to item) and drag columns into another order */}
        {devicesTable(
          (l) => <span className="hc-medium-semibold">{l.device}</span>,
          (l) => (
            <button type="button" className="hc-c47-pill-btn" onClick={() => toggle(l.id)}>
              <StatusPill label={linkLabel(l)} tone={l.item && !l.ignored ? 'success' : 'neutral'} />
            </button>
          ),
        )}
        <p className="hc-small hc-muted">Example: filter changes move from every 90 days to every 60 days based on run time.</p>
      </div>
    </WebShell>
  );
}
