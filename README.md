# Cigarette Wrapped

A year-in-review story for smokers, in the style of the year-end "Wrapped" recaps music apps do: bold full-screen slides, numbers that count up, a ranked list, a smoker type, and a receipt you can share at the end. It's honest about cost and health, and it ends on what quitting would give back.

It's a static site with no build step and no dependencies, and it installs as a PWA. To run it locally, serve the folder with `python3 -m http.server` and open http://localhost:8000. Opening `index.html` directly from disk won't work, because asset paths are absolute and service workers need HTTP. Nothing leaves your device: answers are kept only in `localStorage`.

## The story (13 slides)

1. Cover
2. Cigarettes so far this year, with a grid where one square is one pack
3. Hours spent smoking, on a grid where one square is one day of the year
4. Top brand, with packs, cigarettes and cost per day
5. When you smoke: your top 3 in your own order, plus a chart of your busiest hours
6. Your type, based on your #1 moment: one observation and one practical tip
7. Money spent per day, week, month and full year
8. Tar
9. Life lost, on the day grid
10. All-time totals
11. Quit attempts
12. Next year smoke-free: money kept and the WHO recovery timeline
13. Receipt-style summary with **Share to Instagram**, **Save image** (1080×1920 PNG, Story size), **Replay** and **Edit answers**

Controls: tap right or left to move forward or back, hold to pause, use ← → / Space / Esc, or the pause button.

## Design

- **Type:** Archivo, a variable-width font. It's condensed for the big figures and headlines and normal width for body text. IBM Plex Mono is used for labels, data and source notes. Both are self-hosted in `fonts/` under the SIL Open Font License, so they work offline.
- **Colour:** flat fields only: ink, paper, ember, tobacco, cobalt and ash. There are no gradients, glows or blurred shapes.
- **Graphics:** made from the data itself (pack and day grids, the hour chart, data rows) rather than decoration.
- **Copy:** plain and specific. Every estimate says what it's based on, right on the slide.

## Assumptions and sources

| Figure | Value | Source |
|---|---|---|
| Life lost per cigarette | ~20 min | Jackson et al., *Addiction* (UCL), 2024: ~17 min for men, ~22 min for women |
| Time to smoke one cigarette | ~6 min | Common estimate (5–7 min) |
| Tar per cigarette | ~10 mg | Typical labelled ISO yield; real intake varies |
| Recovery timeline | — | WHO, "Health benefits of smoking cessation" |
| Busiest-hours chart | — | Estimated from the moments you pick, and labelled as such in the app |

"This year" counts from January 1 to today.

## Philippine brand catalog

`brands.js` lists cigarette brands sold in the Philippines, grouped by maker. They show up as suggestions in the brand field. Picking one on a fresh form sets the currency to PHP, and the brand slide shows who makes it.

- **PMFTC** (Philip Morris–Fortune Tobacco): Marlboro, Fortune, Hope, Champion, Philip Morris, Chesterfield, More, Jackpot, Bowling Gold
- **JTI** (including the former Mighty Corp.): Winston, Mevius, Camel, Mighty, Marvels

Brands and makers come from [Wikipedia: PMFTC](https://en.wikipedia.org/wiki/PMFTC), [Tobacco Tactics: Philippines](https://www.tobaccotactics.org/article/philippines-country-profile/) and [Tobacco Asia: JTI Philippines](https://www.tobaccoasia.com/features/jti-philippines-a-hub-for-asia-and-beyond/). The variant names are common ones, but no source lists them all, so the list isn't complete. Add to it in `brands.js`; any brand can also just be typed in.

## Sharing to Instagram

The web can't post to Instagram directly; Instagram has no web API for it. So **Share to Instagram** works like this:

- **On phones (iOS Safari, Android Chrome):** it opens the system share sheet with the 1080×1920 card attached. Choose Instagram, then Stories, Feed or Direct.
- **On desktop, or browsers that can't share files:** it saves the PNG and shows the steps for posting it from your phone.

## Deploying to Vercel (PWA)

1. Import this repository in Vercel. Framework preset: **Other**. Leave the build command empty and keep the output directory as the project root.
2. Deploy. Vercel serves over HTTPS, which installing a PWA requires.

PWA files:

| File | Purpose |
|---|---|
| `manifest.webmanifest` | App name, colours, standalone display, icons |
| `sw.js` | Service worker: precaches the app so it works offline; pages are fetched network-first, assets cache-first with a background refresh |
| `icons/` | 192 and 512 icons, a maskable 512 icon for Android, the iOS touch icon and the favicon |
| `vercel.json` | Stops `sw.js` and the manifest from being cached, so updates reach users; serves the manifest with the right content type |

**After each deploy that changes files, bump `VERSION` in `sw.js`** (for example `cw-v2`). That lets installed copies drop their old cache.

To install the app: on Android Chrome, use the menu, then **Install app**. On iOS Safari, use Share, then **Add to Home Screen**.
