/* WebGL particle field that morphs between shapes as the page scrolls.
   One draw call, no library. Each shape is a Float32Array of xyz points. */
window.ParticleField = (function () {
  const VS = `
attribute vec4 aFrom;
attribute vec4 aTo;
attribute vec4 aRnd;
uniform float uMix, uTime, uDpr, uSize, uYaw, uPitch, uScale, uAspect;
uniform vec2 uMouse, uOffset;
uniform mat4 uProj;
varying float vTone, vHot, vFade, vB;
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
vec3 rotX(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z); }
void main(){
  float t = clamp((uMix - aRnd.x*0.35)/0.65, 0.0, 1.0);
  t = t*t*(3.0-2.0*t);
  vec3 p = mix(aFrom.xyz, aTo.xyz, t);
  vB = mix(aFrom.w, aTo.w, t);
  float burst = sin(3.14159*t);
  p += (aRnd.yzw-0.5) * burst * 1.6;
  p += (vB < 0.999 ? 0.25 : 1.0)*0.012*vec3(sin(uTime*1.3+aRnd.y*60.0), cos(uTime*1.1+aRnd.z*60.0), sin(uTime*0.9+aRnd.w*60.0));
  p = rotX(rotY(p*uScale, uYaw), uPitch);
  vec4 view = vec4(p.x+uOffset.x, p.y+uOffset.y, p.z-4.2, 1.0);
  vec4 clip = uProj*view;
  vec2 ndc = clip.xy/clip.w;
  vec2 d = ndc-uMouse; d.x *= uAspect;
  float dist = length(d);
  float f = smoothstep(0.22, 0.0, dist);
  vec2 dir = d/(dist+1e-4); dir.x /= uAspect;
  view.xy += dir*f*0.22;
  view.z += f*0.3;
  gl_Position = uProj*view;
  gl_PointSize = uSize*uDpr*mix(0.55+aRnd.y*0.9, 0.35+1.25*vB, step(vB, 0.999))*(4.2/-view.z);
  vTone = mix(aRnd.z, clamp((p.x+1.4)/2.8, 0.0, 1.0), 0.65);
  vHot = f*0.8 + burst*0.25;
  vFade = 0.55 + 0.45*smoothstep(-1.5, 1.2, p.z);
}`;
  const FS = `
precision mediump float;
uniform vec3 uA, uB;
uniform float uAlpha;
varying float vTone, vHot, vFade, vB;
void main(){
  vec2 c = gl_PointCoord-0.5;
  float r = length(c);
  if(r>0.5) discard;
  float soft = smoothstep(0.5, 0.0, r);
  vec3 col = mix(uA, uB, smoothstep(0.25, 0.95, vTone));
  col = mix(col, vec3(1.0), clamp(vHot, 0.0, 1.0)*0.5);
  gl_FragColor = vec4(col*1.25, soft*uAlpha*vFade*vB);
}`;

  /* ---------- shape builders, all roughly within x[-1.7,1.7] y[-1,1] ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a);

  function text(str, n, weight) {
    const c = document.createElement('canvas');
    const W = 1400, H = 420;
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 330;
    g.font = `${weight || 800} ${size}px Syne, "Arial Black", sans-serif`;
    while (g.measureText(str).width > W * 0.94 && size > 40) { size -= 10; g.font = `${weight || 800} ${size}px Syne, "Arial Black", sans-serif`; }
    g.fillText(str, W / 2, H / 2 + size * 0.04);
    const data = g.getImageData(0, 0, W, H).data, pts = [];
    for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (data[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
    const out = new Float32Array(n * 3), k = 3.4 / W;
    for (let i = 0; i < n; i++) {
      const j = (Math.random() * (pts.length / 2)) | 0;
      out[i * 3] = (pts[j * 2] - W / 2 + rnd(-1.5, 1.5)) * k;
      out[i * 3 + 1] = -(pts[j * 2 + 1] - H / 2 + rnd(-1.5, 1.5)) * k;
      out[i * 3 + 2] = rnd(-0.07, 0.07);
    }
    return out;
  }

  function atom(n) {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x, y, z;
      if (i < n * 0.16) {
        const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = 0.24 * Math.cbrt(Math.random());
        const s = Math.sqrt(1 - u * u);
        x = r * s * Math.cos(a); y = r * s * Math.sin(a); z = r * u;
      } else {
        const ring = i % 3, a = Math.random() * 6.283, rot = ring * Math.PI / 3;
        const ex = 1.3 * Math.cos(a) + rnd(-0.025, 0.025), ey = 0.48 * Math.sin(a) + rnd(-0.025, 0.025);
        x = ex * Math.cos(rot) - ey * Math.sin(rot);
        y = ex * Math.sin(rot) + ey * Math.cos(rot);
        z = rnd(-0.03, 0.03) + 0.25 * Math.sin(a + ring);
      }
      out.set([x, y, z], i * 3);
    }
    return out;
  }

  function browser(n) {
    // a floating browser window with UI blocks on three depth layers
    const W = 2.9, H = 1.85, segs = [], fills = [];
    const rect = (x, y, w, h, z) => { segs.push([x, y, x + w, y, z], [x + w, y, x + w, y - h, z], [x + w, y - h, x, y - h, z], [x, y - h, x, y, z]); };
    const x0 = -W / 2, y0 = H / 2;
    rect(x0, y0, W, H, 0);
    segs.push([x0, y0 - 0.2, x0 + W, y0 - 0.2, 0]);
    rect(x0 + 0.75, y0 - 0.06, 1.5, 0.09, 0.02);           // url bar
    fills.push([x0, y0 - 0.2, 0.55, H - 0.2, 0.02, 0.35]);   // sidebar
    rect(x0 + 0.72, y0 - 0.36, 1.25, 0.62, 0.22);           // card 1
    rect(x0 + 2.07, y0 - 0.36, 0.7, 0.62, 0.32);            // card 2
    rect(x0 + 0.72, y0 - 1.1, 2.05, 0.6, 0.12);             // chart card
    fills.push([x0 + 0.86, y0 - 0.5, 0.6, 0.08, 0.24, 1]);  // heading
    fills.push([x0 + 0.86, y0 - 0.66, 0.95, 0.04, 0.24, 1]);
    fills.push([x0 + 0.86, y0 - 0.76, 0.8, 0.04, 0.24, 1]);
    fills.push([x0 + 0.86, y0 - 0.86, 0.38, 0.1, 0.26, 1]); // button
    const out = new Float32Array(n * 3);
    const dots = [[x0 + 0.1, y0 - 0.1], [x0 + 0.2, y0 - 0.1], [x0 + 0.3, y0 - 0.1]];
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      let x, y, z;
      if (r < 0.5) {
        const s = segs[(Math.random() * segs.length) | 0], t = Math.random();
        x = s[0] + (s[2] - s[0]) * t + rnd(-0.008, 0.008); y = s[1] + (s[3] - s[1]) * t + rnd(-0.008, 0.008); z = s[4];
      } else if (r < 0.56) {
        const d = dots[(Math.random() * 3) | 0], a = Math.random() * 6.283, rr = 0.035 * Math.sqrt(Math.random());
        x = d[0] + rr * Math.cos(a); y = d[1] + rr * Math.sin(a); z = 0.01;
      } else if (r < 0.74) {
        // line chart inside chart card
        const t = Math.random();
        x = x0 + 0.85 + t * 1.8;
        y = y0 - 1.48 + 0.18 * Math.sin(t * 7.5) * (0.5 + t) + t * 0.12;
        z = 0.14;
      } else if (r < 0.82) {
        // bars in card 2
        const b = (Math.random() * 4) | 0, h = [0.25, 0.4, 0.3, 0.5][b];
        x = x0 + 2.17 + b * 0.14 + rnd(0, 0.08); y = y0 - 0.9 + Math.random() * h; z = 0.34;
      } else {
        const f = fills[(Math.random() * fills.length) | 0];
        if (Math.random() > f[5]) { i--; continue; }
        x = f[0] + Math.random() * f[2]; y = f[1] - Math.random() * f[3]; z = f[4];
      }
      out.set([x, y, z], i * 3);
    }
    return out;
  }

  function globe(n) {
    const out = new Float32Array(n * 3), R = 1.05;
    const ll = (lat, lon) => { lat *= Math.PI / 180; lon *= Math.PI / 180; return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; };
    const herat = ll(34.35, 62.2), cities = [ll(37.77, -122.42), ll(34.05, -118.24), ll(40.71, -74.0)];
    const nSphere = (n * 0.66) | 0, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < nSphere; i++) {
      const y = 1 - (i / (nSphere - 1)) * 2, r = Math.sqrt(1 - y * y), a = golden * i;
      out.set([Math.cos(a) * r * R, y * R, Math.sin(a) * r * R], i * 3);
    }
    for (let i = nSphere; i < n; i++) {
      const r = Math.random();
      let p;
      if (r < 0.12) {
        // glowing cluster on Herat and the US cities
        const c = Math.random() < 0.5 ? herat : cities[(Math.random() * 3) | 0];
        p = c.map(v => v * R + rnd(-0.035, 0.035));
      } else {
        const b = cities[(Math.random() * 3) | 0], t = Math.random();
        // slerp herat -> city with a lift
        const dot = herat[0] * b[0] + herat[1] * b[1] + herat[2] * b[2], om = Math.acos(dot), so = Math.sin(om);
        const k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
        const lift = R * (1 + 0.42 * Math.sin(Math.PI * t));
        p = [0, 1, 2].map(j => (herat[j] * k1 + b[j] * k2) * lift + rnd(-0.006, 0.006));
      }
      out.set(p, i * 3);
    }
    return out;
  }

  function bars(n) {
    // a 3D bar chart field, like a data-viz dashboard tilted in space
    const cols = 9, rows = 5, out = new Float32Array(n * 3), sp = 0.34;
    const hgt = (c, r) => 0.25 + 0.9 * (0.5 + 0.5 * Math.sin(c * 0.8 + r * 1.3)) * (0.55 + 0.45 * Math.cos(r * 0.7 - c * 0.3));
    for (let i = 0; i < n; i++) {
      const c = (Math.random() * cols) | 0, r = (Math.random() * rows) | 0, h = hgt(c, r);
      const cx = (c - (cols - 1) / 2) * sp, cz = (r - (rows - 1) / 2) * sp, w = 0.11;
      const face = Math.random();
      let x, y, z;
      if (face < 0.55) { // vertical edges
        const e = (Math.random() * 4) | 0;
        x = cx + (e & 1 ? w : -w); z = cz + (e & 2 ? w : -w); y = Math.random() * h;
      } else if (face < 0.85) { // top outline
        const t = Math.random() * 2 - 1, side = (Math.random() * 4) | 0;
        x = cx + (side < 2 ? t * w : (side === 2 ? w : -w)); z = cz + (side < 2 ? (side ? w : -w) : t * w); y = h;
      } else { // floor grid
        x = rnd(-1.6, 1.6); z = cz + (Math.random() < 0.5 ? -sp / 2 : sp / 2); y = 0;
      }
      out.set([x, y - 0.65, z], i * 3);
    }
    return out;
  }

  /* stippled portrait: point density follows a grayscale density map, brighter parts sit closer */
  function portrait(img, n) {
    const W = img.naturalWidth, H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    let nz = 0;
    for (let j = 0; j < W * H; j++) if (d[j * 4] > 10) nz++;
    const step = Math.max(0.5, Math.sqrt(nz / (n * 0.92)));
    const out = new Float32Array(n * 4), k = 2.5 / H;
    let i = 0;
    for (let y = 0; y < H && i < n; y += step) for (let x = 0; x < W && i < n; x += step) {
      const v = d[((y | 0) * W + (x | 0)) * 4] / 255;
      if (v < 0.04) continue;
      out.set([(x - W / 2) * k, -(y - H / 2) * k, v * 0.3, Math.min(0.998, v * 1.15)], i * 4); i++;
    }
    for (; i < n; i++) { // leftovers drift as faint dust around the portrait
      const a = Math.random() * 6.283, r = 1.2 + Math.random() * 1.4;
      out.set([Math.cos(a) * r, Math.sin(a) * r * 0.9, rnd(-0.6, 0.3), 0.12], i * 4);
    }
    return out;
  }

  /* ---------- engine ---------- */
  function create(canvas, opts) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const N = opts.count;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const U = {};
    ['uMix', 'uTime', 'uDpr', 'uSize', 'uYaw', 'uPitch', 'uScale', 'uAspect', 'uMouse', 'uOffset', 'uProj', 'uA', 'uB', 'uAlpha'].forEach(k => U[k] = gl.getUniformLocation(prog, k));
    const buf = (name, size, data, usage) => {
      const b = gl.createBuffer(), loc = gl.getAttribLocation(prog, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };
    const rnd4 = new Float32Array(N * 4);
    for (let i = 0; i < rnd4.length; i++) rnd4[i] = Math.random();
    const shapes = opts.shapes.map(a => {
      if (a.length === N * 4) return a;
      const o = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) { o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; o[i * 4 + 3] = 1; }
      return o;
    });
    const bFrom = buf('aFrom', 4, shapes[0], gl.DYNAMIC_DRAW);
    const bTo = buf('aTo', 4, shapes[0], gl.DYNAMIC_DRAW);
    buf('aRnd', 4, rnd4, gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform3fv(U.uA, opts.colorA); gl.uniform3fv(U.uB, opts.colorB);

    let pair = [0, 0], w = 0, h = 0, dpr = 1;
    function setPair(a, b) {
      if (pair[0] === a && pair[1] === b) return;
      pair = [a, b];
      gl.bindBuffer(gl.ARRAY_BUFFER, bFrom); gl.bufferSubData(gl.ARRAY_BUFFER, 0, shapes[a]);
      gl.bindBuffer(gl.ARRAY_BUFFER, bTo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, shapes[b]);
    }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 1.75);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const f = 1 / Math.tan((45 * Math.PI / 180) / 2), a = w / h, near = 0.1, far = 50;
      gl.uniformMatrix4fv(U.uProj, false, new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]));
      gl.uniform1f(U.uAspect, a);
      gl.uniform1f(U.uDpr, dpr);
    }
    function draw(s) {
      setPair(s.from, s.to);
      gl.uniform1f(U.uMix, s.mix); gl.uniform1f(U.uTime, s.time);
      gl.uniform1f(U.uSize, s.size); gl.uniform1f(U.uYaw, s.yaw); gl.uniform1f(U.uPitch, s.pitch);
      gl.uniform1f(U.uScale, s.scale); gl.uniform2f(U.uMouse, s.mx, s.my);
      gl.uniform2f(U.uOffset, s.ox, s.oy); gl.uniform1f(U.uAlpha, s.alpha);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, N);
    }
    resize();
    return { resize, draw, size: () => ({ w, h }) };
  }

  return { create, shapes: { text, atom, browser, globe, bars, portrait } };
})();
