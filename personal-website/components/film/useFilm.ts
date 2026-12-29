'use client';

import { openingStill } from '@/content/photos';
import { atMark, montageTime, scorePath, type Duration } from '@/content/cuts';
import { cueIndex } from './cueIndex.ts';
import { soundtrack } from './score';
import { useCallback, useRef, useState } from 'react';
import type { Scene } from '@/content/film';
import type { createRenderer } from './scene/render';

export const pad = (n: number) => String(n).padStart(2, '0');
export const stamp = (t: number) =>
  pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60));

type Status = {
  active: number;
  playing: boolean;
  sound: boolean;
  unavailable: boolean;
  live: boolean;
  still: ReturnType<typeof openingStill>;
};
const initial: Status = {
  active: 0,
  playing: false,
  sound: false,
  unavailable: false,
  live: false,
  still: null,
};

// React owns the controls and the currently readable chapter. Its callback
// ref owns this one transport for exactly as long as the stage is mounted.
function mount(
  root: HTMLElement,
  scenes: Scene[],
  duration: Duration,
  publish: (status: Status) => void,
) {
  const life = new AbortController();
  const { signal } = life;
  const options = { signal, passive: true };
  const canvas = root.querySelector('canvas')!;
  const clip = root.querySelector('video')!;
  const score = root.querySelector('audio')!;
  const counter = root.querySelector('time')!;
  const range = root.querySelector('input')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer: ReturnType<typeof createRenderer>;
  let status = { ...initial };
  let time = 0;
  let lastSecond = -1;
  let lastScroll = 0;
  let maxScroll = 0;
  let frame = 0;
  let coast = 0;
  let scrollTime = 0;
  let lastMotion = 0;
  let epoch = 0;
  let engaged = false;
  let useStills = false;
  const unavailableStills = new Set<string>();
  let idle = 0;
  function engage() {
    if (engaged) return;
    engaged = true;
    void chooseRenderer();
  }
  function wake() {
    clearTimeout(idle);
    root.removeAttribute('data-idle');
    if (status.playing)
      idle = window.setTimeout(() => root.setAttribute('data-idle', ''), 1650);
  }
  // WebKit can synthesize mouse moves at the last tap position on every
  // scrollTo. Only an actual move or a fresh press should wake the controls.
  let pointerX = NaN;
  let pointerY = NaN;
  function onPointer({ type, clientX, clientY }: PointerEvent) {
    if (type === 'pointermove' && clientX === pointerX && clientY === pointerY)
      return;
    pointerX = clientX;
    pointerY = clientY;
    wake();
  }
  function fallbackStill() {
    const still = useStills && openingStill(montageTime(time, duration));
    return still && !unavailableStills.has(still.src) ? still : null;
  }
  root.querySelector('picture img')!.addEventListener(
    'error',
    () => {
      if (!status.still) return;
      unavailableStills.add(status.still.src);
      change({ still: null });
    },
    options,
  );
  const creditsStart = atMark(62.3, duration);
  const music = soundtrack(score, scorePath(duration), signal, () =>
    change({ sound: false, unavailable: true }),
  );

  function change(values: Partial<Status>) {
    status = { ...status, ...values };
    updateTitles();
    publish(status);
  }

  // During the return flight, open up the left of the image and let the
  // casting read alone. A paused chapter always has fully legible copy.
  function updateTitles() {
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const { active, live, playing } = status;
    const finale = scenes[scenes.length - 1].start;
    const reveal = live ? clamp((time - finale) / 1.4) : Number(time >= finale);
    const credits = live ? clamp((time - creditsStart) / 1.4) : 1;
    const photoTime = montageTime(time, duration);
    root.toggleAttribute(
      'data-cut',
      Boolean(status.still) ||
        (live && photoTime >= 0.14 && time < scenes[1].start),
    );
    root.style.setProperty('--reveal', String(reveal));
    root.style.setProperty('--credits', String(credits));
    root.toggleAttribute('data-unveiling', time >= finale && credits === 0);
    const before = active === 0 ? 1 : time - scenes[active].start;
    const after = (scenes[active + 1]?.start ?? duration) - time;
    const opacity = live && playing ? clamp(Math.min(before, after) / 0.36) : 1;
    root.style.setProperty('--caption', String(opacity));
  }

  async function chooseRenderer() {
    renderer?.dispose();
    renderer = undefined;
    const { saveData } =
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection ?? {};
    if (!engaged || document.hidden) return;
    function fallback() {
      useStills = !saveData;
      change({ live: false, still: fallbackStill() });
    }
    if (motion.matches || saveData) return fallback();
    // A tap can precede the GPU and chunk download by several seconds.
    // Keep showing photographs on the same clock until a live frame exists.
    useStills = true;
    try {
      const { createRenderer } = await import('./scene/render');
      if (signal.aborted || motion.matches || renderer || document.hidden)
        return;
      renderer = createRenderer(canvas, clip, scenes, duration, (live) => {
        if (signal.aborted) return;
        if (!live) return fallback();
        useStills = false;
        change({ live: true, still: null });
      });
      if (!renderer) return fallback();
      renderer.update(time, status.playing);
    } catch {
      // An unavailable GPU or a missing lazy chunk leaves the DOM edit intact.
      delete canvas.dataset.ready;
      if (!signal.aborted) fallback();
    }
  }

  function draw(t: number, writeScroll = false, now?: number) {
    time = Math.max(0, Math.min(duration, t));
    if (time > 0) engage();
    if (writeScroll) {
      const top = (time / duration) * maxScroll;
      window.scrollTo(0, top);
      lastScroll = window.scrollY;
    }
    const active = cueIndex(scenes, (scene) => time >= scene.start);
    const still = fallbackStill();
    const changed = active !== status.active;
    if (changed || still !== status.still) {
      change({ active, still });
      if (changed && scenes.some((s) => '#' + s.id === location.hash))
        setHash(scenes[active].id);
    } else updateTitles();
    range.value = String(time);
    range.style.setProperty('--position', (time / duration) * 100 + '%');
    if (changed || lastSecond !== Math.floor(time)) {
      lastSecond = Math.floor(time);
      counter.textContent = stamp(time);
      counter.dateTime = 'PT' + lastSecond + 'S';
      range.setAttribute(
        'aria-valuetext',
        stamp(time) +
          ' of ' +
          stamp(Math.ceil(duration)) +
          ' · ' +
          scenes[active].chapter,
      );
    }
    renderer?.update(time, status.playing, now);
  }

  function stopCoasting() {
    cancelAnimationFrame(coast);
    coast = 0;
  }

  function pause() {
    stopCoasting();
    if (!status.playing) return;
    cancelAnimationFrame(frame);
    music.pause();
    change({ playing: false });
    wake();
    renderer?.update(time, false);
  }

  function seek(t: number) {
    pause();
    draw(t, true);
  }

  function toggleSound() {
    score.muted = !score.muted;
    change({ sound: !score.muted, unavailable: false });
    if (score.muted) music.pause();
    else if (status.playing) void music.play(time);
  }

  function tick(now: number) {
    if (!status.playing) return;
    const projected = (now - epoch) / 1000;
    const next = Math.max(time, music.position(projected, now));
    if (next !== projected) epoch = now - next * 1000;
    draw(next, true, now);
    if (time >= duration) pause();
    else frame = requestAnimationFrame(tick);
  }

  function play() {
    if (status.playing) {
      pause();
      return;
    }
    stopCoasting();
    if (time >= duration - 0.05) seek(0);
    engage();
    epoch = performance.now() - time * 1000;
    change({ playing: true });
    wake();
    frame = requestAnimationFrame(tick);
    if (status.sound) void music.play(time);
  }

  function jump(index: number) {
    const scene = scenes[index];
    if (!scene) return;
    seek(scene.cue);
    setHash(scene.id);
  }

  function setHash(id: string) {
    if (location.hash === '#' + id) return;
    history.replaceState(
      history.state,
      '',
      location.pathname + location.search + '#' + id,
    );
  }

  function onHash() {
    root.querySelector<HTMLDialogElement>('dialog[open]')?.close();
    const id = location.hash.slice(1);
    if (id === 'history') {
      location.replace('/bench' + location.search + '#history');
      return;
    }
    const scene = scenes.find((s) => s.id === id);
    if (scene) seek(scene.cue);
  }

  function follow(now: number) {
    const weight = 1 - Math.exp(-Math.max(1, now - lastMotion) / 58);
    lastMotion = now;
    const step = time + (scrollTime - time) * weight;
    coast = 0;
    if (Math.abs(scrollTime - step) < 0.012) draw(scrollTime, false, now);
    else {
      draw(step, false, now);
      coast = requestAnimationFrame(follow);
    }
  }

  function scroll() {
    // Programmatic playback writes the native scroll position too. A drag
    // of the browser scrollbar must still take control immediately.
    if (Math.abs(window.scrollY - lastScroll) < 0.01) return;
    if (status.playing) pause();
    lastScroll = window.scrollY;
    scrollTime = Math.max(
      0,
      Math.min(duration, (duration * lastScroll) / maxScroll),
    );
    // The browser owns scrolling and its momentum. Only soften the small
    // steps a wheel produces. Fragment and scrollbar jumps remain immediate.
    if (!status.live || Math.abs(scrollTime - time) > 2.5) {
      stopCoasting();
      draw(scrollTime);
    } else if (!coast) {
      lastMotion = performance.now() - 12;
      coast = requestAnimationFrame(follow);
    }
  }
  function measure() {
    const measured = Math.max(1, root.offsetHeight - window.innerHeight);
    if (measured === maxScroll) return;
    stopCoasting();
    const first = !maxScroll;
    maxScroll = measured;
    lastScroll = window.scrollY;
    draw(first ? (duration * lastScroll) / maxScroll : time, !first);
  }

  function keyboard(e: KeyboardEvent) {
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target instanceof HTMLInputElement ||
      root.querySelector('dialog[open]')
    )
      return;
    switch (e.key) {
      case ' ':
        if (e.target instanceof HTMLButtonElement || e.repeat) return;
        e.preventDefault();
        play();
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        e.preventDefault();
        jump(status.active + (e.key === 'ArrowRight' ? 1 : -1));
        break;
      case 'Home':
      case 'End':
        e.preventDefault();
        seek(e.key === 'Home' ? 0 : duration);
        break;
      case 'PageUp':
      case 'PageDown':
      case 'ArrowUp':
      case 'ArrowDown':
      case 'Escape':
        pause();
    }
  }
  function visibility() {
    if (document.hidden) {
      pause();
      renderer?.update(time, false);
    } else if (!renderer) void chooseRenderer();
    else renderer.update(time, false);
  }

  measure();
  onHash();
  root.addEventListener('pointermove', onPointer, options);
  root.addEventListener(
    'click',
    (e) => {
      if (
        status.playing &&
        e.target instanceof Element &&
        !e.target.closest('button,a,input,dialog,.controls')
      )
        pause();
    },
    { signal },
  );
  root.addEventListener('pointerdown', onPointer, options);
  window.addEventListener('keydown', wake, options);
  window.addEventListener('scroll', scroll, options);
  window.addEventListener('resize', measure, options);
  const takeover = () => {
    if (status.playing) pause();
  };
  window.addEventListener('wheel', takeover, options);
  window.addEventListener('touchmove', takeover, options);
  window.addEventListener('keydown', keyboard, { signal });
  window.addEventListener('hashchange', onHash, options);
  window.addEventListener('pagehide', pause, options);
  document.addEventListener('visibilitychange', visibility, options);
  motion.addEventListener('change', chooseRenderer, options);

  return {
    play,
    pause,
    seek,
    jump,
    toggleSound,
    dispose() {
      life.abort();
      clearTimeout(idle);
      stopCoasting();
      cancelAnimationFrame(frame);
      renderer?.dispose();
    },
  };
}

export function useFilm(scenes: Scene[], duration: Duration) {
  const [status, setStatus] = useState(initial);
  const controls = useRef<ReturnType<typeof mount> | null>(null);
  const stage = useCallback(
    (root: HTMLElement | null) => {
      if (!root) return;
      const controller = mount(root, scenes, duration, setStatus);
      controls.current = controller;
      return () => {
        controller.dispose();
        controls.current = null;
      };
    },
    [scenes, duration],
  );
  return {
    stage,
    ...status,
    play: () => controls.current?.play(),
    pause: () => controls.current?.pause(),
    jump: (index: number) => controls.current?.jump(index),
    seek: (t: number) => controls.current?.seek(t),
    toggleSound: () => controls.current?.toggleSound(),
  };
}
