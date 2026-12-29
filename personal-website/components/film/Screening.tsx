import type { Duration } from '@/content/cuts';
import { composeFilm } from '@/content/film';
import { getAllPostMeta } from '@/lib/blog';
import { Film } from './Film';
import { PortfolioList } from './PortfolioList';

export async function Screening({ duration }: { duration: Duration }) {
  const scenes = composeFilm(await getAllPostMeta(), duration);
  return (
    <>
      <Film scenes={scenes} duration={duration} />
      <PortfolioList scenes={scenes} />
    </>
  );
}
