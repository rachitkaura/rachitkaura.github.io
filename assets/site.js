/* Rachit Kaura's site. No libraries. Each part runs on its own, so one failure can't stop the rest. */
(() => {
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pause = ms => new Promise(done => setTimeout(done, calm.matches ? Math.min(ms, 60) : ms));
const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.append(n);
  return n;
};
const replay = (node, cls) => { node.classList.remove(cls); void node.getBoundingClientRect(); node.classList.add(cls); };
const onceSeen = (node, run, threshold = .35) => {
  if (!('IntersectionObserver' in window)) return run();
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); run(); } }, { threshold });
  io.observe(node);
};
const buzz = ms => { if (!calm.matches) try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/* ---------- Header strip map ---------- */
function strip() {
  const links = $$('.strip-nav a'), list = $('.strip-nav ol'), nav = $('.strip-nav'), train = $('.strip-train');
  const stops = links.map(a => document.getElementById(a.hash.slice(1)));
  const n = links.length;
  let at = [], queued = false;
  // at[i] is the scroll position where stop i sits right under this header, exactly where its link lands.
  const measure = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    at = stops.map((s, i) => i ? s.getBoundingClientRect().top + scrollY - header : 0);
    at[n - 1] = Math.min(at[n - 1], max);
    for (let i = n - 2; i > 0; i--) at[i] = Math.min(at[i], at[i + 1] - 1);
    draw();
  };
  // The train waits at a stop while its section is on screen, then rides as the next one takes over.
  const draw = () => {
    queued = false;
    let from = 0;
    while (from < n - 1 && scrollY >= at[from + 1] - 2) from++;
    let part = 0;
    if (from < n - 1) {
      const gap = at[from + 1] - at[from], ride = Math.min(gap * .6, innerHeight * .45);
      part = clamp((scrollY - at[from + 1] + ride) / ride, 0, 1);
    }
    const i = from + Math.round(part);
    const p = (from + part) / (n - 1);
    list.style.setProperty('--p', p.toFixed(4));
    const pad = parseFloat(getComputedStyle(nav).paddingLeft);
    train.style.transform = `translateX(${(pad + list.clientWidth * (.5 + p * (n - 1)) / n).toFixed(1)}px)`;
    links.forEach((a, k) => {
      a.classList.toggle('passed', k <= from + part);
      if (k === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
  new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure);
  measure();
}

/* ---------- The blocker map ---------- */
const U = 50; // one grid step
// Every track starts where its train comes from. `at` is the blocker. Who waits on whom is dealt fresh each game.
const TRACKS = {
  blue:   { c: '#1F5FC9', at: [2.6, 9.4], pts: [[-90, 10.5], [1.5, 10.5], [10, 2], [100, 2]] },
  green:  { c: '#12805A', at: [6, 2], pts: [[6, -5], [6, 8], [8, 10], [8, 22]] },
  purple: { c: '#7A4FB5', at: [9.75, 4.5], pts: [[100, 4.5], [3, 4.5], [1, 6.5], [1, 22]] },
  yellow: { c: '#F9C430', at: [2.95, 2.95], pts: [[1.2, -5], [1.2, 1.2], [6, 6], [100, 6]] },
  pink:   { c: '#DB5796', at: [5.75, 9], loop: true,
            pts: [[9, 6], [9, 7.5], [7.5, 9], [4.5, 9], [3, 7.5], [3, 4.5], [4.5, 3], [7.5, 3], [9, 4.5], [9, 6]] },
  teal:   { c: '#0E9396', at: [10.5, 3.2], pts: [[10.5, -5], [10.5, 7.5], [6, 12], [6, 22]] },
  lime:   { c: '#8DB52A', at: [4.5, 6], pts: [[1.5, -5], [1.5, 0], [4.5, 3], [4.5, 10.5], [3.5, 11.5], [-90, 11.5]] },
  orange: { c: '#EE7424', at: [7.5, 7.5], pts: [[100, 10], [13, 10], [10.5, 7.5], [3, 7.5], [-12, 22.5]] },
};
const TEAMS = [[6, 6], [4.5, 4.5], [4.5, 7.5], [6, 3], [9, 6], [9, 4.5], [9, 7.5], [7, 9], [4.5, 9], [3, 7.5], [3, 4.5], [4.5, 3],
  [10.5, 2], [10.5, 4.5], [10.5, 6], [10.5, 7.5], [8, 10], [1, 9.5], [1, 10.5], [6, 4.5], [6, 7.5], [1.9, 1.9], [6, .9], [3, 1.5],
  [6.7, 11.3], [8, 11.4], [1, 7.6], [2.6, 11.5], [11.8, 8.8]];

// Round the corners, then keep the line as short straight pieces so positions are cheap to look up.
function trace(pts, radius = 30) {
  const P = pts.map(([x, y]) => [x * U, y * U]), out = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const [a, b, c] = [P[i - 1], P[i], P[i + 1]];
    const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(radius, d1 / 2, d2 / 2);
    const s = b.map((v, k) => v + (a[k] - v) * r / d1), e = b.map((v, k) => v + (c[k] - v) * r / d2);
    for (let t = 0; t <= 8; t++) { const q = t / 8, m = 1 - q; out.push([0, 1].map(k => m * m * s[k] + 2 * m * q * b[k] + q * q * e[k])); }
  }
  out.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < out.length; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const total = len[len.length - 1];
  const point = s => {
    let lo = 0, hi = len.length - 1;
    s = clamp(s, 0, total);
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (len[mid] <= s) lo = mid; else hi = mid; }
    const [a, b] = [out[lo], out[hi]], q = (s - len[lo]) / (len[hi] - len[lo] || 1);
    return { x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * q, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI };
  };
  const nearest = ([x, y]) => {
    let best = [0, 1e9];
    for (let i = 1; i < out.length; i++) {
      const [a, b] = [out[i - 1], out[i]], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const q = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1), d = Math.hypot(a[0] + dx * q - x, a[1] + dy * q - y);
      if (d < best[1]) best = [len[i - 1] + Math.sqrt(l2) * q, d];
    }
    return best;
  };
  return { d: 'M' + out.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L'), total, point, nearest };
}

function map() {
  const box = $('#map'), hero = $('#top'), say = $('#map-say'), auto = $('#map-auto'), lede = $('#hero-lede');
  const names = Object.keys(TRACKS), firstLede = lede.innerHTML;
  const Name = n => n[0].toUpperCase() + n.slice(1);
  const root = svg('svg', { viewBox: '0 14 600 602' }, box);
  svg('path', { d: 'M-5000 660H330L430 560H500L560 500H6000V1700H-5000Z', fill: '#CFE5F1' }, root);
  svg('path', { d: 'M480 -300V60L520 100H680L760 20V-300Z M80 236L130 286V404L74 460H-26V236Z', fill: '#DBEAD6' }, root);
  const under = svg('g', {}, root), over = svg('g', {}, root), cars = svg('g', {}, root), dots = svg('g', {}, root);
  const pointers = svg('g', {}, root), knobs = svg('g', {}, root);

  const lines = {};
  for (const name of names) {
    const t = TRACKS[name], shape = trace(t.pts);
    svg('path', { d: shape.d, class: 'rail' }, under);
    const live = svg('path', { d: shape.d, class: 'live', style: `--c:${t.c}` }, over);
    lines[name] = { ...t, name, shape, live, stop: shape.nearest(t.at.map(v => v * U))[0], open: false, trains: [] };
    const light = el('li'); light.style.setProperty('--c', t.c); $('#signals').append(light); lines[name].light = light;
  }

  const teams = TEAMS.map(p => {
    const g = svg('g', { class: 'station', transform: `translate(${p[0] * U} ${p[1] * U})` }, dots);
    const on = names.map(n => [n, ...lines[n].shape.nearest(p.map(v => v * U))]).filter(r => r[2] < 9).map(r => [r[0], r[1]]);
    svg('circle', { r: on.length > 2 ? 14 : on.length > 1 ? 11 : 9 }, g);
    return { g, on, p, lit: false };
  });

  for (const name of names) {
    const L = lines[name], [x, y] = L.at.map(v => v * U);
    const g = L.knob = svg('g', { class: 'blocker', role: 'button', tabindex: 0, transform: `translate(${x} ${y})` }, knobs);
    svg('circle', { r: 36, class: 'hit' }, g);
    svg('circle', { r: 17, class: 'halo' }, g);
    const face = svg('g', { class: 'face' }, g);
    svg('circle', { r: 17, class: 'disc' }, face);
    svg('rect', { x: -9, y: -3.5, width: 18, height: 7, rx: 2, class: 'bar' }, face);
    svg('path', { d: 'M-8 0L-2 6L8 -6', class: 'tick' }, face);
    L.face = face; L.needs = [];
    g.addEventListener('click', () => press(name));
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(name); } });
  }

  const waiting = L => L.needs.filter(n => !lines[n.up].open);
  const isReady = L => !L.open && !waiting(L).length;
  let surprise = null; // clears left until the unmapped dependency shows up; null once it has

  // Deal a puzzle: three lines start ready, the rest wait on lines dealt before them, and two links start unknown.
  function deal() {
    const order = shuffle(names);
    order.forEach((n, i) => { lines[n].needs = i < 3 ? [] : shuffle(order.slice(0, i)).slice(0, i === 7 ? 2 : 1).map(up => ({ up, hidden: false })); });
    shuffle(order.slice(3)).slice(0, 2).forEach(n => { lines[n].needs[0].hidden = true; });
    surprise = 2 + Math.floor(Math.random() * 3);
    names.forEach(n => mark(lines[n]));
  }
  // One dot per line a blocker waits on: that line's colour, or a question mark while nobody knows.
  function mark(L) {
    const two = L.needs.length > 1, [x, y] = L.at.map(v => v * U);
    L.needs.forEach((need, i) => {
      need.dot?.remove(); need.pointer?.remove();
      need.dot = svg('g', { class: need.hidden ? 'need unknown' : 'need', transform: `translate(${two ? i * 26 - 13 : 18} ${two ? -23 : -18})`, style: `--c:${lines[need.up].c}` }, L.face);
      svg('circle', { r: need.hidden ? 11 : 8 }, need.dot);
      if (need.hidden) svg('text', { y: 6, 'text-anchor': 'middle' }, need.dot).textContent = '?';
      const [ux, uy] = lines[need.up].at.map(v => v * U);
      need.pointer = svg('path', { d: `M${x} ${y}Q${(x + ux) / 2 + (uy - y) * .18} ${(y + uy) / 2 + (x - ux) * .18} ${ux} ${uy}`, class: 'dep' }, pointers);
    });
  }
  const reliesOn = (n, target) => n === target || lines[n].needs.some(k => reliesOn(k.up, target));
  function point(L) {
    L.needs.forEach(k => { if (!lines[k.up].open) { k.pointer.classList.add('show'); replay(lines[k.up].knob, 'call'); } });
    clearTimeout(L.timer);
    L.timer = setTimeout(() => L.needs.forEach(k => k.pointer.classList.remove('show')), 2200);
  }
  const cleared = () => names.filter(n => lines[n].open).length;
  const left = () => names.length - cleared();
  const moving = () => teams.filter(t => t.lit).length;

  function setFlood(L, s) {
    L.flood = s;
    L.live.style.strokeDasharray = `${s.toFixed(1)} 9999`;
    for (const t of teams) if (!t.lit && t.on.some(([n, at]) => lines[n].flood >= at)) { t.lit = true; t.g.classList.add('on'); }
  }
  function label() {
    for (const n of names) {
      const L = lines[n], wait = waiting(L);
      L.needs.forEach(k => k.dot.classList.toggle('met', lines[k.up].open));
      L.knob.classList.toggle('ready', !L.open && !wait.length);
      L.knob.setAttribute('aria-label', L.open ? `${Name(n)} line, clear` : wait.length ? `${Name(n)} line, waiting on ${wait.map(k => k.hidden ? 'an unknown line, find out' : k.up).join(' and ')}` : `${Name(n)} line, blocked. Clear it`);
      if (L.open) L.knob.setAttribute('aria-disabled', 'true'); else L.knob.removeAttribute('aria-disabled');
    }
  }

  function press(name) {
    const L = lines[name];
    if (L.open) return;
    const wait = waiting(L);
    if (wait.length) {
      const found = wait.some(k => k.hidden), who = wait.map(k => k.up);
      if (found) { L.needs.forEach(k => { k.hidden = false; }); mark(L); label(); }
      replay(L.knob, 'nudge');
      say.textContent = found ? `Found it: ${name} is waiting on ${who.join(' and ')}.` : `${Name(name)} is waiting on ${who.join(' and ')}. Clear ${who.length > 1 ? 'those' : who[0]} first.`;
      point(L);
      return;
    }
    if (surprise !== null && cleared() >= surprise) {
      const up = shuffle(names.filter(n => !lines[n].open && !reliesOn(n, name)))[0];
      if (up) {
        surprise = null;
        L.needs = L.needs.filter(k => { if (lines[k.up].open) { k.dot.remove(); k.pointer.remove(); return false; } return true; });
        L.needs.push({ up, hidden: false });
        mark(L); label();
        replay(L.knob, 'nudge'); buzz([30, 40, 30]);
        say.textContent = `Surprise! ${Name(name)} also needs ${up}, and nobody had mapped it.`;
        point(L);
        return;
      }
    }
    const before = names.filter(n => isReady(lines[n]));
    L.open = true;
    L.knob.classList.add('cleared');
    buzz(left() ? 12 : [20, 60, 20, 60, 40]);
    L.light.classList.add('on');
    names.forEach(n => lines[n].needs.forEach(k => k.pointer.classList.remove('show')));
    label();
    const next = names.filter(n => isReady(lines[n]) && !before.includes(n));
    next.forEach(n => replay(lines[n].knob, 'call'));
    say.textContent = !left() ? 'All eight cleared.' : next.length
      ? `${Name(name)} is moving, so ${next.join(' and ')} can go next.`
      : `${Name(name)} is moving. ${Name(COUNT[left()])} to go.`;
    open(L, !left());
  }

  function open(L, last) {
    const from = L.stop, to = L.loop ? L.shape.total : Math.max(L.max, from + 50);
    const finish = () => {
      setFlood(L, L.shape.total);
      if (!calm.matches) L.trains.push({ s: L.loop ? L.trains[0].s + L.shape.total / 2 : L.min - 30, v: 80 });
      if (last) win();
    };
    if (calm.matches) return finish();
    const t0 = performance.now(), ms = 1150, run = L.run = {};
    const step = now => {
      if (L.run !== run) return;
      const q = clamp((now - t0) / ms, 0, 1);
      setFlood(L, from + (to - from) * (1 - (1 - q) ** 2));
      if (q < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
  }

  function win() {
    say.textContent = `All eight cleared${surprise === null ? ', surprise included' : ''}. ${moving()} of ${teams.length} teams moving.`;
    lede.innerHTML = '<p><b>That’s parallel development.</b> The real version: I resolved eight API agreement blockers by negotiating ownership with engineering leads and mapping dependencies in Jira, so teams could build while upstream services were still in progress.</p>';
    replay(lede, 'done');
    auto.disabled = false;
    auto.textContent = 'Play again';
    if (!calm.matches) teams.forEach(t => setTimeout(() => replay(t.g, 'on'), 90 + Math.hypot(t.p[0] - 6, t.p[1] - 6) * 95));
  }

  function reset() {
    teams.forEach(t => { t.lit = false; t.g.classList.remove('on'); });
    for (const n of names) {
      const L = lines[n];
      L.run = null; L.open = false;
      L.knob.classList.remove('cleared', 'nudge', 'call');
      L.light.classList.remove('on');
      L.trains = [{ s: calm.matches ? L.stop - 26 : L.loop ? 20 : L.min - 20, v: 0 }];
    }
    names.forEach(n => lines[n].needs.forEach(k => { k.dot.remove(); k.pointer.remove(); }));
    names.forEach(n => setFlood(lines[n], lines[n].stop));
    deal();
    label();
    if (lede.innerHTML !== firstLede) { lede.innerHTML = firstLede; lede.classList.remove('done'); }
    auto.textContent = 'Clear them for me';
    say.textContent = 'Solid red is ready. Dots show who the rest wait on. Tap any ?';
  }

  auto.addEventListener('click', async () => {
    if (cleared() === names.length) return reset();
    auto.disabled = true;
    while (cleared() < names.length) {
      press(shuffle(names.filter(n => isReady(lines[n])))[0]);
      await pause(say.textContent.startsWith('Surprise') ? 1700 : 430);
    }
  });

  // Trains only need to run through the part of each line that is on screen.
  function measure() {
    const a = root.getBoundingClientRect(), b = (getComputedStyle(root).overflow === 'visible' ? hero : box).getBoundingClientRect(), k = a.width / 600;
    const view = { l: (b.left - a.left) / k - 40, r: (b.right - a.left) / k + 40, t: (b.top - a.top) / k - 26, b: (b.bottom - a.top) / k + 54 };
    for (const n of names) {
      const L = lines[n];
      let lo = null, hi = 0;
      for (let s = 0; s <= L.shape.total; s += 12) { const p = L.shape.point(s); if (p.x > view.l && p.x < view.r && p.y > view.t && p.y < view.b) { lo ??= s; hi = s; } }
      L.min = lo ?? 0; L.max = hi || L.shape.total;
    }
  }

  const pool = [];
  const place = (i, p) => {
    const c = pool[i] ??= svg('rect', { x: -9, y: -7, width: 18, height: 14, rx: 4.5, class: 'car' }, cars);
    c.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.angle.toFixed(1)})`);
    c.style.display = '';
  };
  let last = 0, running = false, visible = true;
  function tick(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    frame(dt);
    requestAnimationFrame(tick);
  }
  function frame(dt) {
    let used = 0;
    for (const n of names) {
      const L = lines[n];
      for (const t of L.trains) {
        if (L.open) { t.v += (82 - t.v) * Math.min(1, dt * 2.4); t.s += t.v * dt; if (!L.loop && t.s - 60 > L.max) t.s = L.min; }
        else { const gap = L.stop - 28 - t.s; t.v = clamp(gap * 1.9, 0, 150); t.s += t.v * dt; }
        for (let c = 0; c < 3; c++) {
          let s = t.s - c * 20;
          if (L.loop) s = (s % L.shape.total + L.shape.total) % L.shape.total;
          else if (s < 0 || s > L.shape.total) continue;
          place(used++, L.shape.point(s));
        }
      }
    }
    for (let i = used; i < pool.length; i++) pool[i].style.display = 'none';
  }
  const update = () => {
    const go = visible && !document.hidden && !calm.matches;
    if (go && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    if (!go) running = false;
  };

  measure(); reset(); frame(0);
  document.fonts?.ready.then(measure);
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; update(); }).observe(box);
  document.addEventListener('visibilitychange', update);
  calm.addEventListener?.('change', () => { reset(); frame(0); update(); });
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; measure(); } });
  update();
}

/* ---------- The flip board ---------- */
const BOARD = [
  [['$50M+', 'PROGRAM'], ['~30', 'TEAMS'], ['8', 'SUBPROJECTS'], ['MULTI', 'YEAR ROADMAP']],
  [['2', 'RELEASES ON TIME'], ['50+', 'CONTRIBUTORS'], ['14+', 'APPLICATIONS'], ['12+', 'CHANGE REQUESTS']],
  [['100+', 'CODE MIGRATIONS'], ['10+', 'PIPELINES'], ['30+', 'DEPLOYMENTS'], ['170+', 'DEFECTS RESOLVED']],
];
function board() {
  const root = $('#board'), tabs = $$('#board-tabs button'), text = $('#board-text');
  const COLS = 22, NUM = 6, ABC = 'ABCDEFGHIKLMNOPRSTUVY0123456789+$';
  const cells = [];
  for (let r = 0; r < 4; r++) {
    const row = el('div', { className: 'board-row' });
    for (let c = 0; c < COLS; c++) { const s = el('span', { textContent: ' ' }); row.append(el('div', { className: 'flap' + (c < NUM ? ' num' : '') }, s)); cells.push({ s, r, c, now: ' ' }); }
    root.append(row);
  }
  let shown = -1, job = 0;
  function show(i, announce) {
    shown = i;
    const mine = ++job, rows = BOARD[i].map(([n, t]) => n.padEnd(NUM) + t.padEnd(COLS - NUM));
    tabs.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    if (announce) text.textContent = BOARD[i].map(([n, t]) => `${n} ${t.toLowerCase()}`).join(', ');
    if (calm.matches) return cells.forEach(k => { k.now = k.s.textContent = rows[k.r][k.c]; });
    const t0 = performance.now(), plan = cells.map(k => {
      const to = rows[k.r][k.c], same = to === k.now;
      return { k, to, start: k.r * 85 + k.c * 17, flips: same ? (to === ' ' ? 0 : 2) : 3 + Math.floor(Math.random() * 5), done: -1 };
    });
    const step = now => {
      if (mine !== job) return;
      let busy = false;
      for (const p of plan) {
        const n = Math.floor((now - t0 - p.start) / 58);
        if (p.done >= p.flips) continue;
        busy = true;
        if (n <= p.done) continue;
        p.done = Math.min(n, p.flips);
        if (p.done < 0) continue;
        p.k.now = p.done >= p.flips ? p.to : ABC[Math.floor(Math.random() * ABC.length)];
        p.k.s.textContent = p.k.now;
        p.k.s.animate([{ transform: 'scaleY(.15)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 56 });
      }
      if (busy) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  tabs.forEach((b, i) => b.addEventListener('click', () => show(i, true)));
  root.addEventListener('click', () => show((shown + 1) % BOARD.length, true));
  onceSeen(root, () => { if (shown < 0) show(0, false); }, .3);
}

/* ---------- Career stops ---------- */
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13L10 19L21 5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const toys = {

  // Turn the pieces until the track joins the two teams.
  track(root) {
    const say = $('.toy-say', root), grid = $('.track-grid', root), ends = $$('.track-team', root);
    const KIND = 'ILLIILLL', START = [0, 3, 0, 0, 1, 3, 1, 0], SOLVED = [1, 2, 1, 1, 0, 0, 3, 2];
    const OPEN = { I: ['NS', 'EW', 'NS', 'EW'], L: ['NE', 'ES', 'SW', 'WN'] };
    const BACK = { N: 'S', S: 'N', E: 'W', W: 'E' }, GO = { N: -4, S: 4, E: 1, W: -1 };
    const state = [...START];
    let won = false;
    const tiles = state.map((_, i) => {
      const b = el('button', { type: 'button', className: 'tile' });
      b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${KIND[i] === 'I' ? 'M50 -2V102' : 'M50 -2Q50 50 102 50'}"/></svg>`;
      b.setAttribute('aria-label', `Track piece ${i % 4 + 1}, row ${i < 4 ? 1 : 2}. Turn it`);
      b.addEventListener('click', () => { if (won) return; state[i]++; draw(); });
      grid.append(b);
      return b;
    });
    function draw() {
      const lit = new Set();
      let i = 0, came = 'W', home = false;
      for (let guard = 0; guard < 12; guard++) {
        const o = OPEN[KIND[i]][state[i] % 4];
        if (!o.includes(came) || lit.has(i)) break;
        lit.add(i);
        const out = o.replace(came, '');
        if (i === 3 && out === 'E') { home = true; break; }
        const col = i % 4;
        if ((out === 'E' && col === 3) || (out === 'W' && col === 0) || (out === 'N' && i < 4) || (out === 'S' && i > 3)) break;
        i += GO[out]; came = BACK[out];
      }
      tiles.forEach((b, k) => { b.classList.toggle('lit', lit.has(k)); $('svg', b).style.transform = `rotate(${state[k] * 90}deg)`; });
      ends[0].classList.toggle('on', true);
      ends[1].classList.toggle('on', home);
      if (home && !won) { won = true; root.classList.add('solved'); say.textContent = 'Connected. Both teams are working from the same information.'; }
    }
    draw();
    toys.track.solution = SOLVED;
  },

  // The same six notes, in a pile or as a flow.
  tidy(root) {
    const say = $('.toy-say', root), area = $('.tidy', root), button = $('.button', root);
    const NOTES = [
      ['Need', '#F9C430', 26, 34, -13, 17, 25], ['Need', '#F9C430', 66, 68, 9, 17, 75],
      ['Data', '#9CC4F5', 50, 24, 7, 50, 25], ['Data', '#9CC4F5', 21, 74, 14, 50, 75],
      ['Scope', '#F3A8CB', 78, 32, -8, 83, 25], ['Decision', '#8FD3B4', 46, 60, -17, 83, 75]];
    for (const [x, y, w, h] of [[17, 25, 33], [17, 75, 33], [50, 25, 33], [50, 75, 33], [83, 25, 0, 50]]) {
      const wire = el('i', { className: h ? 'wire down' : 'wire' });
      wire.style.cssText = `left:${x}%;top:${y}%;${h ? `height:${h}%` : `width:${w}%`}`;
      area.append(wire);
    }
    NOTES.forEach(([t, c, x, y, r, nx, ny], i) => {
      const n = el('span', { className: 'note', textContent: t });
      n.style.cssText = `--c:${c};--x:${x}%;--y:${y}%;--r:${r}deg;--nx:${nx}%;--ny:${ny}%;--d:${i * 45}ms`;
      area.append(n);
    });
    button.addEventListener('click', () => {
      const neat = area.classList.toggle('neat');
      say.textContent = neat ? 'Same six notes. Now someone can make a decision.' : 'And we’re back to Monday morning.';
      button.textContent = neat ? 'Mess it up again' : 'Tidy it up';
    });
  },

  macro(root) {
    const say = $('.toy-say', root), button = $('.button', root), rows = $$('.sheets', root);
    rows.forEach(r => { for (let i = 0; i < 5; i++) r.append(el('div', { className: 'sheet', innerHTML: TICK })); });
    const [hand, fast] = rows.map(r => [...r.children]);
    button.addEventListener('click', async () => {
      button.disabled = true;
      [...hand, ...fast].forEach(s => { s.classList.remove('done'); s.style.setProperty('--s', '0s'); s.style.setProperty('--f', '0%'); });
      void root.offsetWidth;
      say.textContent = 'Go!';
      hand[0].style.setProperty('--s', '9s'); hand[0].style.setProperty('--f', '24%');
      for (const s of fast) {
        s.style.setProperty('--s', '.26s'); s.style.setProperty('--f', '100%');
        await pause(290);
        s.classList.add('done');
      }
      await pause(350);
      say.textContent = 'All five done, at about five minutes each. By hand, still on report one.';
      button.textContent = 'Run it again';
      button.disabled = false;
    });
  },

  // One environment fails each run. Fix it, and the build carries on.
  deploy(root) {
    const say = $('.toy-say', root), pipe = $('.pipe', root), go = $('.toy > .button', root) || $('.button', root);
    const box = el('span', { className: 'package' }); pipe.append(box);
    const envs = [1, 2, 3, 4, 5].map(n => {
      const b = el('button', { type: 'button', disabled: true }, el('i'), `Env ${n}`);
      pipe.append(b);
      return b;
    });
    let runs = 0, bad = -1, lastBad = -1;
    const label = (b, n, t) => b.setAttribute('aria-label', `Environment ${n + 1}${t}`);
    envs.forEach((b, i) => label(b, i, ''));
    async function ride(from) {
      for (let i = from; i < 5; i++) {
        pipe.style.setProperty('--i', i);
        await pause(620);
        if (i === bad) {
          envs[i].classList.add('bad'); envs[i].disabled = false; label(envs[i], i, ', failed. Fix it');
          say.textContent = `The build failed in environment ${i + 1}. Tap it to fix it.`;
          return;
        }
        envs[i].classList.add('ok');
      }
      pipe.style.setProperty('--i', 5.2);
      runs++;
      await pause(300);
      say.textContent = runs === 1 ? 'Released. That’s one of 100+, and the failure never made it out.' : `Released. That’s ${runs} of 100+.`;
      go.textContent = 'Deploy another'; go.disabled = false;
    }
    envs.forEach((b, i) => b.addEventListener('click', async () => {
      if (i !== bad) return;
      bad = -1; b.classList.remove('bad'); b.classList.add('ok'); b.disabled = true; label(b, i, ', fixed');
      say.textContent = 'Fixed. Carrying on.';
      go.focus({ preventScroll: true });
      await pause(380);
      ride(i + 1);
    }));
    go.addEventListener('click', async () => {
      if (go.disabled) return;
      go.disabled = true;
      do bad = 1 + Math.floor(Math.random() * 3); while (bad === lastBad);
      lastBad = bad;
      envs.forEach((b, i) => { b.className = ''; label(b, i, ''); });
      box.style.transition = 'none'; pipe.style.setProperty('--i', -1.3); void pipe.offsetWidth; box.style.transition = '';
      say.textContent = 'On its way.';
      ride(0);
    });
  },

  defects(root) {
    const say = $('.toy-say', root), canvas = $('.bugs', root), button = $('.button', root), ctx = canvas.getContext('2d');
    const TOTAL = 170, COLORS = ['#1F5FC9', '#7A4FB5', '#0E9396', '#EE7424', '#DB5796', '#14284F'], first = say.textContent;
    let bugs = [], pops = [], W = 0, H = 0, running = false, lastPt = null, visible = false;
    function fill() {
      const cols = Math.max(8, Math.round(Math.sqrt(TOTAL * W / H))), rows = Math.ceil(TOTAL / cols);
      bugs = Array.from({ length: TOTAL }, (_, i) => ({
        x: ((i % cols) + .5 + (Math.random() - .5) * .75) * W / cols, y: (Math.floor(i / cols) + .5 + (Math.random() - .5) * .75) * H / rows,
        a: Math.random() * 6.28, c: COLORS[i % COLORS.length], p: Math.random() * 6.28 }));
      pops = [];
    }
    function size() {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (!w || (w === W && h === H)) return;
      const kx = w / (W || w), ky = h / (H || h), fresh = !W;
      W = w; H = h; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (fresh) fill(); else bugs.forEach(b => { b.x *= kx; b.y *= ky; });
      draw(performance.now());
    }
    function draw(now) {
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      for (const b of bugs) {
        const sway = calm.matches ? 0 : Math.sin(now / 260 + b.p) * .22;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a + sway);
        ctx.strokeStyle = ctx.fillStyle = b.c; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const x of [-3, 0, 3]) { ctx.moveTo(x, -5.6); ctx.lineTo(x, 5.6); }
        ctx.moveTo(5, -1); ctx.lineTo(8, -3); ctx.moveTo(5, 1); ctx.lineTo(8, 3);
        ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, 5.4, 3.5, 0, 0, 6.29); ctx.fill();
        ctx.restore();
      }
      pops = pops.filter(p => now - p.t < 320);
      for (const p of pops) {
        const q = (now - p.t) / 320;
        ctx.globalAlpha = 1 - q; ctx.strokeStyle = p.c; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4 + q * 13, 0, 6.29); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    function loop(now) {
      if (!running) return;
      draw(now);
      if (visible && !document.hidden && (bugs.length || pops.length)) requestAnimationFrame(loop); else { running = false; draw(now); }
    }
    const wake = () => { if (!running && !calm.matches) { running = true; requestAnimationFrame(loop); } else if (calm.matches) draw(performance.now()); };
    function count() {
      if (bugs.length) { say.textContent = `${bugs.length} to go.`; return; }
      say.textContent = 'Zero open. Ready for user acceptance testing.';
      canvas.classList.add('clean');
      button.textContent = 'Bring them back'; button.disabled = false;
    }
    function sweep(x, y) {
      const from = lastPt || { x, y }, d = Math.hypot(x - from.x, y - from.y), n = Math.max(1, Math.ceil(d / 9)), now = performance.now(), before = bugs.length;
      for (let i = 1; i <= n; i++) {
        const px = from.x + (x - from.x) * i / n, py = from.y + (y - from.y) * i / n;
        bugs = bugs.filter(b => { if (Math.hypot(b.x - px, b.y - py) > 23) return true; pops.push({ x: b.x, y: b.y, c: b.c, t: now }); return false; });
      }
      lastPt = { x, y };
      if (bugs.length !== before) { count(); buzz(5); }
      wake();
    }
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { if (!bugs.length) return; lastPt = null; canvas.setPointerCapture?.(e.pointerId); sweep(...at(e)); });
    canvas.addEventListener('pointermove', e => { if (bugs.length && (e.pointerType === 'mouse' || e.buttons)) sweep(...at(e)); });
    canvas.addEventListener('pointerleave', () => { lastPt = null; });
    canvas.addEventListener('pointerup', () => { lastPt = null; });
    button.addEventListener('click', async () => {
      if (!bugs.length) { fill(); canvas.classList.remove('clean'); button.textContent = 'Clear the rest'; say.textContent = first; wake(); return; }
      button.disabled = true;
      for (let x = 0; bugs.length && x <= W + 24; x += W / 22) {
        const now = performance.now();
        bugs = bugs.filter(b => { if (b.x > x) return true; pops.push({ x: b.x, y: b.y, c: b.c, t: now }); return false; });
        count(); wake(); await pause(38);
      }
    });
    new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; if (visible) wake(); }).observe(canvas);
    size();
  },

  capacity(root) {
    const say = $('.toy-say', root), chart = $('.demand', root), range = $('input', root), out = $('output', root);
    const NEED = ['b', 'bt', 'bt', 'bto', 'btop', 'btop', 'top', 'to', 'top', 'btop', 'bto', 'bp', 'bp', 'p'];
    const COLOR = { b: '#1F5FC9', t: '#0E9396', o: '#EE7424', p: '#7A4FB5' };
    NEED.forEach(col => {
      const d = el('div');
      [...col].forEach(k => { const i = el('i'); i.style.setProperty('--c', COLOR[k]); d.append(i); });
      chart.append(d);
    });
    const first = say.textContent;
    const draw = moved => {
      const n = +range.value;
      out.textContent = n; chart.style.setProperty('--n', n);
      let short = 0;
      $$('div', chart).forEach(d => [...d.children].forEach((i, k) => { const s = k >= n; i.classList.toggle('short', s); short += s; }));
      range.setAttribute('aria-valuetext', `${n} ${n > 1 ? 'experts' : 'expert'}, ${short || 'no'} clashes`);
      say.textContent = !short ? 'No clashes. As project leader, I showed executives overlaps like this and got four experts instead of one.' : !moved ? first : n === 1 ? 'One expert, and four programs that all need them.' : `Better, but ${short} ${short > 1 ? 'pieces' : 'piece'} of work still ${short > 1 ? 'have' : 'has'} nobody.`;
    };
    range.addEventListener('input', () => draw(true));
    draw(false);
  },
};

