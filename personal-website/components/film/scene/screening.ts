import { TextureLoader, VideoFrameTexture, type WebGLRenderer } from 'three';
import { unit } from './camera.ts';

// Only the silent flyover is bound to the screen. The score has its own
// explicit, user-operated transport. Don't fetch a movie to show a poster.
export function screening(
  clip: HTMLVideoElement,
  src: string,
  poster: string,
  refresh: () => void,
  signal: AbortSignal,
  renderer: WebGLRenderer,
) {
  const still = new TextureLoader().load(poster, refresh);
  clip.muted = true;
  const frames = new VideoFrameTexture();
  let target = 0;
  let exposed = false;
  let running = false;
  let hasFrame = false;
  let fresh = false;
  let callback: number | undefined;

  function sync() {
    if (!exposed || !Number.isFinite(clip.duration) || clip.seeking) return;
    const next = target * Math.max(0, clip.duration - 0.045);
    if (Math.abs(clip.currentTime - next) > (running ? 0.15 : 0.036)) {
      clip.currentTime = next;
    }
    if (running && clip.paused && target < 1) {
      void clip.play().catch(() => {
        /* A paused decoder can still seek. */
      });
    }
  }
  function decoded() {
    fresh = true;
    refresh();
  }
  function presented() {
    decoded();
    callback = clip.requestVideoFrameCallback(presented);
  }
  if (typeof clip.requestVideoFrameCallback === 'function')
    callback = clip.requestVideoFrameCallback(presented);
  clip.addEventListener('loadeddata', decoded, { signal });
  clip.addEventListener('seeked', decoded, { signal });
  signal.addEventListener('abort', () => {
    if (callback !== undefined) clip.cancelVideoFrameCallback(callback);
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    still.dispose();
    frames.dispose();
  });
  return (seconds: number, playing: boolean) => {
    const intro = seconds < 6.5;
    exposed =
      ((intro && seconds > 0.03) || (seconds >= 47.5 && seconds < 60)) &&
      !document.hidden;
    target = unit(intro ? seconds / 7.8 : (seconds - 49.3) / 7.8);
    running = exposed && playing && target > 0 && target < 1;
    if (exposed && !clip.hasAttribute('src')) {
      clip.preload = 'auto';
      clip.src = src;
    }
    if (!running && !clip.paused) clip.pause();
    // Upload synchronously before the next seek. Firefox can discard the
    // decoder's pixels as soon as currentTime changes. Holding the previous
    // texture across that gap also keeps a fast reverse scrub flicker-free.
    if (
      exposed &&
      (fresh || callback === undefined) &&
      !clip.error &&
      !clip.seeking &&
      clip.readyState >= clip.HAVE_CURRENT_DATA &&
      clip.videoWidth > 0
    ) {
      frames.setFrame(clip);
      renderer.initTexture(frames);
      hasFrame = true;
      fresh = false;
    }
    sync();

    return exposed && hasFrame && !clip.error ? frames : still;
  };
}
