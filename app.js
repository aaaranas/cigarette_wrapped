/* Cigarette Wrapped — your year in cigarettes, as a story. All data stays in the browser. */
(() => {
  "use strict";

  // ---------- constants (sources in README) ----------
  const MIN_PER_CIG_SMOKING = 6;     // ~5–7 minutes to smoke one cigarette
  const MIN_LIFE_LOST_PER_CIG = 20;  // Jackson et al., Addiction (UCL), 2024: ~17 men, ~22 women
  const TAR_MG_PER_CIG = 10;         // typical labelled tar yield; real intake varies
  const CIGS_PER_PACK = 20;
  const WAKING_HOURS = 16;
  const STORE_KEY = "cigwrapped:v2";

  const CURRENCIES = {
    PHP: "₱", USD: "$", EUR: "€", GBP: "£", CAD: "$", AUD: "$", INR: "₹", JPY: "¥",
  };

  // persona copy: one observation, one practical note. No jokes at the reader's expense.
  const MOMENTS = {
    coffee: { label: "Morning coffee", persona: "The Early Riser",
      blurb: "Your first cigarette comes with the first coffee. How soon you smoke after waking is one of the clearest signs of nicotine dependence, which makes the morning routine the place to start changing things.",
      curve: [0, 1, 9, 6, 4, 3, 3, 2] },
    meals: { label: "After meals", persona: "The After-Dinner Smoker",
      blurb: "A meal isn't finished until you've stepped outside. Getting up from the table and doing something else with your hands breaks that link faster than willpower alone.",
      curve: [0, 1, 3, 4, 8, 3, 8, 3] },
    work: { label: "Work breaks", persona: "The Break-Taker",
      blurb: "Your cigarettes keep time with the working day. The break is the real habit: keep the walk and the fresh air, drop the cigarette.",
      curve: [0, 1, 4, 7, 7, 8, 3, 1] },
    drinks: { label: "With drinks", persona: "The Social Smoker",
      blurb: "For you, drinking and smoking arrive together. Nights out are where quit attempts most often slip, so they are the ones to plan for first.",
      curve: [1, 0, 1, 2, 2, 4, 8, 9] },
    stress: { label: "Under stress", persona: "The Pressure Valve",
      blurb: "You reach for one when things get tense. Part of the relief is nicotine easing the withdrawal that built up since the last cigarette, which is why smokers' baseline stress tends to fall after quitting.",
      curve: [0, 2, 5, 7, 6, 8, 6, 3] },
    night: { label: "Late at night", persona: "The Night Owl",
      blurb: "Most of your smoking happens after dark, when the day is done and nobody needs anything from you. A craving usually fades within minutes if you let it pass.",
      curve: [6, 3, 1, 2, 2, 3, 6, 9] },
    driving: { label: "While driving", persona: "The Driver",
      blurb: "The car is where you light up. Take the lighter and ashtray out of it: removing the cue is one of the simplest ways to break a trigger.",
      curve: [0, 2, 8, 4, 4, 8, 4, 2] },
    // night shift (assumes roughly 10pm–7am); curves follow the DAY_BLOCKS 3-hour slots
    preShift: { group: "shift", label: "Before shift", persona: "The Pre-Shift Smoker",
      blurb: "You light up on the way in, before the night starts. Swap it for something else that says 'shift starting', like a coffee or a short walk, and you keep the ritual without the smoke.",
      curve: [1, 0, 0, 0, 0, 0, 3, 9] },
    firstBreak: { group: "shift", label: "First break", persona: "The First-Break Regular",
      blurb: "The first break of the night comes with a cigarette. Spend it somewhere smoking isn't easy, or with a coworker who doesn't smoke, and the habit loses its spot.",
      curve: [9, 2, 0, 0, 0, 0, 0, 3] },
    shiftLunch: { group: "shift", label: "Lunch", persona: "The Midnight Luncher",
      blurb: "Your meal break ends outside. Cravings tend to hit harder when you're tired, so have food and water ready for the break instead of heading straight for the door.",
      curve: [6, 8, 1, 0, 0, 0, 0, 0] },
    secondBreak: { group: "shift", label: "Second break", persona: "The Second Wind",
      blurb: "The second break gets you through to the end of the shift, and the cigarette is often about staying awake. A cold drink, a snack or a few minutes of air can do the same job.",
      curve: [1, 9, 3, 0, 0, 0, 0, 0] },
    afterShift: { group: "shift", label: "After shift", persona: "The Wind-Down Smoker",
      blurb: "The shift ends and the first thing you do is light up. Nicotine is a stimulant, so a cigarette right before bed can make daytime sleep harder to get.",
      curve: [0, 1, 9, 3, 0, 0, 0, 0] },
  };
  const MOMENT_KEYS = Object.keys(MOMENTS);
  const DAY_BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  const pad2 = (n) => String(n).padStart(2, "0");
  const money = (n, cur) => CURRENCIES[cur] + fmt(n, cur === "JPY" || n >= 100 ? 0 : 2);

  const now = new Date();
  const YEAR = now.getFullYear();
  const DAYS_IN_YEAR = (YEAR % 4 === 0 && YEAR % 100 !== 0) || YEAR % 400 === 0 ? 366 : 365;
  const DAY_OF_YEAR = Math.max(1, Math.floor((now - new Date(YEAR, 0, 1)) / 864e5) + 1);
  const TODAY = now.toLocaleDateString("en-GB", { day: "numeric", month: "long" });

  // ---------- stats ----------
  // Walks every month from when you started to today. Months covered by a stretch in
  // your history use that stretch's brand, amount and price; the rest use "now".
  const mkey = (y, m) => y * 12 + m;
  // dates as YYYY-MM-DD strings; arithmetic in UTC so DST never skips a day
  const isoToTime = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  const timeToIso = (t) => new Date(t).toISOString().slice(0, 10);
  // typed dates: MM/DD/YYYY (or YYYY-MM-DD). Returns YYYY-MM-DD or null.
  function parseTypedDate(str) {
    const v = String(str || "").trim();
    let y, m, d, r;
    if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v))) [, y, m, d] = r.map(Number);
    else if ((r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v))) [, m, d, y] = r.map(Number);
    else return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return timeToIso(dt.getTime());
  }
  const isoToTyped = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return `${m}/${d}/${y}`; };
  const isoToNice = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
  const keyLabel = (k) => `${MONTHS[k % 12]} ${Math.floor(k / 12)}`;
  const brandKey = (b) => (b || "").trim().toLowerCase();

  function compute(inp) {
    const nowKey = mkey(YEAR, now.getMonth());
    const startKey = Math.min(nowKey, mkey(inp.startYear, inp.startMonth));
    const nowBrand = inp.brand || "Unnamed brand";
    const all = { cigs: 0, spent: 0, days: 0 }, yr = { cigs: 0, spent: 0, days: 0 };
    const brandsAll = new Map(), brandsYr = new Map();
    let usedHistory = false, filledFromNow = false, yrFromHistory = false;

    const tally = (map, name, cigs, k) => {
      const id = brandKey(name);
      const b = map.get(id) || { name, cigs: 0, from: k, to: k };
      b.cigs += cigs; b.from = Math.min(b.from, k); b.to = Math.max(b.to, k);
      map.set(id, b);
    };

    // what a normal day looked like in month k: the last matching stretch wins, else "now"
    const baseFor = (k) => {
      let st = null;
      for (const h of inp.history) if (k >= h.fromKey && k <= h.toKey) st = h;
      return {
        st,
        perDay: st ? st.perDay : inp.perDay,
        price: st && st.price > 0 ? st.price : inp.price,
        brand: st ? st.brand || "Unnamed brand" : nowBrand,
      };
    };
    const book = (k, brand, cigs, price, days = 0) => {
      const spent = (cigs / CIGS_PER_PACK) * price;
      all.cigs += cigs; all.spent += spent; all.days += days;
      tally(brandsAll, brand, cigs, k);
      if (Math.floor(k / 12) === YEAR) { yr.cigs += cigs; yr.spent += spent; yr.days += days; tally(brandsYr, brand, cigs, k); }
    };

    for (let k = startKey; k <= nowKey; k++) {
      const y = Math.floor(k / 12), m = k % 12;
      const days = k === nowKey ? now.getDate() : new Date(y, m + 1, 0).getDate();
      const b = baseFor(k);
      if (b.st) { usedHistory = true; if (y === YEAR) yrFromHistory = true; } else filledFromNow = true;
      book(k, b.brand, b.perDay * days, b.price, days);
    }

    // specific days: each date replaces that day's usual cigarettes with what you entered
    const byDate = new Map();
    for (const d of inp.days || []) {
      const t0 = isoToTime(d.from), t1 = isoToTime(d.to || d.from);
      for (let t = t0; t <= t1; t += 864e5) {
        const date = timeToIso(t);
        (byDate.get(date) || byDate.set(date, []).get(date)).push(d);
      }
    }
    for (const [date, entries] of byDate) {
      const [y, m] = date.split("-").map(Number);
      const k = mkey(y, m - 1);
      if (k < startKey || k > nowKey) continue;
      const b = baseFor(k);
      book(k, b.brand, -b.perDay, b.price);
      for (const d of entries) book(k, d.brand || b.brand, d.count > 0 ? d.count : b.perDay, d.price > 0 ? d.price : b.price);
      usedHistory = true; if (y === YEAR) yrFromHistory = true;
    }
    for (const map of [brandsAll, brandsYr]) for (const [id, v] of map) if (v.cigs <= 0) map.delete(id);

    const rank = (map) => [...map.values()].sort((a, b) => b.cigs - a.cigs);
    const total = yr.cigs, days = Math.max(1, yr.days);
    const hours = (total * MIN_PER_CIG_SMOKING) / 60;
    const perDayCost = (inp.perDay / CIGS_PER_PACK) * inp.price;
    const topYr = rank(brandsYr)[0] || { name: nowBrand, cigs: 0 };
    return {
      days, total, packs: total / CIGS_PER_PACK, spent: yr.spent, hours,
      lifeDays: (total * MIN_LIFE_LOST_PER_CIG) / 1440,
      tarG: (total * TAR_MG_PER_CIG) / 1000,
      perDayCost, avgPerDay: total / days,
      wakingShare: hours / (days * WAKING_HOURS),
      yearlyCost: perDayCost * 365,
      topBrand: topYr, topBrandShare: total ? topYr.cigs / total : 1,
      startKey, sinceLabel: keyLabel(startKey),
      // where this year's count begins: 1 January, or your start month if you started this year
      yrFrom: startKey >= mkey(YEAR, 0) ? `1 ${MONTHS[startKey % 12]}` : "1 Jan",
      yrFromLong: startKey >= mkey(YEAR, 0) ? `${MONTHS[startKey % 12]} ${YEAR}` : "1 January",
      yearsSmoking: all.days / 365.25,
      lifetimeCigs: all.cigs,
      lifetimePacks: all.cigs / CIGS_PER_PACK,
      lifetimeSpent: all.spent,
      lifetimeLifeDays: (all.cigs * MIN_LIFE_LOST_PER_CIG) / 1440,
      brandsAll: rank(brandsAll),
      usedHistory, filledFromNow, yrFromHistory, dayCount: byDate.size,
    };
  }

  function rhythm(moments, perDay) {
    const w = [3, 2, 1];
    const sum = Array(8).fill(0);
    moments.forEach((m, i) => MOMENTS[m].curve.forEach((v, j) => (sum[j] += v * w[i])));
    const tot = sum.reduce((a, b) => a + b, 0) || 1;
    return sum.map((v) => (v / tot) * perDay);
  }

  // years a brand was smoked, e.g. "2016–2019" or "2020–now"
  function brandSpan(b) {
    const a = Math.floor(b.from / 12), z = b.to === mkey(YEAR, now.getMonth()) ? "now" : Math.floor(b.to / 12);
    return a === z ? `${a}` : `${a}–${z}`;
  }
  const brandPct = (b, total) => (b.cigs / total < 0.01 ? "<1" : fmt((b.cigs / total) * 100)) + "%";
  const IG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>';

  // ---------- markup helpers ----------
  const count = (n, d = 0, pre = "", suf = "") =>
    `<span data-count="${n}" data-dec="${d}" data-pre="${esc(pre)}" data-suf="${esc(suf)}">${esc(pre)}${fmt(n, d)}${esc(suf)}</span>`;
  const eyebrow = (label) => `<div class="eyebrow mono r"><span>${label}</span><span>{{NUM}}</span></div>`;

  // a grid of squares, `on` of them filled
  function cells(total, on, cols, { gap = 2, anim = true } = {}) {
    const step = Math.max(1, Math.min(8, 900 / Math.max(1, on)));
    let h = "";
    for (let i = 0; i < total; i++) h += i < on ? `<i class="on" style="--i:${i}"></i>` : "<i></i>";
    return `<div class="cells ${anim ? "anim" : ""}" style="--cols:${cols};--g:${gap}px;--step:${step}ms" aria-hidden="true">${h}</div>`;
  }

  // ---------- slides ----------
  function buildSlides(inp, s) {
    const name = inp.name ? esc(inp.name) : "";
    const brand = esc(s.topBrand.name);
    const ph = window.findPhBrand?.(s.topBrand.name);
    const top = MOMENTS[inp.moments[0]];
    const cur = inp.currency;
    const out = [];
    let i = 0;
    const add = (o) => out.push({ ...o, n: ++i });

    // 01 cover
    add({ theme: "ember", dur: 5000, html: () => `
      ${eyebrow("Your year")}
      <div class="fig r" style="--d:.15">${YEAR}</div>
      <div class="serif-xl r" style="--d:.3">Wrapped</div>
      <p class="copy gap-l r" style="--d:.6">${name ? `${name}, this` : "This"} is your year in cigarettes, from ${s.yrFromLong} to ${TODAY}.</p>
      <p class="mono push r" style="--d:1">Tap right to continue. Hold to pause.</p>` });

    // 02 count + pack grid
    const unit = Math.max(1, Math.ceil(s.packs / 360));
    const packCells = Math.ceil(s.packs / unit);
    add({ theme: "ink", dur: 7000, html: () => `
      ${eyebrow("Cigarettes")}
      <div class="fig ac r" style="--d:.15">${count(s.total)}</div>
      <div class="sub gap-s r" style="--d:.3">cigarettes since ${s.yrFromLong}.</div>
      <p class="copy gap r" style="--d:.5">That's <b>${fmt(s.packs)} packs</b>, or one cigarette every <b>${fmt((WAKING_HOURS * 60) / s.avgPerDay)} minutes</b> you're awake.</p>
      <div class="gap-l r" style="--d:.5">
        ${cells(packCells, packCells, 24)}
        <div class="legend"><span>1 square = ${unit === 1 ? "1 pack" : unit + " packs"}</span><span>${fmt(s.packs)} packs</span></div>
      </div>
      <p class="note">${s.yrFromHistory ? "From your history and current habit" : `${inp.perDay} a day`}, ${s.days} days so far this year.</p>` });

    // 03 time + year grid
    const daysSmoking = s.hours / 24;
    add({ theme: "paper", dur: 7000, html: () => `
      ${eyebrow("Time")}
      <div class="fig r" style="--d:.15">${count(Math.round(s.hours))}</div>
      <div class="sub gap-s r" style="--d:.3">hours spent smoking.</div>
      <p class="copy gap r" style="--d:.5">That's <b>${fmt(daysSmoking, 1)} days</b> back to back, or about <b>1 in every ${fmt(1 / s.wakingShare)}</b> of your waking hours.</p>
      <div class="gap-l r" style="--d:.5">
        ${cells(DAYS_IN_YEAR, Math.round(daysSmoking), 25)}
        <div class="legend"><span>1 square = 1 day of ${YEAR}</span><span>${fmt(daysSmoking, 1)} days</span></div>
      </div>
      <p class="note">Assumes about ${MIN_PER_CIG_SMOKING} minutes per cigarette.</p>` });

    // 04 brand
    add({ theme: "cobalt", dur: 6500, html: () => `
      ${eyebrow("Top brand")}
      <div class="head l r" style="--d:.15">${brand}</div>
      ${ph ? `<p class="mono gap r" style="--d:.35">Made by ${esc(ph.maker)}</p>` : ""}
      <ul class="rows push r" style="--d:.6">
        <li><span class="k">Packs of it</span><span class="v">${fmt(s.topBrand.cigs / CIGS_PER_PACK)}</span></li>
        <li><span class="k">Share of your year</span><span class="v">${fmt(s.topBrandShare * 100)}%</span></li>
        <li><span class="k">Per day now</span><span class="v">${inp.perDay}</span></li>
        <li><span class="k">Cost per day now</span><span class="v">${money(s.perDayCost, cur)}</span></li>
      </ul>` });

    // 05 moments + rhythm
    const r = rhythm(inp.moments, inp.perDay);
    const maxR = Math.max(...r);
    const peak = r.indexOf(maxR);
    add({ theme: "ash", dur: 7500,
      onEnter: (el) => el.querySelectorAll(".bars i").forEach((b) => (b.style.height = b.dataset.h + "%")),
      onLeave: (el) => el.querySelectorAll(".bars i").forEach((b) => (b.style.height = "0")),
      html: () => `
      ${eyebrow("When")}
      <ol class="ranked">${inp.moments.map((m, j) => `
        <li class="r" style="--d:${0.15 + j * 0.15}"><span class="n">${pad2(j + 1)}</span><span class="t">${MOMENTS[m].label}</span></li>`).join("")}
      </ol>
      <div class="push r" style="--d:.5">
        <p class="copy">Busiest hours: <b>${DAY_BLOCKS[peak]}–${DAY_BLOCKS[(peak + 1) % 8]}</b>.</p>
        <div class="bars gap">${r.map((v, j) => `<i class="${j === peak ? "top" : ""}" data-h="${Math.max(2, (v / maxR) * 100)}" style="--i:${j}"></i>`).join("")}</div>
        <div class="bars-x">${DAY_BLOCKS.map((b) => `<span>${b}</span>`).join("")}</div>
      </div>
      <p class="note">Ranking is yours. Hour-by-hour shape is estimated from it.</p>` });

    // 06 persona
    add({ theme: "ink", dur: 8000, html: () => `
      ${eyebrow("Your type")}
      <p class="mono r" style="--d:.15">Based on: ${top.label}</p>
      <div class="head l ac gap r" style="--d:.3">${top.persona}</div>
      <p class="copy push r" style="--d:.6">${top.blurb}</p>` });

    // 07 money
    add({ theme: "ember", dur: 7500, html: () => `
      ${eyebrow("Spent")}
      <div class="fig m r" style="--d:.15">${count(Math.round(s.spent), 0, CURRENCIES[cur])}</div>
      <div class="sub gap-s r" style="--d:.3">on cigarettes so far this year.</div>
      <ul class="rows push r" style="--d:.6">
        <li><span class="k">Per day</span><span class="v">${money(s.perDayCost, cur)}</span></li>
        <li><span class="k">Per week</span><span class="v">${money(s.perDayCost * 7, cur)}</span></li>
        <li><span class="k">Per month</span><span class="v">${money(s.perDayCost * 30.4, cur)}</span></li>
        <li><span class="k">Full year at this rate</span><span class="v">${money(s.yearlyCost, cur)}</span></li>
      </ul>` });

    // 08 tar
    add({ theme: "tobacco", dur: 6500, html: () => `
      ${eyebrow("Tar")}
      <div class="fig ac r" style="--d:.15">${count(Math.round(s.tarG), 0, "", "g")}</div>
      <div class="sub gap-s r" style="--d:.3">of tar drawn into your lungs.</div>
      <p class="copy gap r" style="--d:.5">About the weight of <b>${fmt(Math.max(1, s.tarG / 4))} sugar cubes</b>. Some is breathed back out; the rest settles in your airways.</p>
      <p class="note">Based on about ${TAR_MG_PER_CIG} mg of tar per cigarette, a typical labelled yield. Real intake depends on how you smoke.</p>` });

    // 09 life
    add({ theme: "ink", dur: 8000, html: () => `
      ${eyebrow("Life")}
      <p class="copy r" style="--d:.15">Each cigarette shortens life by about ${MIN_LIFE_LOST_PER_CIG} minutes. This year, that adds up to</p>
      <div class="fig ac gap r" style="--d:.35">${count(s.lifeDays, 1)}</div>
      <div class="sub gap-s r" style="--d:.5">days.</div>
      <div class="gap-l r" style="--d:.6">
        ${cells(DAYS_IN_YEAR, Math.round(s.lifeDays), 25)}
        <div class="legend"><span>1 square = 1 day</span><span>${fmt(s.lifeDays, 1)} days</span></div>
      </div>
      <p class="note">Jackson et al., Addiction (UCL), 2024: about 17 minutes per cigarette for men, 22 for women.</p>` });

    // 10 lifetime
    add({ theme: "cobalt", dur: 7000, html: () => `
      ${eyebrow(`All time, since ${s.sinceLabel}`)}
      <div class="head r" style="--d:.15">${fmt(s.yearsSmoking, 1)} years.</div>
      <ul class="rows big push r" style="--d:.4">
        <li><span class="k">Cigarettes</span><span class="v">${fmt(s.lifetimeCigs)}</span></li>
        <li><span class="k">Packs</span><span class="v">${fmt(s.lifetimePacks)}</span></li>
        <li><span class="k">Spent</span><span class="v ac">${money(s.lifetimeSpent, cur)}</span></li>
        <li><span class="k">Life lost, est.</span><span class="v">${fmt(s.lifetimeLifeDays / 30.4, 1)} mo</span></li>
      </ul>
      <p class="note">${s.usedHistory
        ? (s.filledFromNow ? "From your history. Months you didn't describe use your current habit and price." : "From the history you entered.")
        : "At your current habit and today's price. Add earlier stretches for a more accurate total."}</p>` });

    // all-time brands
    const ranked = s.brandsAll.slice(0, 5);
    const topCigs = ranked[0] ? ranked[0].cigs : 1;
    const nowK = mkey(YEAR, now.getMonth());

    add({ theme: "ink", dur: 8000,
      onEnter: (el) => el.querySelectorAll(".share i").forEach((b) => (b.style.width = b.dataset.w + "%")),
      onLeave: (el) => el.querySelectorAll(".share i").forEach((b) => (b.style.width = "0")),
      html: () => `
      ${eyebrow("Brands, all time")}
      <div class="head r" style="--d:.15">${s.brandsAll.length === 1 ? "One brand." : `${s.brandsAll.length} brands.`}</div>
      <ol class="ranked brands gap-l">${ranked.map((b, j) => `
        <li class="r" style="--d:${0.3 + j * 0.12}">
          <span class="n">${pad2(j + 1)}</span><span class="t">${esc(b.name)}</span>
          <span class="meta"><span>${brandSpan(b)}</span><span>${fmt(b.cigs)} cigs · ${brandPct(b, s.lifetimeCigs)}</span></span>
          <span class="share"><i data-w="${(b.cigs / topCigs) * 100}" style="--i:${j}"></i></span>
        </li>`).join("")}
      </ol>
      <button class="btn-inline r" style="--d:.9" id="top5Btn">${IG_ICON}Share my top ${ranked.length}</button>
      <p class="note">${s.brandsAll.length > 5 ? `Top 5 of ${s.brandsAll.length}. ` : ""}${s.usedHistory ? `Built from your history${s.dayCount ? `, including ${s.dayCount} specific day${s.dayCount > 1 ? "s" : ""}` : ""}.` : "Add earlier stretches in your answers to see how your brands changed."}</p>` });

    // 11 quit attempts
    const q = inp.quits;
    add({ theme: "ash", dur: 6500, html: () => `
      ${eyebrow("Quit attempts")}
      <div class="fig r" style="--d:.15;font-size:clamp(150px,52vw,260px)">${q}</div>
      <div class="head gap r" style="--d:.35">${q === 0 ? "Not yet." : q === 1 ? "One try." : `${q} tries.`}</div>
      <p class="copy push r" style="--d:.6">${q > 0
        ? "Most people who stop for good tried several times first. Each attempt shows you which situations are hardest, and that's what the next one is built on."
        : `Most people who stop for good needed more than one go. ${YEAR + 1} can be the first.`}</p>` });

    // 12 next year
    add({ theme: "paper", dur: 9000, html: () => `
      ${eyebrow(`${YEAR + 1}`)}
      <p class="copy r" style="--d:.15">Stop on 1 January and you keep</p>
      <div class="fig s ac gap-s r" style="--d:.3">${money(s.yearlyCost, cur)}</div>
      <p class="copy gap r" style="--d:.45">Your body starts recovering within minutes.</p>
      <ul class="timeline gap r" style="--d:.6">
        <li><span>20 minutes</span><span>Heart rate and blood pressure drop.</span></li>
        <li><span>12 hours</span><span>Carbon monoxide in the blood returns to normal.</span></li>
        <li><span>2–12 weeks</span><span>Circulation improves and lung function increases.</span></li>
        <li><span>1 year</span><span>Heart disease risk is about half a smoker's.</span></li>
        <li><span>10 years</span><span>Lung cancer death risk is about half a smoker's.</span></li>
      </ul>
      <p class="note">World Health Organization, "Health benefits of smoking cessation".</p>` });

    // 13 receipt
    add({ theme: "ember", final: true, dur: 0, html: () => `
      <div class="receipt r" style="--d:.1">
        <div class="receipt-head">
          <div class="head">${YEAR}<span class="it">Wrapped</span></div>
          <div class="meta">${name ? name + "<br>" : ""}${s.yrFrom}–${esc(TODAY)}</div>
        </div>
        <ul>
          <li><span>Cigarettes</span><i class="dots"></i><b>${fmt(s.total)}</b></li>
          <li><span>Packs</span><i class="dots"></i><b>${fmt(s.packs)}</b></li>
          <li><span>Hours smoking</span><i class="dots"></i><b>${fmt(s.hours)}</b></li>
          <li><span>Tar</span><i class="dots"></i><b>${fmt(s.tarG)} g</b></li>
          <li><span>Life lost, est.</span><i class="dots"></i><b>${fmt(s.lifeDays, 1)} days</b></li>
          <li><span>Brand</span><i class="dots"></i><b>${brand}</b></li>
          <li><span>Smoking since</span><i class="dots"></i><b>${s.sinceLabel}</b></li>
          <li><span>Type</span><i class="dots"></i><b>${top.persona}</b></li>
        </ul>
        <div class="total"><span>Total spent</span><b>${money(s.spent, cur)}</b></div>
        <div class="foot">Cigarette Wrapped. Estimates, not a diagnosis.</div>
      </div>
      <div class="final-actions r" style="--d:.3">
        <button class="btn-primary" id="igBtn">
          ${IG_ICON}
          Share to Instagram
        </button>
        <div class="links">
          <button id="saveBtn">Save image</button>
          <button id="top5LinkBtn">Top ${Math.min(5, s.brandsAll.length)}</button>
          <button id="replayBtn">Replay</button>
          <button id="editBtn">Edit answers</button>
        </div>
      </div>
      <div class="push">
        <p class="help-line">Ready to stop? Call the <b>DOH Quitline 1558</b>. It's free, with counselling from the Lung Center of the Philippines.${cur !== "PHP" ? " Outside the Philippines, call your national quitline." : ""}</p>
        <p class="warning"><span>Warning</span>Smoking causes lung cancer, heart disease and stroke.</p>
      </div>` });

    return out;
  }

  // ---------- share image (1080 × 1920, Instagram Story size) ----------
  async function renderShareImage(inp, s) {
    try {
      await loadCanvasFonts(CURRENCIES[inp.currency]);
    } catch (_) {}
    const W = 1080, H = 1920, M = 84;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const INK = "#141210", PAPER = "#f1ece2", EMBER = "#ff4f1f";
    const disp = (size, wt = 800) => { x.font = `${wt} ${size}px "Big Shoulders", "Arial Narrow", sans-serif`; };
    const serif = (size) => { x.font = `italic 400 ${size}px "Instrument Serif", Georgia, serif`; };
    const mono = (size) => { x.font = `500 ${size}px "Martian Mono", "Big Shoulders", Menlo, monospace`; if ("fontStretch" in x) x.fontStretch = "semi-condensed"; };
    const cur = inp.currency;

    x.fillStyle = EMBER; x.fillRect(0, 0, W, H);
    x.fillStyle = INK;

    // masthead
    mono(26); x.textBaseline = "alphabetic";
    x.fillText("CIGARETTE WRAPPED", M, 120);
    x.textAlign = "right"; x.fillText(`${YEAR}`, W - M, 120); x.textAlign = "left";
    x.fillRect(M, 142, W - M * 2, 3);

    // hero
    disp(400); x.fillText(fmt(s.total), M - 10, 500);
    serif(150); x.fillText(`cigarettes in ${YEAR}`, M - 4, 650);

    // receipt
    const rx = M, ry = 740, rw = W - M * 2, rh = 920;
    x.fillStyle = PAPER; x.fillRect(rx, ry, rw, rh);
    x.fillStyle = INK;
    const ix = rx + 44, iw = rw - 88;
    mono(26);
    x.fillText((inp.name ? inp.name.toUpperCase() + " · " : "") + `${s.yrFrom.toUpperCase()}–${TODAY.toUpperCase()}`, ix, ry + 70);
    x.fillRect(ix, ry + 96, iw, 3);

    const rows = [
      ["Packs", fmt(s.packs)],
      ["Hours smoking", fmt(s.hours)],
      ["Tar", fmt(s.tarG) + " g"],
      ["Life lost, est.", fmt(s.lifeDays, 1) + " days"],
      ["Brand", s.topBrand.name],
      ["Smoking since", s.sinceLabel],
      ["Type", MOMENTS[inp.moments[0]].persona],
      ["Quit attempts", String(inp.quits)],
    ];
    let y = ry + 160;
    mono(30);
    for (const [k, v] of rows) {
      const K = k.toUpperCase(); let V = v.toUpperCase();
      while (x.measureText(V).width > iw * 0.58 && V.length > 4) V = V.slice(0, -2) + "…";
      x.fillText(K, ix, y);
      x.textAlign = "right"; x.fillText(V, ix + iw, y); x.textAlign = "left";
      const a = ix + x.measureText(K).width + 14, b = ix + iw - x.measureText(V).width - 14;
      x.save(); x.globalAlpha = 0.45; for (let d = a; d < b; d += 12) x.fillRect(d, y - 6, 4, 3); x.restore();
      y += 66;
    }
    // dashed separator
    for (let d = ix; d < ix + iw; d += 18) x.fillRect(d, y - 10, 10, 3);
    y += 140;
    mono(26); x.fillText("TOTAL SPENT", ix, y);
    disp(170); x.textAlign = "right"; x.fillText(money(s.spent, cur), ix + iw, y + 10); x.textAlign = "left";

    mono(22); x.globalAlpha = 0.6;
    x.fillText("ESTIMATES, NOT A DIAGNOSIS.", ix, ry + rh - 44);
    x.globalAlpha = 1;

    // footer
    mono(24);
    quitFooter(x, mono, M, W, H);
    return c;
  }

  // shared footer: Philippine quitline + pack-style warning
  function quitFooter(x, mono, M, W, H) {
    x.save();
    x.strokeStyle = x.fillStyle; x.lineWidth = 3; x.strokeRect(M, H - 210, W - M * 2, 74);
    mono(20); x.fillText("WARNING", M + 20, H - 176);
    x.font = `800 30px "Big Shoulders", "Arial Narrow", sans-serif`;
    x.fillText("SMOKING CAUSES LUNG CANCER, HEART DISEASE AND STROKE.", M + 20, H - 147);
    mono(21); x.fillText(`READY TO STOP? DOH QUITLINE 1558 · FREE`, M, H - 80);
    x.restore();
  }

  const loadCanvasFonts = (sym) => Promise.all([
    document.fonts.load('800 100px "Big Shoulders"'), document.fonts.load(`800 100px "Big Shoulders"`, sym),
    document.fonts.load('italic 400 100px "Instrument Serif"'), document.fonts.load('500 30px "Martian Mono"'),
  ]);

  // ---------- top 5 share image ----------
  async function renderTop5Image(inp, s) {
    try { await loadCanvasFonts(CURRENCIES[inp.currency]); } catch (_) {}
    const W = 1080, H = 1920, M = 84;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const INK = "#141210", PAPER = "#f1ece2", EMBER = "#ff4f1f";
    const disp = (size, wt = 800) => { x.font = `${wt} ${size}px "Big Shoulders", "Arial Narrow", sans-serif`; };
    const serif = (size) => { x.font = `italic 400 ${size}px "Instrument Serif", Georgia, serif`; };
    const mono = (size) => { x.font = `500 ${size}px "Martian Mono", "Big Shoulders", Menlo, monospace`; if ("fontStretch" in x) x.fontStretch = "semi-condensed"; };
    const top = s.brandsAll.slice(0, 5);

    x.fillStyle = INK; x.fillRect(0, 0, W, H);
    x.fillStyle = PAPER;
    mono(26);
    x.fillText("CIGARETTE WRAPPED", M, 120);
    x.textAlign = "right"; x.fillText(`SINCE ${s.sinceLabel.toUpperCase()}`, W - M, 120); x.textAlign = "left";
    x.fillRect(M, 142, W - M * 2, 3);

    disp(230); x.fillText(`MY TOP ${top.length}`, M - 6, 380);
    x.fillStyle = EMBER; serif(170); x.fillText("cigarettes", M - 4, 520);

    // rows: fit names on one or two lines
    let y = 590;
    const rowH = top.length > 3 ? 206 : 280;
    top.forEach((b, i) => {
      x.fillStyle = i === 0 ? EMBER : PAPER;
      mono(28); x.fillText(pad2(i + 1), M, y + 62);
      const nx = M + 110, nw = W - M - nx;
      let size = 110; disp(size, 800);
      const name = b.name.toUpperCase();
      while (x.measureText(name).width > nw && size > 60) { size -= 4; disp(size, 800); }
      if (x.measureText(name).width > nw) { // still too long: truncate
        let t = name; while (x.measureText(t + "…").width > nw && t.length > 3) t = t.slice(0, -1);
        x.fillText(t + "…", nx, y + 80);
      } else x.fillText(name, nx, y + 80);
      x.fillStyle = PAPER; mono(26); x.globalAlpha = 0.8;
      x.fillText(brandSpan(b).toUpperCase(), nx, y + 130);
      x.textAlign = "right"; x.fillText(`${fmt(b.cigs)} CIGS · ${brandPct(b, s.lifetimeCigs)}`, W - M, y + 130); x.textAlign = "left";
      x.globalAlpha = 1;
      // share bar
      x.fillStyle = "#f1ece22e"; x.fillRect(nx, y + 152, nw, 10);
      x.fillStyle = i === 0 ? EMBER : PAPER; x.fillRect(nx, y + 152, Math.max(4, nw * (b.cigs / top[0].cigs)), 10);
      x.fillStyle = "#f1ece240"; x.fillRect(M, y + rowH - 34, W - M * 2, 2);
      y += rowH;
    });

    x.fillStyle = PAPER; mono(24); x.globalAlpha = 0.75;
    x.fillText(`${fmt(s.lifetimeCigs)} CIGARETTES · ${s.brandsAll.length} BRAND${s.brandsAll.length > 1 ? "S" : ""} · ESTIMATES`, M, H - 250);
    x.globalAlpha = 1;
    quitFooter(x, mono, M, W, H);
    return c;
  }

  // kind: "receipt" (summary) or "top5"
  async function makeFile(inp, s, kind = "receipt") {
    const canvas = kind === "top5" ? await renderTop5Image(inp, s) : await renderShareImage(inp, s);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const name = kind === "top5" ? `cigarette-wrapped-top5-${YEAR}.png` : `cigarette-wrapped-${YEAR}.png`;
    return new File([blob], name, { type: "image/png" });
  }
  function download(file) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  // The web can't post to Instagram directly. On phones the system share sheet lists
  // Instagram (Stories, Feed, Direct); elsewhere save the image and explain the steps.
  async function shareInstagram(inp, s, kind) {
    setPaused(true);
    const file = await makeFile(inp, s, kind);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    download(file);
    $("#sheetFile").textContent = file.name;
    $("#igSheet").hidden = false;
  }

  // ---------- fit big figures to the slide width ----------
  function fitFigs(el) {
    el.querySelectorAll(".fig").forEach((f) => {
      f.style.fontSize = "";
      const n = f.querySelector("[data-count]");
      const prev = n?.textContent;
      if (n) n.textContent = n.dataset.pre + fmt(+n.dataset.count, +n.dataset.dec) + n.dataset.suf;
      let size = parseFloat(getComputedStyle(f).fontSize);
      while (f.scrollWidth > f.clientWidth + 1 && size > 40) f.style.fontSize = (size -= 4) + "px";
      if (n) n.textContent = prev;
    });
  }

  // ---------- count-up ----------
  function runCounts(el) {
    el.querySelectorAll("[data-count]").forEach((n) => {
      const to = +n.dataset.count, dec = +n.dataset.dec, pre = n.dataset.pre, suf = n.dataset.suf;
      const t0 = performance.now() + 250, dur = 1200;
      n.textContent = pre + fmt(0, dec) + suf;
      const tick = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / dur));
        n.textContent = pre + fmt(to * (1 - Math.pow(1 - p, 4)), dec) + suf;
        if (p < 1 && el.classList.contains("active")) requestAnimationFrame(tick);
        else n.textContent = pre + fmt(to, dec) + suf;
      };
      requestAnimationFrame(tick);
    });
  }

  // ---------- story player ----------
  const story = $("#story"), slidesEl = $("#slides"), progressEl = $("#progress"), setup = $("#setup"), counter = $("#counter");
  let slides = [], idx = 0, elapsed = 0, last = 0, paused = false, raf = 0, holdTimer = 0, held = false;

  function start(inp) {
    const s = compute(inp);
    slides = buildSlides(inp, s);
    slidesEl.innerHTML = slides.map((sl) =>
      `<article class="slide th-${sl.theme}${sl.final ? " final" : ""}" aria-hidden="true">${sl.html().replace("{{NUM}}", `${pad2(sl.n)} / ${pad2(slides.length)}`)}</article>`).join("");
    progressEl.innerHTML = slides.map(() => `<div class="seg"><i></i></div>`).join("");
    setup.hidden = true; story.hidden = false;
    document.body.style.overflow = "hidden";
    $("#igBtn").onclick = () => shareInstagram(inp, s, "receipt");
    $("#saveBtn").onclick = async () => download(await makeFile(inp, s));
    $("#top5Btn").onclick = () => shareInstagram(inp, s, "top5");
    $("#top5LinkBtn").onclick = () => shareInstagram(inp, s, "top5");
    $("#replayBtn").onclick = () => go(0);
    $("#editBtn").onclick = close;
    $("#igSheet").hidden = true;
    setPaused(false);
    idx = 0; go(0);
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }

  function go(i) {
    const els = slidesEl.children;
    if (els[idx]) { els[idx].classList.remove("active"); els[idx].setAttribute("aria-hidden", "true"); slides[idx].onLeave?.(els[idx]); }
    idx = Math.max(0, Math.min(slides.length - 1, i));
    elapsed = 0;
    const el = els[idx];
    void el.offsetWidth; // restart CSS animations
    el.classList.add("active"); el.setAttribute("aria-hidden", "false");
    story.classList.toggle("at-end", !!slides[idx].final);
    story.style.setProperty("--chrome", getComputedStyle(el).color);
    counter.textContent = `${pad2(idx + 1)}/${pad2(slides.length)}`;
    slides[idx].onEnter?.(el);
    fitFigs(el);
    runCounts(el);
    [...progressEl.children].forEach((seg, j) => (seg.firstChild.style.width = j < idx ? "100%" : "0"));
  }

  function loop(t) {
    const dt = t - last; last = t;
    const sl = slides[idx];
    if (sl) {
      const bar = progressEl.children[idx].firstChild;
      if (!sl.dur) bar.style.width = "100%";
      else if (!paused) {
        elapsed += dt;
        const p = Math.min(1, elapsed / sl.dur);
        bar.style.width = p * 100 + "%";
        if (p >= 1) go(idx + 1);
      }
    }
    raf = requestAnimationFrame(loop);
  }

  function setPaused(p) {
    paused = p;
    const b = $("#pauseBtn");
    b.setAttribute("aria-label", p ? "Play" : "Pause");
    b.innerHTML = p
      ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5v13L14 8z" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2v12M12 2v12" stroke="currentColor" stroke-width="2.4"/></svg>';
  }
  function close() { cancelAnimationFrame(raf); story.hidden = true; setup.hidden = false; document.body.style.overflow = ""; }

  function bindTap(btn, dir) {
    btn.addEventListener("pointerdown", () => { held = false; holdTimer = setTimeout(() => { held = true; setPaused(true); }, 220); });
    const up = () => { clearTimeout(holdTimer); if (held) setPaused(false); };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("click", () => { if (held) { held = false; return; } go(idx + dir); });
  }
  bindTap($("#tapLeft"), -1);
  bindTap($("#tapRight"), 1);
  $("#pauseBtn").onclick = () => setPaused(!paused);
  $("#closeBtn").onclick = close;
  $("#igClose").onclick = () => ($("#igSheet").hidden = true);
  document.addEventListener("keydown", (e) => {
    if (story.hidden) return;
    if (e.key === "ArrowRight") go(idx + 1);
    else if (e.key === "ArrowLeft") go(idx - 1);
    else if (e.key === " ") { e.preventDefault(); setPaused(!paused); }
    else if (e.key === "Escape") close();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) last = performance.now(); });

  // ---------- form ----------
  const form = $("#form");
  const chipsEl = $("#chips");
  const errEl = $("#formError");
  const stretchesEl = $("#stretches");
  let picked = ["coffee"];

  $("#yearLabel").textContent = YEAR;
  $("#editionLabel").textContent = `Edition ${YEAR}`;
  $("#brandList").innerHTML = (window.PH_BRANDS || []).flatMap((g) => g.brands.flatMap((b) =>
    [b.name, ...b.variants.map((v) => `${b.name} ${v}`)].map((n) => `<option value="${esc(n)}"></option>`))).join("");
  const monthOptions = (sel) => MONTHS.map((m, i) => `<option value="${i}" ${i === sel ? "selected" : ""}>${m}</option>`).join("");
  form.elements.startMonth.innerHTML = monthOptions(0);
  form.elements.startYear.max = YEAR;

  // ----- chips
  function renderChips() {
    const chip = (k) => {
      const r = picked.indexOf(k);
      const on = r > -1;
      return `<button type="button" class="chip" data-k="${k}" aria-pressed="${on}" ${!on && picked.length >= 3 ? "disabled" : ""}>
        <span class="rank">${on ? r + 1 : "+"}</span>${MOMENTS[k].label}</button>`;
    };
    const general = MOMENT_KEYS.filter((k) => !MOMENTS[k].group), shift = MOMENT_KEYS.filter((k) => MOMENTS[k].group === "shift");
    chipsEl.innerHTML = general.map(chip).join("") +
      `<span class="chip-group mono">Shift work</span>` + shift.map(chip).join("");
  }
  chipsEl.addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    const k = b.dataset.k, r = picked.indexOf(k);
    if (r > -1) picked.splice(r, 1); else if (picked.length < 3) picked.push(k);
    renderChips();
  });

  // ----- smoking history (stretches)
  function stretchHTML(h = {}, n = 1) {
    const sym = form.elements.currency.value;
    return `<div class="stretch">
      <div class="stretch-top"><span class="mono">Stretch ${pad2(n)}</span><button type="button" class="stretch-remove">Remove</button></div>
      <div class="stretch-grid">
        <div><span class="sl">From</span><span class="month-year">
          <select data-f="fromM" aria-label="From month">${monthOptions(h.fromM ?? 0)}</select>
          <input data-f="fromY" type="number" inputmode="numeric" placeholder="Year" value="${h.fromY ?? ""}" aria-label="From year"></span></div>
        <div><span class="sl">To</span><span class="month-year">
          <select data-f="toM" aria-label="To month">${monthOptions(h.toM ?? 11)}</select>
          <input data-f="toY" type="number" inputmode="numeric" placeholder="Year" value="${h.toY ?? ""}" aria-label="To year"></span></div>
        <label class="wide"><span class="sl">Brand</span>
          <input data-f="brand" type="text" maxlength="32" list="brandList" placeholder="e.g. Fortune Red" value="${esc(h.brand ?? "")}"></label>
        <label><span class="sl">Per day</span>
          <input data-f="perDay" type="number" inputmode="numeric" min="1" max="100" placeholder="10" value="${h.perDay ?? ""}"></label>
        <label><span class="sl">Price per pack, ${sym}</span>
          <input data-f="price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="same as now" value="${h.price ?? ""}"></label>
      </div>
    </div>`;
  }
  function renumber() { stretchesEl.querySelectorAll(".stretch-top .mono").forEach((el, i) => (el.textContent = `Stretch ${pad2(i + 1)}`)); }
  function addStretch(h) {
    stretchesEl.insertAdjacentHTML("beforeend", stretchHTML(h, stretchesEl.children.length + 1));
    renumber();
  }
  $("#addStretch").addEventListener("click", () => {
    addStretch({ fromY: +form.elements.startYear.value || "" });
    stretchesEl.lastElementChild.querySelector('[data-f="brand"]').focus();
  });
  stretchesEl.addEventListener("click", (e) => {
    if (!e.target.closest(".stretch-remove")) return;
    e.target.closest(".stretch").remove(); renumber();
  });
  form.elements.currency.addEventListener("change", () => {
    const sym = form.elements.currency.value;
    document.querySelectorAll('.stretch [data-f="price"]').forEach((el) => (el.previousElementSibling.textContent = `Price per pack, ${sym}`));
  });
  // ----- specific days
  const daysEl = $("#days");
  const isoToday = `${YEAR}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  function dayHTML(d = {}) {
    const sym = form.elements.currency.value;
    const dateField = (f, label, val, ph) => `
        <label><span class="sl">${label}</span>
          <input data-f="${f}" class="date-typed" type="text" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="${ph}" value="${esc(isoToTyped(val))}">
          <span class="date-hint mono" aria-live="polite"></span></label>`;
    return `<div class="stretch day">
      <div class="stretch-top"><span class="mono">Days</span><button type="button" class="stretch-remove">Remove</button></div>
      <div class="stretch-grid">
        ${dateField("from", "From", d.from ?? d.date, "MM/DD/YYYY")}
        ${dateField("to", "To <em>optional</em>", d.to, "same day")}
        <label class="wide"><span class="sl">What you smoked</span>
          <input data-f="brand" type="text" maxlength="32" list="brandList" placeholder="e.g. Camel Yellow" value="${esc(d.brand ?? "")}"></label>
        <label><span class="sl">Per day</span>
          <input data-f="count" type="number" inputmode="numeric" min="1" max="200" placeholder="usual" value="${d.count ?? ""}"></label>
        <label><span class="sl">Price per pack, ${sym}</span>
          <input data-f="price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="usual" value="${d.price ?? ""}"></label>
      </div>
    </div>`;
  }
  // auto-insert slashes while typing digits, and show how the date was read
  function updateHint(input) {
    const hint = input.nextElementSibling, v = input.value.trim();
    if (!v) { hint.textContent = ""; hint.classList.remove("bad"); return; }
    const iso = parseTypedDate(v);
    hint.textContent = iso ? isoToNice(iso) : v.length >= 8 ? "Use MM/DD/YYYY" : "";
    hint.classList.toggle("bad", !iso && v.length >= 8);
  }
  function onDateInput(e) {
    const el = e.target;
    if (!el.classList.contains("date-typed")) return;
    if (!/^delete/.test(e.inputType || "") && !el.value.includes("-")) {
      const digits = el.value.replace(/\D/g, "").slice(0, 8);
      let out = digits.slice(0, 2);
      if (digits.length > 2) out += "/" + digits.slice(2, 4);
      if (digits.length > 4) out += "/" + digits.slice(4);
      if (digits.length === 2 || digits.length === 4) out += "/";
      el.value = out;
    }
    updateHint(el);
  }
  function renumberDays() { daysEl.querySelectorAll(".stretch-top .mono").forEach((el, i) => (el.textContent = `Days ${pad2(i + 1)}`)); }
  function addDay(d) {
    daysEl.insertAdjacentHTML("beforeend", dayHTML(d)); renumberDays();
    daysEl.lastElementChild.querySelectorAll(".date-typed").forEach(updateHint);
  }
  daysEl.addEventListener("input", onDateInput);
  $("#addDay").addEventListener("click", () => { addDay(); daysEl.lastElementChild.querySelector('[data-f="from"]').focus(); });
  daysEl.addEventListener("click", (e) => {
    if (!e.target.closest(".stretch-remove")) return;
    e.target.closest(".stretch").remove(); renumberDays();
  });
  function readDays() {
    return [...daysEl.children].map((el) => {
      const v = (f) => el.querySelector(`[data-f="${f}"]`).value.trim();
      return { fromText: v("from"), toText: v("to"), from: parseTypedDate(v("from")), to: v("to") ? parseTypedDate(v("to")) : null,
        brand: v("brand"), count: v("count") === "" ? null : Math.round(+v("count")), price: v("price") === "" ? null : +v("price") };
    });
  }

  function readStretches() {
    return [...stretchesEl.children].map((el) => {
      const v = (f) => el.querySelector(`[data-f="${f}"]`).value.trim();
      return { fromM: +v("fromM"), fromY: Math.round(+v("fromY")), toM: +v("toM"), toY: Math.round(+v("toY")),
        brand: v("brand"), perDay: Math.round(+v("perDay")), price: v("price") === "" ? null : +v("price") };
    });
  }

  // ----- restore saved answers
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved) {
      if (saved.startYear == null && saved.years) { saved.startYear = YEAR - saved.years; saved.startMonth = 0; }
      for (const [k, v] of Object.entries(saved)) if (form.elements[k] && !["moments", "history"].includes(k)) form.elements[k].value = v;
      if (Array.isArray(saved.moments)) picked = saved.moments.filter((m) => MOMENTS[m]).slice(0, 3);
      if (Array.isArray(saved.historyRaw)) saved.historyRaw.forEach(addStretch);
      if (Array.isArray(saved.daysRaw)) saved.daysRaw.forEach(addDay);
    }
  } catch (_) {}
  renderChips();

  // ----- submit
  function validate(f, raw, days) {
    const perDay = Math.round(+f.perDay.value), price = +f.price.value;
    const startY = Math.round(+f.startYear.value), startM = +f.startMonth.value;
    const startK = mkey(startY, startM), nowK = mkey(YEAR, now.getMonth());
    if (!(perDay >= 1 && perDay <= 100)) return "Cigarettes a day should be between 1 and 100.";
    if (!(startY >= 1940 && startY <= YEAR)) return `Enter the year you started, between 1940 and ${YEAR}.`;
    if (startK > nowK) return "Your start date is in the future.";
    if (!(price > 0)) return "Enter the price of a pack.";
    for (const [i, h] of raw.entries()) {
      const n = `Stretch ${i + 1}`;
      if (!h.fromY || !h.toY) return `${n}: enter both years.`;
      if (mkey(h.fromY, h.fromM) > mkey(h.toY, h.toM)) return `${n}: "From" is after "To".`;
      if (mkey(h.fromY, h.fromM) < startK) return `${n} starts before you started smoking. Move the start date or the stretch.`;
      if (mkey(h.fromY, h.fromM) > nowK) return `${n} is in the future.`;
      if (!(h.perDay >= 1 && h.perDay <= 100)) return `${n}: cigarettes a day should be between 1 and 100.`;
      if (h.price !== null && !(h.price >= 0)) return `${n}: check the price.`;
    }
    for (const [i, d] of days.entries()) {
      const n = `Days ${i + 1}`;
      if (!d.fromText) return `${n}: type the first date, as MM/DD/YYYY.`;
      if (!d.from) return `${n}: "${d.fromText}" isn't a date. Use MM/DD/YYYY.`;
      if (d.toText && !d.to) return `${n}: "${d.toText}" isn't a date. Use MM/DD/YYYY.`;
      if (d.to && d.to < d.from) return `${n}: "To" is before "From".`;
      if ((d.to || d.from) > isoToday) return `${n} goes past today.`;
      const [y, m] = d.from.split("-").map(Number);
      if (mkey(y, m - 1) < startK) return `${n} starts before you started smoking.`;
      if (d.count !== null && !(d.count >= 1 && d.count <= 200)) return `${n}: how many should be between 1 and 200.`;
      if (d.price !== null && !(d.price >= 0)) return `${n}: check the price.`;
    }
    if (!picked.length) return "Pick at least one time you smoke most.";
    return "";
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    const raw = readStretches();
    const days = readDays();
    const problem = validate(f, raw, days);
    errEl.hidden = !problem; errEl.textContent = problem;
    if (problem) { errEl.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    const inp = {
      name: f.name.value.trim(),
      perDay: Math.round(+f.perDay.value), price: +f.price.value,
      startYear: Math.round(+f.startYear.value), startMonth: +f.startMonth.value,
      currency: CURRENCIES[f.currency.value] ? f.currency.value : "PHP",
      brand: f.brand.value.trim(), moments: picked.slice(),
      quits: Math.max(0, Math.round(+f.quits.value || 0)),
      history: raw.map((h) => ({ ...h, fromKey: mkey(h.fromY, h.fromM), toKey: mkey(h.toY, h.toM) })),
      days: days.map(({ from, to, brand, count, price }) => ({ from, to, brand, count, price })),
    };
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ ...inp, history: undefined, days: undefined, historyRaw: raw, daysRaw: days.map(({ from, to, brand, count, price }) => ({ from, to, brand, count, price })) })); } catch (_) {}
    start(inp);
  });
})();
