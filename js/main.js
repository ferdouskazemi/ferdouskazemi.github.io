{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const EMAIL = 'ferdouskazemi1000@gmail.com', LINKEDIN = 'https://www.linkedin.com/in/ferdous-kazemi/', GITHUB = 'https://github.com/ferdouskazemi';
const hasGsap = !!window.gsap;
if (hasGsap) gsap.registerPlugin(ScrollTrigger);

/* ---------- small helpers ---------- */
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 1800); }
async function copy(text, label) {
  try { await navigator.clipboard.writeText(text); toast(label + ' copied'); }
  catch { toast('Copy blocked here. Select the text instead.'); }
}
$('#copyMail').addEventListener('click', () => copy(EMAIL, 'Email'));

/* ---------- split headings into masked words ---------- */
function split(el, cls) {
  const walk = (node, grad) => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = cls === 'sw' ? 'sw' : 'w';
          if (cls === 'sw') { w.textContent = part; if (grad) w.classList.add('grad'); }
          else { const i = document.createElement('span'); i.textContent = part; if (grad) i.className = 'grad'; w.append(i); }
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        const g = grad || n.classList.contains('grad');
        if (n.classList.contains('grad')) n.classList.remove('grad');
        walk(n, g);
      }
    });
  };
  walk(el, false);
}
$$('[data-split]').forEach(el => split(el));
$$('[data-scrub]').forEach(el => split(el, 'sw'));

/* ---------- particle field ---------- */
const canvas = $('#gl');
const mobile = innerWidth < 760;
let field = null, shapes = null;
const S = { from: 6, to: 0, mix: 0, time: 0, size: 2, yaw: 0, pitch: 0, scale: 1, mx: 9, my: 9, ox: 0, oy: 0, alpha: 1 };
const mouse = { x: 9, y: 9, tx: 9, ty: 9, px: 0, py: 0, ax: 0, ay: 0 };
let intro = calm ? 2 : 0;

const QUALITY = { fast: { n: 8000, dpr: 1, label: 'Fast' }, auto: { n: mobile ? 11000 : 18000, dpr: 1.5, label: 'Auto' }, high: { n: mobile ? 20000 : 36000, dpr: 2, label: 'High' } };
let quality = 'auto', portraitImg = null;
try { quality = localStorage.getItem('fk-quality') || 'auto'; } catch (e) {}
if (!QUALITY[quality]) quality = 'auto';
function buildField(img) {
  const P = window.ParticleField;
  if (!P) return false;
  if (img) portraitImg = img; else img = portraitImg;
  const N = QUALITY[quality].n;
  const cloud = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = 2.6 + Math.random() * 2.5, s = Math.sqrt(1 - u * u);
    cloud.set([r * s * Math.cos(a), r * s * Math.sin(a), r * u], i * 3);
  }
  shapes = [img ? P.shapes.portrait(img, N) : P.shapes.text('FERDOUS', N), P.shapes.atom(N), P.shapes.browser(N), P.shapes.globe(N), P.shapes.bars(N), P.shapes.text('</>', N, 700), cloud];
  try {
    field = P.create(canvas, { count: N, maxDpr: QUALITY[quality].dpr, shapes, colorA: [0.36, 0.88, 1.0], colorB: [0.66, 0.55, 0.98] });
  } catch (e) { field = null; }
  return !!field;
}

