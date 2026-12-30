// Frame-accurate exports from the real portfolio. Render speed cannot change
// the motion or music timing, even with a software WebGL driver.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { scorePath, short } from '../content/cuts.ts';
import {
  engage,
  launch,
  observe,
  origin,
  seek,
  settle,
} from './film-browser.mjs';

const phone = process.argv.includes('--phone');
const clean = phone || process.argv.includes('--trailer');
const format = phone ? 'Phone' : clean ? 'Trailer' : 'Demo';
const width = phone ? 390 : clean ? 1920 : 1440;
const height = phone ? 844 : clean ? 1080 : 900;
const dpr = phone ? 2 : 1;
const fps = 24;
const at = (seconds) => Math.round(seconds * fps);
const output = resolve(process.env.FILM_EXPORT_DIR ?? '.');
const filename = 'Tyler-Xiao-' + format + '.mp4';
const folder = await mkdtemp(join(tmpdir(), 'tyler-film-'));
const browser = await launch();
const page = await browser.newPage({
  viewport: { width, height },
  isMobile: phone,
  hasTouch: phone,
  deviceScaleFactor: dpr,
  reducedMotion: 'no-preference',
});
page.setDefaultTimeout(90_000);
const issues = await observe(page);
const frame = (n) => join(folder, String(n).padStart(4, '0') + '.jpg');
const started = performance.now();
let count = 0;

async function capture(until) {
  assert.deepEqual(issues, []);
  const end = until === undefined ? count + 1 : at(until);
  assert.ok(end >= count, 'Overran hold at ' + until);
  if (end === count) return;
  const pixels = await page.screenshot({
    type: 'jpeg',
    quality: 98,
    caret: 'initial',
  });
  while (count < end) {
    await writeFile(frame(count++), pixels);
    if (count % 48 === 0) {
      const elapsed = Math.round((performance.now() - started) / 1000);
      console.log(format, count, 'of', at(short), 'frames in', elapsed, 's');
    }
  }
}

async function prepare() {
  await page.waitForSelector('[data-film] input[aria-valuetext]');
  await page.locator('[data-film] canvas').evaluate(
    (canvas, mode) => {
      canvas.dataset.capture = mode;
    },
    clean ? 'trailer' : 'demo',
  );
  // Avoid quantizing 24 fps to the default 0.01-second slider increments.
  await page.locator('[data-film] input[type=range]').evaluate((input) => {
    input.step = 'any';
  });
  await engage(page);
  if (!clean) {
    // Match the sound control to the score included in the walkthrough.
    await page.getByRole('button', { name: 'Sound off', exact: true }).click();
    await page.mouse.move(0, 0);
  }
  await page.addStyleTag({
    content: clean
      ? '[data-film] :is(header,section,[role=group],[data-shade]){display:none!important}'
      : '[data-film] dialog[open]{animation-play-state:paused!important}',
  });
}

async function compose(time) {
  await seek(page, time);
  // The renderer marks a frame complete after drawing its actual textures,
  // including the newly decoded campus frame when the clip is seeking.
  await page.waitForFunction((expected) => {
    const canvas = document.querySelector('[data-film] canvas[data-ready]');
    if (window.flyover?.error)
      throw new Error('The campus clip could not be decoded.');
    return (
      canvas &&
      Math.abs(Number(canvas.dataset.frame) - expected) < 0.00501 &&
      canvas.width === canvas.clientWidth * devicePixelRatio &&
      canvas.height === canvas.clientHeight * devicePixelRatio &&
      !window.flyover.seeking
    );
  }, time);
}

// Integrate velocity with a half-second ramp at each end. The long middle
// of the gesture runs at a constant, bounded rate.
async function scrub(start, end, until) {
  const first = count,
    length = at(until) - first;
  const ramp = at(0.5);
  assert.ok(length >= 2 * ramp);
  assert.ok(((end - start) * fps) / (length - ramp) <= 1.3);
  function distance(i) {
    if (i < ramp) return (i * i) / (2 * ramp);
    if (i > length - ramp) return length - ramp - distance(length - i);
    return i - ramp / 2;
  }
  while (count < first + length) {
    await compose(
      start + ((end - start) * distance(count - first)) / (length - ramp),
    );
    await capture();
  }
}

