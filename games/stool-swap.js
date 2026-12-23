// ══ STOOL SWAP ══
// Match-3 mini game: swap the weird stuff found in poo (corn, peas, a toy brick
// you swallowed in 1998) to make rows of three. Loaded only when someone opens it.
//
// window.StoolSwap.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  // The shared sounds, art and effects (games/kit.js). Set when the game opens.
  const NEED = 2;
  let K;

  let N = 8; // board size; each level sets it
  const GOLD = 9;
  const PIECES = [
    { name: 'Soft serve', color: '#A0652F', desc: 'a classic' },
    { name: 'Corn', many: 'corn', color: '#F5C842', desc: 'never digested, never will be' },
    { name: 'Pea', many: 'peas', color: '#6CC95B', desc: 'went straight through' },
    { name: 'Toy brick', many: 'toy bricks', color: '#EF5B52', desc: "so that's where it went" },
    { name: 'Marble', many: 'marbles', color: '#4FA3F7', desc: 'lost one in 1997' },
    { name: 'Gum', color: '#FF8FC0', desc: 'mum did warn you' },
  ];
  // Add a level by adding a line. kinds = how many piece types are in play,
  // collect = [piece index, how many] on top of the score target, size = board width (8 if left out).
  const LEVELS = [
    { name: 'The Morning Movement', moves: 18, kinds: 5, score: 3000 },
    { name: 'Corn Season', moves: 22, kinds: 5, score: 4000, collect: [1, 25] },
    { name: 'Mystery Bowl', moves: 24, kinds: 6, score: 4500, collect: [3, 25] },
    { name: 'Two-Flush Job', size: 9, moves: 22, kinds: 6, score: 5000 },
    { name: 'Pea Pod Party', size: 9, moves: 24, kinds: 6, score: 6000, collect: [2, 30] },
    { name: 'Family Size', size: 10, moves: 26, kinds: 6, score: 7000 },
    { name: 'The Big One', size: 10, moves: 28, kinds: 6, score: 8500, collect: [4, 40] },
  ];
  const PROGRESS_KEY = 'gi.stoolswap.v1';

  const CSS = `
  .ss { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .ss-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .ss-stat { flex: 1; min-width: 0; }
  .ss-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .ss-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; transform-origin: 0 50%; }
  .ss-val.green { color: var(--green, #4caf6e); }
  .ss-val.warn { color: #ff8a65; }
  .ss-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .ss-goal { display: flex; align-items: center; gap: 10px; margin: 0 0 8px; padding: 0 4px; }
  .ss-bar { flex: 1; height: 16px; background: #120c05; border-radius: 9px; overflow: hidden; border: 2.5px solid #3f230c; box-shadow: 0 0 0 1px rgba(224,123,0,0.35); }
  .ss-bar i { display: block; height: 100%; width: 0; border-radius: 6px; transition: width 0.45s cubic-bezier(.2,1.4,.4,1);
    background: linear-gradient(180deg, rgba(255,255,255,0.75) 12%, rgba(255,255,255,0) 42%), linear-gradient(90deg, #e07b00, #f5c842); }
  .ss-bar.full i { background: linear-gradient(180deg, rgba(255,255,255,0.75) 12%, rgba(255,255,255,0) 42%), linear-gradient(90deg, #2e9a55, #8be39d); }
  .ss-goal-txt { font-family: 'DM Mono', monospace; font-size: 11px; color: var(--muted, #a08060); white-space: nowrap; }
  .ss-collect { display: flex; align-items: center; gap: 4px; font-family: 'Bebas Neue', sans-serif; font-size: 20px; letter-spacing: 1px; }
  .ss-collect[hidden] { display: none; }
  .ss-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; background: #2b1f13; }
  .ss-stage canvas { display: block; touch-action: none; }
  .ss-hint { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 2px; text-transform: uppercase;
    color: var(--muted, #a08060); text-align: center; padding: 8px 0 0; }
  @media (max-width: 359px) { .ss-hint { letter-spacing: 0.6px; } }
  .ss-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .ss-screen > :first-child { margin-top: auto; }
  .ss-screen > :last-child { margin-bottom: auto; }
  .ss-screen[hidden] { display: none; }
  .ss-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.45)); }
  .ss-title { font-family: 'Bebas Neue', sans-serif; font-size: 68px; line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .ss-title.amber { color: #ff9440; }
  .ss-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .ss-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .ss-pieces { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
  .ss-piece { display: flex; align-items: center; gap: 8px; }
  .ss-piece .gik-i { flex-shrink: 0; }
  .ss-stink { filter: drop-shadow(0 0 5px #a6d646) drop-shadow(0 0 3px #a6d646); }
  .ss-piece b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .ss-piece span { font-family: 'DM Mono', monospace; font-size: 9.5px; color: var(--muted, #a08060); line-height: 1.3; display: block; }
  .ss-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .ss-grid .ss-val { font-size: min(32px, 7.6vw); }
  .ss-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .ss-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .ss-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .ss-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  `;

  function injectCss() {
    if (document.getElementById('ss-style')) return;
    const s = document.createElement('style');
    s.id = 'ss-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── ART ──
  // Everything is drawn in the arcade's 200 × 200 cartoon box. Only the poos get a face (o = mood,
  // shut, look). The rest are just things that went in one end and came out the other.
  const POO = 0, POO_TONE = ['#CC8646', '#834A20'];
  const PIECE_ART = [
    (c, o) => K.art.poo(c, Object.assign({ tone: POO_TONE }, o)),
    // Corn, leaning back
    c => { c.save(); c.translate(100, 100); c.rotate(-0.28); c.scale(1.04, 1.04); c.translate(-100, -103); K.art.corn(c, { plain: true }); c.restore(); },
    // Three peas in a pod
    c => {
      const { ink, oval, shine, line } = K.art, pea = ['#CFF79A', '#55B24D'];
      c.save(); c.translate(100, 104); c.rotate(-0.42); c.translate(-100, -104);
      line(c, 'M186 98 Q202 92 204 74', K.OUT, 21); line(c, 'M186 98 Q202 92 204 74', '#4FAE66', 8);
      ink(c, 'M2 104 Q40 56 100 56 Q160 56 192 98 Q160 158 100 158 Q36 158 2 104 Z', ['#3F9A4C', '#1F5E34'], 56, 158, 8);
      oval(c, 48, 98, 27, 27, pea, 7); oval(c, 152, 98, 27, 27, pea, 7); oval(c, 100, 92, 34, 34, pea, 7);
      shine(c, 87, 76, 10, 6, 0.75, -0.6); shine(c, 38, 86, 7, 4.5, 0.7, -0.6); shine(c, 142, 86, 7, 4.5, 0.7, -0.6);
      ink(c, 'M2 104 Q52 126 100 126 Q152 126 192 98 Q168 164 100 166 Q32 164 2 104 Z', ['#A2E884', '#3E9A44'], 100, 166, 8);
      shine(c, 74, 143, 26, 4.5, 0.5, 0.06);
      c.restore();
    },
    // Toy brick: two studs and a shiny front
    c => {
      const { ink, oval, box, shine, line } = K.art;
      ink(c, 'M22 92 L36 68 L164 68 L178 92 Z', ['#FF9C8E', '#FF7E70'], 68, 92, 8);
      for (const x of [66, 134]) {
        const stud = `M${x - 25} 48 L${x - 25} 77 Q${x} 88 ${x + 25} 77 L${x + 25} 48`;
        ink(c, stud, ['#F2594E', '#D23C36'], 48, 84, 8);
        oval(c, x, 48, 25, 9.5, ['#FFB3A6', '#FF8F80'], 8);
      }
      box(c, 22, 92, 156, 84, 9, ['#FF6F61', '#CF352F'], 8);
      shine(c, 62, 109, 24, 5, 0.7); shine(c, 97, 109, 5, 5, 0.6);
      line(c, 'M34 167 L166 167', '#8E1F22', 6, 0.35);
    },
    // Glass marble with a swirl through it
    c => {
      const { oval, line, shine } = K.art;
      oval(c, 100, 104, 78, 78, ['#A9DBFF', '#4FA3F7', '#1E5FB4']);
      c.save();
      c.beginPath(); c.arc(100, 104, 76, 0, K.TAU); c.clip();
      const lit = c.createRadialGradient(118, 150, 6, 110, 134, 74);
      lit.addColorStop(0, 'rgba(190,240,255,0.85)'); lit.addColorStop(1, 'rgba(190,240,255,0)');
      c.fillStyle = lit; c.fillRect(0, 0, 200, 200);
      line(c, 'M40 152 C70 70 120 160 160 56', '#fff', 30, 0.92);
      line(c, 'M40 152 C70 70 120 160 160 56', '#FF9F3D', 13);
      c.restore();
      oval(c, 100, 104, 78, 78, null, 8);
      shine(c, 62, 62, 22, 12, 0.95, -0.78); shine(c, 44, 92, 5, 8, 0.7, 0.2);
    },
    // Chewed gum, still holding a bubble
    c => {
      const { ink, oval, line, shine } = K.art;
      ink(c, 'M22 158 Q14 128 50 126 Q74 108 104 120 Q142 108 158 132 Q190 138 180 164 Q176 186 142 180 Q118 190 92 181 Q62 192 42 180 Q24 176 22 158 Z', ['#FF9CC8', '#D0447F'], 112, 188, 8);
      line(c, 'M40 156 Q52 166 66 160 M118 168 Q138 172 152 160', '#A82E63', 5.5, 0.5);
      oval(c, 106, 80, 62, 60, ['#FFD9EA', '#FF9FCB', '#F274AF'], 8);
      shine(c, 80, 52, 20, 11, 0.95, -0.6); shine(c, 60, 80, 5, 9, 0.7, 0.2);
      line(c, 'M146 102 Q136 122 116 127', '#fff', 6, 0.55);
    },
  ];
  const drawPiece = (k, o) => c => {
    K.art.oval(c, 100, 184, 58, 11, 'rgba(20,8,0,0.34)');
    if (k === GOLD) K.art.poo(c, Object.assign({ tone: 'gold' }, o)); else PIECE_ART[k](c, o);
  };
  // A block of chocolate tiles, n across and n down
  function chocolate(c, x, y, n, T) {
    const gap = Math.max(1, T * 0.035);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
      K.art.box(c, x + k * T + gap, y + r * T + gap, T - gap * 2, T - gap * 2, T * 0.16, (r + k) % 2 ? ['#5E4029', '#4C321E'] : ['#694830', '#563A24']);
      c.fillStyle = 'rgba(255,226,180,0.14)'; c.fillRect(x + k * T + T * 0.16, y + r * T + gap * 1.6, T * 0.68, Math.max(1, T * 0.035));
    }
  }
  const piecePic = (k, px, o) => K.pic(c => { if (k === GOLD) K.art.poo(c, Object.assign({ tone: 'gold' }, o)); else PIECE_ART[k](c, o); }, px, o, 'ss' + k);

  // Pictures for the instructions
  function demo(c, { k }) {
    const { line, frame, hand } = K.art, put = (n, x, y, size, o) => K.at(c, x, y, size, drawPiece(n, o), { bold: 1.15 });
    frame(c, () => {
      c.fillStyle = '#2C1B0E'; c.fillRect(0, 0, 200, 200);
      if (k === 0) {
        chocolate(c, 16, 16, 2, 84);
        put(1, 58, 62, 78); put(2, 142, 62, 78);
        const d = 'M56 122 Q90 152 122 124 M58 142 L54 120 L77 119 M99 119 L124 121 L119 143';
        line(c, d, K.OUT, 21); line(c, d, '#FFE25A', 9);
        K.at(c, 156, 146, 108, hand, { rot: -0.1, bold: 1.1 });
      } else if (k === 1) {
        chocolate(c, 16, 16, 3, 56);
        [2, 1, 4, 0, 0, 0, 3, 5, 2].forEach((n, i) => { if (n) { c.globalAlpha = 0.45; put(n, 44 + i % 3 * 56, 44 + Math.floor(i / 3) * 56, 48); c.globalAlpha = 1; } });
        K.art.box(c, 25, 73, 150, 54, 14, 'rgba(255,226,90,0.35)'); c.strokeStyle = K.OUT; c.lineWidth = 13; c.stroke(); c.strokeStyle = '#FFE25A'; c.lineWidth = 6; c.stroke();
        for (const x of [50, 100, 150]) put(POO, x, 98, 52, { mood: 'glee' });
      } else {
        chocolate(c, 16, 16, 2, 84);
        for (const [grow, col] of [[7, K.OUT], [0, '#DDF56E']]) {
          c.fillStyle = col; c.beginPath();
          for (let i = 0; i < 7; i++) { const a = i * K.TAU / 7, x = 74 + Math.cos(a) * 27, y = 78 + Math.sin(a) * 27; c.moveTo(x + 17 + grow, y); c.arc(x, y, 17 + grow, 0, K.TAU); }
          c.fill();
        }
        put(POO, 74, 76, 82, { mood: 'strain' });
        put(GOLD, 134, 134, 94, { mood: 'cheeky' });
      }
    });
  }
  // What each level is after, on a board that gets bigger
  function bowlPic(c, { i }) {
    const L = LEVELS[i], n = (L.size || 8) - 5, put = (k, x, y, size, o) => K.at(c, x, y, size, drawPiece(k, o), { bold: 1.2 });
    K.art.frame(c, () => {
      c.fillStyle = '#2C1B0E'; c.fillRect(0, 0, 200, 200);
      chocolate(c, 10, 10, n, 180 / n);
      if (L.collect) put(L.collect[0], 100, 100, 142);
      else if (i === 0) put(POO, 100, 96, 146, { mood: 'happy' });
      else if (i === 3) { put(POO, 66, 84, 100, { mood: 'glee' }); put(POO, 130, 116, 108, { mood: 'cheeky' }); }
      else { put(POO, 70, 84, 116, { mood: 'happy' }); put(POO, 142, 92, 82, { mood: 'glee' }); put(POO, 112, 146, 62, { mood: 'cheeky' }); }
    }, 10);
  }

  // ── BOARD LOGIC ──
  // Runs of 3+ in rows and columns. Golden poos never match; stinkers match by their piece.
  function findRuns(grid) {
    const runs = [];
    const kindAt = (r, c) => { const t = grid[r][c]; return t && t.k !== GOLD ? t.k : -1; };
    for (const horiz of [true, false]) {
      for (let a = 0; a < N; a++) {
        let start = 0;
        for (let b = 1; b <= N; b++) {
          const k0 = horiz ? kindAt(a, start) : kindAt(start, a);
          const k1 = b < N ? (horiz ? kindAt(a, b) : kindAt(b, a)) : -2;
          if (k1 === k0) continue;
          if (k0 >= 0 && b - start >= 3) {
            const cells = [];
            for (let i = start; i < b; i++) cells.push(horiz ? [a, i] : [i, a]);
            runs.push({ k: k0, cells });
          }
          start = b;
        }
      }
    }
    return runs;
  }

  function swapCells(grid, a, b) {
    const t = grid[a[0]][a[1]]; grid[a[0]][a[1]] = grid[b[0]][b[1]]; grid[b[0]][b[1]] = t;
  }

  // First swap that makes a match (or any golden poo), else null
  function findMove(grid) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (grid[r][c] && grid[r][c].k === GOLD) return [[r, c], c + 1 < N ? [r, c + 1] : [r, c - 1]];
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const r2 = r + dr, c2 = c + dc;
        if (r2 >= N || c2 >= N) continue;
        swapCells(grid, [r, c], [r2, c2]);
        const hit = findRuns(grid).length > 0;
        swapCells(grid, [r, c], [r2, c2]);
        if (hit) return [[r, c], [r2, c2]];
      }
    }
    return null;
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, load, save, art, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="ss">
        <div class="ss-hud">
          <div class="ss-stat"><div class="ss-lbl">Moves</div><div class="ss-val" data-moves>0</div></div>
          <div class="ss-stat"><div class="ss-lbl">Score</div><div class="ss-val" data-score>0</div></div>
          <div class="ss-stat"><div class="ss-lbl">Paid to play</div><div class="ss-val green" data-paid>$0.00</div></div>
          <button type="button" class="ss-mute" data-mute></button>
        </div>
        <div class="ss-goal">
          <div class="ss-bar"><i data-bar></i></div>
          <div class="ss-goal-txt" data-target></div>
          <div class="ss-collect" data-collect hidden></div>
        </div>
        <div class="ss-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="ss-hint">Swipe a piece to swap it · match 3 or more</div>
        <div class="ss-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      wrap: $('.ss'), stage: $('.ss-stage'), canvas: $('canvas'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      moves: $('[data-moves]'), score: $('[data-score]'), paid: $('[data-paid]'),
      bar: $('[data-bar]'), target: $('[data-target]'), collect: $('[data-collect]'), mute: $('[data-mute]'),
    };
    const ctx = el.canvas.getContext('2d');
    sound.prime(['start', 'swish', 'nope', 'pop', 'plop', 'tap', 'squeaker', 'power', 'ripper', 'flush', 'sparkle', 'glug', 'fart', 'toot', 'ding', 'record', 'win', 'lose', 'whoosh']);

    // T = one cell, S = the board, bx and by = its top left corner, pot = the hungry toilet under it
    let T = 40, S = 0, W = 0, H = 0, bx = 0, by = 0, F = 6, dpr = 1, faces = {}, bg = null, nextId = 1;
    const pot = { x: 0, y: 0, size: 100, gulp: 0, ate: 0, cheer: 0, look: [0, -0.5] };
    const fx = K.fx(40);
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], grid: null, moves: 0, score: 0, got: 0, combo: 0, playSecs: 0, clock: 0,
      busy: false, next: null, wait: 0, sel: null, dying: [], fly: [], idle: 0, hint: null, ending: '', endT: 0,
    };
    let frame = null, last = 0, alive = true, hud = {};

    // ── LAYOUT ──
    function layout() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      W = r.width; H = r.height;
      F = Math.max(6, Math.round(W * 0.022));
      // Always leaves the toilet at least a bit of room
      T = Math.max(20, Math.floor(Math.min((W - F * 2 - 2) / N, (H - F * 2 - Math.min(80, H * 0.16)) / N)));
      S = T * N;
      const spare = H - S - F * 2;
      bx = Math.round((W - S) / 2); by = F + Math.round(Math.min(10, spare * 0.05));
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      el.canvas.width = Math.round(W * dpr); el.canvas.height = Math.round(H * dpr);
      el.canvas.style.width = W + 'px'; el.canvas.style.height = H + 'px';
      fx.unit = T;
      const under = H - by - S - F;
      pot.size = K.clamp((under - 12) / 0.8, 60, Math.min(230, W * 0.47));
      pot.x = W / 2; pot.y = H - Math.min(16, 4 + (under - pot.size * 0.8) * 0.35);
      // Drawn once and stamped from then on, the poos once for each expression
      const px = T * dpr, o = { bold: T < 46 ? 1.3 : 1.12 };
      faces = {};
      for (const k of [...PIECES.keys(), GOLD]) {
        const mk = f => K.spr(px, drawPiece(k, f), o);
        if (k !== POO && k !== GOLD) { const same = mk(); faces[k] = { open: same, shut: same, glee: same, strain: same, scared: same }; continue; }
        faces[k] = { open: mk({ mood: k === GOLD ? 'cheeky' : 'happy' }), shut: mk({ shut: 1 }), glee: mk({ mood: 'glee' }), strain: mk({ mood: 'strain' }), scared: mk({ mood: 'scared' }) };
      }
      buildBg();
      draw();
    }

    function buildBg() {
      bg = document.createElement('canvas');
      bg.width = el.canvas.width; bg.height = el.canvas.height;
      const c = bg.getContext('2d');
      c.scale(dpr, dpr);
      // Bathroom wall and floor
      const floor = pot.y - pot.size * 0.13;
      K.tiles(c, W, H, Math.max(26, W / 11), '#3B2A19', '#352515', '#241809');
      c.fillStyle = '#6B4726'; c.fillRect(0, floor, W, H - floor);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      for (let i = -3; i < 12; i++) { c.beginPath(); c.moveTo(W * i / 8, H); c.lineTo(W * i / 8 + 1.5, H); c.lineTo(W / 2 + (W * i / 8 - W / 2) * 0.8, floor); c.fill(); }
      art.box(c, -8, floor - 9, W + 16, 11, 2, ['#8A5F36', '#5E3D1F'], 3);
      // Bath mat
      art.oval(c, pot.x, pot.y - pot.size * 0.01, pot.size * 0.62, Math.max(6, pot.size * 0.075), ['#F08BB4', '#C5487F'], 3);
      art.oval(c, pot.x, pot.y - pot.size * 0.012, pot.size * 0.52, Math.max(4, pot.size * 0.05), ['#F7AECB', '#DE6F9D']);
      K.vignette(c, W, H, 0.5);
      // Glow behind the toilet
      const glow = c.createRadialGradient(pot.x, pot.y - pot.size * 0.4, 4, pot.x, pot.y - pot.size * 0.4, pot.size * 0.95);
      glow.addColorStop(0, 'rgba(245,200,66,0.26)'); glow.addColorStop(1, 'rgba(245,200,66,0)');
      c.save(); c.beginPath(); c.rect(0, by + S, W, floor - by - S - 9); c.clip(); c.fillStyle = glow; c.fillRect(0, 0, W, H); c.restore();
      // The board: a wooden frame round chocolate tiles
      c.fillStyle = 'rgba(0,0,0,0.35)'; art.box(c, bx - F, by - F + 5, S + F * 2, S + F * 2, T * 0.42, 'rgba(0,0,0,0.35)');
      art.box(c, bx - F + 1.5, by - F + 1.5, S + F * 2 - 3, S + F * 2 - 3, T * 0.4, ['#EDBB7E', '#A8703A'], 3);
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.5; art.box(c, bx - F + 4, by - F + 4, S + F * 2 - 8, S + F * 2 - 8, T * 0.36); c.stroke();
      c.save();
      art.box(c, bx, by, S, S, T * 0.22, '#2C1B0E'); c.clip();
      chocolate(c, bx, by, N, T);
      const sh = c.createLinearGradient(0, by, 0, by + T * 0.5);
      sh.addColorStop(0, 'rgba(20,8,0,0.45)'); sh.addColorStop(1, 'rgba(20,8,0,0)');
      c.fillStyle = sh; c.fillRect(bx, by, S, T * 0.5);
      c.restore();
      art.box(c, bx, by, S, S, T * 0.22, null, 3);
    }

    // Middle of a cell on the canvas
    const px = c => bx + (c + 0.5) * T, py = r => by + (r + 0.5) * T;

    // ── SETUP ──
    function tile(k, r, sp) { return { id: nextId++, k, sp: sp || null, x: 0, y: r, vy: 0, pop: 0, hit: 0, land: 9 }; }
    function randKind() { return Math.floor(Math.random() * g.L.kinds); }

    function fillBoard() {
      for (let tries = 0; tries < 50; tries++) {
        const grid = [];
        for (let r = 0; r < N; r++) {
          grid.push([]);
          for (let c = 0; c < N; c++) {
            let k;
            do k = randKind();
            while ((c >= 2 && grid[r][c - 1].k === k && grid[r][c - 2].k === k) ||
                   (r >= 2 && grid[r - 1][c].k === k && grid[r - 2][c].k === k));
            const t = tile(k, r); t.x = c;
            t.y = r - N - 1 - (N - r) * 0.4 - Math.abs(c - N / 2) * 0.25; // drops in from above
            grid[r].push(t);
          }
        }
        if (findMove(grid)) return grid;
      }
      return g.grid;
    }

    function startLevel(i) {
      sound.init();
      g.lv = i; g.L = LEVELS[i];
      g.grid = null; N = g.L.size || 8;
      layout();
      g.moves = g.L.moves; g.score = 0; g.got = 0; g.combo = 0; g.playSecs = 0;
      g.sel = null; g.dying = []; g.fly = []; g.hint = null; g.idle = 0; g.ending = ''; g.endT = 0;
      pot.gulp = pot.ate = pot.cheer = 0;
      fx.clear();
      g.grid = fillBoard();
      el.screen.hidden = true;
      g.state = 'play';
      sound.play('start');
      flash(g.L.name.toUpperCase());
      busyThen(endTurn);
      renderGoal();
      startLoop();
    }

    // Big words over the middle of the board
    const flash = (text, tone) => K.ui.flash(el.msg, text, tone, 1200, by + S / 2 + 'px');

    // Wait for everything to land, then run fn
    function busyThen(fn, wait) { g.busy = true; g.next = fn; g.wait = wait || 0; }

    // ── TURN FLOW ──
    function trySwap(a, b) {
      if (g.busy || g.state !== 'play') return;
      if (b[0] < 0 || b[0] >= N || b[1] < 0 || b[1] >= N) return;
      g.sel = null; g.hint = null; g.idle = 0; pot.ate = 0;
      const grid = g.grid, ta = grid[a[0]][a[1]], tb = grid[b[0]][b[1]];
      if (!ta || !tb) return;
      swapCells(grid, a, b);
      ta.hop = tb.hop = 1;
      sound.play('swish');
      busyThen(() => {
        if (ta.k === GOLD || tb.k === GOLD) {
          g.moves--; g.combo = 1;
          const both = ta.k === GOLD && tb.k === GOLD, clear = new Set();
          if (both) { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) clear.add(r * N + c); }
          else {
            const other = ta.k === GOLD ? tb : ta;
            clear.add(a[0] * N + a[1]); clear.add(b[0] * N + b[1]);
            for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (grid[r][c].k === other.k) clear.add(r * N + c);
          }
          flash(both ? 'DOUBLE FLUSH!' : 'GOLDEN FLUSH!');
          const from = ta.k === GOLD ? b : a; // the golden poo has already swapped places
          goldFlush(from[1], from[0]);
          explode(clear, [], [a[0] * N + a[1], b[0] * N + b[1]], [from[1], from[0]]);
          return;
        }
        const runs = findRuns(grid);
        if (!runs.length) {
          swapCells(grid, a, b);
          ta.hop = tb.hop = 1; ta.huff = tb.huff = 0.45;
          sound.play('nope'); buzz(15);
          busyThen(null);
          return;
        }
        g.moves--; g.combo = 1;
        resolve(runs, [a, b]);
      });
    }

    function goldFlush(c, r) {
      sound.play('flush'); sound.play('sparkle'); buzz([20, 40, 20]);
      fx.kick(9);
      fx.ring(px(c), py(r), 4.5, '#FFE98A', 0.7); fx.ring(px(c), py(r), 3, '#fff', 0.5);
      fx.burst('star', px(c), py(r), 16, { col: '#FFD84D', size: 0.2, speed: 9, grav: 6, life: 1 });
      pot.cheer = 1.6;
    }

    function resolve(runs, swapped) {
      const clear = new Set(), creates = [];
      const inRun = new Map();
      for (const run of runs) for (const [r, c] of run.cells) {
        const key = r * N + c;
        clear.add(key);
        inRun.set(key, (inRun.get(key) || 0) + 1);
      }
      for (const run of runs) {
        const len = run.cells.length;
        // Pivot: where you swapped, else where an L or T crosses, else the middle
        let pivot = run.cells.find(([r, c]) => swapped.some(s => s[0] === r && s[1] === c)) ||
                    run.cells.find(([r, c]) => inRun.get(r * N + c) > 1) ||
                    run.cells[Math.floor(len / 2)];
        const key = pivot[0] * N + pivot[1];
        if (creates.some(cr => cr.key === key)) continue;
        if (len >= 5) creates.push({ key, k: GOLD, sp: null });
        else if (len === 4 || inRun.get(key) > 1) creates.push({ key, k: run.k, sp: 'stink' });
      }
      sound.climb('pop', (g.combo - 1) * 2);
      explode(clear, creates);
    }

    function commonKind() {
      const n = new Array(PIECES.length).fill(0);
      for (const row of g.grid) for (const t of row) if (t && t.k !== GOLD) n[t.k]++;
      return n.indexOf(Math.max(...n));
    }

    // hole = the golden poo that's flushing: everything swirls down into it
    function explode(clear, creates, spent, hole) {
      const grid = g.grid;
      // Set off any specials caught in the blast, which can set off more.
      // spent = golden poos that already went off by being swapped.
      const queue = [...clear], fired = new Set(spent);
      while (queue.length) {
        const key = queue.pop();
        if (fired.has(key)) continue;
        fired.add(key);
        const r = Math.floor(key / N), c = key % N, t = grid[r][c];
        if (!t || creates.some(cr => cr.key === key)) continue;
        const add = k2 => { if (!clear.has(k2)) { clear.add(k2); queue.push(k2); } };
        if (t.sp === 'stink') {
          sound.play('ripper'); buzz(40);
          fx.kick(7);
          fx.ring(px(c), py(r), 2.2, '#D4F07A', 0.45);
          fx.burst('puff', px(c), py(r), 14, { cols: ['#D4F07A', '#A9D155', '#7DB536'], size: 0.42, speed: 5.5, grav: -1.5, life: 0.9 });
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const r2 = r + dr, c2 = c + dc;
            if (r2 >= 0 && r2 < N && c2 >= 0 && c2 < N) add(r2 * N + c2);
          }
        } else if (t.k === GOLD && clear.size < N * N) {
          const k = commonKind();
          goldFlush(c, r);
          hole = hole || [c, r];
          for (let r2 = 0; r2 < N; r2++) for (let c2 = 0; c2 < N; c2++) if (grid[r2][c2] && grid[r2][c2].k === k) add(r2 * N + c2);
        }
      }
      for (const cr of creates) {
        clear.delete(cr.key);
        const r = Math.floor(cr.key / N), c = cr.key % N, t = grid[r][c];
        if (!t) continue;
        t.k = cr.k; t.sp = cr.sp; t.pop = 1;
        sound.play(cr.k === GOLD ? 'power' : 'squeaker', { delay: 0.08 });
        fx.ring(px(c), py(r), 1.5, cr.k === GOLD ? '#FFE98A' : '#D4F07A', 0.45);
        fx.burst('star', px(c), py(r), 8, { col: cr.k === GOLD ? '#FFD84D' : '#C9EE6C', size: 0.17, speed: 6, grav: 5 });
      }
      let sx = 0, sy = 0, n = 0, grabbed = 0;
      for (const key of clear) {
        const r = Math.floor(key / N), c = key % N, t = grid[r][c];
        if (!t) continue;
        if (g.L.collect && t.k === g.L.collect[0]) { g.got++; grabbed++; }
        t.x = c; t.y = r; t.age = -Math.random() * 0.05;
        // Down the golden hole, or a pop and off to the toilet
        t.hole = hole && (hole[0] !== c || hole[1] !== r) ? hole : null;
        t.snack = clear.size < 26 || n % 2 === 0;
        g.dying.push(t);
        grid[r][c] = null;
        sx += c; sy += r; n++;
      }
      const pts = n * 20 * g.combo + (creates.length ? 40 : 0);
      g.score += pts;
      if (n) {
        const x = K.clamp(px(sx / n), bx + T, bx + S - T), y = K.clamp(py(sy / n), by + T * 0.6, by + S - T * 0.4);
        fx.say('+' + pts, x, y, { size: Math.min(1.25, 0.62 + n * 0.03 + g.combo * 0.06), rise: 1 });
        if (g.combo > 1) fx.say('×' + g.combo, x, y + T * 0.7, { size: 0.6, col: '#FF9440', rise: 1 });
      }
      if (grabbed) K.ui.bump(el.collect);
      K.ui.bump(el.score);
      if (g.combo > 1) { pot.cheer = Math.max(pot.cheer, 0.9); fx.kick(Math.min(8, g.combo * 1.5)); }
      if (g.combo === 3) { flash('STINKY COMBO!', 'good'); sound.play('fart'); }
      else if (g.combo === 5) { flash('ABSOLUTE SEWER!', 'good'); sound.play('record'); }
      busyThen(collapse, 0.03);
    }

    function collapse() {
      const grid = g.grid;
      for (let c = 0; c < N; c++) {
        let w = N - 1;
        for (let r = N - 1; r >= 0; r--) {
          if (grid[r][c]) { const t = grid[r][c]; grid[r][c] = null; grid[w][c] = t; w--; }
        }
        const missing = w + 1;
        for (let r = w; r >= 0; r--) {
          const t = tile(randKind(), r); t.x = c; t.y = r - missing - 0.3;
          grid[r][c] = t;
        }
      }
      busyThen(() => {
        const runs = findRuns(grid);
        if (runs.length) { g.combo++; resolve(runs, []); }
        else endTurn();
      });
    }

    function goalsMet() {
      return g.score >= g.L.score && (!g.L.collect || g.got >= g.L.collect[1]);
    }

    function endTurn() {
      renderGoal();
      if (goalsMet()) { finish('win'); return; }
      if (g.moves <= 0) { finish('lose'); return; }
      if (!findMove(g.grid)) {
        flash('STIRRING THE BOWL…');
        sound.play('glug'); sound.play('whoosh');
        // Reshuffle until there's a move and no ready-made matches
        const all = [];
        for (const row of g.grid) for (const t of row) all.push(t);
        for (let tries = 0; tries < 100; tries++) {
          for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
          for (let i = 0; i < all.length; i++) g.grid[Math.floor(i / N)][i % N] = all[i];
          if (!findRuns(g.grid).length && findMove(g.grid)) break;
        }
        busyThen(endTurn, 0.3);
        return;
      }
      g.busy = false; g.idle = 0;
    }

    // Won: the whole board goes down the toilet. Lost: everyone has a bit of a sulk.
    function finish(how) {
      g.busy = true; g.next = undefined; g.ending = how; g.endT = 0;
      if (how === 'lose') { flash('OUT OF MOVES!', 'bad'); sound.play('glug', { rate: 0.7 }); return; }
      flash('BOWL FULL!', 'good');
      sound.play('record'); buzz([20, 40, 20]);
      pot.cheer = 9; pot.ate = 0;
      if (still) return;
      fx.burst('conf', W / 2, by + S * 0.5, 40, { speed: 16, size: 0.18, life: 1.4, grav: 10, cols: K.PARTY });
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = g.grid[r][c];
        if (t) toss(t, (N - 1 - r) * 0.075 + Math.random() * 0.06 + 0.25, true);
      }
    }

    // A piece jumps off the board and into the toilet
    function toss(t, wait, whole) {
      if (still) return;
      const x = px(t.x), y = py(t.y);
      g.fly.push({ k: t.k, x, y, t: -wait, dur: 0.5 + Math.random() * 0.12, hop: T * (1.1 + Math.random()), spin: K.rand() * 5, tx: pot.x + K.rand() * pot.size * 0.12, from: whole ? t : null });
    }
    function gulp(k) {
      pot.gulp = 1;
      sound.climb('plop', Math.min(8, pot.ate++), { vol: 0.65 });
      fx.burst('drop', pot.x, pot.y - pot.size * 0.36, 3, { col: k === GOLD ? '#FFD84D' : '#9BDDF5', size: 0.12, speed: 6, arc: 1.5, grav: 20 });
    }

    // ── UPDATE ──
    function update(dt) {
      g.clock += dt;
      if (g.state !== 'play') return;
      const grid = g.grid;
      pot.gulp = Math.max(0, pot.gulp - dt * 5); pot.cheer = Math.max(0, pot.cheer - dt);
      for (const f of g.fly) {
        f.t += dt;
        if (f.from && f.t >= 0) { const [r, c] = [f.from.y, f.from.x]; if (grid[r] && grid[r][c] === f.from) grid[r][c] = null; f.from = null; }
        if (f.t >= f.dur) gulp(f.k);
      }
      g.fly = g.fly.filter(f => f.t < f.dur);
      if (g.ending) {
        const was = g.endT;
        g.endT += dt;
        const flushAt = 1.25;
        if (g.ending === 'win' && was < flushAt && g.endT >= flushAt) { sound.play('flush'); fx.kick(6); }
        if (g.endT > (still ? 0.6 : g.ending === 'win' ? 2.1 : 1.1)) { if (g.ending === 'win') win(); else lose(); }
        return;
      }
      g.playSecs += dt;
      let moving = false, thump = 0;
      const fall = still ? 60 : 38, slide = still ? 40 : 9;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = grid[r][c];
        if (!t) continue;
        t.land += dt;
        if (t.huff > 0) t.huff -= dt;
        if (t.x !== c) {
          const d = c - t.x, s = slide * dt;
          t.x = Math.abs(d) <= s ? c : t.x + Math.sign(d) * s;
          moving = true;
        }
        if (t.y !== r) {
          if (t.y < r && !t.hop) {
            t.vy += fall * dt; t.y += t.vy * dt;
            if (t.y >= r) { t.y = r; t.hit = Math.min(0.26, t.vy * 0.015); t.land = 0; if (t.vy > 5) thump++; t.vy = 0; }
          } else {
            const d = r - t.y, s = slide * dt;
            t.y = Math.abs(d) <= s ? r : t.y + Math.sign(d) * s;
          }
          moving = true;
        }
        if (t.hop && t.x === c && t.y === r) t.hop = 0;
        if (t.pop > 0) t.pop = Math.max(0, t.pop - dt * 2.4);
      }
      if (thump) sound.play('tap', { rate: 0.55 + Math.random() * 0.15, vol: Math.min(1, 0.4 + thump * 0.1) });
      for (const t of g.dying) {
        const was = t.age;
        t.age += dt * (still ? 2 : 1);
        // The pop itself, just as it bursts
        if (!t.hole && was < 0.13 && t.age >= 0.13) {
          fx.burst('blob', px(t.x), py(t.y), 5, { col: t.k === GOLD ? '#F5C842' : PIECES[t.k].color, size: 0.12, speed: 6, life: 0.5 });
          if (t.snack) toss(t, 0);
        }
      }
      g.dying = g.dying.filter(t => t.age < (t.hole && !still ? 0.62 : 0.2));
      if (g.dying.length) moving = true;

      if (g.busy && !moving && g.next !== undefined) {
        if ((g.wait -= dt) <= 0) {
          const fn = g.next; g.next = undefined;
          if (fn) fn(); else g.busy = false;
        }
      }
      if (!g.busy) {
        g.idle += dt;
        if (g.idle > 6 && !g.hint) g.hint = findMove(grid);
      }
    }

    // ── DRAW ──
    function draw() {
      if (!bg) return;
      const t = g.clock;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bg, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!g.grid) return;
      ctx.save();
      fx.shove(ctx);
      drawPot(t);
      ctx.save();
      art.box(ctx, bx, by, S, S, T * 0.22); ctx.clip();
      if (g.sel) {
        const [r, c] = g.sel;
        ctx.globalAlpha = 0.55; art.box(ctx, bx + c * T + 1, by + r * T + 1, T - 2, T - 2, T * 0.2, '#FFF3C4'); ctx.globalAlpha = 1;
      }
      const hintIds = g.hint ? g.hint.map(([r, c]) => g.grid[r][c] && g.grid[r][c].id) : [];
      const selId = g.sel && g.grid[g.sel[0]][g.sel[1]] ? g.grid[g.sel[0]][g.sel[1]].id : 0;
      for (const row of g.grid) for (const p of row) if (p && p.y > -1 && !p.hop) drawTile(p, t, hintIds.includes(p.id), p.id === selId);
      for (const row of g.grid) for (const p of row) if (p && p.hop) drawTile(p, t);
      ctx.restore();
      for (const p of g.dying) drawDying(p);
      if (g.sel) {
        const [r, c] = g.sel, k = still ? 0 : Math.sin(t * 7) * T * 0.03;
        ctx.strokeStyle = '#3F230C'; ctx.lineWidth = T * 0.14; art.box(ctx, bx + c * T - k, by + r * T - k, T + k * 2, T + k * 2, T * 0.24); ctx.stroke();
        ctx.strokeStyle = '#F5C842'; ctx.lineWidth = T * 0.07; ctx.stroke();
      }
      for (const f of g.fly) {
        if (f.t < 0) continue;
        const p = f.t / f.dur, ty = pot.y - pot.size * 0.36;
        const x = K.lerp(f.x, f.tx, K.ease.io(p)), y = K.lerp(f.y, ty, p * p) - f.hop * Math.sin(p * Math.PI) * (1 - p * 0.4);
        K.stamp(ctx, faces[f.k][p < 0.7 ? 'scared' : 'glee'], x, y, T * (0.86 - 0.42 * p * p), { rot: f.spin * p });
      }
      fx.draw(ctx);
      ctx.restore();
    }

    function drawTile(p, t, hint, picked) {
      const f = faces[p.k], c = Math.round(p.x), falling = p.vy > 0;
      // A poo blinks every 24 seconds or so, so it's one or two at a time and never the whole board
      const when = t + p.id * 1.037, blink = !still && when % 3.4 < 0.11 && (Math.floor(when / 3.4) + p.id) % 7 === 0;
      let x = px(p.x), y = py(p.y), sx = 1, sy = 1, rot = 0, img = blink ? f.shut : f.open;
      if (falling) { sy = 1 + Math.min(0.16, p.vy * 0.01); sx = 1 / sy; }
      else if (p.land < 0.5 && p.hit && !still) { const k = p.hit * Math.exp(-p.land * 8) * Math.cos(p.land * 24); sy = 1 - k; sx = 1 + k; }
      if (p.hop) { const far = Math.abs(p.x - c) + Math.abs(p.y - Math.round(p.y)); sx = sy = 1 + 0.3 * far; img = f.glee; }
      if (p.huff > 0) { rot = still ? 0 : Math.sin(p.huff * 60) * 0.2 * p.huff; img = f.scared; }
      if (p.pop > 0) { sx = sy = 1 + Math.sin(p.pop * Math.PI) * 0.42; rot = still ? 0 : Math.sin(p.pop * 9) * 0.25; img = f.glee; }
      if (picked) { img = f.glee; if (!still) { const k = Math.sin(t * 9) * 0.06; sy = 1.04 + k; sx = 1.04 - k; } }
      if (hint && !still) { rot = Math.sin(t * 13) * 0.16; sx = sy = 1.05; }
      if (p.sp === 'stink') {
        // About to blow, in a cloud of its own making
        img = f.strain;
        const k = still ? 0 : t * 2 + p.id;
        for (const [grow, col] of [[0.045, '#3F230C'], [0, '#DDF56E']]) {
          ctx.fillStyle = col; ctx.beginPath();
          for (let i = 0; i < 7; i++) {
            const a = i * TAU / 7 + k * 0.4, d = T * (0.29 + 0.03 * Math.sin(k * 2 + i)), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d, r = T * (0.17 + grow);
            ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU);
          }
          ctx.fill();
        }
        if (!still) { rot += Math.sin(t * 22 + p.id) * 0.05; sx *= 0.92; sy *= 0.92; }
      }
      K.stamp(ctx, img, x, y, T * 0.97, sx !== 1 || sy !== 1 || rot ? { sx, sy, rot } : null);
      if (p.sp === 'stink') {
        ctx.lineCap = 'round';
        for (const [w, col] of [[0.13, '#3F230C'], [0.065, '#C9EE6C']]) {
          ctx.strokeStyle = col; ctx.lineWidth = T * w;
          for (const ox of [-0.24, 0, 0.24]) {
            const wob = still ? 0.05 : Math.sin(t * 6 + p.id + ox * 9) * 0.07, top = y - T * (0.44 + (ox ? 0 : 0.04));
            ctx.beginPath(); ctx.moveTo(x + ox * T, y - T * 0.26); ctx.quadraticCurveTo(x + (ox + wob) * T, (y - T * 0.26 + top) / 2, x + (ox - wob * 0.6) * T, top); ctx.stroke();
          }
        }
      } else if (p.k === GOLD) {
        // Twinkles
        for (let i = 0; i < 3; i++) {
          const q = still ? 0.5 : (t * 0.8 + i / 3 + p.id * 0.13) % 1, s = Math.sin(q * Math.PI) * T * 0.15;
          const gx = x + [-0.32, 0.34, 0.2][i] * T, gy = y + [-0.12, 0.06, -0.36][i] * T;
          ctx.fillStyle = '#fff'; ctx.beginPath();
          ctx.moveTo(gx, gy - s); ctx.quadraticCurveTo(gx, gy, gx + s, gy); ctx.quadraticCurveTo(gx, gy, gx, gy + s); ctx.quadraticCurveTo(gx, gy, gx - s, gy); ctx.quadraticCurveTo(gx, gy, gx, gy - s); ctx.fill();
        }
      }
    }

    function drawDying(p) {
      const f = faces[p.k], a = Math.max(0, p.age);
      if (p.hole && !still) {
        // Round and round and down
        const q = Math.min(1, a / 0.62), hx = px(p.hole[0]), hy = py(p.hole[1]), dx = px(p.x) - hx, dy = py(p.y) - hy;
        const d = Math.hypot(dx, dy) * (1 - q * q), an = Math.atan2(dy, dx) + q * q * 4.2;
        K.stamp(ctx, f.scared, hx + Math.cos(an) * d, hy + Math.sin(an) * d, T * 0.97 * (1 - q * 0.8), { rot: q * 6 });
        return;
      }
      const q = Math.min(1, a / 0.2), s = q < 0.6 ? 1 + 0.24 * K.ease.out(q / 0.6) : 1.24 * (1 - (q - 0.6) / 0.4);
      if (s > 0.02) K.stamp(ctx, f.glee, px(p.x), py(p.y), T * 0.97 * s);
    }

    // The toilet, with a roll and a plunger to keep it company
    function drawPot(t) {
      const flying = g.fly.some(f => f.t > 0), low = g.moves <= 3 && !g.ending, glad = pot.cheer > 0, s = pot.size;
      const prey = g.fly.find(f => f.t > 0);
      const aim = prey ? [(prey.x - pot.x) / W * 2, -1] : g.sel ? [(px(g.sel[1]) - pot.x) / W * 2, -0.9] : [Math.sin(t * 0.6) * 0.7, -0.4];
      if (!still) { pot.look[0] += (aim[0] - pot.look[0]) * 0.15; pot.look[1] += (aim[1] - pot.look[1]) * 0.15; }
      const mood = g.ending === 'lose' ? 'sad' : glad ? 'glee' : low ? 'scared' : 'happy';
      const bob = still ? 0 : Math.sin(t * (glad ? 13 : 2.6)), k = pot.gulp * 0.12 - bob * (glad ? 0.035 : 0.012);
      const wig = g.ending === 'win' && g.endT > 1.25 && !still ? Math.sin(t * 40) * 0.035 : 0;
      const side = Math.min(s * 0.52, 104), gap = s * 0.49 + side * 0.4;
      if (W / 2 - gap > side * 0.42) {
        const jump = seed => still ? 0 : glad ? Math.abs(Math.sin(t * 8 + seed)) * side * 0.16 : 0;
        K.at(ctx, pot.x - gap, pot.y - jump(0), side, c => art.roll(c, { plain: true }), { foot: true, sx: 1 + bob * 0.015, sy: 1 - bob * 0.015, bold: 1.15 });
        K.at(ctx, pot.x + gap, pot.y - jump(1), side * 1.05, c => art.plunger(c, { plain: true }), { foot: true, sx: 1 - bob * 0.015, sy: 1 + bob * 0.015, bold: 1.15 });
      }
      K.at(ctx, pot.x, pot.y, s, c => art.toilet(c, { mood, look: pot.look, shut: art.blink(t, 1), gape: flying ? 1 : 0.55 + pot.gulp * 0.3 }), { foot: true, sx: 1 + k, sy: 1 - k, rot: wig, bold: s < 110 ? 1.25 : 1 });
    }

    function renderHud() {
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      if (hud.moves !== g.moves) {
        el.moves.textContent = hud.moves = g.moves;
        el.moves.classList.toggle('warn', g.moves <= 3);
        if (g.moves <= 3) K.ui.bump(el.moves);
      }
      if (hud.score !== g.score) {
        el.score.textContent = (hud.score = g.score).toLocaleString('en-US');
        el.bar.style.width = Math.min(100, g.score / g.L.score * 100) + '%';
        el.bar.parentNode.classList.toggle('full', g.score >= g.L.score);
      }
      if (hud.got !== g.got && g.L.collect) {
        hud.got = g.got;
        el.collect.lastChild.textContent = Math.max(0, g.L.collect[1] - g.got) || '✓';
      }
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
    }

    function renderGoal() {
      el.target.textContent = 'Lvl ' + (g.lv + 1) + ' · target ' + g.L.score.toLocaleString('en-US');
      el.collect.hidden = !g.L.collect;
      if (g.L.collect && hud.kind !== g.L.collect[0] + '/' + g.lv) {
        hud.kind = g.L.collect[0] + '/' + g.lv;
        el.collect.innerHTML = piecePic(g.L.collect[0], 28) + '<span></span>';
      }
      hud.score = hud.got = -1;
    }

    // ── LOOP ──
    function tick(now) {
      frame = null;
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      update(fx.step(dt));
      if (g.state !== 'play') return;
      draw();
      renderHud();
      frame = requestAnimationFrame(tick);
    }
    function startLoop() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    // ── SCREENS ──
    const progress = () => load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    const starsFor = (L, score) => score >= L.score * 2 ? 3 : score >= L.score * 1.5 ? 2 : 1;
    const pieceRow = (k, name, desc, o) => `<div class="ss-piece">${piecePic(k, 38, o)}<div><b>${name}</b><span>${desc}</span></div></div>`;

    function titleScreen() {
      g.state = 'title';
      el.msg.hidden = true;
      const p = progress(), num = n => n.toLocaleString('en-US');
      const aim = L => `${num(L.score)} points${L.collect ? ` and ${L.collect[1]} ${PIECES[L.collect[0]].many}` : ''} in ${L.moves} moves${L.size ? ` · ${L.size}×${L.size} board` : ''}`;
      K.ui.title(el.screen, {
        id: 'stool-swap', name: 'Stool Swap', sub: 'Match 3 weird things found in poo', glow: 'rgba(245,200,66,0.45)',
        how: {
          draw: demo, key: 'ss-demo', line: ['Hit the target before your moves run out.'],
          pics: [[{ k: 0 }, 'Swap', 'two neighbours'], [{ k: 1 }, 'Match 3', 'in a row to flush them'], [{ k: 2 }, 'Go big', 'match 4 or 5 for a special poo']],
        },
        levels: LEVELS.map(L => ({ name: L.name, sub: aim(L) })), pic: bowlPic, stars: p.stars, best: i => p.best[i] && num(p.best[i]), play: startLevel,
        more: `<div class="ss-box">
          <div class="ss-lbl" style="margin-bottom:8px">Specials</div>
          <div class="ss-pieces">
            ${pieceRow(0, 'Stinker', 'match 4 or an L. Blows up the 3×3 around it', { mood: 'strain' }).replace('class="gik-i"', 'class="gik-i ss-stink"')}
            ${pieceRow(GOLD, 'Golden poo', 'match 5. Swap it to flush every piece of that type', { mood: 'cheeky' })}
          </div>
          <div class="ss-lbl" style="margin:12px 0 8px">What's in the bowl</div>
          <div class="ss-pieces">
            ${PIECES.map((pc, k) => pieceRow(k, pc.name, pc.desc)).join('')}
          </div>
        </div>`,
      });
    }

    function win() {
      g.state = 'over';
      el.msg.hidden = true;
      // Leftover moves pay out
      const bonus = g.moves * 60;
      g.score += bonus;
      const stars = starsFor(g.L, g.score);
      const p = progress();
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      const record = g.score > (p.best[g.lv] || 0);
      if (record) p.best[g.lv] = g.score;
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      save(PROGRESS_KEY, p);
      sound.play('win'); buzz([30, 60, 30]);
      const more = g.lv + 1 < LEVELS.length;
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      K.ui.show(el.screen, `
        <div class="ss-hero" data-hero></div>
        <div class="ss-title gik-title">Bowl Cleared!</div>
        <div class="ss-sub">Level ${g.lv + 1} · ${g.L.name}</div>
        ${K.ui.bigStars(stars)}
        <div class="ss-box ss-grid">
          <div><div class="ss-lbl">Score</div><div class="ss-val">${g.score.toLocaleString('en-US')}</div></div>
          <div><div class="ss-lbl">Spare moves</div><div class="ss-val" style="color:#f5c842">+${bonus}</div></div>
          <div><div class="ss-lbl">Paid to play</div><div class="ss-val green">${paid}</div></div>
          <div><div class="ss-lbl">Level record?</div><div class="ss-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + p.best[g.lv].toLocaleString('en-US')}</div></div>
        </div>
        ${more ? `<button type="button" class="ss-btn gik-chunk" data-next>${K.ui.icon('play')} Next level</button>` :
          '<div class="ss-note" style="font-size:14px;opacity:0.8;margin-bottom:8px">That\'s every level so far. More bowls coming soon.</div>'}
        <button type="button" class="ss-btn ghost" data-again>${K.ui.icon('again')} Play again</button>
        ${LINKS}`);
      // One very full toilet, burping up the odd bubble
      K.ui.hero(el.screen.querySelector('[data-hero]'), 132, (c, t) => {
        const k = Math.sin(t * 7) * 0.035;
        K.at(c, 100, 190, 176, x => art.toilet(x, { mood: 'glee', gape: 0.5 + 0.3 * Math.sin(t * 7) }), { foot: true, sx: 1 + k, sy: 1 - k });
        for (let i = 0; i < 3; i++) { const q = (t * 0.45 + i / 3) % 1; K.at(c, 100 + Math.sin(q * 7 + i * 2) * 34, 112 - q * 110, 16 + 22 * q, art.bubble, { bold: 1.6, alpha: 1 - q * q }); }
      });
      K.ui.party(el.wrap);
      wireEnd(more);
    }

    function lose() {
      g.state = 'over';
      el.msg.hidden = true;
      sound.play('lose');
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      const short = [];
      if (g.score < g.L.score) short.push((g.L.score - g.score).toLocaleString('en-US') + ' pts');
      if (g.L.collect && g.got < g.L.collect[1]) short.push((g.L.collect[1] - g.got) + ' ' + PIECES[g.L.collect[0]].name.toLowerCase());
      K.ui.show(el.screen, `
        <div class="ss-hero" data-hero></div>
        <div class="ss-title gik-title amber">Backed Up!</div>
        <div class="ss-sub">Out of moves, ${short.join(' and ')} short</div>
        <div class="ss-box ss-grid">
          <div><div class="ss-lbl">Score</div><div class="ss-val">${g.score.toLocaleString('en-US')}</div></div>
          <div><div class="ss-lbl">Paid to play</div><div class="ss-val green">${paid}</div></div>
        </div>
        <button type="button" class="ss-btn gik-chunk" data-again>${K.ui.icon('again')} Try again</button>
        ${LINKS}`);
      K.ui.hero(el.screen.querySelector('[data-hero]'), 118, (c, t) => {
        const push = Math.max(0, Math.sin(t * 3.4));
        K.at(c, 100, 190, 176, x => art.plunger(x, { mood: 'sad', shut: art.blink(t) }), { foot: true, sx: 1 + push * 0.09, sy: 1 - push * 0.13 });
      });
      wireEnd(false);
    }

    const LINKS = `
        <button type="button" class="ss-link" data-levels>${K.ui.icon('levels')}All levels</button>
        <button type="button" class="ss-link" data-exit>${K.ui.icon('back')}Back to the bog timer</button>`;
    function wireEnd(more) {
      const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
      if (more) on('[data-next]', () => startLevel(g.lv + 1));
      on('[data-again]', () => startLevel(g.lv));
      on('[data-levels]', titleScreen);
      on('[data-exit]', () => opts.onExit && opts.onExit());
    }

    // ── INPUT ──
    // Swipe a piece toward a neighbour, or tap one then tap a neighbour.
    let down = null;
    function cellAt(e) {
      const r = el.canvas.getBoundingClientRect();
      const c = Math.floor((e.clientX - r.left - bx) / T), rr = Math.floor((e.clientY - r.top - by) / T);
      return rr >= 0 && rr < N && c >= 0 && c < N ? [rr, c] : null;
    }
    function onDown(e) {
      if (g.state !== 'play') return;
      sound.init();
      const cell = cellAt(e);
      if (!cell) {
        // Give the toilet a poke
        const r = el.canvas.getBoundingClientRect();
        if (!g.ending && Math.hypot(e.clientX - r.left - pot.x, e.clientY - r.top - pot.y + pot.size * 0.4) < pot.size * 0.4) { sound.play('toot'); pot.gulp = 1; }
        return;
      }
      down = { cell, x: e.clientX, y: e.clientY, moved: false };
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function onMove(e) {
      if (!down || down.moved) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < T * 0.3) return;
      down.moved = true;
      const [r, c] = down.cell;
      const to = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
      trySwap(down.cell, to);
    }
    function onUp() {
      if (!down) return;
      const d = down; down = null;
      if (d.moved || g.busy) return;
      const s = g.sel, [r, c] = d.cell;
      if (s && Math.abs(s[0] - r) + Math.abs(s[1] - c) === 1) trySwap(s, d.cell);
      else {
        g.sel = s && s[0] === r && s[1] === c ? null : d.cell;
        if (g.sel) sound.play('tap');
      }
    }
    function onKey(e) { if (e.key === 'Escape' && opts.onExit) opts.onExit(); }
    function onVisible() { if (document.visibilityState === 'visible' && g.state === 'play') startLoop(); }

    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', () => { down = null; });
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    K.ui.mute(el.mute);
    titleScreen();
    layout();

    return {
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
      _test: { g, swap: trySwap, move: () => findMove(g.grid), start: startLevel, finish, runs: () => findRuns(g.grid), n: () => N },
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

  window.StoolSwap = { mount, LEVELS };
})();
