'use client';

import Image from 'next/image';
import { useCallback, useRef, useState } from 'react';
import { collections, photos } from '@/content/photos';
import '@fontsource/inter-tight/latin-500.css';
import '@fontsource/inter-tight/latin-700.css';
import { sketch, type Status } from './sketch';
import styles from './Gallery.module.css';

const roll = collections.flatMap((group) =>
  group.photos.map((photo, index) => ({
    group,
    photo,
    index,
    id: photo.src.split('/').pop()!.split('.')[0],
  })),
);

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M3 12h18m-7-7 7 7-7 7"
        transform={back ? 'rotate(180 12 12)' : undefined}
      />
    </svg>
  );
}

function focusThumbnail(button: HTMLButtonElement | null) {
  if (!button) return;
  const rail = button.parentElement!;
  rail.scrollLeft =
    button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2;
}

export function Gallery({ onExit }: { onExit?: () => void }) {
  const Surface = onExit ? 'section' : 'main';
  const [current, setCurrent] = useState(0);
  const [mode, setMode] = useState<Status>('paused');
  const [back, setBack] = useState('/');
  const [expanded, setExpanded] = useState(false);
  const active = useRef(0);
  const control = useRef<ReturnType<typeof sketch> | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const print = useRef<HTMLImageElement>(null);
  const full = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const { group, photo, index } = roll[current];
  // Keep the lettering above the hard hats in the horizontal crop.
  const objectPosition =
    photo === photos.construction ? '45% 25%' : photo.focus;
  const playing = mode === 'playing';

  const select = useCallback(
    (next: number, write = true) => {
      const i = (next + roll.length) % roll.length;
      if (i === active.current) return;
      control.current?.reset();
      active.current = i;
      setCurrent(i);
      if (!onExit && write)
        history.replaceState(history.state, '', '#' + roll[i].id);
    },
    [onExit],
  );

  const mount = useCallback(
    (root: HTMLElement | null) => {
      if (!root) return;
      const controller = sketch(canvas.current!, slider.current!, setMode);
      control.current = controller;
      const from = document.referrer && new URL(document.referrer);
      const fromExtended =
        new URLSearchParams(location.search).get('cut') === 'extended' ||
        (from &&
          from.origin === location.origin &&
          from.pathname === '/extended');
      const destination = fromExtended ? '/extended' : '/';
      if (!onExit) setBack(destination);

      function onHash() {
        const i = roll.findIndex((entry) => '#' + entry.id === location.hash);
        select(Math.max(i, 0), false);
      }

      function onKey(event: KeyboardEvent) {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.defaultPrevented ||
          (event.key !== 'Escape' && event.target instanceof HTMLInputElement)
        )
          return;
        switch (event.key) {
          case 'ArrowDown':
          case 'ArrowRight':
            select(active.current + 1);
            break;
          case 'ArrowUp':
          case 'ArrowLeft':
            select(active.current - 1);
            break;
          case 'Home':
            select(0);
            break;
          case 'End':
            select(roll.length - 1);
            break;
          case 'Escape':
            if (full.current?.open) full.current.close();
            else if (onExit) onExit();
            else location.assign(destination);
            break;
          default:
            return;
        }
        event.preventDefault();
        event.stopPropagation();
      }

      if (!onExit) {
        onHash();
        window.addEventListener('hashchange', onHash);
      }
      // Capture an Escape before the bench's global handler, so closing a
      // print does not also dismiss the gallery and move the camera.
      window.addEventListener('keydown', onKey, true);
      return () => {
        window.removeEventListener('hashchange', onHash);
        window.removeEventListener('keydown', onKey, true);
        controller.dispose();
        control.current = null;
      };
    },
    [onExit, select],
  );

  const step = (
    <div className={styles.step}>
      <button
        aria-label="Previous photo"
        aria-keyshortcuts="ArrowLeft ArrowUp"
        onClick={() => select(current - 1)}
      >
        <Arrow back />
      </button>
      <button
        aria-label="Next photo"
        aria-keyshortcuts="ArrowRight ArrowDown"
        onClick={() => select(current + 1)}
      >
        <Arrow />
      </button>
    </div>
  );

  const viewer = {
    className: styles.hit,
    onPointerDown: () => {
      swiped.current = false;
    },
    onTouchStart: (event: React.TouchEvent) => {
      swiped.current = false;
      const t = event.touches[0];
      touch.current =
        event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchCancel: () => {
      touch.current = null;
    },
    onTouchEnd: (event: React.TouchEvent) => {
      const t = event.changedTouches[0];
      if (!touch.current || !t) return;
      const dx = t.clientX - touch.current.x,
        dy = t.clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.25)) {
        swiped.current = true;
        select(current + (dx < 0 ? 1 : -1));
      }
    },
    onClick: (event: React.MouseEvent) => {
      // Some touch browsers send a compatibility click after a swipe.
      if (swiped.current && event.detail !== 0) return;
      if (full.current?.open) return full.current.close();
      if (playing) control.current?.pause();
      setExpanded(true);
      full.current?.showModal();
    },
  };

  return (
    <Surface
      className={styles.gallery}
      data-gallery=""
      ref={mount}
      aria-label="Tyler Xiao’s photographs"
    >
      <header>
        {onExit ? (
          <button onClick={onExit} aria-label="Back to Studio Bench">
            <Arrow back /> Studio Bench
          </button>
        ) : (
          <a href={back} aria-label="Back to Tyler Xiao">
            <Arrow back /> Tyler Xiao
          </a>
        )}
        <nav aria-label="Photo collections">
          {collections.map((item) => (
            <button
              key={item.name}
              aria-pressed={item === group}
              onClick={() =>
                select(roll.findIndex((entry) => entry.group === item))
              }
            >
              {item.name}
            </button>
          ))}
        </nav>
      </header>

      <div className={styles.stage} data-portrait={photo === photos.office}>
        <div className={styles.print} data-group={(photo.width ?? 0) >= 0.9}>
          <Image
            key={photo.src}
            alt={photo.alt}
            src={photo.src}
            ref={print}
            style={{ objectPosition }}
            fill
            unoptimized
            loading="eager"
            data-print=""
            onLoad={(e) => {
              const image = e.currentTarget;
              // Keep the whole group in the viewport on a narrow phone.
              // Both layers must share the same crop as the slider moves.
              const limit = (100 * image.naturalHeight) / image.naturalWidth;
              image.parentElement!.style.setProperty(
                '--height-limit',
                photo.width ? limit / photo.width + 'cqw' : 'none',
              );
              image.dataset.ready = 'true';
            }}
          />
          <canvas ref={canvas} aria-hidden="true" style={{ objectPosition }} />
        </div>
        <button {...viewer} aria-label="View full photo" aria-haspopup="dialog">
          <span className={styles.expand}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              width="21"
              height="21"
              aria-hidden="true"
            >
              <path d="M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7" />
            </svg>
          </span>
        </button>
      </div>

      <section className={styles.caption} aria-label="Selected photo">
        <div aria-live="polite" aria-atomic="true">
          <h1 data-long={photo.title.length > 18}>{photo.title}</h1>
          <span className="sr-only">
            Photo {index + 1} of {group.photos.length}
          </span>
          {group.note && <p className={styles.note}>{group.note}</p>}
        </div>
        <div className={styles.tools} hidden={mode === 'unavailable'}>
          <button
            className={styles.play}
            aria-label={playing ? 'Pause sketch' : 'Play sketch'}
            onClick={() =>
              playing
                ? control.current?.pause()
                : control.current?.play(print.current!)
            }
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              aria-hidden="true"
              fill="currentColor"
            >
              <path
                d={
                  playing ? 'M3 2h3.5v12H3z M9.5 2H13v12H9.5z' : 'M4 2v12l10-6z'
                }
              />
            </svg>
          </button>
          <label>
            <span>Sketch</span>
            <span>Photo</span>
            <input
              aria-label="Sketch to photo"
              type="range"
              min="0"
              max="100"
              defaultValue="100"
              ref={slider}
              onPointerDown={() => control.current?.pause()}
              onChange={(e) =>
                control.current?.seek(
                  print.current!,
                  e.currentTarget.valueAsNumber / 100,
                )
              }
            />
          </label>
        </div>
        {mode === 'unavailable' && (
          <p className={styles.note} role="status">
            Sketch playback is unavailable in this browser.
          </p>
        )}
      </section>

      <div
        className={styles.rail}
        role="group"
        aria-label={group.name + ' thumbnails'}
      >
        {group.photos.map((item, i) => (
          <button
            key={item.src}
            aria-label={item.title}
            aria-pressed={index === i}
            ref={index === i ? focusThumbnail : undefined}
            onClick={() => select(current - index + i)}
          >
            <Image
              src={item.src}
              fill
              sizes="84px"
              alt=""
              style={{ objectPosition: item.focus }}
            />
          </button>
        ))}
      </div>

      {step}
      <dialog
        ref={full}
        className={styles.full}
        aria-label="Full photograph"
        onClose={() => setExpanded(false)}
      >
        {expanded && (
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            unoptimized
            loading="eager"
          />
        )}
        <button
          {...viewer}
          aria-label="Close full photo"
          aria-keyshortcuts="Escape"
        >
          <span className={styles.dismiss}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="24"
              height="24"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M4 4l16 16M4 20L20 4" />
            </svg>
          </span>
        </button>
        <p aria-live="polite">{photo.title}</p>
        {step}
      </dialog>
    </Surface>
  );
}
