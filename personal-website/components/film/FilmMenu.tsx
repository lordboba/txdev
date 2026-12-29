import Image from 'next/image';
import { useState, type KeyboardEvent } from 'react';
import {
  ArrowUpRightIcon,
  CalendarDotsIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CoffeeIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  GithubLogoIcon,
  ImageIcon,
  LinkedinLogoIcon,
  XIcon,
  XLogoIcon,
} from '@phosphor-icons/react';
import { short, type Duration } from '@/content/cuts';
import type { Scene } from '@/content/film';
import { pageSize, versions } from '@/content/siteVersions';
import { contactLinks } from '@/lib/siteData';
import { stamp } from './useFilm';
import styles from './Film.module.css';

const tabs = ['Chapters', 'Versions', 'Links'] as const;
export type MenuTab = (typeof tabs)[number];

type Props = {
  scenes: Scene[];
  active: number;
  duration: Duration;
  initial: MenuTab;
  go: (index: number) => void;
  close: () => void;
};

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

function Versions({ duration }: Pick<Props, 'duration'>) {
  const [page, setPage] = useState(0);
  const total = Math.ceil(versions.length / pageSize);
  const current = duration === short ? '/' : '/extended';
  const start = page * pageSize;
  return (
    <>
      <ol className={styles.versions} aria-label="Site versions, oldest first">
        {versions.slice(start, start + pageSize).map((item) => (
          <li key={item.name}>
            <a
              href={item.href ?? item.preview}
              aria-current={current === item.href ? 'page' : undefined}
              target={item.href ? undefined : '_blank'}
              rel={item.href ? undefined : 'noreferrer'}
            >
              <Image
                width={144}
                height={81}
                alt=""
                src={item.preview}
                sizes="(max-width: 480px) 27vw, 144px"
              />
              <span>
                {item.name}
                <small>
                  <time dateTime={item.date}>
                    {dateFormat.format(new Date(item.date))}
                  </time>
                  {!item.href
                    ? ' · Snapshot'
                    : item.study
                      ? ' · Study'
                      : item.href === current
                        ? ' · Current'
                        : ''}
                </small>
              </span>
              {item.href ? (
                <CaretRightIcon aria-hidden />
              ) : (
                <ImageIcon aria-hidden />
              )}
            </a>
          </li>
        ))}
      </ol>
      {total > 1 && (
        <div className={styles.pages}>
          <button
            aria-label="Previous versions"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            <CaretLeftIcon aria-hidden />
          </button>
          <span aria-live="polite" aria-atomic="true">
            Page {page + 1} of {total}
          </span>
          <button
            aria-label="Next versions"
            disabled={page + 1 === total}
            onClick={() => setPage(page + 1)}
          >
            <CaretRightIcon aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}

const profileIcons: Record<string, typeof GithubLogoIcon> = {
  GitHub: GithubLogoIcon,
  Twitter: XLogoIcon,
  Email: EnvelopeSimpleIcon,
  LinkedIn: LinkedinLogoIcon,
  'Buy Me a Coffee': CoffeeIcon,
  Résumé: FileTextIcon,
  'Schedule a call': CalendarDotsIcon,
};
const profiles = [
  ...contactLinks,
  { label: 'Résumé', href: '/resume/resume.pdf' },
  { label: 'Schedule a call', href: '/schedule-a-call' },
];

function Links({ scenes }: Pick<Props, 'scenes'>) {
  const posts = scenes.find((s) => s.id === 'posts')!.links;
  return (
    <div className={styles.links}>
      {profiles.map(({ href, label }) => {
        const Icon = profileIcons[label];
        const external = href.startsWith('https:') || href.endsWith('.pdf');
        return (
          <a
            key={href}
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noreferrer' : undefined}
          >
            {Icon && <Icon size={21} aria-hidden />}
            {label === 'Twitter' ? 'X (Twitter)' : label}
            <small>
              {label === 'Email'
                ? href.slice(7)
                : label === 'GitHub' || label === 'Twitter'
                  ? '@' + href.split('/').pop()
                  : ''}
            </small>
            <ArrowUpRightIcon aria-hidden />
          </a>
        );
      })}
      <h3>Posts on X</h3>
      {posts
        .filter((post) => post.href.includes('/status/'))
        .map((post) => (
          <a href={post.href} key={post.href} target="_blank" rel="noreferrer">
            {post.title}
            <ArrowUpRightIcon aria-hidden />
          </a>
        ))}
    </div>
  );
}

export function CloseButton({ close }: Pick<Props, 'close'>) {
  return (
    <button aria-label="Close" className={styles.close} onClick={close}>
      <XIcon size={22} aria-hidden />
    </button>
  );
}

export function FilmMenu({
  scenes,
  initial,
  active,
  go,
  close,
  duration,
}: Props) {
  const [tab, setTab] = useState<MenuTab>(initial);

  function move(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const button =
      e.currentTarget.parentElement!.querySelectorAll('button')[target];
    button.focus();
    button.click();
  }

  return (
    <>
      <div className={styles.panelHeader}>
        <div role="tablist" aria-label="Portfolio" className={styles.tabs}>
          {tabs.map((item, i) => (
            <button
              role="tab"
              key={item}
              id={'menu-' + item}
              aria-selected={item === tab}
              aria-controls={'pane-' + item}
              tabIndex={item === tab ? 0 : -1}
              onKeyDown={(e) => move(e, i)}
              onClick={(e) => {
                e.currentTarget.closest('dialog')!.scrollTop = 0;
                setTab(item);
              }}
            >
              {item}
            </button>
          ))}
        </div>
        <CloseButton close={close} />
      </div>
      {tabs.map((item) => (
        <div
          key={item}
          role="tabpanel"
          id={'pane-' + item}
          aria-labelledby={'menu-' + item}
          hidden={item !== tab}
        >
          {tab !== item ? null : item === 'Versions' ? (
            <Versions duration={duration} />
          ) : item === 'Links' ? (
            <Links scenes={scenes} />
          ) : (
            <nav className={styles.chapters} aria-label="Film chapters">
              {scenes.map((scene, index) => (
                <button
                  onClick={() => go(index)}
                  key={scene.id}
                  aria-current={index === active ? 'step' : undefined}
                >
                  <span className={styles.frame}>
                    <Image
                      fill
                      sizes="(max-width: 620px) 45vw, 256px"
                      src={'/film/frames/' + scene.id + '.webp'}
                      alt=""
                    />
                    <small>{stamp(scene.cue)}</small>
                  </span>
                  {scene.chapter}
                </button>
              ))}
            </nav>
          )}
        </div>
      ))}
      {tab !== 'Links' && (
        <div className={styles.routes}>
          <a href={duration === short ? '/extended' : '/'}>
            {duration === short ? 'Extended cut · 1:12' : 'Short cut · 0:36'}
          </a>
          <a href="/bench">Studio Bench</a>
          <a href="/bench#history">History</a>
        </div>
      )}
    </>
  );
}
