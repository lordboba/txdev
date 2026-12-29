import type { Metadata } from 'next';
import { Screening } from '@/components/film/Screening';
import { short } from '@/content/cuts';

const title = 'Tyler Xiao — In Motion';
const description =
  'Play UCLA Simulator and UCLA Krillion, see my other projects, and scroll through my photos in 3D.';
const url = 'https://www.tylerx.dev/';
const poster = {
  url: new URL('film/tyler-xiao.jpg', url).href,
  width: 1200,
  height: 630,
  alt: 'Tyler Xiao beside a beveled metal X filled with photos of San Francisco and UCLA.',
};

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    type: 'website',
    siteName: 'Tyler Xiao',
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

export default function Home() {
  return <Screening duration={short} />;
}
