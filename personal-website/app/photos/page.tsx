import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { Gallery } from '@/components/film/photos/Gallery';
import { collections } from '@/content/photos';
import styles from '@/components/film/photos/Gallery.module.css';

export const metadata: Metadata = {
  title: 'Journey in photographs — Tyler Xiao',
  description:
    'Explore the photos behind Tyler Xiao’s portfolio film and watch the pencil drawings turn into color.',
};

export default function Photos() {
  return (
    <>
      <Gallery />
      <noscript>
        <style>{'[data-gallery]{display:none!important}'}</style>
        <main className={styles.album}>
          <Link href="/" prefetch={false}>
            ← Back to Tyler Xiao
          </Link>
          <h1>Journey in photographs</h1>
          {collections.map((collection) => (
            <section key={collection.name}>
              <h2>{collection.name}</h2>
              {collection.photos.map((photo) => (
                <a
                  key={photo.src}
                  href={photo.src}
                  id={photo.src.split('/').pop()!.split('.')[0]}
                >
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    width={480}
                    height={360}
                    unoptimized
                  />
                  {photo.title}
                </a>
              ))}
            </section>
          ))}
        </main>
      </noscript>
    </>
  );
}
