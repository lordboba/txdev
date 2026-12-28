import type { Metadata } from 'next';
import { Film } from '@/components/film/Film';
import { PortfolioList } from '@/components/film/PortfolioList';
import { composeFilm, runtime as duration } from '@/content/film';
import { getAllPostMeta } from '@/lib/blog';

const title = 'Tyler Xiao';
const description =
  'Scroll through my name in 3D, from the Golden Gate Bridge to UCLA Krillion. A short film you can play in either direction.';
const url = 'https://www.tylerx.dev/';
const poster = {
  url: new URL('film/tyler-xiao.jpg', url).href,
  width: 1200,
  height: 630,
  alt: 'Tyler Xiao beside a red metal X filled with photos of friends, San Francisco and UCLA.',
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    type: 'website',
    siteName: title,
    url,
    title,
    description,
    images: [poster],
  },
  twitter: {
    card: 'summary_large_image',
    creator: '@tylerxdev',
    title,
    description,
    images: [poster],
  },
};

export default async function Home() {
  const scenes = composeFilm(await getAllPostMeta());
  return (
    <>
      <Film scenes={scenes} duration={duration} />
      <PortfolioList scenes={scenes} />
    </>
  );
}
