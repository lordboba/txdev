// Run against a local server. Use --full for both real-time screenings,
// --webkit for the iPhone touch suite. No external link is followed.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createRequire } from 'node:module';
import { devices, webkit } from 'playwright';
import { extended, scorePath } from '../content/cuts.ts';
import { composeFilm, runtime } from '../content/film.ts';
import { openingStill, takes } from '../content/photos.ts';
import { versions, pageSize } from '../content/siteVersions.ts';
import { contactLinks } from '../lib/siteData.ts';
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
const cue = (id) => scenes.find((scene) => scene.id === id).cue;
const score = scorePath(runtime);
const isAudio = (url) => /\.(mp3|m4a)$/i.test(url);
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const iphone = process.argv.includes('--webkit');
const browser = iphone
  ? await webkit.launch({ executablePath: webkit.executablePath() })
  : await launch();
const phone = iphone
  ? devices['iPhone 13']
  : {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    };
const desktop = { viewport: { width: 1440, height: 900 } };
console.log(
  browser.browserType().name(),
  browser.version(),
  iphone ? 'iPhone 13 emulation' : 'desktop and mobile',
);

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

const button = (page, name) =>
  (name === 'Play' || name === 'Pause'
    ? page.getByRole('group', { name: 'Film controls' })
    : page
  ).getByRole('button', { name, exact: true });
const startButton = (page) =>
  page
    .locator('[data-film] section')
    .getByRole('button', { name: 'Play', exact: true });
const position = (p) =>
  p.getByRole('slider').evaluate((input) => input.valueAsNumber);
async function open(page, suffix = '') {
  const response = await page.goto(origin + '/' + suffix, {
    waitUntil: 'domcontentloaded',
  });
  assert.equal(response.status(), 200, response.url());
  await page.waitForSelector('[data-film] input[aria-valuetext]');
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

async function mobilePlay(page, requests) {
  const pause = async () => {
    // The controls disappear during playback. Tap the visible picture
    // even if the decoder or compositor took longer than the idle delay.
    await page.touchscreen.tap(200, 300);
    await button(page, 'Play').waitFor();
    assert.ok(await page.locator('audio').evaluate((a) => a.paused));
  };
  const resume = async () => {
    const start = await position(page);
    await button(page, 'Play').tap();
    await page.waitForFunction((t) => {
      const audio = document.querySelector('audio');
      const picture = document.querySelector('input').valueAsNumber;
      return (
        !audio.muted &&
        !audio.paused &&
        audio.currentTime > t + 0.25 &&
        Math.abs(audio.currentTime - picture) < 0.5
      );
    }, start);
  };
  await page.addInitScript(() => {
    // Emulate an older WebView and a media element that refuses all seeks
    // before metadata. Keep the actual audio device and browser decoder.
    delete Array.prototype.findLastIndex;
    delete Array.prototype.findLast;
    const clock = Object.getOwnPropertyDescriptor(
      HTMLMediaElement.prototype,
      'currentTime',
    );
    Object.defineProperty(HTMLAudioElement.prototype, 'currentTime', {
      get: clock.get,
      set(t) {
        if (!this.readyState) throw new DOMException('No metadata yet');
        clock.set.call(this, t);
      },
    });
  });
  await open(page);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.ok(!requests.some((url) => url.startsWith('/journey/')));
  await startButton(page).tap();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 0.4,
  );
  await page.waitForSelector('canvas[data-ready]');
  await page.waitForSelector('[data-live][data-playing][data-idle]');
  assert.ok(!requests.some(isAudio));
  assert.ok(await page.locator('audio').evaluate((a) => a.paused && a.muted));
  await pause();
  await settle(page);
  await still(page);

  await button(page, 'Sound off').tap();
  assert.ok(!requests.includes(score));
  await resume();
  assert.ok(requests.includes(score));
  await pause();
  await resume();
  await pause();
  await button(page, 'Sound on').tap();
  const silentAt = await position(page);
  await button(page, 'Play').tap();
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber > t + 0.2,
    silentAt,
  );
  assert.ok(await page.locator('audio').evaluate((a) => a.muted && a.paused));
  await pause();
}

