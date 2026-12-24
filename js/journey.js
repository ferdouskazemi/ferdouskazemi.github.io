/* Dotted-earth globe with a paper plane that flies the career route.
   Plain 2D canvas: ~7,000 land dots from Natural Earth (world-atlas 50m), orthographic projection. */
window.Journey = (function () {
  const RAD = Math.PI / 180;
  const vec = (lat, lon) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  const toLL = v => [Math.asin(Math.max(-1, Math.min(1, v[1]))) / RAD, Math.atan2(v[0], v[2]) / RAD];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function slerp(a, b, t) {
    const om = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
    if (om < 1e-6) return a.slice();
    const so = Math.sin(om), k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }
  const km = (a, b) => 6371 * Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function create(canvas, stops, opts) {
    const g = canvas.getContext('2d');
    const L = window.LAND || [];
    const land = [];
    for (let i = 0; i < L.length; i += 2) land.push(vec(L[i] / 10, L[i + 1] / 10));
    const S = stops.map(s => ({ ...s, v: vec(s.lat, s.lon) }));
    const legKm = [];
    for (let i = 0; i < S.length - 1; i++) legKm.push(km(S[i].v, S[i + 1].v));

    let w = 0, h = 0, dpr = 1, cx = 0, cy = 0, R = 100;
    let camLat = S[0].lat * 0.6, camLon = S[0].lon, progress = 0, time = 0;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = w > 860;
      if (wide) { R = Math.min(h * 0.4, w * 0.26); cx = w * 0.7; cy = h * 0.54; }
      else { R = Math.min(w * 0.4, h * 0.2); cx = w * 0.5; cy = h * 0.27; }
    }
    // rotation: yaw by -camLon, then pitch by camLat
    let cy1, sy1, cp1, sp1;
    function setCam() { cy1 = Math.cos(-camLon * RAD); sy1 = Math.sin(-camLon * RAD); cp1 = Math.cos(camLat * RAD); sp1 = Math.sin(camLat * RAD); }
    function proj(v, lift) {
      const x1 = v[0] * cy1 + v[2] * sy1, z1 = -v[0] * sy1 + v[2] * cy1;
      const y2 = v[1] * cp1 - z1 * sp1, z2 = v[1] * sp1 + z1 * cp1;
      const r = R * (lift || 1);
      return { x: cx + x1 * r, y: cy - y2 * r, z: z2 };
    }
    // where the plane is for a given progress (0 .. stops-1)
    function planeAt(p) {
      const k = Math.min(S.length - 2, Math.max(0, Math.floor(p)));
      const local = Math.min(1, Math.max(0, p - k));
      const f = ease(Math.min(1, Math.max(0, (local - 0.38) / 0.62)));
      const v = slerp(S[k].v, S[k + 1].v, f);
      const lift = 1 + Math.sin(Math.PI * f) * Math.min(0.2, 0.03 + legKm[k] / 60000);
      let flown = 0; for (let i = 0; i < k; i++) flown += legKm[i];
      flown += legKm[k] * f;
      return { v, lift, k, f, flown, flying: f > 0 && f < 1 };
    }
    function arcPoints(k, upTo) {
      const pts = [], n = 48, top = Math.min(0.2, 0.03 + legKm[k] / 60000);
      for (let i = 0; i <= n * upTo; i++) {
        const t = i / n, v = slerp(S[k].v, S[k + 1].v, t);
        pts.push(proj(v, 1 + Math.sin(Math.PI * t) * top));
      }
      return pts;
    }
    function strokeArc(pts, dash) {
      g.setLineDash(dash || []);
      g.beginPath();
      let pen = false;
      for (const p of pts) {
        if (p.z < -0.05) { pen = false; continue; }
        if (!pen) { g.moveTo(p.x, p.y); pen = true; } else g.lineTo(p.x, p.y);
      }
      g.stroke();
    }
    function drawPlane(x, y, ang, s) {
      g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
            g.fillStyle = '#f3f1ec';
      g.beginPath(); g.moveTo(14, 0); g.lineTo(-10, -9); g.lineTo(-5, 0); g.lineTo(-10, 9); g.closePath(); g.fill();
      g.fillStyle = '#a78bfa';
      g.beginPath(); g.moveTo(14, 0); g.lineTo(-5, 0); g.lineTo(-10, 9); g.closePath(); g.fill();
      g.restore();
    }

    function draw(dt) {
      time += dt;
      const P = planeAt(progress);
      // camera follows the plane, gently
      const [pl, pn] = toLL(P.v);
      let dl = pn - camLon; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
      camLon += dl * Math.min(1, dt * 3.2);
      camLat += (Math.max(-20, Math.min(70, pl * 0.85)) - camLat) * Math.min(1, dt * 3.2);
      setCam();
      g.clearRect(0, 0, w, h);
      // atmosphere
      const glow = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
      glow.addColorStop(0, 'rgba(92,225,255,.16)'); glow.addColorStop(1, 'rgba(92,225,255,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.35, 0, 7); g.fill();
      const body = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
      body.addColorStop(0, '#16203a'); body.addColorStop(1, '#090b13');
      g.fillStyle = body; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      g.strokeStyle = 'rgba(92,225,255,.35)'; g.lineWidth = 1; g.setLineDash([]); g.stroke();
      // land dots, brighter toward the viewer: one projection pass, four batched fills
      const ds = Math.max(1.2, R / 150), half = ds / 2;
      const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      const ca = cy1, sa = sy1, cb = cp1, sb = sp1;
      for (let i = 0; i < land.length; i++) {
        const v = land[i];
        const z1 = -v[0] * sa + v[2] * ca, z2 = v[1] * sb + z1 * cb;
        if (z2 <= 0) continue;
        const x1 = v[0] * ca + v[2] * sa, y2 = v[1] * cb - z1 * sb;
        paths[z2 < 0.25 ? 0 : z2 < 0.5 ? 1 : z2 < 0.78 ? 2 : 3].rect(cx + x1 * R - half, cy - y2 * R - half, ds, ds);
      }
      ['rgba(120,150,200,.18)', 'rgba(130,180,230,.35)', 'rgba(140,210,250,.55)', 'rgba(170,230,255,.8)'].forEach((c, b) => { g.fillStyle = c; g.fill(paths[b]); });
      // planned route, dashed
      g.lineWidth = 1.2; g.strokeStyle = 'rgba(243,241,236,.28)';
      for (let k = 0; k < S.length - 1; k++) strokeArc(arcPoints(k, 1), [4, 6]);
      // flown route, glowing
      const grad = g.createLinearGradient(cx - R, cy, cx + R, cy);
      grad.addColorStop(0, '#5ce1ff'); grad.addColorStop(1, '#a78bfa');
      g.strokeStyle = 'rgba(92,225,255,.18)'; g.lineWidth = 7;
      for (let k = 0; k <= P.k; k++) strokeArc(arcPoints(k, k < P.k ? 1 : P.f));
      g.strokeStyle = grad; g.lineWidth = 2.4;
      for (let k = 0; k <= P.k; k++) strokeArc(arcPoints(k, k < P.k ? 1 : P.f));
      g.setLineDash([]);
      // stops
      g.font = '600 12px Inter, system-ui, sans-serif'; g.textBaseline = 'middle';
      S.forEach((s, i) => {
        if (i === S.length - 1 && s.lat === S[0].lat && s.lon === S[0].lon) return;
        const p = proj(s.v);
        if (p.z <= 0.05) return;
        const active = (Math.round(progress) === i || (i === 0 && Math.round(progress) === S.length - 1 && S[S.length - 1].lat === s.lat));
        const pulse = (time * 0.8 + i * 0.3) % 1;
        g.strokeStyle = `rgba(92,225,255,${(1 - pulse) * 0.8})`; g.lineWidth = 1.5;
        g.beginPath(); g.arc(p.x, p.y, 4 + pulse * 16, 0, 7); g.stroke();
        g.fillStyle = active ? '#5ce1ff' : '#f3f1ec';
        g.beginPath(); g.arc(p.x, p.y, active ? 5 : 3.5, 0, 7); g.fill();
        g.fillStyle = `rgba(243,241,236,${0.4 + 0.6 * p.z})`;
        g.fillText(s.label, p.x + 10, p.y + (s.dy || -12));
      });
      // plane
      const here = proj(P.v, P.lift);
      const ahead = proj(planeAt(Math.min(S.length - 1 - 1e-4, progress + (P.flying ? 0.01 : 0))).v, P.lift);
      let ang;
      if (P.flying) ang = Math.atan2(ahead.y - here.y, ahead.x - here.x);
      else {
        const k = Math.min(S.length - 2, Math.round(progress));
        const nx = proj(slerp(S[k].v, S[k + 1].v, 0.05), 1.02);
        const st = proj(S[k].v);
        ang = Math.atan2(nx.y - st.y, nx.x - st.x) + Math.sin(time * 2) * 0.05;
      }
      if (here.z > -0.05) drawPlane(here.x, here.y - (P.flying ? 0 : 12 + Math.sin(time * 2.4) * 3), ang, Math.max(0.8, R / 230));
      return P;
    }
    resize();
    return {
      resize, draw,
      set(p) { progress = Math.max(0, Math.min(S.length - 1, p)); },
      totalKm: () => legKm.reduce((a, b) => a + b, 0),
    };
  }
  return { create };
})();
