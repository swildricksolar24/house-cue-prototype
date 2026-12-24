/*
 * Review change (quote page): the Agent's advice on a quote request, by the kind of work: what it usually costs near you,
 * whether to repair, replace or do it yourself, what the work involves, what to ask before choosing, and what could raise the price. Invented
 * sample guidance, not real prices.
 */
export type AdviceOption = { label: 'Repair' | 'Replace' | 'Do It Yourself' | 'Hire a Pro' | 'Wait'; cost: string; note: string };
export type QuoteAdvice = {
  /** What this usually costs near you */
  range: [number, number];
  /** The option the Agent leans to, and why */
  lean: AdviceOption['label'];
  why: string;
  options: AdviceOption[];
  ask: string[];
  raises: string[];
  /** Agent's Read on the Job, in your agent's words */
  read: { does: string; worth: string; wait: string; good: string[]; unsure: string };
};

const ASK_ALL = ['Is this the full price, or could it change once you’re here?', 'What does the warranty cover, and for how long?'];

const ADVICE: [RegExp, QuoteAdvice][] = [
  [
    /water heater repl|new water heater/i,
    {
      range: [1400, 2600],
      read: {
        does: 'They drain and take out the old tank, fit the new one, connect the water, gas or power and venting, and test it. About half a day.',
        worth: 'Yes, if yours leaks or is near the end. If it still works, you have time to compare.',
        wait: 'Nothing much while it’s dry. Once the tank itself leaks it can’t be repaired, and it can flood the room.',
        good: ['No drips at any connection an hour after they leave', 'Hot water at the tap, set to about 120°F', 'The permit is signed off, and the old tank is gone'],
        unsure: 'whether your venting and shut-off valve are up to today’s code.',
      },
      lean: 'Replace',
      why: 'Planning it now beats an emergency swap: you get time to compare, and rebates usually need paperwork first.',
      options: [
        { label: 'Replace', cost: '$1,400–$2,600', note: 'A like-for-like tank with the old one hauled away. A heat pump model costs more and may earn a rebate.' },
        { label: 'Repair', cost: '$150–$450', note: 'Worth it if the tank is sound and it’s only a valve or an element.' },
        { label: 'Wait', cost: '$0', note: 'Fine while it works. Flush it yearly and look for rust or damp around the base.' },
      ],
      ask: ['Does the price include the permit and hauling the old one away?', 'Which model, and what size?', 'Is this model on a rebate list?', ...ASK_ALL],
      raises: ['Bringing the venting or gas line up to code', 'A new expansion tank or drip pan', 'Moving it to another spot'],
    },
  ],
  [
    /roof coat/i,
    {
      range: [1800, 4200],
      read: {
        does: 'They clean the roof, patch cracks and seams, then roll or spray on two coats, with a day to dry in between.',
        worth: 'Yes, if the roof under it is sound. A coating protects a good roof; it won’t save a bad one.',
        wait: 'A season is usually fine. Wait past bare patches and the sun starts on the layer below.',
        good: ['Even color, with no thin or bare spots', 'Seams and edges sealed, not just painted over', 'Photos of the patching before it was coated'],
        unsure: 'how the roof looks up close, which is why they need to see it first.',
      },
      lean: 'Hire a Pro',
      why: 'A coating only lasts if the roof is cleaned and patched first, so compare the prep as well as the price.',
      options: [
        { label: 'Hire a Pro', cost: '$1,800–$4,200', note: 'Two coats after cleaning and patching. Usually two days.' },
        { label: 'Replace', cost: '$8,000–$16,000', note: 'Only if there’s rot, or it has been recoated several times.' },
        { label: 'Wait', cost: '$0', note: 'Fine for a season if there are no leaks or bare patches.' },
      ],
      ask: ['How many coats, and how thick?', 'Is cleaning and patching included?', 'Will I get before and after photos?', ...ASK_ALL],
      raises: ['Soft spots or leaks found while cleaning', 'More than one old layer', 'Rooftop units to work around'],
    },
  ],
  [
    /water heater/i,
    {
      range: [120, 190],
      read: {
        does: 'They shut off the heat, drain the tank to wash out the sediment, check the anode rod and safety valve, then refill and relight it. About an hour.',
        worth: 'Yes. It’s cheap next to a new tank, and sediment is what wears most of them out early.',
        wait: 'A few weeks won’t hurt. Skip it for years and it heats slower, costs more to run and can clog the drain valve.',
        good: ['The water ran clear before they refilled it', 'They told you how worn the anode rod is', 'The drain valve isn’t dripping afterward'],
        unsure: 'whether the drain valve will open cleanly. On a tank that hasn’t been flushed in a while, it can stick.',
      },
      lean: 'Hire a Pro',
      why: 'A yearly flush keeps it going longer, and a pro checks the anode rod while they’re there.',
      options: [
        { label: 'Hire a Pro', cost: '$120–$190', note: 'About an hour, with the anode rod and valve checked.' },
        { label: 'Do It Yourself', cost: '$10–$20', note: 'Fine if you’re happy turning off the gas and draining hot water. A hose and an hour.' },
        { label: 'Replace', cost: '$1,400–$2,600', note: 'Only if it leaks from the tank or is past 10–12 years.' },
      ],
      ask: ['Does the price include checking the anode rod?', 'What do you charge if the drain valve needs replacing?', ...ASK_ALL],
      raises: ['A stuck or leaking drain valve', 'A worn anode rod (about $60–$120 more)', 'Heavy scale that needs a second flush'],
    },
  ],
  [
    /\bac\b|a\/c|cooling|hvac|furnace|heat pump/i,
    {
      range: [160, 260],
      read: {
        does: 'They test the electrics, fan and refrigerant to find the fault, then swap the part if it’s a common one. Usually one visit.',
        worth: 'Yes. A small part is worth fixing at almost any age. If it’s the compressor, stop and ask me before you spend more.',
        wait: 'Turn it off if it’s blowing warm. Running it like that can turn a cheap fix into a new compressor.',
        good: ['Air from the vents is 15–20°F cooler than the room', 'They showed you the failed part', 'The outdoor fan and compressor both run'],
        unsure: 'which part has failed. The price holds for the common ones, not for refrigerant or a compressor.',
      },
      lean: 'Repair',
      why: 'Warm air with the outdoor unit running is often a small part, like a capacitor. Rule that out before you think about replacing it.',
      options: [
        { label: 'Repair', cost: '$160–$260', note: 'Diagnosis and a common part. Usually one visit.' },
        { label: 'Replace', cost: '$7,000–$12,000', note: 'Worth pricing if the compressor has failed or the unit is past 15 years.' },
        { label: 'Do It Yourself', cost: '$0–$25', note: 'Check the filter, the thermostat and the breaker first. Leave the rest to a pro: it holds a charge even when it’s off.' },
      ],
      ask: ['Is the diagnosis fee taken off if I go ahead with the repair?', 'Do you carry the common parts for my model?', 'What’s your price per pound if it needs refrigerant?', ...ASK_ALL],
      raises: ['Refrigerant, billed by the pound', 'A failed fan motor or compressor', 'An evening or weekend visit'],
    },
  ],
  [
    /garage/i,
    {
      range: [180, 320],
      read: {
        does: 'They release the tension, replace the springs, balance the door and test the opener’s safety stop. About an hour or two.',
        worth: 'Yes. The door is usually fine, and springs are the part that wears out.',
        wait: 'Don’t use the door until it’s fixed. The opener isn’t built to lift the full weight, and the door can drop.',
        good: ['The door stays put when you stop it halfway by hand', 'It reverses when something is in the way', 'Both springs are new, not just the broken one'],
        unsure: 'whether the cables and rollers are worn too. Ask them to show you while they’re there.',
      },
      lean: 'Repair',
      why: 'A broken spring is a routine repair, and the door itself is usually fine.',
      options: [
        { label: 'Repair', cost: '$180–$320', note: 'Replace both springs together: they wear at the same rate.' },
        { label: 'Replace', cost: '$1,200–$2,500', note: 'Only if the panels are bent or the opener has failed too.' },
        { label: 'Do It Yourself', cost: 'Not advised', note: 'The springs are under very high tension and can badly hurt you.' },
      ],
      ask: ['Does the price cover both springs?', 'How many open-and-close cycles are the new springs rated for?', ...ASK_ALL],
      raises: ['Worn cables, rollers or drums', 'An extra-wide or insulated door', 'A same-day visit'],
    },
  ],
  [
    /ceiling fan|bath(room)? fan|outlet|switch|light/i,
    {
      range: [110, 260],
      read: {
        does: 'They turn off the breaker, check the box and wiring, mount the new unit and test every speed or switch. One to two hours.',
        worth: 'Yes, if you’ll use it. It isn’t urgent, so you can take the better quote over the faster one.',
        wait: 'Nothing gets worse. The exception is a switch that’s warm, buzzing or sparking: turn that off now.',
        good: ['No wobble, hum or flicker', 'The box is rated for the weight', 'The breaker is labeled, and nothing else lost power'],
        unsure: 'what’s behind the ceiling or wall. An old box or no ground wire adds to the price.',
      },
      lean: 'Hire a Pro',
      why: 'It’s wiring overhead. A pro makes sure the box can carry the weight and it’s safe.',
      options: [
        { label: 'Hire a Pro', cost: '$110–$260', note: 'One to two hours when the wiring is already there.' },
        { label: 'Do It Yourself', cost: '$0–$30', note: 'Only a like-for-like swap, with the breaker off and tested.' },
      ],
      ask: ['Does the price include a fan-rated box if mine isn’t?', 'Do I buy the unit, or do you?', ...ASK_ALL],
      raises: ['A new wall switch or new wiring', 'A high or sloped ceiling', 'A permit, if new wiring is needed'],
    },
  ],
  [
    /faucet|sink|leak|drain|toilet|pipe|shower|disposal/i,
    {
      range: [110, 230],
      read: {
        does: 'They find where it’s coming from, replace the worn seal, cartridge or trap, and run the water to check. About an hour.',
        worth: 'Yes. It’s a small bill now, against water damage later.',
        wait: 'A slow drip can wait a few days with a bucket. If it’s getting worse, or near wiring, shut the water off.',
        good: ['Dry underneath after ten minutes of running water', 'The shut-off valve turns freely', 'They told you what failed, and why'],
        unsure: 'how far any water has got. Ask them to check the cabinet floor and the wall behind.',
      },
      lean: 'Repair',
      why: 'Most of these are a worn part. Get it looked at soon: water damage costs more than the repair.',
      options: [
        { label: 'Repair', cost: '$110–$230', note: 'A worn seal, cartridge or trap. Usually about an hour.' },
        { label: 'Replace', cost: '$220–$480', note: 'Makes sense if it’s corroded, or older than 10–15 years.' },
        { label: 'Do It Yourself', cost: '$5–$40', note: 'Tightening or clearing a trap is fine. Turn the water off first.' },
      ],
      ask: ['Is the part included, or extra?', 'If it can’t be repaired, what would a new one cost?', ...ASK_ALL],
      raises: ['Stuck or rusted shut-off valves', 'Opening a wall or cabinet', 'A same-day or evening visit'],
    },
  ],
  [
    /window|door|slider|closet|lock/i,
    {
      range: [100, 240],
      read: {
        does: 'They clean and adjust it, replace the worn rollers, latch or hinges, and check that it closes square. About an hour.',
        worth: 'Yes. It’s far cheaper than a new one, and forcing it is what breaks the frame.',
        wait: 'It’s mostly a nuisance, unless it won’t lock. That one I’d do this week.',
        good: ['It opens and closes with one hand', 'It locks without lifting or pushing', 'No light or draft around the edges'],
        unsure: 'whether the frame has moved. If it has, new hardware won’t fix it for long.',
      },
      lean: 'Repair',
      why: 'Rollers, latches and hinges are cheap to replace, and the frame usually outlasts them.',
      options: [
        { label: 'Repair', cost: '$100–$240', note: 'New hardware and an adjustment. About an hour.' },
        { label: 'Replace', cost: '$600–$2,200', note: 'Only if the frame is bent, rotten or lets in air.' },
        { label: 'Do It Yourself', cost: '$15–$50', note: 'Cleaning the track and tightening screws often helps. Try that first.' },
      ],
      ask: ['Do you match the existing hardware?', 'Will it lock properly when you’re done?', ...ASK_ALL],
      raises: ['Special-order or keyed hardware', 'A swollen or out-of-square frame', 'Paint touch-ups'],
    },
  ],
  [
    /roof|gutter/i,
    {
      range: [150, 420],
      read: {
        does: 'They check it from the roof, clear or repair what’s needed and take photos. Usually a couple of hours.',
        worth: 'Yes, before the next rain. Water that can’t drain finds its way inside.',
        wait: 'Fine in dry weather. Don’t leave it past the first storm, or if you see a stain on a ceiling.',
        good: ['Photos from before and after', 'Water runs to the downspouts, away from the house', 'Nothing left in the yard'],
        unsure: 'what’s under the surface. If they find damage, ask for photos and a price before they go on.',
      },
      lean: 'Hire a Pro',
      why: 'It’s work at height, and photos of the roof line are worth having for your insurance.',
      options: [
        { label: 'Hire a Pro', cost: '$150–$420', note: 'Ask for before and after photos.' },
        { label: 'Do It Yourself', cost: '$0–$40', note: 'Only single-story gutters, with someone holding the ladder.' },
      ],
      ask: ['Will I get before and after photos?', 'Are you insured for roof work?', ...ASK_ALL],
      raises: ['A second story or a steep pitch', 'Damage found under the surface', 'Hauling debris away'],
    },
  ],
];
const DEFAULT: QuoteAdvice = {
  range: [100, 260],
  read: {
    does: 'They look at it, tell you what’s needed and do the work, often in one visit.',
    worth: 'I’d say yes if it’s getting worse, or it’s a safety problem. If not, you can take your time.',
    wait: 'Usually nothing much, but take a photo now so you can tell if it changes.',
    good: ['They showed you what was wrong', 'You tried it yourself before they left', 'Everything was cleaned up'],
    unsure: 'exactly what’s wrong. More photos on your request would help every vendor price it.',
  },
  lean: 'Hire a Pro',
  why: 'Get two or three quotes first. If they’re far apart, ask what each one leaves out.',
  options: [
    { label: 'Hire a Pro', cost: '$100–$260', note: 'A typical small job, with labor and standard parts.' },
    { label: 'Do It Yourself', cost: 'Parts only', note: 'Fine for simple fixes. Stop if it involves gas, wiring or height.' },
    { label: 'Wait', cost: '$0', note: 'Fine if it isn’t getting worse. Your agent can remind you.' },
  ],
  ask: ['What’s included, and what isn’t?', 'How long will it take?', ...ASK_ALL],
  raises: ['Parts that aren’t in stock', 'Damage found once they start', 'An evening or weekend visit'],
};

/** Nothing of its own for this kind of work */
export const isGeneral = (a: QuoteAdvice) => a === DEFAULT;
export const adviceFor = (title: string, description = ''): QuoteAdvice => (ADVICE.find(([re]) => re.test(title)) ?? ADVICE.find(([re]) => re.test(description)))?.[1] ?? DEFAULT;
