/* Freelance browser: each tab types its URL, loads, then builds the site from wireframe to pixels */
(function () {
  const SITES = [
    { name: 'MSN Forensics', url: 'msnforenzix.com', kind: 'Forensic accounting firm · Sherman Oaks, California',
      desc: 'A calm, trustworthy site for investigators who work with law firms: clear services, industries and a fast path to contact.',
      log: ['Brand grid and type scale', 'Service and industry pages', 'Analytics hero with live chart', 'Responsive and SEO-ready'],
      stack: ['WordPress', 'Custom theme', 'Chart.js', 'SEO'] },
    { name: 'Safari Beauty Salon', url: 'safaribeautysalon.com', kind: 'Men\u2019s salon · Herat, Afghanistan',
      desc: 'A dark, premium Persian site with real online booking: pick a day, pick a barber, pick a time, done.',
      log: ['Right-to-left Persian layout', 'Booking calendar with free slots', 'Barber profiles and gallery', 'Packages and services'],
      stack: ['Next.js', 'React', 'RTL', 'Booking'] },
    { name: 'Herat Saffron', url: 'heratsaffron.af', kind: 'Saffron online shop · Herat, Afghanistan',
      desc: 'A mobile-first shop for Herat saffron in Dari and Pashto, with prices in Afghani and one-tap WhatsApp support.',
      log: ['Persian and Pashto storefront', 'Product cards and quick add to cart', 'Two-step checkout', 'WhatsApp support button'],
      stack: ['WordPress', 'WooCommerce', 'RTL', 'Mobile-first'] },
    { name: 'M&M Legacy', url: 'mmlegacyimprovement.com', kind: 'Home improvement · Howell, New Jersey',
      desc: 'A local contractor site built to be found: service pages, 30+ town pages and Google reviews front and centre.',
      log: ['Lead-first hero and estimate button', 'Service area pages for 30+ towns', 'Google reviews widget', 'Local SEO and blog'],
      stack: ['WordPress', 'Yoast SEO', 'Local SEO', 'Blog'] },
    { name: 'Taglet', url: 'taglet.io', kind: 'Smart packaging SaaS · Los Angeles, US',
      desc: 'The marketing site for a platform that turns any product package into a digital channel, from tag scan to analytics.',
      log: ['Product story and industry pages', 'KPI pages: conversion, LTV, NPS', 'Demo and sign-up funnels', 'HubSpot, Hotjar and GA tracking'],
      stack: ['WordPress', 'HubSpot', 'GTM', 'SEO'] },
  ];
  const root = document.getElementById('freelance');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const tabs = [...root.querySelectorAll('.tab')], sites = [...root.querySelectorAll('.site')];
  const urlEl = $('#flUrl'), load = $('#flLoad'), log = $('#flLog');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = -1, timers = [], visible = false, auto = null, userTook = false;
  const later = (fn, ms) => timers.push(setTimeout(fn, reduce ? 0 : ms));
  const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);

  function show(i, force) {
    if (i === cur && !force) return;
    cur = i;
    timers.forEach(clearTimeout); timers = [];
    const S = SITES[i];
    tabs.forEach((t, k) => t.setAttribute('aria-selected', k === i));
    sites.forEach((s, k) => s.classList.toggle('on', k === i));
    sites.forEach(s => s.classList.remove('built'));
    $('#flNum').textContent = String(i + 1).padStart(2, '0');
    $('#flName').textContent = S.name;
    $('#flKind').textContent = S.kind;
    $('#flDesc').textContent = S.desc;
    $('#flStack').innerHTML = S.stack.map(s => `<span>${s}</span>`).join('');
    const v = $('#flVisit'); v.href = 'https://' + S.url + '/'; v.setAttribute('aria-label', 'Visit ' + S.name + ' (opens in a new tab)');
    log.innerHTML = S.log.map(l => `<li>${l}</li>`).join('');
    // type the address
    urlEl.textContent = '';
    [...S.url].forEach((ch, k) => later(() => { urlEl.textContent += ch; }, 25 * k));
    later(() => { load.classList.remove('go'); void load.offsetWidth; load.classList.add('go'); }, 25 * S.url.length + 60);
    later(() => sites[i].classList.add('built'), 25 * S.url.length + 200);
    [...log.children].forEach((li, k) => later(() => li.classList.add('in'), 25 * S.url.length + 900 + k * 450));
    if (i === 2) { const c = $('#flCart'); c.textContent = fa(0); later(() => c.textContent = fa(1), 4200); later(() => c.textContent = fa(2), 5200); }
  }

  tabs.forEach((t, k) => t.addEventListener('click', () => {
    userTook = true;
    if (pinST) { const p = (k + 0.5) / SITES.length; scrollToProgress(p); }
    show(k);
  }));
  root.querySelector('.bw-tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (cur + (e.key === 'ArrowRight' ? 1 : SITES.length - 1)) % SITES.length;
    tabs[n].focus(); tabs[n].click();
  });

  // phones and tablets: no pin, gently auto-advance while visible
  function tick() { if (visible && !userTook && !pinST) show((cur + 1) % SITES.length); }
  new IntersectionObserver(es => es.forEach(e => {
    visible = e.isIntersecting;
    if (visible && cur < 0) show(0, true);
    if (visible && !pinST && !auto) auto = setInterval(tick, 7000);
    if (!visible && auto) { clearInterval(auto); auto = null; }
  }), { threshold: 0.35 }).observe(root.querySelector('.bw'));

  // desktop: pinned, scroll picks the tab
  let pinST = null;
  function scrollToProgress(p) {
    const y = pinST.start + (pinST.end - pinST.start) * p;
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1 }); else scrollTo({ top: y, behavior: 'smooth' });
  }
  function pin() {
    if (!window.ScrollTrigger || !matchMedia('(min-width: 1000px) and (min-height: 640px)').matches) return;
    pinST = ScrollTrigger.create({
      trigger: root.querySelector('.flpin'), start: 'top top', end: () => '+=' + innerHeight * (SITES.length - 0.4) * 0.9, pin: true, anticipatePin: 1,
      onUpdate: s => show(Math.min(SITES.length - 1, Math.floor(s.progress * SITES.length))),
    });
  }
  window.Freelance = { pin, show };
})();
