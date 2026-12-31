import { ArrowUpRight, Download, Monitor, Smartphone } from 'lucide-react';
import { Link } from 'react-router';
import { PlayerAd } from '@/components/ads/PlayerAd';
import { ListeningPlanner } from '@/components/music/ListeningPlanner';
import { config, playerGuideUrl } from '@/config';

const link = 'inline-flex items-center gap-1.5 type-body-emphasized text-key ot-link';
const layout = 'mx-(--body-gutter) grid max-w-[760px] gap-9 pt-7 pb-5';

const guides = {
  explore: {
    title: 'Explore new music',
    feature: 'New releases and recommendations',
    tips: [
      ['Start with one album', 'Turn off shuffle to hear the tracks in order. For a live recording, turn off crossfade so the transitions stay intact.'],
      ['Keep discovering', 'In the web player, open Settings → Playback and enable AutoPlay to hear similar songs when your queue ends. Turn it off for a fixed listening time.'],
    ],
    to: '/settings', action: 'Open player settings',
  },
  library: {
    title: 'Plan your offline library',
    feature: 'Your YouTube Music library and playlists',
    tips: [
      ['Save or download?', 'Saving a playlist makes it easier to find. To listen without a connection, download it in the Android app while you’re on Wi-Fi.'],
      ['Check the space first', 'A playlist of 30 four-minute tracks takes about 173 MB at 192 kbps, plus artwork. Use the planner with the total minutes to estimate a larger collection.'],
    ],
    to: '/home', action: 'Open the data planner',
  },
  search: {
    title: 'Find the right recording',
    feature: 'Music search results',
    tips: [
      ['Narrow the results', 'Combine the artist and song title. For a concert recording, add the venue or tour year. For the studio version, look under the original album.'],
      ['Check recent plays', 'If you forgot a title, look for the artist in Replay. Try the last 30 days first, then widen the date range to include older plays.'],
    ],
    to: '/replay', action: 'Open Replay',
  },
};

export function MobileGuide({ topic }: { topic: keyof typeof guides }) {
  const guide = guides[topic];
  return (
    <div className={layout}>
      <section>
        <h1 className="type-header-emphasized">{guide.title}</h1>
        <p className="mt-3 type-body-tall text-secondary">{guide.feature} require the Android app or the NepTune extension on a computer.</p>
        <ul className="mt-5 grid gap-4 type-body-tall text-secondary">
          {guide.tips.map(([title, text]) => <li key={title}><strong className="block text-primary">{title}</strong>{text}</li>)}
        </ul>
      </section>
      <PlayerAd placement="first" />
      <nav className="grid justify-items-start gap-4 rounded-[18px] bg-quinary p-5" aria-label="Listening tools">
        <Link className={link} to={guide.to}>{guide.action}</Link>
        <a className={link} href={playerGuideUrl}>Web player setup <ArrowUpRight size={16} aria-hidden="true" /></a>
      </nav>
    </div>
  );
}

/** A phone without the extension can still plan a listening session here. */
export function MobileListening() {
  return (
    <div className={layout}>
      <section>
        <p className="mb-2 flex items-center gap-2 type-callout-emphasized text-key">
          <Smartphone size={16} aria-hidden="true" /> NepTune on mobile
        </p>
        <h1 className="type-header-emphasized">Listen on the go</h1>
        <p className="mt-3 type-body-tall text-secondary">
          <a className="text-key ot-link" href="../tools/player/">Play files from your phone</a> without an extension. For music search, streaming and downloads, use the Android app.
        </p>
        <a className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-pill bg-key-bg px-5 type-body-emphasized text-white"
          href={config.androidAppUrl} target="_blank" rel="noreferrer">
          <Download size={17} aria-hidden="true" /> Get NepTune for Android
        </a>
      </section>
      <PlayerAd placement="first" />
      <section>
        <ListeningPlanner />
        <p className="mt-4 type-body-tall text-secondary">
          Two 30-minute rides on 22 workdays add up to 22 hours. At 128 kbps, that’s about 1.27 GB a month. At 320 kbps, it’s 3.17 GB.
        </p>
        <a className={link + ' mt-3'} href="../music-data-calculator/">
          Calculate monthly data use <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </section>
      <PlayerAd placement="rectangle" />
      <section>
        <h2 className="type-title-2-emphasized">Before you go offline</h2>
        <ul className="mt-4 grid gap-4 type-body-tall text-secondary">
          <li><strong className="text-primary">Download over Wi-Fi.</strong> Open the album or playlist menu in the Android app. Wait for the download to finish before leaving.</li>
          <li><strong className="text-primary">Check your storage.</strong> Ten hours of audio at 192 kbps takes about 864 MB. Leave extra space for covers and other files.</li>
          <li><strong className="text-primary">Try airplane mode.</strong> Open your downloads and play a track to check it’s saved on the phone.</li>
        </ul>
      </section>
      <PlayerAd placement="second" />
      <section className="rounded-[18px] bg-quinary p-5">
        <Monitor size={22} className="mb-3 text-key" aria-hidden="true" />
        <h2 className="type-title-2-emphasized">Listen on a computer</h2>
        <p className="my-3 type-body-tall text-secondary">Open NepTune in Chrome, Edge, Brave or Firefox on your computer. The companion extension connects the web player to your music services.</p>
        <a className={link} href={playerGuideUrl}>Web player setup <ArrowUpRight size={16} aria-hidden="true" /></a>
      </section>
    </div>
  );
}
