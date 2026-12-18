/**
 * Review change: what the Resource Hub (C96) offers: DIY guides, videos and articles, each about one topic. Placeholder
 * copy, written for homes in Phoenix and Tucson; videos have no footage yet (the player is a stand-in). More topics and
 * kinds will be added: a topic or a kind is just a new value here.
 */

export type ResourceTopic =
  | 'Heating & Cooling'
  | 'Plumbing'
  | 'Electrical'
  | 'Appliances'
  | 'Outdoor & Pool'
  | 'Safety'
  | 'Saving Money'
  | 'Using HouseCue';

export const RESOURCE_TOPICS: ResourceTopic[] = [
  'Heating & Cooling',
  'Plumbing',
  'Electrical',
  'Appliances',
  'Outdoor & Pool',
  'Safety',
  'Saving Money',
  'Using HouseCue',
];

export type ResourceKind = 'DIY Guide' | 'Video' | 'Article';

type Base = { id: string; title: string; summary: string; topic: ResourceTopic; featured?: boolean };
export type DiyGuide = Base & {
  kind: 'DIY Guide';
  minutes: number;
  difficulty: 'Easy' | 'Medium';
  tools: string[];
  /** A warning shown before the steps */
  safety?: string;
  steps: string[];
};
export type Video = Base & { kind: 'Video'; length: string; chapters: { at: string; title: string }[] };
export type Article = Base & { kind: 'Article'; minutes: number; sections: { heading: string; text: string }[] };
export type Resource = DiyGuide | Video | Article;

