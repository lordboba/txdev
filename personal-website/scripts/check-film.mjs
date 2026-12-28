// Run against a local dev or production server. No external link is followed.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createRequire } from 'node:module';
import { composeFilm, runtime } from '../content/film.ts';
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
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const browser = await launch();
const phone = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
};
const desktop = { viewport: { width: 1440, height: 900 } };

async function check(name, params, run) {
  const page = await browser.newPage({
    reducedMotion: 'no-preference',
    ...params,
  });
  const errors = await observe(page);
  const requests = [];
  page.on('request', (request) =>
    requests.push(new URL(request.url()).pathname),
  );
  try {
    await run(page, requests);
    assert.deepEqual(errors, [], name);
    console.log('PASS', name);
  } catch (error) {
    console.error('FAIL', name, errors, page.url());
    throw error;
  } finally {
    await page.close();
  }
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const position = (p) =>
  p.getByRole('slider').evaluate((input) => input.valueAsNumber);
async function open(page, hash = '') {
  await page.goto(origin + '/' + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[aria-valuetext]');
  await page.evaluate(() => document.fonts.ready);
}
async function chapter(page, id) {
  await page.waitForSelector('[data-chapter="' + id + '"]');
}
async function audit(page) {
  const errors = await page.evaluate(async () => {
    const result = await window.axe.run({
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'],
      },
    });
    return result.violations.map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]),
    ]);
  });
  assert.deepEqual(errors, []);
}
async function still(page) {
  const state = () =>
    page.evaluate(() => [
      window.draws,
      document.querySelector('input').value,
      window.flyover?.currentTime,
    ]);
  const before = await state();
  await page.waitForTimeout(650);
  assert.deepEqual(await state(), before, 'work continued after pause');
}
// A detached video can advance its clock and report readyState=4 while
// returning black pixels. Sample the red roofs inside the X above the post.
async function verifyCampus(page) {
  const { width, height } = page.viewportSize();
  const phone = width < height;
  const pixels = await page.screenshot({
    caret: 'initial',
    clip: {
      x: Math.round(width * (phone ? 0.35 : 0.59)),
      y: Math.round(height * (phone ? 0.26 : 0.32)),
      width: Math.round(width * (phone ? 0.3 : 0.14)),
      height: Math.round(height * 0.1),
    },
  });
  const rgb = await sharp(pixels).removeAlpha().raw().toBuffer();
  let roofs = 0;
  for (let i = 0; i < rgb.length; i += 3) {
    const red = rgb[i];
    if (red > 55 && red > rgb[i + 1] * 1.28 && red > rgb[i + 2] * 1.42) roofs++;
  }
  assert.ok(roofs > rgb.length / 60, 'No campus pixels in the X');
}

