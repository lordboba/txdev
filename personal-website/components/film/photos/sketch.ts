import { revealSeconds } from '../scene/pencil';
import type { develop } from './develop';

export type Status = 'paused' | 'playing' | 'unavailable';

// One renderer per visit. Decode, resize and texture upload are off the
// critical path. A delayed module load must never animate a stale image.
export function sketch(
  canvas: HTMLCanvasElement,
  slider: HTMLInputElement,
  publish: (status: Status) => void,
) {
  let printer: ReturnType<typeof develop> = null;
  let photo: HTMLImageElement | null = null;
  let frame = 0;
  let request = 0;
  let amount = 1;
  let disposed = false;

  function stop() {
    ++request;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function position(k: number) {
    amount = k;
    const value = Math.round(k * 100);
    slider.value = String(value);
    slider.style.setProperty('--amount', value + '%');
    slider.setAttribute(
      'aria-valuetext',
      value === 0 ? 'Sketch' : value === 100 ? 'Photo' : value + '% color',
    );
  }

  function pause() {
    stop();
    publish('paused');
  }

  function reset() {
    pause();
    position(1);
    photo = null;
    delete canvas.dataset.ready;
  }

  function fail() {
    reset();
    printer?.dispose();
    printer = null;
    publish('unavailable');
  }

  function draw() {
    if (!photo || !printer) return false;
    try {
      printer.draw(photo, amount);
      return true;
    } catch {
      fail();
      return false;
    }
  }

  async function show(img: HTMLImageElement, start: number, playing: boolean) {
    stop();
    const id = request;
    position(start);
    publish(playing ? 'playing' : 'paused');
    try {
      if (!printer) {
        const { develop } = await import('./develop');
        if (disposed || request !== id) return;
        printer = develop(canvas);
        if (!printer) return fail();
      }
      if (!img.naturalWidth) await img.decode();
      if (disposed || request !== id) return;
      photo = img;
      if (!draw() || !playing) return;
      const origin = performance.now() - start * revealSeconds * 1000;
      function advance(now: number) {
        if (disposed || request !== id) return;
        position(
          Math.max(start, Math.min(1, (now - origin) / (1000 * revealSeconds))),
        );
        if (amount === 1) reset();
        else if (draw()) frame = requestAnimationFrame(advance);
      }
      frame = requestAnimationFrame(advance);
    } catch {
      if (!disposed && id === request) fail();
    }
  }

  function visibility() {
    if (document.hidden && amount < 1) pause();
  }
  document.addEventListener('visibilitychange', visibility);
  canvas.addEventListener('webglcontextlost', fail);

  return {
    reset,
    pause,
    play: (img: HTMLImageElement) => show(img, amount === 1 ? 0 : amount, true),
    seek: (img: HTMLImageElement, value: number) =>
      value === 1 ? reset() : show(img, value, false),
    dispose() {
      disposed = true;
      stop();
      document.removeEventListener('visibilitychange', visibility);
      canvas.removeEventListener('webglcontextlost', fail);
      printer?.dispose();
    },
  };
}