export const RESOURCES: Resource[] = [
  {
    id: 'started-video',
    kind: 'Video',
    featured: true,
    title: 'Getting started with HouseCue',
    summary: 'Your dashboard, your agent, your tasks and finding a pro, in three minutes.',
    topic: 'Using HouseCue',
    length: '3:05',
    chapters: [
      { at: '0:00', title: 'Your dashboard' },
      { at: '0:42', title: 'What your agent can do' },
      { at: '1:30', title: 'Tasks and reminders' },
      { at: '2:15', title: 'Finding a pro' },
    ],
  },
  {
    id: 'hvac-filter',
    kind: 'DIY Guide',
    title: 'Replace your HVAC filter',
    summary: 'A clean filter keeps the air cleaner and your AC from working harder than it needs to.',
    topic: 'Heating & Cooling',
    minutes: 10,
    difficulty: 'Easy',
    tools: ['A new filter in the same size', 'A marker'],
    steps: [
      'Turn the thermostat off.',
      'Find the filter: in the return vent on a wall or ceiling, or in a slot by the air handler.',
      'Note the size printed on the old filter’s edge, then slide it out.',
      'Slide the new one in with the arrow on its edge pointing toward the air handler.',
      'Write today’s date on the edge, close the vent and turn the thermostat back on.',
    ],
  },
  {
    id: 'slow-drain',
    kind: 'DIY Guide',
    title: 'Clear a slow drain without chemicals',
    summary: 'Hair and soap build-up cause most slow drains. You can usually clear them in minutes.',
    topic: 'Plumbing',
    minutes: 20,
    difficulty: 'Easy',
    tools: ['A plastic drain snake', 'Baking soda', 'White vinegar', 'A kettle of hot water'],
    steps: [
      'Take out the stopper. Most lift out or unscrew; some need the rod under the sink loosened.',
      'Push the drain snake down, twist it and pull it back slowly. Repeat until it comes up clean.',
      'Pour in half a cup of baking soda, then a cup of vinegar. Cover the drain for 15 minutes.',
      'Flush with hot (not boiling) water.',
      'Still slow? The clog is further down. Book a plumber.',
    ],
  },
  {
    id: 'gfci',
    kind: 'DIY Guide',
    title: 'Test your GFCI outlets',
    summary: 'The outlets with Test and Reset buttons protect you near water. Check them once a month.',
    topic: 'Electrical',
    minutes: 10,
    difficulty: 'Easy',
    tools: ['A small lamp or a plug-in tester'],
    safety: 'If an outlet is warm, buzzes or smells of burning, stop and call an electrician.',
    steps: [
      'Plug the lamp in and turn it on.',
      'Press Test. The lamp should go off.',
      'Press Reset. The lamp should come back on.',
      'If the lamp stays on after Test, or Reset won’t stay in, the outlet needs replacing.',
    ],
  },
  {
    id: 'water-heater',
    kind: 'DIY Guide',
    title: 'Flush your water heater',
    summary: 'Hard Arizona water leaves sediment in the tank. Flushing it once a year helps it last.',
    topic: 'Plumbing',
    minutes: 45,
    difficulty: 'Medium',
    tools: ['A garden hose', 'A flat-head screwdriver', 'Gloves'],
    safety: 'The water is hot enough to scald. Turn the heater off and let it cool for an hour first.',
    steps: [
      'Turn the heater off: the gas valve to Pilot, or the breaker for an electric one.',
      'Close the cold-water valve on top of the tank.',
      'Attach the hose to the drain valve at the bottom and run it outside or to a floor drain.',
      'Open a hot tap in the house, then open the drain valve.',
      'When the water runs clear, close the drain valve and take the hose off.',
      'Open the cold-water valve. When water runs from the hot tap, close it and turn the heater back on.',
    ],
  },
  {
    id: 'dryer-vent',
    kind: 'DIY Guide',
    title: 'Clean your dryer vent',
    summary: 'Lint in the vent makes drying slow and is a fire risk. Clean it every year.',
    topic: 'Appliances',
    minutes: 30,
    difficulty: 'Medium',
    tools: ['A dryer vent brush kit', 'A vacuum', 'A screwdriver'],
    steps: [
      'Unplug the dryer (and shut the gas valve on a gas dryer). Pull it away from the wall.',
      'Loosen the clamp and take the duct off the back of the dryer.',
      'Brush the duct from both ends, then vacuum out the lint.',
      'Clean the outside vent flap so it opens freely.',
      'Put the duct back, plug the dryer in and push it back without crushing the duct.',
    ],
  },
  {
    id: 'pool-basket',
    kind: 'DIY Guide',
    title: 'Clean your pool pump basket',
    summary: 'A full basket strains the pump. Empty it every week or two in summer.',
    topic: 'Outdoor & Pool',
    minutes: 15,
    difficulty: 'Easy',
    tools: ['A garden hose'],
    steps: [
      'Turn the pump off at the timer or breaker.',
      'Open the air relief valve, then unscrew the lid.',
      'Lift the basket out, empty it and rinse it.',
      'Put it back, check the lid’s O-ring is clean and screw the lid on.',
      'Turn the pump on and close the air relief valve once water spurts out.',
    ],
  },
  {
    id: 'ac-video',
    kind: 'Video',
    title: 'How your AC works, in 4 minutes',
    summary: 'What each part does, so you can describe a problem and know what you’re paying for.',
    topic: 'Heating & Cooling',
    length: '4:12',
    chapters: [
      { at: '0:00', title: 'Inside and outside units' },
      { at: '1:05', title: 'Refrigerant, simply' },
      { at: '2:20', title: 'Filters and airflow' },
      { at: '3:30', title: 'Signs it needs a pro' },
    ],
  },
  {
    id: 'water-main',
    kind: 'Video',
    title: 'Find and shut off your water main',
    summary: 'The first thing to do in a leak. Find yours now, before you need it.',
    topic: 'Safety',
    length: '2:30',
    chapters: [
      { at: '0:00', title: 'Where it usually is' },
      { at: '0:50', title: 'Turning it off' },
      { at: '1:45', title: 'Turning it back on' },
    ],
  },
  {
    id: 'summer-video',
    kind: 'Video',
    title: 'Get your home ready for a Phoenix summer',
    summary: 'Ten checks in May that save money and breakdowns in July.',
    topic: 'Saving Money',
    length: '6:40',
    chapters: [
      { at: '0:00', title: 'AC service and filters' },
      { at: '2:10', title: 'Sealing doors and windows' },
      { at: '4:00', title: 'Shade, blinds and the thermostat' },
      { at: '5:30', title: 'Pool and irrigation' },
    ],
  },
  {
    id: 'diy-or-pro',
    kind: 'Article',
    title: 'When to do it yourself, and when to call a pro',
    summary: 'A simple way to decide, and the jobs that always need a licensed pro.',
    topic: 'Safety',
    minutes: 4,
    sections: [
      { heading: 'Do it yourself when', text: 'It needs no permit, you can undo it if it goes wrong, and nothing involves gas, mains electricity or working at height.' },
      { heading: 'Call a pro for', text: 'Gas lines and appliances, electrical panels and new circuits, roof work, and anything structural. In Arizona these need a licensed contractor.' },
      { heading: 'Not sure?', text: 'Ask your agent. It can tell you what a job involves and get quotes if you’d rather not do it.' },
    ],
  },
  {
    id: 'power-bill',
    kind: 'Article',
    title: 'Lower your summer power bill',
    summary: 'Small changes that add up when the AC runs all day.',
    topic: 'Saving Money',
    minutes: 5,
    sections: [
      { heading: 'Set it and leave it', text: 'Around 78°F when you’re home and higher when you’re out. Big swings make the AC work harder.' },
      { heading: 'Use your plan', text: 'Most Phoenix utilities charge more from 4 to 7 PM. Cool the house before then.' },
      { heading: 'Keep air moving', text: 'Change filters monthly in summer, keep vents clear, and run ceiling fans counter-clockwise.' },
    ],
  },
  {
    id: 'plan-article',
    kind: 'Article',
    title: 'What your home’s plan covers',
    summary: 'How HouseCue decides what’s due, and how to change it.',
    topic: 'Using HouseCue',
    minutes: 3,
    sections: [
      { heading: 'Where it comes from', text: 'Your plan is built from your home’s systems and appliances, their age and your climate.' },
      { heading: 'Changing it', text: 'Open any task to change how often it repeats, snooze it or turn it off.' },
      { heading: 'Doing it or booking it', text: 'Each task has steps if you want to do it yourself, and Book a Pro if you don’t.' },
    ],
  },
];

/** The kind's plural, for section headings and the filter */
export const KIND_LABEL: Record<ResourceKind, string> = { 'DIY Guide': 'DIY Guides', Video: 'Videos', Article: 'Articles' };

/** One short line: "DIY · 20 min · Easy", "Video · 4:12", "Article · 5 min read" */
export const resourceMeta = (r: Resource) =>
  r.kind === 'DIY Guide' ? `DIY · ${r.minutes} min · ${r.difficulty}` : r.kind === 'Video' ? `Video · ${r.length}` : `Article · ${r.minutes} min read`;