async function transport(page, requests) {
  await page.addInitScript(() => {
    // Catch a decoder race even when an invalid frame is replaced before
    // the next screenshot. Some drivers silently upload a black texture.
    window.videoUploads = 0;
    const gl = WebGL2RenderingContext.prototype;
    const upload = gl.texImage2D;
    gl.texImage2D = function (...args) {
      const source = args.at(-1);
      if (source instanceof HTMLVideoElement) {
        window.videoUploads++;
        if (
          source.seeking ||
          source.readyState < source.HAVE_CURRENT_DATA ||
          !source.videoWidth
        )
          console.error('Campus texture uploaded before decode');
      }
      return upload.apply(this, args);
    };
  });
  await open(page);
  await page.locator('picture img').evaluate((img) => img.decode());
  await still(page);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.ok(
    !requests.some(
      (url) => url.startsWith('/journey/') || url === '/film/campus.jpg',
    ),
    'the idle cover should only request the responsive still',
  );
  await engage(page);
  await settle(page);
  assert.equal(await page.evaluate(() => window.glRequests), 1);
  assert.equal(await position(page), 0);
  await still(page);
  assert.ok(!requests.some((url) => /\.(mp[34]|m4a)$/.test(url)));
  assert.equal(
    await page
      .locator('audio')
      .evaluate((a) => !a.muted && a.paused && !a.currentSrc),
    true,
  );
  await button(page, 'Mute').click();
  await button(page, 'Unmute').evaluate((b) => b.blur());
  await page.keyboard.press('Space');
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 0.45,
  );
  assert.equal(await page.evaluate(() => window.flyover.muted), true);
  assert.ok(!requests.includes('/film/fanfare.mp3'));
  await button(page, 'Pause').click();
  await settle(page);
  await still(page);
  await button(page, 'Unmute').click();
  assert.ok(
    !requests.includes('/film/fanfare.mp3'),
    'arming sound should not load media',
  );
  const start = await position(page);
  await button(page, 'Play').click();
  await page.waitForFunction((t) => {
    const score = document.querySelector('audio');
    return !score.muted && !score.paused && score.currentTime > t + 0.4;
  }, start);
  assert.ok(requests.includes('/film/fanfare.mp3'));
  assert.ok(
    await page.evaluate(
      () =>
        Math.abs(
          document.querySelector('audio').currentTime -
            document.querySelector('input').valueAsNumber,
        ) < 0.5,
    ),
  );
  await button(page, 'Mute').click();
  assert.equal(
    await page.locator('audio').evaluate((a) => a.muted && a.paused),
    true,
  );
  await button(page, 'Unmute').click();
  await page.waitForFunction(() => !document.querySelector('audio').paused);
  await button(page, 'Chapters').click();
  assert.equal(await page.locator('audio').evaluate((a) => a.paused), true);
  await page.keyboard.press('Escape');
  assert.equal(
    await button(page, 'Chapters').evaluate(
      (el) => el === document.activeElement,
    ),
    true,
  );
  await seek(page, 24.9);
  await page.waitForFunction(
    () => Math.abs(window.flyover.currentTime - 2.05) < 0.1,
  );
  await settle(page);
  await still(page);
  await verifyCampus(page);
  assert.ok(await page.evaluate(() => window.videoUploads > 0));
  for (const t of [26, 24.4, 25.2, 23.9]) {
    await seek(page, t);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await seek(page, 24.55);
  await page.waitForFunction(
    () => Math.abs(window.flyover.currentTime - 1.7) < 0.1,
  );
  await button(page, 'Play').click();
  await page.waitForFunction(
    () => document.querySelector('audio').currentTime > 24.75,
  );
  // Exercise lifecycle handling without relying on window manager focus.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.ok(
    await page.evaluate(
      () => window.flyover.paused && document.querySelector('audio').paused,
    ),
  );
  await still(page);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await settle(page);
  await button(page, 'Play').waitFor();
  await seek(page, 34.95);
  await button(page, 'Play').click();
  await page.waitForFunction(
    (end) => document.querySelector('input').valueAsNumber === end,
    runtime,
  );
  await button(page, 'Play').waitFor();
  await button(page, 'Mute').click();
  await button(page, 'Play').click();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber < 2,
  );
  await page.mouse.wheel(0, 780);
  await button(page, 'Play').waitFor();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 2,
  );
  await page.mouse.wheel(0, -900);
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber === 0,
  );
  await settle(page);
  await still(page);
  assert.equal(
    requests.filter((s) => s.includes('/film/frames/')).length,
    1,
    'stills downloaded behind WebGL',
  );
}