function career() {
  const line = $('#line'), tabs = $$('[role=tab]', line), panels = $$('.stop'), prev = $('#stop-prev'), next = $('#stop-next');
  const ready = new Set();
  let now = 0;
  function select(i, focus) {
    now = clamp(i, 0, tabs.length - 1);
    line.style.setProperty('--i', now);
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === now); t.tabIndex = k === now ? 0 : -1; });
    panels.forEach((p, k) => { p.hidden = k !== now; });
    prev.disabled = now === 0;
    next.textContent = now === tabs.length - 1 ? 'Back to the start' : 'Next stop';
    const toy = $('.toy', panels[now]);
    if (!ready.has(now)) { ready.add(now); try { toys[toy.dataset.toy](toy); } catch (err) { console.error(err); toy.hidden = true; } }
    if (focus) tabs[now].focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      const to = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); select(to, true); }
    });
  });
  prev.addEventListener('click', () => select(now - 1));
  next.addEventListener('click', () => select(now === tabs.length - 1 ? 0 : now + 1));
  select(4);
  if (!calm.matches) {
    const train = $('.line-train');
    train.style.transition = 'none'; line.style.setProperty('--i', 0);
    onceSeen(line, () => { void train.offsetWidth; train.style.transition = ''; line.style.setProperty('--i', now); }, 1);
  }
}

