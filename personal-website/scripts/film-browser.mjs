// Shared by the browser checks and the stills printer. No production hooks.
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

export const origin = process.env.FILM_ORIGIN ?? 'http://localhost:3000';

export function launch() {
  const system =
    process.env.CHROME_PATH ??
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  return chromium.launch({
    executablePath: system,
    args: ['--enable-unsafe-swiftshader'],
  });
}

export async function observe(page) {
  const issues = [];
  page.on('pageerror', (error) => issues.push(error.message));
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' ||
      /GL_INVALID|GL_OUT_OF_MEMORY|Shader Error/i.test(msg.text())
    )
      issues.push(msg.text());
  });
  await page.addInitScript(() => {
    window.draws = 0;
    window.lastDraw = 0;
    // A feature probe can wake the GPU without issuing a single draw.
    window.glRequests = 0;
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      if (name === 'webgl' || name === 'webgl2') window.glRequests++;
      return getContext.call(this, name, ...args);
    };
    const gl = window.WebGL2RenderingContext?.prototype;
    if (gl) {
      const draw = gl.drawElements;
      gl.drawElements = function (...args) {
        window.draws++;
        window.lastDraw = performance.now();
        return draw.apply(this, args);
      };
    }
    Object.defineProperty(window, 'flyover', {
      get: () => document.querySelector('[data-film] video'),
    });
  });
  return issues;
}

export async function seek(page, time) {
  // Use the public range's native input event, also on touch viewports.
  await page.locator('[data-film] input[type=range]').evaluate((input, t) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    ).set.call(input, String(t));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, time);
}

// The idle cover is a static print. Wake its renderer with one step of the
// real timeline, avoiding any pointer movement that might bias the camera.
export async function engage(page) {
  await page.waitForSelector('[data-film] input[aria-valuetext]');
  await seek(page, 0.01);
  await page.waitForSelector('canvas[data-ready]');
  await seek(page, 0);
  await settle(page);
}

export async function settle(page) {
  await page.waitForSelector('canvas[data-ready]');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
  // Include any pending image uploads and the resolution restore on pause.
  await page.waitForFunction(
    () =>
      window.draws > 0 &&
      performance.now() - window.lastDraw > 280 &&
      !window.flyover?.seeking,
  );
}
