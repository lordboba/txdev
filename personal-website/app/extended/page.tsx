import type { Metadata } from 'next';
import { Screening } from '@/components/film/Screening';
import { extended } from '@/content/cuts';

export const metadata: Metadata = {
  title: 'Tyler Xiao — Extended cut',
  description: 'Tyler Xiao’s portfolio in 72 seconds.',
};

export default function Extended() {
  return <Screening duration={extended} />;
}
