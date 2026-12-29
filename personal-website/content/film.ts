import { atMark, short, type Duration } from './cuts.ts';
import { experiences } from './experienceData.ts';
import { photos } from './photos.ts';
import { projects } from './projectData.ts';
import { journeyArtifacts, journeyBeats } from './journeyData.ts';
import { contactLinks } from '../lib/siteData.ts';
import type { BlogPostMeta } from '../lib/blog.ts';

export const runtime = short;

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

export function composeFilm(
  posts: BlogPostMeta[],
  duration: Duration = runtime,
): Scene[] {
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
      chapter: 'In Motion',
      title: 'Tyler Xiao',
      image: photos.park.src,
      inserts: [
        photos.patio.src,
        photos.drones.src,
        projectImage('Charades 2026'),
      ],
      copy: 'Software engineer · Computer science at UCLA',
      links: [],
    },
    {
      id: 'profile',
      start: 7,
      cue: 10,
      chapter: 'Origins',
      title: 'San Diego',
      image: still('running-bib'),
      inserts: [still('scratch-or-cello'), projectImage(firstApp)],
      copy:
        'I ran cross-country, played cello, and wrote games in Scratch. My first app was ' +
        firstApp +
        '.',
      action: 'Explore my story',
      links: [
        {
          title: 'Walk through my journey',
          href: '/journey/play',
          note: 'From San Diego to UCLA and beyond',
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
      start: 15,
      cue: 18,
      chapter: 'Projects',
      title: 'Side projects',
      image: projectImage('UCLA Krillion'),
      inserts: ['/projects/ucla-krillion-walk.png'],
      copy: 'Explore UCLA in 3D with friends or take a seven-question trivia walk from the Hill to Royce Hall.',
      action: 'All projects',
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
      start: 24,
      cue: 27,
      chapter: 'Experience',
      title: 'On the job',
      image: still('ramp-boat'),
      inserts: [still('ramp-construction')],
      copy: 'At Ramp, I built tools for recruiters. At Decagon, I worked on AI infrastructure for developers.',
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
      start: 32,
      cue: 35,
      chapter: 'Community',
      title: 'Sundays in LA',
      image: still('codex-demo'),
      inserts: [still('codex-matcha')],
      copy: 'I host Codex workshops at UCLA and spend Sundays building with people I just met.',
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
      start: 40,
      cue: 43,
      chapter: 'Writing',
      title: 'Field notes',
      image: '/assets/blog/shared/me.jpeg',
      copy: 'Notes from UCLA on building software, studying deep learning and finding my way into startups.',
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
      start: 48,
      cue: 53,
      chapter: 'Posts on X',
      title: 'UCLA, rebuilt',
      image: '/film/campus.jpg',
      video: '/film/campus.mp4',
      copy: 'We rebuilt our campus in a browser. Fly over the brick paths and towers of UCLA.',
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
      start: 57,
      cue: 69,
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
  for (const scene of scenes) {
    scene.start = atMark(scene.start, duration);
    scene.cue = atMark(scene.cue, duration);
  }
  validateFilm(scenes, duration);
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

export function validateFilm(scenes: Scene[], duration: Duration = runtime) {
  const ids = new Set<string>();
  for (const [i, scene] of scenes.entries()) {
    if (!scene.id || ids.has(scene.id))
      throw new Error('Duplicate or empty scene ID');
    ids.add(scene.id);
    if (
      !Number.isFinite(scene.start) ||
      !Number.isFinite(scene.cue) ||
      scene.start >= duration ||
      scene.cue < scene.start ||
      scene.cue >= duration ||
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
