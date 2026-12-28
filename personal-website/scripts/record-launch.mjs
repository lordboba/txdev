// Capture the real portfolio in timeline order, independent of GPU frame rate.
// Start a production server first. Requires Playwright Chromium and FFmpeg.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  engage,
  launch,
  observe,
  origin,
  seek,
  settle,
} from './film-browser.mjs';

const fps = 24;
const frames = await mkdtemp(join(tmpdir(), 'portfolio-'));
const browser = await launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'no-preference',
});
const issues = await observe(page);
const button = (name) => page.getByRole('button', { name, exact: true });
const link = (name) => page.getByRole('link', { name, exact: true });
let count = 0;

async function shot(seconds = 0) {
  const end = Math.max(count + 1, Math.round(seconds * fps));
  const bytes = await page.screenshot({ type: 'jpeg', quality: 96 });
  for (; count < end; count++) {
    await writeFile(join(frames, count + '.jpg'), bytes);
  }
}
async function pause(seconds) {
  await page.waitForTimeout(620);
  await shot(seconds);
  console.log('Frame', count, await page.title());
}
async function scrub(start, end, until) {
  const first = count;
  const last = Math.round(until * fps);
  while (count < last) {
    const k = (count - first + 1) / (last - first);
    await seek(page, start + (end - start) * k * k * (3 - 2 * k));
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await shot();
  }
}
async function click(target) {
  const box = await target.boundingBox();
  assert.ok(box);
  const from = cursor;
  const to = [box.x + box.width / 2, box.y + box.height / 2];
  for (let i = 1; i <= 12; i++) {
    const t = (1 - Math.cos((i * Math.PI) / 12)) / 2;
    cursor = to.map((n, j) => from[j] + t * (n - from[j]));
    await page.mouse.move(...cursor);
    await shot();
  }
  await target.click();
}
let cursor = [765, 720];
async function pointer() {
  await page.evaluate(([x, y]) => {
    const marker = document.createElement('span');
    marker.innerHTML =
      '<svg width="25" height="30" viewBox="0 0 26 31"><path d="M3 2L4.5 25L10 19L15.4 29L20.2 26.4L15 16.9L23 16Z" fill="#fff" stroke="#151010" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    marker.style.cssText =
      'position:fixed;z-index:2147483647;pointer-events:none;top:0;left:0;display:block;filter:drop-shadow(0 2px 3px #0008)';
    document.body.appendChild(marker);
    function move(a, b) {
      marker.style.transform =
        'translate(' + (a - 3) + 'px,' + (b - 2) + 'px)';
    }
    move(x, y);
    addEventListener('pointermove', (e) => move(e.clientX, e.clientY));
  }, cursor);
}
try {
  await page.goto(origin);
  await page.locator('input[aria-valuetext]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
  const metrics = await page.evaluate(() => {
    const items = performance.getEntriesByType('resource');
    return {
      count: items.length,
      bytes: items.reduce((s, i) => s + i.encodedBodySize, 0),
      contexts: window.glRequests,
    };
  });
  console.log('Idle cover', metrics);
  assert.equal(metrics.contexts, 0);
  await engage(page);
  await settle(page);
  await pointer();
  await pause(1.8);
  await scrub(0, 17.3, 8.6);
  await pause(10.2);
  await click(button('All projects'));
  const dialog = page.locator('dialog[open]');
  await dialog.waitFor();
  const games = await dialog
    .locator('a')
    .evaluateAll((links) => links.slice(0, 2).map((a) => a.href));
  assert.deepEqual(games, [
    'https://uclasimulator.com/',
    'https://uclakrillion.dev/',
  ]);
  await pause(13.1);
  for (let i = 1; i <= 18; i++) {
    const offset = 275 * (1 - Math.cos((Math.PI * i) / 18));
    await dialog.evaluate((el, y) => {
      el.scrollTop = y;
    }, offset);
    await shot();
  }
  await pause(15.2);
  await page.keyboard.press('Escape');
  await click(link('Journey'));
  await button('Founders').waitFor();
  await pointer();
  await pause(17.6);
  for (const [name, end] of [
    ['Founders', 19.8],
    ['Good Eats', 21.9],
    ['Moments', 24.1],
  ]) {
    await click(button(name));
    await pause(end);
  }
  await click(link('Back to Tyler Xiao'));
  await engage(page);
  await seek(page, 17.3);
  await settle(page);
  await scrub(17.3, 26.65, 28.4);
  await scrub(26.65, 32, 32.9);
  await settle(page);
  await pause(35.81);
  assert.deepEqual(issues, []);
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    String(fps),
    '-i',
    join(frames, '%d.jpg'),
    '-i',
    'public/film/fanfare.mp3',
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-vf',
    'fade=t=out:st=35.3:d=0.5,format=yuv420p',
    '-c:v',
    'libx264',
    '-crf',
    '16',
    '-preset',
    'fast',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-movflags',
    '+faststart',
    'Tyler-Xiao-Twitter.mp4',
  ]);
} finally {
  await browser.close();
  await rm(frames, { recursive: true, force: true });
}