async function mobileArmed(page, requests) {
  await open(page);
  await button(page, 'Sound off').tap();
  assert.ok(!requests.includes(score));
  await startButton(page).tap();
  await page.waitForFunction(() => {
    const audio = document.querySelector('audio');
    return !audio.muted && !audio.paused && audio.currentTime > 0.25;
  });
  await button(page, 'Sound on').tap();
  const silentAt = await position(page);
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber > t + 0.2,
    silentAt,
  );
  assert.ok(await page.locator('audio').evaluate((a) => a.muted && a.paused));
  await button(page, 'Pause').tap();
  assert.equal(await page.evaluate(() => window.glRequests), 0);
}

async function stationaryPhoto(page, time) {
  await seek(page, time);
  const photo = openingStill(time);
  const frame = page.locator('picture img[src="' + photo.src + '"]');
  await frame.evaluate((image) => image.decode());
  assert.equal(
    await frame.evaluate((image) => new URL(image.currentSrc).pathname),
    photo.src,
  );
}

async function coldStart(page, requests) {
  await open(page);
  // Hold the lazy renderer and one of the X's inserts independently.
  // The visitor must see a print even before JavaScript for WebGL arrives.
  const insert = scenes[0].inserts.find((src) => src.startsWith('/projects/'));
  const chunk = Promise.withResolvers();
  const plate = Promise.withResolvers();
  const delay = (gate) => async (route) => {
    await gate.promise;
    await route.continue();
  };
  await page.route((url) => url.pathname.endsWith('.js'), delay(chunk));
  await page.route('**' + insert, delay(plate));
  try {
    await stationaryPhoto(page, 1);
    assert.equal(await page.evaluate(() => window.glRequests), 0);
    chunk.resolve();
    await settle(page);
    assert.ok(requests.includes(insert));
    assert.equal(await page.locator('[data-live]').count(), 1);
  } finally {
    chunk.resolve();
    plate.resolve();
  }
  await seek(page, 0);
  await settle(page);
  assert.equal(await position(page), 0);
}

async function corruptStill(page) {
  const photo = openingStill(1).src;
  await page.route('**' + photo, (route) =>
    route.fulfill({ contentType: 'image/webp', body: 'truncated' }),
  );
  await open(page);
  await Promise.all([page.waitForResponse('**' + photo), seek(page, 1)]);
  const poster = page.locator('picture img[src$="/home.webp"]');
  await poster.evaluate((img) => img.decode());
  await startButton(page).waitFor();
  assert.equal(await position(page), 1);
  await stationaryPhoto(page, 5);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
}

async function mobileFailure(page, variant) {
  await page.addInitScript((mode) => {
    if (mode === 'blocked') {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        if (kind === 'webgl2') {
          window.glBlocked = true;
          return null;
        }
        return get.call(this, kind, ...args);
      };
      HTMLAudioElement.prototype.play = () => {
        throw new DOMException('Output unavailable', 'NotAllowedError');
      };
    } else if (mode === 'stalled') {
      Object.defineProperty(HTMLAudioElement.prototype, 'currentTime', {
        get: () => 0,
        set() {},
      });
      // iOS WebKit can report the last tap as a mouse move each time
      // playback advances scrollY. Reproduce that even in Chromium.
      let point;
      window.addEventListener('pointerdown', ({ clientX, clientY }) => {
        point = { clientX, clientY, pointerType: 'mouse', bubbles: true };
      });
      window.addEventListener('scroll', () => {
        if (point)
          document
            .querySelector('[data-playing]')
            ?.dispatchEvent(new PointerEvent('pointermove', point));
      });
    } else {
      HTMLAudioElement.prototype.play = () => new Promise(() => {});
    }
  }, variant);
  await open(page);
  await button(page, 'Sound off').tap();
  await startButton(page).tap();
  await page.getByRole('status').waitFor();
  if (variant === 'blocked') await page.waitForFunction(() => window.glBlocked);
  await page.waitForSelector('[data-playing][data-idle]');
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 1.25,
  );
  assert.ok(await page.locator('audio').evaluate((a) => a.muted && a.paused));
  assert.equal(
    await page
      .getByRole('group', { name: 'Film controls' })
      .evaluate((el) => getComputedStyle(el).opacity),
    '1',
  );
  await button(page, 'Pause').tap();
  await still(page);
  await stationaryPhoto(page, 1);
  await stationaryPhoto(page, 5);
  await button(page, 'Play').tap();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 5.3,
  );
  await button(page, 'Pause').tap();
  if (variant !== 'blocked')
    assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.equal(await page.evaluate(() => window.draws), 0);
}

