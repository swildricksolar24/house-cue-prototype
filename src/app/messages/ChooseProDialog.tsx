import { FormDialog } from '../shells/EditDialog';
import { projectRefOf } from '../screens/homeowner/_record-refs';
import { choosePro, getChat, PARTIES, partyName, quoteConvos, type Conversation } from './store';

/**
 * Review change: choosing a pro on Compare quotes (C14) first asks you to confirm why the others weren't chosen. Your
 * agent drafts a reason for each from the quotes (price, warranty); you can change any of them. Each pro sees only
 * theirs, and their conversation turns Not selected (messages/store.ts choosePro). Not a screen.
 */

const proOf = (c: Conversation) => getChat(c.chatId)?.members.find((m) => PARTIES[m.id]?.role === 'pro')?.id ?? c.chatId;

function draft(other: Conversation, chosen: Conversation | undefined): string {
  const diff = (other.price ?? 0) - (chosen?.price ?? 0);
  if (chosen && diff < 0) return `Your quote was $${-diff} lower, but we chose a pro with a stronger trust record and more jobs nearby.`;
  if (chosen && diff > 0) return `We chose a quote that was $${diff} lower for the same work.`;
  if (other.warranty && !chosen?.warranty) return 'We chose a pro who could come sooner.';
  return 'We chose another pro who could come sooner at a similar price.';
}

export function ChooseProDialog({ quote, pro, onConfirm, onCancel }: { quote: string; pro: string; onConfirm: () => void; onCancel: () => void }) {
  const all = quoteConvos(quote);
  const chosen = all.find((c) => proOf(c) === pro);
  const others = all.filter((c) => c !== chosen && c.status === 'quoted');
  const values = Object.fromEntries(others.map((c) => [proOf(c), draft(c, chosen)]));
  return (
    <FormDialog
      title={`Choose ${partyName(pro)}`}
      description={
        others.length
          ? 'Your agent drafted why for each of the other pros, from their quotes. Change any of them; each pro sees only theirs, and their conversation with you closes as Not selected.'
          : 'No other pros are waiting on this request.'
      }
      fields={others.map((c) => ({ key: proOf(c), label: `${partyName(proOf(c))}${c.price ? ` · $${c.price}` : ''}`, field: { kind: 'text' as const } }))}
      values={values}
      width="wide"
      submitLabel={others.length ? 'Send and Continue' : 'Continue'}
      countsAsEdit={false}
      onSave={(v) => {
        choosePro(quote, pro, v, projectRefOf(quote));
        onConfirm();
      }}
      onCancel={onCancel}
    />
  );
}
