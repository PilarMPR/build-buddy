// The passive tree drawing: pan, zoom, search marks and path preview.
import { Rules } from '../engine/rules.js';

export const Tree = (() => {
  const G = Rules.G,
    C = {};
  // The colours come from css/tokens.css, so the drawing follows the light and dark theme
  const paints = () => {
    const s = getComputedStyle(document.documentElement);
    for (const [k, v] of Object.entries({
      line: 't-line',
      on: 't-mine',
      path: 't-path',
      node: 't-node',
      big: 't-big',
      key: 't-key',
      jewel: 't-jewel',
      attr: 't-node',
      ink: 't-ink',
      mark: 't-key',
      bg: 'map',
      fill: 't-fill',
    }))
      C[k] = s.getPropertyValue('--' + v).trim();
  };
  const SIZE = { '': 32, attr: 36, big: 58, key: 80, jewel: 54, start: 150, asc: 80 };
  let cv,
    cx,
    on,
    b = null,
    mode = 'main',
    W = 0,
    H = 0,
    x = 0,
    y = 0,
    k = 0.05,
    nodes = [],
    edges = [],
    own = new Set(),
    way = new Set(),
    mark = new Set(),
    sel = null,
    hov = null,
    raf = 0,
    only = false,
    anim = 0;
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const inMode = (n) => (mode === 'sub' ? n.a === Rules.ascOf(b) : !n.a);
  const shape = (e) => {
    const p = G.node.get(e[0]),
      q = G.node.get(e[1]);
    if (e.s) return e.s;
    let c = null;
    if (e.length === 5) c = [e[3], e[4], Math.hypot(p.x - e[3], p.y - e[4])];
    else if (e[2]) {
      const r = G.radii[Math.abs(e[2])],
        dx = q.x - p.x,
        dy = q.y - p.y,
        d = Math.hypot(dx, dy);
      if (r && d < 2 * r && d) {
        const h = Math.sqrt(r * r - (d * d) / 4) * (e[2] > 0 ? 1 : -1);
        c = [p.x + dx / 2 + (h * dy) / d, p.y + dy / 2 - (h * dx) / d, r];
      }
    }
    if (!c) return (e.s = { p, q });
    const a = Math.atan2(p.y - c[1], p.x - c[0]);
    let t = Math.atan2(q.y - c[1], q.x - c[0]) - a;
    t = ((((t + 3 * Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    return (e.s = { p, q, c, a, t });
  };
  // "look" shows a build that is not the open one. Then the map moves, but a tap does nothing, not even the second of a double one
  function refresh(build, m = mode, look = false) {
    b = build;
    only = look;
    const moved = m !== mode;
    mode = m;
    own = new Set(b.tree);
    for (const r of [...Rules.rootsOf(b, true), ...Rules.rootsOf(b, false)]) own.add(r);
    nodes = [...G.node.values()].filter((n) => inMode(n) && (n.t === 'start' || n.t === 'asc' || Rules.visible(b, n)));
    const v = new Set(nodes.map((n) => n.i));
    edges = G.edges.filter((e) => v.has(e[0]) && v.has(e[1]));
    way = new Set();
    if (sel && !v.has(sel)) sel = null;
    if (moved) home();
    draw();
  }
  function home() {
    if (!W) {
      k = 0;
      return;
    }
    if (!b) return;
    if (mode === 'sub') {
      const xs = nodes.map((n) => n.x),
        ys = nodes.map((n) => n.y);
      if (!xs.length) return;
      const a = Math.min(...xs),
        c = Math.max(...xs),
        d = Math.min(...ys),
        e = Math.max(...ys);
      k = Math.min(0.45, W / (c - a + 500), (H - 60) / (e - d + 500));
      x = (a + c) / 2;
      y = (d + e) / 2 - 30 / k;
    } else {
      fit(b.tree);
    }
    draw();
  }
  // Moves the map so these passives and the start are in sight. "low" is how much of the bottom is covered
  function fit(ids, low = 0) {
    if (!W || !b) return;
    anim++;
    const l = [G.start[mode === 'sub' ? Rules.ascOf(b) : b.cls], ...ids].map((i) => G.node.get(i)).filter((n) => n && inMode(n));
    const a = Math.min(...l.map((n) => n.x)),
      c = Math.max(...l.map((n) => n.x)),
      d = Math.min(...l.map((n) => n.y)),
      e = Math.max(...l.map((n) => n.y));
    k = Math.min(mode === 'sub' ? 0.45 : 0.11, W / (c - a + 1600), (H - 90 - low) / (e - d + 1600));
    x = (a + c) / 2;
    y = (d + e) / 2 - (32 - low / 2) / k;
    draw();
  }
  const draw = () => {
    raf ||= requestAnimationFrame(paint);
  };
  function paint() {
    raf = 0;
    if (!b || !W) return;
    const dpr = Math.min(devicePixelRatio || 1, 2),
      sx = (n) => (n.x - x) * k + W / 2,
      sy = (n) => (n.y - y) * k + H / 2;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.fillStyle = C.bg;
    cx.fillRect(0, 0, W, H);
    const seen = (n) => {
      const a = sx(n),
        c = sy(n);
      return a > -90 && c > -90 && a < W + 90 && c < H + 90;
    };
    const line = (e, o = shape(e)) => {
      if (o.c) {
        cx.moveTo(sx(o.p), sy(o.p));
        cx.arc((o.c[0] - x) * k + W / 2, (o.c[1] - y) * k + H / 2, o.c[2] * k, o.a, o.a + o.t, o.t < 0);
      } else {
        cx.moveTo(sx(o.p), sy(o.p));
        cx.lineTo(sx(o.q), sy(o.q));
      }
    };
    const hot = (i) => own.has(i),
      soft = (i) => way.has(i) || own.has(i),
      L = [[], [], []];
    for (const e of edges) {
      const p = G.node.get(e[0]),
        q = G.node.get(e[1]);
      if (!seen(p) && !seen(q)) continue;
      L[hot(e[0]) && hot(e[1]) ? 2 : soft(e[0]) && soft(e[1]) && way.size ? 1 : 0].push(e);
    }
    L.forEach((l, i) => {
      cx.beginPath();
      for (const e of l) line(e);
      cx.strokeStyle = [C.line, C.path, C.on][i];
      cx.lineWidth = [Math.max(0.7, 12 * k), Math.max(2, 20 * k), Math.max(2.2, 24 * k)][i];
      cx.stroke();
    });
    const labels = [];
    for (const n of nodes) {
      if (!seen(n)) continue;
      const a = sx(n),
        c = sy(n),
        t = n.t || '',
        got = hot(n.i),
        r = Math.max(SIZE[t] * k, t === 'key' ? 4 : t === 'big' || t === 'jewel' ? 2.8 : t === 'start' ? 7 : 1.5);
      cx.beginPath();
      if (t === 'key' || t === 'jewel') {
        const s = r * 1.15;
        cx.moveTo(a, c - s);
        cx.lineTo(a + s, c);
        cx.lineTo(a, c + s);
        cx.lineTo(a - s, c);
        cx.closePath();
      } else cx.arc(a, c, r, 0, 7);
      const col = got ? C.on : way.has(n.i) ? C.path : t === 'key' ? C.key : t === 'jewel' ? C.jewel : t === 'big' ? C.big : t === 'attr' ? C.attr : C.node;
      if (r > 5) {
        cx.fillStyle = got || way.has(n.i) ? col : C.fill;
        cx.fill();
        cx.strokeStyle = col;
        cx.lineWidth = Math.max(1.5, r * 0.16);
        cx.stroke();
        if (got) {
          cx.beginPath();
          cx.arc(a, c, r * 0.38, 0, 7);
          cx.fillStyle = C.bg;
          cx.fill();
        }
      } else {
        cx.fillStyle = col;
        cx.fill();
      }
      if (mark.has(n.i) || n.i === sel || n.i === hov) {
        cx.beginPath();
        cx.arc(a, c, Math.max(r + 5, 9), 0, 7);
        cx.strokeStyle = n.i === sel || n.i === hov ? C.ink : C.mark;
        cx.lineWidth = 2.5;
        cx.stroke();
      }
      if (t === 'start') labels.push([0, a, c + r + 16, n.c.filter((z) => Rules.CLASSES[z]).join(' / '), '600 17px Grenze,serif', C.ink]);
      else if (n.i === sel || n.i === hov || (mark.has(n.i) && k > 0.03))
        labels.push([1, a, c + r + 17, Rules.nodeText(b, n).name, '700 15px "Alegreya Sans",sans-serif', C.ink]);
      else if ((k > 0.075 && (t === 'key' || t === 'big' || t === 'asc')) || (got && k > 0.045 && (t === 'big' || t === 'key')))
        labels.push([
          got ? 2 : t === 'key' ? 3 : 4,
          a,
          c + r + 15,
          Rules.nodeText(b, n).name.replace('Weapon Mastery: ', ''),
          '500 14px "Alegreya Sans",sans-serif',
          got ? C.ink : C.big,
        ]);
    }
    cx.textAlign = 'center';
    const boxes = [];
    for (const [, a, c, s, f, col] of labels.sort((p, q) => p[0] - q[0])) {
      cx.font = f;
      const w = cx.measureText(s).width / 2 + 4;
      if (boxes.some((o) => a - w < o[2] && a + w > o[0] && c - 13 < o[3] && c + 5 > o[1])) continue;
      boxes.push([a - w, c - 13, a + w, c + 5]);
      cx.lineWidth = 4;
      cx.strokeStyle = C.bg;
      cx.lineJoin = 'round';
      cx.strokeText(s, a, c);
      cx.fillStyle = col;
      cx.fillText(s, a, c);
    }
  }
  const hit = (px, py, touch) => {
    let best = null,
      bd = 1e9;
    for (const n of nodes) {
      if (n.t === 'start' || n.t === 'asc') continue;
      const d = Math.hypot((n.x - x) * k + W / 2 - px, (n.y - y) * k + H / 2 - py) - SIZE[n.t || ''] * k;
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    return bd < (touch ? 18 : 7) ? best : null;
  };
  const zoom = (f, px = W / 2, py = H / 2) => {
    const n = Math.min(0.7, Math.max(0.011, k * f));
    x += (px - W / 2) * (1 / k - 1 / n);
    y += (py - H / 2) * (1 / k - 1 / n);
    k = n;
    draw();
  };
  function focus(id, scale = 0.13) {
    const n = G.node.get(id);
    sel = id;
    const X = x,
      Y = y,
      K = k,
      t0 = performance.now(),
      to = Math.max(scale, Math.min(k, 0.3)),
      run = ++anim;
    if (still.matches || !W) {
      x = n.x;
      y = n.y;
      k = to;
      return draw();
    }
    const step = (t) => {
      if (run !== anim) return;
      const p = Math.min(1, (t - t0) / 380),
        e = 1 - (1 - p) ** 3;
      x = X + (n.x - X) * e;
      y = Y + (n.y - Y) * e;
      k = K + (to - K) * e;
      draw();
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // The whole tree as a still picture, for the start screen
  function poster(el) {
    const r = el.getBoundingClientRect(),
      d = Math.min(devicePixelRatio || 1, 2),
      g = el.getContext('2d');
    if (!r.width) return;
    el.width = r.width * d;
    el.height = r.height * d;
    const s = Math.max(r.width / 52000, r.height / 40000) * d,
      X = (v) => v * s + el.width / 2,
      Y = (v) => v * s + el.height / 2;
    for (const c of [C.line, C.on]) {
      g.beginPath();
      for (const e of G.edges) {
        const o = shape(e);
        if (o.p.a || o.p.u || (c === C.on) !== Math.hypot(o.p.x, o.p.y) < 4200) continue;
        g.moveTo(X(o.p.x), Y(o.p.y));
        o.c ? g.arc(X(o.c[0]), Y(o.c[1]), o.c[2] * s, o.a, o.a + o.t, o.t < 0) : g.lineTo(X(o.q.x), Y(o.q.y));
      }
      g.strokeStyle = c;
      g.lineWidth = d * 0.9;
      g.stroke();
    }
    for (const n of G.node.values()) {
      if (n.a || n.u || n.t === 'start' || !G.near.get(n.i).length) continue;
      g.beginPath();
      g.arc(X(n.x), Y(n.y), d * (n.t === 'key' ? 3 : n.t === 'big' ? 2 : 1.1), 0, 7);
      g.fillStyle = n.t === 'key' ? C.key : n.t === 'jewel' ? C.jewel : n.t === 'big' ? C.big : C.node;
      g.fill();
    }
  }
  const setHover = (n) => {
    if (only) return;
    const id = n?.i || null;
    if (id === hov) return;
    hov = id;
    way = new Set(id && !own.has(id) ? Rules.path(b, id) || [] : []);
    cv.style.cursor = id ? 'pointer' : '';
    on.hover(id);
    draw();
  };
  function init(canvas, hooks) {
    paints();
    addEventListener('themechange', () => {
      paints();
      draw();
    });
    cv = canvas;
    on = hooks;
    cx = cv.getContext('2d');
    const ro = new ResizeObserver(() => {
      const r = cv.getBoundingClientRect();
      if (!r.width) return;
      const first = !W;
      W = r.width;
      H = r.height;
      const d = Math.min(devicePixelRatio || 1, 2);
      cv.width = W * d;
      cv.height = H * d;
      if (first || !k) home();
      draw();
    });
    ro.observe(cv);
    document.fonts?.ready.then(draw);
    const ps = new Map();
    let moved = false,
      gap = 0;
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      anim++;
      cv.setPointerCapture(e.pointerId);
      ps.set(e.pointerId, at(e));
      if (ps.size === 1) moved = false;
      else {
        moved = true;
        gap = 0;
      }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = at(e),
        o = ps.get(e.pointerId);
      if (!o) {
        if (e.pointerType === 'mouse') setHover(hit(...p));
        return;
      }
      if (ps.size === 1) {
        if (!moved && Math.hypot(p[0] - o[0], p[1] - o[1]) < 6) return;
        moved = true;
        x -= (p[0] - o[0]) / k;
        y -= (p[1] - o[1]) / k;
        ps.set(e.pointerId, p);
        draw();
      } else {
        ps.set(e.pointerId, p);
        const [a, c] = [...ps.values()],
          d = Math.hypot(a[0] - c[0], a[1] - c[1]);
        if (gap) zoom(d / gap, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
        gap = d;
      }
    });
    const up = (e) => {
      const was = ps.delete(e.pointerId);
      gap = 0;
      if (!was || moved || ps.size || only || e.type !== 'pointerup') return;
      const touch = e.pointerType !== 'mouse',
        n = hit(...at(e), touch);
      sel = n?.i || null;
      if (touch) {
        way = new Set(n && !own.has(n.i) ? Rules.path(b, n.i) || [] : []);
        on.select(sel);
      } else n ? on.toggle(n.i) : on.select(null);
      draw();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => ps.size || setHover(null));
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        anim++;
        zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), ...at(e));
      },
      { passive: false },
    );
  }
  // The part of the tree around what is taken, as a still picture for the Buddy screen
  function snapshot(el, build) {
    const r = el.getBoundingClientRect(),
      d = Math.min(devicePixelRatio || 1, 2),
      g = el.getContext('2d');
    if (!r.width) return;
    el.width = r.width * d;
    el.height = r.height * d;
    const mine = new Set([G.start[build.cls], ...build.tree]),
      l = [...mine].map((i) => G.node.get(i)).filter((n) => n && !n.a),
      xs = l.map((n) => n.x),
      ys = l.map((n) => n.y),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys),
      s = Math.min(r.width / (x1 - x0 + 900), r.height / (y1 - y0 + 500), 0.16) * d,
      X = (v) => (v - (x0 + x1) / 2) * s + el.width / 2,
      Y = (v) => (v - (y0 + y1) / 2) * s + el.height / 2;
    for (const on of [false, true]) {
      g.beginPath();
      for (const e of G.edges) {
        const o = shape(e);
        if (o.p.a || o.p.u || (mine.has(o.p.i) && mine.has(o.q.i)) !== on) continue;
        g.moveTo(X(o.p.x), Y(o.p.y));
        o.c ? g.arc(X(o.c[0]), Y(o.c[1]), o.c[2] * s, o.a, o.a + o.t, o.t < 0) : g.lineTo(X(o.q.x), Y(o.q.y));
      }
      g.strokeStyle = on ? C.on : C.line;
      g.lineWidth = Math.max(d, (on ? 16 : 9) * s);
      g.stroke();
    }
    for (const n of G.node.values()) {
      if (n.a || n.u || (!Rules.visible(build, n) && !mine.has(n.i))) continue;
      const a = X(n.x),
        b2 = Y(n.y);
      if (a < -20 || b2 < -20 || a > el.width + 20 || b2 > el.height + 20) continue;
      const on = mine.has(n.i);
      g.beginPath();
      g.arc(a, b2, Math.max(1.6 * d, Math.min(SIZE[n.t || ''], 90) * s), 0, 7);
      g.fillStyle = n.t === 'start' ? C.ink : on ? C.on : n.t === 'key' ? C.key : n.t === 'big' ? C.node : C.fill;
      g.fill();
      if (!on) {
        g.strokeStyle = C.node;
        g.lineWidth = d * 0.7;
        g.stroke();
      }
    }
  }
  return {
    init,
    poster,
    snapshot,
    refresh,
    home,
    fit,
    zoom,
    focus,
    setMark: (l) => {
      mark = new Set(l);
      draw();
    },
    pick: (id) => {
      sel = id;
      draw();
    },
    screen: (id) => {
      const n = G.node.get(id);
      return [(n.x - x) * k + W / 2, (n.y - y) * k + H / 2];
    },
    get mode() {
      return mode;
    },
  };
})();
