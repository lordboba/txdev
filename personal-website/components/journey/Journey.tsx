'use client';

import '@fontsource/barlow-condensed/latin-800-italic.css';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { collections } from '../../content/photos';
import { Monogram } from '../film/Monogram';
import styles from './Journey.module.css';

const shots = collections.flatMap((collection, section) =>
  collection.photos.map((pic) => ({ ...pic, section })),
);
const startOf = (section: number) =>
  shots.findIndex((pic) => pic.section === section);

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      aria-hidden="true"
    >
      <path
        transform={back ? 'rotate(180 12 12)' : undefined}
        d="M3 12h17m-7-7 7 7-7 7"
      />
    </svg>
  );
}

export function Journey({
  standalone = false,
  onExit,
}: {
  standalone?: boolean;
  onExit?: () => void;
}) {
  const [index, select] = useState(0);
  const [zoom, setZoom] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const current = shots[index];
  const section = collections[current.section];
  const within = index - startOf(current.section);
  const step = useCallback(
    (by: number) => select((i) => (i + by + shots.length) % shots.length),
    [],
  );
  const exit = useCallback(() => {
    if (onExit) onExit();
    else window.location.assign('/');
  }, [onExit]);
  const controls = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      function onKey(e: KeyboardEvent) {
        if (e.metaKey || e.altKey || e.ctrlKey) return;
        switch (e.key) {
          case 'ArrowRight':
          case 'ArrowDown':
            step(1);
            break;
          case 'ArrowLeft':
          case 'ArrowUp':
            step(-1);
            break;
          case 'Home':
            select(0);
            break;
          case 'End':
            select(shots.length - 1);
            break;
          case 'Escape':
            if (zoom) setZoom(false);
            else exit();
            break;
          default:
            return;
        }
        e.preventDefault();
        e.stopPropagation();
      }
      window.addEventListener('keydown', onKey, true);
      return () => window.removeEventListener('keydown', onKey, true);
    },
    [exit, step, zoom],
  );
  return (
    <div
      role={standalone ? 'main' : 'region'}
      ref={controls}
      className={styles.stage}
      data-zoom={zoom || undefined}
      aria-label="Journey"
      onTouchStart={(e) => {
        swiped.current = false;
        const p = e.touches[0];
        start.current =
          e.touches.length === 1 ? { x: p.clientX, y: p.clientY } : null;
      }}
      onTouchCancel={() => {
        start.current = null;
      }}
      onTouchEnd={(e) => {
        const p = e.changedTouches[0];
        if (!start.current || !p) return;
        const dx = p.clientX - start.current.x,
          dy = p.clientY - start.current.y;
        start.current = null;
        if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          swiped.current = true;
          step(dx < 0 ? 1 : -1);
        }
      }}
    >
      <header className={styles.top}>
        {standalone ? (
          <Link href="/" aria-label="Back to Tyler Xiao">
            <Monogram />
          </Link>
        ) : (
          <button
            type="button"
            onClick={exit}
            aria-label="Back to Studio Bench"
          >
            <Monogram />
          </button>
        )}
        <nav aria-label="Photo collections">
          {collections.map((c, i) => (
            <button
              type="button"
              key={c.name}
              aria-current={i === current.section ? 'true' : undefined}
              onClick={() => {
                select(startOf(i));
                setZoom(false);
              }}
            >
              {c.name}
            </button>
          ))}
        </nav>
        <button
          className={styles.close}
          type="button"
          onClick={() => (zoom ? setZoom(false) : exit())}
          aria-label={zoom ? 'Exit full photo' : 'Close Tyler’s journey'}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            aria-hidden="true"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M4 4l16 16M4 20 20 4" />
          </svg>
        </button>
      </header>
      <button
        type="button"
        className={styles.frame}
        aria-label={zoom ? 'Restore gallery' : 'View full photo'}
        aria-pressed={zoom}
        aria-describedby="journey-photo-description"
        onClick={(e) => {
          if (!swiped.current || e.detail === 0) setZoom(!zoom);
          swiped.current = false;
        }}
      >
        <span className={styles.print} key={current.src}>
          <Image
            unoptimized
            priority
            src={current.src}
            fill
            alt={current.alt}
            style={{ objectPosition: zoom ? '50% 50%' : current.focus }}
          />
        </span>
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7" />
        </svg>
      </button>
      <span id="journey-photo-description" hidden>
        {current.alt}
      </span>
      <div className={styles.info} aria-live="polite" aria-atomic="true">
        <h1 key={current.src}>{current.title}</h1>
        {section.note && <p>{section.note}</p>}
      </div>
      <footer className={styles.foot}>
        <div className={styles.strip} role="group" aria-label={section.name}>
          {section.photos.map((pic, i) => (
            <button
              type="button"
              aria-label={'Show ' + pic.title}
              onClick={() => select(startOf(current.section) + i)}
              aria-current={i === within ? 'true' : undefined}
              key={pic.src}
            >
              <Image
                fill
                unoptimized
                src={pic.src}
                alt=""
                style={{ objectPosition: pic.focus }}
              />
            </button>
          ))}
        </div>
        <div className={styles.pager}>
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous photo"
          >
            <Arrow back />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next photo">
            <Arrow />
          </button>
        </div>
      </footer>
    </div>
  );
}
