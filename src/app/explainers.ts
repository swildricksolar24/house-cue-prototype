/**
 * Review change: the words Explainer mode shows (prototype/explainer.ts, shells/Explainer.tsx), all in one place so they
 * read the same and it's easy to see what has one. Each says what a page, card or field is for, not how to use it: one
 * sentence, about 15 words or fewer, everyday words.
 */
export const EXPLAINERS = {
  // Pages (under the title)
  dashboard: 'Your homes at a glance: what needs you now, what’s coming up and what your agent is doing.',
  agent: 'Your assistant for the home: it finds pros, compares quotes and keeps track of upkeep for you.',
  messages: 'Your conversations with pros about the work they’re doing for you.',
  calendar: 'Everything with a date across your properties, in one place.',
  'find-pro': 'Trusted local pros you can hire, checked and rated by HouseCue.',
  properties: 'The homes you own, share or rent out, each with its own record.',
  appliances: 'The systems and appliances in your homes, with their age, warranties and care.',
  tasks: 'Everything your home needs done: upkeep made for your home, plus your own tasks, reminders and follow-ups.',
  projects: 'Work a pro is booked to do, is doing or has done for you, with its visits, payments and documents.',
  quotes: 'Prices you’ve asked pros for. Compare them here; the one you choose becomes a project.',
  budget: 'What your home will likely cost and when, what to set aside for it, and the rebates you can get. Pick a box or a year to see only what’s in it.',
  documents: 'Receipts, warranties, manuals and permits for your homes, kept together.',
  people: 'Who can see and help with your homes.',
  settings: 'Your profile, billing, privacy and how HouseCue works for you.',
  help: 'Answers to common questions, and ways to reach the HouseCue team.',
  // A property's tabs (under the tabs)
  'tab-property': 'The basics about this home: its type, size, age and who it belongs to.',
  'tab-rooms': 'The rooms in this home and what they’re made of, so upkeep fits each one.',
  'tab-appliances': 'The systems and appliances in this home, with their age, warranties and care.',
  'tab-plan': 'Everything this home needs done: its upkeep, your own tasks, reminders and follow-ups.',
  'tab-jobs': 'Work pros are doing or have done on this home.',
  'tab-budget': 'What this home will likely cost and when, what to set aside for it, and the rebates you can get. Pick a box or a year to see only what’s in it.',
  'tab-documents': 'Every paper for this home in one list: what you add, and what comes from your projects, tasks and appliances. Your agent says what’s ending soon and what’s missing.',
  'tab-suggestions': 'Ideas from your agent to save you time or money on this home, and where each one shows.',
  'tab-people': 'Who this home is shared with, and what each person can see and do.',
  'tab-settings': 'How your agent looks after this home. Changes save as you make them.',
  // Cards
  'coming-replacements': 'When each appliance will likely need replacing, roughly what it costs, and what to set aside.',
  savings: 'Rebates, credits and discounts you can claim for this home.',
  'task-page': 'One thing your home needs, when it’s due, and what it’s linked to.',
  'task-schedule': 'When it’s due, how often it comes back, and what it’s for. Change any of them right here.',
  'task-attachments': 'Photos, videos, files and web links for this task: a manual page, a photo of the part, a how-to video.',
  'task-linked': 'Service plans, documents and budget items this task goes with.',
  'task-history': 'Every time it’s been done, skipped or put off, and every change to it.',
  'task-subtasks': 'Jobs that have to be done before this task is. Each is a task of its own, with its own date, steps and notes; tick it off, open it, or delete it if it’s no longer needed. This task can’t be marked done until every subtask is, and a repeating task’s subtasks come back with it each time.',
  'task-steps': 'What doing it yourself involves, and how to stay safe: videos and manuals that show how, then each step to tick as you go. A step can point to the moment in a video or the page of a manual that covers it.',
  'quote-about': 'Everything on your request, in the same order as the form. Vendors see all of it except your budget and who handles it. Change it with the pencil; the pros who have it are told.',
  'quote-vendors': 'Every pro your request went to: who picked them, whether you’ve used them before, and where their quote is. Click one to see their profile. Nudge reminds the ones who haven’t quoted.',
  'quote-advice': 'What similar work usually costs in your area, with a dot for each of your quotes (the filled one is your agent’s pick), and what your other options would cost.',
  'quote-confirmations': 'Everything you approved for this quote and when: details shared, estimate visits and your final choice.',
  'project-about': 'What the project is, where in the home, and what your agent made of it. Change any of it with the pencil.',
  'project-pro': 'Who is doing the work and what HouseCue checked about them: licence, insurance, background and complaints.',
  'project-watch': 'How your project is going in your agent’s words: what it’s doing, what it needs from you and what it can’t tell.',
  'project-tracking': 'The vendor isn’t on HouseCue, so this only keeps track: your dates, price, notes, photos and files. Messages, progress updates and payment protection start if they join and accept the job.',
  'project-schedule': 'Every visit and the deadline. A time changes only when you both say yes.',
  'project-plan': 'Every step from choosing the pro to the last payment, who does it, and what moved.',
  'project-right': 'What to try yourself before you sign off. Add anything that matters to you.',
  'project-activity': 'Everything you, your agent and the pro did on this project. It fills itself in.',
  'project-money': 'Your money never goes straight to the pro. It’s held on your card when you book and paid when you sign off, or a section at a time as you approve it. The last 10% waits 30 days.',
  'quote-compare': 'Review Quote opens a quote in full. Tick up to 4 to see them side by side, with what matters most to you first. Best marks the strongest on each row.',
  'project-checklist': 'The work from the quote you chose. The pro marks each item done with a photo; you verify it or flag it. Payment waits until you sign off, or approve a section.',
  'task-actions': 'Everything you can do with this task: mark it done, put it off, change when it comes back, link it, order its part, get quotes, or make it a project with a vendor you’ve picked.',
  'record-notes': 'What to remember about it, like a paint color, a part number or who to call. Tick Pop-up to see a note each time you open the page.',
  'task-notes': 'What to remember next time, like the filter size, the part number or who to call.',
  // Fields
  'field-task-type': 'A task is something to do; a reminder is a date to remember; a follow-up checks back on a project.',
  'field-task-priority': 'High is for what matters most, like safety; Low can wait. Most things are Normal.',
  'field-due': 'Someday is for things with no date yet: they wait at the end of your list.',
  'field-repeat-from': 'Completed date suits filters; due date keeps a fixed schedule, for seasonal jobs.',
} as const;

export type ExplainerKey = keyof typeof EXPLAINERS;