async function navigation(page) {
  await open(page);
  await page.addScriptTag({ path: axe });
  await audit(page);
  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement.textContent),
    'Skip to chapters',
  );
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await audit(page);
  for (const [i, scene] of scenes.entries()) {
    if (i) await button(page, 'Chapters').click();
    const menu = dialog.getByRole('navigation');
    await menu.getByRole('button').nth(i).click();
    await chapter(page, scene.id);
    assert.equal(new URL(page.url()).hash, '#' + scene.id);
    assert.equal(await position(page), scene.cue);
    if (!i) continue;
    await button(page, scene.action).click();
    const links = dialog.getByRole('link');
    await links.first().waitFor();
    assert.deepEqual(
      await links.evaluateAll((nodes) =>
        nodes.map((a) => a.getAttribute('href')),
      ),
      scene.links.map((l) => l.href),
    );
    await links.last().focus();
    await links.last().scrollIntoViewIfNeeded();
    await audit(page);
    if (scene.id === 'work') {
      for (let j = scene.links.length - 2; j >= 0; j--) {
        await page.keyboard.press('Shift+Tab');
        assert.ok(
          await links.nth(j).evaluate((link) => {
            const header = document.querySelector('dialog h2').parentElement;
            return (
              document.activeElement === link &&
              link.getBoundingClientRect().top >=
                header.getBoundingClientRect().bottom - 1
            );
          }),
          'Project obscured by sticky title: ' + scene.links[j].title,
        );
      }
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await position(page), scene.cue);
  }
  await button(page, 'View projects').click();
  await chapter(page, 'work');
  await page.keyboard.press('ArrowRight');
  await chapter(page, 'experience');
  await page.keyboard.press('ArrowLeft');
  await chapter(page, 'work');
  await page.keyboard.press('End');
  assert.equal(await position(page), runtime);
  await page.keyboard.press('Home');
  assert.equal(await position(page), 0);
  await page.getByRole('slider').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  assert.equal(await position(page), 6);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await position(page), 5);
  await page.locator('main picture img').evaluate((img) => img.decode());
  // Chromium adds contrast behind text in forced colors, but not behind
  // an icon-only button. Check the visible icons in both system palettes.
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme });
    const legible = await page
      .locator('[role="group"] button svg:visible')
      .evaluateAll((icons) =>
        icons.map((icon) => {
          const background = getComputedStyle(
            icon.closest('button'),
          ).backgroundColor;
          return (
            background !== 'rgba(0, 0, 0, 0)' &&
            getComputedStyle(icon).color !== background
          );
        }),
      );
    assert.ok(legible.length >= 2 && legible.every(Boolean));
    await page.locator('[role="group"] button[aria-pressed]').click();
  }
  assert.equal(await page.evaluate(() => window.draws), 0);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
}

async function touch(page) {
  await open(page);
  await engage(page);
  await settle(page);
  const cdp = await page.context().newCDPSession(page);
  async function swipe(y, dir) {
    const fire = (type, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y ? [{ x: 280, y }] : [],
      });
    await fire('touchStart', y);
    for (let i = 1; i <= 9; i++) {
      await fire('touchMove', y + dir * 50 * i);
      await page.waitForTimeout(48);
    }
    await fire('touchEnd');
  }
  await swipe(670, -1);
  await page.waitForFunction(() => scrollY > 250);
  await settle(page);
  const t = await position(page);
  assert.ok(t > 1);
  await swipe(154, 1);
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber < t - 1,
    t,
  );
  await seek(page, 24.9);
  await page.waitForFunction(
    () => window.flyover.currentTime > 1.95 && window.flyover.readyState >= 2,
  );
  await settle(page);
  await verifyCampus(page);
  await button(page, 'Chapters').tap();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Finale/ })
    .tap();
  await settle(page);
  assert.equal(await position(page), 32);
  await page.setViewportSize({ width: 844, height: 390 });
  await settle(page);
  assert.ok(Math.abs((await position(page)) - 32) < 0.05);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    844,
  );
  await button(page, 'Get in touch').tap();
  await page.getByRole('link', { name: /Schedule a call/ }).waitFor();
  await button(page, 'Close').tap();
}

