import { useContext, type ReactElement } from 'react';
import { ListeningPlanner } from '@/components/music/ListeningPlanner';
import { PlayerAd, PlayerAds } from './PlayerAd';

/** Return null outside the web player so a song table or grid stays intact. */
export function useListeningSection(layout: 'list' | 'grid' | 'feed' = 'list') {
  const surface = useContext(PlayerAds);
  if (surface === 'off') return null;
  const grid = layout === 'grid';
  return (
    <div key="listening-section" className={grid ? 'my-3 flex flex-wrap items-center gap-8' : 'mx-(--body-gutter) my-9 grid gap-8'}>
      {layout === 'list' ? (
        <details>
          <summary className="cursor-pointer type-callout-emphasized text-secondary">Estimate streaming data</summary>
          <div className="mt-3"><ListeningPlanner /></div>
        </details>
      ) : (
        <div className="min-w-0 flex-[2_1_440px]"><ListeningPlanner /></div>
      )}
      <PlayerAd placement={grid ? 'rectangle' : 'first'} className={grid ? 'flex-[1_1_300px]' : ''} />
    </div>
  );
}

/** A separate grid row, outside all the links and play buttons on the cards. */
export function CardGridItems({ children, filtered = false }: { children: ReactElement[]; filtered?: boolean }) {
  const section = useListeningSection('grid');
  if (!section || filtered || children.length < 6) return children;
  const items = children.slice();
  const at = items.length >= 18 ? 12 : items.length;
  const row = items.length >= 18 ? 'col-span-full ot-grid-break' : 'col-span-full';
  items.splice(at, 0, <li key="listening-section" className={row}>{section}</li>);
  return items;
}
