// The visual clock runs even if the phone rejects an audio request or the
// decoder stalls. Never seek a cold media element before it has metadata.
export function soundtrack(
  audio: HTMLAudioElement,
  path: string,
  signal: AbortSignal,
  unavailable: () => void,
) {
  audio.muted = true;
  let request = 0;
  let active = false;
  let aligned = false;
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
      // WebKit can deliver "playing" before AAC output starts. Seeking into
      // the first beat here can stall its decoder. For a normal startup let
      // the picture follow the audio clock as soon as it begins to advance.
      const opening = time < 0.4 && audio.currentTime < 0.4;
      if (!opening && Math.abs(audio.currentTime - time) > 0.085)
        audio.currentTime = time;
      lastTime = audio.currentTime;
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
    if (!aligned) align(time, now);
    else if (lastTime !== audio.currentTime) {
      lastAdvance = now;
      lastTime = audio.currentTime;
      if (Math.abs(time - lastTime) > 0.085) return lastTime;
    } else if (now - lastAdvance > 750) failed();
    return time;
  }

  return { play, pause, position };
}
