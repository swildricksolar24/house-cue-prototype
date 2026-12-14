import type { PlanTaskDetail } from '../../data/sample';

/**
 * Review change: care tasks for the Add an item categories the sample plan has no task for (C05's room lists), so a saved
 * toilet, furnace or sump pump gets its own task on Plan instead of the general "Check over the <item>". Keyed by
 * category; `item` is filled in with the saved item's name and model (_saved-tasks.ts). Every first one is due between
 * December and April, the months Plan shows. Not a screen.
 */
type CareTask = Omit<PlanTaskDetail, 'item' | 'overdue'> & { id: string };

export const CARE_LIBRARY: Record<string, CareTask[]> = {
  Furnace: [
    {
      id: 'furnace-filter',
      title: 'Replace furnace filter',
      camera: 'filter slot by the furnace blower',
      kind: 'DIY',
      due: 'Dec 10 · every 3 months',
      time: 'About 10 minutes',
      cost: '$10–$25 for the filter',
      part: { name: 'MERV 8 pleated filter', price: 'about $15' },
      steps: [
        'Read the size printed on the edge of the old filter.',
        'Slide the old filter out of its slot by the blower.',
        'Slide the new one in with the airflow arrow pointing toward the furnace.',
        'Write today’s date on the edge so you know when it went in.',
      ],
      safety: 'Turn the furnace off at the thermostat before you open the panel.',
    },
  ],
  'Evaporative cooler': [
    {
      id: 'cooler-pads',
      title: 'Replace evaporative cooler pads',
      camera: 'cooler side panels and pads',
      kind: 'Pro',
      due: 'Mar 15 · every 12 months',
      time: 'About 1 hour',
      cost: '$120–$200 with a pro',
      steps: [
        'Turn off the power and the water line to the cooler.',
        'Lift off the side panels and pull out the old pads.',
        'Clean the scale out of the pan and check the float valve.',
        'Fit the new pads, put the panels back and run it to check for leaks.',
      ],
      safety: 'The cooler sits on the roof: let a pro do it unless you have a safe ladder and a helper.',
    },
  ],
  Freezer: [
    {
      id: 'freezer-coils',
      title: 'Clean freezer coils and check the seal',
      camera: 'coils behind the freezer',
      kind: 'DIY',
      due: 'Feb 12 · every 12 months',
      time: 'About 20 minutes',
      cost: 'Free',
      steps: [
        'Unplug the freezer and pull it away from the wall.',
        'Vacuum the coils on the back or under the front grille.',
        'Close the door on a dollar bill: if it slides out easily, the seal needs replacing.',
        'Plug it back in and push it back, leaving a few inches of space.',
      ],
      safety: 'Unplug it first; keep the door shut so the food stays frozen.',
    },
  ],
  'Range / oven': [
    {
      id: 'oven-clean',
      title: 'Clean the oven and check the burners',
      camera: 'oven door seal and burners',
      kind: 'DIY',
      due: 'Jan 25 · every 6 months',
      time: 'About 30 minutes',
      cost: 'Free',
      steps: [
        'Take out the racks and soak them in warm soapy water.',
        'Wipe out loose crumbs, then run the self-clean cycle or use an oven cleaner.',
        'Check the door seal for gaps or tears.',
        'Light each burner and check for an even blue flame (gas) or even heat (electric).',
      ],
      safety: 'Open a window for self-clean; if you smell gas, leave and call the gas company.',
    },
  ],
  Cooktop: [
    {
      id: 'cooktop-clean',
      title: 'Deep clean the cooktop',
      camera: 'cooktop surface and knobs',
      kind: 'DIY',
      due: 'Jan 25 · every 3 months',
      time: 'About 15 minutes',
      cost: 'Free',
      steps: [
        'Let the cooktop cool all the way.',
        'Lift off grates or pull off the knobs and wash them.',
        'Clean the surface with a cooktop cleaner and a non-scratch pad.',
        'Put everything back and check each burner lights.',
      ],
      safety: 'Make sure every burner is off and cool before you start.',
    },
  ],
  Microwave: [
    {
      id: 'microwave-clean',
      title: 'Clean the microwave and its vent filter',
      camera: 'grease filter under the microwave',
      kind: 'DIY',
      due: 'Jan 15 · every 3 months',
      time: 'About 15 minutes',
      cost: 'Free',
      steps: [
        'Heat a bowl of water with lemon for 3 minutes, then wipe the inside.',
        'Slide out the grease filter underneath (over-the-range models).',
        'Soak it in hot soapy water, rinse and let it dry.',
        'Put it back and check the door closes firmly.',
      ],
      safety: 'Unplug it before you take out the filter.',
    },
  ],
  'Range hood': [
    {
      id: 'hood-filter',
      title: 'Clean range hood filters',
      camera: 'filters under the range hood',
      kind: 'DIY',
      due: 'Dec 20 · every 3 months',
      time: 'About 20 minutes',
      cost: 'Free',
      steps: [
        'Turn off the hood and let it cool.',
        'Pop out the metal filters.',
        'Soak them in hot water with dish soap and baking soda for 15 minutes, then scrub.',
        'Rinse, dry and click them back in.',
      ],
      safety: 'The filters can have sharp edges; wear gloves.',
    },
  ],
  'Garbage disposal': [
    {
      id: 'disposal-clean',
      title: 'Clean the garbage disposal',
      camera: 'disposal opening in the sink',
      kind: 'DIY',
      due: 'Dec 5 · every month',
      time: 'About 5 minutes',
      cost: 'Free',
      steps: [
        'Drop in a handful of ice and a spoon of salt.',
        'Run cold water and turn the disposal on until the grinding stops.',
        'Add a few lemon or orange peels and run it again.',
        'Scrub the rubber splash guard with an old toothbrush.',
      ],
      safety: 'Never put your hand in the disposal; switch it off at the wall before reaching near it.',
    },
  ],
  'Water filtration': [
    {
      id: 'water-filter',
      title: 'Replace water filter cartridges',
      camera: 'filter housing under the sink',
      kind: 'DIY',
      due: 'Feb 1 · every 6 months',
      time: 'About 20 minutes',
      cost: '$30–$60 for the cartridges',
      part: { name: 'Replacement filter cartridge set', price: 'about $45' },
      steps: [
        'Turn off the water to the filter and open a faucet to release pressure.',
        'Unscrew each housing with the wrench and take out the old cartridge.',
        'Put in the new cartridges and check the O-rings sit flat.',
        'Turn the water back on, check for drips and run the faucet for 5 minutes.',
      ],
      safety: 'Keep a bucket and towel under the housing; some water spills out.',
    },
  ],
  'Sink and faucet': [
    {
      id: 'faucet-aerator',
      title: 'Clean the faucet aerator and check for leaks',
      camera: 'faucet tip and pipes under the sink',
      kind: 'DIY',
      due: 'Feb 20 · every 6 months',
      time: 'About 15 minutes',
      cost: 'Free',
      steps: [
        'Unscrew the aerator from the tip of the faucet.',
        'Soak it in vinegar for 30 minutes and brush off the scale.',
        'Look under the sink for drips, damp wood or a musty smell.',
        'Screw the aerator back on and run the water.',
      ],
      safety: 'Wrap the aerator in a cloth before using pliers so you don’t scratch it.',
    },
  ],
  Toilet: [
    {
      id: 'toilet-check',
      title: 'Check the toilet for leaks',
      camera: 'inside the toilet tank',
      kind: 'DIY',
      due: 'Jan 10 · every 6 months',
      time: 'About 15 minutes',
      cost: 'Free',
      steps: [
        'Put a few drops of food coloring in the tank and wait 15 minutes without flushing.',
        'If color shows in the bowl, the flapper is leaking and needs replacing.',
        'Check the floor around the base for water or a soft spot.',
        'Rock the toilet gently: if it moves, tighten the floor bolts.',
      ],
      safety: 'Don’t overtighten the floor bolts; it can crack the porcelain.',
    },
  ],
  'Shower / tub': [
    {
      id: 'shower-caulk',
      title: 'Check shower caulk and grout',
      camera: 'caulk line around the tub',
      kind: 'DIY',
      due: 'Mar 1 · every 12 months',
      time: 'About 20 minutes',
      cost: 'Free to check; $10 for caulk',
      steps: [
        'Look along the caulk lines for cracks, gaps or black mold.',
        'Press on tiles near the floor and corners: soft spots mean water behind them.',
        'Soak the showerhead in vinegar to clear the scale.',
        'Tell your agent if the caulk needs redoing.',
      ],
      safety: 'Open a window or run the fan when you use cleaners.',
    },
  ],
  'Bath exhaust fan': [
    {
      id: 'bath-fan',
      title: 'Clean the bath exhaust fan',
      camera: 'fan cover on the bathroom ceiling',
      kind: 'DIY',
      due: 'Feb 8 · every 12 months',
      time: 'About 20 minutes',
      cost: 'Free',
      steps: [
        'Switch off the fan at the breaker.',
        'Pull the cover down and squeeze the wire clips to take it off.',
        'Wash the cover and vacuum the dust off the fan blades.',
        'Clip the cover back on and check the fan holds a tissue against it.',
      ],
      safety: 'Switch it off at the breaker, not just the wall switch; use a steady step stool.',
    },
  ],
  'Utility sink': [
    {
      id: 'utility-sink',
      title: 'Flush the utility sink drain',
      camera: 'drain and trap under the utility sink',
      kind: 'DIY',
      due: 'Jan 30 · every 6 months',
      time: 'About 10 minutes',
      cost: 'Free',
      steps: [
        'Pull the lint and hair out of the drain.',
        'Pour in half a cup of baking soda, then a cup of vinegar.',
        'Wait 15 minutes and flush with a kettle of hot water.',
        'Check the trap underneath for drips.',
      ],
      safety: 'Don’t mix vinegar with bleach or drain cleaner.',
    },
  ],
  'Sump pump': [
    {
      id: 'sump-test',
      title: 'Test the sump pump',
      camera: 'sump pit and float',
      kind: 'DIY',
      due: 'Mar 20 · every 6 months',
      time: 'About 15 minutes',
      cost: 'Free',
      steps: [
        'Check the pump is plugged in and the outlet works.',
        'Pour a bucket of water into the pit until the float lifts.',
        'Watch it turn on, empty the pit and switch off.',
        'Check the outside discharge pipe is clear.',
      ],
      safety: 'Keep your hands out of the pit while the pump is plugged in.',
    },
  ],
  'Attic fan': [
    {
      id: 'attic-fan',
      title: 'Check the attic fan',
      camera: 'attic fan and its thermostat',
      kind: 'Check-up',
      due: 'Apr 1 · every 12 months',
      time: 'About 15 minutes',
      cost: 'Free',
      steps: [
        'Turn the fan’s thermostat down until it switches on.',
        'Listen for grinding or rattling.',
        'Look for blocked vents or nests on the outside.',
        'Set the thermostat back to about 100°F.',
      ],
      safety: 'Step only on the joists in the attic, and go up in the morning when it’s cooler.',
    },
  ],
  'Outdoor lighting': [
    {
      id: 'outdoor-lights',
      title: 'Check outdoor lights and timers',
      camera: 'outdoor light fixtures',
      kind: 'DIY',
      due: 'Dec 1 · every 6 months',
      time: 'About 20 minutes',
      cost: 'Free; bulbs about $5 each',
      steps: [
        'Walk round after dark and note any light that’s out.',
        'Replace dead bulbs with outdoor-rated ones.',
        'Wipe bugs and dirt off the covers.',
        'Reset the timers for the time of year.',
      ],
      safety: 'Switch the light off before you change a bulb; use a steady ladder.',
    },
  ],
  Grill: [
    {
      id: 'grill-clean',
      title: 'Clean the grill and check the gas line',
      camera: 'grill grates and gas hose',
      kind: 'DIY',
      due: 'Apr 5 · every 6 months',
      time: 'About 30 minutes',
      cost: 'Free',
      steps: [
        'Heat the grill for 15 minutes, then brush the grates.',
        'When cool, scrape out the drip tray.',
        'Brush soapy water on the gas hose: bubbles mean a leak.',
        'Check the burners light evenly.',
      ],
      safety: 'If you find a gas leak, turn off the tank and don’t light the grill.',
    },
  ],
  Thermostat: [
    {
      id: 'thermostat',
      title: 'Check the thermostat and change its batteries',
      camera: 'thermostat on the wall',
      kind: 'DIY',
      due: 'Mar 10 · every 12 months',
      time: 'About 10 minutes',
      cost: 'About $5 for batteries',
      steps: [
        'Pull the thermostat off its base and change the batteries.',
        'Check the time and date are right.',
        'Set your schedule for the season.',
        'Turn the heat or cooling on to check it starts.',
      ],
      safety: 'Don’t pull on the wires behind the thermostat.',
    },
  ],
  Fireplace: [
    {
      id: 'chimney',
      title: 'Chimney sweep and inspection',
      camera: 'fireplace firebox and damper',
      kind: 'Pro',
      due: 'Dec 15 · every 12 months',
      time: 'About 1 hour',
      cost: '$150–$300 with a pro',
      steps: [
        'A certified sweep cleans the soot and creosote out of the flue.',
        'They check the damper, liner and cap.',
        'They look for cracks in the firebox and chimney.',
        'You get a report of anything that needs fixing.',
      ],
      safety: 'Don’t light a fire until it’s been checked.',
    },
  ],
};

/**
 * The Add an item names for kinds the sample plan already has a task for under another name, e.g. a saved
 * "Smoke / CO alarm" gets the sample plan's smoke alarm test
 */
export const CARE_ALIASES: Record<string, string> = {
  'Smoke / CO alarm': 'Smoke alarms',
  'Ceiling fan': 'Ceiling fans',
  'Irrigation controller': 'Irrigation',
};
