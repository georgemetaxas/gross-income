// ══ TURD INVADERS ══
// The old arcade shooter, but the fleet coming down is poo and you're the
// toilet. Fire squares of dunny paper, hide behind the toilet roll stacks,
// and don't let them reach the floor. Loaded only when someone opens it.
//
// window.TurdInvaders.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K; // games/kit.js: sounds, cartoon art, effects

  // Everything runs in a world 300 wide, scaled to fit the screen. Its height
  // follows the screen's shape (450 to 640) and is set when a level starts.
  const W = 300;
  let H = 450, PLAYER_Y = 420, SHIELD_Y = 350, FLOOR = 406;
  const SZ = 22;               // invader size
  const GAP_X = 30, GAP_Y = 28; // formation spacing
  const PLAYER_W = 30, PLAYER_H = 24;
  const CELL = 4, SHIELD_COLS = 10, SHIELD_ROWS = 6;
  function setHeight(h) {
    H = h;
    PLAYER_Y = H - 30;
    SHIELD_Y = H - 100;
    FLOOR = PLAYER_Y - 14; // invaders touching this line = overflow
  }
  const INVADERS = [
    { name: 'Soft serve', pts: 10, desc: 'the classic', goo: '#A0652F', arm: '#8A4F22', mood: 'cheeky' },
    { name: 'Corn cob', pts: 20, desc: 'never digested', goo: '#F5C842', arm: '#4FAE66', mood: 'happy' },
    { name: 'Vindaloo', pts: 30, desc: 'last night\'s mistake', goo: '#F0603C', arm: '#D8442F', mood: 'angry' },
    { name: 'Rock hard', pts: 40, hp: 2, desc: 'takes two wipes', goo: '#A99C92', arm: '#7D7068', mood: 'angry' },
  ];
  // Add a level by adding a line. rows = formation from the top down (index into INVADERS),
  // step = seconds between marches at the start, fire = average seconds between drips,
  // drips = most drips falling at once, dripV = drip speed, shields = toilet roll stacks,
  // sky = [top, middle, horizon].
  const LEVELS = [
    { name: 'Number Ones', sub: '3 rows · slow and steady', rows: [2, 1, 0], cols: 6, step: 0.7, fire: 1.5, drips: 2, dripV: 105, shields: 4, sky: ['#140D3A', '#33206E', '#8A4A8E'] },
    { name: 'Curry Night', sub: '4 rows · they fire back more', rows: [2, 1, 0, 0], cols: 7, step: 0.6, fire: 1.15, drips: 3, dripV: 125, shields: 4, sky: ['#2A0B22', '#6B1F3A', '#D9683C'] },
    { name: 'Code Brown', sub: '5 rows · rock hard ones up top', rows: [3, 2, 1, 1, 0], cols: 7, step: 0.52, fire: 0.9, drips: 4, dripV: 145, shields: 3, sky: ['#06202B', '#0F4A55', '#3E9C86'] },
    { name: 'Total Blockage', sub: '5 rows · 8 wide · fast', rows: [3, 3, 2, 1, 0], cols: 8, step: 0.45, fire: 0.7, drips: 5, dripV: 165, shields: 3, sky: ['#0A0A1C', '#2A1B4A', '#6E2E5C'] },
  ];
  const LIVES = 3;
  const UFO_PTS = [50, 100, 150, 300];
  const PROGRESS_KEY = 'gi.turdinvaders.v1';
  // Branch previews and localhost open every level for testing
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  const CSS = `
  .ti { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .ti-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .ti-stat { flex: 1; min-width: 0; }
  .ti-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; white-space: nowrap; }
  .ti-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; white-space: nowrap; transform-origin: 0 60%; }
  .ti-val.green { color: var(--green, #4caf6e); }
  .ti-lives { display: flex; gap: 1px; height: 25px; align-items: center; margin-left: -3px; }
  .ti-lives img { transition: transform 0.3s, opacity 0.3s; }
  .ti-lives img.gone { opacity: 0.22; filter: grayscale(1); transform: scale(0.8) rotate(-14deg); }
  .ti-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px; padding: 0; cursor: pointer; flex-shrink: 0; }
  .ti-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; display: flex; align-items: flex-start; justify-content: center; }
  .ti-stage canvas { display: block; touch-action: none; border-radius: 20px; }
  .ti-hint { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 2px; text-transform: uppercase;
    color: var(--muted, #a08060); text-align: center; padding: 8px 0 0; }
  .ti-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    overscroll-behavior: contain; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .ti-screen > :first-child { margin-top: auto; }
  .ti-screen > :last-child { margin-bottom: auto; }
  .ti-screen[hidden] { display: none; }
  .ti-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.45)); }
  .ti-title { font-family: 'Bebas Neue', sans-serif; font-size: min(64px, 15.9vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .ti-title.amber { color: #ff9440; }
  .ti-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .ti-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 10px; }
  .ti-box { width: 100%; box-sizing: border-box; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .ti-pieces { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 10px; }
  .ti-piece { display: flex; align-items: center; gap: 7px; min-width: 0; }
  .ti-piece img { flex-shrink: 0; }
  .ti-piece b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 0.7px; line-height: 1.1; }
  .ti-piece span { font-family: 'DM Mono', monospace; font-size: 9.5px; color: var(--muted, #a08060); line-height: 1.3; display: block; }
  .ti-levels { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 4px; }
  .ti-level { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; cursor: pointer;
    background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.45); border-radius: 16px; padding: 10px 14px; color: inherit; }
  .ti-level:disabled { opacity: 0.5; cursor: default; border-color: rgba(224,123,0,0.25); }
  .ti-level-n { font-family: 'Bebas Neue', sans-serif; font-size: 34px; color: var(--gold, #f5c842); width: 26px; text-align: center; }
  .ti-level-t { flex: 1; min-width: 0; }
  .ti-level-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .ti-level-t span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .ti-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .ti-play.locked { background: none; border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .ti-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .ti-grid .ti-val { font-size: min(32px, 7.6vw); }
  .ti-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .ti-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 18px; padding: 10px; font-size: 21px; }
  .ti-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 12px; cursor: pointer; }
  .ti-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  @media (max-width: 359px) {
    .ti-hud { gap: 6px; padding: 8px 10px; }
    .ti-val { font-size: 21px; }
    .ti-level { gap: 8px; padding: 10px; }
    .ti-play { min-width: 56px; padding: 8px; font-size: 16px; letter-spacing: 1px; }
  }
  @media (prefers-reduced-motion: reduce) { .ti-lives img { transition: none; } }
  `;

  function injectCss() {
    if (document.getElementById('ti-style')) return;
    const s = document.createElement('style');
    s.id = 'ti-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── ART ── (each fills a 200 × 200 box)
  const STONE = ['#C9BDB2', '#6F635B'];
  // One of the fleet. o.frame 1 squashes it and swaps the arms, for the march.
  function invader(c, k, o) {
    const T = INVADERS[k], f = o.frame ? 1 : 0, { ink, line, oval } = K.art;
    for (const d of [-1, 1]) {
      const hand = [100 + d * 84, f ? 160 : 92], arm = `M${100 + d * 48} 138 Q${100 + d * 78} ${f ? 166 : 136} ${hand[0]} ${hand[1]}`;
      line(c, arm, K.OUT, 25); line(c, arm, T.arm, 13);
      oval(c, hand[0], hand[1], 12, 12, T.arm, 7);
    }
    c.save();
    if (f) { c.translate(100, 186); c.scale(1.07, 0.92); c.translate(-100, -186); }
    if (k === 0) K.art.poo(c, o);
    else if (k === 1) K.art.corn(c, o);
    else if (k === 2) {
      const wave = (x, s) => `M${x} 52 Q${x + 12 * s} 38 ${x} 26 Q${x - 11 * s} 12 ${x + 4 * s} 0`;
      for (const [x, s] of [[62, f ? -1 : 1], [146, f ? 1 : -1]]) { line(c, wave(x, s), K.OUT, 19); line(c, wave(x, s), '#FFD34F', 9); }
      K.art.poo(c, Object.assign({ tone: ['#FF9A5C', '#C42F22'] }, o));
      [[52, 164], [92, 172], [146, 160], [66, 128], [138, 128]].forEach(([x, y]) => oval(c, x, y, 5, 4, '#FFD34F'));
    } else {
      K.art.poo(c, Object.assign({ tone: STONE }, o));
      line(c, 'M46 162 L64 170 M134 158 L152 166 M126 96 L136 104', K.OUT, 5, 0.55);
      if (o.cracked) { ink(c, 'M112 34 L98 62 L118 78 L92 102 L108 112 L86 146 L104 154 L94 182 L112 150 L98 142 L122 110 L106 100 L132 76 L112 60 Z', '#2B211B', 0, 1, 3); }
    }
    c.restore();
  }

  // Golden poo in a flying saucer: the bonus ship
  function saucer(c, t) {
    const { ink, oval, shine } = K.art;
    c.save(); c.globalAlpha *= 0.4 + 0.12 * Math.sin(t * 9);
    ink(c, 'M66 128 L134 128 L166 200 L34 200 Z', ['#C9F77E', 'rgba(150,230,90,0)'], 128, 200, 0);
    c.restore();
    c.save(); c.translate(56, 12); c.scale(0.44, 0.44); K.art.poo(c, { tone: 'gold', mood: 'glee', sway: Math.sin(t * 5) * 3 }); c.restore();
    c.save(); c.globalAlpha *= 0.42; oval(c, 100, 66, 54, 56, ['#E8FBFF', '#7FD3F0']); c.restore();
    c.beginPath(); c.ellipse(100, 66, 54, 56, 0, Math.PI * 0.98, K.TAU + 0.06); c.strokeStyle = K.OUT; c.lineWidth = 7; c.stroke();
    shine(c, 72, 38, 9, 17, 0.75, 0.5);
    ink(c, 'M56 122 Q100 156 144 122 Z', ['#C98412', '#7E4A08'], 118, 142);
    oval(c, 100, 104, 90, 27, ['#FFE98A', '#DB8A0C'], 7);
    shine(c, 58, 92, 26, 5, 0.8, -0.14);
    for (let i = -2; i <= 2; i++) oval(c, 100 + i * 34, 108 - Math.abs(i) * 4, 8, 7, Math.floor(t * 7 + i + 5) % 3 ? '#7FE3F5' : '#FF6B5A', 4);
  }

  // A square of dunny paper, on its way up
  function wipe(c) {
    K.art.ink(c, 'M44 30 Q74 16 100 28 Q128 40 158 26 L164 168 Q134 184 104 172 Q74 160 42 176 Z', ['#FFFFFF', '#E2D6C0'], 20, 180, 11);
    K.art.line(c, 'M44 100 Q74 86 102 98 Q130 110 162 96', '#B9A888', 7, 0.9);
  }
  // What they drop on you, in the colour of whoever dropped it
  function drip(c, k) {
    const tone = [K.TONES.poo, K.TONES.corn, ['#FF9A5C', '#C42F22'], STONE][k];
    K.art.ink(c, 'M100 10 Q152 88 152 126 Q152 182 100 184 Q48 182 48 126 Q48 88 100 10 Z', tone, 10, 184, 14);
    K.art.shine(c, 76, 128, 12, 22, 0.55, 0.3);
  }

  // Toilet roll stack: a blocky barricade the drips and wipes chew through
  function shieldMask() {
    const m = [];
    for (let r = 0; r < SHIELD_ROWS; r++) {
      m.push([]);
      for (let c = 0; c < SHIELD_COLS; c++) {
        const corner = r === 0 && (c === 0 || c === SHIELD_COLS - 1);
        const arch = r >= SHIELD_ROWS - 2 && c >= 3 && c <= SHIELD_COLS - 4;
        m[r].push(corner || arch ? 0 : 1);
      }
    }
    return m;
  }
  // Three rolls side by side, whole. Bites get taken out of it as the blocks go.
  function rolls(c) {
    for (const [x, w, h] of [[13.4, 13.2, 17], [0, 13.6, 24], [26.4, 13.6, 24]]) {
      const g = c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#E9DFCF'); g.addColorStop(0.3, '#FFFFFF'); g.addColorStop(1, '#D5C6AE');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, 2.6); c.lineTo(x, h - 1); c.quadraticCurveTo(x + w / 2, h + 1.6, x + w, h - 1); c.lineTo(x + w, 2.6); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(63,35,12,0.75)'; c.lineWidth = 0.9; if (x) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x, h); c.stroke(); }
      if (x === 13.4) { c.beginPath(); c.moveTo(x + w, 2); c.lineTo(x + w, h); c.stroke(); }
      c.setLineDash([1.6, 1.3]); c.strokeStyle = 'rgba(150,120,80,0.6)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x + 1, 13.5); c.quadraticCurveTo(x + w / 2, 15.5, x + w - 1, 13.5); c.stroke(); c.setLineDash([]);
      c.fillStyle = '#FFFFFF'; c.beginPath(); c.ellipse(x + w / 2, 3, w / 2, 2.6, 0, 0, K.TAU); c.fill(); c.strokeStyle = 'rgba(63,35,12,0.6)'; c.lineWidth = 0.7; c.stroke();
      c.fillStyle = '#A0652F'; c.beginPath(); c.ellipse(x + w / 2, 3, w * 0.17, 1, 0, 0, K.TAU); c.fill();
    }
    K.at(c, 20, 10.6, 12, k => K.art.face(k, 100, 84, 1.7, { mood: 'scared', look: [0, -0.8] }), { bold: 1.5 });
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, lerp, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="ti">
        <div class="ti-hud">
          <div class="ti-stat"><div class="ti-lbl">Score</div><div class="ti-val" data-score>0</div></div>
          <div class="ti-stat"><div class="ti-lbl">Lives</div><div class="ti-lives" data-lives role="img"></div></div>
          <div class="ti-stat"><div class="ti-lbl">Paid to play</div><div class="ti-val green" data-paid>$0.00</div></div>
          <button type="button" class="ti-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="ti-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="ti-hint">Tap to fire · drag to move</div>
        <div class="ti-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      stage: $('.ti-stage'), canvas: $('canvas'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      score: $('[data-score]'), lives: $('[data-lives]'), paid: $('[data-paid]'),
    };
    el.lives.innerHTML = K.pic('toilet', 25, { plain: true }).repeat(LIVES);
    sound.prime(['toot', 'thoomp', 'splat', 'pop', 'squelch', 'clonk', 'drip', 'splash', 'ufo', 'kaching', 'boom', 'crunch', 'tap', 'win', 'lose', 'flush', 'start', 'slidedown', 'record', 'sparkle']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d');
    const fx = K.fx(12); // works in world units

    let scale = 1, dpr = 1, spr = null, bg = null;
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], score: 0, lives: LIVES, playSecs: 0, clock: 0,
      inv: [], dir: 1, stepT: 0, stepAt: 0, stepDur: 0.1, frame: 0, total: 0, intro: 0, run: 0, runT: 0,
      px: W / 2, vx: 0, shots: [], reload: 0, drips: [], fireT: 0, recoil: 0, stains: [],
      shields: [], ufo: null, ufoT: 0, dead: 0, ending: 0, endFn: null, flood: 0, joy: 0, down: 0,
    };
    let frame = null, last = 0, alive = true, hud = {}, hum = null;
    const keys = { l: false, r: false, fire: false };

    // ── LAYOUT ──
    function layout() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      scale = Math.min(r.width / W, r.height / H);
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      const cw = Math.floor(W * scale), ch = Math.floor(H * scale); // never bigger than what's drawn, or the last row smears
      el.canvas.width = cw * dpr; el.canvas.height = ch * dpr;
      el.canvas.style.width = cw + 'px'; el.canvas.style.height = ch + 'px';
      const k = scale * dpr, look = [[-0.8, 0.8], [0, 0.95], [0.8, 0.8]];
      const inv = (i, o) => K.spr(40 * k, c => invader(c, i, o), { bold: 1.2 });
      spr = {
        // Each of them looking left, down and right at you, on both beats of the march
        inv: INVADERS.map((T, i) => [0, 1].map(f => look.map(l => inv(i, { frame: f, look: l, mood: T.mood })))),
        cracked: [0, 1].map(f => look.map(l => inv(3, { frame: f, look: l, mood: 'scared', cracked: true }))),
        scared: INVADERS.map((T, i) => [0, 1].map(f => inv(i, { frame: f, look: [0, 0.6], mood: 'scared' }))),
        strain: INVADERS.map((T, i) => inv(i, { frame: 1, mood: 'strain' })),
        glee: INVADERS.map((T, i) => [0, 1].map(f => inv(i, { frame: f, mood: 'glee' }))),
        wipe: K.spr(17 * k, wipe), drip: INVADERS.map((T, i) => K.spr(17 * k, c => drip(c, i))),
        rolls: (() => { const s = document.createElement('canvas'); s.width = 48 * k; s.height = 32 * k; const c = s.getContext('2d'); c.scale(k, k); c.translate(4, 4); rolls(c); return s; })(),
      };
      for (const s of g.shields) s.stale = true;
      paintSky(k);
      draw();
    }

    // Space, a few planets, and the porcelain moon you're defending. Drawn once, a bit wider than
    // the screen so it can slide as you move.
    function paintSky(k) {
      bg = document.createElement('canvas');
      bg.width = (W + 16) * k; bg.height = H * k;
      const c = bg.getContext('2d'), sky = c.createLinearGradient(0, 0, 0, H), [top, mid, low] = g.L.sky;
      c.scale(k, k);
      sky.addColorStop(0, top); sky.addColorStop(0.55, mid); sky.addColorStop(1, low);
      c.fillStyle = sky; c.fillRect(0, 0, W + 16, H);
      let seed = 7 + g.lv * 31;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // Clouds of glowing gas
      for (let i = 0; i < 7; i++) {
        const x = rnd() * W, y = H * (0.2 + rnd() * 0.6), r = 50 + rnd() * 70, glow = c.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, i % 2 ? 'rgba(255,170,230,0.13)' : 'rgba(150,200,255,0.12)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = glow; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 90; i++) {
        const x = rnd() * (W + 16), y = rnd() * H * 0.9, r = rnd() < 0.15 ? 1.1 : 0.35 + rnd() * 0.45;
        c.fillStyle = `rgba(255,248,230,${0.35 + rnd() * 0.6})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
      // A planet with a loo roll ring, and a little one shaped like you'd expect
      const planet = (x, y, r, a, b) => { art.oval(c, x, y, r, r, [a, b], 0); c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillStyle = 'rgba(10,5,30,0.3)'; c.beginPath(); c.arc(x + r * 0.42, y + r * 0.3, r * 1.12, 0, TAU); c.arc(x - r * 0.2, y - r * 0.2, r * 1.25, 0, TAU, true); c.fill(); c.restore(); };
      const px = 252, py = H * 0.58, pr = 25;
      const ring = (from, to) => { c.save(); c.translate(px, py); c.rotate(-0.32); c.beginPath(); c.ellipse(0, 0, pr * 1.75, pr * 0.42, 0, from, to); c.strokeStyle = 'rgba(245,234,214,0.55)'; c.lineWidth = 5; c.stroke(); c.setLineDash([1.5, 5]); c.strokeStyle = 'rgba(120,90,60,0.5)'; c.lineWidth = 5; c.stroke(); c.restore(); };
      c.globalAlpha = 0.8;
      ring(Math.PI, TAU); planet(px, py, pr, '#FFB9A0', '#A9548A'); ring(0, Math.PI);
      c.globalAlpha = 0.5; planet(44, H * 0.45, 9, '#BFE6F5', '#4C7FB0');
      c.globalAlpha = 1;
      // The moon: glazed, chipped, and in need of a scrub
      const cx = W / 2 + 8, R = 900, y0 = H - 17;
      const glow = c.createLinearGradient(0, y0 - 40, 0, y0 + 4);
      glow.addColorStop(0, 'rgba(255,255,255,0)'); glow.addColorStop(1, 'rgba(255,255,255,0.3)');
      c.fillStyle = glow; c.fillRect(0, y0 - 40, W + 16, 46);
      c.beginPath(); c.arc(cx, y0 + R, R, 0, TAU);
      const glaze = c.createLinearGradient(0, y0, 0, H + 14);
      glaze.addColorStop(0, '#FFFFFF'); glaze.addColorStop(1, '#A9B7CB');
      c.fillStyle = glaze; c.fill(); c.strokeStyle = K.OUT; c.lineWidth = 2.4; c.stroke();
      for (const [x, y, r] of [[34, 11, 11], [98, 6.5, 6], [214, 8, 8], [276, 12, 10], [160, 13.5, 7]]) {
        art.oval(c, x, y0 + y, r, r * 0.3, 'rgba(96,112,140,0.45)'); art.oval(c, x, y0 + y + r * 0.08, r * 0.86, r * 0.21, 'rgba(60,76,104,0.45)');
      }
    }

    // ── SETUP ──
    function buildFleet() {
      const L = g.L, fw = (L.cols - 1) * GAP_X + SZ, left = (W - fw) / 2, inv = [];
      L.rows.forEach((k, r) => {
        for (let c = 0; c < L.cols; c++) {
          const x = left + c * GAP_X, y = 44 + r * GAP_Y;
          inv.push({ k, r, c, x, y, lx: x, ly: y, hp: INVADERS[k].hp || 1, alive: true, hurt: 0, push: 0 });
        }
      });
      return inv;
    }
    function buildShields() {
      const n = g.L.shields, w = SHIELD_COLS * CELL, out = [];
      for (let i = 0; i < n; i++) out.push({ x: Math.round(W * (i + 1) / (n + 1) - w / 2), y: SHIELD_Y, m: shieldMask(), stale: true, wob: 0 });
      return out;
    }

    function startLevel(i) {
      sound.init();
      const r = el.stage.getBoundingClientRect();
      if (r.width && r.height) setHeight(Math.round(Math.max(450, Math.min(640, W * r.height / r.width))));
      g.lv = i; g.L = LEVELS[i];
      g.score = 0; g.lives = LIVES; g.playSecs = 0;
      g.inv = buildFleet(); g.total = g.inv.length; g.dir = 1; g.stepT = 0.2; g.frame = 0; g.stepAt = -9;
      g.px = W / 2; g.vx = 0; g.shots = []; g.reload = 0.3; g.recoil = 0; g.drips = []; g.fireT = 1.2; g.stains = [];
      g.shields = buildShields();
      g.ufo = null; g.ufoT = 14 + Math.random() * 10; g.dead = 0; g.ending = 0; g.endFn = null;
      g.flood = 0; g.joy = 0; g.down = 0; g.run = 0; g.runT = 0;
      g.intro = still ? 0 : 1.15;
      hushUfo();
      fx.clear();
      el.screen.hidden = true;
      g.state = 'play';
      layout();
      sound.play('start'); sound.play('slidedown', { delay: 0.1, vol: 0.6 });
      say(g.L.name, '', 1300);
      startLoop();
    }
    const say = (text, tone, ms) => K.ui.flash(el.msg, text, tone, ms || 1200, '46%');
    function hushUfo() { if (hum) { hum.stop(); hum = null; } }

    // ── UPDATE ──
    const living = () => g.inv.filter(v => v.alive);
    const hit = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

    // Knock a few blocks out of a toilet roll stack where something landed. Returns true on a hit.
    function chewShield(x, y, w, h, bite) {
      for (const s of g.shields) {
        if (!hit(x, y, w, h, s.x, s.y, SHIELD_COLS * CELL, SHIELD_ROWS * CELL)) continue;
        const c0 = Math.max(0, Math.floor((x - s.x) / CELL)), c1 = Math.min(SHIELD_COLS - 1, Math.floor((x + w - s.x) / CELL));
        const r0 = Math.max(0, Math.floor((y - s.y) / CELL)), r1 = Math.min(SHIELD_ROWS - 1, Math.floor((y + h - s.y) / CELL));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
          if (!s.m[r][c]) continue;
          if (!bite) return true;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < SHIELD_ROWS && cc >= 0 && cc < SHIELD_COLS && (dr === 0 && dc === 0 || Math.random() < 0.45)) s.m[rr][cc] = 0;
          }
          s.stale = true; s.wob = 0.3;
          fx.burst('bit', s.x + (c + 0.5) * CELL, s.y + (r + 0.5) * CELL, 6, { speed: 6, size: 0.16, life: 0.6, cols: ['#FFFFFF', '#EFE5D3', '#E3D3B8'], arc: 2.6 });
          return true;
        }
      }
      return false;
    }

    function addScore(pts, x, y, big) {
      g.score += pts;
      fx.say('+' + pts, x, y, { size: big ? 1.7 : 1.05, life: big ? 1.3 : 0.75, rise: 1.8 });
    }

    function splat(v) {
      const T = INVADERS[v.k], x = v.x + SZ / 2, y = v.y + SZ / 2;
      v.alive = false;
      // Quick wipes in a row go up the scale
      g.run = g.runT > 0 ? g.run + 1 : 0; g.runT = 0.9;
      addScore(T.pts, x, v.y);
      fx.burst('blob', x, y, 9, { col: T.goo, speed: 10, size: 0.24, life: 0.6 });
      if (v.k === 1) fx.burst('blob', x, y, 5, { col: '#FFDE5C', speed: 13, size: 0.15, life: 0.8 });
      if (v.k === 3) fx.burst('bit', x, y, 6, { col: '#8B7E74', speed: 11, size: 0.2, life: 0.7 });
      fx.ring(x, y, 1.9, '#FFF6DF', 0.3);
      const pan = x / W * 1.2 - 0.6;
      sound.play('splat', { vol: 0.75, pan }); sound.climb('pop', Math.min(10, g.run), { vol: 0.8, pan });
      if (v.k === 3) sound.play('crunch', { pan });
      buzz(8);
    }

    function update(dt) {
      g.clock += dt;
      if (g.state !== 'play') return;
      g.playSecs += dt;
      g.recoil = Math.max(0, g.recoil - dt * 6); g.runT -= dt;
      for (const s of g.shields) s.wob = Math.max(0, s.wob - dt);
      for (const v of g.inv) { v.hurt = Math.max(0, v.hurt - dt); v.push = Math.max(0, v.push - dt); }
      for (const s of g.stains) s.t -= dt;

      // Win / lose waits a beat so you see what happened
      if (g.ending) {
        g.ending -= dt;
        if (g.flood) g.flood += dt;
        if (g.down) g.down += dt;
        if (g.joy) g.joy += dt;
        if (g.ending <= 0) { const fn = g.endFn; g.ending = 0; g.endFn = null; fn(); }
        return;
      }

      // Player
      if (g.dead > 0) {
        const was = g.dead;
        g.dead -= dt;
        // Back in the middle with a clear sky for the last second
        if (was >= 1 && g.dead < 1) { g.px = W / 2; g.drips = []; sound.play('pop'); fx.burst('puff', g.px, PLAYER_Y + 12, 8, { speed: 5, size: 0.4, life: 0.5, grav: 0, drag: 3, arc: 3, col: '#E8EEF5' }); }
        if (g.dead <= 0) g.dead = 0;
      } else {
        const v = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), was = g.px;
        g.px = Math.max(PLAYER_W / 2 + 4, Math.min(W - PLAYER_W / 2 - 4, g.px + v * 190 * dt));
        g.vx += (clamp((g.px - (g.lastX == null ? was : g.lastX)) / Math.max(dt, 0.001), -400, 400) - g.vx) * Math.min(1, dt * 14);
        g.reload -= dt;
        if (keys.fire) fire();
      }
      g.lastX = g.px;

      // Paper squares going up
      for (const s of g.shots) {
        s.y -= 430 * dt;
        let gone = s.y < 0;
        if (!gone) {
          for (const v of g.inv) {
            if (!v.alive || !hit(s.x, s.y, 4, 8, v.x + 2, v.y + 2, SZ - 4, SZ - 2)) continue;
            gone = true;
            v.hp--;
            if (v.hp > 0) {
              v.hurt = 0.35;
              sound.play('clonk'); sound.play('crunch', { vol: 0.6 });
              fx.burst('bit', s.x + 2, s.y, 6, { col: '#A99C92', speed: 8, size: 0.16, life: 0.5, arc: 2.4, dir: Math.PI / 2 });
              break;
            }
            splat(v);
            break;
          }
        }
        if (!gone && g.ufo && hit(s.x, s.y, 4, 8, g.ufo.x - 18, g.ufo.y - 10, 36, 20)) {
          gone = true;
          const pts = K.pick(UFO_PTS), { x, y } = g.ufo;
          addScore(pts, x, y + 14, true);
          fx.burst('star', x, y, 12, { speed: 13, size: 0.36, life: 0.9, col: '#F5C842' });
          fx.burst('pic', x, y, 9, { img: spr.coin || (spr.coin = K.spr(16 * scale * dpr, c => art.coin(c), { bold: 1.5 })), speed: 14, size: 0.55, life: 1.1, spin: 5 });
          fx.ring(x, y, 4, '#C9F77E', 0.45); fx.kick(3);
          g.ufo = null; hushUfo();
          sound.play('kaching'); sound.play('boom', { vol: 0.6 }); buzz([10, 30, 10]);
        }
        if (gone) s.gone = true;
      }
      g.shots = g.shots.filter(s => !s.gone);

      const fleet = living();
      if (!fleet.length) {
        sound.play('sparkle'); buzz([30, 60, 30]);
        say('Bowl defended!', 'good', 1500);
        fx.burst('conf', W / 2, H * 0.4, 40, { speed: 24, size: 0.24, life: 1.5, grav: 12, drag: 1, cols: K.PARTY });
        g.joy = 0.001; g.drips = []; g.ufo = null; hushUfo();
        g.ending = 1.5; g.endFn = win;
        return;
      }

      // They swoop in, then hold their line
      if (g.intro > 0) { g.intro -= dt; return; }

      // March: the whole fleet steps sideways, drops at the edge, speeds up as it thins out
      g.stepT -= dt;
      if (g.stepT <= 0) {
        const ratio = fleet.length / g.total;
        g.stepT = Math.max(0.045, g.L.step * (0.12 + 0.88 * ratio));
        let minX = W, maxX = 0;
        for (const v of fleet) { v.lx = v.x; v.ly = v.y; minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x + SZ); }
        const dx = 6 * g.dir;
        if (minX + dx < 4 || maxX + dx > W - 4) {
          g.dir *= -1;
          for (const v of fleet) v.y += 10;
        } else {
          for (const v of fleet) v.x += dx;
        }
        g.frame ^= 1;
        g.stepAt = g.clock; g.stepDur = Math.min(0.17, g.stepT * 0.75);
        // Squelch, squelch, squelch, squelch: lower and lower, and quicker as they thin out
        g.beat = (g.beat || 0) + 1;
        if (g.stepT > 0.11 || g.beat % 2) sound.play('squelch', { rate: [1, 0.88, 0.8, 0.74][g.beat % 4] * (1.25 - 0.25 * ratio), vol: 0.42, loose: 0.02 });
        for (const v of fleet) {
          // Anything marching through a toilet roll stack wrecks it
          chewShield(v.x, v.y, SZ, SZ, true);
          if (v.y + SZ >= FLOOR) {
            sound.play('boom'); sound.play('splash', { delay: 0.1 }); sound.play('squelch', { delay: 0.3, rate: 0.6 }); buzz([60, 40, 120]);
            fx.kick(5);
            say('Overflow!', 'bad', 1700);
            g.flood = 0.001; hushUfo();
            g.ending = 1.7; g.endFn = () => lose('overflow');
            return;
          }
        }
      }

      // Drips: a random poo at the bottom of its column lets one go, often the one above you
      g.fireT -= dt;
      if (g.fireT <= 0 && g.dead <= 0) {
        g.fireT = g.L.fire * (0.5 + Math.random());
        if (g.drips.length < g.L.drips) {
          const bottom = {};
          for (const v of fleet) { const c = Math.round(v.x / GAP_X); if (!bottom[c] || v.y > bottom[c].y) bottom[c] = v; }
          const cols = Object.values(bottom);
          let pick = cols[Math.floor(Math.random() * cols.length)];
          if (Math.random() < 0.4) pick = cols.reduce((a, b) => Math.abs(b.x + SZ / 2 - g.px) < Math.abs(a.x + SZ / 2 - g.px) ? b : a);
          pick.push = 0.32;
          g.drips.push({ x: pick.x + SZ / 2 - 3, y: pick.y + SZ, k: pick.k, born: g.clock, from: pick.y + SZ });
          sound.play('drip', { rate: 0.7, pan: pick.x / W - 0.5 });
        }
      }
      for (const d of g.drips) {
        d.y += g.L.dripV * dt;
        if (d.y > H - 22) {
          // Splat on the porcelain
          d.gone = true;
          fx.burst('blob', d.x + 3, H - 15, 5, { col: INVADERS[d.k].goo, speed: 6, size: 0.15, life: 0.4, arc: 2.4 });
          g.stains.push({ x: d.x + 3, y: H - 14 + Math.random() * 3, w: 4 + Math.random() * 3, col: INVADERS[d.k].goo, t: 9 });
          sound.play('tap', { rate: 0.6 });
        } else if (chewShield(d.x, d.y, 7, 11, true)) { d.gone = true; sound.play('thoomp', { vol: 0.4, rate: 0.7 }); fx.burst('blob', d.x + 3, d.y + 6, 4, { col: INVADERS[d.k].goo, speed: 6, size: 0.15, life: 0.4, arc: 3 }); }
        else if (g.shots.some(s => !s.gone && hit(d.x, d.y, 7, 11, s.x - 2, s.y, 8, 8) && (s.gone = true))) {
          // Paper meets drip: both gone
          d.gone = true;
          fx.burst('blob', d.x + 3, d.y + 4, 5, { col: INVADERS[d.k].goo, speed: 8, size: 0.16, life: 0.4 });
          fx.burst('bit', d.x + 3, d.y + 4, 4, { col: '#FFFFFF', speed: 8, size: 0.16, life: 0.5 });
          sound.play('splat', { rate: 1.5, vol: 0.5 });
        } else if (g.dead <= 0 && hit(d.x, d.y, 7, 11, g.px - PLAYER_W / 2 + 3, PLAYER_Y - PLAYER_H / 2 + 4, PLAYER_W - 6, PLAYER_H - 4)) {
          d.gone = true;
          playerHit(d.k);
        }
      }
      g.drips = g.drips.filter(d => !d.gone);

      // Golden saucer drifts across the top now and then
      if (g.ufo) {
        g.ufo.x += g.ufo.vx * dt;
        g.ufo.y = 21 + Math.sin(g.clock * 5) * 2.5;
        if (g.ufo.x < -30 || g.ufo.x > W + 30) { g.ufo = null; hushUfo(); }
      } else {
        g.ufoT -= dt;
        if (g.ufoT <= 0) {
          g.ufoT = 16 + Math.random() * 12;
          const fromLeft = Math.random() < 0.5;
          g.ufo = { x: fromLeft ? -20 : W + 20, y: 22, vx: fromLeft ? 70 : -70 };
          hushUfo(); hum = sound.loop('ufo', 1);
        }
      }
    }

    function playerHit(k) {
      const goo = INVADERS[k || 0].goo;
      g.lives--;
      g.shots = [];
      fx.burst('blob', g.px, PLAYER_Y, 20, { col: goo, speed: 14, size: 0.32, life: 0.8, arc: 4 });
      fx.burst('drop', g.px, PLAYER_Y, 12, { col: '#8FD6FF', speed: 15, size: 0.2, life: 0.8, arc: 2.4 });
      fx.ring(g.px, PLAYER_Y, 4, '#FFFFFF', 0.4);
      fx.kick(5); fx.freeze(0.07);
      sound.play('splash'); sound.play('splat'); sound.play('boom', { vol: 0.7 }); buzz([60, 40, 120]);
      if (g.lives <= 0) {
        say('Flushed!', 'bad', 1700);
        g.dead = 99; g.down = 0.001; hushUfo();
        sound.play('flush', { delay: 0.15 });
        g.ending = 1.8; g.endFn = () => lose('flushed');
      } else {
        say('Splashback!', 'bad', 1000);
        g.dead = 1.6;
      }
    }

    // ── DRAW ──
    // Cuts the bites out of a stack and inks round what's left
    function carve(s) {
      const k = scale * dpr, w = spr.rolls.width, h = spr.rolls.height;
      const cut = document.createElement('canvas'); cut.width = w; cut.height = h;
      const c = cut.getContext('2d'), whole = shieldMask();
      c.drawImage(spr.rolls, 0, 0);
      c.scale(k, k); c.translate(4, 4);
      c.globalCompositeOperation = 'destination-out';
      for (let r = 0; r < SHIELD_ROWS; r++) for (let q = 0; q < SHIELD_COLS; q++) {
        if (s.m[r][q] || !whole[r][q]) continue;
        c.beginPath(); c.arc((q + 0.5) * CELL + Math.sin(r * 7 + q * 3) * 0.5, (r + 0.5) * CELL + Math.cos(r * 3 + q * 5) * 0.5, CELL * 0.74, 0, TAU); c.fill();
      }
      const ink = document.createElement('canvas'); ink.width = w; ink.height = h;
      const d = ink.getContext('2d');
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; d.drawImage(cut, Math.cos(a) * 1.15 * k, Math.sin(a) * 1.15 * k); }
      d.globalCompositeOperation = 'source-in'; d.fillStyle = K.OUT; d.fillRect(0, 0, w, h);
      d.globalCompositeOperation = 'source-over'; d.drawImage(cut, 0, 0);
      s.img = ink; s.stale = false;
    }

    function drawFleet(t) {
      // Back row last, so nobody's face is behind the pointy bit of the one below
      const fleet = living().reverse(), few = fleet.length <= 3 && g.total > 3, won = g.flood > 0;
      for (const v of fleet) {
        const e = clamp((g.clock - g.stepAt - v.r * 0.012) / g.stepDur, 0, 1), f = still ? 0 : (g.frame ^ (v.r & 1));
        let x = still ? v.x : lerp(v.lx, v.x, ease.out(e)), y = still ? v.y : lerp(v.ly, v.y, ease.out(e)), sx = 1, sy = 1, rot = 0;
        if (!still) {
          y -= Math.sin(e * Math.PI) * 3;
          if (g.intro > 0) {
            // Swooping in, one column after another
            const q = clamp((1.15 - g.intro - v.c * 0.05 - (g.L.rows.length - v.r) * 0.06) / 0.5, 0, 1);
            y = lerp(-60, y, ease.back(q)); rot = (1 - q) * 1.2 * (v.c % 2 ? 1 : -1);
          }
          if (won) { y -= Math.abs(Math.sin(t * 9 + v.c)) * 7; }
        }
        const dir = g.px - x - SZ / 2 < -45 ? 0 : g.px - x - SZ / 2 > 45 ? 2 : 1, beat = Math.floor(t * 6 + v.c) % 2;
        let img = spr.inv[v.k][f][dir];
        if (won) img = spr.glee[v.k][still ? 0 : beat];
        else if (v.push > 0) { img = spr.strain[v.k]; sy = 1 - 0.18 * Math.sin(v.push / 0.32 * Math.PI); sx = 2 - sy; }
        else if (INVADERS[v.k].hp && v.hp < INVADERS[v.k].hp) img = spr.cracked[f][dir];
        else if (few) img = spr.scared[v.k][f];
        if (v.hurt > 0 && !still) rot += Math.sin(v.hurt * 70) * 0.25 * v.hurt / 0.35;
        K.stamp(ctx, img, x + SZ / 2, y + SZ + 4, 40, { foot: true, sx, sy, rot });
      }
    }

    function drawToilet(t) {
      const back = g.dead > 0 && g.dead < 1;
      if (g.dead > 0 && !back && !g.down) return;
      const foot = PLAYER_Y + 14, near = g.drips.some(d => d.y > PLAYER_Y - 95 && Math.abs(d.x + 3 - g.px) < 26);
      let x = g.px, y = foot, sx = 1, sy = 1, rot = 0, size = 48, mood = near ? 'scared' : 'happy', gape = 0.45 + g.recoil * 0.55;
      let aim = null;
      for (const v of g.inv) if (v.alive && (!aim || Math.abs(v.x + SZ / 2 - x) < Math.abs(aim.x + SZ / 2 - x))) aim = v;
      const look = near ? [0, -1] : aim ? [clamp((aim.x + SZ / 2 - x) / 60, -1, 1), -0.8] : [0, -0.8];
      if (!still) {
        const k = g.recoil > 0 ? Math.sin(g.recoil * Math.PI) * 0.2 : 0;
        sy = 1 - k + Math.sin(t * 5) * 0.012; sx = 1 + k * 0.7;
        rot = clamp(g.vx * 0.0007, -0.22, 0.22);
        if (g.joy) { y -= Math.abs(Math.sin(g.joy * 9)) * 16; mood = 'glee'; gape = 1; rot = Math.sin(g.joy * 9) * 0.14; }
        if (back) y = foot - (1 - ease.bounce(clamp((1 - g.dead) / 0.55, 0, 1))) * 70;
        if (g.down) { const q = clamp(g.down / 1.2, 0, 1); rot = q * q * 14; size *= 1 - q * q; y = foot - 20 * Math.sin(q * Math.PI); mood = 'dizzy'; }
      }
      if (size < 2) return;
      if (back && !still && Math.floor(g.clock * 12) % 2) ctx.globalAlpha = 0.45;
      if (!g.down) art.oval(ctx, x, foot, 15 * (g.joy ? 0.8 : 1), 2.6, 'rgba(40,20,60,0.3)');
      if (g.down) K.at(ctx, x, y - 16, size, c => art.toilet(c, { mood, gape: 1 }), { rot, bold: 1.25 });
      else K.at(ctx, x, y, size, c => art.toilet(c, { mood, look, gape, shut: near ? 0 : art.blink(t, 1) }), { foot: true, sx, sy, rot, bold: 1.25 });
      ctx.globalAlpha = 1;
    }

    // They made it: the bowl comes up to meet them
    function drawFlood(t) {
      const q = ease.out(clamp(g.flood / 1.3, 0, 1)), top = H - 8 - q * H * 0.42;
      const wave = (dy, amp, speed) => {
        ctx.beginPath(); ctx.moveTo(-6, H + 10); ctx.lineTo(-6, top + dy);
        for (let x = -6; x <= W + 8; x += 6) ctx.lineTo(x, top + dy + (still ? 0 : Math.sin(x * 0.045 + t * speed) * amp));
        ctx.lineTo(W + 8, H + 10); ctx.closePath();
      };
      wave(-7, 5, 4); ctx.fillStyle = '#6E3E1A'; ctx.fill(); ctx.strokeStyle = K.OUT; ctx.lineWidth = 2.4; ctx.stroke();
      wave(2, 4, -5.5);
      const goo = ctx.createLinearGradient(0, top, 0, H);
      goo.addColorStop(0, '#B97038'); goo.addColorStop(1, '#5A3114');
      ctx.fillStyle = goo; ctx.fill(); ctx.stroke();
      for (let i = 0; i < 9; i++) { const y = H - ((t * 40 + i * 53) % (H - top + 10)), x = (i * 67 + Math.sin(t * 3 + i) * 5) % W; if (y > top + 8) { art.oval(ctx, x, y, 2 + i % 4, 2 + i % 4, 'rgba(255,220,170,0.35)'); } }
    }

    function draw() {
      if (!bg || !spr) return;
      const k = scale * dpr, t = g.clock;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.drawImage(bg, -8 - (still ? 0 : (g.px / W - 0.5) * 14), 0, W + 16, H);
      // A few stars twinkle
      if (!still) for (let i = 0; i < 9; i++) {
        const s = Math.max(0, Math.sin(t * (1 + i * 0.13) + i * 2.1)) * 3.2, x = (i * 97 + 23) % W, y = (i * 71 + 16) % (H * 0.72);
        if (s < 0.3) continue;
        ctx.fillStyle = 'rgba(255,250,225,0.9)'; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
      }
      if (g.state === 'title') return;
      ctx.save();
      fx.shove(ctx);
      for (const s of g.stains) if (s.t > 0) { ctx.globalAlpha = Math.min(0.85, s.t); art.oval(ctx, s.x, s.y, s.w, s.w * 0.32, s.col); }
      ctx.globalAlpha = 1;
      for (const s of g.shields) {
        if (s.stale) carve(s);
        const w = s.wob && !still ? Math.sin(s.wob * 60) * s.wob * 3 : 0;
        ctx.drawImage(s.img, s.x - 4 + w, s.y - 4, 48, 32);
      }
      if (g.ufo) K.at(ctx, g.ufo.x, g.ufo.y, 44, c => saucer(c, t), { bold: 1.25, rot: Math.sin(t * 5) * 0.07 });
      drawFleet(t);
      for (const d of g.drips) {
        for (let i = 1; i < 4 && !still; i++) if (d.y - i * 7 > d.from) art.oval(ctx, d.x + 3.5 + Math.sin(d.y * 0.1 + i) * 0.8, d.y - i * 7, 2.1 - i * 0.45, 2.6 - i * 0.5, INVADERS[d.k].goo);
        const w = still ? 0 : Math.sin((t - d.born) * 16) * 0.08; K.stamp(ctx, spr.drip[d.k], d.x + 3.5, d.y + 5, 17, { sx: 1 + w, sy: 1 - w });
      }
      for (const s of g.shots) K.stamp(ctx, spr.wipe, s.x + 2, s.y + 4, 15, { rot: still ? 0 : Math.sin(s.y * 0.09) * 0.5 });
      if (!(g.flood > 0.5)) drawToilet(t);
      if (g.flood) drawFlood(t);
      fx.draw(ctx);
      ctx.restore();
    }

    function renderHud() {
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      if (hud.score !== g.score) { el.score.textContent = g.score.toLocaleString('en-US'); if (g.score > (hud.score || 0)) K.ui.bump(el.score); hud.score = g.score; }
      if (hud.lives !== g.lives) {
        hud.lives = g.lives;
        [...el.lives.children].forEach((c, i) => c.classList.toggle('gone', i >= g.lives));
        el.lives.setAttribute('aria-label', Math.max(0, g.lives) + ' of ' + LIVES);
      }
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
    }

    // ── LOOP ──
    function tick(now) {
      frame = null;
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      update(fx.step(dt));
      draw();
      renderHud();
      if (g.state === 'play') frame = requestAnimationFrame(tick);
    }
    function startLoop() {
      if (frame) return;
      last = performance.now();
      if (g.ufo && !hum) hum = sound.loop('ufo', 1);
      frame = requestAnimationFrame(tick);
    }

    // ── SCREENS ──
    const progress = () => K.load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    const pieceRow = (img, name, desc) => `<div class="ti-piece">${img}<div><b>${name}</b><span>${desc}</span></div></div>`;

    function titleScreen() {
      g.state = 'title';
      el.msg.hidden = true;
      const p = progress();
      const open = i => preview || i <= p.unlocked;
      K.ui.show(el.screen, `
        <div class="ti-hero"><img class="game-hero-art gik-idle" src="icons/games/turd-invaders.svg" alt="" width="112" height="112"></div>
        <div class="ti-title gik-title">Turd Invaders</div>
        <div class="ti-sub">Wipe them out before they land</div>
        <div class="ti-levels">
          ${LEVELS.map((L, i) => `<button type="button" class="ti-level" data-lv="${i}" ${open(i) ? '' : 'disabled'}>
            <div class="ti-level-n gik-num">${i + 1}</div>
            <div class="ti-level-t"><b>${L.name}</b><span>${open(i) ? L.sub + (p.best[i] ? ' · best ' + p.best[i].toLocaleString('en-US') : '') : 'Beat level ' + i + ' first'}</span></div>
            ${p.stars[i] ? K.ui.stars(p.stars[i]) : ''}
            ${open(i) ? `<div class="ti-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="ti-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
          </button>`).join('')}
        </div>
        <div class="ti-box" style="margin-top:8px">
          <div class="ti-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="ti-instr-text">You're the toilet. Tap anywhere to fire a square of dunny paper (with a little toot). Drag to slide left and right; tap with another finger to fire while you drag.</div>
          <div class="ti-instr-text">Wipe out the whole fleet before it reaches the floor. Dodge the drips, or hide behind the toilet rolls (your paper goes straight through them, theirs doesn't). Lose all ${LIVES} toilets and you're flushed.</div>
          <div class="ti-lbl" style="margin:4px 0 8px">The fleet</div>
          <div class="ti-pieces">
            ${INVADERS.map((v, k) => pieceRow(K.pic((c, o) => invader(c, k, o), 44, { mood: v.mood, look: [0.3, 0.5] }, 'ti-inv' + k), v.name + ' · ' + v.pts, v.desc)).join('')}
            ${pieceRow(K.pic(c => saucer(c, 0.3), 44, {}, 'ti-ufo'), 'Golden saucer · ???', 'flies over now and then')}
          </div>
        </div>`);
      el.screen.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lv); });
      draw();
    }

    const ends = (more, again) => `
        ${more ? `<button type="button" class="ti-btn gik-chunk" data-next>${K.ui.icon('play')} Next level</button>` : ''}
        <button type="button" class="ti-btn ${more ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} ${again}</button>
        <button type="button" class="ti-link" data-levels>${K.ui.icon('levels')}All levels</button>
        <button type="button" class="ti-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`;

    function win() {
      g.state = 'over';
      const bonus = g.lives * 250;
      g.score += bonus;
      const stars = Math.max(1, g.lives);
      const p = progress();
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      const record = g.score > (p.best[g.lv] || 0);
      if (record) p.best[g.lv] = g.score;
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      K.save(PROGRESS_KEY, p);
      const more = g.lv + 1 < LEVELS.length;
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      sound.play('win');
      K.ui.show(el.screen, `
        <div class="ti-hero" data-hero></div>
        <div class="ti-title gik-title">Bowl Defended!</div>
        <div class="ti-sub">Level ${g.lv + 1} · ${g.L.name}</div>
        ${K.ui.bigStars(stars)}
        <div class="ti-box ti-grid">
          <div><div class="ti-lbl">Score</div><div class="ti-val">${g.score.toLocaleString('en-US')}</div></div>
          <div><div class="ti-lbl">Toilets left</div><div class="ti-val" style="color:#f5c842">+${bonus}</div></div>
          <div><div class="ti-lbl">Paid to play</div><div class="ti-val green">${paid}</div></div>
          <div><div class="ti-lbl">Level record?</div><div class="ti-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + p.best[g.lv].toLocaleString('en-US')}</div></div>
        </div>
        ${more ? '' : '<div style="font-size:14px;opacity:0.8;margin-bottom:8px">That\'s every wave so far. More are on the way.</div>'}${ends(more, 'Play again')}`);
      // Still firing paper in celebration
      K.ui.hero(el.screen.querySelector('[data-hero]'), 116, (c, t) => {
        for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; K.at(c, 100 + Math.sin(i * 2.4 + 1) * 66 * q, 96 - Math.sin(q * Math.PI) * 88, 34, wipe, { rot: t * 4 + i, bold: 1.2, alpha: Math.min(1, (1 - q) * 4) }); }
        const k = Math.sin(t * 9) * 0.04;
        c.translate(100, 186); c.scale(0.8 + k, 0.8 - k); c.translate(-100, -186);
        art.toilet(c, { mood: 'glee', gape: 1 });
      });
      K.ui.party(el.screen);
      wireEnd(more);
    }

    function lose(why) {
      g.state = 'over';
      const p = progress();
      if (g.score > (p.best[g.lv] || 0)) { p.best[g.lv] = g.score; K.save(PROGRESS_KEY, p); }
      const left = living().length;
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      sound.play('lose');
      K.ui.show(el.screen, `
        <div class="ti-hero" data-hero style="filter:drop-shadow(0 0 24px rgba(224,123,0,0.5))"></div>
        <div class="ti-title gik-title amber">${why === 'overflow' ? 'Overflow!' : 'Flushed!'}</div>
        <div class="ti-sub">${why === 'overflow' ? 'They hit the floor' : 'Out of toilets'}, ${left} still up there</div>
        <div class="ti-box ti-grid">
          <div><div class="ti-lbl">Score</div><div class="ti-val">${g.score.toLocaleString('en-US')}</div></div>
          <div><div class="ti-lbl">Paid to play</div><div class="ti-val green">${paid}</div></div>
        </div>${ends(false, 'Try again')}`);
      // The winners doing a victory dance
      K.ui.hero(el.screen.querySelector('[data-hero]'), 116, (c, t) => {
        [[48, 1, 0.62], [152, 2, 0.62], [100, 0, 0.8]].forEach(([x, k, s], i) => {
          const hop = Math.abs(Math.sin(t * 6 + i * 1.3)) * 18;
          K.at(c, x, 190 - hop, 200 * s, y => invader(y, k, { mood: 'glee', frame: Math.floor(t * 4 + i) % 2 }), { foot: true, bold: 1.1 });
        });
      });
      wireEnd(false);
    }

    function wireEnd(more) {
      const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
      if (more) on('[data-next]', () => startLevel(g.lv + 1));
      on('[data-again]', () => startLevel(g.lv));
      on('[data-levels]', () => { sound.play('pop'); titleScreen(); });
      on('[data-exit]', () => opts.onExit && opts.onExit());
    }

    // ── INPUT ──
    // Drag anywhere on the play area: the toilet follows your finger sideways,
    // from wherever it was, so your thumb never has to cover it.
    // Every touch fires too, so a second finger shoots while the first one steers.
    let drag = null;
    function fire() {
      // Two squares of paper in the air at most, with a short reload between taps
      if (g.state !== 'play' || g.ending || g.dead > 0 || g.intro > 0 || g.reload > 0 || g.shots.length >= 2) return;
      g.shots.push({ x: g.px - 2, y: PLAYER_Y - PLAYER_H / 2 - 8 });
      g.reload = 0.2; g.recoil = 1;
      for (const side of [-1, 1]) fx.burst('puff', g.px + side * 13, PLAYER_Y + 11, 1, { speed: 5, arc: 0.5, dir: side > 0 ? -0.2 : Math.PI + 0.2, size: 0.34, life: 0.42, grav: -3, drag: 3, col: '#D4F07A' });
      sound.play('toot', { vol: 0.7, loose: 0.12 }); sound.play('thoomp', { vol: 0.6 });
    }
    function onDown(e) {
      if (g.state !== 'play') return;
      sound.init();
      fire();
      if (!drag) {
        drag = { id: e.pointerId, x: e.clientX, px: g.px };
        try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      e.preventDefault();
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id || g.dead > 0) return;
      // A touch faster than 1:1 so a short thumb slide covers the bowl
      g.px = Math.max(PLAYER_W / 2 + 4, Math.min(W - PLAYER_W / 2 - 4, drag.px + (e.clientX - drag.x) / scale * 1.3));
    }
    function onUp(e) {
      if (drag && e.pointerId === drag.id) drag = null;
    }
    function onKey(e) {
      const down = e.type === 'keydown';
      if (down && e.key === 'Escape' && opts.onExit) { opts.onExit(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.l = down; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.r = down; e.preventDefault(); }
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.fire = down; e.preventDefault(); }
    }
    // Phone locked or app switched mid-wave: stop, then wait for a tap so nobody comes back to a lost life
    function onVisible() {
      if (g.state !== 'play') return;
      if (document.visibilityState === 'hidden') { if (frame) cancelAnimationFrame(frame); frame = null; hushUfo(); return; }
      if (window.GIPause) window.GIPause(root, () => { if (alive) { sound.init(); startLoop(); } }); else startLoop();
    }

    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    renderHud();
    titleScreen();
    layout();

    return {
      destroy() {
        alive = false;
        sound.rest(); // lets the phone power the audio down; the next tap on Play wakes it
        if (frame) cancelAnimationFrame(frame);
        clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, win, lose, playerHit, start: startLevel, fire, chewShield },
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

  window.TurdInvaders = { mount, LEVELS };
})();
