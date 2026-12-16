import { TextDatePicker } from '../../../components/DatePicker/DatePicker';
import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { Switch } from '../../../components/Switch/Switch';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useDemoActions } from '../../prototype/DemoTools';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C58-log-an-outside-job.css';

const ITEMS = [
  { value: 'water-heater', label: 'Item: water heater' },
  { value: 'ac', label: 'Item: AC / heat pump' },
  { value: 'pool-pump', label: 'Item: pool pump' },
  { value: 'other', label: 'Item: something else' },
];

/** C58 Log an outside job — Figma mobile 216:19440, web 216:20970 (J1 Request quotes step 9, last) */
export default function LogAnOutsideJob(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [contractor, setContractor] = useState('');
  // Review change: the form starts blank for everyone (Date, Item, What was done and Cost empty, the sample answers as
  // placeholders); the sample answers are the helper menu's Homeowner Demo fill-in
  const [date, setDate] = useState('');
  const [item, setItem] = useState('');
  const [work, setWork] = useState('');
  const [cost, setCost] = useState('');
  useDemoActions([
    {
      label: 'Homeowner Demo',
      onClick: () => {
        setDate('Nov 4, 2026');
        setItem('water-heater');
        setWork('Replaced heating element');
        setCost('$240');
      },
    },
  ]);
  const [history, setHistory] = useState(true);
  const [invoice, setInvoice] = useState(false);

  // Last step of the journey: saving goes to My jobs
  const save = () => (flow.nextPath ? flow.goNext() : flow.go('C40'));

  const contractorField = <Input label="Contractor" required placeholder="Business name" value={contractor} onValueChange={setContractor} />;
  // Review change: chosen on a calendar (was typed)
  const dateField = <TextDatePicker label="Date" required value={date} onValueChange={setDate} years={[2000, 2026]} />;
  const itemField = (
    <Select
      label="Item"
      hideLabel
      options={ITEMS}
      placeholder="Item: choose one"
      value={item}
      onValueChange={setItem}
    />
  );
  const workField = (
    <Input label="What was done" required placeholder="e.g. Replaced heating element" value={work} onValueChange={setWork} />
  );
  const costField = <Input type="number" label="Cost" placeholder="e.g. $240" value={cost} onValueChange={setCost} />;
  const historySwitch = <Switch label="Add to the item’s history" checked={history} onCheckedChange={setHistory} />;

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Log a project' }} bottom={<BottomActions primaryLabel="Save project" onPrimary={save} />}>
        <div className="hc-c58-form">
          {contractorField}
          {dateField}
          {itemField}
          {workField}
          {costField}
          <div>
            <Button variant="secondary" onClick={() => setInvoice(true)}>
              {invoice ? 'Invoice attached' : 'Attach invoice'}
            </Button>
          </div>
          {historySwitch}
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-web">
        <header className="hc-c58-web__head">
          <div>
            <h1 className="hc-h2">Log an outside project</h1>
            <p className="hc-medium hc-muted">Keep your home record complete, even for work booked elsewhere</p>
          </div>
          <Button onClick={save}>Save project</Button>
        </header>
        <div className="hc-c58-web__cols">
          <div className="hc-c58-form">
            {contractorField}
            {dateField}
            {itemField}
            {workField}
          </div>
          <div className="hc-c58-form">
            {costField}
            <ImagePlaceholder label="Invoice or photos" height={120} />
            {historySwitch}
          </div>
        </div>
      </div>
    </WebShell>
  );
}
