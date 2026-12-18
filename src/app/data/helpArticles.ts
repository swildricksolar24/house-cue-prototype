/**
 * Help article content for C32 Help's article dialog (review change: View opens the article). Placeholder copy, written
 * to match what the prototype's own screens say (10% held for 30 days, the $250 appeal fee, 240 credits a year,
 * 1-year workmanship warranty). Keyed by the article title in C32's list.
 */
export type HelpSection = { heading: string; text: string };

/** One article in a Help list: dates, authors and reader ratings (1 to 5 stars, with how many rated) are placeholders */
export type HelpArticle = {
  title: string;
  description: string;
  published: string;
  author: string;
  stars: number;
  ratings: number;
};

/** The homeowner Help articles (C32, and the Help menu's search), newest first; the first five are the popular ones. Dates, authors and reader ratings (1 to 5 stars, with how
 * many readers rated) are placeholders */
export const helpArticles: HelpArticle[] = [
  {
    title: 'How payment holds work',
    description: 'Holds, sign-off and the 30-day holdback',
    published: 'Nov 4, 2026',
    author: 'Dana Whitfield',
    stars: 5,
    ratings: 126,
  },
  {
    title: 'Cancel or reschedule a project',
    description: 'Fees, timing and refunds',
    published: 'Oct 21, 2026',
    author: 'Marco Ibarra',
    stars: 4,
    ratings: 98,
  },
  {
    title: 'Disputes and appeals',
    description: 'AI rulings, appeals and the $250 fee',
    published: 'Oct 9, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 87,
  },
  {
    title: 'Warranty claims',
    description: 'Callbacks to the pro and maker claims',
    published: 'Sep 30, 2026',
    author: 'Priya Raman',
    stars: 5,
    ratings: 64,
  },
  {
    title: 'Your agent and your data',
    description: 'What it knows and how to change it',
    published: 'Sep 12, 2026',
    author: 'Marco Ibarra',
    stars: 5,
    ratings: 152,
  },
  {
    title: 'Book a pro through your agent',
    description: 'Quotes, scheduling and confirmations',
    published: 'Sep 3, 2026',
    author: 'Priya Raman',
    stars: 4,
    ratings: 71,
  },
  {
    title: 'Membership and credits',
    description: 'What Member adds and how credits roll over',
    published: 'Aug 27, 2026',
    author: 'Dana Whitfield',
    stars: 5,
    ratings: 109,
  },
  {
    title: 'Emergency requests',
    description: 'When to use Emergency and what it costs',
    published: 'Aug 20, 2026',
    author: 'Marco Ibarra',
    stars: 5,
    ratings: 58,
  },
  {
    title: 'Your home record',
    description: 'Items, documents and the maintenance plan',
    published: 'Aug 14, 2026',
    author: 'Priya Raman',
    stars: 3,
    ratings: 42,
  },
  {
    title: 'Household and caregiver access',
    description: 'Who can see what, and who can approve projects',
    published: 'Aug 6, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 37,
  },
  {
    title: 'Change orders',
    description: 'Approving extra work in the middle of a project',
    published: 'Jul 30, 2026',
    author: 'Marco Ibarra',
    stars: 3,
    ratings: 29,
  },
  {
    title: 'Receipts and invoices',
    description: 'Where to find them and how to download them',
    published: 'Jul 22, 2026',
    author: 'Priya Raman',
    stars: 4,
    ratings: 51,
  },
  {
    title: 'Rental properties',
    description: 'Tenants, access times and the Portfolio plan',
    published: 'Jul 15, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 33,
  },
  {
    title: 'Rating your pro',
    description: 'How ratings work and when you can leave one',
    published: 'Jul 8, 2026',
    author: 'Marco Ibarra',
    stars: 4,
    ratings: 46,
  },
  {
    title: 'Delete your account',
    description: 'What we keep, what we erase and how long it takes',
    published: 'Jul 1, 2026',
    author: 'Priya Raman',
    stars: 5,
    ratings: 61,
  },
];

