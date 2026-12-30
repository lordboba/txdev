// The visual clock runs even if the phone rejects an audio request or the
// decoder stalls. Never seek a cold media element before it has metadata.
export function soundtrack(
  audio: HTMLAudioElement,
  path: string,
  signal: AbortSignal,
  unavailable: () => void,
) {
  audio.muted = true;
  const startupTolerance = 0.4;
  let request = 0;
  let active = false;
  let aligned = false;
  let starting = false;
  let lastTime = 0;
  let lastAdvance = 0;

  function pause() {
    request++;
    active = false;
    audio.pause();
  }

  function failed() {
    if (!active || signal.aborted) return;
    audio.muted = true;
    pause();
    audio.removeAttribute('src');
    audio.load();
    unavailable();
  }

  audio.addEventListener('error', failed, { signal });
  signal.addEventListener('abort', pause, { once: true });

  function align(time: number, now: number) {
    if (aligned || audio.readyState < audio.HAVE_METADATA) return;
    try {
      // WebKit can deliver "playing" before AAC output starts. Keep the
      // first beat intact and follow the clock once it starts advancing.
      const current = audio.currentTime;
      const opening = time < startupTolerance && current < startupTolerance;
      const seek = !opening && Math.abs(current - time) > 0.085;
      if (seek) audio.currentTime = time;
      lastTime = seek ? time : current;
      lastAdvance = now;
      aligned = true;
    } catch {
      failed();
    }
  }

  async function play(time: number) {
    const start = performance.now();
    const token = ++request;
    active = true;
    aligned = false;
    starting = true;
    lastAdvance = start;
    try {
      if (!audio.hasAttribute('src')) audio.src = path;
      if (audio.readyState >= audio.HAVE_METADATA) audio.currentTime = time;
      // The play call itself stays synchronous with the visitor's tap.
      await audio.play();
      if (token !== request || signal.aborted) return;
      const now = performance.now();
      align(time + (now - start) / 1000, now);
    } catch {
      if (token === request) failed();
    }
  }

  function position(time: number, now: number) {
    if (!active) return time;
    if (audio.paused || audio.seeking || audio.readyState < 2) {
      // Slow metadata or buffering cannot freeze the picture. Re-align on
      // recovery, and allow a new gesture if playback never resolves.
      if (!audio.seeking) aligned = false;
      if (now - lastAdvance > 6000) failed();
      return time;
    }
    if (!aligned) {
      align(time, now);
      return time;
    }
    // A completed seek can be rounded to a different timestamp. Wait for
    // one AAC frame of forward movement before treating it as playback.
    const current = audio.currentTime;
    if (current - lastTime > (starting ? 0.025 : 0)) {
      lastAdvance = now;
      lastTime = current;
      // An output device can take longer to wake than to decode the file.
      // Catch up once on first output, without rewinding the running picture.
      const lateStart = starting && time - lastTime > startupTolerance;
      starting = false;
      if (lateStart) {
        aligned = false;
        align(time, now);
        return time;
      }
      if (Math.abs(time - lastTime) > 0.085) return lastTime;
    } else if (now - lastAdvance > (starting ? 3000 : 750)) failed();
    return time;
  }

  return { play, pause, position };
}
