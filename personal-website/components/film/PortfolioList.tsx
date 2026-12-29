import type { Scene } from '@/content/film';
import { versions } from '@/content/siteVersions';
import styles from './Film.module.css';

/** The same public links survive blocked scripts and still work without
 * navigation handlers, WebGL, image requests or a media decoder. */
export function PortfolioList({ scenes }: { scenes: Scene[] }) {
  return (
    <noscript>
      <style>{'[data-film]{display:none!important}'}</style>
      <main className={styles.list} id="home">
        <div>
          <h1>Tyler Xiao</h1>
          <nav aria-label="Sections">
            {scenes.slice(1).map((s) => (
              <a key={s.id} href={'#' + s.id}>
                {s.id === 'contact' ? 'Contact' : s.chapter}
              </a>
            ))}
            <a href="/photos">Journey</a>
            <a href="/extended">Extended cut</a>
            <a href="/bench">Studio Bench</a>
            <a href="#versions">Versions</a>
            <a id="history" href="/bench#history">
              History
            </a>
          </nav>
          {scenes.slice(1).map((s) => (
            <section id={s.id} key={s.id}>
              <h2>
                {s.id === 'contact' ? 'Contact' : s.bio ? s.title : s.chapter}
              </h2>
              {s.bio && <p>{s.bio}</p>}
              {s.links.map((item) => (
                <a key={item.href} href={item.href}>
                  <strong>{item.title}</strong>
                  {item.note && <span>{item.note}</span>}
                </a>
              ))}
            </section>
          ))}
          <section id="versions">
            <h2>Versions</h2>
            {versions.map((version) => (
              <a key={version.name} href={version.href ?? version.preview}>
                <strong>{version.name}</strong>
                <time dateTime={version.date}>{version.date}</time>
                {!version.href
                  ? ' · Snapshot'
                  : version.study
                    ? ' · Study'
                    : ''}
              </a>
            ))}
          </section>
        </div>
      </main>
    </noscript>
  );
}