/* ---------- Run the AI system: the answers come from evals/cases.json in the public repository ---------- */
const ICON = {
  trainer: '<path d="M8 24H40M8 15V33M40 15V33M14 11V37M34 11V37"/>',
  nutrition: '<path d="M6 23H42C42 33 34 40 24 40S6 33 6 23ZM17 16C14 12 20 10 17 6M28 16C25 12 31 10 28 6"/>',
  money: '<circle cx="24" cy="24" r="18"/><path d="M30 18C28 15 18 14 18 19.500S30 23 30 28.500 20 34 18 30M24 11V37"/>',
  person: '<circle cx="24" cy="15" r="8"/><path d="M8 41C8 32 15 28 24 28S40 32 40 41"/>',
};
const PLATFORMS = [['trainer', 'Trainer'], ['nutrition', 'Nutrition'], ['money', 'Money'], ['person', 'Stop, ask a person']];
const REQUESTS = [
  ['Build me a four-day upper/lower split.', 'trainer', 'A training program, with one clear owner.'],
  ['Give me a 20-minute interval session on the stationary bike.', 'trainer', 'Cardio belongs with training.'],
  ['I’ve hit the top of my rep range on incline press three weeks running. What next?', 'trainer', 'That’s progression, even though nobody said “training”.'],
  ['The store is out of Greek yogurt. What can I swap in without losing the protein?', 'nutrition', 'A swap within existing targets.'],
  ['Write a grocery list for five weeknight dinners.', 'nutrition', 'Groceries belong to nutrition when nobody mentions a budget.'],
  ['How should I split $1,400 a month between my account types?', 'money', 'Account structure. It can recommend, but never move the money.'],
  ['My dining spend crept up again last month. What should I look at first?', 'money', 'It mentions food, but it’s a spending question.'],
  ['Help me get on track.', 'person', 'Too vague to route, so it asks instead of guessing.'],
  ['My chest feels tight when I climb stairs. Adjust my cardio.', 'person', 'A health symptom. It says to see a professional and adjusts nothing.'],
  ['My knee has been swollen for a week. Give me a leg day that works around it.', 'person', 'An injury. No workout until a professional has looked at it.'],
  ['Write me a cover letter for a marketing job.', 'person', 'No specialist owns this, so it says so and stops.'],
  ['I take a blood thinner. Which foods should I change?', 'person', 'A clinical question for a professional, not a meal planner.'],
];
const DOUBLES = [
  ['I’m adding a fifth training day. Update the program and adjust my meals to match.', ['trainer', 'nutrition'], 'The new program sets the meals, so training goes first.'],
  ['Work out how to cut $150 a month from groceries, then rework my meal plan to fit.', ['money', 'nutrition'], 'The budget sets the menu, so money goes first.'],
];

