// ══ STEP IN IT ══
// A walk across the dog park without stepping in anything. Tap grass to step on it:
// a number says how many dog poos are in the 8 squares around it. Bag every poo you're
// sure of (long-press, or switch to Bag mode) and clear the whole park to win.
// Loaded only when someone opens it. Art, sound and effects come from games/kit.js.
//
// window.StepInIt.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K;

  // Add a level by adding a line. par = seconds for 3 stars (2 stars inside double).
  // sky = top and bottom colours, turf = the two greens of the lawn, tree = the leaves.
  const LEVELS = [
    { name: 'Off-Lead Area', cols: 8, rows: 10, poos: 10, par: 60, sub: '8×10 · 10 dogs did their business',
      sky: ['#6FC7F2', '#D8F3FF'], turf: [['#8EDB70', '#5DB955'], ['#80D064', '#51AC4B']], tree: ['#6FCB66', '#2F8A47'] },
    { name: 'Dog Park', cols: 9, rows: 12, poos: 18, par: 150, sub: '9×12 · 18 little surprises',
      sky: ['#F79A5E', '#FFE3A6'], turf: [['#C6D65C', '#93AE3A'], ['#B9CA50', '#86A132']], tree: ['#F5A63C', '#C4561E'] },
    { name: 'Doggy Daycare', cols: 10, rows: 14, poos: 30, par: 330, sub: '10×14 · 30 landmines, good luck',
      sky: ['#8B7BE0', '#F6B9DC'], turf: [['#6FDCA0', '#3BAF7B'], ['#62D094', '#31A270']], tree: ['#F58BC0', '#B8448F'] },
  ];
  const HOLD_MS = 380; // long-press to bag
  const PROGRESS_KEY = 'gi.stepinit.v1';
  const MODE_KEY = 'gi.stepinit.mode';
  const NUM_INK = ['', '#6CC0FF', '#7BE08A', '#FF6E5E', '#C49BFF', '#FFA94D', '#4FD6D0', '#FF8FC4', '#D8C6A4'];
  // One of these shows when you step in it
  const SPLATS = [
    'Fresh, warm and right under your shoe.',
    "That's going in the car with you.",
    'Scrape it off on the grass. All of it.',
    'Should have brought the bags.',
    "Every dog in the park saw that.",
  ];
  // Branch previews unlock every level so they can all be tested
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  const rnd = n => Math.floor(Math.random() * n);

  const CSS = `
  .si { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .si-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .si-stat { flex: 1; min-width: 0; }
  .si-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .si-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; }
  .si-val .gik-i { margin: -6px 4px 0 -2px; }
  .si-val.green { color: var(--green, #4caf6e); }
  .si-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .si-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; }
  .si-stage canvas { display: block; touch-action: none; }
  /* The dog's got something to say */
  .si-toast { position: absolute; left: 50%; top: 5px; transform: translateX(-50%); pointer-events: none; width: max-content; max-width: 94%; z-index: 1;
    display: flex; align-items: center; gap: 7px; background: #fff8ec; border: 2.5px solid #3f230c; color: #3f230c; border-radius: 14px; padding: 5px 12px 5px 8px;
    font-size: 13px; font-weight: 600; line-height: 1.25; text-align: left; box-shadow: 0 4px 0 rgba(0,0,0,0.3); animation: si-toast 0.32s cubic-bezier(.2,1.6,.4,1); }
  @keyframes si-toast { from { transform: translateX(-50%) translateY(-34px) scale(0.6); } }
  .si-toast[hidden] { display: none; }
  @media (prefers-reduced-motion: reduce) { .si-toast { animation: none; } }
  .si-bar { display: flex; gap: 8px; flex-shrink: 0; padding-top: 10px; }
  .si-mode { flex: 1; display: flex; background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.35); border-radius: 12px; padding: 3px; }
  .si-mode button { flex: 1; background: none; border: none; border-radius: 9px; color: var(--muted, #a08060); cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: 7px; white-space: nowrap;
    font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; padding: 5px 6px; }
  .si-mode button:not(.on) img { filter: grayscale(0.7); opacity: 0.7; }
  .si-mode button.on { background: var(--gold, #f5c842); color: #1a1208; }
  .si-tip { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 0.5px; color: var(--muted, #a08060); text-align: center; padding-top: 6px; flex-shrink: 0; }
  .si-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .si-screen > :first-child { margin-top: auto; }
  .si-screen > :last-child { margin-bottom: auto; }
  .si-screen[hidden] { display: none; }
  .si-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.45)); }
  .si-title { font-family: 'Bebas Neue', sans-serif; font-size: min(64px, 15.9vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .si-title.amber { color: #ff9440; }
  .si-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .si-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .si-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 8px; }
  .si-demo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 2px 0 10px; text-align: center; }
  .si-demo img { width: 100%; max-width: 84px; height: auto; margin-bottom: 3px; }
  .si-demo b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .si-demo span { font-family: 'DM Mono', monospace; font-size: 10px; line-height: 1.3; color: var(--muted, #a08060); display: block; }
  .si-levels { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 4px; }
  .si-level { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; cursor: pointer;
    background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.45); border-radius: 16px; padding: 10px 14px; color: inherit; }
  .si-level:disabled { opacity: 0.4; cursor: default; border-color: rgba(224,123,0,0.25); }
  .si-level-n { font-family: 'Bebas Neue', sans-serif; font-size: 34px; color: var(--gold, #f5c842); width: 26px; text-align: center; }
  .si-level-t { flex: 1; min-width: 0; }
  .si-level-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .si-level-t span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .si-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .si-play.locked { background: none; color: var(--muted, #a08060); border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .si-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .si-grid .si-val { font-size: min(32px, 7.6vw); }
  .si-quip { font-size: 15px; line-height: 1.4; margin: -4px 0 14px; opacity: 0.9; }
  .si-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .si-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .si-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .si-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  `;

  function injectCss() {
    if (document.getElementById('si-style')) return;
    const s = document.createElement('style');
    s.id = 'si-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── ART ──
  // Drawn in the arcade's 200 × 200 cartoon box
  const FUR = ['#F2BE7A', '#C98238'], EAR = ['#A9632C', '#6B3714'], BAG = ['#FF9CC8', '#D1437F'];
  // The culprit. wag = -1 to 1
  function dog(c, o) {
    o = o || {};
    const { ink, line, oval, box, shine, eyes, mouth } = K.art, w = o.wag || 0;
    c.save(); c.translate(136, 170); c.rotate(w * 0.5);
    line(c, 'M0 0 Q30 -4 40 -44', K.OUT, 27); line(c, 'M0 0 Q30 -4 40 -44', '#DE9C52', 13); line(c, 'M37 -30 L40 -44', '#FFF6E4', 13);
    c.restore();
    ink(c, 'M56 112 Q36 178 52 190 L148 190 Q164 178 144 112 Z', FUR, 100, 190);
    oval(c, 100, 152, 27, 34, '#FFF3DC');
    for (const s of [-1, 1]) { box(c, 100 + s * 24 - 13, 134, 26, 54, 12, FUR, 7); oval(c, 100 + s * 25, 184, 19, 11, ['#FFF9EC', '#E8D3AE'], 7); line(c, `M${100 + s * 25 - 5} 181 L${100 + s * 25 - 5} 189 M${100 + s * 25 + 5} 181 L${100 + s * 25 + 5} 189`, K.OUT, 3.5); }
    ink(c, 'M62 112 Q100 134 138 112 L140 126 Q100 150 60 126 Z', K.TONES.red, 112, 146, 6);
    oval(c, 100, 142, 10, 10, K.TONES.gold, 5);
    const flop = o.mood === 'glee' ? -w * 0.16 : 0;
    oval(c, 100, 74, 55, 49, FUR, 7);
    oval(c, 124, 66, 23, 25, '#B87434');
    for (const s of [-1, 1]) { c.save(); c.translate(100 + s * 46, 42); c.scale(s, 1); c.rotate(flop); ink(c, 'M-8 -8 Q22 -18 34 18 Q42 58 24 70 Q6 72 2 44 Q-2 18 -14 8 Z', EAR, -14, 70); shine(c, 20, 14, 4, 12, 0.35, -0.3); c.restore(); }
    shine(c, 76, 38, 16, 5, 0.45, -0.3);
    oval(c, 100, 96, 33, 24, ['#FFFAEE', '#EBD5AE'], 6);
    eyes(c, 100, 66, 45, 15, 17, { look: o.look, shut: o.shut || (o.mood === 'strain' ? 1 : 0), happy: o.mood === 'glee', lid: o.mood === 'smug' ? 0.4 : 0, pupil: o.mood === 'wow' ? 0.32 : 0.52, skin: '#DFA45C' });
    oval(c, 100, 84, 11, 8, ['#4A3020', '#1A1208'], 4); shine(c, 97, 81, 3.5, 1.8, 0.8);
    mouth(c, 100, 97, 34, 13, { glee: 'laugh', wow: 'o', strain: 'grit', smug: 'smirk', sad: 'sad' }[o.mood] || 'tongue');
  }
  // Your shoe. Clean, for now.
  function shoe(c, o) {
    o = o || {};
    const { ink, line, box, shine } = K.art;
    ink(c, 'M52 70 L44 6 Q72 -4 104 6 L100 66 Z', ['#FFFFFF', '#D9E2EA'], 0, 70);
    line(c, 'M48 24 Q74 16 102 24', '#E5484D', 7); line(c, 'M50 38 Q74 30 101 38', '#59AEE0', 7);
    ink(c, 'M20 136 Q14 76 36 58 Q70 74 104 56 Q116 88 150 96 Q184 104 184 136 Z', ['#FFFFFF', '#D3DBE4'], 56, 136);
    ink(c, 'M146 96 Q184 104 184 136 L134 136 Q132 110 146 96 Z', K.TONES.red, 96, 136, 6);
    ink(c, 'M20 136 Q15 92 28 68 Q46 80 50 136 Z', K.TONES.red, 68, 136, 6);
    line(c, 'M64 132 Q78 108 112 104 M82 134 Q94 118 122 114', '#E5484D', 7);
    line(c, 'M100 72 L118 66 M108 84 L128 78 M120 94 L138 87', K.OUT, 11); line(c, 'M100 72 L118 66 M108 84 L128 78 M120 94 L138 87', '#FFE98A', 5);
    box(c, 12, 130, 178, 27, 12, ['#FFFFFF', '#B8C3CE'], 7);
    line(c, 'M34 147 L34 154 M58 147 L58 154 M82 147 L82 154 M106 147 L106 154 M130 147 L130 154 M154 147 L154 154', '#7F8D9C', 4);
    shine(c, 60, 92, 4, 12, 0.9, 0.2); shine(c, 160, 110, 9, 4, 0.7, 0.4);
  }
  // A knotted doggy bag
  function bag(c, o) {
    const { ink, line, oval, shine } = K.art;
    for (const s of [-1, 1]) ink(c, `M100 58 Q${100 + s * 14} 20 ${100 + s * 46} 14 Q${100 + s * 52} 44 ${100 + s * 14} 66 Z`, BAG, 10, 66);
    ink(c, 'M80 64 Q100 54 120 64 Q168 92 166 144 Q164 184 100 184 Q36 184 34 144 Q32 92 80 64 Z', BAG, 58, 184);
    oval(c, 100, 62, 22, 10, ['#FFB9D8', '#D1437F'], 6);
    line(c, 'M84 78 Q70 96 66 116 M118 78 Q132 94 136 112', '#B02E68', 5, 0.55);
    // Bone on the front
    c.save(); c.translate(100, 134); c.rotate(-0.35);
    for (const s of [-1, 1]) { oval(c, s * 24, -8, 11, 11, '#fff'); oval(c, s * 24, 8, 11, 11, '#fff'); }
    c.fillStyle = '#fff'; c.fillRect(-24, -8, 48, 16);
    c.restore();
    shine(c, 58, 122, 6, 22, 0.55, 0.2);
  }
  // Pictures for the instructions
  function demo(c, o) {
    const { box, line } = K.art, L = LEVELS[0];
    const turf = (x, y, s) => { box(c, x, y, s, s, 10, ['#8EDB70', '#5DB955'], 6); line(c, `M${x + s * 0.25} ${y + s * 0.75} l-4 -12 M${x + s * 0.32} ${y + s * 0.75} l3 -15`, '#3E8F3E', 5, 0.7); };
    const dirt = (x, y, s) => box(c, x, y, s, s, 10, ['#EBD6A8', '#DCC08C'], 6);
    if (o.k === 0) { turf(24, 56, 132); K.at(c, 112, 74, 136, x => shoe(x), { rot: -0.2 }); }
    else if (o.k === 1) {
      dirt(100, 100, 82); K.words(c, '2', 141, 146, 74, NUM_INK[2], { lw: 15 });
      turf(14, 14, 82); turf(100, 14, 82); turf(14, 100, 82);
      K.at(c, 55, 55, 72, x => K.art.poo(x, { mood: 'cheeky' }), { bold: 1.2 }); K.at(c, 141, 55, 72, x => K.art.poo(x, { mood: 'smug' }), { bold: 1.2 });
    } else { turf(24, 44, 142); K.at(c, 98, 104, 122, x => bag(x)); }
  }

  // ── PARK ──
  // Poos go down on the first step, never on or next to it, so the first step always opens some grass.
  function plant(L, safeR, safeC) {
    const n = L.cols * L.rows, poo = new Uint8Array(n);
    const spots = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / L.cols), c = i % L.cols;
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      spots.push(i);
    }
    for (let k = 0; k < L.poos && spots.length; k++) poo[spots.splice(rnd(spots.length), 1)[0]] = 1;
    return poo;
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, lerp, clock, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="si">
        <div class="si-hud">
          <div class="si-stat"><div class="si-lbl">Poos left</div><div class="si-val">${K.pic('poo', 24, { mood: 'cheeky' })}<span data-left>0</span></div></div>
          <div class="si-stat"><div class="si-lbl">Time</div><div class="si-val" data-time>0:00</div></div>
          <div class="si-stat"><div class="si-lbl">Paid to play</div><div class="si-val green" data-paid>$0.00</div></div>
          <button type="button" class="si-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="si-stage">
          <canvas></canvas>
          <div class="si-toast" hidden></div>
          <div class="gik-msg" data-msg hidden></div>
        </div>
        <div class="si-bar">
          <div class="si-mode" role="group" aria-label="Tap does">
            <button type="button" data-mode="step">${K.pic(shoe, 28, {}, 'si-shoe')}Step</button>
            <button type="button" data-mode="bag">${K.pic(bag, 28, {}, 'si-bag')}Bag it</button>
          </div>
        </div>
        <div class="si-tip" data-tip></div>
        <div class="si-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      stage: $('.si-stage'), canvas: $('canvas'), toast: $('.si-toast'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      left: $('[data-left]'), time: $('[data-time]'), paid: $('[data-paid]'), tip: $('[data-tip]'),
      modes: root.querySelectorAll('[data-mode]'),
    };
    sound.prime(['thud', 'pop', 'swish', 'whoosh', 'snap', 'tap', 'splat', 'squelch', 'woof', 'win', 'lose', 'start', 'sparkle', 'nope']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d');
    const fx = K.fx(20);

    let T = 30, SW = 0, SH = 0, ox = 0, oy = 0, dpr = 1, bg = null, spr = null;
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], poo: null, open: null, bag: null, nums: null,
      secs: 0, started: false, opened: 0, bags: 0, boom: -1, mode: K.load(MODE_KEY, 'step'), press: -1, pressT: 0,
      t: 0, at: null, bagAt: null, upAt: null, shoes: [], mood: '', moodT: 0, eye: [0, 0.6], bloom: 0, by: 0,
    };
    let alive = true, timer = 0, last = 0, toastTimer = 0, frame = null, was = 0, drawn = 0, endTimer = 0, hud = {};
    // The same square always gets the same bit of decoration
    const hash = i => { let h = Math.imul(i + 1 + g.lv * 977, 0x9E3779B1); h = Math.imul(h ^ h >>> 15, 0x85EBCA6B); h = Math.imul(h ^ h >>> 13, 0xC2B2AE35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

    // ── LAYOUT ──
    function layout() {
      if (!g.open) return;
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const { cols, rows } = g.L;
      SW = Math.floor(r.width); SH = Math.floor(r.height);
      T = Math.max(20, Math.floor(Math.min((SW - 14) / cols, (SH - 14) / rows)));
      const spare = SH - T * rows;
      // Tall phones get the park itself over the top of the lawn
      ox = Math.round((SW - T * cols) / 2); oy = Math.round(spare < 64 ? spare / 2 : spare - clamp(spare * 0.2, 9, 40));
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      el.canvas.width = Math.floor(SW * dpr); el.canvas.height = Math.floor(SH * dpr);
      el.canvas.style.width = SW + 'px'; el.canvas.style.height = SH + 'px';
      fx.unit = T * 0.5;
      const k = T * dpr;
      spr = {
        turf: [0, 1].map(o => [0, 1, 2, 3].map(v => turf(o, v))),
        num: NUM_INK.map((col, n) => { const s = document.createElement('canvas'); s.width = s.height = Math.ceil(k); if (n) K.words(s.getContext('2d'), String(n), k / 2, k * 0.55, k * 0.74, col, { lw: k * 0.17 }); return s; }),
        bag: K.spr(k * 1.1, bag, { bold: 1.35 }), poo: ['cheeky', 'glee', 'smug'].map(m => K.spr(k * 1.1, c => art.poo(c, { mood: m }), { bold: 1.35 })),
        flat: K.spr(k * 1.5, c => { c.translate(0, 60); c.scale(1, 0.68); art.poo(c, { mood: 'dizzy' }); }, { bold: 1.1 }),
        shoe: K.spr(k * 1.9, shoe, { bold: 1.1 }), fly: [-1, 1].map(f => K.spr(k * 0.5, c => art.fly(c, { flap: f }), { bold: 1.8 })),
        flower: [['#FFFFFF', '#F5C842'], ['#FF9CC8', '#FFF3B0'], ['#C7A5F0', '#FFE98A'], ['#FFD84D', '#E07B00']].map(([p, m]) => K.spr(k * 0.62, c => art.flower(c, { petal: p, mid: m }), { bold: 1.5 })),
      };
      paintPark();
      draw();
      run();
    }
    // One square of lawn. odd = which of the two greens, v = what's growing in it
    function turf(odd, v) {
      const s = document.createElement('canvas'), k = T * dpr;
      s.width = s.height = Math.ceil(k);
      const c = s.getContext('2d'), [a, b] = g.L.turf[odd];
      c.scale(k, k);
      c.fillStyle = art.shade(c, [a, b], 0, 1); c.fillRect(0, 0, 1.01, 1.01);
      c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, 0, 1.01, 0.06);
      c.fillStyle = 'rgba(20,60,20,0.2)'; c.fillRect(0, 0.92, 1.01, 0.1);
      const blade = (x, y, h) => { c.beginPath(); c.moveTo(x - 0.07, y); c.quadraticCurveTo(x - 0.1, y - h * 0.5, x - 0.12, y - h * 0.75); c.moveTo(x, y); c.lineTo(x + 0.01, y - h); c.moveTo(x + 0.07, y); c.quadraticCurveTo(x + 0.09, y - h * 0.5, x + 0.13, y - h * 0.7); c.lineWidth = 0.045; c.lineCap = 'round'; c.strokeStyle = 'rgba(24,84,36,0.42)'; c.stroke(); };
      [[[0.27, 0.8, 0.22], [0.72, 0.42, 0.18]], [[0.7, 0.82, 0.22]], [[0.3, 0.44, 0.18], [0.76, 0.84, 0.2]], [[0.5, 0.72, 0.24]]][v].forEach(p => blade(...p));
      if (v === 1) for (const [x, y] of [[0.3, 0.38], [0.42, 0.52]]) { c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.257) * 0.05, y + Math.sin(i * 1.257) * 0.05, 0.036, 0, TAU); c.fill(); } c.fillStyle = '#F5C842'; c.beginPath(); c.arc(x, y, 0.034, 0, TAU); c.fill(); }
      return s;
    }
    // Sky, hills, trees and the lawn the squares are cut into. Drawn once.
    function paintPark() {
      bg = document.createElement('canvas');
      bg.width = Math.ceil(SW * dpr); bg.height = Math.ceil(SH * dpr);
      const c = bg.getContext('2d'), L = g.L, { cols, rows } = L, bw = T * cols, bh = T * rows;
      c.scale(dpr, dpr);
      const [ga, gb] = L.turf[1], line = oy > 60 ? oy * 0.66 : -20;
      if (line > 0) {
        c.fillStyle = art.shade(c, L.sky, 0, line + 10); c.fillRect(0, 0, SW, line + 20);
        const sx = SW * 0.2, sy = line * 0.42, r = Math.min(24, line * 0.24), glow = c.createRadialGradient(sx, sy, r, sx, sy, r * 3.2);
        glow.addColorStop(0, 'rgba(255,250,200,0.65)'); glow.addColorStop(1, 'rgba(255,250,200,0)'); c.fillStyle = glow; c.fillRect(0, 0, SW, line + 20);
        K.at(c, sx, sy, r * 2.3, x => { art.oval(x, 100, 100, 88, 88, ['#FFF3A0', '#FFC93C'], 7); art.face(x, 100, 88, 1.15, { mood: 'smile', skin: '#FFE27A' }); }, { bold: 1.5 });
        // Far hills, then trees along the back of the lawn
        for (const [y, a, col] of [[line - 14, 16, 0.5], [line - 4, 10, 0.8]]) {
          c.save(); c.globalAlpha = col; c.beginPath(); c.moveTo(0, SH); for (let x = 0; x <= SW + 8; x += 8) c.lineTo(x, y - Math.sin(x * 0.018 + y) * a); c.lineTo(SW, SH); c.fillStyle = art.shade(c, [ga, gb], y - a, y + 40); c.fill(); c.restore();
        }
        const trees = Math.round(SW / 60);
        for (let i = 0; i <= trees; i++) {
          const x = i * (SW / trees) + (hash(i + 900) - 0.5) * 24, s = 40 + hash(i + 940) * 26;
          if (Math.abs(x - SW * 0.68) < 44) continue; // the dog sits here
          K.at(c, x, line + 12, s, t => { t.save(); art.ink(t, 'M86 120 L84 196 L116 196 L114 120 Z', K.TONES.wood, 120, 196); art.puffs(t, [[60, 104, 32], [140, 104, 32], [70, 66, 34], [130, 66, 34], [100, 44, 32], [100, 96, 42]], L.tree, 14, 140); art.shine(t, 74, 48, 16, 7, 0.4, -0.5); t.restore(); }, { foot: true, bold: 1.35 });
        }
      }
      // The lawn
      c.beginPath(); c.moveTo(-5, SH + 5); c.lineTo(-5, line + 8); for (let x = 0; x <= SW + 8; x += 8) c.lineTo(x, line + 8 + Math.sin(x * 0.03) * 2.5); c.lineTo(SW + 5, SH + 5); c.closePath();
      c.fillStyle = art.shade(c, [ga, gb], line, line + 90); c.fill();
      if (line > 0) { c.strokeStyle = 'rgba(30,80,40,0.5)'; c.lineWidth = 2; c.stroke(); }
      c.strokeStyle = 'rgba(24,84,36,0.35)'; c.lineWidth = 1.6; c.lineCap = 'round';
      for (let i = 0; i < 46; i++) { const x = hash(i + 300) * SW, y = line + 22 + hash(i + 400) * (SH - line - 26); c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 4.5, y - 5); c.moveTo(x, y); c.lineTo(x, y - 7); c.moveTo(x + 3, y); c.lineTo(x + 5, y - 5); c.stroke(); }
      for (let i = 0; i < 16; i++) { const x = hash(i + 500) * SW, y = line + 26 + hash(i + 600) * (SH - line - 30); K.at(c, x, y, 11, t => art.flower(t, { petal: ['#fff', '#FF9CC8', '#FFE25A'][i % 3], mid: '#F5A21E' }), { bold: 1.9 }); }
      // A sign nobody reads
      if (line > 0 && oy > 84) K.at(c, SW * 0.24, oy - 4, Math.min(92, oy * 0.66), t => {
        art.ink(t, 'M90 90 L90 196 L110 196 L110 90 Z', K.TONES.wood, 90, 196);
        c.save(); art.box(t, 14, 34, 172, 78, 10, ['#F1C98C', '#C08848'], 7); c.restore();
        t.fillStyle = '#5A3114'; t.font = "31px 'Bebas Neue', sans-serif"; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('YOUR DOG,', 100, 60); t.fillText('YOUR MESS', 100, 90);
      }, { foot: true, bold: 1.3 });
      // Turned soil round the squares
      c.fillStyle = 'rgba(20,50,20,0.28)'; art.box(c, ox - 5, oy - 2, bw + 10, bh + 11, 11, null, 0); c.fill();
      art.box(c, ox - 5, oy - 5, bw + 10, bh + 10, 11, ['#9A6233', '#6B3E1B'], 2.6);
    }

    // ── DRAW ──
    const cx = i => ox + (i % g.L.cols + 0.5) * T, cy = i => oy + (Math.floor(i / g.L.cols) + 0.5) * T;
    const isUp = i => g.open[i] && g.t >= g.at[i]; // opened, and the ripple has reached it
    function draw() {
      if (!alive || !g.open || !bg) return;
      const { cols, rows } = g.L, n = cols * rows, t = g.t, over = g.state === 'lost';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(bg, 0, 0, SW, SH);
      ctx.save();
      fx.shove(ctx);
      if (oy > 60) {
        for (let i = 0; i < 2; i++) { const x = ((t * (5 + i * 3) + i * 210 + 90) % (SW + 120)) - 60; K.at(ctx, still ? SW * (0.45 + i * 0.4) : x, oy * (0.2 + i * 0.12), 62 - i * 14, c => { art.puffs(c, [[54, 112, 28], [146, 112, 28], [82, 86, 32], [124, 90, 28], [100, 118, 30]], ['#FFFFFF', '#DCEBF5'], 56, 148, 5); }); }
        drawDog(t);
      }
      // Dirt, with a shadow under the edge of the turf
      const r0 = ox, y0 = oy, edge = new Path2D(), dark = new Path2D();
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / cols), c = i % cols, x = r0 + c * T, y = y0 + r * T;
        if (!isUp(i)) { ctx.drawImage(spr.turf[(r + c) % 2][hash(i) < 0.42 ? 0 : hash(i) < 0.6 ? 1 : hash(i) < 0.84 ? 2 : 3], x, y, T, T); if (i === g.press) { ctx.fillStyle = 'rgba(20,60,20,0.28)'; ctx.fillRect(x, y, T, T); } continue; }
        ctx.fillStyle = (r + c) % 2 ? '#E2C894' : '#EDD9AE'; ctx.fillRect(x, y, T, T);
        if (hash(i + 77) < 0.3) { ctx.fillStyle = 'rgba(120,80,30,0.22)'; ctx.beginPath(); ctx.arc(x + T * (0.2 + hash(i + 78) * 0.6), y + T * (0.72 + hash(i + 79) * 0.16), T * 0.035, 0, TAU); ctx.arc(x + T * (0.2 + hash(i + 80) * 0.6), y + T * 0.18, T * 0.028, 0, TAU); ctx.fill(); }
        if (r && !isUp(i - cols)) { dark.rect(x, y, T, T * 0.17); edge.moveTo(x, y); edge.lineTo(x + T, y); }
        if (c && !isUp(i - 1)) { dark.rect(x, y, T * 0.08, T); edge.moveTo(x, y); edge.lineTo(x, y + T); }
        if (r < rows - 1 && !isUp(i + cols)) { edge.moveTo(x, y + T); edge.lineTo(x + T, y + T); }
        if (c < cols - 1 && !isUp(i + 1)) { edge.moveTo(x + T, y); edge.lineTo(x + T, y + T); }
      }
      ctx.fillStyle = 'rgba(90,50,10,0.26)'; ctx.fill(dark);
      ctx.strokeStyle = K.OUT; ctx.lineWidth = Math.max(1.6, T * 0.055); ctx.lineCap = 'round'; ctx.stroke(edge);
      art.box(ctx, ox, oy, T * cols, T * rows, 6, null, 2.2);

      // Numbers, bags, poos, and bits of turf on their way out
      for (let i = 0; i < n; i++) {
        const x = cx(i), y = cy(i), up = isUp(i), since = t - g.at[i];
        if (up) {
          if (i === g.boom) { drawBoom(x, y, t); continue; }
          if (g.nums[i] && !g.poo[i]) {
            const q = still ? 1 : clamp((since - 0.05) / 0.26, 0, 1);
            if (q > 0) K.stamp(ctx, spr.num[g.nums[i]], x, y, T, { sx: q < 1 ? ease.back(q) : 1, sy: q < 1 ? ease.back(q) : 1 });
          }
          if (g.bloom && !g.nums[i]) { const d = Math.hypot(x - g.by[0], y - g.by[1]) / T, q = still ? 1 : clamp((t - g.bloom - d * 0.05) / 0.4, 0, 1); if (q > 0) K.stamp(ctx, spr.flower[Math.floor(hash(i + 30) * 4)], x, y, T * 0.62, { sx: ease.back(q), sy: ease.back(q), rot: still ? 0 : Math.sin(t * 2 + i) * 0.14 }); }
          if (!still && since < 0.34) { const q = since / 0.34, s = hash(i + 5) < 0.5 ? -1 : 1; K.stamp(ctx, spr.turf[i % 2][0], x + s * q * T * 0.3, y - Math.sin(q * 2.2) * T * 0.8, T * (0.8 - q * 0.5), { rot: s * q * 2.4 }); }
          continue;
        }
        if (g.bag[i]) {
          const q = still ? 1 : clamp((t - g.bagAt[i]) / 0.34, 0, 1), sq = q < 1 ? 1 - Math.sin(q * Math.PI * 2) * 0.22 * (1 - q) : 1, hop = g.bloom && !still ? Math.abs(Math.sin(t * 8 + i)) * T * 0.12 : 0;
          art.oval(ctx, x, y + T * 0.37, T * 0.32, T * 0.08, 'rgba(10,50,10,0.35)');
          K.stamp(ctx, spr.bag, x, y + T * 0.42 - hop - (1 - ease.out(q)) * T * 0.9, T * 0.98, { foot: true, sx: 2 - sq, sy: sq });
          if (over && !g.poo[i] && t > g.upAt[i]) { // bagged nothing
            const d = T * 0.28, cross = () => { ctx.beginPath(); ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d); ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d); ctx.stroke(); };
            ctx.strokeStyle = K.OUT; ctx.lineWidth = T * 0.22; cross(); ctx.strokeStyle = '#FF5A50'; ctx.lineWidth = T * 0.12; cross();
          }
        } else if (over && g.poo[i]) {
          const q = still ? 1 : clamp((t - g.upAt[i]) / 0.34, 0, 1);
          if (q > 0) { K.stamp(ctx, spr.poo[i % 3], x, y + T * 0.42 - (still ? 0 : Math.abs(Math.sin(t * 7 + i)) * T * 0.07), T * 0.98, { foot: true, sx: ease.back(q), sy: ease.back(q) }); if (i % 3 === 0) drawFly(x, y, t, i); }
        }
      }
      // Holding on: a ring fills up until it goes in the bag
      if (g.press >= 0 && t - g.pressT > 0.1) {
        const q = clamp((t - g.pressT - 0.1) / (HOLD_MS / 1000 - 0.1), 0, 1), x = cx(g.press), y = cy(g.press);
        ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, T * 0.78, 0, TAU); ctx.strokeStyle = 'rgba(40,20,5,0.45)'; ctx.lineWidth = T * 0.2; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, T * 0.78, -TAU / 4, -TAU / 4 + TAU * q); ctx.strokeStyle = (g.mode === 'bag') ? '#FFF6DF' : '#FF9CC8'; ctx.lineWidth = T * 0.12; ctx.stroke();
      }
      for (const s of g.shoes) {
        // Down, squash, and off again
        const q = s.t, drop = clamp(q / 0.08, 0, 1), lift = clamp((q - 0.16) / 0.2, 0, 1), sq = q > 0.08 && q < 0.16 ? 0.86 : 1;
        K.stamp(ctx, spr.shoe, s.x + T * 0.1, s.y + T * 0.42 - (1 - drop) * T * 1.5 - ease.in(lift) * T * 1.4, T * 1.75, { foot: true, sx: 2 - sq, sy: sq, rot: -0.22 * (1 - drop) - lift * 0.35, alpha: 1 - lift * lift });
      }
      fx.draw(ctx);
      ctx.restore();
    }
    // The one you found
    function drawBoom(x, y, t) {
      const q = still ? 1 : clamp((t - g.at[g.boom]) / 0.16, 0, 1), s = ease.out(q);
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.beginPath();
      for (let i = 0; i < 14; i++) { const a = i * TAU / 14, r = T * (i % 2 ? 0.72 : 1.05 + (i * 5 % 7) * 0.06); const m = a + TAU / 28; ctx.quadraticCurveTo(Math.cos(a) * r * 1.1, Math.sin(a) * r, Math.cos(m) * T * 0.8, Math.sin(m) * T * 0.76); }
      ctx.closePath(); ctx.strokeStyle = K.OUT; ctx.lineWidth = T * 0.13; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = art.shade(ctx, ['#A9642F', '#6E3E1A'], -T, T); ctx.fill();
      ctx.restore();
      K.stamp(ctx, spr.flat, x, y + T * 0.36, T * 1.5, { foot: true, sx: 1 + (still ? 0 : Math.sin(t * 9) * 0.03) });
      drawFly(x, y - T * 0.5, t, 1); drawFly(x + T * 0.3, y - T * 0.2, t, 4);
    }
    function drawFly(x, y, t, seed) {
      const a = still ? seed : t * 3.4 + seed * 2.1;
      K.stamp(ctx, spr.fly[still ? 0 : Math.floor(t * 22 + seed) % 2], x + Math.cos(a) * T * 0.62, y - T * 0.34 + Math.sin(a * 1.7) * T * 0.26, T * 0.46, { rot: Math.cos(a) * 0.3 });
    }
    function drawDog(t) {
      const mood = g.moodT > t ? g.mood : '', size = Math.min(112, oy * 0.84), happy = mood === 'glee', hop = happy && !still ? Math.abs(Math.sin(t * 9)) * 14 : 0;
      const wag = still ? 0.2 : Math.sin(t * (happy ? 22 : 9)) * (mood === 'wow' ? 0.1 : 1), pant = still ? 0 : Math.sin(t * 9) * 0.012;
      art.oval(ctx, SW * 0.68, oy - 5, size * 0.36, 5, 'rgba(20,60,20,0.3)');
      K.at(ctx, SW * 0.68, oy - 2 - hop, size, c => dog(c, { mood, wag, look: g.eye, shut: art.blink(t, 2) }), { foot: true, sy: 1 + pant, sx: 1 - pant });
    }

    // Runs flat out while something's moving, and ticks over slowly when nothing is
    function run() {
      if (frame || !alive || g.state === 'title') return;
      was = performance.now();
      frame = requestAnimationFrame(loop);
    }
    function loop(now) {
      frame = null;
      if (!alive || g.state === 'title') return;
      const dt = Math.max(0, Math.min(0.05, (now - was) / 1000)), slow = !fx.busy && !g.shoes.length && g.press < 0 && g.t > g.calm;
      if (!slow || now - drawn > 62) {
        const step = slow ? Math.max(0, Math.min(0.12, (now - was) / 1000)) : dt;
        was = now; drawn = now;
        g.t += step;
        fx.step(step);
        for (const s of g.shoes) s.t += step;
        g.shoes = g.shoes.filter(s => s.t < 0.36);
        draw();
      }
      if (!still || !slow) frame = requestAnimationFrame(loop);
    }
    // Keep it lively for this many more seconds
    const stir = secs => { g.calm = Math.max(g.calm || 0, g.t + secs); run(); };
    const redraw = () => { stir(0.05); if (still) draw(); };
    function react(mood, secs) { g.mood = mood; g.moodT = g.t + secs; }

    function renderHud() {
      const n = g.L.poos - g.bags;
      if (hud.n !== n) { el.left.textContent = n; if (hud.n != null) K.ui.bump(el.left); hud.n = n; }
      el.time.textContent = clock(g.secs);
      el.paid.textContent = '$' + (hourly() * g.secs / 3600).toFixed(2);
    }
    function renderMode() {
      el.modes.forEach(b => { const on = b.dataset.mode === g.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      el.tip.textContent = g.mode === 'step' ? 'Tap to step · hold to bag a poo' : 'Tap to bag a poo · hold to step';
    }
    function toast(text, ms) {
      clearTimeout(toastTimer);
      el.toast.innerHTML = K.pic(dog, 32, { mood: 'smug' }, 'si-dog');
      el.toast.appendChild(document.createElement('span')).textContent = text;
      el.toast.hidden = false;
      toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms || 2200);
    }

    // ── GAME ──
    const around = i => {
      const { cols, rows } = g.L, r = Math.floor(i / cols), c = i % cols, out = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) out.push(rr * cols + cc);
      }
      return out;
    };

    function startLevel(i) {
      sound.init();
      clearTimeout(endTimer);
      g.lv = i; g.L = LEVELS[i];
      const n = g.L.cols * g.L.rows;
      g.poo = null; g.open = new Uint8Array(n); g.bag = new Uint8Array(n); g.nums = new Uint8Array(n);
      g.at = new Float32Array(n); g.bagAt = new Float32Array(n); g.upAt = new Float32Array(n);
      g.secs = 0; g.started = false; g.opened = 0; g.bags = 0; g.boom = -1; g.press = -1;
      g.t = 0; g.calm = 0; g.shoes = []; g.mood = ''; g.moodT = 0; g.bloom = 0; g.eye = [0, 0.6]; hud = {};
      fx.clear();
      el.toast.hidden = el.msg.hidden = true;
      el.screen.hidden = true;
      g.state = 'play';
      renderHud();
      renderMode();
      layout();
      sound.play('start'); sound.play('woof', { delay: 0.35, vol: 0.7 });
      toast('First step is always safe. Woof.', 2000);
      last = performance.now();
      clearInterval(timer);
      timer = setInterval(tickClock, 250);
      stir(0.5);
    }

    function tickClock() {
      const now = performance.now();
      // A locked phone or a long pause doesn't count
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      if (g.state === 'play' && g.started && document.visibilityState === 'visible') g.secs += dt;
      renderHud();
    }

    // Opens a square; an empty one (no poos around) opens everything around it too.
    // from = where the foot went down: the rest ripple out from there.
    function reveal(i, from) {
      const stack = [i];
      let n = 0;
      while (stack.length) {
        const k = stack.pop();
        if (g.open[k] || g.bag[k]) continue;
        g.open[k] = 1; n++;
        const d = Math.hypot(cx(k) - cx(from), cy(k) - cy(from)) / T;
        g.at[k] = still ? 0 : g.t + 0.07 + d * 0.042;
        if (g.poo[k]) continue;
        g.opened++;
        if (!g.nums[k]) around(k).forEach(j => { if (!g.open[j]) stack.push(j); });
      }
      return n;
    }
    // A foot comes down
    function stomp(i) {
      g.eye = [clamp((cx(i) - SW * 0.68) / (SW * 0.4), -1, 1), clamp((cy(i) - oy) / (T * 6), 0.2, 1)];
      if (!still) g.shoes.push({ x: cx(i), y: cy(i), t: 0 });
      sound.play('thud', { vol: 0.6 });
      fx.burst('bit', cx(i), cy(i) + T * 0.3, 7, { speed: 9, arc: 2.6, size: 0.17, life: 0.5, cols: [g.L.turf[0][0], g.L.turf[1][1], '#9A6233'] });
    }
    function opened(i, n) {
      if (n > 6) {
        sound.play('whoosh', { vol: 0.5 });
        for (let k = 0; k < Math.min(7, Math.sqrt(n)); k++) sound.climb('pop', k, { delay: 0.05 + k * 0.05, vol: 0.4 });
      } else { sound.play('swish', { vol: 0.5 }); if (g.nums[i]) sound.climb('pop', g.nums[i] - 1, { delay: 0.06, vol: 0.55 }); }
      stir(1.2);
    }

    function step(i) {
      if (g.bag[i]) { sound.play('nope', { vol: 0.5 }); return; }
      if (!g.poo) {
        g.poo = plant(g.L, Math.floor(i / g.L.cols), i % g.L.cols);
        for (let k = 0; k < g.poo.length; k++) g.nums[k] = around(k).reduce((s, j) => s + g.poo[j], 0);
        g.started = true;
        last = performance.now();
      }
      if (g.open[i]) { chord(i); return; }
      if (g.poo[i]) { lose(i); return; }
      stomp(i);
      const n = reveal(i, i);
      if (n > 14) react('wow', 0.9);
      opened(i, n);
      afterMove(i);
    }

    // Tapping a number that already has that many bags around it steps on the rest
    function chord(i) {
      if (!g.nums[i]) return;
      const ns = around(i);
      if (ns.filter(j => g.bag[j]).length !== g.nums[i]) return;
      const hit = ns.find(j => !g.open[j] && !g.bag[j] && g.poo[j]);
      if (hit !== undefined) { lose(hit); return; }
      let n = 0;
      ns.forEach(j => { if (!g.open[j] && !g.bag[j]) n += reveal(j, i); });
      if (!n) return;
      stomp(i);
      opened(i, Math.max(7, n));
      afterMove(i);
    }

    function toggleBag(i) {
      if (g.open[i]) return;
      g.bag[i] = g.bag[i] ? 0 : 1;
      g.bags += g.bag[i] ? 1 : -1;
      g.bagAt[i] = g.t;
      if (g.bag[i]) { sound.play('snap'); sound.play('pop', { delay: 0.1, rate: 0.8 }); buzz(15); react('smug', 0.9); fx.burst('star', cx(i), cy(i), 4, { speed: 8, size: 0.26, life: 0.5, col: '#FF9CC8' }); }
      else { sound.play('pop', { rate: 1.3 }); fx.burst('puff', cx(i), cy(i), 4, { speed: 5, size: 0.4, life: 0.4, grav: 0, drag: 3, col: '#FFE3F0' }); }
      renderHud();
      stir(0.6);
      if (still) draw();
    }

    function afterMove(i) {
      renderHud();
      redraw();
      const safe = g.L.cols * g.L.rows - g.L.poos;
      if (g.opened >= safe) win(i);
    }

    function lose(i) {
      g.state = 'lost';
      el.toast.hidden = true;
      g.boom = i;
      g.open[i] = 1;
      g.at[i] = still ? 0 : g.t + 0.08;
      clearInterval(timer);
      if (!still) g.shoes.push({ x: cx(i), y: cy(i), t: 0 });
      sound.play('splat', { delay: 0.07 }); sound.play('squelch', { delay: 0.12, rate: 0.7 }); buzz([60, 40, 120]);
      // The rest come out to have a look
      for (let k = 0; k < g.poo.length; k++) { const d = Math.hypot(cx(k) - cx(i), cy(k) - cy(i)) / T; g.upAt[k] = still ? 0 : g.t + 0.45 + d * 0.06; }
      for (let k = 0; k < 6; k++) sound.climb('pop', k, { delay: 0.5 + k * 0.1, vol: 0.4 });
      sound.play('woof', { delay: 0.75 }); sound.play('woof', { delay: 1.0, rate: 1.1 });
      g.eye = [clamp((cx(i) - SW * 0.68) / (SW * 0.4), -1, 1), 0.8]; react('wow', 0.7);
      stir(3);
      if (still) draw();
      setTimeout(() => {
        if (!alive || g.state !== 'lost') return;
        fx.burst('blob', cx(i), cy(i), 22, { col: '#8A4F22', speed: 22, size: 0.36, life: 0.9 }); fx.burst('puff', cx(i), cy(i), 5, { speed: 7, size: 0.7, life: 0.8, grav: -4, drag: 2, col: '#D4F07A' }); fx.kick(8);
        K.ui.flash(el.msg, 'Squelch!', 'bad', 1100, (cy(i) > SH * 0.5 ? cy(i) - T * 2.4 : cy(i) + T * 2.4) / SH * 100 + '%');
      }, still ? 0 : 80);
      setTimeout(() => { if (alive && g.state === 'lost') react('glee', 3); }, 700);
      endTimer = setTimeout(() => { if (alive) loseScreen(); }, 1950);
    }

    // ── SCREENS ──
    const progress = () => K.load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    const starsFor = (L, secs) => secs <= L.par ? 3 : secs <= L.par * 2 ? 2 : 1;
    const endButtons = (again, ghost) => `
        <button type="button" class="si-btn ${ghost ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} ${again}</button>
        <button type="button" class="si-link" data-levels>${K.ui.icon('levels')}All levels</button>
        <button type="button" class="si-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`;
    function wireEnd(extra) {
      const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
      on('[data-again]', () => startLevel(g.lv));
      on('[data-levels]', () => { sound.play('pop'); titleScreen(); });
      on('[data-exit]', () => opts.onExit && opts.onExit());
      if (extra) extra(on);
    }

    function titleScreen() {
      g.state = 'title';
      clearInterval(timer);
      clearTimeout(endTimer);
      const p = progress();
      const open = i => preview || i <= p.unlocked;
      const pic = (k, name, desc) => `<div>${K.pic(demo, 84, { k }, 'si-demo')}<b>${name}</b><span>${desc}</span></div>`;
      K.ui.show(el.screen, `
        <div class="si-hero"><img class="game-hero-art gik-idle" src="icons/games/step-in-it.svg" alt="" width="112" height="112"></div>
        <div class="si-title gik-title">Step In It</div>
        <div class="si-sub">Cross the dog park, keep your shoes clean</div>
        <div class="si-levels">
          ${LEVELS.map((L, i) => `<button type="button" class="si-level" data-lv="${i}" ${open(i) ? '' : 'disabled'}>
            <div class="si-level-n gik-num">${i + 1}</div>
            <div class="si-level-t"><b>${L.name}</b><span>${open(i) ? L.sub + (p.best[i] ? ' · best ' + clock(p.best[i]) : '') : 'Clear level ' + i + ' first'}</span></div>
            ${p.stars[i] ? K.ui.stars(p.stars[i]) : ''}
            ${open(i) ? `<div class="si-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="si-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
          </button>`).join('')}
        </div>
        <div class="si-box" style="margin-top:8px">
          <div class="si-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="si-demo">${pic(0, 'Tap', 'to step on the grass')}${pic(1, 'Numbers', 'poos touching that square')}${pic(2, 'Hold', 'to bag a poo')}</div>
          <div class="si-instr-text">A number tells you how many dog poos are hiding in the 8 squares around it. Sure there's one there? Bag it. Tap a number with all its poos bagged to step round them fast.</div>
          <div class="si-instr-text">Uncover every clean square to win. Step in one and it's all over your shoe.</div>
        </div>`);
      el.screen.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lv); });
    }

    function win(i) {
      g.state = 'won';
      el.toast.hidden = true;
      clearInterval(timer);
      // Bag whatever's left so the board shows the finished park
      let late = 0;
      for (let k = 0; k < g.poo.length; k++) if (g.poo[k] && !g.bag[k]) { g.bag[k] = 1; g.bags++; g.bagAt[k] = still ? 0 : g.t + 0.2 + late * 0.05; if (late < 8) sound.play('snap', { delay: 0.2 + late * 0.05, vol: 0.5 }); late++; }
      renderHud();
      // Everything comes up flowers
      g.bloom = still ? 0.001 : g.t + 0.35; g.by = [cx(i || 0), cy(i || 0)];
      react('glee', 9); stir(4);
      sound.play('sparkle', { delay: 0.3 }); sound.play('woof', { delay: 0.5 }); sound.play('woof', { delay: 0.75, rate: 1.15 });
      fx.burst('conf', SW / 2, SH * 0.5, 46, { speed: 34, size: 0.36, life: 1.7, grav: 15, drag: 1, cols: K.PARTY });
      K.ui.flash(el.msg, 'Not a skid mark!', 'good', 1700, '45%');
      if (still) draw();
      const total = Math.round(g.secs);
      const stars = starsFor(g.L, total);
      const p = progress();
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      const record = !p.best[g.lv] || total < p.best[g.lv];
      if (record) p.best[g.lv] = total;
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      K.save(PROGRESS_KEY, p);
      buzz([30, 60, 30]);
      const more = g.lv + 1 < LEVELS.length;
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      endTimer = setTimeout(() => {
        if (!alive) return;
        sound.play('win');
        K.ui.show(el.screen, `
          <div class="si-hero" data-hero></div>
          <div class="si-title gik-title">Clean Shoes!</div>
          <div class="si-sub">Level ${g.lv + 1} · ${g.L.name}</div>
          ${K.ui.bigStars(stars)}
          <div class="si-box si-grid">
            <div><div class="si-lbl">Time</div><div class="si-val">${clock(total)}</div></div>
            <div><div class="si-lbl">Paid to play</div><div class="si-val green">${paid}</div></div>
            <div><div class="si-lbl">Poos dodged</div><div class="si-val">${g.L.poos}</div></div>
            <div><div class="si-lbl">Level record?</div><div class="si-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + clock(p.best[g.lv])}</div></div>
          </div>
          ${more ? `<button type="button" class="si-btn gik-chunk" data-next>${K.ui.icon('play')} Next level</button>` : ''}
          ${endButtons(more ? 'New park' : 'Play again', more)}`);
        // Good dog, and a shoe you could eat your dinner off
        K.ui.hero(el.screen.querySelector('[data-hero]'), 132, (c, t) => {
          const hop = Math.abs(Math.sin(t * 6)) * 12;
          K.at(c, 58, 186 - hop, 132, x => dog(x, { mood: 'glee', wag: Math.sin(t * 20) }), { foot: true });
          K.at(c, 142, 184, 108, x => shoe(x), { foot: true, rot: Math.sin(t * 6) * 0.05 });
          for (let i = 0; i < 3; i++) { const q = (t * 0.8 + i / 3) % 1; K.at(c, 118 + i * 28, 104 + (i % 2) * 24, 34 * Math.sin(q * Math.PI), x => art.star(x), { rot: q * 2 }); }
        });
        K.ui.party(el.screen);
        wireEnd(on => { if (more) on('[data-next]', () => startLevel(g.lv + 1)); });
      }, 1900);
    }

    function loseScreen() {
      const safe = g.L.cols * g.L.rows - g.L.poos;
      const pct = Math.floor(100 * g.opened / safe);
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      sound.play('lose');
      K.ui.show(el.screen, `
        <div class="si-hero" data-hero style="filter:drop-shadow(0 0 24px rgba(224,123,0,0.5))"></div>
        <div class="si-title gik-title amber">Stepped In It!</div>
        <div class="si-sub">Level ${g.lv + 1} · ${g.L.name}</div>
        <div class="si-quip">${SPLATS[rnd(SPLATS.length)]}</div>
        <div class="si-box si-grid">
          <div><div class="si-lbl">Park cleared</div><div class="si-val">${pct}%</div></div>
          <div><div class="si-lbl">Paid to play</div><div class="si-val green">${paid}</div></div>
          <div><div class="si-lbl">Time</div><div class="si-val">${clock(g.secs)}</div></div>
          <div><div class="si-lbl">Bags right</div><div class="si-val">${[...g.bag].filter((b, k) => b && g.poo[k]).length}/${g.L.poos}</div></div>
        </div>
        ${endButtons('Wipe off and go again')}`);
      // It won't come off
      K.ui.hero(el.screen.querySelector('[data-hero]'), 132, (c, t) => {
        const pull = (Math.sin(t * 2.6) + 1) / 2, up = 26 + pull * 30;
        for (const x of [70, 96, 124]) { art.line(c, new Path2D(`M${x} ${150 - up} Q${x + Math.sin(t * 2 + x) * 5} ${150 - up * 0.4} ${x + 4} 152`), K.OUT, 15 - pull * 4); art.line(c, new Path2D(`M${x} ${150 - up} Q${x + Math.sin(t * 2 + x) * 5} ${150 - up * 0.4} ${x + 4} 152`), '#8A4F22', 8 - pull * 3); }
        K.at(c, 100, 192, 116, x => art.poo(x, { mood: 'cheeky', shut: art.blink(t, 1) }), { foot: true, sy: 0.84 + pull * 0.16, sx: 1.14 - pull * 0.12 });
        K.at(c, 104, 158 - up, 126, x => shoe(x), { foot: true, rot: -0.1 - pull * 0.12 });
        for (let i = 0; i < 2; i++) K.at(c, 100 + Math.cos(t * 3 + i * 3) * 82, 96 + Math.sin(t * 4.3 + i * 2) * 36, 30, x => art.fly(x, { flap: Math.sin(t * 60 + i) }));
      });
      wireEnd();
    }

    // ── INPUT ──
    // Tap does the current mode; holding does the other one.
    let down = null;
    function cellAt(e) {
      const r = el.canvas.getBoundingClientRect();
      const c = Math.floor((e.clientX - r.left - ox) / T), rr = Math.floor((e.clientY - r.top - oy) / T);
      return rr >= 0 && rr < g.L.rows && c >= 0 && c < g.L.cols ? rr * g.L.cols + c : -1;
    }
    function act(i, held) {
      const bagIt = (g.mode === 'bag') !== held;
      // Bagging only makes sense on grass; on an open number, either action steps round it
      if (bagIt && !g.open[i]) toggleBag(i); else step(i);
    }
    function onDown(e) {
      if (g.state !== 'play') return;
      const i = cellAt(e);
      if (i < 0) return;
      sound.init();
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (down) clearTimeout(down.t);
      down = { i, x: e.clientX, y: e.clientY, held: false };
      down.t = setTimeout(() => {
        if (!down || g.state !== 'play') return;
        down.held = true;
        g.press = -1;
        act(down.i, true);
      }, HOLD_MS);
      if (!g.open[i]) { g.press = i; g.pressT = g.t; }
      redraw();
    }
    function onMove(e) {
      if (!down) return;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > T * 0.6) cancel();
    }
    function cancel() {
      if (down) clearTimeout(down.t);
      down = null; g.press = -1; redraw();
    }
    function onUp() {
      if (!down) return;
      const d = down;
      clearTimeout(d.t);
      down = null; g.press = -1;
      if (!d.held && g.state === 'play') act(d.i, false);
      redraw();
    }
    function onKey(e) { if (e.key === 'Escape' && opts.onExit) opts.onExit(); }
    function onVisible() { last = performance.now(); }

    el.modes.forEach(b => { b.onclick = () => { g.mode = b.dataset.mode; sound.init(); sound.play('tap'); K.save(MODE_KEY, g.mode); renderMode(); }; });
    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', cancel);
    el.canvas.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    renderMode();
    titleScreen();

    return {
      destroy() {
        alive = false;
        sound.rest(); // lets the phone power the audio down; the next tap on Play wakes it
        if (frame) cancelAnimationFrame(frame);
        if (down) clearTimeout(down.t);
        clearInterval(timer);
        clearTimeout(toastTimer);
        clearTimeout(endTimer);
        clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, step, toggleBag, start: startLevel, pos: i => { const r = el.canvas.getBoundingClientRect(); return [r.left + cx(i), r.top + cy(i)]; } },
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

  window.StepInIt = { mount, LEVELS };
})();
