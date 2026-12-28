import type { Metadata } from 'next';
import { Journey } from '@/components/journey/Journey';

export const metadata: Metadata = {
  title: 'Journey - Tyler Xiao',
  description:
    'Photos from San Francisco, meeting founders, good eats and other moments.',
};

export default function JourneyPage() {
  return <Journey standalone />;
}