/* per-shape staging: where it sits, how big, how it turns */
function stage(i) {
  const { w, h } = field.size(), aspect = w / h, halfW = 1.74 * aspect, wide = aspect > 1.05;
  const fit = k => Math.min(1, (halfW * 0.92) / k);
  const side = wide ? halfW * 0.48 : 0, soft = wide ? 1 : 0.42;
  return [
    { ox: wide ? Math.min(halfW * 0.5, 1.95) : 0, oy: wide ? -0.05 : 0.78, scale: wide ? 1.3 : Math.min(1, (halfW * 1.8) / 1.83), spin: 0, pitch: 0, alpha: 1.15, size: 3.1 },
    { ox: wide ? halfW * 0.6 : 0, oy: 0, scale: wide ? 0.78 : fit(1.4) * 0.9, spin: 1, pitch: 0.25, alpha: soft, size: 2.4 },
    { ox: wide ? halfW * 0.48 : 0, oy: 0.02, scale: wide ? 0.85 : fit(1.45), spin: 0.25, pitch: 0.1, alpha: wide ? 0.8 : 0.3, size: 2.1 },
    { ox: wide ? halfW * 0.4 : 0, oy: -0.06, scale: wide ? 1.05 : fit(1.1), spin: 1, pitch: 0.35, alpha: 0, size: 2.4 },
    { ox: 0, oy: 0.1, scale: wide ? 1.1 : fit(1.6), spin: 0.5, pitch: 0.45, alpha: 0.4, size: 2.1 },
    { ox: wide ? halfW * 0.5 : 0, oy: wide ? 0.9 : 0.6, scale: wide ? 0.42 : fit(1.7) * 0.8, spin: 0.25, pitch: 0, alpha: 0.95 * (wide ? 1 : 0.5), size: 2.3 },
    { ox: 0, oy: 0, scale: 1, spin: 0.3, pitch: 0, alpha: 0.6, size: 1.6 },
  ][i];
}

const sections = $$('[data-shape]');
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
let spinAngle = 0, last = performance.now();

function frame() {
  if (!field) return;
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!calm) S.time += dt;
  // which pair of shapes are we between?
  const vh = innerHeight;
  let from = 0, to = 0, mix = 0;
  for (let i = 1; i < sections.length; i++) {
    const top = sections[i].getBoundingClientRect().top;
    const p = Math.max(0, Math.min(1, (vh * 0.85 - top) / (vh * 0.7)));
    if (p > 0) { from = +sections[i - 1].dataset.shape; to = +sections[i].dataset.shape; mix = p; }
  }
  if (intro < 1) { from = 6; to = 5; mix = intro; }
  else if (intro < 2) { from = 5; to = 0; mix = intro - 1; }
  S.from = from; S.to = to; S.mix = mix;
  const a = stage(from), b = stage(to), e = ease(mix);
  ['ox', 'oy', 'scale', 'pitch', 'alpha', 'size'].forEach(k => S[k] = lerp(a[k], b[k], e));
  const spin = lerp(a.spin, b.spin, e);
  if (!calm) spinAngle += dt * 0.35 * spin;
  mouse.px += (mouse.ax - mouse.px) * 0.05; mouse.py += (mouse.ay - mouse.py) * 0.05;
  S.yaw = spinAngle * spin + (1 - spin) * Math.sin(S.time * 0.5) * 0.06 + mouse.px * (0.1 + 0.25 * spin);
  S.pitch += -mouse.py * (0.06 + 0.12 * spin);
  mouse.x += (mouse.tx - mouse.x) * 0.15; mouse.y += (mouse.ty - mouse.y) * 0.15;
  S.mx = mouse.x; S.my = mouse.y;
  if (S.alpha < 0.01) { if (!S.cleared) { field.draw(S); S.cleared = true; } return; }
  S.cleared = false;
  field.draw(S);
}

addEventListener('pointermove', e => {
  mouse.tx = (e.clientX / innerWidth) * 2 - 1;
  mouse.ty = -(e.clientY / innerHeight) * 2 + 1;
  if (e.pointerType === 'mouse') { mouse.ax = mouse.tx; mouse.ay = mouse.ty; }
}, { passive: true });
document.addEventListener('pointerleave', () => { mouse.tx = 9; mouse.ty = 9; mouse.ax = 0; mouse.ay = 0; });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') { mouse.tx = 9; mouse.ty = 9; } });
addEventListener('resize', () => field && field.resize());

/* ---------- 3D quality: auto picks what runs well, or the visitor chooses ---------- */
const qBtn = $('#qBtn');
function setQuality(q, silent) {
  quality = q;
  try { localStorage.setItem('fk-quality', q); } catch (e) {}
  qBtn.querySelector('b').textContent = QUALITY[q].label;
  if (field) buildField();
  if (!silent) toast('3D quality: ' + QUALITY[q].label);
}
qBtn.querySelector('b').textContent = QUALITY[quality].label;
qBtn.addEventListener('click', () => setQuality({ auto: 'high', high: 'fast', fast: 'auto' }[quality]));
function autoTune() {
  if (quality !== 'auto' || !field) return;
  let frames = 0; const t0 = performance.now();
  const count = () => { frames++; if (performance.now() - t0 < 2000) requestAnimationFrame(count); else if (frames / 2 < 38) { quality = 'fast'; qBtn.querySelector('b').textContent = 'Auto · fast'; buildField(); } };
  requestAnimationFrame(count);
}

