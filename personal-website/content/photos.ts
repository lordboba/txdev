export const photos = {
  bridge: '/journey/golden-gate.webp',
  drones: '/journey/ferry-building.webp',
  talk: '/journey/interview.webp',
  patio: '/journey/patio.webp',
  office: '/journey/office.webp',
  visitor: '/journey/visitor.webp',
  dinner: '/journey/prime-rib.webp',
  drinks: '/journey/citrus.webp',
} as const;

// x/y are the optical centres of the subject in the original portrait.
// The camera can crop for a widescreen print or a phone without stretching it.
export const takes = [
  [0.26, photos.bridge, 0.53, 0.52, 1.15],
  [1.4, photos.drones, 0.46, 0.61, 1.1],
  [2.1, photos.talk, 0.51, 0.56, 1.1],
  [2.66, photos.visitor, 0.47, 0.51, 1.03],
  [3.23, photos.drinks, 0.52, 0.44, 1.14],
  [3.68, photos.dinner, 0.5, 0.53, 1.18],
  [4.06, photos.bridge, 0.53, 0.55, 1.24],
  [5.62, photos.drones, 0.41, 0.625, 1.03],
  [6.85, photos.talk, 0.52, 0.55, 1.08],
  [8.03, photos.visitor, 0.47, 0.515, 1.0],
  [9.34, photos.office, 0.543, 0.493, 1.0],
  [10.64, photos.patio, 0.42, 0.484, 1.02],
  [12.26, photos.bridge, 0.54, 0.55, 1.04],
] as const;

export type Moment = { src: string; alt: string; title: string; focus: string };
export const collections: { name: string; note?: string; photos: Moment[] }[] =
  [
    {
      name: 'San Francisco',
      photos: [
        {
          src: photos.bridge,
          title: 'Golden Gate',
          alt: 'A black-and-white portrait by the Golden Gate Bridge',
          focus: '54% 55%',
        },
        {
          src: photos.drones,
          title: 'Ferry Building',
          alt: 'Drones light up the sky above the clock tower and palms',
          focus: '50% 66%',
        },
      ],
    },
    {
      name: 'Founders',
      note: 'Scott Wu, Steven Hao & friends',
      photos: [
        {
          src: photos.visitor,
          title: 'Cognition',
          alt: 'A selfie on the terrace with a laptop and a visitor badge',
          focus: '47% 51%',
        },
        {
          src: photos.office,
          title: 'At the office',
          alt: 'Two people smiling for a thumbs-up selfie indoors',
          focus: '55% 49%',
        },
        {
          src: photos.patio,
          title: 'Outside',
          alt: 'An outdoor selfie with a peace sign',
          focus: '41% 47%',
        },
      ],
    },
    {
      name: 'Good Eats',
      photos: [
        {
          src: photos.dinner,
          title: 'House of Prime Rib',
          alt: 'Prime rib, spinach and a baked potato at a candlelit table',
          focus: '50% 61%',
        },
        {
          src: photos.drinks,
          title: 'Citrus for two',
          alt: 'Two foamy drinks with twists of orange peel',
          focus: '50% 44%',
        },
      ],
    },
    {
      name: 'Moments',
      photos: [
        {
          src: photos.talk,
          title: 'The Pragmatic Engineer',
          alt: 'An interview on stage at The Pragmatic Engineer Unplugged',
          focus: '46% 56%',
        },
        {
          src: '/journey/ramp-boat.jpg',
          title: 'New York',
          alt: 'The Ramp crew on the water at sunset',
          focus: '50% 41%',
        },
        {
          src: '/journey/codex-demo.jpg',
          title: 'Sundays in LA',
          alt: 'An outdoor Codex demo',
          focus: '70% 41%',
        },
        {
          src: '/journey/del-norte-xc.jpg',
          title: 'Del Norte',
          alt: 'Running a cross-country race in San Diego',
          focus: '50% 44%',
        },
      ],
    },
  ];
