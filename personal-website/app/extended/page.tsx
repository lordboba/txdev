import type { Metadata } from 'next';
import { Screening } from '@/components/film/Screening';
import { extended } from '@/content/cuts';

export const metadata: Metadata = {
  title: 'Tyler Xiao — In Motion, extended cut',
  description:
    'Explore Tyler’s work, photographs and writing in the 72-second cut of In Motion.',
};

export default function Extended() {
  return <Screening duration={extended} />;
}