async function sketch(page, requests) {
  await open(page);
  await engage(page);
  const pixels = async (time) => {
    await seek(page, time);
    await settle(page);
    const { width, height } = page.viewportSize();
    const bytes = await page.screenshot({
      clip: {
        x: Math.round(width * 0.15),
        y: Math.round(height * 0.25),
        width: Math.round(width * 0.7),
        height: Math.round(height * 0.5),
      },
    });
    return sharp(bytes).resize(128).removeAlpha().raw().toBuffer();
  };
  // Compare the drawing with its developed photo, then evict all prints,
  // seek back, and require exactly the same hatch lines in reverse.
  const first = takes.findIndex((take) => take.effect === 'sketch');
  const at = (i, phase) => {
    const span = (takes[i + 1]?.start ?? 14.08) - takes[i].start;
    return takes[i].start + phase * span;
  };
  const ink = await pixels(at(first, 0.29));
  const photo = await pixels(at(first, 0.95));
  const difference = ink.reduce((sum, n, i) => sum + Math.abs(n - photo[i]), 0);
  assert.ok(difference / ink.length > 30, 'pencil reveal missing');
  for (let i = 0; i < takes.length; i++) {
    if (i === first) continue;
    await seek(page, at(i, 0.55));
    await settle(page);
  }
  await seek(page, cue('work'));
  await settle(page);
  for (const take of takes) {
    for (const panel of take.panels)
      assert.ok(requests.includes(panel.src), panel.src);
  }
  assert.ok(
    ink.equals(await pixels(at(first, 0.29))),
    'reverse seek changed the drawing',
  );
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
  const clickControl = async (name) => {
    // Locate the control first. Waiting for two layout frames after waking
    // the bar can outlast the entire idle timer on a software renderer.
    // A real pointer still has to hit the button for the assertions below.
    const rect = await button(page, name).boundingBox();
    assert.ok(rect);
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    await page.mouse.move(x - 8, y);
    await page.mouse.click(x, y);
  };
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
        window.uploadedVideoTime = source.currentTime;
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
  await still(page);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.ok(!requests.some((url) => url.startsWith('/journey/')));
  await engage(page);
  assert.equal(await page.evaluate(() => window.glRequests), 1);
  assert.equal(await position(page), 0);
  await still(page);
  assert.ok(!requests.some((url) => url.endsWith('.mp4') || isAudio(url)));
  assert.equal(
    await page
      .locator('audio')
      .evaluate((a) => a.muted && a.paused && !a.currentSrc),
    true,
  );
  await page.keyboard.press('Space');
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 0.45,
  );
  assert.equal(await page.evaluate(() => window.flyover.muted), true);
  assert.ok(!requests.some(isAudio));
  await clickControl('Pause');
  await settle(page);
  await still(page);
  await button(page, 'Sound off').click();
  assert.ok(!requests.includes(score), 'arming sound should not load media');
  const start = await position(page);
  await button(page, 'Play').click();
  await page.waitForFunction((t) => {
    const score = document.querySelector('audio');
    return !score.muted && !score.paused && score.currentTime > t + 0.4;
  }, start);
  assert.ok(requests.includes(score));
  assert.ok(
    await page.evaluate(
      () =>
        Math.abs(
          document.querySelector('audio').currentTime -
            document.querySelector('input').valueAsNumber,
        ) < 0.5,
    ),
  );
  await clickControl('Sound on');
  assert.equal(
    await page.locator('audio').evaluate((a) => a.muted && a.paused),
    true,
  );
  await clickControl('Sound off');
  await page.waitForFunction(() => !document.querySelector('audio').paused);
  await clickControl('Chapters');
  assert.equal(await page.locator('audio').evaluate((a) => a.paused), true);
  await page.keyboard.press('Escape');
  assert.equal(
    await button(page, 'Chapters').evaluate(
      (el) => el === document.activeElement,
    ),
    true,
  );
  const posts = cue('posts');
  await seek(page, posts);
  // The media clock jumps before decode. Wait for the frame at that
  // position to reach WebGL and the compositor before measuring idle.
  await page.waitForFunction(
    () =>
      Math.abs(window.flyover.currentTime - 3.7) < 0.1 &&
      Math.abs(window.uploadedVideoTime - 3.7) < 0.1,
  );
  await settle(page);
  await verifyCampus(page);
  assert.ok(await page.evaluate(() => window.videoUploads > 0));
  await settle(page);
  await still(page);
  for (const offset of [0.85, -0.2, 0.56, -0.4]) {
    await seek(page, posts + offset);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await seek(page, posts - 0.68);
  await page.waitForFunction(
    () => Math.abs(window.flyover.currentTime - 1.7) < 0.1,
  );
  await button(page, 'Play').click();
  await page.waitForFunction(
    (t) =>
      document.querySelector('audio').currentTime > t - 0.45 &&
      !window.flyover.paused &&
      window.flyover.muted,
    posts,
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
  await seek(page, runtime - 0.55);
  await button(page, 'Play').click();
  await page.waitForFunction(
    (end) => document.querySelector('input').valueAsNumber === end,
    runtime,
  );
  await button(page, 'Play').waitFor();
  await button(page, 'Sound on').click();
  await button(page, 'Play').click();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber < 2,
  );
  await page.mouse.wheel(0, 830);
  await button(page, 'Play').waitFor();
  await page.waitForFunction(
    () => document.querySelector('input').valueAsNumber > 2,
  );
  const offset = await page.evaluate(() => scrollY);
  assert.ok(offset >= 800);
  await page.mouse.wheel(0, -Math.ceil(offset));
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
  assert.equal(
    await page.locator('header h1 img').getAttribute('src'),
    '/favicon.png',
  );
  assert.equal(await page.locator('dialog img').count(), 0);
  assert.match(
    await page
      .getByRole('link', { name: 'Journey', exact: true })
      .getAttribute('href'),
    /^\/(journey|photos)$/,
  );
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
  const selected = dialog.getByRole('tab', { selected: true });
  assert.equal(await selected.innerText(), 'Chapters');
  assert.equal(await dialog.locator('nav img').count(), scenes.length);
  assert.equal(await dialog.locator('nav [aria-current]').count(), 1);
  await page.keyboard.press('ArrowRight');
  assert.equal(await selected.innerText(), 'Versions');
  const next = button(dialog, 'Next versions');
  const previous = button(dialog, 'Previous versions');
  assert.ok(await previous.isDisabled());
  for (let offset = 0; offset < versions.length; offset += pageSize) {
    if (offset) await next.click();
    const choices = dialog.getByRole('list').getByRole('link');
    assert.deepEqual(
      await choices.evaluateAll((els) =>
        els.map((el) => el.getAttribute('href')),
      ),
      versions
        .slice(offset, offset + pageSize)
        .map((item) => item.href ?? item.preview),
    );
    await audit(page);
  }
  assert.ok(await next.isDisabled());
  await previous.click();
  assert.ok(await next.isEnabled());
  await selected.focus();
  await page.keyboard.press('End');
  assert.equal(await selected.innerText(), 'Links');
  for (const { href } of contactLinks)
    assert.equal(await dialog.locator('a[href="' + href + '"]').count(), 1);
  assert.equal(await dialog.locator('a[href*="/status/"]').count(), 3);
  await audit(page);
  await page.keyboard.press('Home');
  assert.equal(await selected.innerText(), 'Chapters');
  for (const [i, scene] of scenes.entries()) {
    if (i) await button(page, 'Chapters').click();
    const menu = dialog.getByRole('navigation');
    await menu.getByRole('button').nth(i).click();
    await chapter(page, scene.id);
    assert.equal(new URL(page.url()).hash, '#' + scene.id);
    assert.equal(await position(page), scene.cue);
    const caption = page.locator('[data-film] section');
    assert.equal(await caption.locator('p').count(), scene.bio ? 1 : 0);
    if (scene.bio) {
      assert.equal(await caption.locator('p').textContent(), scene.bio);
      assert.equal(await caption.locator('h2').textContent(), scene.title);
    }
    if (!i) {
      assert.equal(await page.title(), 'Tyler Xiao');
      assert.equal(
        (await caption.innerText()).trim().replace(/\s+/g, ' '),
        'Tyler Xiao Play',
      );
      continue;
    }
    if (scene.id === 'posts')
      assert.equal(await caption.locator('h2').innerText(), 'UCLA Simulator');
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
  await button(page, 'Links').click();
  assert.equal(await selected.innerText(), 'Links');
  await button(dialog, 'Close').click();
  await button(page, 'Tyler Xiao · Back to the beginning').click();
  await chapter(page, 'home');
  assert.equal(await position(page), 0);
  await seek(page, cue('work'));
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
  await button(page, 'Play').tap();
  await button(page, 'Pause').waitFor();
  await swipe(670, -1);
  await button(page, 'Play').waitFor();
  await page.waitForFunction(() => scrollY > 250);
  await settle(page);
  const t = await position(page);
  assert.ok(t > 1);
  await swipe(154, 1);
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber < t - 1,
    t,
  );
  await seek(page, cue('posts'));
  await page.waitForFunction(
    () => window.flyover.currentTime > 3.6 && window.flyover.readyState >= 2,
  );
  await settle(page);
  await verifyCampus(page);
  await button(page, 'Chapters').tap();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Finale/ })
    .tap();
  await settle(page);
  assert.equal(await position(page), cue('contact'));
  await page.setViewportSize({ width: 844, height: 390 });
  await settle(page);
  assert.ok(Math.abs((await position(page)) - cue('contact')) < 0.05);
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
  await button(page, 'Sound off').click();
  await button(page, 'Play').click();
  await page
    .getByRole('status')
    .filter({ hasText: 'continues silently' })
    .waitFor();
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber > t + 0.25,
    cue('work'),
  );
  await button(page, 'Pause').click();
  await page.evaluate(() => (location.hash = 'posts'));
  await chapter(page, 'posts');
  await page.locator('picture img').evaluate((img) => img.decode());
  assert.ok(requests.includes('/film/frames/posts.webp'));
  assert.ok(!requests.includes('/film/campus.mp4'));
  await button(
    page,
    scenes.find((scene) => scene.id === 'posts').action,
  ).click();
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
  await button(page, 'Play').click();
  await page.waitForFunction(
    (t) => document.querySelector('input').valueAsNumber > t + 0.3,
    cue('posts'),
  );
  await button(page, 'Pause').click();
  await seek(page, 1);
  await page
    .locator('picture img[src$="/home.webp"]')
    .evaluate((img) => img.decode());
  assert.equal(await page.evaluate(() => window.draws), 0);
  assert.equal(await page.evaluate(() => window.glRequests), 0);
  assert.ok(
    !requests.some(
      (s) => s.endsWith('.mp4') || isAudio(s) || s.startsWith('/journey/'),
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
    '**' + score,
    async (route) => {
      await page.waitForFunction(
        (t) => document.querySelector('input').valueAsNumber >= t + 1,
        cue('posts'),
      );
      await route.continue();
    },
    { times: 1 },
  );
  await button(page, 'Sound off').click();
  await button(page, 'Play').click();
  const drift = await page.evaluate(async (t) => {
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
        if (audio.currentTime > t + 1.7) return maxDrift;
      }
      last = now;
    }
    throw Error('The late score did not start');
  }, cue('posts'));
  assert.ok(drift < 0.5);
  await page
    .locator('audio')
    .evaluate((a) => a.dispatchEvent(new Event('error')));
  await button(page, 'Sound off').waitFor();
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
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector('canvas:not([data-ready])');
  await seek(page, cue('writing'));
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
  await seek(page, cue('contact'));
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
  for (const path of ['/photos', '/journey', '/journey/play', '/bench'])
    paths.add(path);
  for (const path of paths) {
    const response = await page.request.get(origin + path, {
      maxRedirects: 0,
      timeout: 90000,
    });
    assert.equal(response.status(), 200, path);
    await response.dispose();
  }
}

