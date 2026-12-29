'use client';

import { short, type Duration } from '@/content/cuts';
import { cueIndex } from './cueIndex.ts';
import Image from 'next/image';
import { useCallback, useRef, useState } from 'react';
import type { Credit, Scene } from '@/content/film';
import '@fontsource/inter-tight/latin-700.css';
import { Monogram } from './Monogram';
import { Title } from './Title';
import { pad, stamp, useFilm } from './useFilm';
import styles from './Film.module.css';

function Arrow({ angle = 0 }: { angle?: number }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ transform: 'rotate(' + angle + 'deg)' }}
    >
      <path
        d="M3 12h17m-7-7 7 7-7 7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Playback({ playing }: { playing: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="currentColor"
      aria-hidden="true"
    >
      {playing ? (
        <path d="M6 4h4v16H6zm8 0h4v16h-4z" />
      ) : (
        <path d="M6 4.5a1 1 0 0 1 1.53-.85l12 7.5a1 1 0 0 1 0 1.7l-12 7.5A1 1 0 0 1 6 19.5Z" />
      )}
    </svg>
  );
}

function FeaturedGames({ links }: { links: Credit[] }) {
  return (
    <div className={styles.games}>
      {links.slice(0, 2).map((link) => (
        <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
          {link.image && (
            <span className={styles.cover}>
              <Image
                fill
                sizes="(max-width: 620px) 44vw, 250px"
                alt=""
                src={link.image}
              />
            </span>
          )}
          <span>
            {link.title}
            <Arrow angle={-45} />
          </span>
        </a>
      ))}
    </div>
  );
}

function CreditRow({ link }: { link: Credit }) {
  const outside =
    link.href.startsWith('https:') ||
    link.href.startsWith('/resume/') ||
    /\.(jpg|mp4)$/.test(link.href);
  return (
    <a
      className={styles.credit}
      href={link.href}
      target={outside ? '_blank' : undefined}
      rel={outside ? 'noreferrer' : undefined}
    >
      {link.image && (
        <span className={styles.thumbnail}>
          <Image
            fill
            sizes="(max-width: 740px) 90px, 108px"
            alt=""
            src={link.image}
            style={{
              objectFit: link.image.startsWith('/projects/')
                ? 'contain'
                : 'cover',
            }}
          />
        </span>
      )}
      <span className={styles.details}>
        <span>
          <strong>{link.title}</strong>
          {link.meta && <small>{link.meta}</small>}
        </span>
        {link.note && <span className={styles.note}>{link.note}</span>}
      </span>
      <Arrow angle={outside ? -45 : 0} />
    </a>
  );
}