/* ---------- quick summary for busy readers ---------- */
const sum = $('#summary');
function openSummary() { sum.hidden = false; document.body.classList.add('sum-open'); if (lenis) lenis.stop(); $('#sumClose').focus(); }
function closeSummary() { sum.hidden = true; document.body.classList.remove('sum-open'); if (lenis) lenis.start(); $('#summaryBtn').focus(); }
$('#summaryBtn').addEventListener('click', openSummary);
$('#heroSummary').addEventListener('click', openSummary);
$('#sumClose').addEventListener('click', closeSummary);
sum.addEventListener('click', e => { if (e.target === sum) closeSummary(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sum.hidden) closeSummary(); });
$('#sumCopy').addEventListener('click', () => copy($('#sumBody').innerText, 'Summary'));

/* ---------- the flight from Herat ---------- */
const JSTOPS = [
  { label: 'Herat', lat: 34.35, lon: 62.2 },
  { label: 'California', lat: 37.0, lon: -120.5 },
  { label: 'Los Angeles', lat: 34.05, lon: -118.24, dy: 12 },
  { label: 'New Jersey', lat: 40.17, lon: -74.2 },
  { label: 'Herat', lat: 34.35, lon: 62.2 },
];
let journey = null, jP = 0, jShown = -2;
const stopsEls = $$('.stop'), routeSpans = $$('.route span');
if (window.Journey && !calm && hasGsap) {
  journey = Journey.create($('#globe'), JSTOPS);
  addEventListener('resize', () => journey.resize());
  let jVisible = false, jLast = performance.now();
  new IntersectionObserver(es => es.forEach(e => jVisible = e.isIntersecting)).observe($('#work'));
  gsap.ticker.add(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - jLast) / 1000); jLast = now;
    if (!jVisible) return;
    const P = journey.draw(dt);
    $('#jkm').textContent = Math.round(P.flown).toLocaleString('en-US');
  });
  setJourney(0);
} else {
  document.documentElement.classList.add('calm-journey');
}
function setJourney(p) {
  jP = Math.min(JSTOPS.length - 1, p);
  if (!journey) return;
  journey.set(jP);
  const k = Math.min(JSTOPS.length - 2, Math.floor(jP)), local = jP - k;
  const f = Math.max(0, Math.min(1, (local - 0.38) / 0.62));
  const active = jP >= JSTOPS.length - 1 ? JSTOPS.length - 1 : f <= 0 ? k : f >= 0.97 ? k + 1 : -1;
  if (active !== jShown) {
    jShown = active;
    stopsEls.forEach((el, i) => el.classList.toggle('on', i === active));
    $('#jstatus').textContent = active === -1 ? 'Flying to ' + JSTOPS[k + 1].label + '…' : active === 0 ? 'Ready for take-off in Herat' : active === JSTOPS.length - 1 ? 'Landed back home in Herat' : 'Landed in ' + JSTOPS[active].label;
  }
  routeSpans.forEach((sp, i) => sp.classList.toggle('on', i <= Math.floor(jP + 0.02) || (i === k + 1 && f >= 0.97)));
  gsap.set('#routeFill', { scaleX: jP / (JSTOPS.length - 1) });
}

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!calm && window.Lenis && hasGsap) {
  lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  window.__lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'), el = id === '#top' ? document.body : $(id);
  if (!el) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(id === '#top' ? 0 : el, { duration: 1.6 });
  else (id === '#top' ? window.scrollTo({ top: 0 }) : el.scrollIntoView());
}));

