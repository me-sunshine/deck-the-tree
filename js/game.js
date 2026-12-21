/*
 * game.js
 * ----------------------------------------------------------------------------
 * Everything the player sees and touches: the decoration palette, drag & drop
 * onto the tree, the customer order ticket, the timer, menus, and the
 * day / score / lives flow. Game rules live in orders.js.
 */
(function () {
  'use strict';

  const D = window.DeckDecorations;
  const O = window.DeckOrders;
  const A = window.DeckAudio;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const HIGH_SCORE_KEY = 'deckTheTree.highScore';

  const $ = (sel) => document.querySelector(sel);
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------------------------------------------------------------------------
  // Tree geometry (SVG viewBox is 0 0 400 520)
  // ---------------------------------------------------------------------------
  const GEO = {
    tiers: [
      [[200, 58], [128, 175], [272, 175]],
      [[200, 115], [92, 290], [308, 290]],
      [[200, 215], [58, 420], [342, 420]],
    ],
    treeMinY: 72,
    treeMaxY: 414,
    top: { x: 200, y: 46, r: 44 },
    under: { x1: 62, x2: 338, y1: 422, y2: 520, snapY: 466 },
    spacing: { tree: 23, under: 40 },
  };

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const state = {
    mode: 'menu', // 'menu' | 'orders' | 'free'
    items: [], // { uid, decoId, x, y }
    history: [],
    nextUid: 1,
    lastPlaced: null,
    score: 0,
    day: 1,
    orderIndex: 0,
    strikes: 0,
    streak: 0,
    bestStreak: 0,
    perfectOrders: 0,
    order: null,
    deadline: 0,
    timeLeft: 0,
    timer: null,
    paused: false,
    pausedRemaining: 0,
    lastTickSecond: null,
    dayStats: null,
    rng: O.createRng(Date.now() >>> 0),
    lastCustomer: null,
    lightsOn: true,
  };

  const svg = $('#tree');
  const itemsLayer = $('#items-layer');
  const orderPanel = $('#order-panel');
  const overlay = $('#overlay');
  const overlayCard = $('#overlay-card');

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------
  function readHighScore() {
    try { return parseInt(localStorage.getItem(HIGH_SCORE_KEY), 10) || 0; } catch (e) { return 0; }
  }
  function writeHighScore(v) {
    try { localStorage.setItem(HIGH_SCORE_KEY, String(v)); } catch (e) { /* ignore */ }
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  function floatPoints(text, clientX, clientY) {
    const el = document.createElement('div');
    el.className = 'float-points';
    el.textContent = text;
    el.style.left = clientX + 'px';
    el.style.top = clientY + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function svgIcon(decoId, size) {
    return `<svg viewBox="-30 -30 60 60" width="${size}" height="${size}" aria-hidden="true">${D.render(decoId)}</svg>`;
  }

  function toSvgPoint(clientX, clientY) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: -999, y: -999 };
    const p = pt.matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }

  function toClientPoint(x, y) {
    const pt = svg.createSVGPoint();
    pt.x = x;
    pt.y = y;
    const p = pt.matrixTransform(svg.getScreenCTM());
    return { x: p.x, y: p.y };
  }

  // ---------------------------------------------------------------------------
  // Placement rules
  // ---------------------------------------------------------------------------
  function inTriangle(p, tri) {
    const [a, b, c] = tri;
    const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    const d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a);
    const neg = d1 < 0 || d2 < 0 || d3 < 0;
    const pos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(neg && pos);
  }

  function onTree(x, y) {
    if (y < GEO.treeMinY || y > GEO.treeMaxY) return false;
    return GEO.tiers.some((t) => inTriangle([x, y], t));
  }

  function crowded(x, y, zone, ignoreUid) {
    const min = GEO.spacing[zone];
    return state.items.some((it) => it.uid !== ignoreUid && D.get(it.decoId).zone === zone && Math.hypot(it.x - x, it.y - y) < min);
  }

  /**
   * Where would `deco` land if dropped at (x, y)?
   * Returns { x, y } when valid, { error } when the spot is taken, or null
   * when the point is not in the decoration's zone at all.
   */
  function resolveDrop(deco, x, y, ignoreUid) {
    if (deco.zone === 'tree') {
      if (!onTree(x, y)) return null;
      if (crowded(x, y, 'tree', ignoreUid)) return { error: 'Too close to another decoration!' };
      return { x, y };
    }
    if (deco.zone === 'top') {
      if (Math.hypot(x - GEO.top.x, y - GEO.top.y) > GEO.top.r) return null;
      return { x: GEO.top.x, y: GEO.top.y };
    }
    const u = GEO.under;
    if (x < u.x1 - 20 || x > u.x2 + 20 || y < u.y1 || y > u.y2) return null;
    const cx = Math.min(u.x2 - 18, Math.max(u.x1 + 18, x));
    if (crowded(cx, u.snapY, 'under', ignoreUid)) return { error: 'No room there. Try another spot!' };
    return { x: cx, y: u.snapY };
  }

  function zoneHint(deco) {
    if (deco.zone === 'top') return 'Tree toppers go on the very top of the tree ⭐';
    if (deco.zone === 'under') return 'Presents go under the tree 🎁';
    return 'Drop it on the branches of the tree 🎄';
  }

  /** Find a free random spot for a decoration (used by tap-to-place). */
  function findSpot(deco) {
    if (deco.zone === 'top') return { x: GEO.top.x, y: GEO.top.y };
    const rand = state.rng;
    if (deco.zone === 'under') {
      for (let i = 0; i < 80; i++) {
        const r = resolveDrop(deco, GEO.under.x1 + 18 + rand() * (GEO.under.x2 - GEO.under.x1 - 36), GEO.under.snapY);
        if (r && !r.error) return r;
      }
      return null;
    }
    for (let i = 0; i < 500; i++) {
      const x = 62 + rand() * 276;
      const y = GEO.treeMinY + 14 + rand() * (GEO.treeMaxY - GEO.treeMinY - 20);
      const r = resolveDrop(deco, x, y);
      if (r && !r.error) return r;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Changing the tree
  // ---------------------------------------------------------------------------
  function pushHistory() {
    state.history.push(JSON.stringify(state.items));
    if (state.history.length > 60) state.history.shift();
  }

  function placeItem(decoId, x, y) {
    const deco = D.get(decoId);
    pushHistory();
    if (deco.zone === 'top') state.items = state.items.filter((it) => D.get(it.decoId).zone !== 'top');
    const uid = state.nextUid++;
    state.items.push({ uid, decoId, x: Math.round(x), y: Math.round(y) });
    state.lastPlaced = uid;
    A.place();
    afterChange();
  }

  function moveItem(uid, x, y) {
    const it = state.items.find((i) => i.uid === uid);
    if (!it) return;
    pushHistory();
    it.x = Math.round(x);
    it.y = Math.round(y);
    state.lastPlaced = uid;
    A.place();
    afterChange();
  }

  function removeItem(uid) {
    pushHistory();
    state.items = state.items.filter((i) => i.uid !== uid);
    state.lastPlaced = null;
    A.remove();
    afterChange();
  }

  function undo() {
    if (!canEdit()) return;
    const prev = state.history.pop();
    if (prev === undefined) { toast('Nothing to undo'); return; }
    state.items = JSON.parse(prev);
    state.lastPlaced = null;
    A.remove();
    afterChange();
  }

  function clearTree() {
    if (!canEdit()) return;
    if (!state.items.length) return;
    pushHistory();
    state.items = [];
    state.lastPlaced = null;
    A.remove();
    afterChange();
    toast('Tree cleared. Press Undo to bring it back');
  }

  function canEdit() {
    return (state.mode === 'orders' || state.mode === 'free') && !state.paused && overlay.classList.contains('hidden');
  }

  function afterChange() {
    renderItems();
    if (state.mode === 'orders') updateChecklist();
    if (state.mode === 'free') updateFreeStats();
  }

  // ---------------------------------------------------------------------------
  // Rendering the tree
  // ---------------------------------------------------------------------------
  function renderItems() {
    const order = { top: 0, tree: 1, under: 2 };
    const sorted = state.items.slice().sort((a, b) => order[D.get(a.decoId).zone] - order[D.get(b.decoId).zone] || a.y - b.y);
    itemsLayer.innerHTML = sorted
      .map((it) => {
        const d = D.get(it.decoId);
        const classes = ['ornament'];
        if (it.uid === state.lastPlaced) classes.push('pop');
        if (d.zone === 'tree') classes.push('hanging');
        return (
          `<g class="${classes.join(' ')}" data-uid="${it.uid}" transform="translate(${it.x} ${it.y})">` +
          `<title>${escapeHtml(d.name)}: drag to move, drag off the tree or double-click to remove</title>` +
          `<g class="sway"><g class="art">${D.render(it.decoId)}</g></g></g>`
        );
      })
      .join('');
    state.lastPlaced = null;
  }

  function quadPoint(p0, p1, p2, t) {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  }

  /** Draw the twinkling garland of lights (decorative only). */
  function renderLights() {
    const strands = [
      { a: [150, 140], c: [196, 178], b: [252, 145] },
      { a: [118, 245], c: [200, 290], b: [282, 250] },
      { a: [140, 200], c: [205, 232], b: [262, 205] },
      { a: [88, 370], c: [200, 425], b: [314, 375] },
      { a: [120, 315], c: [210, 350], b: [286, 318] },
    ];
    const colors = ['#ff5252', '#ffd740', '#40c4ff', '#69f0ae', '#ff80ab'];
    let html = '';
    let k = 0;
    strands.forEach((s) => {
      html += `<path class="garland" d="M${s.a[0]} ${s.a[1]} Q${s.c[0]} ${s.c[1]} ${s.b[0]} ${s.b[1]}"/>`;
      const count = Math.round(Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) / 22);
      for (let i = 1; i < count; i++) {
        const [x, y] = quadPoint(s.a, s.c, s.b, i / count);
        const col = colors[k % colors.length];
        const delay = ((k * 0.37) % 1.6).toFixed(2);
        html += `<circle class="bulb-glow" cx="${x.toFixed(1)}" cy="${(y + 3).toFixed(1)}" r="6" fill="${col}" style="animation-delay:${delay}s"/>`;
        html += `<ellipse class="bulb" cx="${x.toFixed(1)}" cy="${(y + 3).toFixed(1)}" rx="2.6" ry="3.6" fill="${col}" stroke="#263238" stroke-width="0.6" style="animation-delay:${delay}s"/>`;
        k++;
      }
    });
    $('#lights').innerHTML = html;
  }

  // ---------------------------------------------------------------------------
  // Palette
  // ---------------------------------------------------------------------------
  function renderPalette() {
    const groups = {};
    D.DECORATIONS.forEach((d) => (groups[d.group] = groups[d.group] || []).push(d));
    $('#palette-groups').innerHTML = Object.keys(groups)
      .map(
        (g) =>
          `<div class="palette-group"><h3>${escapeHtml(g)}</h3><div class="palette-grid">` +
          groups[g]
            .map((d) => `<button class="palette-item" data-deco="${d.id}" title="${escapeHtml(d.name)}" aria-label="Add ${escapeHtml(d.name)}">${svgIcon(d.id, 46)}<span>${escapeHtml(d.name)}</span></button>`)
            .join('') +
          `</div></div>`
      )
      .join('');
  }

  /** Mark palette items that the current order forbids (a gentle hint). */
  function markForbidden() {
    const forbids = state.mode === 'orders' && state.order ? state.order.requirements.filter((r) => r.type === 'forbid') : [];
    document.querySelectorAll('.palette-item').forEach((btn) => {
      const d = D.get(btn.dataset.deco);
      btn.classList.toggle('forbidden', forbids.some((r) => O.matches(d, r.filter)));
    });
  }

  // ---------------------------------------------------------------------------
  // Drag & drop (pointer events: mouse, touch and pen)
  // ---------------------------------------------------------------------------
  let drag = null;
  let suppressClick = false;

  function startDrag(e, info) {
    if (!canEdit()) return;
    if (e.button !== undefined && e.button !== 0) return;
    drag = Object.assign({ startX: e.clientX, startY: e.clientY, moved: false, ghost: null, el: null }, info);
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragEnd);
    window.addEventListener('pointercancel', cancelDrag);
  }

  function onDragMove(e) {
    if (!drag) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) return;
      drag.moved = true;
      const deco = D.get(drag.decoId);
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'ghost';
      drag.ghost.innerHTML = svgIcon(drag.decoId, 64);
      document.body.appendChild(drag.ghost);
      svg.classList.add('drag-' + deco.zone);
      if (drag.uid) {
        drag.el = itemsLayer.querySelector(`[data-uid="${drag.uid}"]`);
        if (drag.el) drag.el.classList.add('lifting');
      }
    }
    e.preventDefault();
    // Scale the ghost to match the tree's on-screen size.
    const scale = svg.getBoundingClientRect().width / 400;
    drag.ghost.style.width = drag.ghost.style.height = Math.max(40, 60 * scale) + 'px';
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    const p = toSvgPoint(e.clientX, e.clientY);
    const res = resolveDrop(D.get(drag.decoId), p.x, p.y, drag.uid);
    drag.ghost.classList.toggle('valid', !!(res && !res.error));
    drag.ghost.classList.toggle('invalid', !res || !!res.error);
  }

  function onDragEnd(e) {
    if (!drag) return;
    const d = drag;
    cleanupDrag();
    if (!d.moved) return; // a simple tap: the click handler deals with it
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 60);

    const deco = D.get(d.decoId);
    const p = toSvgPoint(e.clientX, e.clientY);
    const res = resolveDrop(deco, p.x, p.y, d.uid);
    if (res && !res.error) {
      if (d.uid) moveItem(d.uid, res.x, res.y);
      else placeItem(d.decoId, res.x, res.y);
    } else if (res && res.error) {
      A.error();
      toast(res.error);
    } else if (d.uid) {
      removeItem(d.uid);
      toast(`Removed ${deco.name.toLowerCase()}`);
    } else {
      A.error();
      toast(zoneHint(deco));
    }
  }

  function cancelDrag() { cleanupDrag(); }

  function cleanupDrag() {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    if (drag.el) drag.el.classList.remove('lifting');
    svg.classList.remove('drag-tree', 'drag-top', 'drag-under');
    drag = null;
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragEnd);
    window.removeEventListener('pointercancel', cancelDrag);
  }

  function tapToPlace(decoId) {
    if (!canEdit()) return;
    const deco = D.get(decoId);
    const spot = findSpot(deco);
    if (!spot) {
      A.error();
      toast(deco.zone === 'under' ? 'No more room under the tree!' : 'The tree is full! Move or remove something.');
      return;
    }
    placeItem(decoId, spot.x, spot.y);
  }

  // ---------------------------------------------------------------------------
  // HUD
  // ---------------------------------------------------------------------------
  function setStat(id, value) {
    const el = $(id);
    if (el.textContent !== String(value)) {
      el.textContent = value;
      el.classList.remove('bump');
      void el.offsetWidth; // restart animation
      el.classList.add('bump');
    }
  }

  function updateHud() {
    $('#stats').classList.toggle('hidden', state.mode !== 'orders');
    setStat('#stat-score', state.score.toLocaleString());
    setStat('#stat-day', state.day);
    setStat('#stat-customer', `${Math.min(state.orderIndex + 1, O.ORDERS_PER_DAY)}/${O.ORDERS_PER_DAY}`);
    setStat('#stat-lives', '❤️'.repeat(Math.max(0, O.MAX_STRIKES - state.strikes)) + '🖤'.repeat(Math.min(O.MAX_STRIKES, state.strikes)));
    setStat('#stat-streak', state.streak > 0 ? `🔥 ×${state.streak}` : '–');
    $('#btn-sound').textContent = A.isEnabled() ? '🔊' : '🔇';
    $('#btn-sound').setAttribute('aria-pressed', String(A.isEnabled()));
  }

  // ---------------------------------------------------------------------------
  // Order ticket
  // ---------------------------------------------------------------------------
  function renderOrderPanel() {
    const o = state.order;
    const c = o.customer;
    orderPanel.innerHTML = `
      <div class="ticket-head"><span class="ticket-label">🧾 Order #${(state.day - 1) * O.ORDERS_PER_DAY + state.orderIndex + 1}</span><span class="ticket-label">Day ${state.day}</span></div>
      <div class="customer">
        <div class="avatar" id="customer-avatar" aria-hidden="true">${c.avatar}</div>
        <div><div class="cust-name">${escapeHtml(c.name)}</div><div class="quote">“${escapeHtml(c.quote)}”</div></div>
      </div>
      <div class="timer" role="timer" aria-label="Time left"><div class="timer-bar" id="timer-bar"></div><div class="timer-text" id="timer-text"></div></div>
      <ul class="checklist" id="checklist">
        ${o.requirements
          .map(
            (r, i) =>
              `<li data-i="${i}" class="${r.type === 'forbid' ? 'forbid' : ''}"><span class="check" aria-hidden="true">○</span><span class="req-text">${escapeHtml(r.text)}</span><span class="progress"></span></li>`
          )
          .join('')}
      </ul>
      <button class="btn primary big block" id="btn-serve">🎁 Serve order</button>
      <p class="points-note">+${O.POINTS.requirement} per request met · +${O.POINTS.perfect} for a perfect tree · +${O.POINTS.speedPerSecond} per second left (perfect only) · −${O.POINTS.forbidPenalty} for each forbidden decoration</p>`;
    $('#btn-serve').addEventListener('click', () => serveOrder(false));
    updateChecklist();
    updateTimerUi();
  }

  function updateChecklist() {
    if (!state.order) return;
    const list = $('#checklist');
    if (!list) return;
    state.order.requirements.forEach((r, i) => {
      const res = O.evaluate(r, state.items);
      const li = list.querySelector(`[data-i="${i}"]`);
      const violated = r.type === 'forbid' && !res.met;
      li.classList.toggle('met', res.met && r.type !== 'forbid' ? true : false);
      li.classList.toggle('violated', violated);
      li.querySelector('.check').textContent = violated ? '✗' : res.met ? '✓' : '○';
      let progress = '';
      if (r.type === 'forbid') progress = res.have ? `${res.have} used!` : 'OK';
      else if (r.type === 'count' && r.exact && res.have > r.n) progress = `${res.have}/${r.n} too many`;
      else progress = `${Math.min(res.have, 99)}/${res.need}`;
      li.querySelector('.progress').textContent = progress;
    });
  }

  function renderFreePanel() {
    orderPanel.innerHTML = `
      <h2>🎨 Free Play</h2>
      <p class="hint">No customers and no clock. Decorate however you like, then save a picture of your tree!</p>
      <div class="free-stats">
        <div><strong id="free-count">0</strong>decorations</div>
        <div><strong id="free-kinds">0</strong>kinds on the tree</div>
      </div>
      <button class="btn green big block" id="btn-free-snapshot">📸 Save picture</button>
      <button class="btn block" id="btn-free-menu">🏠 Main menu</button>`;
    $('#btn-free-snapshot').addEventListener('click', snapshot);
    $('#btn-free-menu').addEventListener('click', showMainMenu);
    updateFreeStats();
  }

  function updateFreeStats() {
    const count = $('#free-count');
    if (!count) return;
    count.textContent = state.items.length;
    $('#free-kinds').textContent = O.countKinds(state.items);
  }

  // ---------------------------------------------------------------------------
  // Timer
  // ---------------------------------------------------------------------------
  function startTimer(seconds) {
    stopTimer();
    state.deadline = performance.now() + seconds * 1000;
    state.timeLeft = seconds;
    state.lastTickSecond = null;
    state.timer = setInterval(tick, 200);
  }

  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
  }

  function tick() {
    if (state.paused || state.mode !== 'orders') return;
    state.timeLeft = Math.max(0, (state.deadline - performance.now()) / 1000);
    updateTimerUi();
    const sec = Math.ceil(state.timeLeft);
    if (sec <= 10 && sec > 0 && sec !== state.lastTickSecond) {
      state.lastTickSecond = sec;
      A.tick();
    }
    if (state.timeLeft <= 0) serveOrder(true);
  }

  function updateTimerUi() {
    const bar = $('#timer-bar');
    if (!bar || !state.order) return;
    const frac = state.timeLeft / state.order.timeLimit;
    bar.style.width = (frac * 100).toFixed(1) + '%';
    bar.classList.toggle('warn', frac <= 0.5 && frac > 0.2);
    bar.classList.toggle('danger', frac <= 0.2);
    $('#timer-text').textContent = `⏱ ${Math.ceil(state.timeLeft)}s`;
    const avatar = $('#customer-avatar');
    if (avatar) avatar.classList.toggle('worried', frac <= 0.2);
  }

  function pause() {
    if (state.mode !== 'orders' || state.paused) return;
    state.paused = true;
    state.pausedRemaining = state.deadline - performance.now();
  }

  function resume() {
    if (!state.paused) return;
    state.paused = false;
    state.deadline = performance.now() + state.pausedRemaining;
  }

  // ---------------------------------------------------------------------------
  // Game flow
  // ---------------------------------------------------------------------------
  function resetTree() {
    state.items = [];
    state.history = [];
    state.lastPlaced = null;
    renderItems();
  }

  function startOrdersGame() {
    Object.assign(state, { mode: 'orders', score: 0, day: 1, orderIndex: 0, strikes: 0, streak: 0, bestStreak: 0, perfectOrders: 0, paused: false });
    state.dayStats = newDayStats();
    hideOverlay();
    nextOrder();
  }

  function newDayStats() {
    return { points: 0, served: 0, perfect: 0, stars: 0 };
  }

  function nextOrder() {
    state.order = O.generateOrder(state.day, state.rng, state.lastCustomer);
    state.lastCustomer = state.order.customer.name;
    state.timeLeft = state.order.timeLimit; // so the ticket shows a full clock straight away
    resetTree();
    renderOrderPanel();
    markForbidden();
    updateHud();
    state.paused = false;
    startTimer(state.order.timeLimit);
  }

  function serveOrder(timedOut) {
    if (state.mode !== 'orders' || !state.order || !state.timer) return;
    if (!timedOut && !overlay.classList.contains('hidden')) return;
    stopTimer();
    cleanupDrag();
    const result = O.scoreOrder(state.order, state.items, timedOut ? 0 : state.timeLeft, state.streak);

    state.score += result.points;
    state.streak = result.newStreak;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (result.perfect) state.perfectOrders++;
    if (!result.happy) state.strikes++;
    state.dayStats.points += result.points;
    state.dayStats.served++;
    state.dayStats.stars += result.stars;
    if (result.perfect) state.dayStats.perfect++;

    if (result.perfect) A.success();
    else if (result.happy) A.okay();
    else A.fail();

    const btn = $('#btn-serve');
    if (btn && result.points > 0) {
      const r = btn.getBoundingClientRect();
      floatPoints(`+${result.points}`, r.left + r.width / 2 - 20, r.top);
    }
    updateHud();
    showResult(result, timedOut);
  }

  function afterResult() {
    if (state.strikes >= O.MAX_STRIKES) return showGameOver();
    state.orderIndex++;
    if (state.orderIndex >= O.ORDERS_PER_DAY) return showDaySummary();
    hideOverlay();
    nextOrder();
  }

  function startNextDay() {
    state.day++;
    state.orderIndex = 0;
    state.dayStats = newDayStats();
    hideOverlay();
    nextOrder();
  }

  function startFreePlay() {
    stopTimer();
    state.mode = 'free';
    state.order = null;
    state.paused = false;
    resetTree();
    renderFreePanel();
    markForbidden();
    updateHud();
    hideOverlay();
  }

  // ---------------------------------------------------------------------------
  // Overlays
  // ---------------------------------------------------------------------------
  function showOverlay(html, onReady) {
    overlayCard.innerHTML = html;
    overlay.classList.remove('hidden');
    if (onReady) onReady();
    const first = overlayCard.querySelector('button');
    if (first) first.focus();
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function bind(id, fn) {
    const el = overlayCard.querySelector(id);
    if (el) el.addEventListener('click', fn);
  }

  // ---------------------------------------------------------------------------
  // Music & sound settings (shown on the main menu and the pause menu)
  // ---------------------------------------------------------------------------
  /** True when the loaded audio.js has music support (guards against stale cached files). */
  function hasMusic() {
    return typeof A.getMusic === 'function' && typeof A.songs === 'function';
  }

  function settingsHtml(withLegend = true) {
    if (!hasMusic()) return '';
    const current = A.getMusic();
    const options = [{ id: 'off', title: 'No music', credit: 'Peace and quiet' }].concat(A.songs());
    const slider = (id, label, value) =>
      `<label class="slider" for="${id}"><span>${label}</span>` +
      `<input type="range" id="${id}" min="0" max="100" step="5" value="${value}" />` +
      `<output id="${id}-out" for="${id}">${value}%</output></label>`;
    return `
      <fieldset class="settings">
        ${withLegend ? '<legend>🎵 Music &amp; sound</legend>' : ''}
        <div class="track-list" role="radiogroup" aria-label="Background music">
          ${options
            .map(
              (o) =>
                `<label class="track"><input type="radio" name="music-track" value="${escapeHtml(o.id)}" ${o.id === current ? 'checked' : ''} />` +
                `<span class="track-title">${o.id === 'off' ? '🔇' : '🎶'} ${escapeHtml(o.title)}</span>` +
                `<span class="track-credit">${escapeHtml(o.credit)}</span></label>`
            )
            .join('')}
        </div>
        ${slider('vol-music', '🎵 Music volume', A.getMusicVolume())}
        ${slider('vol-sfx', '🔔 Sound effects volume', A.getSfxVolume())}
      </fieldset>`;
  }

  function bindSettings() {
    if (!hasMusic()) return;
    // Touching any setting un-mutes the game, so the player hears the change.
    const unmute = () => {
      if (!A.isEnabled()) {
        A.setEnabled(true);
        updateHud();
      }
    };
    overlayCard.querySelectorAll('input[name="music-track"]').forEach((radio) =>
      radio.addEventListener('change', () => {
        unmute();
        A.setMusic(radio.value);
      })
    );
    const music = overlayCard.querySelector('#vol-music');
    const sfx = overlayCard.querySelector('#vol-sfx');
    if (music) {
      music.addEventListener('input', () => {
        unmute();
        A.setMusicVolume(music.value);
        overlayCard.querySelector('#vol-music-out').textContent = music.value + '%';
      });
    }
    if (sfx) {
      sfx.addEventListener('input', () => {
        unmute();
        A.setSfxVolume(sfx.value);
        overlayCard.querySelector('#vol-sfx-out').textContent = sfx.value + '%';
      });
      sfx.addEventListener('change', () => A.place()); // sample of the new level
    }
  }

  function showMainMenu() {
    stopTimer();
    state.mode = 'menu';
    state.order = null;
    state.paused = false;
    resetTree();
    orderPanel.innerHTML = '<h2>🧾 Orders</h2><p class="hint">Start a game to meet your first customer.</p>';
    markForbidden();
    updateHud();
    const high = readHighScore();
    showOverlay(
      `<div class="title-tree" aria-hidden="true">🎄</div>
       <h2 class="title-big" id="overlay-title">Deck the Tree</h2>
       <div class="title-sub">Holiday Orders</div>
       <p>Customers line up with very particular wishes for their Christmas trees. Decorate each tree to match the order before time runs out!</p>
       ${settingsHtml()}
       <div class="actions">
         <button class="btn primary big" id="m-play">🎅 Play Holiday Orders</button>
         <button class="btn green big" id="m-free">🎨 Free Play (no score)</button>
         <button class="btn big" id="m-howto">📖 How to play</button>
       </div>
       ${high ? `<div class="high-score">🏆 High score: ${high.toLocaleString()}</div>` : ''}`,
      () => {
        bindSettings();
        bind('#m-play', startOrdersGame);
        bind('#m-free', startFreePlay);
        bind('#m-howto', () => showHowTo(showMainMenu));
      }
    );
  }

  function showHowTo(back) {
    const P = O.POINTS;
    showOverlay(
      `<h2 id="overlay-title">📖 How to play</h2>
       <ol class="howto">
         <li>A customer arrives with an <strong>order</strong>: a list of things they want on their tree.</li>
         <li><strong>Drag</strong> decorations from the left onto the tree, or <strong>tap</strong> one to place it automatically.</li>
         <li>Toppers go on the <strong>top</strong>, presents go <strong>under</strong> the tree, everything else on the branches.</li>
         <li>Drag a decoration <strong>off the tree</strong> (or double-click it) to remove it. <strong>Undo</strong> with Ctrl+Z.</li>
         <li>The order list ticks ✓ as you go. Watch out for <strong>NO …</strong> rules!</li>
         <li>Press <strong>Serve order</strong> when you're done, before the clock hits zero.</li>
         <li>Each day has ${O.ORDERS_PER_DAY} customers and gets harder. Disappoint ${O.MAX_STRIKES} customers (less than half their wishes met) and it's game over.</li>
       </ol>
       <table class="points-table">
         <tr><td>Each request met</td><td>+${P.requirement}</td></tr>
         <tr><td>Perfect tree (everything met)</td><td>+${P.perfect}</td></tr>
         <tr><td>Speed bonus (perfect trees)</td><td>+${P.speedPerSecond} / second left</td></tr>
         <tr><td>Each forbidden decoration used</td><td>−${P.forbidPenalty}</td></tr>
         <tr><td>Perfect streak multiplier</td><td>×${1 + P.streakStep}, ×${1 + 2 * P.streakStep}… up to ×${P.maxMultiplier}</td></tr>
       </table>
       <div class="actions"><button class="btn primary big" id="h-back">Got it!</button></div>`,
      () => bind('#h-back', back)
    );
  }

  function starsHtml(n) {
    return [0, 1, 2].map((i) => `<span class="${i < n ? '' : 'off'}">★</span>`).join('');
  }

  function showResult(r, timedOut) {
    const c = state.order.customer;
    const reactions = [
      ['😠', 'This is NOT my tree!'],
      ['😕', 'Hmm… not quite what I asked for.'],
      ['🙂', 'Pretty good, thank you!'],
      ['😍', "It's PERFECT! Merry Christmas!"],
    ];
    const [face, line] = reactions[r.stars];
    const rows = r.results
      .map((x) => {
        if (x.req.type === 'forbid') {
          return `<tr><td>${x.met ? '✅' : '❌'} ${escapeHtml(x.req.text)}</td><td class="${x.met ? 'pos' : 'neg'}">${x.met ? '+' + O.POINTS.requirement : '−' + x.violations * O.POINTS.forbidPenalty}</td></tr>`;
        }
        return `<tr><td>${x.met ? '✅' : '❌'} ${escapeHtml(x.req.text)}</td><td class="${x.met ? 'pos' : ''}">${x.met ? '+' + O.POINTS.requirement : '0'}</td></tr>`;
      })
      .join('');
    const extra =
      (r.perfectBonus ? `<tr><td>🌟 Perfect tree bonus</td><td class="pos">+${r.perfectBonus}</td></tr>` : '') +
      (r.speedBonus ? `<tr><td>⚡ Speed bonus</td><td class="pos">+${r.speedBonus}</td></tr>` : '') +
      (r.multiplier > 1 ? `<tr><td>🔥 Streak ×${r.newStreak}</td><td class="pos">×${r.multiplier}</td></tr>` : '');
    const last = state.strikes >= O.MAX_STRIKES;
    const endOfDay = state.orderIndex + 1 >= O.ORDERS_PER_DAY;
    showOverlay(
      `${timedOut ? '<p><strong>⏰ Time\'s up! The customer took the tree as it was.</strong></p>' : ''}
       <div class="big-avatar" aria-hidden="true">${face}</div>
       <h2 id="overlay-title">${escapeHtml(line)}</h2>
       <p>${escapeHtml(c.name)} rated your tree</p>
       <div class="stars" aria-label="${r.stars} out of 3 stars">${starsHtml(r.stars)}</div>
       <table class="breakdown">${rows}${extra}
         <tr class="total"><td>Order total</td><td>+${r.points.toLocaleString()}</td></tr>
       </table>
       ${!r.happy ? `<p><strong>💔 Unhappy customer: you lost a life.</strong></p>` : ''}
       <div class="actions"><button class="btn primary big" id="r-next">${last ? 'See results' : endOfDay ? 'Finish the day →' : 'Next customer →'}</button></div>`,
      () => bind('#r-next', afterResult)
    );
  }

  function showDaySummary() {
    A.fanfare();
    const s = state.dayStats;
    const next = O.difficulty(state.day + 1);
    showOverlay(
      `<div class="big-avatar" aria-hidden="true">🌟</div>
       <h2 id="overlay-title">Day ${state.day} complete!</h2>
       <table class="breakdown">
         <tr><td>Customers served</td><td>${s.served}</td></tr>
         <tr><td>Perfect trees</td><td>${s.perfect}</td></tr>
         <tr><td>Stars earned</td><td>${s.stars} / ${s.served * 3}</td></tr>
         <tr><td>Points today</td><td class="pos">+${s.points.toLocaleString()}</td></tr>
         <tr class="total"><td>Total score</td><td>${state.score.toLocaleString()}</td></tr>
       </table>
       <p>Tomorrow customers want <strong>${next.requirements} things</strong> each, and you get <strong>${next.timeLimit} seconds</strong> per tree.${state.day + 1 === 2 ? ' Watch out for “NO …” rules!' : ''}${state.day + 1 === 3 ? ' Some customers now want <em>exactly</em> the right number.' : ''}</p>
       <div class="actions">
         <button class="btn primary big" id="d-next">Start Day ${state.day + 1} →</button>
         <button class="btn" id="d-quit">End game here</button>
       </div>`,
      () => {
        bind('#d-next', startNextDay);
        bind('#d-quit', showGameOver);
      }
    );
  }

  function showGameOver() {
    stopTimer();
    const high = readHighScore();
    const isNew = state.score > high;
    if (isNew) writeHighScore(state.score);
    const finishedDays = state.orderIndex + 1 >= O.ORDERS_PER_DAY ? state.day : state.day - 1;
    showOverlay(
      `<div class="big-avatar" aria-hidden="true">${isNew ? '🏆' : '🎄'}</div>
       <h2 id="overlay-title">${state.strikes >= O.MAX_STRIKES ? 'The shop is closed!' : 'Great work!'}</h2>
       ${isNew ? '<p><strong>🎉 New high score!</strong></p>' : ''}
       <table class="breakdown">
         <tr><td>Days completed</td><td>${Math.max(0, finishedDays)}</td></tr>
         <tr><td>Perfect trees</td><td>${state.perfectOrders}</td></tr>
         <tr><td>Best streak</td><td>${state.bestStreak}</td></tr>
         <tr><td>High score</td><td>${Math.max(high, state.score).toLocaleString()}</td></tr>
         <tr class="total"><td>Final score</td><td>${state.score.toLocaleString()}</td></tr>
       </table>
       <div class="actions">
         <button class="btn primary big" id="g-again">🔁 Play again</button>
         <button class="btn" id="g-menu">🏠 Main menu</button>
       </div>`,
      () => {
        bind('#g-again', startOrdersGame);
        bind('#g-menu', showMainMenu);
      }
    );
  }

  /** The 🎵 button: music & sound settings at any time (pauses the clock). */
  function showMusicSettings() {
    if (!hasMusic()) {
      toast('Please refresh the page to load the music settings');
      return;
    }
    if (!overlay.classList.contains('hidden')) {
      // Already on a menu: the main and pause menus include the settings.
      const panel = overlayCard.querySelector('.settings');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const wasPlaying = state.mode === 'orders';
    if (wasPlaying) pause();
    showOverlay(
      `<div class="big-avatar" aria-hidden="true">🎵</div>
       <h2 id="overlay-title">Music &amp; sound</h2>
       ${wasPlaying ? '<p>The clock is stopped while you choose.</p>' : ''}
       ${settingsHtml(false)}
       <div class="actions"><button class="btn primary big" id="s-done">${wasPlaying ? '▶ Back to the game' : 'Done'}</button></div>`,
      () => {
        bindSettings();
        bind('#s-done', () => {
          hideOverlay();
          if (wasPlaying) resume();
        });
      }
    );
  }

  function showPauseMenu() {
    if (state.mode === 'menu') return;
    if (!overlay.classList.contains('hidden')) return;
    if (state.mode === 'free') return showMainMenu();
    pause();
    const back = () => { hideOverlay(); resume(); };
    showOverlay(
      `<div class="big-avatar" aria-hidden="true">⏸️</div>
       <h2 id="overlay-title">Paused</h2>
       <p>The customer is waiting patiently. The clock is stopped.</p>
       ${settingsHtml()}
       <div class="actions">
         <button class="btn primary big" id="p-resume">▶ Resume</button>
         <button class="btn big" id="p-howto">📖 How to play</button>
         <button class="btn" id="p-quit">🏠 Quit to main menu</button>
       </div>`,
      () => {
        bindSettings();
        bind('#p-resume', back);
        // The clock stays paused while reading the rules; "Got it" returns here.
        bind('#p-howto', () => showHowTo(() => { hideOverlay(); showPauseMenu(); }));
        bind('#p-quit', () => { state.paused = false; showMainMenu(); });
      }
    );
  }

  // ---------------------------------------------------------------------------
  // Save picture
  // ---------------------------------------------------------------------------
  function snapshot() {
    const clone = svg.cloneNode(true);
    const hints = clone.querySelector('#zone-hints');
    if (hints) hints.remove();
    clone.setAttribute('xmlns', SVG_NS);
    clone.setAttribute('width', '800');
    clone.setAttribute('height', '1040');
    clone.removeAttribute('class');
    const xml = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1160;
      const ctx = canvas.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
      g.addColorStop(0, '#14365e');
      g.addColorStop(1, '#0b1f3a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 120; i++) {
        ctx.beginPath();
        ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 2.5 + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(img, 50, 70, 800, 1040);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('My Christmas Tree', canvas.width / 2, 64);
      canvas.toBlob((blob) => {
        if (!blob) { toast('Sorry, the picture could not be saved'); return; }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'my-christmas-tree.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('📸 Picture saved!');
      });
    };
    img.onerror = () => toast('Sorry, the picture could not be saved');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  }

  // ---------------------------------------------------------------------------
  // Falling snow (background canvas)
  // ---------------------------------------------------------------------------
  function startSnow() {
    const canvas = $('#snow');
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let flakes = [];
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.round((canvas.width * canvas.height) / 14000);
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.4 + 0.6,
        s: Math.random() * 0.6 + 0.3,
        w: Math.random() * Math.PI * 2,
      }));
    }
    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function step() {
      for (const f of flakes) {
        f.y += f.s;
        f.w += 0.01;
        f.x += Math.sin(f.w) * 0.3;
        if (f.y > canvas.height + 5) { f.y = -5; f.x = Math.random() * canvas.width; }
      }
      draw();
      requestAnimationFrame(step);
    }
    window.addEventListener('resize', () => { resize(); if (reduce) draw(); });
    resize();
    if (reduce) draw();
    else requestAnimationFrame(step);
  }

  // ---------------------------------------------------------------------------
  // Wiring
  // ---------------------------------------------------------------------------
  function init() {
    renderPalette();
    renderLights();
    startSnow();

    const palette = $('#palette-groups');
    palette.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('.palette-item');
      if (btn) startDrag(e, { decoId: btn.dataset.deco, uid: null });
    });
    palette.addEventListener('click', (e) => {
      const btn = e.target.closest('.palette-item');
      if (!btn || suppressClick) return;
      tapToPlace(btn.dataset.deco);
    });

    itemsLayer.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('.ornament');
      if (!g) return;
      const uid = Number(g.dataset.uid);
      const it = state.items.find((i) => i.uid === uid);
      if (it) {
        e.preventDefault();
        startDrag(e, { decoId: it.decoId, uid });
      }
    });
    itemsLayer.addEventListener('dblclick', (e) => {
      const g = e.target.closest('.ornament');
      if (g && canEdit()) removeItem(Number(g.dataset.uid));
    });
    itemsLayer.addEventListener('contextmenu', (e) => {
      const g = e.target.closest('.ornament');
      if (g && canEdit()) { e.preventDefault(); removeItem(Number(g.dataset.uid)); }
    });

    $('#btn-undo').addEventListener('click', undo);
    $('#btn-clear').addEventListener('click', clearTree);
    $('#btn-snapshot').addEventListener('click', snapshot);
    $('#btn-menu').addEventListener('click', showPauseMenu);
    $('#btn-music').addEventListener('click', showMusicSettings);
    $('#btn-sound').addEventListener('click', () => {
      A.setEnabled(!A.isEnabled());
      updateHud();
      if (A.isEnabled()) A.place();
    });
    $('#btn-lights').addEventListener('click', () => {
      state.lightsOn = !state.lightsOn;
      svg.classList.toggle('lights-off', !state.lightsOn);
      $('#btn-lights').setAttribute('aria-pressed', String(state.lightsOn));
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if (e.key === 'Escape') {
        if (overlay.classList.contains('hidden')) showPauseMenu();
        else if (state.paused && overlayCard.querySelector('#p-resume')) { hideOverlay(); resume(); }
        else if (overlayCard.querySelector('#s-done')) overlayCard.querySelector('#s-done').click();
      } else if (e.key === 'Enter' && e.shiftKey && state.mode === 'orders' && canEdit()) serveOrder(false);
    });

    // Pause automatically if the player switches tabs mid-order.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.mode === 'orders' && overlay.classList.contains('hidden')) showPauseMenu();
    });

    showMainMenu();
  }

  // Exposed for automated tests and curious players poking at the console.
  window.DeckGame = { state, GEO, updateHud, resolveDrop, onTree, placeItem, serveOrder, startOrdersGame, startFreePlay, tapToPlace };

  init();
})();