async function unavailable(page, requests) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      if (name === 'webgl2') {
        window.glRequested = true;
        return null;
      }
      return getContext.call(this, name, ...args);
    };
    HTMLAudioElement.prototype.play = () =>
      Promise.reject(new Error('user agent denied playback'));
  });
  await open(page, '#work');
  await page.waitForFunction(() => window.glRequested);
  await chapter(page, 'work');
  await button(page, 'Play').click();
  await page
    .getByRole('status')
    .filter({ hasText: 'continues silently' })
    .waitFor();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 17.55,
  );
  await button(page, 'Pause').click();
  await page.evaluate(() => (location.hash = 'posts'));
  await chapter(page, 'posts');
  await page.locator('picture img').evaluate((img) => img.decode());
  assert.ok(requests.includes('/film/frames/posts.webp'));
  assert.ok(!requests.includes('/film/campus.mp4'));
  await button(page, 'Explore posts').click();
  assert.equal(await page.locator('dialog a[href*="/status/"]').count(), 3);
}

async function dataSaver(page, requests) {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true },
    }),
  );
  await open(page, '#posts');
  await chapter(page, 'posts');
  await page.locator('picture img').evaluate((img) => img.decode());
  await button(page, 'Mute').click();
  await button(page, 'Play').click();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 25.2,
  );
  await button(page, 'Pause').click();
  assert.equal(await page.evaluate(() => window.draws), 0);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.ok(
    !requests.some(
      (s) =>
        s.endsWith('.mp4') || s.endsWith('.mp3') || s.startsWith('/journey/'),
    ),
  );
}

async function initiallyHidden(page, requests) {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true,
    });
  });
  await open(page, '#profile');
  await chapter(page, 'profile');
  await still(page);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.ok(!requests.some((url) => url.startsWith('/journey/')));
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await settle(page);
  assert.equal(await page.evaluate(() => window.glRequests), 1);
  assert.equal(await position(page), scenes[1].cue);
}

async function decoderFailure(page) {
  // A busy browser can deliver the play() promise after the media clock
  // has already started. Stretch that gap to reproduce it deterministically.
  await page.addInitScript(() => {
    const play = HTMLAudioElement.prototype.play;
    HTMLAudioElement.prototype.play = async function () {
      await play.call(this);
      await new Promise((done) => setTimeout(done, 450));
    };
  });
  // Return HTTP success with an undecodable body, such as a truncated file
  // from an intermediary. Keep the real WebGL context and media element.
  await page.route('**/film/campus.mp4', (route) =>
    route.fulfill({ contentType: 'video/mp4', body: 'truncated' }),
  );
  await open(page, '#posts');
  await page.waitForFunction(() => Boolean(window.flyover?.error));
  await settle(page);
  await verifyCampus(page);
  // Hold back the first score request for a full second of picture.
  await page.route(
    '**/film/fanfare.mp3',
    async (route) => {
      await page.waitForFunction(
        () => document.querySelector('input').valueAsNumber >= 25.9,
      );
      await route.continue();
    },
    { times: 1 },
  );
  await button(page, 'Play').click();
  const drift = await page.evaluate(async () => {
    const audio = document.querySelector('audio');
    const film = document.querySelector('input');
    let last = film.valueAsNumber;
    let maxDrift = 0;
    const until = performance.now() + 10000;
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame);
      const now = film.valueAsNumber;
      if (now < last) throw Error('The late score rewound the picture');
      if (audio.readyState >= 2 && !audio.seeking) {
        maxDrift = Math.max(maxDrift, Math.abs(now - audio.currentTime));
        if (audio.currentTime > 26.6) return maxDrift;
      }
      last = now;
    }
    throw Error('The late score did not start');
  });
  assert.ok(drift < 0.5);
  await page
    .locator('audio')
    .evaluate((a) => a.dispatchEvent(new Event('error')));
  await button(page, 'Unmute').waitFor();
  const before = await position(page);
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber > t + 0.25,
    before,
  );
  assert.ok(await page.locator('audio').evaluate((a) => a.muted && a.paused));
}

async function missingPlate(page) {
  await open(page);
  await engage(page);
  await settle(page);
  const projects = scenes.find((s) => s.id === 'work');
  await page.route('**' + projects.image, (route) =>
    route.fulfill({ contentType: 'image/png', body: 'truncated' }),
  );
  await seek(page, projects.cue);
  await page.waitForSelector('canvas:not([data-ready])');
  await page
    .locator('picture img[src$="/work.webp"]')
    .evaluate((img) => img.decode());
  await button(page, projects.action).click();
  assert.equal(await page.locator('dialog a').count(), projects.links.length);
}

