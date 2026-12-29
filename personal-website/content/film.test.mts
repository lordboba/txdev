import sharp from 'sharp';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { getAllPostMeta, getPostBySlug } from '../lib/blog.ts';
import { composeFilm, validateFilm, runtime } from './film.ts';
import { projects } from './projectData.ts';
import { versions, pageSize } from './siteVersions.ts';

test('public copy and the selected version archive stay consistent', () => {
  const scenes = composeFilm([]);
  for (const scene of scenes) {
    for (const text of [scene.title, scene.chapter, scene.action ?? ''])
      assert.doesNotMatch(
        text,
        /^(?:\d|In Motion|Play film|Origins|On the job|Field notes)/i,
      );
  }
  assert.equal(scenes[1].title, 'I grew up in San Diego.');
  assert.ok(
    scenes[1].bio?.endsWith(
      'My first app was Grow & Give, a productivity app!',
    ),
  );
  assert.equal(scenes[3].title, 'Internship Experience');
  assert.equal(scenes[5].title, 'Writing');
  assert.equal(scenes[6].title, 'UCLA Simulator');
  assert.ok(pageSize > 0 && pageSize < versions.length);
  const dates = versions.map((item) => item.date);
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(
    new Set(versions.map((item) => item.name)).size,
    versions.length,
  );
  for (const { date, href, preview } of versions) {
    assert.equal(new Date(date).toISOString().slice(0, 10), date);
    assert.ok(existsSync('public' + preview), preview);
    if (href) assert.ok(existsSync('app' + href + '/page.tsx'), href);
  }
});

test('the film resolves real media, every project and only published writing', async () => {
  const posts = await getAllPostMeta();
  const scenes = composeFilm(posts);
  for (const scene of scenes) {
    const files = [
      scene.video,
      scene.image,
      ...(scene.inserts ?? []),
      ...scene.links.map((link) => link.image),
      ...scene.links
        .map((link) => link.href)
        .filter((url) => /^\/.*\.(jpg|mp4|pdf)$/.test(url)),
    ];
    for (const file of files)
      if (file) assert.ok(existsSync('public' + file), file);
    assert.ok(!scene.image?.endsWith('.mp4'));
  }
  assert.ok(existsSync('public/film/in-motion.mp3'));
  const links = (id: string) =>
    scenes.find((s) => s.id === id)!.links.map((l) => l.href);
  assert.deepEqual(
    links('work'),
    projects.map((p) => p.link),
  );
  assert.deepEqual(links('writing'), [
    ...posts.map((p) => '/blog/' + p.slug),
    '/blog',
  ]);
  for (const post of links('posts').slice(0, -1))
    assert.match(post, /^https:\/\/x\.com\/tylerxdev\/status\/\d+$/);
});
test('the social preview uses the wide JPEG print', async () => {
  const { width, height, format } = await sharp(
    'public/film/tyler-xiao.jpg',
  ).metadata();
  assert.deepEqual([width, height, format], [1200, 630, 'jpeg']);
});

test('both featured UCLA games are playable and Krillion appears on the E', () => {
  const work = composeFilm([]).find((s) => s.id === 'work')!;
  assert.deepEqual(
    work.links.slice(0, 2).map(({ title, href }) => [title, href]),
    [
      ['UCLA Simulator', 'https://uclasimulator.com/'],
      ['UCLA Krillion', 'https://uclakrillion.dev/'],
    ],
  );
  assert.equal(work.image, work.links[1].image);
  assert.deepEqual(work.inserts, ['/projects/ucla-krillion-walk.png']);
});

test('bad edits cannot silently break navigation or leak drafts', () => {
  const [first, next] = composeFilm([]);
  assert.throws(() => validateFilm([first, first]), /Duplicate/);
  assert.throws(
    () => validateFilm([first, { ...next, start: runtime }]),
    /cue/,
  );
  for (const href of ['/blog/drafts/test', 'javascript:alert(1)', '//invalid'])
    assert.throws(
      () => validateFilm([{ ...first, links: [{ title: 'test', href }] }]),
      /credit/,
    );
});

test('chapters have one ordered cue inside each interval, including the final lockup', () => {
  const scenes = composeFilm([]);
  for (const [i, scene] of scenes.entries()) {
    assert.ok(
      scene.start <= scene.cue && scene.cue < (scenes[i + 1]?.start ?? runtime),
    );
    if (i) assert.ok(scene.links.length && scene.action);
  }
  assert.equal(scenes[0].cue, 0);
  assert.equal(scenes.at(-1)?.id, 'contact');
  assert.throws(() => validateFilm(scenes.slice(1)), /cue/);
  assert.throws(() => validateFilm(scenes.slice(0, -1)), /Missing/);
  for (const cue of [-1, NaN, scenes[1].start, Infinity]) {
    assert.throws(
      () => validateFilm([{ ...scenes[0], cue }, ...scenes.slice(1)]),
      /cue/,
    );
  }
});

test('credits and plates reject nested posts, encoded drafts and remote images', async () => {
  const [post] = await getAllPostMeta();
  for (const slug of [
    'drafts/private',
    '%64rafts%2fprivate',
    '../private',
    'drafts',
    'a/b',
  ]) {
    assert.throws(() => composeFilm([{ ...post, slug }]), /credit/);
  }
  const scenes = composeFilm([]);
  for (const image of [
    'https://example.org/track.jpg',
    '/../file.png',
    '//cdn.org/foo',
    '/blog/drafts/test',
  ]) {
    assert.throws(
      () => validateFilm([{ ...scenes[0], image }, ...scenes.slice(1)]),
      /media/,
    );
  }
  assert.doesNotMatch(JSON.stringify(scenes), /horizon\.webp|keys\.webp/);
});

test('the journal plate quotes a published article verbatim', async () => {
  const posts = await getAllPostMeta();
  const intro = composeFilm(posts)
    .find((s) => s.id === 'writing')!
    .links.find((l) => l.href === '/blog/introduction');
  if (intro) {
    const article = await getPostBySlug('introduction');
    assert.ok(intro.note && article?.content.includes(intro.note));
  }
  assert.equal(
    composeFilm([]).find((s) => s.id === 'writing')!.links.length,
    1,
  );
});

test('each chapter has a compressed fallback for both orientations', async () => {
  for (const { id } of composeFilm([])) {
    for (const suffix of ['', '-portrait']) {
      const path = 'public/film/frames/' + id + suffix + '.webp';
      const bytes = await readFile(path);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', path);
      assert.ok(bytes.length > 6000 && bytes.length < 200000, path);
    }
  }
});

test('SVGs shared by Bench and the film have intrinsic texture dimensions', async () => {
  for (const project of projects) {
    if (!project.bench || !project.image?.endsWith('.svg')) continue;
    const svg = await readFile('public' + project.image, 'utf8');
    const tag = svg.match(/<svg\b[^>]+>/)?.[0] ?? '';
    assert.match(tag, /\bwidth="\d+"/, project.title);
    assert.match(tag, /\bheight="\d+"/, project.title);
  }
});
