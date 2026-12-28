import { photos } from './photos.ts';
import { experiences } from './experienceData.ts';
import { projects } from './projectData.ts';
import { journeyArtifacts, journeyBeats } from './journeyData.ts';
import { contactLinks } from '../lib/siteData.ts';
import type { BlogPostMeta } from '../lib/blog.ts';

export const runtime = 35.5;

// Stable fragments are also used by links from earlier versions of the site.
export const chapters = [
  'home',
  'profile',
  'work',
  'experience',
  'signals',
  'writing',
  'posts',
  'contact',
] as const;
export type Chapter = (typeof chapters)[number];

// Public posts are editorial selections. No embed, tracking pixel or API key.
const dispatches = [
  {
    id: '2128176617893802439',
    title: 'We built a replica of UCLA in the browser',
    note: 'Campus simulator · Launch film',
  },
  {
    id: '2136626249271570852',
    title: 'What comes after code review?',
    note: 'Agent interfaces and verification',
  },
  {
    id: '2137471923361808858',
    title: 'Selling service as software',
    note: 'A question about software businesses',
  },
];

export type Credit = {
  title: string;
  href: string;
  note?: string;
  meta?: string;
  image?: string;
};
export type Scene = {
  id: Chapter;
  start: number;
  /** Still inside this chapter where direct navigation lands. */
  cue: number;
  chapter: string;
  title: string;
  copy?: string;
  image?: string;
  /** Secondary exposures, in placement order, independent of link order. */
  inserts?: string[];
  video?: string;
  action?: string;
  links: Credit[];
};

function still(id: string) {
  const artifact = journeyArtifacts.find((item) => item.id === id);
  const asset = artifact?.poster ?? artifact?.asset;
  if (!asset) throw new Error(`No still for ${id}`);
  return asset;
}

function projectImage(title: string) {
  const project = projects.find((p) => p.title === title);
  if (!project?.image) throw new Error('Missing project capture for ' + title);
  return project.image;
}

export function composeFilm(posts: BlogPostMeta[]): Scene[] {
  const twitter = contactLinks.find((link) => link.label === 'Twitter')?.href;
  if (!twitter) throw new Error('Missing X profile');
  const firstApp = journeyBeats
    .find(
      (beat) =>
        beat.id === '03-first-app' && beat.editorialStatus === 'confirmed',
    )
    ?.refs.find((ref) => 'project' in ref)?.project;
  if (!firstApp) throw new Error('First project needs confirmation');
  const scenes: Scene[] = [
    {
      id: 'home',
      start: 0,
      cue: 0,
      chapter: 'Opening',
      title: 'Tyler Xiao',
      image: photos.bridge,
      inserts: [photos.patio, photos.drones, photos.visitor],
      links: [],
    },
    {
      id: 'profile',
      start: 15,
      cue: 15.69,
      chapter: 'Origins',
      title: 'San Diego',
      image: still('running-bib'),
      inserts: [still('scratch-or-cello'), projectImage(firstApp)],
      action: 'Explore my story',
      links: [
        {
          title: 'Journey',
          href: '/journey',
          note: 'San Francisco, founders, food and friends',
          image: still('running-bib'),
        },
        {
          title: 'An early cello duet',
          href: 'https://www.youtube.com/watch?v=AIJTxXDWExM',
          image: still('scratch-or-cello'),
        },
        {
          title: 'About me',
          href: '/bench#profile',
          note: 'UCLA · Computer science',
        },
      ],
    },
    {
      id: 'work',
      start: 16.6,
      cue: 17.3,
      chapter: 'Projects',
      title: 'Projects',
      image: projectImage('UCLA Krillion'),
      inserts: ['/projects/ucla-krillion-walk.png'],
      action: `Explore ${projects.length} projects`,
      links: projects.map((p) => ({
        title: p.title,
        href: p.link,
        note: p.summary ?? p.description,
        meta: p.tech.join(' · '),
        image: p.image,
      })),
    },
    {
      id: 'experience',
      start: 18.4,
      cue: 19.1,
      chapter: 'Experience',
      title: 'Experience',
      image: still('ramp-boat'),
      inserts: [still('ramp-construction')],
      action: 'See my experience',
      links: [
        {
          title: 'Full timeline',
          href: '/past-experience',
          note: experiences.map((e) => e.company).join(' · '),
        },
        {
          title: 'Résumé',
          href: '/resume/resume.pdf',
          note: 'Engineering work, education and skills · PDF',
        },
        {
          title: 'New York with Ramp',
          href: still('ramp-construction'),
          image: still('ramp-construction'),
        },
        {
          title: 'Decagon announcement',
          href: '/journey/decagon-ribbon.mp4',
          image: still('decagon-ribbon'),
        },
      ],
    },
    {
      id: 'signals',
      start: 20.2,
      cue: 20.8,
      chapter: 'Community',
      title: 'Sundays in LA',
      image: still('codex-demo'),
      inserts: [still('codex-matcha')],
      action: 'See highlights',
      links: [
        {
          title: 'Sundays in LA',
          href: 'https://sundays.rsvp',
          image: still('codex-matcha'),
          note: 'Local build sessions',
        },
        {
          title: 'Workshops and meetups',
          href: '/bench#signals',
          image: still('codex-demo'),
          note: 'Codex Ambassador · UCLA',
        },
        {
          title: 'Builders Cup',
          href: '/resume/resume.pdf',
          note: 'Organizer and judge · Ramp, New York',
        },
      ],
    },
    {
      id: 'writing',
      start: 21.8,
      cue: 22.4,
      chapter: 'Writing',
      title: 'Writing',
      image: photos.talk,
      action: 'Read my writing',
      links: [
        ...posts.map((p) => ({
          title: p.title,
          href: '/blog/' + p.slug,
          note:
            p.slug === 'introduction'
              ? "I've built projects such as an end-to-end service to create slide-based lectures from PDF lecture content and productivity apps connecting Google Calendar to iOS alarms."
              : p.excerpt,
          meta: [p.formattedDate, p.readTime].filter(Boolean).join(' · '),
        })),
        { title: 'All writing', href: '/blog' },
      ],
    },
    {
      id: 'posts',
      start: 23.4,
      cue: 24.9,
      chapter: 'Posts on X',
      title: 'UCLA, rebuilt',
      image: '/film/campus.jpg',
      video: '/film/campus.mp4',
      action: 'Explore posts',
      links: [
        ...dispatches.map(({ id, ...item }) => ({
          ...item,
          href: twitter + '/status/' + id,
        })),
        { title: '@tylerxdev', href: twitter },
      ],
    },
    {
      id: 'contact',
      start: 26.65,
      cue: 32,
      chapter: 'Finale',
      title: 'Tyler Xiao',
      action: 'Get in touch',
      links: [
        {
          title: 'Schedule a call',
          href: '/schedule-a-call',
          note: '15 minutes',
        },
        ...contactLinks.map(({ label, href }) => ({
          title: label === 'Twitter' ? 'X / @tylerxdev' : label,
          href,
          note: href.replace(/^(https:\/\/(www\.)?|mailto:)/, ''),
        })),
      ],
    },
  ];
  validateFilm(scenes);
  return scenes;
}

