/** Dates of the archived captures, design studies and releases on main.
 * The live destinations share a route with their current implementation.
 * A snapshot opens the archived PNG, never a development-only route.
 */
export type SiteVersion = {
  name: string;
  date: string;
  preview: string;
  href?: string;
  study?: boolean;
};

export const versions: SiteVersion[] = [
  {
    name: 'Terminal',
    date: '2025-11-18',
    preview: '/history/79348e8.png',
    href: '/terminal',
  },
  { name: '3D scene', date: '2026-03-23', preview: '/history/46a72ca.png' },
  {
    name: 'Orbital',
    date: '2026-04-18',
    preview: '/history/4fc5d06.png',
    href: '/orbital',
  },
  { name: 'Dusk', date: '2026-04-18', preview: '/history/daebe22.png' },
  {
    name: 'Project gallery',
    date: '2026-05-26',
    preview: '/history/ad3e87a.png',
  },

  {
    name: 'Observatory',
    date: '2026-08-02',
    preview: '/history/formats/observatory.webp',
    href: '/concept/observatory',
    study: true,
  },
  {
    name: 'Archive',
    date: '2026-08-02',
    preview: '/history/formats/archive.webp',
    href: '/concept/archive',
    study: true,
  },
  {
    name: 'Press',
    date: '2026-08-02',
    preview: '/history/formats/press.webp',
    href: '/concept/press',
    study: true,
  },
  {
    name: 'Eval Run',
    date: '2026-08-02',
    preview: '/history/formats/evalrun.webp',
    href: '/concept/evalrun',
    study: true,
  },
  {
    name: 'Museum',
    date: '2026-08-02',
    preview: '/history/formats/museum.webp',
    href: '/concept/museum',
    study: true,
  },

  {
    name: 'Studio Bench',
    date: '2026-09-21',
    preview: '/history/26795c7.png',
    href: '/bench',
  },
  {
    name: 'Journey game',
    date: '2026-09-21',
    preview: '/history/formats/game.webp',
    href: '/journey/play',
  },
  {
    name: 'Portfolio film',
    date: '2026-12-28',
    preview: '/film/frames/home.webp',
    href: '/',
  },
  {
    name: 'Journey photos',
    date: '2026-12-28',
    preview: '/history/formats/gallery.webp',
    href: '/photos',
  },
  {
    name: 'Extended cut',
    date: '2026-12-29',
    preview: '/film/frames/contact.webp',
    href: '/extended',
  },
];

export const pageSize = 5;