export const helpArticleBodies: Record<string, HelpSection[]> = {
  'How payment holds work': [
    {
      heading: 'When you book',
      text: 'When you book a pro, we place a hold on your card for the quoted price. Nothing is charged yet, and the pro can see that the money is there.',
    },
    {
      heading: 'When the project is done',
      text: 'Once the pro marks the project complete, you check the work and sign off. Signing off releases 90% of the payment to the pro.',
    },
    {
      heading: 'The 30-day holdback',
      text: 'The last 10% is held for 30 days in case something goes wrong. If you report a problem in that time, the holdback stays put until it is sorted out. Otherwise it goes to the pro automatically.',
    },
  ],
  'Cancel or reschedule a project': [
    {
      heading: 'Rescheduling',
      text: 'Open the project and choose Reschedule. Your agent offers the pro’s open times, and the new time is confirmed once the pro accepts.',
    },
    {
      heading: 'Cancelling',
      text: 'You can cancel from the project page. You see any fee due under the pro’s terms before you confirm, plus a trip fee if the pro was already on the way.',
    },
    {
      heading: 'Refunds',
      text: 'Anything you are not charged is released from your card hold right away. Your bank may take a few days to show it.',
    },
  ],
  'Disputes and appeals': [
    {
      heading: 'Opening a dispute',
      text: 'If the work isn’t right and you can’t sort it out with the pro, open a dispute from the project. Add photos and a short description of what went wrong.',
    },
    {
      heading: 'The AI ruling',
      text: 'Our AI reviews the project record, messages and photos from both sides and gives a ruling, usually within a day. Money on hold stays held until then.',
    },
    {
      heading: 'Appealing to a person',
      text: 'If you disagree with the ruling, you can appeal to a person for a $250 fee. A support specialist reviews everything again and their decision is final.',
    },
  ],
  'Warranty claims': [
    {
      heading: 'Callbacks to the pro',
      text: 'Most projects come with a 1-year workmanship warranty. If the same problem comes back, start a warranty claim from the project and the pro is asked to come back and fix it at no cost.',
    },
    {
      heading: 'Maker claims',
      text: 'If a part or appliance fails, your agent can start a claim with the maker using the model and serial number in your home record.',
    },
    {
      heading: 'What you need',
      text: 'Photos of the problem and when you first noticed it. Your agent fills in the rest from the project record.',
    },
  ],
  'Your agent and your data': [
    {
      heading: 'What your agent knows',
      text: 'Your agent uses your home record, your projects and your messages to find pros, compare quotes and keep track of maintenance.',
    },
    {
      heading: 'What pros see',
      text: 'Pros only see what a project needs: the address, the problem and the photos you share. They never see your payment details.',
    },
    {
      heading: 'Changing it',
      text: 'Go to Account, then Privacy, to see what is stored, download it or delete parts of it.',
    },
  ],
  'Book a pro through your agent': [
    {
      heading: 'Describe the project',
      text: 'Tell your agent what is wrong, in your own words, and add a photo if you can. It asks a few follow-up questions if it needs them.',
    },
    {
      heading: 'Compare quotes',
      text: 'Your agent gathers quotes from vetted pros and ranks them by trust and price, using your preferences.',
    },
    {
      heading: 'Confirm',
      text: 'Pick a quote and a time. Your agent books it and sends you a confirmation with everything in one place.',
    },
  ],
  'Membership and credits': [
    {
      heading: 'What Member adds',
      text: 'Member includes priority booking, a lower service fee and AI credits for things like quote comparisons and maintenance plans.',
    },
    {
      heading: 'Credits',
      text: 'Member comes with 240 AI credits a year, added at 20 a month. Unused credits roll over.',
    },
    {
      heading: 'Changing your plan',
      text: 'You can switch plans or cancel from Account at any time. Changes take effect at the next billing date.',
    },
  ],
  'Emergency requests': [
    {
      heading: 'When to use Emergency',
      text: 'Use Emergency for problems that can’t wait: a burst pipe, no heat in winter, an electrical smell. Your agent looks for the first available pro nearby.',
    },
    {
      heading: 'What it costs',
      text: 'Emergency visits can cost more than a booked visit. You see the pro’s price before you confirm.',
    },
    {
      heading: 'Stay safe',
      text: 'If anyone is in danger, call 911 first. Your agent can tell you how to shut off water, gas or power while you wait.',
    },
  ],
  'Your home record': [
    {
      heading: 'What it holds',
      text: 'Your home record keeps your rooms, appliances, documents and every project done on the house, in one place.',
    },
    {
      heading: 'Your maintenance plan',
      text: 'Your agent uses the record to plan upkeep, like filter changes and inspections, and reminds you when something is due.',
    },
    {
      heading: 'Adding to it',
      text: 'Add items yourself, scan a label or let your agent fill it in after each project.',
    },
  ],
  'Household and caregiver access': [
    {
      heading: 'Inviting someone',
      text: 'Invite a partner, family member or caregiver from Account, then Household. They get their own login.',
    },
    {
      heading: 'What they can do',
      text: 'Choose what each person can see and whether they can approve projects, and set a spending limit for them.',
    },
    {
      heading: 'Removing access',
      text: 'You can change or remove someone’s access at any time. Projects they booked stay in your home record.',
    },
  ],
  'Change orders': [
    {
      heading: 'What a change order is',
      text: 'If a pro finds more work once a project has started, they send a change order with the extra cost and why it is needed.',
    },
    {
      heading: 'Approving it',
      text: 'You approve or decline it in the app. Nothing extra is charged until you approve.',
    },
    {
      heading: 'Over your limit',
      text: 'If the change takes the project over your budget or your agent’s limit, you are asked before anything goes ahead.',
    },
  ],
  'Receipts and invoices': [
    {
      heading: 'Where to find them',
      text: 'Every receipt and invoice is saved with its project, and in Account, then Payments.',
    },
    {
      heading: 'Downloading',
      text: 'Open a receipt and choose Download to save a PDF, or send a year of them at once for your taxes.',
    },
    {
      heading: 'Something looks wrong',
      text: 'If an amount looks wrong, start from the receipt and talk to us. Your agent shares the project details for you.',
    },
  ],
  'Rental properties': [
    {
      heading: 'Adding a rental',
      text: 'Add each rental to your portfolio. Each property gets its own home record and its own rules.',
    },
    {
      heading: 'Tenants',
      text: 'Invite tenants so they can report problems. You choose what they can book and what needs your approval.',
    },
    {
      heading: 'Access times',
      text: 'Set when pros may enter, and your tenants are told before each visit.',
    },
  ],
  'Rating your pro': [
    {
      heading: 'When you can rate',
      text: 'You can rate a pro once you have signed off on the project.',
    },
    {
      heading: 'How ratings are used',
      text: 'Ratings show on the pro’s profile and quotes and feed into their trust score.',
    },
    {
      heading: 'Editing a rating',
      text: 'You can edit your rating for 30 days. After that it stays as it is.',
    },
  ],
  'Delete your account': [
    {
      heading: 'What we erase',
      text: 'Your profile, home record, messages and agent history are erased.',
    },
    {
      heading: 'What we keep',
      text: 'We keep payment and tax records for as long as the law requires, and money still on hold stays held until it is released.',
    },
    {
      heading: 'How long it takes',
      text: 'Your account is closed straight away and your data is erased within 30 days. You can request it even if you can’t sign in.',
    },
  ],
};

