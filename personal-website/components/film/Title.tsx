import type { Chapter } from '@/content/film';
import styles from './Film.module.css';

// These are exposures of our own camera, including the portrait reblocking.
// Only one source is requested. Once Three takes over, traversing the film
// doesn't download stills behind the canvas.
export function Title({ chapter, live }: { chapter: Chapter; live: boolean }) {
  const frame = '/film/frames/' + (live ? 'home' : chapter);
  return (
    <div className={styles.picture} aria-hidden="true">
      {/* WebKit needs the decoder in the document to paint a paused seek.
          The visible image always comes from the poster or the 3D scene. */}
      <video
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        tabIndex={-1}
      />
      <picture>
        <source
          media={
            chapter === 'contact'
              ? '(max-aspect-ratio: 23/25)'
              : '(max-aspect-ratio: 1/1)'
          }
          srcSet={frame + '-portrait.webp'}
        />
        <img src={frame + '.webp'} fetchPriority="high" alt="" />
      </picture>
      <canvas />
    </div>
  );
}
