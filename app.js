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
  };
  const MOMENT_KEYS = Object.keys(MOMENTS);
  const DAY_BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];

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
  function compute(inp) {
    const days = DAY_OF_YEAR;
    const total = inp.perDay * days;
    const packs = total / CIGS_PER_PACK;
    const spent = packs * inp.price;
    const minutesSmoking = total * MIN_PER_CIG_SMOKING;
    const hours = minutesSmoking / 60;
    const lifeDays = (total * MIN_LIFE_LOST_PER_CIG) / 1440;
    const tarG = (total * TAR_MG_PER_CIG) / 1000;
    const perDayCost = (inp.perDay / CIGS_PER_PACK) * inp.price;
    const lifetimeCigs = inp.perDay * 365 * inp.years;
    return {
      days, total, packs, spent, hours, lifeDays, tarG, perDayCost,
      wakingShare: hours / (days * WAKING_HOURS),
      yearlyCost: perDayCost * 365,
      lifetimeCigs,
      lifetimePacks: lifetimeCigs / CIGS_PER_PACK,
      lifetimeSpent: (lifetimeCigs / CIGS_PER_PACK) * inp.price,
      lifetimeLifeDays: (lifetimeCigs * MIN_LIFE_LOST_PER_CIG) / 1440,
    };
  }

  function rhythm(moments, perDay) {
    const w = [3, 2, 1];
    const sum = Array(8).fill(0);
    moments.forEach((m, i) => MOMENTS[m].curve.forEach((v, j) => (sum[j] += v * w[i])));
    const tot = sum.reduce((a, b) => a + b, 0) || 1;
    return sum.map((v) => (v / tot) * perDay);
  }

  // ---------- markup helpers ----------
  const count = (n, d = 0, pre = "", suf = "") =>
    `<span data-count="${n}" data-dec="${d}" data-pre="${esc(pre)}" data-suf="${esc(suf)}">${esc(pre)}${fmt(n, d)}${esc(suf)}</span>`;
  const eyebrow = (label, i, n) => `<div class="eyebrow mono r"><span>${label}</span><span>${pad2(i)} / ${pad2(n)}</span></div>`;

  // a grid of squares, `on` of them filled
  function cells(total, on, cols, { gap = 2, anim = true } = {}) {
    const step = Math.max(1, Math.min(8, 900 / Math.max(1, on)));
    let h = "";
    for (let i = 0; i < total; i++) h += i < on ? `<i class="on" style="--i:${i}"></i>` : "<i></i>";
    return `<div class="cells ${anim ? "anim" : ""}" style="--cols:${cols};--g:${gap}px;--step:${step}ms" aria-hidden="true">${h}</div>`;
  }

  // ---------- slides ----------
  function buildSlides(inp, s) {
    const N = 13;
    const name = inp.name ? esc(inp.name) : "";
    const brand = inp.brand ? esc(inp.brand) : "No usual brand";
    const ph = window.findPhBrand?.(inp.brand);
    const top = MOMENTS[inp.moments[0]];
    const cur = inp.currency;
    const out = [];
    let i = 0;
    const add = (o) => out.push({ ...o, n: ++i });

    // 01 cover
    add({ theme: "ember", dur: 5000, html: () => `
      ${eyebrow("Your year", 1, N)}
      <div class="fig r" style="--d:.15">${YEAR}</div>
      <div class="head l r" style="--d:.3">Wrapped</div>
      <p class="copy gap-l r" style="--d:.6">${name ? `${name}, this` : "This"} is your year in cigarettes, from 1 January to ${TODAY}.</p>
      <p class="mono push r" style="--d:1">Tap right to continue. Hold to pause.</p>` });

    // 02 count + pack grid
    const unit = Math.max(1, Math.ceil(s.packs / 360));
    const packCells = Math.ceil(s.packs / unit);
    add({ theme: "ink", dur: 7000, html: () => `
      ${eyebrow("Cigarettes", 2, N)}
      <div class="fig ac r" style="--d:.15">${count(s.total)}</div>
      <div class="sub gap-s r" style="--d:.3">cigarettes since 1 January.</div>
      <p class="copy gap r" style="--d:.5">That's <b>${fmt(s.packs)} packs</b>, or one cigarette every <b>${fmt((WAKING_HOURS * 60) / inp.perDay)} minutes</b> you're awake.</p>
      <div class="gap-l r" style="--d:.5">
        ${cells(packCells, packCells, 24)}
        <div class="legend"><span>1 square = ${unit === 1 ? "1 pack" : unit + " packs"}</span><span>${fmt(s.packs)} packs</span></div>
      </div>
      <p class="note">${inp.perDay} a day × ${s.days} days so far this year.</p>` });

    // 03 time + year grid
    const daysSmoking = s.hours / 24;
    add({ theme: "paper", dur: 7000, html: () => `
      ${eyebrow("Time", 3, N)}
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
      ${eyebrow("Top brand", 4, N)}
      <div class="head l r" style="--d:.15">${brand}</div>
      ${ph ? `<p class="mono gap r" style="--d:.35">Made by ${esc(ph.maker)}</p>` : ""}
      <ul class="rows push r" style="--d:.6">
        <li><span class="k">Packs bought</span><span class="v">${fmt(s.packs)}</span></li>
        <li><span class="k">Cigarettes</span><span class="v">${fmt(s.total)}</span></li>
        <li><span class="k">Per day</span><span class="v">${inp.perDay}</span></li>
        <li><span class="k">Cost per day</span><span class="v">${money(s.perDayCost, cur)}</span></li>
      </ul>` });

    // 05 moments + rhythm
    const r = rhythm(inp.moments, inp.perDay);
    const maxR = Math.max(...r);
    const peak = r.indexOf(maxR);
    add({ theme: "ash", dur: 7500,
      onEnter: (el) => el.querySelectorAll(".bars i").forEach((b) => (b.style.height = b.dataset.h + "%")),
      onLeave: (el) => el.querySelectorAll(".bars i").forEach((b) => (b.style.height = "0")),
      html: () => `
      ${eyebrow("When", 5, N)}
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
      ${eyebrow("Your type", 6, N)}
      <p class="mono r" style="--d:.15">Based on: ${top.label}</p>
      <div class="head l ac gap r" style="--d:.3">${top.persona}</div>
      <p class="copy push r" style="--d:.6">${top.blurb}</p>` });

    // 07 money
    add({ theme: "ember", dur: 7500, html: () => `
      ${eyebrow("Spent", 7, N)}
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
      ${eyebrow("Tar", 8, N)}
      <div class="fig ac r" style="--d:.15">${count(Math.round(s.tarG), 0, "", "g")}</div>
      <div class="sub gap-s r" style="--d:.3">of tar drawn into your lungs.</div>
      <p class="copy gap r" style="--d:.5">About the weight of <b>${fmt(Math.max(1, s.tarG / 4))} sugar cubes</b>. Some is breathed back out; the rest settles in your airways.</p>
      <p class="note">Based on about ${TAR_MG_PER_CIG} mg of tar per cigarette, a typical labelled yield. Real intake depends on how you smoke.</p>` });

    // 09 life
    add({ theme: "ink", dur: 8000, html: () => `
      ${eyebrow("Life", 9, N)}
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
      ${eyebrow(`All time, ${inp.years} year${inp.years > 1 ? "s" : ""}`, 10, N)}
      <div class="head r" style="--d:.15">Zoom out.</div>
      <ul class="rows big push r" style="--d:.4">
        <li><span class="k">Cigarettes</span><span class="v">${fmt(s.lifetimeCigs)}</span></li>
        <li><span class="k">Packs</span><span class="v">${fmt(s.lifetimePacks)}</span></li>
        <li><span class="k">Spent</span><span class="v ac">${money(s.lifetimeSpent, cur)}</span></li>
        <li><span class="k">Life lost, est.</span><span class="v">${fmt(s.lifetimeLifeDays / 30.4, 1)} mo</span></li>
      </ul>
      <p class="note">At your current rate and today's price.</p>` });

    // 11 quit attempts
    const q = inp.quits;
    add({ theme: "ash", dur: 6500, html: () => `
      ${eyebrow("Quit attempts", 11, N)}
      <div class="fig r" style="--d:.15;font-size:clamp(150px,52vw,260px)">${q}</div>
      <div class="head gap r" style="--d:.35">${q === 0 ? "Not yet." : q === 1 ? "One try." : `${q} tries.`}</div>
      <p class="copy push r" style="--d:.6">${q > 0
        ? "Most people who stop for good tried several times first. Each attempt shows you which situations are hardest, and that's what the next one is built on."
        : `Most people who stop for good needed more than one go. ${YEAR + 1} can be the first.`}</p>` });

    // 12 next year
    add({ theme: "paper", dur: 9000, html: () => `
      ${eyebrow(`${YEAR + 1}`, 12, N)}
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
          <div class="head">${YEAR}<br>Wrapped</div>
          <div class="meta">${name ? name + "<br>" : ""}1 Jan–${esc(TODAY)}</div>
        </div>
        <ul>
          <li><span>Cigarettes</span><i class="dots"></i><b>${fmt(s.total)}</b></li>
          <li><span>Packs</span><i class="dots"></i><b>${fmt(s.packs)}</b></li>
          <li><span>Hours smoking</span><i class="dots"></i><b>${fmt(s.hours)}</b></li>
          <li><span>Tar</span><i class="dots"></i><b>${fmt(s.tarG)} g</b></li>
          <li><span>Life lost, est.</span><i class="dots"></i><b>${fmt(s.lifeDays, 1)} days</b></li>
          <li><span>Brand</span><i class="dots"></i><b>${brand}</b></li>
          <li><span>Type</span><i class="dots"></i><b>${top.persona}</b></li>
        </ul>
        <div class="total"><span>Total spent</span><b>${money(s.spent, cur)}</b></div>
        <div class="foot">Cigarette Wrapped. Estimates, not a diagnosis.</div>
      </div>
      <div class="final-actions r" style="--d:.3">
        <button class="btn-primary" id="igBtn">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor"/></svg>
          Share to Instagram
        </button>
        <div class="links">
          <button id="saveBtn">Save image</button>
          <button id="replayBtn">Replay</button>
          <button id="editBtn">Edit answers</button>
        </div>
      </div>
      <p class="help-line push">Ready to stop? Free help at <a href="https://smokefree.gov" target="_blank" rel="noopener">smokefree.gov</a> or 1-800-QUIT-NOW in the US, or your national quitline.</p>
      <div class="sheet" id="igSheet" hidden>
        <div class="head">Image saved.</div>
        <ol>
          <li>Open Instagram and tap +</li>
          <li>Choose Story or Post</li>
          <li>Pick cigarette-wrapped-${YEAR}.png from your photos</li>
        </ol>
        <p>On a computer, send the image to your phone first, or open this site on your phone to share directly.</p>
        <button class="btn-primary" id="igClose">Done</button>
      </div>` });

    return out;
  }

  // ---------- share image (1080 × 1920, Instagram Story size) ----------
  async function renderShareImage(inp, s) {
    try {
      await Promise.all([
        document.fonts.load('850 100px "Archivo"'), document.fonts.load('500 30px "Plex Mono"'),
        document.fonts.load(`500 30px "Plex Mono"`, CURRENCIES[inp.currency]),
        document.fonts.load('850 100px "Archivo"', CURRENCIES[inp.currency]),
      ]);
    } catch (_) {}
    const W = 1080, H = 1920, M = 84;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const INK = "#141210", PAPER = "#f1ece2", EMBER = "#ff4f1f";
    const disp = (size, wt = 850) => { x.font = `extra-condensed ${wt} ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`; if ("fontStretch" in x) x.fontStretch = "extra-condensed"; };
    const mono = (size) => { x.font = `500 ${size}px "Plex Mono", Menlo, monospace`; if ("fontStretch" in x) x.fontStretch = "normal"; };
    const cur = inp.currency;

    x.fillStyle = EMBER; x.fillRect(0, 0, W, H);
    x.fillStyle = INK;

    // masthead
    mono(26); x.textBaseline = "alphabetic";
    x.fillText("CIGARETTE WRAPPED", M, 120);
    x.textAlign = "right"; x.fillText(`${YEAR}`, W - M, 120); x.textAlign = "left";
    x.fillRect(M, 142, W - M * 2, 3);

    // hero
    disp(340); x.fillText(fmt(s.total), M - 12, 470);
    disp(96, 800); x.fillText("CIGARETTES", M, 616);
    disp(96, 800); x.fillText(`IN ${YEAR}`, M, 704);

    // receipt
    const rx = M, ry = 790, rw = W - M * 2, rh = 900;
    x.fillStyle = PAPER; x.fillRect(rx, ry, rw, rh);
    x.fillStyle = INK;
    const ix = rx + 44, iw = rw - 88;
    mono(26);
    x.fillText((inp.name ? inp.name.toUpperCase() + " · " : "") + `1 JAN–${TODAY.toUpperCase()}`, ix, ry + 70);
    x.fillRect(ix, ry + 96, iw, 3);

    const rows = [
      ["Packs", fmt(s.packs)],
      ["Hours smoking", fmt(s.hours)],
      ["Tar", fmt(s.tarG) + " g"],
      ["Life lost, est.", fmt(s.lifeDays, 1) + " days"],
      ["Brand", inp.brand || "No usual brand"],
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
    mono(30); x.fillText("TOTAL SPENT", ix, y);
    disp(150); x.textAlign = "right"; x.fillText(money(s.spent, cur), ix + iw, y); x.textAlign = "left";

    mono(22); x.globalAlpha = 0.6;
    x.fillText("ESTIMATES, NOT A DIAGNOSIS.", ix, ry + rh - 44);
    x.globalAlpha = 1;

    // footer
    mono(24);
    x.fillText(`READY TO STOP IN ${YEAR + 1}? SMOKEFREE.GOV`, M, H - 92);
    return c;
  }

  async function makeFile(inp, s) {
    const canvas = await renderShareImage(inp, s);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    return new File([blob], `cigarette-wrapped-${YEAR}.png`, { type: "image/png" });
  }
  function download(file) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  // The web can't post to Instagram directly. On phones the system share sheet lists
  // Instagram (Stories, Feed, Direct); elsewhere save the image and explain the steps.
  async function shareInstagram(inp, s) {
    const file = await makeFile(inp, s);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    download(file);
    $("#igSheet").hidden = false;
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
      `<article class="slide th-${sl.theme}${sl.final ? " final" : ""}" aria-hidden="true">${sl.html()}</article>`).join("");
    progressEl.innerHTML = slides.map(() => `<div class="seg"><i></i></div>`).join("");
    setup.hidden = true; story.hidden = false;
    document.body.style.overflow = "hidden";
    $("#igBtn").onclick = () => shareInstagram(inp, s);
    $("#saveBtn").onclick = async () => download(await makeFile(inp, s));
    $("#replayBtn").onclick = () => go(0);
    $("#editBtn").onclick = close;
    $("#igClose").onclick = () => ($("#igSheet").hidden = true);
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
  let picked = ["coffee"];

  $("#yearLabel").textContent = YEAR;
  $("#editionLabel").textContent = `Edition ${YEAR}`;
  $("#brandList").innerHTML = (window.PH_BRANDS || []).flatMap((g) => g.brands.flatMap((b) =>
    [b.name, ...b.variants.map((v) => `${b.name} ${v}`)].map((n) => `<option value="${esc(n)}"></option>`))).join("");

  function renderChips() {
    chipsEl.innerHTML = MOMENT_KEYS.map((k) => {
      const r = picked.indexOf(k);
      const on = r > -1;
      return `<button type="button" class="chip" data-k="${k}" aria-pressed="${on}" ${!on && picked.length >= 3 ? "disabled" : ""}>
        <span class="rank">${on ? r + 1 : "+"}</span>${MOMENTS[k].label}</button>`;
    }).join("");
  }
  chipsEl.addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    const k = b.dataset.k, r = picked.indexOf(k);
    if (r > -1) picked.splice(r, 1); else if (picked.length < 3) picked.push(k);
    renderChips();
  });

  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved) {
      for (const [k, v] of Object.entries(saved)) if (form.elements[k] && k !== "moments") form.elements[k].value = v;
      if (Array.isArray(saved.moments)) picked = saved.moments.filter((m) => MOMENTS[m]).slice(0, 3);
    }
  } catch (_) {}
  renderChips();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    const perDay = Math.round(+f.perDay.value), years = Math.round(+f.years.value), price = +f.price.value;
    const problem =
      !(perDay >= 1 && perDay <= 100) ? "Cigarettes a day should be between 1 and 100." :
      !(years >= 1 && years <= 80) ? "Years smoking should be between 1 and 80." :
      !(price > 0) ? "Enter the price of a pack." :
      !picked.length ? "Pick at least one time you smoke most." : "";
    errEl.hidden = !problem; errEl.textContent = problem;
    if (problem) return;
    const inp = {
      name: f.name.value.trim(), perDay, years, price,
      currency: CURRENCIES[f.currency.value] ? f.currency.value : "PHP",
      brand: f.brand.value.trim(), moments: picked.slice(),
      quits: Math.max(0, Math.round(+f.quits.value || 0)),
    };
    try { localStorage.setItem(STORE_KEY, JSON.stringify(inp)); } catch (_) {}
    start(inp);
  });
})();
