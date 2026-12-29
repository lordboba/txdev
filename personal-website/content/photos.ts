export type Moment = {
  src: string;
  title: string;
  alt: string;
  focus: string;
  /** Normalized shot centre measured from the top left of the source. */
  x: number;
  y: number;
  zoom: number;
  /** Minimum horizontal coverage for groups on a narrow gate. */
  width?: number;
};

function moment(
  file: string,
  title: string,
  alt: string,
  x: number,
  y: number,
  zoom = 1,
  width?: number,
): Moment {
  return {
    src: '/journey/' + file,
    title,
    alt,
    x,
    y,
    zoom,
    width,
    focus: Math.round(x * 100) + '% ' + Math.round(y * 100) + '%',
  };
}

export const photos = {
  bridge: moment(
    'golden-gate.webp',
    'Golden Gate',
    'A black-and-white portrait by the Golden Gate Bridge',
    0.53,
    0.52,
    1.02,
  ),
  drones: moment(
    'ferry-building.webp',
    'Ferry Building',
    'Drones light up the sky above the clock tower and palms',
    0.46,
    0.64,
    1.02,
  ),
  talk: moment(
    'interview.webp',
    'The Pragmatic Engineer',
    'An interview on stage at The Pragmatic Engineer Unplugged',
    0.52,
    0.55,
    1.02,
  ),
  patio: moment(
    'patio.webp',
    'Outside',
    'An outdoor selfie with a peace sign',
    0.42,
    0.48,
    1,
    0.89,
  ),
  office: moment(
    'office.webp',
    'At the office',
    'Two people smiling for a thumbs-up selfie indoors',
    0.54,
    0.5,
    1,
    0.78,
  ),
  visitor: moment(
    'visitor.webp',
    'Cognition',
    'A selfie on the terrace with a laptop and a visitor badge',
    0.47,
    0.515,
    1,
    0.8,
  ),
  dinner: moment(
    'prime-rib.webp',
    'House of Prime Rib',
    'Prime rib, spinach and a baked potato at a candlelit table',
    0.5,
    0.59,
    1.03,
  ),
  drinks: moment(
    'citrus.webp',
    'Citrus for two',
    'Two foamy drinks with twists of orange peel',
    0.52,
    0.44,
    1.045,
  ),
  park: moment(
    'painted-ladies.webp',
    'Painted Ladies',
    'A portrait on the lawn opposite the Painted Ladies, with the city behind the rooftops',
    0.5,
    0.58,
    1.015,
  ),
  arches: moment(
    'arches.webp',
    'Under the arches',
    'A side profile in afternoon sunlight beneath a row of stone arches',
    0.46,
    0.54,
  ),
  snow: moment(
    'aurora.webp',
    'Northern lights',
    'A person standing in the snow beneath stars and a green aurora',
    0.41,
    0.54,
  ),
  stairs: moment(
    'stairwell.webp',
    'On the landing',
    'Two friends gesturing to each other below a staircase in a sunlit hall',
    0.46,
    0.51,
    1,
    0.83,
  ),
  pink: moment(
    'pink-lights.webp',
    'Pink & green',
    'Two people in pink light, one wearing a green hoodie and flashing a peace sign',
    0.46,
    0.535,
    1,
    0.94,
  ),
  purple: moment(
    'purple-light.webp',
    'After hours',
    'Three smiling faces under violet lights at an event',
    0.53,
    0.47,
    1,
    0.99,
  ),
  cap: moment(
    'event-cap.webp',
    'Thumbs up',
    'A smiling pair in a crowd, with a cap and a thumbs-up in the foreground',
    0.46,
    0.55,
    1,
    0.91,
  ),
  stage: moment(
    'decagon-stage.webp',
    'At Decagon',
    'Two people giving a thumbs-up in front of a bright event screen',
    0.42,
    0.46,
    1,
    0.7,
  ),
  hall: moment(
    'hallway.webp',
    'In the hallway',
    'Two friends in a hallway, one in a black cap and round glasses',
    0.54,
    0.38,
    1,
    0.68,
  ),
  atrium: moment(
    'atrium.webp',
    'Afternoon light',
    'A selfie under a skylight by a tall palm, with a jacket over one arm',
    0.44,
    0.43,
    1,
    0.57,
  ),
  cookies: moment(
    'kitchen.webp',
    'A box of Levain',
    'Six people in a kitchen holding a box of Levain cookies',
    0.5,
    0.48,
    1,
    0.98,
  ),
  watch: moment(
    'thumbs-up.webp',
    'Between sessions',
    'A close-up of two people smiling, one in a gray shirt with a watch',
    0.49,
    0.49,
    1,
    0.89,
  ),
  museum: moment(
    'museum.webp',
    'Museum night',
    'A selfie with a dinosaur skeleton under warm museum lights',
    0.51,
    0.53,
    1,
    0.84,
  ),
  matcha: moment(
    'codex-matcha.jpg',
    'Matcha & cake',
    'A matcha latte and a cupcake with matching Codex marks',
    0.51,
    0.5,
    1.04,
  ),
  race: moment(
    'del-norte-xc.jpg',
    'Del Norte',
    'Running in a cross-country race on a dirt trail in San Diego',
    0.507,
    0.445,
    1.1,
  ),
  demo: moment(
    'codex-demo.jpg',
    'Sundays in LA',
    'An outdoor Codex demo in front of a small crowd',
    0.7,
    0.41,
    1.04,
  ),
  construction: moment(
    'ramp-construction.jpg',
    'Ramp for Construction',
    'Two teammates in yellow hard hats holding up a sign',
    0.45,
    0.485,
  ),
  boat: moment(
    'ramp-boat.jpg',
    'New York',
    'The Ramp crew on the water at sunset',
    0.5,
    0.41,
    1,
    0.99,
  ),
};

