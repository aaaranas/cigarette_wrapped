/* Cigarette brands sold in the Philippines, grouped by manufacturer.
   Major brands verified against PMFTC / JTI public brand lists (see README).
   Variant names are the commonly sold ones and not exhaustive; the brand
   field in the app also accepts anything typed in. */
window.PH_BRANDS = [
  { maker: "PMFTC (Philip Morris–Fortune Tobacco)", brands: [
    { name: "Marlboro", variants: ["Red", "Gold", "Ice Blast", "Black Menthol", "Double Burst", "Purple Fusion", "Summer Splash", "Tropical Splash"] },
    { name: "Fortune", variants: ["International Red", "Menthol"] },
    { name: "Hope", variants: ["Luxury Menthol 100s"] },
    { name: "Champion", variants: ["Red", "Menthol"] },
    { name: "Philip Morris", variants: ["Red", "Blue"] },
    { name: "Chesterfield", variants: ["Red", "Blue"] },
    { name: "More", variants: ["Menthol 120s"] },
    { name: "Jackpot", variants: ["Red", "Menthol"] },
    { name: "Bowling Gold", variants: ["Filter"] },
  ] },
  { maker: "JTI (Japan Tobacco International, incl. former Mighty Corp.)", brands: [
    { name: "Winston", variants: ["Red", "Blue", "Menthol", "Purple Frost"] },
    { name: "Mevius", variants: ["Original", "Menthol"] },
    { name: "Camel", variants: ["Yellow", "Blue"] },
    { name: "Mighty", variants: ["Red", "Menthol"] },
    { name: "Marvels", variants: ["Red", "Menthol"] },
  ] },
];

window.findPhBrand = function (text) {
  const t = String(text || "").toLowerCase().trim();
  if (!t) return null;
  for (const g of window.PH_BRANDS)
    for (const b of g.brands)
      if (t === b.name.toLowerCase() || t.startsWith(b.name.toLowerCase() + " "))
        return { maker: g.maker, brand: b.name };
  return null;
};