/* ---------- loader + intro ---------- */
async function boot() {
  const count = $('#lcount'), bar = $('#lbar');
  const set = v => { count.textContent = v; bar.style.width = v + '%'; };
  set(15);
  const fonts = document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]) : Promise.resolve();
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'img/portrait-density.png'; });
  set(55);
  await fonts; set(80);
  await new Promise(r => requestAnimationFrame(r));
  const ok = buildField(img);
  if (!ok) document.documentElement.classList.add('no-gl');
  set(100);
  if (hasGsap) gsap.ticker.add(frame); else (function loop() { frame(); requestAnimationFrame(loop); })();
  reveal();
}

function reveal() {
  document.body.classList.remove('loading');
  if (!hasGsap || calm) { $('#loader').remove(); intro = 2; afterIntro(); return; }
  if (lenis) lenis.start();
  $('#crumb').classList.add('show');
  const tl = gsap.timeline({ onComplete: afterIntro });
  tl.to('.lname span', { yPercent: -110, duration: .45, stagger: .05, ease: 'power3.in' })
    .to('.lmeta, .lbar', { opacity: 0, duration: .2 }, '<')
    .to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: .6, ease: 'expo.inOut', onComplete: () => $('#loader').remove() }, '-=.15')
    .to({ v: 0 }, { v: 1, duration: .8, ease: 'power2.inOut', onUpdate() { intro = this.targets()[0].v; } }, '-=.5')
    .to({ v: 1 }, { v: 2, duration: 1.5, ease: 'power3.inOut', onUpdate() { intro = this.targets()[0].v; } }, '+=.1')
    .from('.hero [data-split] .w > span', { yPercent: 120, rotate: 6, duration: 1, stagger: .05, ease: 'expo.out' }, 0.5)
    .from('.meaning, .hcta, .hlede, .hmeta, .scrollcue', { y: 24, opacity: 0, duration: .8, stagger: .07, ease: 'expo.out' }, 0.7)
    .from('.nav', { yPercent: -100, opacity: 0, duration: .8, ease: 'expo.out' }, 0.6);
}

function afterIntro() {
  intro = 2;
  setTimeout(autoTune, 600);
  if (lenis) lenis.start();
  $('#crumb').classList.add('show');
}

