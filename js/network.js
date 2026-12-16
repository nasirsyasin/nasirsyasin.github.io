/* Hero background: a small neural network. Signals travel layer to layer;
   each one that reaches the output layer is checked and gets a tick. */
(() => {
  "use strict";
  const canvas = document.getElementById("net");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const portrait = document.getElementById("portrait");
  const button = document.getElementById("motion");
  const INK = "23,25,31";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let w = 0, h = 0, photo = null, layers = [], signals = [], ticks = [];
  let t = 0, last = 0, frame = 0, nextSignal = 0;
  let onScreen = true, paused = reduced.matches;

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  const build = () => {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = box.width; h = box.height;
    const p = portrait.getBoundingClientRect();
    photo = { l: p.left - box.left - 14, r: p.right - box.left + 14, t: p.top - box.top - 14, b: p.bottom - box.top + 14 };
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const small = w < 700;
    const sizes = small ? [4, 6, 6, 4] : [5, 7, 8, 8, 7, 5];
    layers = sizes.map((count, l) => Array.from({ length: count }, (_, i) => ({
      x: w * (0.03 + 0.94 * l / (sizes.length - 1)),
      y: h * (i + 0.5) / count,
      phase: l * 1.7 + i * 2.3,
      heat: 0,
    })));
    layers.forEach((layer, l) => layer.forEach((node) => {
      // Connect to the three nearest nodes of the next layer.
      node.next = (layers[l + 1] || []).slice()
        .sort((a, b) => Math.abs(a.y - node.y) - Math.abs(b.y - node.y)).slice(0, 3);
    }));
    signals = []; ticks = [];
  };

  const pos = (n) => [n.x + Math.sin(t * 0.35 + n.phase) * 9, n.y + Math.cos(t * 0.45 + n.phase) * 11];

  const step = (dt) => {
    t += dt;
    nextSignal -= dt;
    if (nextSignal <= 0 && signals.length < (w < 700 ? 5 : 12)) {
      const from = pick(layers[0]);
      signals.push({ from, to: pick(from.next), p: 0, speed: 0.6 + Math.random() * 0.4 });
      nextSignal = 0.4;
    }
    signals = signals.filter((s) => {
      s.p += dt * s.speed;
      if (s.p < 1) return true;
      s.to.heat = 1;
      if (!s.to.next.length) { ticks.push({ node: s.to, age: 0 }); return false; }
      s.from = s.to; s.to = pick(s.from.next); s.p = 0;
      return true;
    });
    layers.forEach((layer) => layer.forEach((n) => { n.heat = Math.max(0, n.heat - dt * 1.2); }));
    ticks = ticks.filter((k) => (k.age += dt) < 1.6);
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = ctx.lineJoin = "round";

    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${INK},.11)`;
    ctx.beginPath();
    layers.forEach((layer) => layer.forEach((n) => {
      const a = pos(n);
      n.next.forEach((m) => { ctx.moveTo(...a); ctx.lineTo(...pos(m)); });
    }));
    ctx.stroke();

    signals.forEach((s) => {
      const [ax, ay] = pos(s.from), [bx, by] = pos(s.to);
      const tail = Math.max(0, s.p - 0.3);
      ctx.strokeStyle = `rgba(${INK},.28)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax + (bx - ax) * tail, ay + (by - ay) * tail);
      ctx.lineTo(ax + (bx - ax) * s.p, ay + (by - ay) * s.p);
      ctx.stroke();
    });

    layers.forEach((layer) => layer.forEach((n) => {
      const [x, y] = pos(n);
      ctx.fillStyle = "#ffc914";
      ctx.strokeStyle = `rgba(${INK},${0.2 + n.heat * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 4 + n.heat * 2.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }));

    ticks.forEach(({ node, age }) => {
      const [x, y] = pos(node);
      if (x > photo.l && x < photo.r && y > photo.t && y < photo.b) return; // never half-hidden behind the photo
      const grow = 1 - Math.pow(1 - Math.min(age / 0.35, 1), 4);
      ctx.globalAlpha = Math.min(1, (1.6 - age) / 0.5);
      ctx.fillStyle = "#08703a";
      ctx.beginPath(); ctx.arc(x, y, 11 * grow, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - 4.5 * grow, y + 0.5 * grow);
      ctx.lineTo(x - 1.2 * grow, y + 3.8 * grow);
      ctx.lineTo(x + 4.8 * grow, y - 3.4 * grow);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  };

  const loop = (now) => {
    step(Math.min((now - last) / 1000, 0.05));
    last = now;
    draw();
    frame = requestAnimationFrame(loop);
  };
  const sync = () => {
    const run = !paused && onScreen && !document.hidden;
    if (run && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
    button.textContent = paused ? "Play animation" : "Pause animation";
  };
  const reset = () => {
    build();
    for (let i = 0; i < 180; i++) step(1 / 30); // start mid-flow, so the first frame is already alive
    draw();
  };

  button.hidden = false;
  button.addEventListener("click", () => { paused = !paused; sync(); });
  reduced.addEventListener("change", () => { paused = reduced.matches; sync(); });
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(canvas);
  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (Math.abs(box.width - w) > 1 || Math.abs(box.height - h) > 1) reset();
  }).observe(canvas);
  reset();
  sync();
})();