const p = photos;
export const collections: { name: string; note?: string; photos: Moment[] }[] =
  [
    { name: 'San Francisco', photos: [p.park, p.bridge, p.arches, p.drones] },
    {
      name: 'People',
      photos: [
        p.stairs,
        p.stage,
        p.pink,
        p.cap,
        p.visitor,
        p.purple,
        p.hall,
        p.patio,
        p.watch,
        p.office,
        p.atrium,
      ],
    },
    { name: 'Good Eats', photos: [p.cookies, p.matcha, p.dinner, p.drinks] },
    {
      name: 'Moments',
      photos: [
        p.snow,
        p.museum,
        p.talk,
        p.boat,
        p.construction,
        p.demo,
        p.race,
      ],
    },
  ];

export type Take = {
  start: number;
  panels: [Moment] | [Moment, Moment];
  effect?: 'sketch' | 'print';
};

// A single ordered list drives the opening, reverse scrubbing and fallback.
// Pairs divide left / right in a wide frame and top / bottom on a phone.
export const takes: Take[] = [
  { start: 0.26, panels: [p.park], effect: 'sketch' },
  { start: 1.75, panels: [p.snow, p.bridge], effect: 'sketch' },
  { start: 3.1, panels: [p.drinks, p.matcha], effect: 'print' },
  { start: 3.68, panels: [p.dinner, p.cookies] },
  { start: 4.27, panels: [p.race, p.arches], effect: 'sketch' },
  { start: 5.59, panels: [p.talk, p.demo] },
  { start: 6.42, panels: [p.cap, p.purple] },
  { start: 7.38, panels: [p.stage, p.pink], effect: 'sketch' },
  { start: 8.72, panels: [p.visitor, p.office] },
  { start: 9.51, panels: [p.stairs, p.watch] },
  { start: 10.32, panels: [p.hall, p.atrium], effect: 'sketch' },
  { start: 11.5, panels: [p.museum, p.drones] },
  { start: 12.19, panels: [p.patio, p.construction] },
  { start: 12.88, panels: [p.boat] },
];

const holds = takes.filter((take) => take.effect === 'sketch');
export function openingStill(time: number): Moment | null {
  if (time < 0.4 || time >= 14.08) return null;
  let still: Moment | null = null;
  for (const take of holds) {
    if (time < take.start) break;
    still = take.panels[0];
  }
  return still;
}