/**
 * The pro Help and support's Popular articles (V28; the four drawn in Figma), with placeholder dates, authors and ratings.
 * Their text matches what the pro screens say: 10% held until 30 days after sign-off and nothing held at 85+ (V16),
 * Free 5% / Pro $25 a month and 2.5% (V53), the 85 / 70 / 60 tier lines (V36), free appeals answered in about 2
 * business days (V39).
 */
export const proHelpArticles: HelpArticle[] = [
  {
    title: 'Getting paid and holdbacks',
    description: 'Payouts, the 10% holdback and instant payout',
    published: 'Nov 6, 2026',
    author: 'Priya Raman',
    stars: 5,
    ratings: 142,
  },
  {
    title: 'Your score and tier',
    description: 'What goes into your score and what each tier unlocks',
    published: 'Oct 28, 2026',
    author: 'Marco Ibarra',
    stars: 4,
    ratings: 117,
  },
  {
    title: 'Disputes and appeals',
    description: 'Chargebacks, job disputes and free appeals',
    published: 'Oct 15, 2026',
    author: 'Dana Whitfield',
    stars: 4,
    ratings: 89,
  },
  {
    title: 'Free and Pro plans',
    description: 'Fees, the $25 Pro plan and switching',
    published: 'Sep 24, 2026',
    author: 'Priya Raman',
    stars: 5,
    ratings: 76,
  },
];

/** Pro article text, keyed by title (Disputes and appeals differs from the homeowner article of the same name) */
export const proHelpArticleBodies: Record<string, HelpSection[]> = {
  'Getting paid and holdbacks': [
    {
      heading: 'When you get paid',
      text: 'When the homeowner signs off a job, its total less the HouseCue fee is released to your payout account.',
    },
    {
      heading: 'The holdback',
      text: 'Below Preferred, 10% of each job is held until 30 days after sign-off, in case of a warranty callback or dispute. At 85 and above nothing is held.',
    },
    {
      heading: 'Instant payout',
      text: 'Need it sooner? Instant payout sends released funds to your debit card for 2.5%. The holdback is never cashed out early.',
    },
  ],
  'Your score and tier': [
    {
      heading: 'What goes into your score',
      text: 'Your score is made of your reviews, on-time arrivals, proof photos, callbacks and disputes, each with its own weight. It updates daily.',
    },
    {
      heading: 'The tiers',
      text: 'Preferred is 85 and above, Approved 70 to 84 and Probationary 60 to 69. Below 60 you’re building standing and mostly see out-of-network leads.',
    },
    {
      heading: 'Disagree with an input?',
      text: 'If a review or a late arrival was counted wrongly, contact support from this page with the job attached and choose the score topic.',
    },
  ],
  'Disputes and appeals': [
    {
      heading: 'When a homeowner disputes a job',
      text: 'The payment for that job stays held while we look at the job’s photos, messages and timeline. You can add your side from the job.',
    },
    {
      heading: 'Chargebacks',
      text: 'If a homeowner’s bank reverses a payment, we tell you straight away and show what we sent the bank. Proof photos are your best evidence.',
    },
    {
      heading: 'Appealing a decision',
      text: 'Removal, suspension and rejection appeals are free. Send one from Account, and we usually answer within 2 business days.',
    },
  ],
  'Free and Pro plans': [
    {
      heading: 'Free',
      text: 'Free costs nothing a month, and HouseCue keeps 5% of each job.',
    },
    {
      heading: 'Pro',
      text: 'Pro is $25 a month, and the fee drops to 2.5% of each job. It pays for itself once you do about $1,000 of work a month.',
    },
    {
      heading: 'Switching',
      text: 'You can switch to Free anytime from Manage subscription. The new fee applies to jobs booked after the switch.',
    },
  ],
};
