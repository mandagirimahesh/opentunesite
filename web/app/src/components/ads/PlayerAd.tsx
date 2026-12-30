import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import './playerAds.css';

// The display units used by site/assets/ads.js. No track, account or search
// information is passed to AdSense.
const client = 'ca-pub-2648616140569696';
const units = {
  first: { mobile: '9872663039', tablet: '8657297053', desktop: '8446854549' },
  second: { mobile: '9970378723', tablet: '8657297053', desktop: '7503997483' },
  rectangle: { mobile: '6923066061', tablet: '1241841466', desktop: '6190915815' },
  queue: { mobile: '6923066061', tablet: '1241841466', desktop: '4507609533' },
};
type Placement = keyof typeof units;

export const PlayerAds = createContext<'off' | 'paused' | 'page' | 'queue'>('off');

export function canShowPlayerAds(path: string, desktop: boolean) {
  return import.meta.env.PROD && !desktop && window.top === window &&
    location.origin === 'https://playmorefree.netlify.app' && location.pathname === '/player/' &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl &&
    /^\/(home|new|search|album|artist|playlist|browse|library|replay|spotify)(\/|$)/.test(path);
}

let loader: Promise<void> | undefined;
// When the shared script is blocked, release space even for offscreen slots.
const useLoaderFailed = create<boolean>(() => false);
function loadAdSense() {
  // Share one request across routes, including a blocked or failed script.
  return loader ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client;
    script.onload = () => resolve();
    script.onerror = () => {
      useLoaderFailed.setState(true);
      reject(new Error('AdSense unavailable'));
    };
    document.head.append(script);
  });
}

function requestAd(host: HTMLElement, placement: Placement, compact: boolean) {
  // Resolve the size once, when this slot becomes visible. Keep shallow
  // screens and the outer breaks in song lists compact.
  if (!compact && window.innerWidth < 768 && window.innerHeight >= 600 && placement !== 'queue') {
    placement = 'rectangle';
  }
  const rectangle = placement === 'rectangle' || placement === 'queue';
  const device = window.innerWidth >= 1100 && (rectangle || host.clientWidth >= 728)
    ? 'desktop' : window.innerWidth >= 768 ? 'tablet' : 'mobile';
  const ad = document.createElement('ins');
  ad.className = 'adsbygoogle';
  ad.dataset.adClient = client;
  ad.dataset.adSlot = units[placement][device];
  if (rectangle) host.style.maxWidth = '336px';
  // Expand to the available column, never to the viewport or across the sidebar.
  ad.style.cssText = 'display:block;width:100%;height:' + (rectangle ? '250px' : device === 'mobile' ? '100px' : '90px');
  host.append(ad);
  const api = window as Window & { adsbygoogle?: { push(options: object): void } };
  api.adsbygoogle ??= [];
  api.adsbygoogle.push({});
}

/** Only insert an ins when it is ready to be requested. Other slots must
 * not pick up a hidden or offscreen node when they push to the shared queue. */
export function PlayerAd({ placement, className = '', compact = false }: { placement: Placement; className?: string; compact?: boolean }) {
  const surface = useContext(PlayerAds);
  const active = surface === (placement === 'queue' ? 'queue' : 'page');
  const rectangle = placement === 'rectangle' || placement === 'queue';
  const host = useRef<HTMLDivElement>(null);
  const [slotFailed, setFailed] = useState(false);
  const failed = useLoaderFailed() || slotFailed;
  useEffect(() => {
    const node = host.current;
    if (!active || !node || node.childElementCount || failed) return;
    let visible = false;
    let pending = false;
    let cancelled = false;
    // Intersection alone cannot detect the opening animation or a modal on
    // top of the page. Wait for it to leave before loading any external code.
    const ready = () => {
      if (cancelled || !visible || document.hidden || !node.isConnected ||
          node.clientWidth < 250 || node.childElementCount) return false;
      const cover = document.querySelector('#ot-splash, canvas[data-opening], [aria-modal="true"]:not([data-full-screen])');
      if (cover) {
        overlays.observe(document.body, { childList: true, subtree: true });
        return false;
      }
      overlays.disconnect();
      return true;
    };
    const check = async () => {
      if (pending || !ready()) return;
      pending = true;
      try {
        await loadAdSense();
        if (!ready()) return;
        requestAd(node, placement, compact);
        stop();
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        pending = false;
      }
    };
    const intersection = new IntersectionObserver(entries => {
      visible = entries.at(-1)?.isIntersecting ?? false;
      void check();
    }, {
      root: node.closest('#scrollable-page'),
      rootMargin: placement === 'queue' ? '0px' : '180px 0px',
    });
    const resize = new ResizeObserver(check);
    const overlays = new MutationObserver(check);
    function stop() {
      cancelled = true;
      intersection.disconnect();
      resize.disconnect();
      overlays.disconnect();
      document.removeEventListener('visibilitychange', check);
    }
    intersection.observe(node);
    resize.observe(node);
    document.addEventListener('visibilitychange', check);
    return stop;
  }, [active, placement, compact, failed]);

  if (surface === 'off' || failed) return null;
  return (
    <aside className={'ot-ad-slot ' + className} aria-label="Advertisements" data-placement={placement} data-compact={compact || undefined}>
      <span className="type-callout text-secondary">Advertisements</span>
      <div ref={host} style={{ minHeight: rectangle ? 250 : undefined, maxWidth: rectangle ? 336 : 970 }} />
    </aside>
  );
}
