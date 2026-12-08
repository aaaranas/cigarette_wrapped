/* Cigarette Wrapped — your year in smoke, as a story. All data stays in the browser. */
(() => {
  "use strict";

  // ---------- constants (sources in README) ----------
  const MIN_PER_CIG_SMOKING = 6;     // ~5–7 minutes to smoke one cigarette
  const MIN_LIFE_LOST_PER_CIG = 20;  // UCL / Journal of Addiction, 2024 (~17 men, ~22 women)
  const TAR_MG_PER_CIG = 10;         // typical labelled tar yield; real intake varies
  const CIGS_PER_PACK = 20;
  const STORE_KEY = "cigwrapped:v1";

  const CURRENCIES = {
    USD: { sym: "$", rate: 1, locale: "en-US" },
    EUR: { sym: "€", rate: 0.92, locale: "de-DE" },
    GBP: { sym: "£", rate: 0.79, locale: "en-GB" },
    CAD: { sym: "$", rate: 1.37, locale: "en-CA" },
    AUD: { sym: "$", rate: 1.52, locale: "en-AU" },
    PHP: { sym: "₱", rate: 57, locale: "en-PH" },
    INR: { sym: "₹", rate: 84, locale: "en-IN" },
    JPY: { sym: "¥", rate: 150, locale: "ja-JP" },
  };

  // rough USD prices for the "instead you could have…" slide
  const INSTEAD = [
    { e: "🍕", usd: 18, label: "large pizzas" },
    { e: "🎟️", usd: 120, label: "concert tickets" },
    { e: "📺", usd: 12, label: "months of streaming" },
    { e: "✈️", usd: 600, label: "weekend getaways" },
  ];

  const MOMENTS = {
    coffee: { label: "Morning coffee", ico: "☕", persona: "The Sunrise Ritualist",
      blurb: "Before the inbox, before the world: you and the first light of the day. Your lungs are morning people too, they'd just like a different ritual.",
      aura: ["#ffc864", "#ff5b1f", "#f037a5"], curve: [0, 1, 9, 6, 4, 3, 3, 2] },
    meals: { label: "After meals", ico: "🍽️", persona: "The Digestif",
      blurb: "For you, a meal isn't over until something's on fire. Three courses: main, dessert, smoke.",
      aura: ["#c6f432", "#2de2a6", "#ffc864"], curve: [0, 1, 3, 4, 8, 3, 8, 3] },
    work: { label: "Work breaks", ico: "💼", persona: "The Break Room Regular",
      blurb: "You know every security guard, every loading dock, every bench with a view of the parking lot. Your calendar has invisible meetings.",
      aura: ["#2d46b9", "#7b2ff7", "#2de2a6"], curve: [0, 1, 4, 7, 7, 8, 3, 1] },
    drinks: { label: "With drinks", ico: "🍻", persona: "The Ashtray Socialite",
      blurb: "One drink in and you're out on the patio making friends with strangers. Your best conversations smell like smoke.",
      aura: ["#f037a5", "#7b2ff7", "#ff5b1f"], curve: [1, 0, 1, 2, 2, 4, 8, 9] },
    stress: { label: "Stress", ico: "🌪️", persona: "The Pressure Valve",
      blurb: "Deadline? Smoke. Argument? Smoke. Email with 'quick question'? Smoke. You use cigarettes to breathe, which is ironic.",
      aura: ["#ff3b3b", "#ff5b1f", "#7b2ff7"], curve: [0, 2, 5, 7, 6, 8, 6, 3] },
    night: { label: "Late nights", ico: "🌙", persona: "The Midnight Ember",
      blurb: "The world goes quiet and you go to the window. You've seen more 2 a.m. skies than most astronomers.",
      aura: ["#1e3264", "#7b2ff7", "#2de2a6"], curve: [6, 3, 1, 2, 2, 3, 6, 9] },
    driving: { label: "Driving", ico: "🚗", persona: "The Open Road Exhaust",
      blurb: "Window cracked, elbow out, the road and a lit cigarette. Your car has its own weather system.",
      aura: ["#ffc864", "#2d46b9", "#c6f432"], curve: [0, 2, 8, 4, 4, 8, 4, 2] },
  };
  const MOMENT_ORDER = ["coffee", "stress", "work", "meals", "drinks", "night", "driving"];
  const DAY_BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, d = 0) => Number(n).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
  const compact = (n) => (n >= 1e6 ? fmt(n / 1e6, 1) + "M" : n >= 1e4 ? fmt(n / 1e3, n >= 1e5 ? 0 : 1) + "K" : fmt(n));

  function money(n, cur, compactIt = false) {
    const c = CURRENCIES[cur];
    if (compactIt && n >= 1e5) return c.sym + compact(n);
    return c.sym + fmt(n, cur === "JPY" || n >= 1000 ? 0 : 2);
  }

  const now = new Date();
  const YEAR = now.getFullYear();
  const DAY_OF_YEAR = Math.max(1, Math.round((now - new Date(YEAR, 0, 1)) / 864e5) + 1);

  // ---------- stats ----------
  function compute(inp) {
    const days = DAY_OF_YEAR;
    const total = inp.perDay * days;
    const packs = total / CIGS_PER_PACK;
    const spent = packs * inp.price;
    const minutesSmoking = total * MIN_PER_CIG_SMOKING;
    const lifeMin = total * MIN_LIFE_LOST_PER_CIG;
    const tarG = (total * TAR_MG_PER_CIG) / 1000;
    const lifetimeCigs = inp.perDay * 365 * inp.years;
    const lifetimeSpent = (lifetimeCigs / CIGS_PER_PACK) * inp.price;
    const lifetimeLifeDays = (lifetimeCigs * MIN_LIFE_LOST_PER_CIG) / 1440;
    const yearlyCost = ((inp.perDay * 365) / CIGS_PER_PACK) * inp.price;
    // playful "top X%" based on a rough distribution of daily consumption
    const topPct = Math.max(0.5, Math.min(99, 100 * Math.exp(-inp.perDay / 11)));
    return { days, total, packs, spent, minutesSmoking, lifeMin, tarG, lifetimeCigs, lifetimeSpent, lifetimeLifeDays, yearlyCost, topPct };
  }

  function dayRhythm(moment, total) {
    const curve = MOMENTS[moment].curve;
    const sum = curve.reduce((a, b) => a + b, 0);
    return curve.map((v) => (v / sum) * total);
  }

  function topMoments(moment, total) {
    const order = [moment, ...MOMENT_ORDER.filter((m) => m !== moment)].slice(0, 5);
    const shares = [0.34, 0.22, 0.17, 0.14, 0.13];
    return order.map((m, i) => ({ ...MOMENTS[m], key: m, count: Math.round(total * shares[i]) }));
  }

  // ---------- slide builders ----------
  function theme(bg, fg, accent) { return `--bg:${bg};--fg:${fg};--accent:${accent}`; }
  const count = (n, d = 0, prefix = "", suffix = "") =>
    `<span data-count="${n}" data-dec="${d}" data-prefix="${esc(prefix)}" data-suffix="${esc(suffix)}">${prefix}0${suffix}</span>`;
  const smoke = (n = 5) => Array.from({ length: n }, (_, i) =>
    `<span class="smoke" style="left:${8 + i * 19}%;--sd:${(i * 1.3).toFixed(1)}s;--sx:${i % 2 ? -50 : 60}px"></span>`).join("");

  function buildSlides(inp, s) {
    const name = inp.name ? esc(inp.name) : "";
    const brand = inp.brand ? esc(inp.brand) : "Whatever was cheapest";
    const m = MOMENTS[inp.moment];
    const cur = inp.currency;
    const rate = CURRENCIES[cur].rate;
    const slides = [];

    // 1. Intro
    slides.push({ dur: 5000, style: theme("#ff5b1f", "#0d0d0d", "#f6f1e7"), html: `
      <span class="shape blob drift" style="width:340px;height:340px;background:#ffc864;right:-140px;top:120px"></span>
      <span class="shape blob float" style="width:220px;height:220px;background:#f037a5;left:-90px;bottom:80px"></span>
      ${smoke(4)}
      <div class="spacer"></div>
      <div class="kicker r" style="--d:.1">${name ? `Hey ${name}.` : "Hey you."}</div>
      <div class="huge r" style="--d:.3;font-size:clamp(56px,19vw,108px)">${YEAR}<br>Wrapped</div>
      <div class="mid r mt" style="--d:.8">Your year, in smoke.</div>
      <div class="spacer"></div>
      <div class="small r" style="--d:1.2">Tap to go forward. Hold to pause.</div>` });

    // 2. Total cigarettes
    const rackN = Math.min(140, Math.round(s.packs));
    slides.push({ dur: 7000, style: theme("#1e3264", "#f6f1e7", "#ffc864"), html: `
      <div class="kicker r" style="--d:.1">Since January 1st, you lit up</div>
      <div class="huge accent r" style="--d:.3">${count(s.total)}</div>
      <div class="big r" style="--d:.5">cigarettes.</div>
      <div class="body r mt" style="--d:1.1">That's <b>${fmt(s.packs)} packs</b>. One every <b>${fmt(16 * 60 / inp.perDay)} minutes</b> you were awake.</div>
      <div class="cig-rack" aria-hidden="true">${Array.from({ length: rackN }, (_, i) => `<i class="cig" style="--i:${i}"></i>`).join("")}</div>
      <div class="small mt">${rackN < Math.round(s.packs) ? `First ${rackN} of your ${fmt(s.packs)} packs, one stick each.` : "One stick for every pack."}</div>` });

    // 3. Time spent
    const hours = s.minutesSmoking / 60;
    slides.push({ dur: 7000, style: theme("#c6f432", "#0d0d0d", "#7b2ff7"), html: `
      <span class="shape spin" style="width:260px;height:260px;right:-80px;bottom:-60px;border:28px dashed #0d0d0d22;border-radius:50%"></span>
      <div class="kicker r" style="--d:.1">You spent</div>
      <div class="huge r" style="--d:.3">${count(Math.round(s.minutesSmoking))}</div>
      <div class="big r" style="--d:.5">minutes smoking.</div>
      <div class="mid r mt-lg" style="--d:1.2">That's <span class="hl">${fmt(hours / 24, 1)} full days</span> standing outside.</div>
      <div class="body r mt" style="--d:1.8">Enough time to watch ${fmt(hours / 2)} movies, or learn to say "no thanks" in ${Math.max(2, Math.round(hours / 40))} languages.</div>
      <div class="source">Assumes ~${MIN_PER_CIG_SMOKING} minutes per cigarette.</div>` });

    // 4. Top brand
    slides.push({ dur: 7000, style: theme("#0d0d0d", "#f6f1e7", "#ff5b1f"), html: `
      ${smoke(5)}
      <div class="kicker r" style="--d:.1">Your top brand of ${YEAR}</div>
      <div class="big accent pop" style="--d:.4;opacity:0">${brand}</div>
      ${(() => { const f = window.findPhBrand?.(inp.brand); return f ? `<div class="small r mt" style="--d:.8">Made by ${esc(f.maker)}</div>` : ""; })()}
      <div class="body r mt-lg" style="--d:1">You went back to them <b>${fmt(s.total)} times</b>. That's loyalty most brands only dream about.</div>
      <div class="spacer"></div>
      <div class="r" style="--d:1.6">
        <div class="kicker">You're in the</div>
        <div class="huge accent">top ${s.topPct < 10 ? fmt(s.topPct, 1) : fmt(s.topPct)}%</div>
        <div class="mid">of smokers by volume.</div>
        <div class="source">A playful estimate from your daily count. Not a leaderboard you want to win.</div>
      </div>` });

    // 5. Top moments
    const top = topMoments(inp.moment, s.total);
    slides.push({ dur: 8000, style: theme("#f037a5", "#0d0d0d", "#f6f1e7"), html: `
      <div class="kicker r" style="--d:.1">Your top smoke breaks</div>
      <div class="big r" style="--d:.3">On repeat.</div>
      <ol class="toplist">${top.map((t, i) => `
        <li class="r" style="--d:${0.7 + i * 0.25}">
          <span class="n">${i + 1}</span><span class="ico">${t.ico}</span>
          <span><div class="t">${t.label}</div><div class="s">~${fmt(t.count)} cigarettes</div></span>
        </li>`).join("")}
      </ol>
      <div class="source">Your #1 is what you told us; the rest are estimated from common patterns.</div>` });

    // 6. Daily rhythm
    const rhythm = dayRhythm(inp.moment, inp.perDay);
    const maxR = Math.max(...rhythm);
    const peakIdx = rhythm.indexOf(maxR);
    slides.push({ dur: 7000, style: theme("#2d46b9", "#f6f1e7", "#c6f432"), onEnter: (el) => {
        el.querySelectorAll(".bars .b i").forEach((b) => (b.style.height = b.dataset.h + "%"));
      }, onLeave: (el) => el.querySelectorAll(".bars .b i").forEach((b) => (b.style.height = "0")), html: `
      <div class="kicker r" style="--d:.1">Your daily rhythm</div>
      <div class="big r" style="--d:.3">Peak hours:<br><span class="accent">${DAY_BLOCKS[peakIdx]}–${DAY_BLOCKS[(peakIdx + 1) % 8]}</span></div>
      <div class="bars" aria-hidden="true">${rhythm.map((v, i) => `
        <div class="b ${i === peakIdx ? "top" : ""}"><i data-h="${Math.max(3, (v / maxR) * 100)}" style="--i:${i}"></i><span>${DAY_BLOCKS[i]}</span></div>`).join("")}
      </div>
      <div class="body r mt" style="--d:1.4">An average day for you: <b>${inp.perDay} cigarettes</b>, clustered around <b>${m.label.toLowerCase()}</b>.</div>
      <div class="source">Shape estimated from when you said you smoke most.</div>` });

    // 7. Persona
    slides.push({ dur: 8000, style: theme("#0d0d0d", "#ffffff", "#ffffff") + `;--a1:${m.aura[0]};--a2:${m.aura[1]};--a3:${m.aura[2]}`, html: `
      <span class="aura"></span>
      <div class="kicker r" style="--d:.1">Your smoker personality</div>
      <div class="spacer"></div>
      <div class="r" style="--d:.5"><span class="badge">${m.ico} ${m.label}</span></div>
      <div class="big r mt" style="--d:.8">${m.persona}</div>
      <div class="body r mt" style="--d:1.3">${m.blurb}</div>
      <div class="spacer"></div>` });

    // 8. Money
    slides.push({ dur: 8000, style: theme("#f6f1e7", "#0d0d0d", "#ff5b1f"), html: `
      <div class="kicker r" style="--d:.1">This year you paid</div>
      <div class="huge accent r" style="--d:.3;font-size:clamp(52px,17vw,104px)">${count(Math.round(s.spent), 0, CURRENCIES[cur].sym)}</div>
      <div class="mid r" style="--d:.5">to light money on fire.</div>
      <div class="kicker r mt-lg" style="--d:1">That could have been roughly…</div>
      <div class="instead">${INSTEAD.map((x, i) => `
        <div class="r" style="--d:${1.2 + i * 0.2}"><span class="e">${x.e}</span><b>${fmt(Math.floor(s.spent / (x.usd * rate)))}</b><em>${x.label}</em></div>`).join("")}
      </div>` });

    // 9. Tar
    const tarCups = s.tarG / 240; // ~240 g in a cup of a thick, honey-like liquid
    slides.push({ dur: 7000, style: theme("#3b2a20", "#f6f1e7", "#d98a3a"), html: `
      ${smoke(5)}
      <div class="kicker r" style="--d:.1">The part nobody puts on the poster</div>
      <div class="huge accent r" style="--d:.3">${count(Math.round(s.tarG))}g</div>
      <div class="big r" style="--d:.5">of tar.</div>
      <div class="body r mt-lg" style="--d:1.1">That's about the weight of <b>${s.tarG >= 150 ? fmt(s.tarG / 150, 1) + " smartphones" : fmt(s.tarG / 5, 0) + " sugar cubes"}</b> passing through your lungs. ${tarCups >= 0.25 ? `Picture roughly <b>${fmt(tarCups, 1)} cups</b> of sticky, black goo.` : ""}</div>
      <div class="source">Based on ~${TAR_MG_PER_CIG} mg tar per cigarette (typical labelled yield). Actual intake varies with how you smoke.</div>` });

    // 10. Life
    const lifeDays = s.lifeMin / 1440;
    slides.push({ dur: 8000, style: theme("#0d0d0d", "#f6f1e7", "#ff3b3b"), html: `
      <div class="kicker r" style="--d:.1">Okay. The real number.</div>
      <div class="body r" style="--d:.4">Each cigarette costs about ${MIN_LIFE_LOST_PER_CIG} minutes of life. This year's total:</div>
      <div class="huge accent r mt" style="--d:.8">${count(lifeDays, 1)}</div>
      <div class="big r" style="--d:1">days.</div>
      <div class="mid r mt-lg" style="--d:1.6">Not days you smoked. <span class="hl">Days you won't get.</span></div>
      <div class="spacer"></div>
      <div class="source">Estimate from University College London research (Jackson et al., Journal of Addiction, 2024): ~17 min for men, ~22 min for women, per cigarette.</div>` });

    // 11. Lifetime
    slides.push({ dur: 8000, style: theme("#7b2ff7", "#ffffff", "#c6f432"), html: `
      <span class="shape blob drift" style="width:300px;height:300px;background:#f037a5;left:-120px;top:-80px;opacity:.6"></span>
      <div class="kicker r" style="--d:.1">Zoom out: ${inp.years} year${inp.years > 1 ? "s" : ""} of smoking</div>
      <div class="r" style="--d:.4"><div class="huge accent">${count(s.lifetimeCigs)}</div><div class="mid">cigarettes, all time</div></div>
      <div class="r mt-lg" style="--d:1"><div class="big">${money(s.lifetimeSpent, cur, true)}</div><div class="mid">spent at today's prices</div></div>
      <div class="r mt-lg" style="--d:1.6"><div class="big accent">${fmt(s.lifetimeLifeDays / 30.4, 1)} months</div><div class="mid">of life on the line</div></div>` });

    // 12. Quit attempts
    const q = inp.quits;
    slides.push({ dur: 7000, style: theme("#ffc864", "#0d0d0d", "#1e3264"), html: `
      <div class="kicker r" style="--d:.1">Quit attempts this year</div>
      <div class="huge r" style="--d:.3;font-size:clamp(110px,40vw,200px)">${q}</div>
      ${q > 0 ? `
      <div class="big r mt" style="--d:.8">${q === 1 ? "That one counts." : "Every one counts."}</div>
      <div class="body r mt" style="--d:1.3">Most people need several tries before one sticks. Each attempt teaches you what your triggers are. You're not failing; you're rehearsing.</div>` : `
      <div class="big r mt" style="--d:.8">The comeback hasn't started yet.</div>
      <div class="body r mt" style="--d:1.3">Plenty of people who quit for good say the first try was the hardest to start. ${YEAR + 1} could be attempt #1.</div>`}` });

    // 13. Next year
    slides.push({ dur: 9000, style: theme("#2de2a6", "#0d0d0d", "#0d0d0d"), html: `
      <div class="kicker r" style="--d:.1">Bonus track: ${YEAR + 1}, smoke-free</div>
      <div class="big r" style="--d:.3">You'd keep <span style="text-decoration:underline;text-decoration-thickness:6px">${money(s.yearlyCost, cur)}</span>.</div>
      <div class="body r mt" style="--d:.7">And your body starts paying you back almost immediately:</div>
      <ul class="timeline">
        <li class="r" style="--d:1"><b>20 minutes</b><span>Heart rate and blood pressure drop.</span></li>
        <li class="r" style="--d:1.2"><b>12 hours</b><span>Carbon monoxide in your blood returns to normal.</span></li>
        <li class="r" style="--d:1.4"><b>2–12 weeks</b><span>Circulation improves, lungs work better.</span></li>
        <li class="r" style="--d:1.6"><b>1 year</b><span>Heart disease risk is about half a smoker's.</span></li>
        <li class="r" style="--d:1.8"><b>10 years</b><span>Lung cancer death risk is about half a smoker's.</span></li>
      </ul>
      <div class="source">Source: World Health Organization, "Health benefits of smoking cessation".</div>` });

    // 14. Summary card
    slides.push({ dur: 0, interactive: true, cls: "summary", style: theme("#0d0d0d", "#f6f1e7", "#ff5b1f") + ";--card:#ff5b1f;--cardfg:#0d0d0d", onEnter: (el) => drawArt($("canvas", el), inp, s), html: `
      <div class="card r" style="--d:.1" id="card">
        <div class="cardart"><canvas width="600" height="300"></canvas></div>
        <div class="grid">
          <div><div class="lbl">Cigarettes</div><div class="val">${fmt(s.total)}</div></div>
          <div><div class="lbl">Spent</div><div class="val">${money(s.spent, cur, true)}</div></div>
          <div><div class="lbl">Hours smoking</div><div class="val">${fmt(hours)}</div></div>
          <div><div class="lbl">Life lost</div><div class="val">${fmt(lifeDays, 1)} days</div></div>
          <div><div class="lbl">Top brand</div><div class="val s">${brand}</div></div>
          <div><div class="lbl">Personality</div><div class="val s">${m.persona}</div></div>
        </div>
        <div class="foot"><span>${name ? name + "'s " : ""}${YEAR} Wrapped</span><span>Cigarette Wrapped</span></div>
      </div>
      <button class="ig-btn" id="igBtn"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/></svg>Share to Instagram</button>
      <div class="actions">
        <button class="ghost" id="shareBtn">Save image</button>
        <button class="ghost" id="replayBtn">Replay</button>
        <button class="ghost" id="editBtn">Edit</button>
      </div>
      <div class="ig-sheet" id="igSheet" hidden>
        <b>Your card is saved 📸</b>
        <ol>
          <li>Open Instagram and tap <b>+</b></li>
          <li>Choose <b>Story</b> (or Post)</li>
          <li>Pick <b>cigarette-wrapped-${YEAR}.png</b> from your photos</li>
        </ol>
        <p class="small">On a computer? Send the image to your phone first, or open this site on your phone to share straight to Instagram.</p>
        <button class="ghost" id="igClose">Got it</button>
      </div>
      <div class="help small">Ready for ${YEAR + 1}? Free, confidential help: <a href="https://smokefree.gov" target="_blank" rel="noopener">smokefree.gov</a>, or call 1-800-QUIT-NOW in the US. Elsewhere, look up your national quitline.</div>` });

    return slides;
  }

  // ---------- generative card art ----------
  function seeded(seed) {
    let t = seed >>> 0;
    return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  function paintArt(ctx, w, h, inp, s) {
    const rnd = seeded(hash(JSON.stringify(inp)));
    const colors = MOMENTS[inp.moment].aura;
    ctx.fillStyle = "#0d0d0d"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const g = ctx.createRadialGradient(rnd() * w, rnd() * h, 0, rnd() * w, rnd() * h, w * (0.3 + rnd() * 0.4));
      g.addColorStop(0, colors[i % 3] + "cc"); g.addColorStop(1, "#0d0d0d00");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    // smoke ribbons
    const lines = Math.min(40, 8 + Math.round(inp.perDay));
    ctx.lineCap = "round";
    for (let i = 0; i < lines; i++) {
      ctx.beginPath();
      let x = w * 0.12 + rnd() * w * 0.76, y = h + 10;
      ctx.moveTo(x, y);
      const amp = 10 + rnd() * 40, freq = 0.01 + rnd() * 0.03, ph = rnd() * 6;
      for (; y > -10; y -= 6) ctx.lineTo(x + Math.sin(y * freq + ph) * amp * (1 - y / h), y);
      ctx.strokeStyle = `rgba(246,241,231,${0.08 + rnd() * 0.18})`;
      ctx.lineWidth = 1 + rnd() * 3;
      ctx.stroke();
    }
    // the cigarette
    const cy = h * 0.78, cx = w * 0.18, len = w * 0.64, th = Math.max(10, h * 0.06);
    ctx.fillStyle = "#d98a3a"; ctx.fillRect(cx, cy, len * 0.25, th);
    ctx.fillStyle = "#f6f1e7"; ctx.fillRect(cx + len * 0.25, cy, len * 0.75, th);
    ctx.fillStyle = "#555"; ctx.fillRect(cx + len, cy, th * 0.8, th);
    const ember = ctx.createRadialGradient(cx + len + th, cy + th / 2, 0, cx + len + th, cy + th / 2, th * 2.5);
    ember.addColorStop(0, "#ffd27a"); ember.addColorStop(0.4, "#ff5b1fcc"); ember.addColorStop(1, "#ff5b1f00");
    ctx.fillStyle = ember; ctx.beginPath(); ctx.arc(cx + len + th, cy + th / 2, th * 2.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawArt(canvas, inp, s) {
    if (!canvas) return;
    paintArt(canvas.getContext("2d"), canvas.width, canvas.height, inp, s);
  }

  // full 1080x1920 share image
  function renderShareImage(inp, s) {
    const W = 1080, H = 1920, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const F = (wt, sz) => `${wt} ${sz}px "Helvetica Neue", Inter, Arial, sans-serif`;
    x.fillStyle = "#0d0d0d"; x.fillRect(0, 0, W, H);
    // card
    const pad = 70, cardY = 150, cardH = H - 300;
    x.fillStyle = "#ff5b1f"; roundRect(x, pad, cardY, W - pad * 2, cardH, 44); x.fill();
    // art
    const art = document.createElement("canvas"); art.width = W - pad * 4; art.height = 560;
    paintArt(art.getContext("2d"), art.width, art.height, inp, s);
    x.save(); roundRect(x, pad * 2, cardY + pad, art.width, art.height, 28); x.clip(); x.drawImage(art, pad * 2, cardY + pad); x.restore();

    const cur = inp.currency, m = MOMENTS[inp.moment];
    const cells = [
      ["Cigarettes", fmt(s.total)], ["Spent", money(s.spent, cur, true)],
      ["Hours smoking", fmt(s.minutesSmoking / 60)], ["Life lost", fmt(s.lifeMin / 1440, 1) + " days"],
      ["Top brand", inp.brand || "Whatever was cheapest"], ["Personality", m.persona],
    ];
    const gx = pad * 2, gy = cardY + pad + art.height + 90, colW = (W - pad * 4) / 2;
    x.fillStyle = "#0d0d0d";
    cells.forEach(([l, v], i) => {
      const cx = gx + (i % 2) * colW, cy = gy + Math.floor(i / 2) * 200;
      x.globalAlpha = 0.65; x.font = F(800, 30); x.fillText(l.toUpperCase(), cx, cy);
      x.globalAlpha = 1;
      const big = i < 4;
      x.font = F(900, big ? 72 : 46);
      wrapText(x, v, cx, cy + (big ? 78 : 60), colW - 30, big ? 76 : 52, 2);
    });
    x.font = F(900, 36);
    x.fillText(`${inp.name ? inp.name.toUpperCase() + "'S " : "MY "}${YEAR} WRAPPED`, gx, cardY + cardH - pad);
    x.fillStyle = "#f6f1e7"; x.font = F(900, 34);
    x.fillText("CIGARETTE WRAPPED", pad, 100);
    x.fillStyle = "#f6f1e7"; x.globalAlpha = 0.7; x.font = F(700, 30);
    x.fillText(`Thinking about ${YEAR + 1}? smokefree.gov · 1-800-QUIT-NOW`, pad, H - 70);
    return c;
  }
  function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function wrapText(x, text, X, Y, maxW, lh, maxLines) {
    const words = String(text).split(" "); let line = "", n = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (x.measureText(test).width > maxW && line) {
        x.fillText(line, X, Y); Y += lh; line = words[i];
        if (++n >= maxLines - 1) { line = words.slice(i).join(" "); break; }
      } else line = test;
    }
    x.fillText(line, X, Y);
  }

  async function makeFile(inp, s) {
    const canvas = renderShareImage(inp, s);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    return new File([blob], `cigarette-wrapped-${YEAR}.png`, { type: "image/png" });
  }
  function download(file) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const canShareFile = (file) => !!(navigator.canShare && navigator.canShare({ files: [file] }));

  // Save image: plain download
  async function save(inp, s) { download(await makeFile(inp, s)); }

  // Share to Instagram: the web can't post to Instagram directly, so on phones we
  // open the system share sheet with the image (Instagram Stories/Feed/Direct show up
  // there). Anywhere else, save the image and show how to post it.
  async function shareInstagram(inp, s) {
    const file = await makeFile(inp, s);
    if (canShareFile(file)) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    download(file);
    $("#igSheet").hidden = false;
  }

  // ---------- count-up ----------
  function runCounts(el) {
    el.querySelectorAll("[data-count]").forEach((n) => {
      const to = +n.dataset.count, dec = +n.dataset.dec, pre = n.dataset.prefix, suf = n.dataset.suffix;
      const start = performance.now(), dur = 1400, delay = 300;
      const tick = (t) => {
        const p = Math.min(1, Math.max(0, (t - start - delay) / dur));
        const e = 1 - Math.pow(1 - p, 4);
        n.textContent = pre + fmt(to * e, dec) + suf;
        if (p < 1 && el.classList.contains("active")) requestAnimationFrame(tick);
        else n.textContent = pre + fmt(to, dec) + suf;
      };
      requestAnimationFrame(tick);
    });
  }

  // ---------- story player ----------
  const story = $("#story"), slidesEl = $("#slides"), progressEl = $("#progress"), setup = $("#setup");
  let slides = [], idx = 0, elapsed = 0, last = 0, paused = false, raf = 0, holdTimer = 0, held = false;
  let current = null;

  function start(inp) {
    const s = compute(inp);
    current = { inp, s };
    slides = buildSlides(inp, s);
    slidesEl.innerHTML = slides.map((sl, i) =>
      `<article class="slide ${sl.cls || ""}" style="${sl.style}" data-i="${i}" aria-hidden="true">${sl.html}</article>`).join("");
    progressEl.innerHTML = slides.map(() => `<div class="seg"><i></i></div>`).join("");
    setup.hidden = true; story.hidden = false;
    document.body.style.overflow = "hidden";
    $("#shareBtn").onclick = (e) => { e.stopPropagation(); save(inp, s); };
    $("#igBtn").onclick = (e) => { e.stopPropagation(); shareInstagram(inp, s); };
    $("#igClose").onclick = (e) => { e.stopPropagation(); $("#igSheet").hidden = true; };
    $("#replayBtn").onclick = (e) => { e.stopPropagation(); go(0); };
    $("#editBtn").onclick = (e) => { e.stopPropagation(); close(); };
    setPaused(false);
    go(0);
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }

  function go(i) {
    const els = slidesEl.children;
    if (els[idx]) { els[idx].classList.remove("active"); els[idx].setAttribute("aria-hidden", "true"); slides[idx].onLeave?.(els[idx]); }
    idx = Math.max(0, Math.min(slides.length - 1, i));
    elapsed = 0;
    const el = els[idx];
    // restart CSS animations
    void el.offsetWidth;
    el.classList.add("active"); el.setAttribute("aria-hidden", "false");
    story.classList.toggle("interactive", !!slides[idx].interactive);
    const fg = /--fg:([^;]+)/.exec(slides[idx].style);
    story.style.setProperty("--topfg", fg ? fg[1] : "#fff");
    slides[idx].onEnter?.(el);
    runCounts(el);
    [...progressEl.children].forEach((seg, j) => { seg.classList.toggle("done", j < idx); seg.firstChild.style.width = j < idx ? "100%" : "0"; });
  }

  function loop(t) {
    const dt = t - last; last = t;
    const sl = slides[idx];
    if (!paused && sl && sl.dur) {
      elapsed += dt;
      const p = Math.min(1, elapsed / sl.dur);
      progressEl.children[idx].firstChild.style.width = p * 100 + "%";
      if (p >= 1) go(idx + 1);
    } else if (sl && !sl.dur) {
      progressEl.children[idx].firstChild.style.width = "100%";
    }
    raf = requestAnimationFrame(loop);
  }

  function setPaused(p) { paused = p; const b = $("#pauseBtn"); b.textContent = p ? "▶" : "❚❚"; b.setAttribute("aria-label", p ? "Play" : "Pause"); }
  function close() { cancelAnimationFrame(raf); story.hidden = true; setup.hidden = false; document.body.style.overflow = ""; }

  // tap / hold
  function bindTap(btn, dir) {
    btn.addEventListener("pointerdown", () => { held = false; holdTimer = setTimeout(() => { held = true; setPaused(true); }, 220); });
    const up = () => { clearTimeout(holdTimer); if (held) { held = false; setPaused(false); } };
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("click", () => { if (held) return; go(idx + dir); });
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
  $("#brandList").innerHTML = (window.PH_BRANDS || []).flatMap((g) => g.brands.flatMap((b) =>
    [b.name, ...b.variants.map((v) => `${b.name} ${v}`)].map((n) => `<option value="${esc(n)}">${esc(g.maker.split(" (")[0])}</option>`))).join("");
  // picking a Philippine brand on a fresh form switches currency to PHP
  form.elements.brand.addEventListener("change", () => {
    if (window.findPhBrand?.(form.elements.brand.value) && !localStorage.getItem(STORE_KEY)) form.elements.currency.value = "PHP";
  });
  $("#yearLabel").textContent = YEAR;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved) for (const [k, v] of Object.entries(saved)) if (form.elements[k]) form.elements[k].value = v;
  } catch (_) {}

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    const inp = {
      name: f.name.value.trim(),
      perDay: Math.max(1, Math.round(+f.perDay.value || 1)),
      years: Math.max(1, Math.round(+f.years.value || 1)),
      price: Math.max(0.01, +f.price.value || 0.01),
      currency: CURRENCIES[f.currency.value] ? f.currency.value : "USD",
      brand: f.brand.value.trim(),
      moment: MOMENTS[f.moment.value] ? f.moment.value : "coffee",
      quits: Math.max(0, Math.round(+f.quits.value || 0)),
    };
    try { localStorage.setItem(STORE_KEY, JSON.stringify(inp)); } catch (_) {}
    start(inp);
  });
})();
