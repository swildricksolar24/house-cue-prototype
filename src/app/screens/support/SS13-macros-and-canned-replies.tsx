import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import type { ScreenProps } from '../registry';
import { SelectRowButton, SupportPage, supportPath, SupportThread, useCrumb } from './_console';
import { setMark, useSupportState } from './_support-data';

type Macro = { id: string; name: string; updated: string; uses: number; en: string; es: string; esOutdated?: boolean };

const MACROS: Macro[] = [
  {
    id: 'appeal-fee',
    name: 'Appeal fee and refunds',
    updated: 'Nov 6',
    uses: 412,
    en: 'Upheld, even in part: full $250 refunded.',
    es: 'Si su apelación se acepta, se reembolsan los $250.',
    esOutdated: true,
  },
  {
    id: 'credit-refund',
    name: 'Credit refund (AI usage)',
    updated: 'Oct 30',
    uses: 288,
    en: 'Your agent couldn’t find a pro this time, so we’ve put the credits back in your account.',
    es: 'Su agente no encontró un profesional esta vez, así que devolvimos los créditos a su cuenta.',
  },
  {
    id: 'vendor-cancelled',
    name: 'Vendor cancelled my job',
    updated: 'Oct 28',
    uses: 195,
    en: 'Sorry the pro cancelled. Your hold is voided in full and your agent is already looking for another pro.',
    es: 'Lamentamos que el profesional cancelara. Su retención se anuló por completo y su agente ya busca otro profesional.',
  },
  {
    id: 'pro-term',
    name: 'Pro plan minimum term',
    updated: 'Nov 6',
    uses: 74,
    en: 'The Pro plan has a 3-month minimum. After that you can cancel any time from Subscription.',
    es: 'El plan Pro tiene un mínimo de 3 meses. Después puede cancelarlo cuando quiera desde Suscripción.',
  },
  {
    id: 'kill-switch',
    name: 'Kill switch: call vendors directly',
    updated: 'Nov 12',
    uses: 9,
    en: 'Your agent has paused outreach for a moment. For your emergency, please call these pros directly; their numbers are in your app.',
    es: 'Su agente pausó el contacto por un momento. Para su emergencia, llame directamente a estos profesionales; sus números están en su app.',
  },
];

/**
 * SS13 Macros and canned replies — Figma web 214:4132 (J3 Support, SW22). Reusable answers in English and Spanish (the
 * canned replies on Live chats). A row opens it beside the table to edit; when the English changed after the Spanish,
 * the Spanish is out of date until someone updates it and saves. Preview shows it as a customer would see it.
 * Review changes: a "Kill switch: call vendors directly" macro, which the Emergency dispatch board opens (?macro=,
 * Figma branch "Kill-switch script"); Help articles in the header (SS14).
 */
export default function MacrosAndCannedReplies(_: ScreenProps) {
  const [params] = useSearchParams();
  const state = useSupportState();
  const [picked, setPicked] = useState(MACROS.find((m) => m.id === params.get('macro'))?.id ?? MACROS[0].id);
  const base = MACROS.find((m) => m.id === picked)!;
  const saved = state.marks[`macro:${base.id}`] ? (JSON.parse(state.marks[`macro:${base.id}`]) as { en: string; es: string }) : null;
  const macro = { ...base, ...(saved ?? {}), esOutdated: base.esOutdated && !saved };
  const [en, setEn] = useState(macro.en);
  const [es, setEs] = useState(macro.es);
  const [preview, setPreview] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const outdated = (m: Macro) => m.esOutdated && !state.marks[`macro:${m.id}`];

  const pick = (id: string) => {
    const b = MACROS.find((m) => m.id === id)!;
    const s = state.marks[`macro:${id}`] ? JSON.parse(state.marks[`macro:${id}`]) : {};
    setPicked(id);
    setEn(s.en ?? b.en);
    setEs(s.es ?? b.es);
    setPreview(false);
    setNote(null);
  };

  return (
    <SupportPage
      active="conversations"
      breadcrumb={useCrumb('Macros and canned replies')}
      title="Macros and canned replies"
      subtitle="Reusable answers in English and Spanish"
      actions={
        <Button variant="secondary" to={supportPath('SS14', '?from=macros')}>
          Help articles
        </Button>
      }
    >
      <div className="hc-support__cols">
        <div className="hc-support__col">
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Macro</th>
                  <th scope="col">Languages</th>
                  <th scope="col">Updated</th>
                  <th scope="col">Uses</th>
                </tr>
              </thead>
              <tbody>
                {MACROS.map((m) => (
                  <tr key={m.id} className={m.id === picked ? 'is-current' : undefined}>
                    <th scope="row">
                      <SelectRowButton onClick={() => pick(m.id)}>{m.name}</SelectRowButton>
                    </th>
                    <td>{outdated(m) ? 'EN · ES out of date' : 'EN · ES'}</td>
                    <td>{state.marks[`macro:${m.id}`] ? 'Today' : m.updated}</td>
                    <td>{m.uses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <Card className="hc-support__side" gap={3}>
          <h2 className="hc-large-bold">{macro.name}</h2>
          {note && (
            <Banner tone="success" onClose={() => setNote(null)}>
              {note}
            </Banner>
          )}
          <Input label="English" required type="multiline" value={en} onValueChange={setEn} />
          <Input label="Spanish" required type="multiline" value={es} onValueChange={setEs} />
          {macro.esOutdated && (
            <Banner tone="warning" title="Spanish out of date">
              English changed Nov 6. Update the Spanish before agents use it.
            </Banner>
          )}
          <div className="hc-support-actions">
            <Button
              disabled={!en.trim() || !es.trim() || (en === macro.en && es === macro.es && !macro.esOutdated)}
              onClick={() => {
                setMark(`macro:${base.id}`, JSON.stringify({ en: en.trim(), es: es.trim() }));
                setNote('Saved. Agents see the new wording in their canned replies.');
              }}
            >
              Save
            </Button>
            <Button variant="secondary" onClick={() => setPreview((p) => !p)}>
              {preview ? 'Hide preview' : 'Preview'}
            </Button>
          </div>
          {preview && (
            <SupportThread
              messages={[
                { from: 'You · English', text: en },
                { from: 'You · Spanish', text: es },
              ]}
            />
          )}
        </Card>
      </div>
    </SupportPage>
  );
}
