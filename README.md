# Cigarette Wrapped

A year-in-review story for smokers, in the style of the year-end "Wrapped" recaps music apps do: bold full-screen slides, numbers that count up, a "top 5", a personality type, and a card you can share at the end. It's honest about cost and health, and it ends on what quitting would give back.

It's a static site with no build step and no dependencies. Open `index.html` in a browser, or serve the folder (`python3 -m http.server`). Nothing leaves your device: answers are kept only in `localStorage`.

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
14. Summary card with **Share** (1080×1920 PNG via the share sheet, or a download), **Replay** and **Edit**, plus links to quit help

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