/* ---------- scroll choreography ---------- */
function scrollFx() {
  if (!hasGsap) return;
  // headings rise word by word
  $$('[data-split]').forEach(el => {
    if (el.closest('.hero')) return;
    gsap.from(el.querySelectorAll('.w > span'), { yPercent: 120, rotate: 5, duration: 1.2, stagger: .07, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
  });
  // statement lights up as you read
  $$('[data-scrub]').forEach(el => gsap.to(el.querySelectorAll('.sw'), { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 50%', scrub: true } }));
  // counters
  $$('[data-count]').forEach(el => {
    const end = +el.dataset.count, suf = el.dataset.suffix || '';
    const o = { v: 0 };
    gsap.to(o, { v: end, duration: 2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' }, onUpdate: () => el.textContent = Math.round(o.v) + suf });
  });
  // the flight: pin the journey and let scroll fly the plane
  if (journey) {
    const legs = JSTOPS.length - 1;
    ScrollTrigger.create({
      trigger: '.journey', start: 'top top', end: () => '+=' + innerHeight * (legs + 0.6) * 0.95, pin: true, scrub: true, anticipatePin: 1,
      onUpdate: s => setJourney(s.progress * (legs + 0.45)),
    });
  }
  if (window.Freelance) Freelance.pin();
  // timeline draws itself
  gsap.to('#tlFill', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#timeline', start: 'top 70%', end: 'bottom 70%', scrub: true } });
  $$('.timeline .role').forEach(r => {
    ScrollTrigger.create({ trigger: r, start: 'top 70%', onToggle: s => r.classList.toggle('on', s.isActive || s.progress > 0), onEnter: () => r.classList.add('on'), onLeaveBack: () => r.classList.remove('on') });
    gsap.from(r.children, { x: 40, opacity: 0, duration: 1, stagger: .06, ease: 'expo.out', scrollTrigger: { trigger: r, start: 'top 80%' } });
  });
  // toolkit cards
  gsap.from('.kit', { y: 50, opacity: 0, duration: 1, stagger: .07, ease: 'expo.out', scrollTrigger: { trigger: '.kits', start: 'top 85%' } });
  gsap.from('.term', { y: 60, opacity: 0, rotateX: 12, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.term', start: 'top 85%', onEnter: termIntro } });
  gsap.from('.cbtns > *, .csub', { y: 30, opacity: 0, duration: 1, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: '.cbtns', start: 'top 92%' } });
  // breadcrumb + nav state
  const names = { top: 'section#hero', about: 'section#about', work: 'section#work', experience: 'section#experience', stack: 'section#stack', contact: 'section#contact' };
  sections.forEach(sec => ScrollTrigger.create({
    trigger: sec, start: 'top 50%', end: 'bottom 50%',
    onToggle: s => {
      if (!s.isActive) return;
      $('#crumbSec').textContent = names[sec.id] || 'section';
      $$('.links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + sec.id));
    }
  }));
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => gsap.set('#crumbBar', { scaleX: s.progress }) });
  let lastY = 0;
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => {
    const y = s.scroll(), nav = $('.nav');
    nav.classList.toggle('solid', y > 40);
    nav.classList.toggle('hide', y > lastY && y > 400);
    lastY = y;
  } });
}
if (!calm) scrollFx();
else { $$('.timeline .role').forEach(r => r.classList.add('on')); termIntro(); }

/* ---------- marquee that reacts to scroll speed ---------- */
const rows = $$('.mrow').map(row => {
  row.innerHTML += row.innerHTML;
  return { row, x: 0, dir: +row.dataset.dir };
});
if (!calm && hasGsap) {
  let skew = 0;
  gsap.ticker.add((t, dms) => {
    const v = lenis ? lenis.velocity : 0;
    skew += (Math.max(-12, Math.min(12, v * 0.4)) - skew) * 0.1;
    rows.forEach(r => {
      const half = r.row.scrollWidth / 2;
      r.x -= r.dir * (0.6 + Math.abs(v) * 0.25) * (dms / 16);
      if (r.x <= -half) r.x += half;
      if (r.x > 0) r.x -= half;
      r.row.style.transform = `translate3d(${r.x}px,0,0) skewX(${-skew * r.dir}deg)`;
    });
  });
}

/* ---------- cursor, magnet, tilt, spotlight ---------- */
if (fine && hasGsap && !calm) {
  const ring = $('#cursor'), dot = $('#cdot'), label = $('#cursorLabel');
  const rx = gsap.quickTo(ring, 'x', { duration: .45, ease: 'power3' }), ry = gsap.quickTo(ring, 'y', { duration: .45, ease: 'power3' });
  const dx = gsap.quickTo(dot, 'x', { duration: .1 }), dy = gsap.quickTo(dot, 'y', { duration: .1 });
  addEventListener('pointermove', e => { document.body.classList.add('moved'); rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY); }, { passive: true });
  document.addEventListener('pointerover', e => {
    const lab = e.target.closest('[data-cursor]'), hot = e.target.closest('a,button,input');
    ring.classList.toggle('label', !!lab && !hot);
    ring.classList.toggle('hover', !!hot);
    label.textContent = lab && !hot ? lab.dataset.cursor : '';
  });
  $$('[data-magnetic]').forEach(el => {
    const mx = gsap.quickTo(el, 'x', { duration: .6, ease: 'elastic.out(1,.4)' }), my = gsap.quickTo(el, 'y', { duration: .6, ease: 'elastic.out(1,.4)' });
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * .35); my((e.clientY - r.top - r.height / 2) * .35); });
    el.addEventListener('pointerleave', () => { mx(0); my(0); });
  });
  $$('.pcard').forEach(c => {
    const rX = gsap.quickTo(c, 'rotationX', { duration: .6, ease: 'power3' }), rY = gsap.quickTo(c, 'rotationY', { duration: .6, ease: 'power3' });
    gsap.set(c, { transformPerspective: 900 });
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); rY(((e.clientX - r.left) / r.width - .5) * 10); rX(-((e.clientY - r.top) / r.height - .5) * 10); });
    c.addEventListener('pointerleave', () => { rX(0); rY(0); });
  });
}
$$('.kit').forEach(k => k.addEventListener('pointermove', e => {
  const r = k.getBoundingClientRect();
  k.style.setProperty('--mx', (e.clientX - r.left) + 'px'); k.style.setProperty('--my', (e.clientY - r.top) + 'px');
}));

