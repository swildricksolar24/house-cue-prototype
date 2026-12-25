import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProKeyValues, ProMobilePage, ProStack, ProWebPage, useProNav } from './_pro-signup';

/** Pro Demo value: the masked card number Figma draws */
const DEMO_CARD = '•••• •••• •••• 4242';

/**
 * V46 Vetting payment — Figma J2 mobile 215:8759, web 215:9184 (B6 masters 211:44870 / 211:44871).
 * Review change: an account setup step ("Vetting fee"), opened from the go-live checklist (was the last sign-up step); was after V03, sharing its step
 * (Figma draws "4 of 8"). The card starts empty; "Pro Demo" fills in the card Figma draws. Pay $39 and start the check
 * needs a card and goes back to the go-live checklist (V07). Web is one 640px column (Figma pads 400 at 1440); the stepper keeps the full width.
 */
export default function VettingPayment(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [card, setCard] = useState('');

  useDemoActions([{ label: 'Pro Demo', onClick: () => setCard(DEMO_CARD) }]);

  const ready = card.trim().length > 0;
  const pay = 'Pay $39 and start the check';

  if (device === 'mobile') {
    return (
      <ProMobilePage appTitle="Verification" bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel={pay} onPrimary={nav.next} primaryDisabled={!ready} />}>
        <h1 className="hc-h3">Vetting fee</h1>
        <ProKeyValues
          rows={[
            { key: 'Background check', value: '$39 (provider cost)' },
            { key: 'Re-checks', value: 'Billed at provider cost when due' },
          ]}
        />
        <Input label="Card" required value={card} onValueChange={setCard} autoComplete="off" />
        <p className="hc-small hc-muted">Charged once, to a card, not your payouts. The check starts when it’s paid.</p>
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage title="Vetting fee" subtitle="You pay the provider’s cost; HouseCue adds nothing">
      {/* Review change: the pay button sits under the card with Back (was inside the card) */}
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={nav.next} disabled={!ready}>
              {pay}
            </Button>
          </>
        }
      >
        <ProCard>
          <ProKeyValues
            rows={[
              { key: 'Background check', value: '$39 (provider cost)' },
              { key: 'Re-checks', value: 'At provider cost when due' },
            ]}
          />
          <Input label="Card number" required value={card} onValueChange={setCard} autoComplete="off" />
          <p className="hc-small hc-muted">If payment fails, the check doesn’t start. You can still finish setup.</p>
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
