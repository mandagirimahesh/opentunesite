// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { canShowPlayerAds, PlayerAd, PlayerAds } from './PlayerAd';
import { CardGridItems } from './ListeningSection';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot>;
let intersections: Set<(seen: boolean) => void>;
let resizes: Set<() => void>;
const scriptSelector = 'script[src*="adsbygoogle.js"]';

beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement('main')));
  intersections = new Set();
  resizes = new Set();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private callback: IntersectionObserverCallback) {}
    notify = (seen: boolean) => this.callback([{ isIntersecting: seen } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    observe() { intersections.add(this.notify); }
    disconnect() { intersections.delete(this.notify); }
  });
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: () => void) {}
    observe() { resizes.add(this.callback); }
    disconnect() { resizes.delete(this.callback); }
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  document.head.querySelectorAll(scriptSelector).forEach(el => el.remove());
});

it('allows only production music screens on this site, respecting the desktop host and GPC', () => {
  vi.stubEnv('PROD', true);
  vi.stubGlobal('location', new URL('https://playmorefree.netlify.app/player/#/home'));
  expect(canShowPlayerAds('/home', false)).toBe(true);
  expect(canShowPlayerAds('/album/id', false)).toBe(true);
  expect(canShowPlayerAds('/home', true)).toBe(false);
  for (const path of ['/settings', '/settings/discord', '/extension', '/telegram', '/debug', '/invite/test']) {
    expect(canShowPlayerAds(path, false)).toBe(false);
  }
  vi.stubGlobal('navigator', { globalPrivacyControl: true });
  expect(canShowPlayerAds('/replay', false)).toBe(false);
  vi.stubGlobal('navigator', {});
  for (const url of ['http://localhost:5173/player/', 'https://preview.netlify.app/player/', 'https://playmorefree.netlify.app/']) {
    vi.stubGlobal('location', new URL(url));
    expect(canShowPlayerAds('/home', false)).toBe(false);
  }
});

it('keeps a separate row between cards and omits it for filters, short lists and disabled ads', () => {
  const render = (count: number, filtered = false, enabled = true) => act(() => root.render(
    <PlayerAds value={enabled ? 'page' : 'off'}>
      <ul>
        <CardGridItems filtered={filtered}>
          {Array.from({ length: count }, (_, i) => <li key={i}><a href="#">{i + 1}</a></li>)}
        </CardGridItems>
      </ul>
    </PlayerAds>,
  ));
  render(22);
  const slot = document.querySelector('.ot-ad-slot')!;
  expect(slot.closest('li')?.previousElementSibling?.textContent).toBe('12');
  expect(slot.closest('li')?.nextElementSibling?.textContent).toBe('13');
  expect(slot.closest('a')).toBeNull();
  expect(document.querySelectorAll('a')).toHaveLength(22);
  render(22, true);
  expect(document.querySelector('.ot-ad-slot')).toBeNull();
  render(5);
  expect(document.querySelector('.ot-ad-slot')).toBeNull();
  render(22, false, false);
  expect(document.querySelector('ul')?.children).toHaveLength(22);
  expect(document.querySelector(scriptSelector)).toBeNull();
});

it('waits for visibility, width and setup, loads once, cancels stale slots and never refreshes mounted ads', async () => {
  const render = (surface: 'page' | 'paused' | 'queue') => act(() => root.render(
    <StrictMode>
      <PlayerAds value={surface}>
        <PlayerAd placement="first" />
        <PlayerAd placement="second" />
        <PlayerAd placement="queue" />
      </PlayerAds>
    </StrictMode>,
  ));
  const push = vi.fn();
  vi.stubGlobal('adsbygoogle', { push });
  vi.stubGlobal('innerWidth', 1280);
  const splash = document.body.appendChild(document.createElement('div'));
  splash.id = 'ot-splash';
  const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(0);
  // Never let a test fetch an external script, even if the DOM runner enables resources.
  const append = vi.spyOn(document.head, 'append').mockImplementation(() => {});
  const visible = () => intersections.forEach(fn => fn(true));
  render('page');
  visible();
  expect(append).not.toHaveBeenCalled();
  width.mockReturnValue(800);
  resizes.forEach(fn => fn());
  expect(append).not.toHaveBeenCalled();
  splash.remove();
  await vi.waitFor(() => expect(append).toHaveBeenCalledTimes(1));
  const script = append.mock.calls[0]![0] as HTMLScriptElement;
  expect(script.src).toBe('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2648616140569696');
  render('paused');
  await act(async () => { script.dispatchEvent(new Event('load')); });
  expect(push).not.toHaveBeenCalled();
  render('page');
  await act(async () => visible());
  const slots = () => Array.from(document.querySelectorAll('ins'), el => el.dataset.adSlot);
  expect(slots()).toEqual(['8446854549', '7503997483']);
  render('queue');
  width.mockReturnValue(280);
  await act(async () => visible());
  expect(slots()).toEqual(['8446854549', '7503997483', '4507609533']);
  render('page');
  await act(async () => {
    visible();
    resizes.forEach(fn => fn());
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(append).toHaveBeenCalledTimes(1);
  expect(push).toHaveBeenCalledTimes(3);
  expect(intersections.size).toBe(0);
  expect(resizes.size).toBe(0);

  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('innerHeight', 844);
  width.mockReturnValue(336);
  act(() => root.render(
    <PlayerAds value="page">
      <PlayerAd placement="first" />
      <PlayerAd placement="second" compact />
    </PlayerAds>,
  ));
  await act(async () => visible());
  expect(slots()).toEqual(['6923066061', '9970378723']);
  expect(Array.from(document.querySelectorAll('ins'), el => el.style.height)).toEqual(['250px', '100px']);

  push.mockImplementation(() => { throw new Error('Blocked'); });
  act(() => root.render(<PlayerAds value="page"><PlayerAd key="blocked" placement="rectangle" /></PlayerAds>));
  await act(async () => visible());
  expect(document.querySelector('.ot-ad-slot')).toBeNull();
});
