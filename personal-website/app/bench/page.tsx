import type { Metadata } from 'next';
import { BenchHome } from '@/components/home/BenchHome';
import { getInitialVisitorCount } from '@/lib/userCount';

export const metadata: Metadata = {
  title: 'Studio Bench | Tyler Xiao',
  description:
    'Tyler Xiao’s studio bench features UCLA Krillion, iCalarms, Personal Env and Med Negotiate.',
};

export default async function StudioBench() {
  const visitorCount = await getInitialVisitorCount();

  return <BenchHome visitorCount={visitorCount} />;
}