// Fail the build for a broken edit. The film only needs root-relative local
// files and public pages, HTTPS destinations and email. In particular a slug
// cannot escape the flat, published blog collection, even via URL decoding.
function publicPath(path: string) {
  return (
    /^\/[\w./#-]+$/.test(path) &&
    !path.includes('//') &&
    !/(?:^|\/)(?:\.|drafts?(?:\/|$))/i.test(path) &&
    (!path.startsWith('/blog/') || /^\/blog\/[\w-]+$/.test(path))
  );
}

function destination(href: string) {
  if (href.startsWith('/')) return publicPath(href);
  if (/^mailto:[^\s@]+@[^\s@]+$/.test(href)) return true;
  return /^https:\/\/[^/\\\s]/.test(href) && URL.canParse(href);
}

export function validateFilm(scenes: Scene[]) {
  const ids = new Set<string>();
  for (const [i, scene] of scenes.entries()) {
    if (!scene.id || ids.has(scene.id))
      throw new Error('Duplicate or empty scene ID');
    ids.add(scene.id);
    if (
      !Number.isFinite(scene.start) ||
      !Number.isFinite(scene.cue) ||
      scene.start >= runtime ||
      scene.cue < scene.start ||
      scene.cue >= runtime ||
      (i === 0 ? scene.start !== 0 : scene.start <= scenes[i - 1].cue)
    )
      throw new Error('Invalid cue ' + scene.id);
    if (scene.video && !scene.image) throw new Error('Video needs a poster');
    for (const src of [
      scene.image,
      scene.video,
      ...(scene.inserts ?? []),
      ...scene.links.map((link) => link.image),
    ])
      if (src !== undefined && !publicPath(src))
        throw new Error('Invalid media ' + scene.id);
    for (const link of scene.links)
      if (!link.title.trim() || !destination(link.href))
        throw new Error('Invalid credit ' + link.title);
    if (
      scene.id !== chapters[i] ||
      (scene.id !== 'contact' && !scene.image) ||
      (scene.id === 'posts' && !scene.video) ||
      !scene.title.trim() ||
      !scene.chapter.trim() ||
      (scene.id !== 'home' && (!scene.links.length || !scene.action))
    )
      throw new Error('Incomplete chapter ' + scene.id);
  }
  if (ids.size !== chapters.length) throw new Error('Missing chapter');
}
