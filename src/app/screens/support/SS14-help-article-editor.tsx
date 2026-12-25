import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { SupportPage, supportPath, useCrumb } from './_console';
import { setMark, useSupportState } from './_support-data';

const ARTICLE = {
  title: 'How appeals and the $250 fee work',
  en: 'Disputes are first decided by AI. You can appeal to a person within 7 days of the ruling. The appeal fee is $250; if your appeal is upheld, even in part, the full $250 is refunded.',
  es: 'Las disputas primero las decide la IA. Puede apelar ante una persona en un plazo de 7 días. La tarifa de apelación es de $250; si su apelación se acepta, aunque sea en parte, se reembolsan los $250.',
};

/**
 * SS14 Help article editor — Figma web 214:4340 (J3 Support, SW18). Edits a help article in English and Spanish and
 * where it's published: homeowner help (C32) and vendor help (V28). It opens on the article being edited (its saved
 * text, not a fill-in). Articles on money or legal terms (this one is tagged Money) need admin review before
 * publishing, so the button is Send for review; Save draft keeps it as a draft. Both need a title, both languages and
 * somewhere to publish.
 */
export default function HelpArticleEditor(_: ScreenProps) {
  const state = useSupportState();
  const status = state.marks['article:appeals'] ?? 'Draft';
  const [title, setTitle] = useState(ARTICLE.title);
  const [en, setEn] = useState(ARTICLE.en);
  const [es, setEs] = useState(ARTICLE.es);
  const [homeowner, setHomeowner] = useState(true);
  const [vendor, setVendor] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const ready = title.trim() && en.trim() && es.trim() && (homeowner || vendor);
  const inReview = status === 'In review';

  return (
    <SupportPage
      breadcrumb={useCrumb('Help article editor')}
      title="Help article editor"
      subtitle="Write and publish help articles to homeowner (C32) and vendor (V28) help"
      actions={
        <Button variant="secondary" to={supportPath('SS16', '?from=articles')}>
          Support metrics
        </Button>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      <div className="hc-support__cols">
        <Card className="hc-support__col" gap={3}>
          <Input label="Title" required value={title} onValueChange={setTitle} disabled={inReview} />
          <Input label="English" required type="multiline" value={en} onValueChange={setEn} disabled={inReview} />
          <Input label="Spanish" required type="multiline" value={es} onValueChange={setEs} disabled={inReview} />
          <div className="hc-support-actions">
            <StatusPill label="Money" tone="warning" />
            <StatusPill label={status} tone={inReview ? 'info' : 'neutral'} />
          </div>
        </Card>
        <Card className="hc-support__side" gap={3}>
          <fieldset className="hc-support-radios" disabled={inReview}>
            <legend className="hc-large-bold">
              Publish to
              <RequiredMark />
            </legend>
            <Checkbox label="Homeowner help (C32)" checked={homeowner} onChange={(e) => setHomeowner(e.target.checked)} />
            <Checkbox label="Vendor help (V28)" checked={vendor} onChange={(e) => setVendor(e.target.checked)} />
          </fieldset>
          <Banner tone="info" title="Admin review">
            Articles on money or legal terms need admin review before publishing.
          </Banner>
          <div className="hc-support-actions">
            <Button
              disabled={!ready || inReview}
              onClick={() => {
                setMark('article:appeals', 'In review');
                setNote('Sent to an admin for review. It’s published once they approve it.');
              }}
            >
              {inReview ? 'In review' : 'Send for review'}
            </Button>
            <Button
              variant="secondary"
              disabled={!ready || inReview}
              onClick={() => {
                setMark('article:appeals', 'Draft');
                setNote('Draft saved.');
              }}
            >
              Save draft
            </Button>
          </div>
          <p className="hc-small hc-muted">Version 4 · last published Oct 30 by K. Ruiz</p>
        </Card>
      </div>
    </SupportPage>
  );
}