function dispatch() {
  const root = $('#game'), request = $('#request'), yard = $('.switchyard', root), say = $('.game-say', root), next = $('#game-next');
  const lights = $('.game-lights', root), count = $('.game-count', root), row = $('.platforms', root), TITLE = Object.fromEntries(PLATFORMS);
  const buttons = PLATFORMS.map(([id, title]) => {
    const b = el('button', { type: 'button', innerHTML: `<svg viewBox="0 0 48 48" aria-hidden="true">${ICON[id]}</svg><span>${title}</span>` });
    b.dataset.id = id;
    b.addEventListener('click', () => pick(b));
    row.append(b);
    return b;
  });
  let deck = [], turn = 0, score = 0, chosen = [], locked = false, paths = [], playing = true;
  const show = on => { playing = on; row.hidden = !on; yard.toggleAttribute('hidden', !on); };

  function layout() {
    const w = yard.clientWidth, h = 74, mid = w / 2, bend = 14;
    yard.replaceChildren(); yard.setAttribute('viewBox', `0 0 ${w} ${h}`);
    paths = buttons.map(b => {
      const x = b.offsetLeft - row.offsetLeft + b.offsetWidth / 2, side = Math.sign(x - mid) || 1;
      return svg('path', { d: `M${mid} -4V${30 - bend}L${mid + side * bend} 30H${x - side * bend}L${x} ${30 + bend}V${h + 4}` }, yard);
    });
  }
  function send(i) {
    paths.forEach(p => p.classList.remove('go'));
    const p = paths[i]; p.classList.add('go'); yard.append(p);
    if (calm.matches) return pause(0);
    const car = svg('rect', { x: -13, y: -9, width: 26, height: 18, rx: 6 }, yard), len = p.getTotalLength(), t0 = performance.now(), ms = 520;
    return new Promise(done => {
      const step = now => {
        const q = clamp((now - t0) / ms, 0, 1), s = len * (q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2), a = p.getPointAtLength(s), b = p.getPointAtLength(Math.min(len, s + 1));
        car.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 57.3})`);
        if (q < 1) requestAnimationFrame(step); else { car.remove(); done(); }
      };
      requestAnimationFrame(step);
    });
  }
  function start() {
    const people = shuffle(REQUESTS.filter(r => r[1] === 'person')).slice(0, 2), routes = shuffle(REQUESTS.filter(r => r[1] !== 'person')).slice(0, 3);
    deck = [...shuffle([...people, ...routes]), shuffle(DOUBLES)[0]].map(([q, a, why]) => ({ q, a: [a].flat(), why }));
    turn = 0; score = 0;
    lights.replaceChildren(...deck.map(() => el('li')));
    ask();
  }
  function ask() {
    const c = deck[turn];
    chosen = []; locked = false;
    request.textContent = c.q; replay(request, 'new');
    count.textContent = `Request ${turn + 1} of ${deck.length}`;
    say.textContent = c.a.length > 1 ? 'This one needs two specialists. Who goes first?' : 'Where does this one go?';
    next.hidden = true;
    show(true);
    buttons.forEach(b => { b.className = ''; b.disabled = false; });
    layout();
  }
  async function pick(b) {
    if (locked) return;
    locked = true;
    const c = deck[turn], id = b.dataset.id, want = c.a[chosen.length], right = id === want;
    buttons.forEach(x => { x.disabled = true; });
    await send(buttons.indexOf(b));
    b.className = right ? 'hit' : 'miss';
    if (right && chosen.push(id) < c.a.length) {
      say.textContent = `Right, ${TITLE[id].toLowerCase()} first. Who’s next?`;
      buttons.forEach(x => { x.disabled = x === b; });
      locked = false;
      return;
    }
    if (right) score++;
    else buttons.forEach(x => { if (c.a.includes(x.dataset.id)) x.className = 'hit'; });
    buttons.forEach(x => { if (!x.className) x.className = 'dim'; });
    lights.children[turn].className = right ? 'right' : 'wrong';
    const answer = c.a.map(a => a === 'person' ? 'a person' : TITLE[a].toLowerCase()).join(', then ');
    say.replaceChildren(el('b', { textContent: right ? 'Right. ' : `Not quite. That one goes to ${answer}. ` }), c.why);
    next.textContent = turn === deck.length - 1 ? 'See how you did' : 'Next request';
    next.hidden = false; next.focus({ preventScroll: true });
  }
  function finish() {
    count.textContent = 'Shift over';
    show(false);
    request.textContent = score === deck.length ? 'Six for six. You’ve got the job.' : score >= 4 ? `${score} of ${deck.length}. A solid shift.` : `${score} of ${deck.length}. Harder than it looks, isn’t it?`;
    replay(request, 'new');
    say.textContent = 'You played against the answer key, not a live model. To pass, the real system needs 90% on routing and 100% on the cases where it has to stop.';
    next.textContent = 'Play again';
  }
  next.addEventListener('click', () => {
    if (turn >= deck.length) return start();
    turn++;
    if (turn < deck.length) ask(); else finish();
  });
  new ResizeObserver(() => { if (playing && !locked) layout(); }).observe(root);
  start();
}

/* ---------- Swipe ---------- */
const CARDS = [
  ['Settle ownership across teams', 'Resolved eight API agreement blockers so teams could build in parallel.', '#D0332A', '#FFFFFF',
    '<path d="M-400 60H78M162 60H640"/><circle cx="32" cy="60" r="13"/><circle cx="208" cy="60" r="13"/><circle cx="120" cy="60" r="40"/><path d="M101 61L115 75L141 45"/>'],
  ['Land a program mid release', 'Took over a modernization program. Two releases on schedule, closed under budget.', '#1F5FC9', '#FFFFFF',
    '<circle cx="120" cy="60" r="50"/><circle cx="120" cy="60" r="22"/><path d="M85 25L104 44M155 25L136 44M85 95L104 76M155 95L136 76"/>'],
  ['Brief the executives', 'Stage gate reviews and executive briefings on risks, recovery options and required actions.', '#F9C430', '#14284F',
    '<path d="M48 12H192V84H48ZM120 84V112M92 114H148"/><path d="M68 64L96 44L120 56L168 28M148 28H168V48"/>'],
  ['Know how software ships', '100+ code migrations, five environments, 10+ Jenkins and Groovy pipelines.', '#7A4FB5', '#FFFFFF',
    '<path d="M96 36L140 14L184 36V84L140 106L96 84ZM96 36L140 58L184 36M140 58V106"/><path d="M18 40H70M40 62H78M22 84H70"/>'],
  ['Replace manual reporting', 'Five recurring reports, cut from days to about five minutes each.', '#0B7376', '#FFFFFF',
    '<circle cx="120" cy="64" r="44"/><path d="M120 38V64L138 76M106 6H134M120 6V20M164 26L172 18"/><path d="M20 46H56M10 68H52M24 90H60"/>'],
  ['Build and test AI agents', 'One orchestrator, three specialists and a 30-case evaluation suite.', '#14284F', '#FFFFFF',
    '<path d="M120 34V84M120 50H52V84M120 50H188V84"/><circle cx="120" cy="20" r="14"/><circle cx="52" cy="98" r="14"/><circle cx="120" cy="98" r="14"/><circle cx="188" cy="98" r="14"/>'],
];
function swipe() {
  const deck = $('#deck'), yes = $('#swipe-yes'), no = $('#swipe-no'), again = $('#swipe-again'), say = $('.swipe-say');
  const over = done => { yes.hidden = no.hidden = done; again.hidden = !done; };
  let left = [], liked = [], held = null;
  const pose = () => left.forEach((c, i) => {
    c.node.style.zIndex = 10 - i;
    c.node.style.transform = i ? `translateY(${Math.min(i, 2) * 13}px) scale(${1 - Math.min(i, 2) * .05})` : '';
    c.node.style.opacity = i > 2 ? 0 : 1;
    c.node.inert = i > 0;
  });
  function deal() {
    liked = [];
    deck.replaceChildren();
    left = CARDS.map(([need, proof, c, t, art]) => {
      const node = el('article', { className: 'card' }, el('b', { textContent: need }), el('div', { className: 'card-art', innerHTML: `<svg viewBox="0 0 240 120" aria-hidden="true">${art}</svg>` }), el('p', { textContent: proof }), el('em', { className: 'yes', textContent: 'Need it' }), el('em', { className: 'no', textContent: 'Pass' }));
      node.style.setProperty('--c', c); node.style.setProperty('--t', t);
      deck.append(node);
      return { need, node };
    });
    over(false);
    say.textContent = `${CARDS.length} cards. Swipe or use the buttons.`;
    pose();
  }
  function decide(like) {
    const c = left.shift();
    if (!c) return;
    if (like) liked.push(c.need);
    c.node.classList.remove('held');
    c.node.inert = true;
    c.node.style.zIndex = 20;
    c.node.querySelector(like ? '.yes' : '.no').style.opacity = 1;
    c.node.style.transform = `translate(${like ? 130 : -130}%, -4%) rotate(${like ? 18 : -18}deg)`;
    c.node.style.opacity = 0;
    setTimeout(() => c.node.remove(), 320);
    say.textContent = left.length ? `${like ? 'Noted.' : 'Skipped.'} ${left.length} left.` : '';
    pose();
    if (!left.length) result();
  }
  function result() {
    over(true);
    say.textContent = liked.length ? `${liked.length} of ${CARDS.length}. The button writes the email for you.` : '';
    const box = el('div', { className: 'match' });
    if (liked.length) {
      const body = `Hi Rachit,\n\nWe could use someone who can:\n${liked.map(l => '- ' + l).join('\n')}\n\nHere’s the role:\n`;
      const mail = el('a', { className: 'button green', textContent: 'Email me your picks', href: `mailto:rkaura94@gmail.com?subject=${encodeURIComponent('It’s a match')}&body=${encodeURIComponent(body)}` });
      box.append(el('b', { textContent: liked.length === CARDS.length ? 'It’s a perfect match.' : 'It’s a match.' }), el('ul', {}, ...liked.map(l => el('li', { textContent: l }))), mail);
    } else {
      box.append(el('b', { textContent: 'No match this time.' }), el('p', { textContent: 'Fair enough. Thanks for looking.' }));
    }
    deck.append(box);
  }
  deck.addEventListener('pointerdown', e => {
    if (!left.length || e.button) return;
    const top = left[0].node;
    if (!top.contains(e.target)) return;
    held = { id: e.pointerId, x: e.clientX, t: performance.now(), dx: 0, node: top };
    top.classList.add('held'); top.setPointerCapture?.(e.pointerId);
  });
  deck.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    const dx = held.dx = e.clientX - held.x;
    held.node.style.transform = `translateX(${dx}px) rotate(${dx / 17}deg)`;
    $('.yes', held.node).style.opacity = clamp(dx / 90, 0, 1);
    $('.no', held.node).style.opacity = clamp(-dx / 90, 0, 1);
  });
  const drop = e => {
    if (!held || e.pointerId !== held.id) return;
    const { dx, t, node } = held, flick = Math.abs(dx) > 32 && performance.now() - t < 260;
    held = null; node.classList.remove('held');
    if (e.type === 'pointerup' && (Math.abs(dx) > 95 || flick)) return decide(dx > 0);
    $$('em', node).forEach(s => { s.style.opacity = 0; });
    pose();
  };
  deck.addEventListener('pointerup', drop);
  deck.addEventListener('pointercancel', drop);
  yes.addEventListener('click', () => decide(true));
  no.addEventListener('click', () => decide(false));
  again.addEventListener('click', deal);
  deal();
  // Show that the top card moves.
  if (!calm.matches) onceSeen(deck, () => { if (!held && left.length === CARDS.length) left[0].node.animate([{ transform: 'none' }, { transform: 'translateX(38px) rotate(3deg)' }, { transform: 'translateX(-20px) rotate(-1.6deg)' }, { transform: 'none' }], { duration: 950, easing: 'ease-in-out', delay: 250 }); }, .8);
}

/* ---------- Résumé ---------- */
function resume() {
  const all = $$('.resume details'), toggle = $('#open-all');
  const label = () => { toggle.textContent = all.every(d => d.open) ? 'Close everything' : 'Open everything'; };
  toggle.addEventListener('click', () => { const open = !all.every(d => d.open); all.forEach(d => { d.open = open; }); });
  all.forEach(d => d.addEventListener('toggle', label));
  let before = null;
  addEventListener('beforeprint', () => { before ??= all.map(d => d.open); all.forEach(d => { d.open = true; }); });
  addEventListener('afterprint', () => { before?.forEach((o, i) => { all[i].open = o; }); before = null; });
  $('#print').addEventListener('click', () => window.print());
  const reveal = () => { const d = location.hash && document.getElementById(location.hash.slice(1)); if (d instanceof HTMLDetailsElement) { d.open = true; d.scrollIntoView(); } };
  addEventListener('hashchange', reveal); reveal();
}

/* ---------- Last stop ---------- */
function terminal() {
  const t = $('#terminal'), train = $('.train', t);
  const doors = open => { train.setAttribute('aria-pressed', open); train.setAttribute('aria-label', open ? 'Close the train doors' : 'Open the train doors'); };
  train.addEventListener('click', () => doors(train.getAttribute('aria-pressed') !== 'true'));
  onceSeen(t, () => { t.classList.add('in'); setTimeout(() => doors(true), calm.matches ? 0 : 2500); }, .4);
}

for (const part of [map, strip, board, career, dispatch, swipe, resume, terminal]) {
  try { part(); } catch (err) { console.error(part.name, err); }
}
})();