/* ---------- terminal ---------- */
const tout = $('#tout'), tin = $('#tinput');
const say = (html, cls) => { const p = document.createElement('p'); if (cls) p.className = cls; p.innerHTML = html; tout.append(p); tout.scrollTop = tout.scrollHeight; return p; };
const cmds = {
  help: () => 'Try: <b>about</b> <b>skills</b> <b>experience</b> <b>work</b> <b>contact</b> <b>email</b> <b>linkedin</b> <b>github</b> <b>clear</b>',
  about: () => 'Ferdous Kazemi. Mid-level front-end developer in Herat, Afghanistan.\nDesigns the UI and UX, then builds it in React and Next.js.',
  skills: () => 'TypeScript  JavaScript  React  Next.js  Redux\nTailwind  shadcn/ui  Motion  Figma\nWordPress  HubSpot CMS  Shopify  MySQL  Azure',
  experience: () => 'INOLITIX          Aug 2022 – now\nTrue Tale         Aug 2022 – Jul 2024\nJAPCO Solutions   Nov 2023 – Jul 2024\n100ninemarketing  2024',
  work: () => { const el = $('#work'); lenis ? lenis.scrollTo(el, { duration: 1.6 }) : el.scrollIntoView(); return 'Opening selected work…'; },
  contact: () => `Email     <a href="mailto:${EMAIL}">${EMAIL}</a>\nLinkedIn  <a href="${LINKEDIN}" target="_blank" rel="noopener">ferdous-kazemi</a>`,
  email: () => { copy(EMAIL, 'Email'); return EMAIL + '  (copied)'; },
  linkedin: () => `<a href="${LINKEDIN}" target="_blank" rel="noopener">${LINKEDIN}</a>`,
  github: () => { const t = document.getElementById('ghAll'); return `${t && +t.dataset.v ? (+t.dataset.v).toLocaleString('en-US') + ' contributions · ' : ''}<a href="${GITHUB}" target="_blank" rel="noopener">${GITHUB}</a>`; },
  whoami: () => 'a visitor with very good taste',
  ls: () => 'about/  work/  experience/  stack/  contact/',
  sudo: () => 'Access granted. Email Ferdous and make the offer.',
  clear: () => { tout.innerHTML = ''; return null; },
};
let introDone = false;
async function termIntro() {
  if (introDone) return; introDone = true;
  const lines = [['npx hello-ferdous', 'cmd'], ['✔ Loaded 6+ years of front-end work'], ['✔ React · Next.js · TypeScript ready'], ['✔ Open to remote roles and freelance'], ['Type <b>help</b> to explore.']];
  for (const [txt, cls] of lines) {
    if (cls === 'cmd' && !calm) {
      const p = say('', 'cmd');
      for (let i = 1; i <= txt.length; i++) { p.textContent = txt.slice(0, i); await new Promise(r => setTimeout(r, 45)); }
    } else { say(txt, cls); }
    if (!calm) await new Promise(r => setTimeout(r, 260));
  }
}
$('#tform').addEventListener('submit', e => {
  e.preventDefault();
  const raw = tin.value.trim(); tin.value = '';
  if (!raw) return;
  say(esc(raw), 'cmd');
  const f = cmds[raw.split(/\s+/)[0].toLowerCase()];
  const out = f ? f() : `command not found: ${esc(raw)}. Try <b>help</b>.`;
  if (out) say(out);
});
$('#term').addEventListener('click', () => tin.focus({ preventScroll: true }));

/* ---------- honest footer metric ---------- */
addEventListener('load', () => setTimeout(() => {
  const nav = performance.getEntriesByType('navigation')[0];
  if (!nav) return;
  const kb = Math.round(performance.getEntriesByType('resource').reduce((s, r) => s + (r.transferSize || 0), nav.transferSize || 0) / 1024);
  $('#perf').textContent = `Hand-coded WebGL, GSAP and plain JavaScript. Loaded in ${Math.round(nav.loadEventStart || nav.domComplete)} ms${kb ? ', ' + kb + ' KB' : ''}.`;
}, 0));

boot();
}