async function screening(page, requests, duration = runtime) {
  await open(page, duration === extended ? 'extended' : '');
  await engage(page);
  await button(page, 'Sound off').click();
  await startButton(page).click();
  const result = await page.evaluate(async (end) => {
    const input = document.querySelector('input');
    const audio = document.querySelector('audio');
    const elapsed = performance.now();
    let time = 0,
      frames = 0,
      previous = 0,
      drift = 0;
    const chapters = new Set();
    while (time < end && performance.now() - elapsed < end * 1000 + 15000) {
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
  }, duration);
  console.log(result);
  assert.deepEqual(
    [...new Set(requests.filter(isAudio))],
    [scorePath(duration)],
  );
  assert.ok(
    result.elapsed > duration * 1000 - 1500 &&
      result.elapsed < duration * 1000 + 9000,
  );
  assert.equal(result.time, duration);
  assert.deepEqual(
    result.chapters,
    scenes.map((s) => s.id),
  );
  assert.ok(result.drift < 0.5, 'unexpected score drift');
  await page.waitForFunction(() => document.querySelector('audio').paused);
  await settle(page);
  await still(page);
}

async function desktopAndTouch() {
  await check('still before WebGL, drawing before X insert', phone, coldStart);
  await check(
    'corrupt still restores cover until next photograph',
    { ...phone, reducedMotion: 'reduce' },
    corruptStill,
  );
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
    for (const duration of [runtime, extended]) {
      await check(
        'complete ' + duration + 's real-time screening',
        desktop,
        (page, requests) => screening(page, requests, duration),
      );
    }
}

try {
  await check(
    'cold mobile tap, touch pause, resume and mute',
    phone,
    mobilePlay,
  );
  await check(
    'mobile sound before Play and mute during reduced-motion playback',
    { ...phone, reducedMotion: 'reduce' },
    mobileArmed,
  );
  for (const failure of ['stalled', 'blocked', 'pending']) {
    await check(
      'mobile recovery with ' + failure + ' playback',
      {
        ...phone,
        reducedMotion: failure === 'blocked' ? 'no-preference' : 'reduce',
      },
      (page) => mobileFailure(page, failure),
    );
  }
  await check(
    'pencil to photo, all panels and reverse after eviction',
    iphone ? phone : desktop,
    sketch,
  );
  if (!iphone) await desktopAndTouch();
} finally {
  await browser.close();
}
