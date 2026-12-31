# PlayMoreFree branch launch

## Preview checks

Run `node scripts/prepare-encoder.mjs` and `node scripts/site-index.mjs` from the repository root before serving site/. The first command verifies both encoder files against pinned hashes. For an offline build pass the extracted package's dist/esm directory as its argument. The encoder is [@ffmpeg/core 0.12.10](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10) (GPL-2.0-or-later). Review [upstream source and build materials](https://github.com/ffmpegwasm/ffmpeg.wasm) and corresponding source availability before distribution.

Run `node scripts/check-music-tools.mjs` with Playwright and Chrome available. Check the Netlify preview on a phone as well. Try a short recording you own, export MP3, reload with queue saving enabled, then disable saving and confirm the queue stays erased on reload. Check the separate /player/ route with and without the extension. Confirm ad slots never cover controls.

## After release

1. Submit the production sitemap to Search Console and inspect a localized page and its English equivalent. Keep previews out of search.
2. Record a two-week baseline for organic clicks and mobile ad earnings per thousand impressions. Test one placement change at a time. Revert if mobile controls become harder to use.
3. Record a short demonstration with your own voice. Show how to trim a pause and export a ringtone. Link directly to /tools/ringtone/ with a distinct campaign tag per channel.
4. Share the demo where community rules permit. For directory submissions describe the local editor separately from the extension-based web player.
5. Review search queries weekly. Prioritize pages with impressions and few clicks.
