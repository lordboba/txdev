// Reprint the responsive WebP fallback frames from the same live renderer.
// Run from personal-website with a local site running (see README).
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { composeFilm } from '../content/film.ts';
import { getAllPostMeta } from '../lib/blog.ts';
import {
  engage,
  launch,
  observe,
  origin,
  seek,
  settle,
} from './film-browser.mjs';

const scenes = composeFilm(await getAllPostMeta());
const browser = await launch();
const frames = new Map();
try {
  for (const [suffix, width, height, deviceScaleFactor] of [
    ['', 1600, 1000, 1],
    ['-portrait', 390, 844, 2],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor,
      reducedMotion: 'no-preference',
    });
    const issues = await observe(page);
    await page.goto(origin);
    await engage(page);
    await settle(page);
    // Just the cast and its light. Controls and legible captions stay in HTML.
    await page.addStyleTag({
      content:
        'main header, main section, main [role="group"],main [data-shade]{display:none!important}',
    });
    for (const scene of scenes) {
      await seek(page, scene.cue);
      if (scene.video)
        await page.waitForFunction(
          () =>
            window.flyover?.currentTime > 1.9 && window.flyover.readyState >= 2,
        );
      await settle(page);
      const pixels = await page.screenshot({ caret: 'initial' });
      const compressed = await sharp(pixels)
        .resize({ width: suffix ? 700 : 1440 })
        .webp({ quality: scene.id === 'home' ? 84 : 75, effort: 5 })
        .toBuffer();
      assert.ok(compressed.length > 6000, 'Empty frame for ' + scene.id);
      const name = scene.id + suffix + '.webp';
      console.log(name, compressed.length);
      frames.set(name, compressed);
    }
    assert.deepEqual(issues, []);
    await page.close();
  }
} finally {
  await browser.close();
}

await mkdir('public/film/frames', { recursive: true });
for (const [name, bytes] of frames)
  await writeFile('public/film/frames/' + name, bytes);
