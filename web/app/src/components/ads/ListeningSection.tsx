import { useContext, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { ListeningPlanner } from '@/components/music/ListeningPlanner';
import { PlayerAd, PlayerAds } from './PlayerAd';

/** Return null outside the web player so a song table or grid stays intact. */
export function useListeningSection() {
  if (useContext(PlayerAds) === 'off') return null;
  return [
    <PlayerAd key="first" placement="first" compact className="mx-(--body-gutter) my-9" />,
    <PlayerAd key="second" placement="second" className="mx-(--body-gutter) my-9" />,
    <PlayerAd key="third" placement="first" compact className="mx-(--body-gutter) my-9" />,
  ];
}

export function PlannerPlacement() {
  return (
    <div className="flex flex-wrap items-center gap-8">
      <div className="min-w-0 flex-[2_1_440px]"><ListeningPlanner /></div>
      <PlayerAd placement="rectangle" className="flex-[1_1_300px]" />
    </div>
  );
}

/** A separate grid row, outside all the links and play buttons on the cards. */
export function CardGridItems({ children, filtered = false }: { children: ReactElement[]; filtered?: boolean }) {
  const enabled = useContext(PlayerAds) !== 'off' && !filtered && children.length >= 6;
  const marker = useRef<HTMLLIElement>(null);
  const [columns, setColumns] = useState(4);
  useLayoutEffect(() => {
    const grid = marker.current?.parentElement;
    if (!enabled || !grid) return;
    const measure = () => {
      const tracks = getComputedStyle(grid).gridTemplateColumns;
      if (tracks && tracks !== 'none') setColumns(tracks.trim().split(/\s+/).length);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [enabled]);
  if (!enabled) return children;
  // Count complete rows in the actual grid, including when a side panel opens.
  const items = children.slice();
  const first = Math.max(3, Math.ceil(6 / columns)) * columns;
  const step = Math.max(5, Math.ceil(10 / columns)) * columns;
  for (let i = 3; i >= 0; i--) {
    const at = first + step * i;
    if (i > 0 && at + columns > children.length) continue;
    items.splice(at, 0,
      <li key={'placement-' + i} ref={i === 0 ? marker : undefined} className="ot-grid-break col-span-full min-w-0">
        {i === 1 ? <PlannerPlacement /> : <PlayerAd placement={i === 2 ? 'second' : 'first'} className="my-4" />}
      </li>,
    );
  }
  return items;
}
