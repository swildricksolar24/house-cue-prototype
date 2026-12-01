import { getCompanyName } from '../../prototype/portfolio';
import { firstName, rentalLabel, type TenantInvite } from '../../prototype/tenantInvite';
import { tenantJobs } from './_tenant-jobs';

/**
 * Review change: the agent chat in tenant mode (C09 on the tenant journey). The tenant's agent doesn't ask pros for
 * quotes, book or pay: it puts emergencies first, answers about visits and costs from what the landlord shares, and
 * offers to send anything else to the landlord as a request (the tenant Report an issue form, C13).
 * report: show a "Send this to your landlord" card under the answer.
 */
export type TenantAnswer = { text: string; report?: boolean; emergency?: boolean };

export const tenantIntro = (p: TenantInvite) =>
  `Hi ${firstName(p.name)}. I’m your HouseCue agent for ${rentalLabel(p)}. Tell me what’s wrong and I’ll check if it’s urgent, ask for a photo and send it to ${getCompanyName()}. Your landlord approves and pays for repairs.`;

export function tenantAnswer(text: string, p: TenantInvite): TenantAnswer {
  const q = text.toLowerCase();
  const company = getCompanyName();
  if (/\b(gas|smell|spark|sparks|smoke|fire|flood|flooding|burst|carbon|no (heat|water|power|cooling|ac)|sewage)\b/.test(q)) {
    return {
      // Review change: the reply offers "Alert <landlord> now", which opens the tenant Emergency (C22)
      text: `That sounds urgent. If you smell gas or see fire or smoke, leave now and call 911 first. Otherwise alert ${company} as an emergency: they get a call and a text, and if they don’t answer in 15 minutes I book a 24/7 pro under their emergency rules.`,
      emergency: true,
    };
  }
  if (/\b(visit|when|schedule|scheduled|coming|come|appointment|entry)\b/.test(q)) {
    const next = tenantJobs(p).find((j) => j.kind === 'visit');
    return {
      text: next
        ? `Next up: ${next.title} (${next.status.toLowerCase()}, ${next.next}). You’ll get an entry notice before anyone comes in. You can change when pros may visit in Access.`
        : 'No visits are planned right now. You’ll get an entry notice before anyone comes in.',
    };
  }
  if (/\b(cost|costs|pay|paid|price|bill|invoice|charge)\b/.test(q)) {
    return {
      text: `${company} pays for repairs, so you won’t be charged in HouseCue. They share job status with you, not prices. Ask them directly if you need a figure.`,
    };
  }
  return {
    text: `Got it: “${text.trim()}”. I can send this to ${company} as a request. Add a photo or video on the next screen so the pro knows what to bring.`,
    report: true,
  };
}
