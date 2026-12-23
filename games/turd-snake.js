// ══ TURD SNAKE ══
// Old phone snake, but you're a turd. Every bite makes the log longer and
// thicker. Corn stays in. Chillies make you go faster (and louder).
// Loaded only when someone opens it from the Bog Arcade.
//
// window.TurdSnake.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  // The shared sounds, art and effects (games/kit.js). Set when the game opens.
  const NEED = 1;
  let K;

  // 15 wide; the height in cells follows the screen so the bowl fills it
  const COLS = 15;
  let ROWS = 19;
  const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];
  // art = the picture in the kit, bits = what colour the crumbs are
  const FOODS = [
    { art: 'corn', corn: true, bits: ['#FFD84D', '#7BD88F'] },
    { art: 'broccoli', bits: ['#5DBB52', '#CDEB9A'] },
    { art: 'beans', bits: ['#C85F2C', '#DDE7EE'] },
    { art: 'taco', bits: ['#FFD26B', '#A6E66B', '#E5484D'] },
    { art: 'pizza', bits: ['#FFD95C', '#E4553F', '#E9A457'] },
  ];
  const CM_PER_SEG = 4;
  const BEST_KEY = 'gi.turdsnake.best';

  const CSS = `
  .ts { position: relative; display: flex; flex-direction: column; height: 100%; touch-action: none;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .ts-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .ts-stat { flex: 10 1 0; min-width: 0; }
  .ts-stat:nth-child(2) { flex-grow: 12; }
  .ts-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; white-space: nowrap; }
  .ts-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; transform-origin: 0 50%; }
  .ts-val.green { color: var(--green, #4caf6e); }
  .ts-val.gold { color: var(--gold, #f5c842); }
  .ts-hud .ts-lbl { letter-spacing: 1px; }
  @media (max-width: 359px) {
    .ts-hud { gap: 6px; padding: 10px; }
    .ts-hud .ts-lbl { font-size: 8px; letter-spacing: 0.3px; }
    .ts-hud .ts-val { font-size: 21px; }
  }
  .ts-pass { width: 36px; height: 36px; border-radius: 50%; border: 1px solid #7fd3f5; flex-shrink: 0;
    display: flex; align-items: center; justify-content: center; box-shadow: 0 0 12px rgba(127,211,245,0.45); animation: gikHud 0.3s; }
  .ts-pass[hidden] { display: none; }
  .ts-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .ts-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; background: #1f7fa6; }
  .ts-stage canvas { display: block; }
  .ts-hint { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 2px; text-transform: uppercase;
    color: var(--muted, #a08060); text-align: center; padding: 8px 0 0; }
  /* Scrolls on short phones: auto margins centre it without cutting off the top, and the
     swipe-to-steer handler leaves these screens alone */
  .ts-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto;
    overscroll-behavior: contain; touch-action: pan-y;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .ts-screen > :first-child { margin-top: auto; }
  .ts-screen > :last-child { margin-bottom: auto; }
  /* Play stays in view on short phones while the instructions scroll under it */
  .ts-btn[data-go] { position: sticky; bottom: 4px; z-index: 1; box-shadow: 0 4px 0 #a87808, 0 -10px 18px 10px var(--bg, #1a1208), 0 12px 0 var(--bg, #1a1208); }
  .ts-btn[data-go]:active { transform: translateY(3px) !important; box-shadow: 0 1px 0 #a87808, 0 -10px 18px 10px var(--bg, #1a1208), 0 12px 0 var(--bg, #1a1208); }
  .ts-screen[hidden] { display: none; }
  .ts-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(224,123,0,0.45)); }
  .ts-title { font-family: 'Bebas Neue', sans-serif; font-size: 72px; line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .ts-title.amber { color: #ff9440; }
  .ts-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .ts-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 6px; }
  .ts-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 14px 16px; text-align: left; margin-bottom: 12px; }
  .ts-row { display: flex; align-items: center; gap: 12px; padding: 4px 0; }
  .ts-row b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 19px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; color: var(--gold, #f5c842); }
  .ts-row span { display: block; font-family: 'DM Mono', monospace; font-size: 10px; line-height: 1.5; margin-top: 2px; color: var(--muted, #a08060); }
  .ts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .ts-grid .ts-val { font-size: min(34px, 7.8vw); }
  .ts-note { font-size: 14px; opacity: 0.8; margin-top: 12px; }
  .ts-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .ts-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .ts-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  `;

  function injectCss() {
    if (document.getElementById('ts-style')) return;
    const s = document.createElement('style');
    s.id = 'ts-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const PLAY_ICON = '<svg width="0.8em" height="0.8em" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="vertical-align:-0.05em"><path d="M7 4.8v14.4a1.2 1.2 0 0 0 1.8 1l11.6-7.2a1.2 1.2 0 0 0 0-2L8.8 3.8A1.2 1.2 0 0 0 7 4.8z"/></svg>';

  // ── ART ──
  // Drawn in the arcade's 200 × 200 cartoon box
  const NORMAL = ['#B97038', '#7A451D'], HOT = ['#FF9A4A', '#B9381A'];
  // The front end of the log. o: look, mood, hot, open (how wide the mouth is), tongue (0 to 1), dir
  function snakeHead(c, o) {
    const { ink, eyes, mouth, shine, line, oval } = K.art;
    const dir = o.dir || [0, 1];
    if (o.tongue > 0) {
      const l = 74 + 46 * o.tongue, x = 100 + dir[0] * l, y = 112 + dir[1] * l, px = -dir[1], py = dir[0];
      const d = `M${100 + dir[0] * 50} ${112 + dir[1] * 50} L${x} ${y} M${x} ${y} L${x + dir[0] * 16 + px * 14} ${y + dir[1] * 16 + py * 14} M${x} ${y} L${x + dir[0] * 16 - px * 14} ${y + dir[1] * 16 - py * 14}`;
      line(c, d, K.OUT, 20); line(c, d, '#FF5D62', 9);
    }
    ink(c, 'M100 40 Q172 40 176 112 Q176 184 100 184 Q24 184 24 112 Q28 62 66 48 Q96 38 92 14 Q132 14 126 44 Z', o.hot ? HOT : NORMAL, 14, 184, 12);
    shine(c, 58, 78, 18, 7, 0.4, -0.6);
    eyes(c, 100, 96, 62, 27, 30, { look: o.look, shut: o.shut, dizzy: o.mood === 'dizzy', happy: o.mood === 'glee', lw: 8, skin: o.hot ? HOT[0] : NORMAL[0], tilt: o.hot ? 0.3 : 0 });
    if (o.open > 0.05) { oval(c, 100, 152, 20 + 10 * o.open, 6 + 18 * o.open, K.DARK, 7); oval(c, 100, 160 + 6 * o.open, 12, 7 * o.open, '#E4606A'); }
    else mouth(c, 100, 144, 58, 18, o.mood === 'dizzy' ? 'wobble' : 'grin');
  }
  // Rounds the corners off, so the log bends like a log
  function smooth(pts) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    let a = pts[0];
    for (let i = 1; i < pts.length - 1; i++) {
      const m = pts[i], n = pts[i + 1], b = i === pts.length - 2 ? n : [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2];
      for (let k = 1; k <= 4; k++) {
        const t = k / 4, u = 1 - t;
        out.push([u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]);
      }
      a = b;
    }
    return out;
  }
  // Walks the path from head to tail and returns evenly spaced points
  function sample(pts, gap) {
    const out = [];
    let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      let d = carry;
      while (d <= len) { const t = len ? d / len : 0; out.push([ax + (bx - ax) * t, ay + (by - ay) * t]); d += gap; }
      carry = d - len;
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  const GAP = 0.17;
  // The log itself, painted one coat at a time over every point at once so it has no joins.
  // s = points from head to tail, size = how thick it is at each one, lw = outline
  function paintLog(c, s, size, lw, hot) {
    const coat = (colour, grow, mul, dx, dy) => {
      c.fillStyle = colour;
      c.beginPath();
      for (let i = s.length - 1; i >= 0; i--) {
        const r = size[i] * mul + grow, x = s[i][0] + dx * size[i], y = s[i][1] + dy * size[i];
        c.moveTo(x + r, y); c.arc(x, y, r, 0, K.TAU);
      }
      c.fill();
    };
    coat(K.OUT, lw, 1, 0, 0);
    coat(hot ? '#A8321A' : '#74411B', 0, 1, 0, 0);
    coat(hot ? '#E8602A' : '#9A5A2B', 0, 0.8, -0.08, -0.14);
    coat(hot ? '#FFA85C' : '#BE7B45', 0, 0.42, -0.2, -0.36);
  }
  // The whole snake, sitting up and swaying, for the end screen
  function sitting(c, t, mood) {
    const w = Math.sin(t * 2.4), pts = [[106 + w * 9, 62], [112 + w * 4, 92], [92, 112], [56, 112], [44, 130], [58, 146], [150, 146], [164, 163], [148, 180], [22, 180]];
    const s = sample(smooth(pts), 5), n = s.length;
    paintLog(c, s, s.map((_, i) => 15.5 * Math.min(1, 0.25 + (n - 1 - i) * 0.055) * (1 + 0.07 * Math.sin(i * 0.95))), 6);
    [[70, 112, 0.4], [96, 147, -0.5], [128, 145, 0.8], [104, 181, 0.2]].forEach(([x, y, r]) => {
      c.save(); c.translate(x, y); c.rotate(r); K.art.box(c, -5, -4, 10, 8, 3, ['#FFE98A', '#F0AE12'], 3); c.restore();
    });
    K.at(c, 106 + w * 11, 48, 88, x => snakeHead(x, { mood, open: 0, tongue: (t % 1.9) < 0.35 ? Math.sin((t % 1.9) / 0.35 * Math.PI) : 0 }), { bold: 1.1, rot: w * 0.12 });
  }
  function ubend(c) {
    const { line, box } = K.art, d = 'M56 40 L56 104 Q56 156 100 156 Q144 156 144 104 L144 40';
    line(c, d, K.OUT, 60); line(c, d, '#E08C46', 44); line(c, d, '#FFC58E', 14, 0.9);
    line(c, 'M50 44 L50 104', '#fff', 5, 0.6);
    for (const x of [22, 110]) box(c, x, 22, 68, 26, 8, ['#FFD0A0', '#B8642A'], 8);
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, load, save, art } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="ts">
        <div class="ts-hud">
          <div class="ts-stat"><div class="ts-lbl">Log length</div><div class="ts-val gold" data-len>0 cm</div></div>
          <div class="ts-stat"><div class="ts-lbl">Paid to play</div><div class="ts-val green" data-paid>$0.00</div></div>
          <div class="ts-stat"><div class="ts-lbl">Record</div><div class="ts-val" data-best>0 cm</div></div>
          <div class="ts-pass" data-pass title="U-bend: one free pass through the bowl" hidden>${K.pic(ubend, 24, {}, 'ubend')}</div>
          <button type="button" class="ts-mute" data-mute></button>
        </div>
        <div class="ts-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="ts-hint">Swipe to turn · arrow keys on desktop</div>
        <div class="ts-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      wrap: $('.ts'), stage: $('.ts-stage'), canvas: $('canvas'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      len: $('[data-len]'), paid: $('[data-paid]'), best: $('[data-best]'), mute: $('[data-mute]'), pass: $('[data-pass]'),
    };
    const ctx = el.canvas.getContext('2d');
    sound.prime(['start', 'crunch', 'gulp', 'plop', 'ripper', 'toot', 'splat', 'flush', 'sparkle', 'whoosh', 'glug', 'record', 'slidedown', 'win', 'lose', 'drip']);

    let T = 20, W = 0, H = 0, ox = 0, oy = 0, dpr = 1, bg = null, rim = null, glints = [];
    const fx = K.fx(20);
    const g = {
      state: 'title', body: [], lastTail: null, dir: [1, 0], queue: [], grow: 0, step: 0, acc: 0,
      food: null, bonus: null, bend: null, pass: false, eaten: 0, hot: 0, playSecs: 0, timer: 0, clock: 0,
      corn: [], gulps: [], cause: '', best: load(BEST_KEY, 0), beat: false, nextToot: 0,
    };
    let frame = null, last = 0, alive = true, hud = {};

    // ── LAYOUT ──
    // The canvas is the whole bowl: a porcelain rim round the water. Rim and lip take about 0.45 of a
    // cell on each side.
    const EDGE = 0.45;
    function layout() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // Only reshape the bowl between games, never under a live log
      if (g.state === 'title' || g.state === 'over') {
        const t = r.width / (COLS + EDGE * 2);
        ROWS = Math.max(15, Math.min(30, Math.floor(r.height / t - EDGE * 2)));
      }
      T = Math.max(8, Math.min(r.width / (COLS + EDGE * 2), r.height / (ROWS + EDGE * 2)));
      W = r.width; H = r.height;
      ox = (W - T * COLS) / 2; oy = (H - T * ROWS) / 2;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      el.canvas.width = Math.round(W * dpr); el.canvas.height = Math.round(H * dpr);
      el.canvas.style.width = W + 'px'; el.canvas.style.height = H + 'px';
      fx.unit = T;
      buildBg();
      draw();
    }

    const sheet = () => { const k = document.createElement('canvas'); k.width = el.canvas.width; k.height = el.canvas.height; const c = k.getContext('2d'); c.scale(dpr, dpr); return [k, c]; };
    // A box round the water, grown by n cells
    const bowlPath = (c, n, r) => art.box(c, ox - n * T, oy - n * T, T * COLS + 2 * n * T, T * ROWS + 2 * n * T, r * T);
    function buildBg() {
      let b;
      [bg, b] = sheet();
      const deep = b.createRadialGradient(W / 2, H / 2, T, W / 2, H / 2, Math.hypot(W, H) * 0.56);
      deep.addColorStop(0, '#176C92'); deep.addColorStop(0.6, '#2389B1'); deep.addColorStop(1, '#46B2D3');
      b.fillStyle = deep; b.fillRect(0, 0, W, H);
      b.fillStyle = 'rgba(255,255,255,0.055)';
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if ((r + c) % 2) b.fillRect(ox + c * T, oy + r * T, T, T);
      // Shade under the lip
      b.save();
      b.strokeStyle = 'rgba(6,40,60,0.5)'; b.lineWidth = T * 0.5; bowlPath(b, 0.3, 0.9); b.stroke();
      b.restore();
      // The rim goes on top, so the log slides under it when it uses a U-bend
      let c;
      [rim, c] = sheet();
      const por = c.createLinearGradient(0, 0, 0, H);
      por.addColorStop(0, '#FFFFFF'); por.addColorStop(1, '#C3D4DF');
      c.save();
      c.beginPath(); c.rect(0, 0, W, H); bowlSub(c, 0.13, 0.7); c.clip('evenodd');
      c.fillStyle = por; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(120,150,170,0.45)'; c.lineWidth = T * 0.18; bowlPath(c, 0.2, 0.8); c.stroke();
      c.restore();
      c.strokeStyle = K.OUT; c.lineWidth = T * 0.13; bowlPath(c, 0.13, 0.7); c.stroke();
      art.box(c, T * 0.065, T * 0.065, W - T * 0.13, H - T * 0.13, 19, null, 0); c.lineWidth = T * 0.13; c.stroke();
      glints = Array.from({ length: 16 }, (_, i) => ({ x: ((i * 0.618) % 1) * 0.86 + 0.07, y: ((i * 0.381 + 0.2) % 1) * 0.9 + 0.05, t: i * 0.7, w: 0.5 + (i % 4) * 0.22 }));
    }
    // The same box as part of a path that's already open
    function bowlSub(c, n, r) {
      const x = ox - n * T, y = oy - n * T, w = T * COLS + 2 * n * T, h = T * ROWS + 2 * n * T, k = r * T;
      c.moveTo(x + k, y); c.arcTo(x + w, y, x + w, y + h, k); c.arcTo(x + w, y + h, x, y + h, k); c.arcTo(x, y + h, x, y, k); c.arcTo(x, y, x + w, y, k); c.closePath();
    }

    // ── GAME SETUP ──
    function newGame() {
      sound.init();
      const cy = Math.floor(ROWS / 2) + 2;
      g.body = [[6, cy], [5, cy], [4, cy]];
      g.lastTail = [3, cy];
      g.dir = [1, 0]; g.queue = []; g.grow = 0; g.acc = 0; g.eaten = 0; g.hot = 0;
      g.playSecs = 0; g.corn = []; g.gulps = []; g.bonus = null; g.cause = ''; g.beat = false;
      g.bend = null; g.pass = false; renderPass();
      fx.clear();
      layout();
      g.food = spawn();
      el.screen.hidden = true;
      sound.play('start');
      setState('ready', 1.2, 'SQUEEZE!');
      startLoop();
    }

    function setState(state, time, msg, tone) {
      g.state = state; g.timer = time || 0;
      if (msg) K.ui.flash(el.msg, msg, tone); else el.msg.hidden = true;
    }
    // Words mid-play sit near the top, out of the log's way
    const flash = (msg, tone) => K.ui.flash(el.msg, msg, tone, 1000, '52px');

    const onSnake = (c, r) => g.body.some(([x, y]) => x === c && y === r);
    function spawn(extra) {
      for (let i = 0; i < 400; i++) {
        const c = Math.floor(Math.random() * COLS), r = Math.floor(Math.random() * ROWS);
        if (onSnake(c, r)) continue;
        if (g.food && g.food.x === c && g.food.y === r) continue;
        if (g.bonus && g.bonus.x === c && g.bonus.y === r) continue;
        if (g.bend && g.bend.x === c && g.bend.y === r) continue;
        return { x: c, y: r, born: g.clock, ...(extra || FOODS[Math.floor(Math.random() * FOODS.length)]) };
      }
      return null;
    }

    // Faster as the log gets longer, and much faster on a chilli
    function stepTime() {
      const t = Math.max(0.07, 0.17 - g.body.length * 0.0022);
      return g.hot > 0 ? t * 0.62 : t;
    }
    // Middle of a cell on the canvas
    const px = c => ox + (c + 0.5) * T, py = r => oy + (r + 0.5) * T;

    // ── UPDATE ──
    function move() {
      // Up to two queued turns so quick swipes (up then left) both land
      while (g.queue.length) {
        const d = g.queue.shift();
        if (d[0] === -g.dir[0] && d[1] === -g.dir[1]) continue;
        if (d[0] === g.dir[0] && d[1] === g.dir[1]) continue;
        g.dir = d; break;
      }
      const [hx, hy] = g.body[0];
      let nx = hx + g.dir[0], ny = hy + g.dir[1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) {
        if (!g.pass) return die('bowl');
        // A U-bend lets you through the bowl once: out one side, in the other
        nx = (nx + COLS) % COLS; ny = (ny + ROWS) % ROWS;
        g.pass = false; renderPass();
        sound.play('whoosh'); sound.play('glug', { delay: 0.08 }); buzz([20, 20, 40]);
        fx.burst('drop', px(hx) + g.dir[0] * T * 0.5, py(hy) + g.dir[1] * T * 0.5, 12, { col: '#BCEBFF', speed: 9, size: 0.16, dir: Math.atan2(-g.dir[1], -g.dir[0]), arc: 2 });
        fx.burst('drop', px(nx), py(ny), 12, { col: '#BCEBFF', speed: 9, size: 0.16, dir: Math.atan2(g.dir[1], g.dir[0]), arc: 2 });
        flash('U-BEND!');
      }
      // Moving into the tail's cell is fine unless it's about to grow
      const hitsSelf = g.body.some(([x, y], i) => x === nx && y === ny && (i < g.body.length - 1 || g.grow > 0));
      if (hitsSelf) return die('self');

      g.body.unshift([nx, ny]);
      if (g.grow > 0) { g.grow--; g.lastTail = null; K.ui.bump(el.len); }
      else g.lastTail = g.body.pop();

      for (const k of g.corn) if (k.at < k.rest) k.at = Math.min(k.rest, k.at + 0.5);

      if (g.food && nx === g.food.x && ny === g.food.y) eat(g.food, false);
      if (g.bonus && nx === g.bonus.x && ny === g.bonus.y) eat(g.bonus, true);
      if (g.bend && nx === g.bend.x && ny === g.bend.y) {
        g.bend = null; g.pass = true; renderPass();
        sound.play('sparkle'); buzz([15, 15, 15]);
        fx.burst('star', px(nx), py(ny), 10, { col: '#7FD3F5', size: 0.2, speed: 7, grav: 6 });
        flash('ONE FREE PASS!');
      }
    }

    function eat(f, bonus) {
      g.eaten++;
      buzz(15);
      const x = px(f.x), y = py(f.y);
      g.gulps.push(0);
      fx.ring(x, y, 1.7, 'rgba(255,255,255,0.8)', 0.5);
      if (bonus) {
        g.grow += 2; g.hot = 4.5; g.bonus = null; g.nextToot = 0.5;
        sound.play('crunch'); sound.play('ripper', { delay: 0.06 }); buzz([30, 30, 60]);
        fx.burst('spark', x, y, 18, { col: '#FFB347', size: 0.2, speed: 13, grav: 0, life: 0.5 });
        fx.kick(6);
        flash('RING OF FIRE!', 'bad');
      } else {
        g.grow += 1;
        sound.play('crunch'); sound.play('gulp', { delay: 0.07, rate: Math.max(0.6, 1.15 - g.body.length * 0.01) });
        fx.burst('bit', x, y, 9, { cols: f.bits, size: 0.13, speed: 7, up: 2, life: 0.6 });
        fx.say('+' + CM_PER_SEG + ' cm', x, y - T * 0.7, { size: 0.8, life: 0.7 });
        if (f.corn && g.corn.length < 40) {
          g.corn.push({ at: 1, rest: 2 + Math.random() * (g.body.length + 1), side: Math.random() * 1.2 - 0.6 });
        }
        g.food = spawn();
        if (!g.bonus && g.eaten % 6 === 0) g.bonus = spawn({ art: 'chilli', life: 7 });
        // Rare: about 1 bite in 10 once you're going, and only one pass at a time
        else if (!g.bend && !g.pass && g.eaten >= 4 && Math.random() < 0.1) g.bend = spawn({ life: 6 });
      }
      // Milestones: every metre, and the moment you pass your record
      const len = g.body.length + g.grow;
      if (!g.beat && g.best > 5 && len > g.best) { g.beat = true; cheer('NEW RECORD!'); }
      else if (len % 25 === 0 || (bonus && len % 25 === 1)) cheer(Math.floor(len / 25) + (len < 50 ? ' METRE!' : ' METRES!'));
    }
    function cheer(text) {
      sound.play('record', { delay: 0.1 });
      flash(text, 'good');
      const [x, y] = g.body[0];
      fx.burst('conf', px(x), py(y), 26, { speed: 15, size: 0.2, life: 1.3, grav: 11, cols: K.PARTY });
    }

    function die(cause) {
      g.cause = cause;
      const [x, y] = g.body[0];
      sound.play('splat'); sound.play('slidedown', { delay: 0.12, vol: 0.8 }); sound.play('flush', { delay: 0.45 }); buzz(200);
      fx.freeze(0.1); fx.kick(14);
      fx.burst('blob', px(x) + g.dir[0] * T * 0.5, py(y) + g.dir[1] * T * 0.5, 20, { speed: 14, size: 0.2, life: 0.9 });
      g.hot = 0;
      setState('dying', 1.7);
      K.ui.flash(el.msg, cause === 'bowl' ? 'SPLAT!' : 'ATE YOURSELF!', 'bad', 0, '20%');
    }

    function update(dt) {
      g.clock += dt;
      if (g.state === 'ready' || g.state === 'dying') g.playSecs += dt;
      for (let i = 0; i < g.gulps.length; i++) g.gulps[i] += dt * 13;
      g.gulps = g.gulps.filter(d => d < g.body.length + 1);
      if (g.state === 'ready') { if ((g.timer -= dt) <= 0) setState('play'); return; }
      if (g.state === 'dying') { if ((g.timer -= dt) <= 0) gameOver(); return; }
      if (g.state !== 'play') return;
      g.playSecs += dt;

      const t = g.body[g.body.length - 1];
      if (g.hot > 0) {
        g.hot -= dt;
        if ((g.nextToot -= dt) <= 0) { g.nextToot = 0.35 + Math.random() * 0.5; sound.play('toot', { rate: 0.8 + Math.random() * 0.5 }); }
        if (Math.random() < dt * 16) fx.burst('puff', px(t[0]), py(t[1]), 1, { cols: ['#FFB347', '#FF7A3C', '#B7D45C'], size: 0.26, speed: 2, spread: 0.3, grav: -3, life: 0.9 });
      } else if (Math.random() < dt * 1.2) {
        // A long log lets the odd bubble go
        fx.burst('bubble', px(t[0]), py(t[1]), 1, { size: 0.16, speed: 1, grav: -3, life: 1.2 });
      }
      if (g.bonus && (g.bonus.life -= dt) <= 0) g.bonus = null;
      if (g.bend && (g.bend.life -= dt) <= 0) g.bend = null;

      g.acc += dt;
      let st = stepTime();
      while (g.acc >= st && g.state === 'play') { g.acc -= st; move(); st = stepTime(); }
    }

    // ── DRAW ──
    // The log is drawn one step behind the game and slid forward, so it moves
    // smoothly even though the game moves a whole cell at a time.
    function bodyPoints(f) {
      const b = unwrap(g.body), pts = [];
      if (b.length < 2) return b.map(([x, y]) => [x + 0.5, y + 0.5]);
      const tail = g.lastTail && near(g.lastTail, b[b.length - 1]);
      const mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t + 0.5, a[1] + (c[1] - a[1]) * t + 0.5];
      pts.push(mix(b[1], b[0], f));
      for (let i = 1; i < b.length; i++) pts.push([b[i][0] + 0.5, b[i][1] + 0.5]);
      if (tail) pts[pts.length - 1] = mix(tail, b[b.length - 1], f);
      return pts;
    }

    // Cells that crossed the edge are shifted so the log is one unbroken path
    // (it may hang off the bowl; draw() repeats it on the other side)
    function near([x, y], [rx, ry]) {
      const dx = x - rx, dy = y - ry;
      return [x - Math.round(dx / COLS) * COLS, y - Math.round(dy / ROWS) * ROWS];
    }
    function unwrap(b) {
      const out = b.length ? [b[0]] : [];
      for (let i = 1; i < b.length; i++) out.push(near(b[i], out[i - 1]));
      return out;
    }

    function drawLog(pts, main) {
      const s = sample(smooth(pts), GAP), n = s.length;
      // Thicker as it grows, tapered tail, a lumpy wobble along its length, and a bulge where dinner is
      const girth = T * Math.min(0.5, 0.33 + g.body.length * 0.004), hot = g.hot > 0;
      const size = s.map((_, i) => {
        const taper = Math.min(1, 0.3 + (n - 1 - i) * GAP * 0.62), d = i * GAP;
        let bulge = 0;
        for (const at of g.gulps) bulge = Math.max(bulge, Math.exp(-((d - at) * (d - at)) / 0.35));
        return girth * taper * (1 + 0.085 * Math.sin(i * 0.95) + 0.42 * bulge);
      });
      for (const q of s) { q[0] *= T; q[1] *= T; }
      // Its shadow on the bottom of the bowl
      ctx.fillStyle = 'rgba(5,40,62,0.28)';
      ctx.beginPath();
      s.forEach(([x, y], i) => { const r = size[i] + T * 0.05; ctx.moveTo(x + T * 0.06 + r, y + T * 0.2); ctx.arc(x + T * 0.06, y + T * 0.2, r, 0, K.TAU); });
      ctx.fill();
      paintLog(ctx, s, size, T * 0.095, hot);

      // Corn: it always comes out the other end
      for (const k of g.corn) {
        const i = Math.min(pts.length - 1, Math.floor(k.at)), a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
        const t = k.at - Math.floor(k.at);
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        const nx = -(b[1] - a[1]), ny = b[0] - a[0];
        ctx.save();
        ctx.translate((x + nx * k.side * 0.35) * T, (y + ny * k.side * 0.35) * T);
        ctx.rotate(k.side * 2);
        art.box(ctx, -T * 0.11, -T * 0.09, T * 0.22, T * 0.18, T * 0.07, ['#FFE98A', '#F0AE12'], T * 0.045);
        ctx.restore();
      }

      // The front end: googly eyes on whatever it's about to eat
      const [hx, hy] = pts[0], x = hx * T, y = hy * T, dying = g.state === 'dying';
      if (g.pass && !dying) {
        // Holding a U-bend: a blue swirl spins round the head
        ctx.strokeStyle = '#BDEEFF'; ctx.lineWidth = Math.max(2, T * 0.1); ctx.lineCap = 'round';
        const a = still ? 0 : g.clock * 5;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(x, y, girth + T * 0.42, a + k * 2.09, a + k * 2.09 + 1.2); ctx.stroke(); }
      }
      let look = g.dir, open = 0;
      const prey = [g.food, g.bonus, g.bend].filter(Boolean).map(f => [f, Math.hypot(f.x + 0.5 - hx, f.y + 0.5 - hy)]).sort((a, b) => a[1] - b[1])[0];
      if (prey && prey[1] < 5) {
        const d = Math.max(0.5, prey[1]);
        look = [(prey[0].x + 0.5 - hx) / d, (prey[0].y + 0.5 - hy) / d];
        if (prey[1] < 2.2) open = Math.min(1, (2.2 - prey[1]) / 1.2);
      }
      const lick = (g.clock % 2.3) < 0.32 && !open && !dying ? Math.sin((g.clock % 2.3) / 0.32 * Math.PI) : 0;
      const pulse = still ? 0 : Math.sin(g.clock * 8) * 0.03;
      K.at(ctx, x, y - T * 0.08, girth * 3.5, c => snakeHead(c, { dir: g.dir, look, open, tongue: still ? 0 : lick, hot, mood: dying ? 'dizzy' : 'happy', shut: still || dying ? 0 : art.blink(g.clock, 1) }),
        { bold: 1.25, sx: 1 + pulse + (dying && g.cause === 'bowl' ? 0.2 * Math.abs(g.dir[1]) - 0.2 * Math.abs(g.dir[0]) : 0), sy: 1 - pulse + (dying && g.cause === 'bowl' ? 0.2 * Math.abs(g.dir[0]) - 0.2 * Math.abs(g.dir[1]) : 0) });

      // Long logs attract flies
      if (!main) return;
      const flies = Math.min(4, Math.floor(g.body.length / 12));
      for (let i = 0; i < flies; i++) {
        const tp = pts[Math.min(pts.length - 1, Math.floor(pts.length * (0.5 + i * 0.15)))];
        const a = g.clock * (2.2 + i * 0.4) + i * 2;
        const fx1 = (tp[0] + Math.cos(a) * 0.95) * T, fy1 = (tp[1] + Math.sin(a * 1.3) * 0.75) * T;
        K.at(ctx, fx1, fy1, T * 0.95, c => art.fly(c, { flap: still ? 0 : Math.sin(g.clock * 60 + i), look: [Math.cos(a), 0.5] }), { bold: 1.7, rot: Math.sin(a) * 0.3 });
      }
    }

    // Something floating in the water, waiting to be eaten
    function drawFloat(f, size, pic, glow) {
      const age = g.clock - f.born, t = g.clock + f.x;
      if (f.life && f.life < 2 && !still && Math.floor(g.clock * 8) % 2 === 0) return;
      const pop = still ? 1 : K.ease.back(Math.min(1, age * 3.5)), bob = still ? 0 : Math.sin(t * 3) * T * 0.07;
      // Nudged off the rim so you can always see all of it
      const x = K.clamp(px(f.x), ox + T * 0.64, ox + T * (COLS - 0.64)), y = K.clamp(py(f.y), oy + T * 0.64, oy + T * (ROWS - 0.64));
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = T * 0.06;
      ctx.beginPath(); ctx.ellipse(x, y + T * 0.42, T * (0.62 + (still ? 0 : 0.06 * Math.sin(t * 3))), T * 0.2, 0, 0, K.TAU); ctx.stroke();
      if (glow) {
        // Rays turning slowly behind the special ones
        ctx.translate(x, y); ctx.rotate(still ? 0 : t * 1.1);
        ctx.fillStyle = glow; ctx.globalAlpha = 0.6 * pop;
        const l = T * (1.12 + (still ? 0 : 0.1 * Math.sin(t * 7)));
        ctx.beginPath();
        for (let k = 0; k < 9; k++) { const a = k * K.TAU / 9; ctx.moveTo(0, 0); ctx.arc(0, 0, l, a, a + 0.34); ctx.closePath(); }
        ctx.fill();
      }
      ctx.restore();
      K.at(ctx, x, y + bob, T * size * pop, pic, { bold: 1.35, rot: still ? 0 : Math.sin(t * 2.1) * 0.12 });
    }

    function draw() {
      if (!bg) return;
      const t = g.clock;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bg, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      // Light on the water
      ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = T * 0.08;
      for (const q of glints) {
        const p = still ? 0.5 : (t * 0.28 + q.t) % 1;
        ctx.globalAlpha = 0.22 * Math.sin(p * Math.PI);
        const x = q.x * W + (still ? 0 : Math.sin(t * 0.7 + q.t) * T * 0.5), y = q.y * H;
        ctx.beginPath(); ctx.moveTo(x - q.w * T, y); ctx.quadraticCurveTo(x - q.w * T * 0.5, y - T * 0.2, x, y); ctx.quadraticCurveTo(x + q.w * T * 0.5, y + T * 0.2, x + q.w * T, y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (g.body.length) {
        // Dead: the whole lot goes round and down the hole
        const gone = g.state === 'dying' && !still ? K.clamp((1.7 - g.timer - 0.55) / 1.1, 0, 1) : 0;
        if (gone > 0) {
          ctx.save();
          ctx.translate(W / 2, H / 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = T * 0.2;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            for (let a = 0; a < 5; a += 0.25) { const r = T * (0.6 + a * 1.5) * Math.min(1, gone * 3), q = a + k * K.TAU / 4 - gone * 16; ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
            ctx.stroke();
          }
          ctx.fillStyle = '#0B2F42'; ctx.beginPath(); ctx.arc(0, 0, T * 1.2 * Math.min(1, gone * 3), 0, K.TAU); ctx.fill();
          ctx.rotate(-gone * gone * 9); ctx.scale(1 - gone, 1 - gone); ctx.translate(-W / 2, -H / 2);
        }
        if (g.food) drawFloat(g.food, 1.42, c => art[g.food.art](c, { mood: closeTo(g.food) ? 'scared' : 'smile' }));
        if (g.bonus) drawFloat(g.bonus, 1.6, c => art.chilli(c, { mood: 'angry' }), '#FFD27A');
        if (g.bend) drawFloat(g.bend, 1.4, ubend, '#C9F3FF');
        const f = g.state === 'play' ? Math.min(1, g.acc / stepTime()) : 1;
        const pts = bodyPoints(f);
        // Going through a U-bend it's on both sides of the bowl at once, so draw a copy for each
        const split = g.body.some(([x, y], i) => i && Math.abs(x - g.body[i - 1][0]) + Math.abs(y - g.body[i - 1][1]) > 1)
          || (g.lastTail && near(g.lastTail, g.body[g.body.length - 1]).join() !== g.lastTail.join());
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        for (const my of [0, -1, 1]) for (const mx of [0, -1, 1]) {
          const sx = mx * COLS, sy = my * ROWS;
          if ((mx || my) && !split) continue;
          if (x1 + sx < -1 || x0 + sx > COLS + 1 || y1 + sy < -1 || y0 + sy > ROWS + 1) continue;
          ctx.save(); ctx.translate(ox + sx * T, oy + sy * T);
          drawLog(pts, !mx && !my);
          ctx.restore();
        }
        if (gone > 0) ctx.restore();
      }
      fx.draw(ctx);
      ctx.restore();
      ctx.drawImage(rim, 0, 0, W, H);
      // The rim lights up: orange on a chilli, blue when it'll let you through
      if (g.hot > 0 || g.pass) {
        ctx.save();
        ctx.globalAlpha = still ? 0.8 : 0.6 + 0.3 * Math.sin(t * 9);
        bowlPath(ctx, 0.27, 0.8);
        ctx.strokeStyle = g.hot > 0 ? '#FF8A3C' : '#7FD3F5'; ctx.lineWidth = T * 0.2;
        if (g.hot <= 0) { ctx.setLineDash([T * 0.6, T * 0.4]); ctx.lineDashOffset = still ? 0 : -t * T * 2; }
        ctx.stroke();
        ctx.restore();
      }
    }
    const closeTo = f => { const [x, y] = g.body[0]; return Math.abs(x - f.x) + Math.abs(y - f.y) < 4; };

    const cm = segs => (segs * CM_PER_SEG).toLocaleString('en-US') + ' cm';
    function renderHud() {
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      const len = g.body.length ? cm(g.body.length) : '0 cm';
      const best = cm(g.best);
      if (hud.len !== len) el.len.textContent = hud.len = len;
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
      if (hud.best !== best) el.best.textContent = hud.best = best;
    }

    function renderPass() { el.pass.hidden = !g.pass; }

    // ── LOOP ──
    function tick(now) {
      frame = null;
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      update(fx.step(dt));
      draw();
      renderHud();
      if (g.state !== 'over' && g.state !== 'title') frame = requestAnimationFrame(tick);
    }
    function startLoop() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    // ── SCREENS ──
    function titleScreen() {
      g.state = 'title';
      const row = (pic, name, text) => `<div class="ts-row">${pic}<div><b>${name}</b><span>${text}</span></div></div>`;
      K.ui.show(el.screen, `
        <div class="ts-hero"><img class="game-hero-art gik-idle" src="icons/games/turd-snake.svg" alt="" width="112" height="112"></div>
        <div class="ts-title gik-title">Turd Snake</div>
        <div class="ts-sub">Eat. Grow. Don't touch the bowl.</div>
        <div class="ts-box ts-grid">
          <div><div class="ts-lbl">Longest log</div><div class="ts-val gold">${cm(g.best)}</div></div>
          <div><div class="ts-lbl">Gets faster</div><div class="ts-val">As you grow</div></div>
        </div>
        <div class="ts-box">
          <div class="ts-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="ts-instr-text">Swipe to turn. Eat everything to grow your log.</div>
          ${row(K.pic('corn', 40), 'Corn &amp; mates', `+${CM_PER_SEG} cm each. Corn stays in, obviously.`)}
          ${row(K.pic('chilli', 40, { mood: 'angry' }), 'Chilli', `+${CM_PER_SEG * 2} cm and ring of fire speed`)}
          ${row(K.pic('fly', 40), 'Flies', 'harmless. They just like you.')}
          ${row(K.pic('toilet', 40), 'The bowl', "hit the edge or bite your own tail and it's over")}
          ${row(K.pic(ubend, 40, {}, 'ubend'), 'U-bend', 'rare. One free pass through the bowl: out one side, in the other')}
        </div>
        <button type="button" class="ts-btn" data-go>${PLAY_ICON} Start squeezing</button>`);
      el.screen.querySelector('[data-go]').onclick = newGame;
    }

    function gameOver() {
      g.state = 'over';
      el.msg.hidden = true;
      const len = g.body.length;
      const record = len > g.best;
      if (record) { g.best = len; save(BEST_KEY, len); }
      sound.play(record ? 'win' : 'lose');
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      const verdict = len >= 40 ? 'An absolute unit. Call a plumber.'
        : len >= 20 ? 'That one\'s going to need two flushes.'
        : len >= 10 ? 'Respectable. Fibre is working.'
        : 'More of a nugget, really.';
      K.ui.show(el.screen, `
        <div class="ts-hero" data-hero></div>
        <div class="ts-title gik-title amber">Flushed!</div>
        <div class="ts-sub">${g.cause === 'bowl' ? 'You hit the bowl' : 'You ate your own tail. Gross.'}</div>
        <div class="ts-box">
          <div class="ts-grid">
            <div><div class="ts-lbl">Log length</div><div class="ts-val gold">${cm(len)}</div></div>
            <div><div class="ts-lbl">Corn inside</div><div class="ts-val">${g.corn.length} ${K.pic('corn', 28, { plain: true })}</div></div>
            <div><div class="ts-lbl">Paid to play</div><div class="ts-val green">${paid}</div></div>
            <div><div class="ts-lbl">New record?</div><div class="ts-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + cm(g.best)}</div></div>
          </div>
          <div class="ts-note">${verdict}</div>
        </div>
        <button type="button" class="ts-btn" data-go>${PLAY_ICON} Squeeze another</button>
        <button type="button" class="ts-link" data-exit><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/></svg>Back to the bog timer</button>`);
      // Seeing stars, or still very pleased with itself
      K.ui.hero(el.screen.querySelector('[data-hero]'), 128, (c, t) => {
        sitting(c, t, record ? 'glee' : 'dizzy');
        for (let i = 0; i < 3; i++) {
          const a = t * 2.6 + i * K.TAU / 3;
          K.at(c, 106 + Math.cos(a) * 58, 22 + Math.sin(a) * 13, 30, x => art.star(x), { bold: 1.4, rot: a });
        }
      });
      if (record) K.ui.party(el.wrap);
      el.screen.querySelector('[data-go]').onclick = newGame;
      el.screen.querySelector('[data-exit]').onclick = () => opts.onExit && opts.onExit();
    }

    // ── INPUT ──
    function turn(d) { if (g.queue.length < 2) g.queue.push(d); }
    const KEYS = { ArrowUp: 0, KeyW: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowRight: 3, KeyD: 3 };
    function onKey(e) {
      if (e.code in KEYS) { e.preventDefault(); turn(DIRS[KEYS[e.code]]); }
      else if (e.key === 'Escape' && opts.onExit) opts.onExit();
    }
    let sx = 0, sy = 0, touching = false;
    function onTouchStart(e) {
      if (e.target.closest('button, .ts-screen')) return;
      sound.init();
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY; touching = true;
    }
    function onTouchMove(e) {
      if (!touching) return;
      e.preventDefault();
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS[3] : DIRS[1]) : (dy > 0 ? DIRS[2] : DIRS[0]));
      sx = t.clientX; sy = t.clientY; // keep sliding a finger to keep steering
    }
    function onTouchEnd() { touching = false; }
    // Phone locked or app switched mid-run: stop, then wait for a tap so nobody comes back to a lost life
    function onVisible() {
      if (!(g.state !== 'over' && g.state !== 'title')) return;
      if (document.visibilityState === 'hidden') { if (frame) cancelAnimationFrame(frame); frame = null; return; }
      if (window.GIPause) window.GIPause(root, () => { if (alive) startLoop(); }); else startLoop();
    }

    window.addEventListener('keydown', onKey);
    el.wrap.addEventListener('touchstart', onTouchStart, { passive: true });
    el.wrap.addEventListener('touchmove', onTouchMove, { passive: false });
    el.wrap.addEventListener('touchend', onTouchEnd);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    K.ui.mute(el.mute);
    renderHud();
    titleScreen();
    layout();

    return {
      state: g,
      destroy() {
        alive = false;
        sound.rest();
        if (frame) cancelAnimationFrame(frame);
        clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, start: newGame, spawn, die, gameOver, renderPass, rows: () => ROWS },
    };
  }

  // app.js loads the kit first. An app left open since before there was a kit won't have it, so
  // fetch it here instead of falling over.
  function mount(root, opts) {
    if (window.GIKit && window.GIKit.v >= NEED) { K = window.GIKit; return play(root, opts); }
    let game = null, gone = false;
    const s = document.createElement('script');
    s.src = 'games/kit.js?v=' + NEED;
    s.onload = () => { K = window.GIKit; if (!gone) game = play(root, opts); };
    document.head.appendChild(s);
    return { destroy() { gone = true; if (game) game.destroy(); } };
  }

  window.TurdSnake = { mount };
})();