// Headless browsers don't include a cursor in screenshots. Trace the actual
// click path so the viewer can follow it across the project and photo links.
let cursor = [360, 705];
async function click(target, duration = 0.45) {
  const rect = await target.boundingBox();
  assert.ok(rect);
  const to = [rect.x + rect.width / 2, rect.y + rect.height / 2];
  const n = at(duration);
  for (let i = 1; i <= n; i++) {
    const k = (1 - Math.cos((Math.PI * i) / n)) / 2;
    const [x, y] = to.map((v, j) => cursor[j] + (v - cursor[j]) * k);
    await page.mouse.move(x, y);
    await page.evaluate(
      ([x, y]) => {
        let pointer = document.getElementById('record-cursor');
        if (!pointer) {
          pointer = document.createElement('div');
          pointer.id = 'record-cursor';
          pointer.setAttribute('aria-hidden', 'true');
          pointer.style.cssText =
            'position:fixed;left:0;top:0;pointer-events:none;z-index:2147483647;filter:drop-shadow(0 1px 2px #000b)';
          pointer.innerHTML =
            '<svg width="17" height="23" viewBox="0 0 17 23"><path fill="white" stroke="#131316" stroke-linejoin="round" d="M1 1v18l5-4 3 7 4-2-3-6h6Z"/></svg>';
          document.body.append(pointer);
        }
        pointer.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      },
      [x, y],
    );
    await capture();
  }
  cursor = to;
  await target.click();
}

async function loadPrints(container) {
  // Warm the contact sheet as well as the hero image before a hard cut.
  await container.evaluate(async (el) => {
    await Promise.all(
      [...el.querySelectorAll('img')].map((img) => {
        img.loading = 'eager';
        return img.decode();
      }),
    );
    await document.fonts.ready;
  });
}

async function projects() {
  await compose(17.3);
  await settle(page);
  await loadPrints(page.locator('[data-film] section'));
  await capture(13.55);
  await click(page.getByRole('button', { name: 'All projects', exact: true }));
  const dialog = page.locator('dialog[open]');
  await dialog.waitFor();
  await loadPrints(dialog);
  const n = at(0.3);
  for (let i = 1; i <= n; i++) {
    await dialog.evaluate((el, fraction) => {
      for (const a of el.getAnimations())
        a.currentTime = a.effect.getComputedTiming().endTime * fraction;
    }, i / n);
    await capture();
  }
  await capture(15.38);
  for (let i = 1; i <= at(1.625); i++) {
    const offset = 170 * (1 - Math.cos((Math.PI * i) / at(1.625)));
    await dialog.evaluate((el, y) => {
      el.scrollTop = y;
    }, offset);
    await capture();
  }
  assert.equal(await dialog.evaluate((el) => el.scrollTop), 340);
  await capture(17.5);
  await page.keyboard.press('Escape');
}

async function developPrint() {
  // Drive Journey's own slider one frame at a time. Loading the shader on
  // the first gesture can take longer than the entire move on a slow GPU.
  const slider = page.getByRole('slider', { name: 'Sketch to photo' });
  const n = at(0.96);
  for (let i = 0; i <= n; i++) {
    await slider.evaluate(
      (el, value) => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value',
        ).set.call(el, String(value));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      },
      Math.round(50 * (1 - Math.cos((Math.PI * i) / n))),
    );
    if (i === 0)
      await page.waitForSelector('[data-gallery] canvas[data-ready]');
    await capture();
  }
}

async function gallery() {
  await click(page.getByRole('link', { name: 'Journey', exact: true }), 0.7);
  const tabs = page
    .getByRole('navigation', { name: 'Photo collections' })
    .getByRole('button');
  await tabs.first().waitFor();
  const holds = [19.52, 20.9, 22.27, 23.87];
  assert.equal(await tabs.count(), holds.length);
  for (const [i, end] of holds.entries()) {
    if (i) await click(tabs.nth(i), 0.32);
    await page.waitForSelector('img[data-print][data-ready]');
    await loadPrints(page.locator('[data-gallery]'));
    if (!i) await developPrint();
    await capture(end);
  }
  await click(page.getByRole('link', { name: 'Back to Tyler Xiao' }), 0.63);
}

