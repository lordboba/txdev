'use client';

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
};
const initial: Status = {
  active: 0,
  playing: false,
  sound: true,
  unavailable: false,
  live: false,
};

// React owns the controls and the currently readable chapter. Its callback
// ref owns this one transport for exactly as long as the stage is mounted.
function mount(
  root: HTMLElement,
  scenes: Scene[],
  duration: number,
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
  let hudTimer = 0;
  // The responsive poster is the actual opening frame. Don't import Three,
  // decode four full photographs or allocate a GPU context for an idle visit.
  let engaged = false;
  function engage() {
    if (engaged) return;
    engaged = true;
    void chooseRenderer();
  }
  function wakeControls() {
    engage();
    clearTimeout(hudTimer);
    root.removeAttribute('data-idle');
    if (status.playing)
      hudTimer = window.setTimeout(
        () => root.setAttribute('data-idle', ''),
        1700,
      );
  }
  root.addEventListener('pointermove', wakeControls, options);
  root.addEventListener('pointerdown', wakeControls, options);
  root.addEventListener('keydown', wakeControls, options);
  root.addEventListener(
    'click',
    (event) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.hasAttribute('data-chapter') &&
        status.playing
      )
        pause();
    },
    options,
  );
  let soundRequest = 0;
  let scoreAligned = false;
  score.muted = !status.sound;

  function change(values: Partial<Status>) {
    status = { ...status, ...values };
    if (values.playing !== undefined) wakeControls();
    updateTitles();
    publish(status);
  }

  // During the return flight, open up the left of the image and let the
  // casting read alone. A paused chapter always has fully legible copy.
  function updateTitles() {
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const { live } = status;
    const finale = scenes.at(-1)!.start;
    const reveal = live ? clamp((time - finale) / 1.4) : Number(time >= finale);
    const credits = live ? clamp((time - 28.54) / 1.4) : 1;
    root.style.setProperty('--reveal', String(reveal));
    root.style.setProperty('--credits', String(credits));
    root.toggleAttribute('data-unveiling', time >= finale && credits === 0);
    root.toggleAttribute('data-cut', live && time > 0.13 && time < 14.08);
  }

  async function chooseRenderer() {
    renderer?.dispose();
    renderer = undefined;
    const { saveData } =
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection ?? {};
    if (!engaged || motion.matches || saveData || document.hidden) return;
    try {
      const { createRenderer } = await import('./scene/render');
      if (signal.aborted || motion.matches || renderer || document.hidden)
        return;
      renderer = createRenderer(canvas, clip, scenes, (live) => {
        if (!signal.aborted && live !== status.live) change({ live });
      });
      renderer?.update(time, status.playing);
    } catch {
      // An unavailable GPU or a missing lazy chunk leaves the DOM edit intact.
      delete canvas.dataset.ready;
    }
  }

  function draw(t: number, writeScroll = false, now?: number) {
    time = Math.max(0, Math.min(duration, t));
    // Also cover fragment links, native scroll restoration and range seeks.
    if (time > 0) engage();
    if (writeScroll) {
      const top = (time / duration) * maxScroll;
      window.scrollTo({ top, behavior: 'instant' });
      lastScroll = window.scrollY;
    }
    const active = scenes.findLastIndex((scene) => time >= scene.start);
    if (active !== status.active) {
      change({ active });
      if (scenes.some((s) => '#' + s.id === location.hash))
        setHash(scenes[active].id);
    } else updateTitles();
    range.value = String(time);
    range.style.setProperty('--position', (time / duration) * 100 + '%');
    const shownSecond = time === duration ? Math.ceil(time) : Math.floor(time);
    if (lastSecond !== shownSecond || !range.hasAttribute('aria-valuetext')) {
      lastSecond = shownSecond;
      counter.textContent = stamp(shownSecond);
      counter.dateTime = 'PT' + lastSecond + 'S';
      range.setAttribute(
        'aria-valuetext',
        stamp(shownSecond) +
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
    soundRequest++;
    score.pause();
    change({ playing: false });
    renderer?.update(time, false);
  }

  function seek(t: number) {
    pause();
    draw(t, true);
  }

  // A decoder or output device can fail after play() has resolved.
  function audioFailed() {
    if (!status.sound || signal.aborted) return;
    soundRequest++;
    score.muted = true;
    score.pause();
    score.removeAttribute('src');
    score.load();
    change({ sound: false, unavailable: true });
  }
  score.addEventListener('error', audioFailed, options);

  // The media clock can start ticking a frame before play() resolves, or
  // the promise can settle first. Sync on whichever happens first, once.
  function alignScore(t: number) {
    if (scoreAligned) return;
    if (t - score.currentTime > 0.12) score.currentTime = Math.min(t, duration);
    scoreAligned = true;
  }

  function startSound() {
    const request = ++soundRequest;
    scoreAligned = false;
    if (!score.hasAttribute('src')) score.src = '/film/fanfare.mp3';
    score.currentTime = time;
    void score
      .play()
      .then(() => {
        if (request !== soundRequest || signal.aborted) return;
        // The visitor may have watched several seconds while the first
        // audio bytes arrived. Catch the music up before it owns the clock.
        alignScore((performance.now() - epoch) / 1000);
      })
      .catch(() => {
        if (request === soundRequest) audioFailed();
      });
  }

  function toggleSound() {
    score.muted = !score.muted;
    change({ sound: !score.muted, unavailable: false });
    if (score.muted) {
      soundRequest++;
      score.pause();
    } else if (status.playing) startSound();
  }

  function tick(now: number) {
    if (!status.playing) return;
    let next = (now - epoch) / 1000;
    // Free-run while silent. Once the score is audible its media clock
    // corrects drift, including a decoder stall or a dropped animation frame.
    if (
      status.sound &&
      !score.paused &&
      !score.seeking &&
      score.readyState >= 2
    ) {
      if (!scoreAligned) alignScore(next);
      else if (Math.abs(next - score.currentTime) > 0.085) {
        next = Math.max(time, score.currentTime);
        epoch = now - next * 1000;
      }
    }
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
    epoch = performance.now() - time * 1000;
    change({ playing: true });
    if (status.sound) startSound();
    frame = requestAnimationFrame(tick);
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
        if (
          (e.target instanceof HTMLButtonElement &&
            e.target.getClientRects().length &&
            e.target.checkVisibility()) ||
          e.repeat
        )
          return;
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
      clearTimeout(hudTimer);
      life.abort();
      stopCoasting();
      cancelAnimationFrame(frame);
      score.pause();
      renderer?.dispose();
    },
  };
}

export function useFilm(scenes: Scene[], duration: number) {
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
