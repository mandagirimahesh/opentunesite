// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { Track } from '@/data/music/types';
import { usePlayer } from '@/state/player';
import { TrackList } from './TrackList';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('./TrackMenu', () => ({ TrackMenu: () => null, useTrackContextMenu: () => ({}) }));

const tracks: Track[] = Array.from({ length: 120 }, (_, i) => ({
  title: `Song ${i + 1}`, videoId: `track${i}`, artists: [], album: null,
  durationSec: 180, explicit: false, thumbnail: null, index: null, plays: null,
}));
const play = (n: number) => document.querySelector<HTMLButtonElement>(`button[aria-label="Play Song ${n}"]`)!;
const insert = () => document.getElementById('break');

let root: ReturnType<typeof createRoot>;
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

function setup() {
  const page = document.createElement('div');
  page.id = 'scrollable-page';
  Object.defineProperty(page, 'offsetHeight', { value: 300 });
  document.body.append(page);
  root = createRoot(page);
  const onNearEnd = vi.fn();
  usePlayer.setState({ queue: [], index: -1, shuffle: false });
  const render = (length: number, offset = 0, enabled = true, multiple = false) => act(() => root.render(
    <TrackList
      tracks={tracks.slice(offset, offset + length)}
      variant="album"
      queue={tracks}
      source={{ type: 'other', title: 'Test' }}
      onNearEnd={onNearEnd}
      intermission={enabled && (multiple ? [1, 2, 3].map(i => <aside key={i} />) : <aside id="break" />)}
    />,
  ));
  return { page, onNearEnd, render };
}

it('keeps three ad breaks outside the song tables and preserves playback across all boundaries', () => {
  const { render, page } = setup();
  render(37, 0, true, true);
  expect(page.querySelectorAll('aside')).toHaveLength(1);
  render(38, 0, true, true);
  expect(page.querySelectorAll('aside')).toHaveLength(2);
  render(120, 0, true, true);
  expect(page.querySelectorAll('aside')).toHaveLength(3);
  expect(page.querySelector('[role="table"] aside')).toBeNull();
  for (const n of [12, 13, 32, 33, 56, 57]) {
    act(() => play(n).click());
    expect(usePlayer.getState().index).toBe(n - 1);
    expect(usePlayer.getState().queue).toHaveLength(120);
  }
});

it('keeps a single insert outside both song tables and preserves numbering and queue indexes', () => {
  const { render } = setup();
  render(5);
  expect(insert()).toBeNull();
  render(6);
  expect(insert()!.nextElementSibling).toBeNull();
  const original = insert();
  render(17);
  expect(insert()!.nextElementSibling).toBeNull();
  render(18, 5);
  expect(insert()).toBe(original);
  expect(insert()!.closest('[role="table"]')).toBeNull();
  expect(insert()!.previousElementSibling!.querySelectorAll('button')).toHaveLength(12);
  expect(insert()!.nextElementSibling!.querySelectorAll('button')).toHaveLength(6);
  expect(play(18).parentElement!.textContent).toBe('13');
  act(() => play(18).click());
  const { queue, index } = usePlayer.getState();
  expect(queue[index]?.track.videoId).toBe(tracks[17]!.videoId);
  expect(queue).toHaveLength(tracks.length);
  render(18, 5, false);
  expect(insert()).toBeNull();
  expect(document.querySelectorAll('[role="table"]')).toHaveLength(1);
});

it('virtualizes only the tail and keeps the insert mounted while scrolling to the last track', () => {
  const { page, render, onNearEnd } = setup();
  render(120);
  const original = insert();
  expect(original).toBeTruthy();
  expect(play(13)).toBeTruthy();
  expect(play(120)).toBeNull();
  expect(onNearEnd).not.toHaveBeenCalled();
  act(() => {
    page.scrollTop = 108 * 46 - 300;
    page.dispatchEvent(new Event('scroll'));
  });
  expect(insert()).toBe(original);
  expect(play(12)).toBeTruthy();
  expect(play(13)).toBeNull();
  expect(onNearEnd).toHaveBeenCalledTimes(1);
  act(() => play(120).click());
  const { queue, index } = usePlayer.getState();
  expect(queue[index]?.track.videoId).toBe(tracks[119]!.videoId);
});

it('recalculates the virtual range when content above the tail expands', () => {
  const { page, render } = setup();
  const remeasure: (() => void)[] = [];
  vi.stubGlobal('ResizeObserver', class {
    notify: () => void;
    constructor(notify: () => void) { this.notify = notify; }
    observe(target: Element) { if (target !== page) remeasure.push(this.notify); }
    unobserve() {}
    disconnect() {}
  });
  render(120);
  const tail = insert()!.nextElementSibling!.firstElementChild!;
  act(() => {
    page.scrollTop = 1200;
    page.dispatchEvent(new Event('scroll'));
  });
  expect(play(13)).toBeNull();
  Object.defineProperty(tail, 'offsetTop', { value: 1200 });
  act(() => remeasure.forEach(fn => fn()));
  expect(play(13)).toBeTruthy();
});