async function walkthrough() {
  await capture(1.05);
  await scrub(0, 14, 12.5);
  await projects();
  await gallery();
  await prepare();
  // Shift each endpoint by half of the 0.5 s ramp. During the long middle
  // section, screen time and score time are identical, including at 28.5 s.
  const start = count / fps + 0.25;
  const end = at(33.35) / fps - 0.25;
  await compose(start);
  await settle(page);
  await scrub(start, end, 33.35);
  await compose(end);
  await capture(short);
}

function encode() {
  const file = join(folder, filename);
  // Chromium's JPEG screenshots use full range. Express the HD matrix and
  // range on conversion and in the video metadata for consistent playback.
  // prettier-ignore
  execFileSync('ffmpeg', [
    '-v', 'error', '-nostdin',
    '-framerate', String(fps), '-i', join(folder, '%04d.jpg'),
    '-i', 'public' + scorePath(short),
    '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '-1',
    '-vf', 'scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
    '-maxrate', '6600k', '-bufsize', '9000k',
    // Preserve the supplied AAC packets, priming and 44.1 kHz edit list.
    '-c:a', 'copy', '-movie_timescale', '44100',
    '-movflags', '+faststart', file,
  ]);
  const { streams } = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_streams',
      '-of',
      'json',
      file,
    ]),
  );
  const [v, a] = streams;
  assert.equal(v.codec_name, 'h264');
  assert.equal(v.width, width * dpr);
  assert.equal(v.height, height * dpr);
  assert.equal(Number(v.nb_frames), at(short));
  assert.equal(v.avg_frame_rate, fps + '/1');
  assert.equal(a.codec_name, 'aac');
  assert.ok(Math.abs(Number(a.duration) - Number(v.duration)) < 1 / fps);
  assert.equal(a.channels, 2);
  assert.equal(Number(a.sample_rate), 44_100);
  // Pin the recording in both handoff videos independently of the site path.
  const audioHash = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-i',
      file,
      '-map',
      '0:a:0',
      '-c:a',
      'copy',
      '-f',
      'hash',
      '-hash',
      'sha256',
      '-',
    ],
    { encoding: 'utf8' },
  ).trim();
  assert.equal(
    audioHash,
    'SHA256=944889a998a33cfd5fc7545d28ed5bd2303b06b340289c817909109ebbb60e4b',
  );
  assert.equal(v.pix_fmt, 'yuv420p');
  assert.ok(Math.abs(Number(a.duration) - short) < 1 / fps);
  // A complete decode catches truncated frames or malformed streams before
  // the file is made available to the viewer.
  // prettier-ignore
  execFileSync('ffmpeg', [
    '-v', 'error', '-xerror', '-i', file, '-f', 'null', '-',
  ]);
  return file;
}

try {
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await prepare();
  if (clean) {
    while (count < at(short)) {
      await compose(count / fps);
      await capture();
    }
  } else await walkthrough();
  assert.equal(count, at(short));
  assert.deepEqual(issues, []);
  assert.ok(
    await page.evaluate(() => {
      const clip = window.flyover;
      return clip.videoWidth > 0 && clip.currentTime > clip.duration * 0.9;
    }),
    'The campus scene must play through the supplied video',
  );
  await mkdir(output, { recursive: true });
  await copyFile(encode(), join(output, filename));
  // The existing Film review action publishes the demo under its old name.
  if (!clean && process.env.GITHUB_ACTIONS === 'true')
    await copyFile(
      join(output, filename),
      join(output, 'Tyler-Xiao-Twitter.mp4'),
    );
  console.log('Verified', join(output, filename));
} finally {
  await browser.close();
  if (process.env.FILM_KEEP_FRAMES === '1')
    console.log('Source frames', folder);
  else await rm(folder, { recursive: true, force: true });
}
