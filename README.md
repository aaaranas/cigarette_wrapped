# Cigarette Wrapped

A year-in-review story for smokers, in the style of the year-end "Wrapped" recaps music apps do: bold full-screen slides, numbers that count up, a "top 5", a personality type, and a card you can share at the end. It's honest about cost and health, and it ends on what quitting would give back.

It's a static site with no build step and no dependencies, and it installs as a PWA. To run it locally, serve the folder with `python3 -m http.server` and open http://localhost:8000. Opening `index.html` directly from disk won't work, because asset paths are absolute and service workers need HTTP. Nothing leaves your device: answers are kept only in `localStorage`.

## The story (14 slides)

1. Intro
2. Total cigarettes so far this year, plus a rack of cigarettes (one per pack)
3. Minutes spent smoking
4. Top brand, plus a playful "top X% of smokers" estimate
5. Top 5 smoke breaks
6. Daily rhythm chart and peak hours
7. Smoker personality, with an animated colour aura
8. Money spent, and what it could have bought instead
9. Tar inhaled
10. Life lost
11. Lifetime totals
12. Quit attempts
13. Bonus track: next year smoke-free (money kept, recovery timeline)
14. Summary card with **Share to Instagram**, **Save image** (1080×1920 PNG, Story size), **Replay** and **Edit**, plus links to quit help

Controls: tap right or left to move forward or back, hold to pause, use ← → / Space / Esc, or the pause button.

## Assumptions and sources

| Figure | Value | Source |
|---|---|---|
| Life lost per cigarette | ~20 min | Jackson et al., *Addiction* (UCL), 2024: ~17 min for men, ~22 min for women |
| Time to smoke one cigarette | ~6 min | Common estimate (5–7 min) |
| Tar per cigarette | ~10 mg | Typical labelled ISO yield; real intake varies |
| Recovery timeline | — | WHO, "Health benefits of smoking cessation" |
| "Top X%", top-5 shares 2–5, daily rhythm shape | — | Playful estimates derived from your answers, and labelled as such in the app |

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