async function contextLoss(page) {
  await open(page);
  await engage(page);
  await settle(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector('canvas:not([data-ready])');
  await seek(page, 22.4);
  await page.waitForSelector('picture img[src$="/writing.webp"]');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await settle(page);
  await page.evaluate(() =>
    document
      .querySelector('canvas')
      .getContext('webgl2')
      .getExtension('WEBGL_lose_context')
      .loseContext(),
  );
  await page.waitForSelector('canvas:not([data-ready])');
  await seek(page, 27.1);
  await button(page, 'Get in touch').click();
  await page.locator('dialog a[href^="mailto:"]').waitFor();
}

async function staticLinks(page) {
  await page.goto(origin);
  assert.equal(await page.locator('main:visible').count(), 1);
  const links = await page
    .locator('a:visible')
    .evaluateAll((list) => list.map((link) => link.getAttribute('href')));
  for (const link of scenes.flatMap((s) => s.links))
    assert.ok(links.includes(link.href), link.href);
  const paths = new Set(
    links.filter((url) => url.startsWith('/')).map((url) => url.split('#')[0]),
  );
  for (const path of paths) {
    const response = await page.request.get(origin + path, {
      maxRedirects: 0,
      timeout: 90000,
    });
    assert.equal(response.status(), 200, path);
    await response.dispose();
  }
}

async function screening(page) {
  await open(page);
  await engage(page);
  await settle(page);
  await button(page, 'Play film').click();
  const result = await page.evaluate(async () => {
    const input = document.querySelector('input');
    const audio = document.querySelector('audio');
    const elapsed = performance.now();
    let time = 0,
      frames = 0,
      previous = 0,
      drift = 0;
    const chapters = new Set();
    while (time < Number(input.max) && performance.now() - elapsed < 90000) {
      await new Promise(requestAnimationFrame);
      time = input.valueAsNumber;
      if (time + 0.2 < previous) throw Error('Playback reversed at ' + time);
      if (audio.readyState >= 2 && !audio.seeking)
        drift = Math.max(drift, Math.abs(time - audio.currentTime));
      previous = time;
      chapters.add(document.querySelector('[data-chapter]').dataset.chapter);
      frames++;
    }
    return {
      chapters: [...chapters],
      time,
      frames,
      elapsed: Math.round(performance.now() - elapsed),
      drift,
    };
  });
  console.log(result);
  assert.ok(result.elapsed > 34500 && result.elapsed < 44000);
  assert.equal(result.time, runtime);
  assert.deepEqual(
    result.chapters,
    scenes.map((s) => s.id),
  );
  assert.ok(result.drift < 0.5, 'unexpected score drift');
  await page.waitForFunction(() => document.querySelector('audio').paused);
  await settle(page);
  await still(page);
}

try {
  await check(
    'scroll takeover, playback, mute, campus seeks and idle',
    desktop,
    transport,
  );
  await check('touch scroll, reverse and rotate', phone, touch);
  for (const [device, options] of [
    ['desktop', desktop],
    ['phone', phone],
  ]) {
    await check(
      device + ' chapters, links, keyboard and axe',
      { ...options, reducedMotion: 'reduce' },
      navigation,
    );
  }
  await check('missing WebGL and audio rejection', desktop, unavailable);
  await check('data saver', phone, dataSaver);
  await check('hidden on arrival and visible again', desktop, initiallyHidden);
  await check('video poster and late score failure', desktop, decoderFailure);
  await check('unreadable project texture', desktop, missingPlate);
  await check('reduced motion changes and context loss', desktop, contextLoss);
  await check(
    'JavaScript disabled and local destinations',
    { ...desktop, javaScriptEnabled: false },
    staticLinks,
  );
  if (process.argv.includes('--full'))
    await check('complete real-time screening', desktop, screening);
} finally {
  await browser.close();
}
