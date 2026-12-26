/* GitHub contribution skyline: live data, drawn as an isometric city of commits */
(function () {
  const USER = 'ferdouskazemi';
  const API = `https://github-contributions-api.jogruber.de/v4/${USER}?y=all`;
  const CACHE = 'fk-gh-v1', TTL = 6 * 3600e3;
  const sec = document.getElementById('github');
  if (!sec) return;
  const cv = sec.querySelector('#ghCity'), g = cv.getContext('2d');
  const tip = sec.querySelector('#ghTip'), totalEl = sec.querySelector('#ghTotal'), labelEl = sec.querySelector('#ghLabel');
  const chips = sec.querySelector('#ghYears'), statEls = { streak: '#ghStreak', best: '#ghBest', days: '#ghDays', avg: '#ghAvg' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let all = [], byDate = new Map(), view = [], grow = 0, growT0 = 0, hover = -1, visible = false, raf = 0, W = 0, H = 0, dpr = 1, geo = null, tilt = 0, tiltT = 0;

  const fmt = n => n.toLocaleString('en-US');
  const day = s => new Date(s + 'T00:00:00Z');
  const iso = d => d.toISOString().slice(0, 10);

  async function load() {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE) || 'null');
      if (c && Date.now() - c.t < TTL) return c.d;
    } catch (e) {}
    let d;
    try {
      const r = await fetch(API);
      if (!r.ok) throw new Error(r.status);
      d = await r.json();
    } catch (err) {
      // previews outside the real site cannot reach the API: show clearly labelled sample data there
      if (location.hostname.endsWith('github.io')) throw err;
      sec.classList.add('demo');
      return sample();
    }
    try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
    return d;
  }

  function sample() {
    const c = [], total = {}; let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let d = new Date('2022-08-01T00:00:00Z'); d <= new Date(); d.setUTCDate(d.getUTCDate() + 1)) {
      const k = iso(d), wd = d.getUTCDay();
      const n = r() < (wd % 6 ? 0.75 : 0.25) ? Math.floor(r() * r() * 28) : 0;
      c.push({ date: k, count: n, level: n === 0 ? 0 : n < 4 ? 1 : n < 9 ? 2 : n < 16 ? 3 : 4 });
      total[k.slice(0, 4)] = (total[k.slice(0, 4)] || 0) + n;
    }
    return { total, contributions: c };
  }

  // weeks x 7 grid ending on `end` (a Saturday-aligned window like GitHub's)
  function grid(start, end) {
    const s = day(start), e = day(end);
    s.setUTCDate(s.getUTCDate() - s.getUTCDay());
    const out = [];
    for (let d = new Date(s), i = 0; d <= e; d.setUTCDate(d.getUTCDate() + 1), i++) {
      const k = iso(d), c = byDate.get(k);
      out.push({ w: Math.floor(i / 7), d: i % 7, date: k, n: c ? c.count : 0, lv: c ? c.level : 0, out: k < start || k > end });
    }
    return out;
  }

  function stats(list) {
    const real = list.filter(x => !x.out);
    const total = real.reduce((a, b) => a + b.n, 0);
    const active = real.filter(x => x.n > 0).length;
    let best = real[0] || { n: 0, date: '' };
    real.forEach(x => { if (x.n > best.n) best = x; });
    return { total, active, best };
  }
  function longestStreak() {
    let run = 0, max = 0;
    all.forEach(x => { run = x.count > 0 ? run + 1 : 0; if (run > max) max = run; });
    return max;
  }

  function count(el, to) {
    const from = +(el.dataset.v || 0); el.dataset.v = to;
    if (reduce || !window.gsap) { el.textContent = fmt(to); return; }
    const o = { v: from };
    gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: () => el.textContent = fmt(Math.round(o.v)) });
  }

  function select(key) {
    chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.y === key));
    const today = iso(new Date());
    const narrow = cv.getBoundingClientRect().width < 640;
    let start, end, label;
    if (key === 'last') {
      const s = new Date(); s.setUTCDate(s.getUTCDate() - (narrow ? 181 : 364));
      start = iso(s); end = today; label = narrow ? 'contributions in the last 6 months' : 'contributions in the last year';
    } else {
      start = key + '-01-01'; end = key + '-12-31' < today ? key + '-12-31' : today; label = 'contributions in ' + key;
      if (narrow) { const e = day(end); e.setUTCDate(e.getUTCDate() - 181); if (iso(e) > start) start = iso(e); label = 'contributions, ' + key + ' (latest 6 months)'; }
    }
    view = grid(start, end);
    const st = stats(view);
    const yearTotal = key === 'last' || !narrow ? st.total : (all.filter(x => x.date.startsWith(key)).reduce((a, b) => a + b.count, 0));
    count(totalEl, narrow && key !== 'last' ? yearTotal : st.total);
    if (narrow && key !== 'last') label = 'contributions in ' + key;
    labelEl.textContent = label;
    $(statEls.best).textContent = st.best.n ? fmt(st.best.n) : '0';
    $(statEls.best).nextElementSibling.textContent = st.best.n ? 'busiest day · ' + day(st.best.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : 'busiest day';
    $(statEls.days).textContent = fmt(st.active);
    const weeks = Math.max(1, view.filter(x => !x.out).length / 7);
    $(statEls.avg).textContent = (st.total / weeks).toFixed(1);
    layout(); grow = 0; growT0 = performance.now(); kick();
  }
  const $ = s => sec.querySelector(s);

  function layout() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const weeks = view.length ? view[view.length - 1].w + 1 : 53;
    // dimetric: weeks run right and slightly down, weekdays run down-left
    const WX = 1, WY = 0.2, DX = -0.5, DY = 0.36;
    const cw = Math.min((W * 0.9) / (weeks * WX - 7 * DX), 30);
    const max = Math.max(1, ...view.map(v => v.n));
    const baseH = (weeks * WY + 7 * DY) * cw;
    const maxH = Math.max(40, Math.min(H * 0.6, H * 0.9 - baseH));
    const spanW = (weeks * WX - 7 * DX) * cw;
    geo = { cw, weeks, max, maxH, WX, WY, DX, DY, ox: (W - spanW) / 2 - 7 * DX * cw, oy: (H - baseH - maxH) / 2 + maxH + 6 };
    order = view.map((v, i) => i).filter(i => !view[i].out).sort((a, b) => view[a].d - view[b].d || view[a].w - view[b].w);
  }
  let order = [];
  const P = (w, d) => [geo.ox + (w * geo.WX + d * geo.DX) * geo.cw, geo.oy + (w * geo.WY + d * geo.DY) * geo.cw];
  const COL = [[40, 48, 66], [56, 140, 190], [92, 200, 255], [130, 170, 255], [190, 150, 255]];
  const shade = (c, k, a = 1) => `rgba(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0},${a})`;
  const barH = v => v.n ? 3 + Math.sqrt(v.n / geo.max) * geo.maxH : 0;
  function corners(v, h, lift) {
    const g0 = 0.1, g1 = 0.9;
    const q = [P(v.w + g0, v.d + g0), P(v.w + g1, v.d + g0), P(v.w + g1, v.d + g1), P(v.w + g0, v.d + g1)];
    return q.map(([x, y]) => [x, y - h - lift]);
  }
  function poly(pts, fill) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); g.fillStyle = fill; g.fill(); }

  function draw(now) {
    raf = 0;
    if (!geo) return;
    const t = Math.min(1, (now - growT0) / (reduce ? 1 : 1800));
    grow = t;
    tilt += (tiltT - tilt) * 0.12;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const i of order) {
      const v = view[i];
      const delay = (v.w / geo.weeks) * 0.5 + v.d * 0.012;
      const k = Math.max(0, Math.min(1, (t - delay) / 0.45));
      const e = 1 - Math.pow(1 - k, 3);
      const h = barH(v) * e, lift = tilt * (v.w / geo.weeks - 0.5) * 6;
      const col = i === hover ? [255, 255, 255] : COL[Math.min(4, v.lv)];
      const top = corners(v, h, lift);
      if (h > 0.5) {
        const bot = top.map(([x, y]) => [x, y + h]);
        poly([top[3], top[2], bot[2], bot[3]], shade(col, 0.6));
        poly([top[1], top[2], bot[2], bot[1]], shade(col, 0.4));
      }
      poly(top, v.n ? shade(col, 1) : 'rgba(40,48,66,.55)');
    }
    if (t < 1 || Math.abs(tiltT - tilt) > 0.01) kick();
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(draw); }

  function pick(mx, my) {
    for (let j = order.length - 1; j >= 0; j--) {
      const v = view[order[j]], h = barH(v), c = corners(v, h, 0);
      const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
      if (mx >= Math.min(...xs) && mx <= Math.max(...xs) && my >= Math.min(...ys) && my <= Math.max(...ys) + h) return order[j];
    }
    return -1;
  }

  cv.addEventListener('pointermove', e => {
    if (!geo) return;
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    tiltT = ((mx / W) - 0.5) * 2;
    const i = pick(mx, my);
    if (i !== hover) {
      hover = i;
      if (i >= 0) {
        const v = view[i];
        tip.innerHTML = `<b>${v.n} contribution${v.n === 1 ? '' : 's'}</b>${day(v.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`;
        tip.hidden = false;
      } else tip.hidden = true;
    }
    if (hover >= 0) tip.style.transform = `translate(${Math.min(mx + 14, W - 190)}px,${my - 54}px)`;
    kick();
  });
  cv.addEventListener('pointerleave', () => { hover = -1; tiltT = 0; tip.hidden = true; kick(); });

  new IntersectionObserver(es => es.forEach(e => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was && all.length && grow === 0) { growT0 = performance.now(); }
    if (visible) kick();
  }), { rootMargin: '0px 0px -15% 0px' }).observe(cv);
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (all.length) select(chips.querySelector('[aria-pressed="true"]').dataset.y); }, 200); });

  load().then(d => {
    all = (d.contributions || []).filter(x => x.date <= iso(new Date())).sort((a, b) => a.date < b.date ? -1 : 1);
    if (!all.length) throw new Error('empty');
    all.forEach(x => byDate.set(x.date, x));
    const years = Object.keys(d.total || {}).filter(y => /^\d{4}$/.test(y) && d.total[y] > 0).sort().reverse();
    const grand = all.reduce((a, b) => a + b.count, 0);
    count($('#ghAll'), grand);
    $('#ghSince').textContent = years.length ? 'since ' + years[years.length - 1] : '';
    $(statEls.streak).textContent = fmt(longestStreak());
    chips.innerHTML = ['last', ...years].map(y => `<button type="button" data-y="${y}" aria-pressed="false">${y === 'last' ? 'Recent' : y}</button>`).join('');
    chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) select(b.dataset.y); });
    sec.classList.add('ready');
    select('last');
    if (!visible) grow = 0;
  }).catch(() => sec.classList.add('failed'));
})();