function Timeline({
  scenes,
  duration,
  pause,
  seek,
}: {
  scenes: Scene[];
  duration: number;
  pause: () => void;
  seek: (time: number) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className={styles.rail} onPointerLeave={() => setHover(null)}>
      <input
        type="range"
        aria-label="Film position"
        min="0"
        max={duration}
        step="0.01"
        defaultValue="0"
        onPointerDown={pause}
        onKeyDown={(e) => {
          if (e.metaKey || e.altKey || e.ctrlKey) return;
          const forward = e.key === 'ArrowUp' || e.key === 'ArrowRight';
          if (!forward && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft')
            return;
          e.preventDefault();
          seek(
            e.currentTarget.valueAsNumber +
              (forward ? 1 : -1) * (e.shiftKey ? 5 : 1),
          );
        }}
        onChange={(e) => seek(e.currentTarget.valueAsNumber)}
        onPointerMove={(e) => {
          const bounds = e.currentTarget.getBoundingClientRect();
          setHover(
            Math.min(
              duration,
              Math.max(
                0,
                ((e.clientX - bounds.left) / bounds.width) * duration,
              ),
            ),
          );
        }}
      />
      {scenes.slice(1).map((s) => (
        <span
          aria-hidden="true"
          key={s.id}
          className={styles.tick}
          style={{ left: (s.start / duration) * 100 + '%' }}
        />
      ))}
      {hover !== null && (
        <span
          aria-hidden="true"
          className={styles.tooltip}
          style={{ left: (hover / duration) * 100 + '%' }}
        >
          {stamp(hover)} &nbsp;{' '}
          {scenes[cueIndex(scenes, (s) => s.start <= hover)].chapter}
        </span>
      )}
    </div>
  );
}

export function Film({
  scenes,
  duration,
}: {
  scenes: Scene[];
  duration: Duration;
}) {
  const {
    stage,
    active,
    playing,
    sound,
    unavailable,
    live,
    still,
    jump,
    seek,
    play,
    pause,
    toggleSound,
  } = useFilm(scenes, duration);
  const scene = scenes[active];
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<Scene | null>(null);
  const [full, setFull] = useState(false);
  const observeFullscreen = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    button.hidden = !document.fullscreenEnabled;
    const changed = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  const intro = active === 0;
  const finale = scene.id === 'contact';
  const playLabel = playing ? 'Pause film' : 'Play film';

  function open(section?: Scene) {
    pause();
    setPanel(section ?? null);
    const modal = dialog.current!;
    modal.showModal();
    modal.scrollTop = 0;
    modal.querySelector('button')?.focus({ preventScroll: true });
  }

  function go(index: number) {
    dialog.current?.close();
    jump(index);
  }

  return (
    <main
      className={styles.track}
      data-film=""
      data-live={live || undefined}
      data-playing={playing || undefined}
      ref={stage}
      aria-label="Tyler Xiao’s portfolio film"
    >
      <div className={styles.screen} data-chapter={scene.id}>
        <Title chapter={scene.id} live={live} still={still} />
        <div data-shade="" className={styles.shade} aria-hidden="true" />
        <audio preload="none" />

        <button className={styles.skip} onClick={() => open()}>
          Skip to chapters
        </button>
        <header className={styles.header}>
          <h1>
            <button
              onClick={() => jump(0)}
              aria-label="Tyler Xiao · Back to the beginning"
            >
              <Monogram />
            </button>
          </h1>
          <nav aria-label="Portfolio">
            <a
              className={styles.journey}
              href={duration === short ? '/photos' : '/photos?cut=extended'}
              onClick={pause}
            >
              Journey
            </a>
            <button
              className={styles.quick}
              aria-haspopup="dialog"
              onClick={() => open(scenes[2])}
            >
              Projects
            </button>
            <button
              className={styles.quick}
              aria-haspopup="dialog"
              onClick={() => open(scenes[5])}
            >
              Writing
            </button>
            <button
              className={styles.contact}
              aria-haspopup="dialog"
              onClick={() => open(scenes[7])}
            >
              Contact <Arrow angle={-45} />
            </button>
            <button
              className={styles.index}
              aria-haspopup="dialog"
              onClick={() => open()}
            >
              <svg
                viewBox="0 0 18 18"
                width="16"
                height="16"
                aria-hidden="true"
                fill="currentColor"
              >
                <path d="M1 1h6v6H1zm10 0h6v6h-6zM1 11h6v6H1zm10 0h6v6h-6z" />
              </svg>
              Chapters
            </button>
          </nav>
        </header>

        <section
          aria-label={scene.chapter}
          aria-live={playing ? 'off' : 'polite'}
          className={finale ? styles.finale : styles.caption}
        >
          {finale ? (
            <>
              <h2 className={styles.srOnly}>Tyler Xiao</h2>
              <p>Software engineer &nbsp;·&nbsp; UCLA</p>
              <div className={styles.actions}>
                <button
                  className={styles.action}
                  aria-haspopup="dialog"
                  onClick={() => open(scene)}
                >
                  Get in touch <Arrow angle={-45} />
                </button>
                <button className={styles.secondary} onClick={() => jump(2)}>
                  View projects <Arrow />
                </button>
              </div>
            </>
          ) : (
            <>
              <p className={styles.kicker}>
                <span>{pad(active + 1)}</span>
                <i />
                {scene.chapter}
              </p>
              <h2>
                {intro ? (
                  <>
                    Tyler <span>Xiao</span>
                  </>
                ) : (
                  scene.title
                )}
              </h2>
              {scene.id === 'work' ? (
                <FeaturedGames links={scene.links} />
              ) : (
                <p className={styles.copy}>{scene.copy}</p>
              )}
              <div className={styles.actions}>
                {intro ? (
                  <button onClick={play} className={styles.action}>
                    <Playback playing={playing} />
                    {playLabel}
                  </button>
                ) : (
                  <button
                    className={styles.action}
                    aria-haspopup="dialog"
                    onClick={() => open(scene)}
                  >
                    {scene.action} <Arrow />
                  </button>
                )}
                {intro && (
                  <button className={styles.secondary} onClick={() => jump(1)}>
                    <Arrow angle={90} /> Scroll to explore
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        <div
          className={styles.transport}
          role="group"
          aria-label="Film controls"
        >
          <button
            className={styles.transportPlay}
            onClick={play}
            aria-label={playing ? 'Pause' : 'Play'}
            aria-keyshortcuts="Space"
            title={playLabel + ' (Space)'}
          >
            <Playback playing={playing} />
          </button>
          <div className={styles.time}>
            <time dateTime="PT0S">00:00</time>
            <span>/</span>
            {stamp(Math.ceil(duration))}
          </div>
          <Timeline
            scenes={scenes}
            duration={duration}
            pause={pause}
            seek={seek}
          />
          <button
            className={styles.sound}
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? 'Sound on' : 'Sound off'}
            title={sound ? 'Mute soundtrack' : 'Enable original soundtrack'}
          >
            <svg
              className={styles.wave}
              width="24"
              height="22"
              viewBox="0 0 24 22"
              aria-hidden="true"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            >
              <path
                d={
                  sound
                    ? 'M2 8v6M6 4v14M10 1v20M14 6v10M18 3v16M22 8v6'
                    : 'M2 10v2M6 8v6M10 5v12M14 9v4M18 7v8M22 10v2'
                }
              />
            </svg>
            <svg
              className={styles.speaker}
              width="22"
              height="22"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 9h4l5-4v14l-5-4H2z" />
              <path
                d={
                  sound
                    ? 'M15 9a4.5 4.5 0 0 1 0 6M18 5.5a9 9 0 0 1 0 13'
                    : 'M16 9.5l5 5m0-5-5 5'
                }
              />
            </svg>
            <span>Sound {sound ? 'on' : 'off'}</span>
          </button>
          <button
            className={styles.full}
            aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'}
            title="Fullscreen"
            ref={observeFullscreen}
            onClick={() => {
              void (
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              ).catch(() => {});
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
            >
              <path
                d={
                  full
                    ? 'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6'
                    : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'
                }
              />
            </svg>
          </button>
          {unavailable && (
            <p role="status">
              The score is unavailable. Playback continues silently.
            </p>
          )}
        </div>

        <dialog
          ref={dialog}
          className={styles.panel}
          aria-labelledby="panel-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) dialog.current?.close();
          }}
        >
          <div>
            <div className={styles.panelHeader}>
              <h2 id="panel-title">
                {panel
                  ? panel.id === 'contact'
                    ? 'Get in touch'
                    : panel.chapter
                  : 'Chapters'}
              </h2>
              <button
                aria-label="Close"
                onClick={() => dialog.current?.close()}
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4l16 16m0-16L4 20"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </button>
            </div>
            {panel ? (
              <div>
                {panel.id === 'work' && <FeaturedGames links={panel.links} />}
                {panel.links.slice(panel.id === 'work' ? 2 : 0).map((link) => (
                  <CreditRow key={link.href} link={link} />
                ))}
              </div>
            ) : (
              <>
                <nav className={styles.chapters} aria-label="Film chapters">
                  {scenes.map((item, index) => (
                    <button
                      onClick={() => go(index)}
                      key={item.id}
                      aria-current={index === active ? 'step' : undefined}
                    >
                      <span>{pad(index + 1)}</span>
                      {item.chapter}
                      <small>{stamp(item.cue)}</small>
                      <Arrow />
                    </button>
                  ))}
                </nav>
                <div className={styles.routes}>
                  <a href={duration === short ? '/extended' : '/'}>
                    {duration === short
                      ? 'Extended cut · 1:12'
                      : 'Short cut · 0:36'}{' '}
                    <Arrow />
                  </a>
                  <a href="/bench">
                    Studio Bench <Arrow angle={-45} />
                  </a>
                  <a href="/bench#history">
                    History <Arrow angle={-45} />
                  </a>
                  <a href="/resume/resume.pdf" target="_blank" rel="noreferrer">
                    Résumé <Arrow angle={-45} />
                  </a>
                </div>
                <p className={styles.keys}>
                  Space to play or pause &nbsp; · &nbsp; ← → to change chapters
                </p>
              </>
            )}
          </div>
        </dialog>
      </div>
    </main>
  );
}
