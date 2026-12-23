// ══ DUNG RUN ══
// Maze mini game: you're a toilet catching every poo while the Clean Squad
// tries to scrub you out. Loaded only when someone opens it from the bog timer.
//
// window.DungRun.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  // The shared sounds, art and effects (games/kit.js). Set when the game opens.
  const NEED = 2;
  let K;

  // # wall, . poo, o golden poo, T U-bend (comes out the other side), P you, B Bleachy,
  // 1 2 3 the rest of the Squad in their cupboard. Tall phones get the tall one.
  const MAZES = {
    tall: [
      '#############',
      '#o....#....o#',
      '#.###.#.###.#',
      '#.....B.....#',
      '#.#.#####.#.#',
      '#.#...#...#.#',
      '#.###.#.###.#',
      '#...........#',
      '###.#####.###',
      '###.#   #.###',
      'T  .#213#.  T',
      '###.     .###',
      '###.#####.###',
      '#.....#.....#',
      '#.###.#.###.#',
      '#o..#.P.#..o#',
      '###.#.#.#.###',
      '#.....#.....#',
      '#.###.#.###.#',
      '#.#.......#.#',
      '#.#.#####.#.#',
      '#...........#',
      '#############',
    ],
    short: [
      '#############',
      '#o....#....o#',
      '#.###.#.###.#',
      '#.....B.....#',
      '#.#.#####.#.#',
      '#...#   #...#',
      '###.#213#.###',
      'T  .     .  T',
      '###.#####.###',
      '#.....#.....#',
      '#.###.#.###.#',
      '#o..#.P.#..o#',
      '###.#.#.#.###',
      '#.....#.....#',
      '#.###.#.###.#',
      '#...........#',
      '#############',
    ],
  };
  const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];
  // Every level is a different dunny
  const DUNNIES = [
    { name: 'Pub dunny', floor: ['#17363F', '#1C404A'], wall: '#37B8A6', side: '#1A6C64', lite: '#A6F2E3' },
    { name: 'Office loo', floor: ['#1A2B4C', '#203459'], wall: '#5F97EC', side: '#2B58A4', lite: '#C6DCFF' },
    { name: 'Festival portaloo', floor: ['#2D1E43', '#36254F'], wall: '#D86CC0', side: '#86327A', lite: '#FFC9F1' },
    { name: 'Servo toilet', floor: ['#173A2E', '#1C4537'], wall: '#F28C3C', side: '#A34C14', lite: '#FFD2A6' },
    { name: 'Posh hotel', floor: ['#33203A', '#3D2745'], wall: '#EFE4CB', side: '#A5936F', lite: '#FFFFFF' },
  ];

  // ── THE CLEAN SQUAD ──
  // Each one is drawn in the arcade's 200 × 200 cartoon box. o.sick = the golden poo is on.
  const SICK = ['#CBEB7A', '#5E9A2C'];
  const squadFace = (o, mood) => Object.assign({ mood: o.sick ? 'scared' : mood }, o.sick ? { skin: SICK[0] } : null, o);
  function bottle(c, o) {
    const { ink, box, face, shine } = K.art;
    box(c, 78, 10, 44, 32, 9, K.TONES.por, 7);
    box(c, 86, 38, 28, 18, 4, K.TONES.por, 6);
    ink(c, 'M62 72 Q64 52 84 52 L116 52 Q136 52 138 72 L150 96 Q158 106 158 120 L158 164 Q158 186 136 186 L64 186 Q42 186 42 164 L42 120 Q42 106 50 96 Z', o.sick ? SICK : ['#9BE3FA', '#2C8AC2'], 52, 186);
    box(c, 58, 148, 84, 26, 9, '#fff', 4);
    ink(c, 'M100 152 Q109 161 100 169 Q91 161 100 152 Z', '#2C8AC2', 0, 0, 0);
    face(c, 100, 100, 0.92, squadFace(o, 'angry'));
    shine(c, 54, 128, 4.5, 20, 0.6);
  }
  function sponge(c, o) {
    const { ink, box, oval, eyes, mouth, shine } = K.art;
    ink(c, 'M34 86 Q32 66 50 66 L150 66 Q168 66 166 86 Q160 102 168 122 Q162 140 168 162 Q168 184 150 184 L50 184 Q32 184 32 162 Q38 140 32 122 Q40 102 34 86 Z', o.sick ? SICK : ['#FFE98A', '#E8AC1C'], 66, 184);
    box(c, 26, 36, 148, 40, 14, ['#69D184', '#2B7F47'], 7);
    [[52, 96, 7], [150, 104, 6], [58, 166, 8], [142, 168, 6], [104, 90, 4], [48, 134, 4]].forEach(([x, y, r]) => oval(c, x, y, r, r * 0.8, o.sick ? '#4F8425' : '#C98A12'));
    eyes(c, 100, 112, 40, 16, 18, Object.assign({ skin: '#F3C94A', tilt: o.sick ? 0 : 0.14 }, o));
    if (o.sick) { mouth(c, 100, 146, 46, 14, 'wobble'); return; }
    // A monocle and a proper moustache: he is a Sir, after all
    c.beginPath(); c.arc(120, 112, 25, 0, K.TAU); c.strokeStyle = K.OUT; c.lineWidth = 10; c.stroke(); c.strokeStyle = '#FFD84D'; c.lineWidth = 5; c.stroke();
    K.art.line(c, 'M144 118 Q158 136 150 158', '#FFD84D', 4);
    ink(c, 'M100 144 Q84 130 66 142 Q56 148 46 138 Q48 164 76 162 Q92 160 100 150 Q108 160 124 162 Q152 164 154 138 Q144 148 134 142 Q116 130 100 144 Z', '#6B3E1C', 0, 0, 5);
    shine(c, 60, 48, 18, 4, 0.5);
  }
  function can(c, o) {
    const { ink, box, face, shine, flower } = K.art;
    box(c, 82, 10, 36, 26, 8, K.TONES.por, 7);
    ink(c, 'M56 66 Q56 32 100 32 Q144 32 144 66 Z', K.TONES.por, 32, 66);
    box(c, 50, 60, 100, 126, 18, o.sick ? SICK : ['#DDBFFC', '#8656C6'], 7);
    face(c, 100, 98, 0.94, squadFace(o, 'smug'));
    c.save(); c.translate(82, 142); c.scale(0.18, 0.18); flower(c); c.restore();
    shine(c, 62, 122, 4.5, 26, 0.55);
  }
  function plunger(c, o) {
    K.art.plunger(c, Object.assign(squadFace(o, 'cheeky'), o.sick ? { cup: SICK, rim: ['#93C24A', '#4B7F20'] } : null));
  }

  const SQUAD = [
    { name: 'Bleachy', draw: bottle, color: '#7FD3F5', ai: 'chase', at: 'B', release: 0, desc: 'bottle, hunts you direct' },
    { name: 'The Plunger', draw: plunger, color: '#F07A72', ai: 'ambush', at: '1', release: 2.5, desc: 'cuts you off ahead' },
    { name: 'Sir Scrubs', draw: sponge, color: '#F5C842', ai: 'random', at: '2', release: 5, desc: 'sponge, fast, dumb' },
    { name: 'Fresh Breeze', draw: can, color: '#C9A2F5', ai: 'shy', at: '3', release: 8, desc: 'wanders, smells nice' },
  ];
  const BEST_KEY = 'gi.dungrun.best';

  const CSS = `
  .dr { position: relative; display: flex; flex-direction: column; height: 100%; touch-action: none;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .dr-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .dr-stat { flex: 1; min-width: 0; }
  .dr-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .dr-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; transform-origin: 0 50%; }
  .dr-val.green { color: var(--green, #4caf6e); }
  .dr-rolls { height: 26px; display: flex; align-items: center; margin-left: -3px; }
  .dr-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .dr-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 18px; background: #17363f; transition: box-shadow 0.2s; }
  .dr-stage canvas { display: block; }
  .dr-stage::after { content: ''; position: absolute; inset: 0; border-radius: 18px; pointer-events: none; box-shadow: inset 0 0 0 3px #3f230c; transition: box-shadow 0.2s; }
  .dr-stage.turbo::after { box-shadow: inset 0 0 0 4px #f5c842, inset 0 0 34px rgba(245,200,66,0.55); }
  .dr-hint { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 2px; text-transform: uppercase;
    color: var(--muted, #a08060); text-align: center; padding: 8px 0 0; }
  /* Scrolls on short phones: auto margins centre it without cutting off the top, and the
     swipe-to-steer handler leaves these screens alone */
  .dr-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto;
    overscroll-behavior: contain; touch-action: pan-y;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .dr-screen > :first-child { margin-top: auto; }
  .dr-screen > :last-child { margin-bottom: auto; }
  /* Play stays in view on short phones while the instructions scroll under it */
  .dr-btn[data-go] { position: sticky; bottom: 4px; z-index: 1; box-shadow: 0 4px 0 #a87808, 0 -10px 18px 10px var(--bg, #1a1208), 0 12px 0 var(--bg, #1a1208); }
  .dr-btn[data-go]:active { transform: translateY(3px) !important; box-shadow: 0 1px 0 #a87808, 0 -10px 18px 10px var(--bg, #1a1208), 0 12px 0 var(--bg, #1a1208); }
  .dr-screen[hidden] { display: none; }
  .dr-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(127,211,245,0.45)); }
  .dr-title { font-family: 'Bebas Neue', sans-serif; font-size: 72px; line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .dr-title.amber { color: #ff9440; }
  .dr-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 16px; }
  .dr-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 10px; }
  .dr-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 14px 16px; text-align: left; margin-bottom: 12px; }
  .dr-squad { display: flex; align-items: center; gap: 12px; padding: 4px 0; }
  .dr-squad b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 19px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .dr-squad span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .dr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .dr-grid .dr-val { font-size: 34px; }
  .dr-note { font-size: 14px; opacity: 0.8; margin-top: 12px; }
  .dr-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .dr-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .dr-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  `;

  function injectCss() {
    if (document.getElementById('dr-style')) return;
    const s = document.createElement('style');
    s.id = 'dr-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const PLAY_ICON = '<svg width="0.8em" height="0.8em" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="vertical-align:-0.05em"><path d="M7 4.8v14.4a1.2 1.2 0 0 0 1.8 1l11.6-7.2a1.2 1.2 0 0 0 0-2L8.8 3.8A1.2 1.2 0 0 0 7 4.8z"/></svg>';

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, load, save, art } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="dr">
        <div class="dr-hud">
          <div class="dr-stat"><div class="dr-lbl">Score</div><div class="dr-val" data-score>0</div></div>
          <div class="dr-stat"><div class="dr-lbl">Paid to play</div><div class="dr-val green" data-paid>$0.00</div></div>
          <div class="dr-stat"><div class="dr-lbl">Rolls left</div><div class="dr-rolls" data-rolls></div></div>
          <button type="button" class="dr-mute" data-mute></button>
        </div>
        <div class="dr-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="dr-hint">Swipe to slide · arrow keys on desktop</div>
        <div class="dr-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      wrap: $('.dr'), stage: $('.dr-stage'), canvas: $('canvas'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      score: $('[data-score]'), paid: $('[data-paid]'), rolls: $('[data-rolls]'), mute: $('[data-mute]'),
    };
    const ctx = el.canvas.getContext('2d');
    sound.prime(['start', 'drip', 'plop', 'power', 'plunge', 'eek', 'splash', 'whoosh', 'ripper', 'glug', 'slidedown', 'flush', 'record', 'lose', 'win', 'tap']);

    // The maze being played, and the squares that matter in it
    let maze, COLS, ROWS, spot, houseRow;
    function setMaze(m) {
      maze = m; COLS = m[0].length; ROWS = m.length;
      spot = {};
      m.forEach((row, r) => [...row].forEach((ch, c) => { if ('PB123'.includes(ch)) spot[ch] = [c, r]; }));
      houseRow = spot[1][1];
    }
    function cell(c, r) {
      if (r < 0 || r >= ROWS) return '#';
      if (c < 0 || c >= COLS) return maze[r][0] === 'T' ? ' ' : '#';
      return maze[r][c];
    }
    const open = (c, r) => cell(c, r) !== '#';
    const isHouse = (c, r) => c >= 5 && c <= 7 && (r === houseRow || r === houseRow - 1);

    let T = 20, W = 0, H = 0, ox = 0, oy = 0, dpr = 1, bg = null, bgLite = null, pooImg = null;
    const fx = K.fx(20);
    const g = {
      state: 'title', level: 1, score: 0, lives: 3, caught: 0, playSecs: 0, timer: 0,
      dots: null, left: 0, fright: 0, combo: 0, killer: null, clock: 0, chomp: 0, streak: 0, streakT: 0, shown: 0,
      player: null, enemies: [], want: null,
    };
    let frame = null, last = 0, alive = true, hud = {};

    // ── LAYOUT ──
    const pickMaze = r => (r.height / r.width > 1.5 ? MAZES.tall : MAZES.short);
    function layout() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (!g.player) setMaze(pickMaze(r));
      T = Math.max(8, Math.floor(Math.min((r.width - 2) / COLS, (r.height - 6) / ROWS)));
      W = r.width; H = r.height;
      ox = Math.round((W - T * COLS) / 2); oy = Math.round((H - T * ROWS) / 2);
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      el.canvas.width = Math.round(W * dpr); el.canvas.height = Math.round(H * dpr);
      el.canvas.style.width = W + 'px'; el.canvas.style.height = H + 'px';
      fx.unit = T;
      buildSprites();
      draw();
    }

    // The room: tiled floor, glossy rounded walls with a bit of height, the Squad's cupboard and the U-bends
    function buildRoom(flash) {
      const k = document.createElement('canvas'), look = DUNNIES[(g.level - 1) % DUNNIES.length];
      k.width = el.canvas.width; k.height = el.canvas.height;
      const b = k.getContext('2d');
      b.scale(dpr, dpr);
      K.tiles(b, W, H, T / 2, look.floor[0], look.floor[1], 'rgba(0,0,0,0.5)');
      b.translate(ox + T / 2, oy + T / 2);
      const wall = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < COLS && maze[r][c] === '#';
      const line = new Path2D(), blocks = new Path2D(), lit = new Path2D(); // lit = edges the light catches
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (!wall(c, r)) continue;
        const x = c * T, y = r * T;
        line.moveTo(x, y); line.lineTo(x + 0.01, y);
        if (wall(c + 1, r)) { line.moveTo(x, y); line.lineTo(x + T, y); }
        if (wall(c, r + 1)) { line.moveTo(x, y); line.lineTo(x, y + T); }
        if (wall(c + 1, r) && wall(c, r + 1) && wall(c + 1, r + 1)) blocks.rect(x, y, T, T);
        if (wall(c + 1, r) && !(wall(c, r - 1) && wall(c + 1, r - 1))) { lit.moveTo(x, y); lit.lineTo(x + T, y); }
        if (wall(c, r + 1) && !(wall(c - 1, r) && wall(c - 1, r + 1))) { lit.moveTo(x, y); lit.lineTo(x, y + T); }
      }
      const thick = T * 0.62, ol = Math.max(1.6, T * 0.085);
      const coat = (colour, width, dx, dy) => {
        b.save(); b.translate(dx, dy);
        b.strokeStyle = b.fillStyle = colour; b.lineWidth = width; b.lineCap = b.lineJoin = 'round';
        b.stroke(line); b.fill(blocks);
        b.restore();
      };
      // The Squad's cupboard: floorboards, a mop bucket and a sign
      const hx = 5 * T - T / 2, hy = (houseRow - 1) * T - T / 2;
      b.fillStyle = '#6E4522'; b.fillRect(hx - T * 0.2, hy - T * 0.2, T * 3.4, T * 2.35);
      b.fillStyle = 'rgba(0,0,0,0.22)';
      for (let i = 0; i < 6; i++) b.fillRect(hx - T * 0.2, hy + i * T * 0.42, T * 3.4, Math.max(1, T * 0.05));
      coat('rgba(0,0,0,0.3)', thick + ol * 2, 0, T * 0.24);
      coat(K.OUT, thick + ol * 2, 0, T * 0.13);
      coat(look.side, thick, 0, T * 0.13);
      coat(K.OUT, thick + ol * 2, 0, -T * 0.05);
      coat(flash ? '#FFFFFF' : look.wall, thick, 0, -T * 0.05);
      b.lineCap = b.lineJoin = 'round';
      b.save(); b.translate(0, -T * 0.16); b.globalAlpha = 0.5; b.strokeStyle = look.lite; b.lineWidth = T * 0.2; b.stroke(lit);
      b.translate(0, -T * 0.05); b.globalAlpha = 0.85; b.strokeStyle = '#fff'; b.lineWidth = T * 0.05; b.stroke(lit); b.restore();
      // Sign over the cupboard
      const sy = (houseRow - 2) * T - T * 0.05;
      K.art.box(b, 6 * T - T * 1.55, sy - T * 0.33, T * 3.1, T * 0.66, T * 0.14, '#FFF3D6', T * 0.09);
      b.font = `${T * 0.52}px 'Bebas Neue', sans-serif`; b.textAlign = 'center'; b.textBaseline = 'middle';
      b.fillStyle = K.OUT; b.fillText('CLEANERS ONLY', 6 * T, sy + T * 0.04);
      // U-bends: a copper pipe end on each side
      for (let r = 0; r < ROWS; r++) if (maze[r][0] === 'T') {
        for (const s of [0, 1]) {
          b.save();
          b.translate(s ? (COLS - 1) * T : 0, r * T);
          if (s) b.scale(-1, 1);
          const g1 = b.createLinearGradient(0, -T * 0.5, 0, T * 0.5);
          g1.addColorStop(0, '#FFD0A0'); g1.addColorStop(0.45, '#E08C46'); g1.addColorStop(1, '#8E4A1C');
          K.art.box(b, -T * 1.2, -T * 0.42, T * 1.35, T * 0.84, T * 0.1, g1, T * 0.09);
          K.art.oval(b, T * 0.16, 0, T * 0.24, T * 0.5, '#E9A05C', T * 0.09);
          K.art.oval(b, T * 0.18, 0, T * 0.14, T * 0.34, K.DARK, T * 0.05);
          b.restore();
        }
      }
      return k;
    }
    function buildSprites() {
      bg = buildRoom(false); bgLite = null;
      pooImg = K.spr(T * 0.66 * dpr, c => art.poo(c, { plain: true, tone: ['#D9904E', '#8A4E22'] }), { bold: 1.9 });
    }

    // ── GAME SETUP ──
    function resetDots() {
      g.dots = maze.map(row => row.split(''));
      g.left = 0;
      for (const row of g.dots) for (const ch of row) if (ch === '.' || ch === 'o') g.left++;
    }

    function resetActors() {
      const [px, py] = spot.P;
      g.player = { x: px, y: py, tx: px, ty: py, dx: 0, dy: 0, face: [0, 0] };
      g.want = [-1, 0];
      g.fright = 0;
      el.stage.classList.remove('turbo');
      g.enemies = SQUAD.map(s => {
        const [x, y] = spot[s.at];
        return { ...s, x, y, tx: x, ty: y, dx: 0, dy: 0, mode: isHouse(x, y) ? 'house' : 'roam', wait: s.release, sick: false, grow: 1, seed: x };
      });
    }

    function newGame() {
      sound.init();
      setMaze(pickMaze(el.stage.getBoundingClientRect()));
      g.level = 1; g.score = 0; g.lives = 3; g.caught = 0; g.playSecs = 0; g.streak = 0;
      fx.clear();
      resetDots(); resetActors(); layout();
      el.screen.hidden = true;
      sound.play('start');
      setState('ready', 1.7, 'GET READY');
      startLoop();
    }

    function setState(state, time, msg, tone) {
      g.state = state; g.timer = time || 0;
      if (msg) K.ui.flash(el.msg, msg, tone); else el.msg.hidden = true;
    }

    // ── MOVEMENT ──
    function step(e, speed, dt, choose) {
      let move = speed * dt;
      while (move > 0) {
        if (e.x === e.tx && e.y === e.ty) {
          if (e.tx < 0) { e.x = e.tx = COLS - 1; if (e === g.player) sound.play('whoosh'); }
          else if (e.tx >= COLS) { e.x = e.tx = 0; if (e === g.player) sound.play('whoosh'); }
          const d = choose(e);
          if (!d) { e.dx = e.dy = 0; return; }
          e.dx = d[0]; e.dy = d[1];
          e.tx = e.x + e.dx; e.ty = e.y + e.dy;
        }
        const dist = Math.abs(e.tx - e.x) + Math.abs(e.ty - e.y);
        const s = Math.min(dist, move);
        e.x += e.dx * s; e.y += e.dy * s; move -= s;
        if (s === dist) { e.x = e.tx; e.y = e.ty; }
      }
    }

    function choosePlayer(p) {
      eat(p.x, p.y);
      const w = g.want;
      if (w && open(p.x + w[0], p.y + w[1])) return w;
      if ((p.dx || p.dy) && open(p.x + p.dx, p.y + p.dy)) return [p.dx, p.dy];
      return null;
    }

    function chooseEnemy(e) {
      if (e.mode === 'leave') {
        if (isHouse(e.x, e.y)) return [0, 1];
        e.mode = 'roam';
      }
      let opts = DIRS.filter(([dx, dy]) => open(e.x + dx, e.y + dy) && !isHouse(e.x + dx, e.y + dy) && !(dx === -e.dx && dy === -e.dy && (e.dx || e.dy)));
      if (!opts.length) opts = DIRS.filter(([dx, dy]) => open(e.x + dx, e.y + dy));
      if (!opts.length) return null;
      const p = g.player;
      let target = null;
      if (e.sick) target = null;
      else if (e.ai === 'chase') target = [p.tx, p.ty];
      else if (e.ai === 'ambush') target = [p.tx + p.dx * 4, p.ty + p.dy * 4];
      else if (e.ai === 'random') target = Math.random() < 0.35 ? [p.tx, p.ty] : null;
      else if (e.ai === 'shy') target = Math.hypot(p.tx - e.x, p.ty - e.y) < 6 ? [p.tx, p.ty] : [1, ROWS - 2];
      if (!target) return opts[Math.floor(Math.random() * opts.length)];
      let best = opts[0], bestD = Infinity;
      for (const d of opts) {
        const dd = (e.x + d[0] - target[0]) ** 2 + (e.y + d[1] - target[1]) ** 2;
        if (dd < bestD) { bestD = dd; best = d; }
      }
      return best;
    }

    // Where a square is on the canvas
    const px = c => ox + (c + 0.5) * T, py = r => oy + (r + 0.5) * T;

    function eat(c, r) {
      if (c < 0 || c >= COLS) return;
      const ch = g.dots[r][c];
      if (ch !== '.' && ch !== 'o') return;
      g.dots[r][c] = ' ';
      g.left--; g.caught++;
      g.chomp = 1;
      if (ch === '.') {
        g.score += 10;
        // Poos caught in a row climb the scale, like a bowl filling up
        sound.play('drip', { rate: 0.55 + 0.05 * (g.streak % 12), vol: 1.1, loose: 0.02 });
        if (g.streak % 4 === 0) sound.play('plop', { vol: 0.5, rate: 1.2 });
        g.streak++; g.streakT = 0.45;
        fx.burst('drop', px(c), py(r), 3, { col: '#7FD0F0', size: 0.1, speed: 5, life: 0.4, dir: -K.TAU / 4, arc: 2.4 });
      } else {
        g.score += 50; sound.play('power'); buzz(30);
        g.fright = Math.max(4.5, 9.75 - g.level * 0.75); g.combo = 0;
        for (const e of g.enemies) if (e.mode !== 'house') {
          e.sick = true;
          if (e.dx || e.dy) { e.tx -= e.dx; e.ty -= e.dy; e.dx = -e.dx; e.dy = -e.dy; }
        }
        fx.burst('star', px(c), py(r), 14, { col: '#F5C842', size: 0.22, speed: 9, grav: 6, life: 0.8 });
        fx.ring(px(c), py(r), 3.4, '#F5C842', 0.5);
        fx.kick(4);
        K.ui.flash(el.msg, 'TURBO FLUSH!', '', 1000, '30px');
      }
    }

    // ── UPDATE ──
    function update(dt) {
      g.clock += dt;
      if (g.state === 'ready' || g.state === 'dying' || g.state === 'clear') g.playSecs += dt;
      if (g.chomp > 0) g.chomp = Math.max(0, g.chomp - dt * 7);
      if (g.streakT > 0 && (g.streakT -= dt) <= 0) g.streak = 0;
      for (const e of g.enemies) if (e.grow < 1) e.grow = Math.min(1, e.grow + dt * 3);
      if (g.state === 'ready') { if ((g.timer -= dt) <= 0) setState('play'); return; }
      if (g.state === 'dying') {
        if (!still && Math.random() < dt * 22) fx.burst('blob', px(g.player.x), py(g.player.y) - T * 0.2, 1, { speed: 9, size: 0.2, dir: -K.TAU / 4, arc: 1.4, life: 0.9 });
        if ((g.timer -= dt) <= 0) {
          if (--g.lives <= 0) return gameOver();
          resetActors(); sound.play('start', { rate: 1.1 }); setState('ready', 1.4, 'GO AGAIN');
        }
        return;
      }
      if (g.state === 'clear') {
        if ((g.timer -= dt) <= 0) {
          g.level++; resetDots(); resetActors(); buildSprites(); sound.play('start');
          setState('ready', 1.6, 'LEVEL ' + g.level + ' ' + DUNNIES[(g.level - 1) % DUNNIES.length].name.toUpperCase());
        }
        return;
      }
      if (g.state !== 'play') return;
      g.playSecs += dt;

      const p = g.player, w = g.want;
      // Reversing works mid-tile, everything else waits for the next junction
      if (w && (p.dx || p.dy) && w[0] === -p.dx && w[1] === -p.dy) {
        p.tx -= p.dx; p.ty -= p.dy; p.dx = w[0]; p.dy = w[1];
      }
      step(p, 6, dt, choosePlayer);

      if (g.fright > 0) {
        const was = g.fright;
        g.fright -= dt;
        // Ticks down the last second and a half
        if (g.fright < 1.5 && Math.ceil(was * 4) !== Math.ceil(g.fright * 4)) sound.play('tap', { vol: 1.6 });
        if (!still && Math.random() < dt * 9) fx.burst('star', px(p.x), py(p.y), 1, { col: '#FFE98A', size: 0.13, speed: 3, grav: 4, life: 0.6, spread: 0.4 });
        if (g.fright <= 0) for (const e of g.enemies) e.sick = false;
      }
      el.stage.classList.toggle('turbo', g.fright > 0);

      const base = Math.min(7, 4.8 + (g.level - 1) * 0.35);
      for (const e of g.enemies) {
        if (e.mode === 'house') {
          if ((e.wait -= dt) <= 0) { e.mode = 'leave'; }
          continue;
        }
        const speed = e.sick ? 3.2 : base + (e.ai === 'random' ? 0.5 : 0);
        step(e, speed, dt, chooseEnemy);
        let dx = Math.abs(e.x - p.x), dy = Math.abs(e.y - p.y);
        if (dx > COLS / 2) dx = COLS - dx;
        if (dx + dy < 0.7) {
          if (e.sick) flushed(e);
          else {
            g.killer = e;
            sound.play('ripper'); sound.play('glug', { delay: 0.5 }); sound.play('slidedown', { delay: 0.62 }); buzz([120, 40, 160]);
            el.stage.classList.remove('turbo');
            fx.kick(12); fx.freeze(0.12);
            fx.burst('blob', px(p.x), py(p.y), 16, { speed: 13, size: 0.22, life: 1 });
            setState('dying', 1.5, 'CLOGGED!', 'bad');
            return;
          }
        }
      }
      if (g.left <= 0) {
        sound.play('flush'); sound.play('record', { delay: 0.25 }); buzz([30, 60, 30]);
        el.stage.classList.remove('turbo');
        for (let i = 0; i < 5; i++) fx.burst('conf', ox + T * COLS * (0.1 + i * 0.2), oy + T * ROWS * 0.75, 9, { speed: 24, arc: 0.9, size: 0.24, life: 1.6, grav: 15, cols: K.PARTY });
        setState('clear', 1.9, 'BOG CLEARED!', 'good');
      }
    }

    // One of the Squad goes down the pan and pops back up in the cupboard
    function flushed(e) {
      g.combo++;
      const pts = 100 * 2 ** g.combo;
      g.score += pts;
      const x = px(e.x), y = py(e.y);
      sound.play('plunge', { rate: 1 + g.combo * 0.06 }); sound.play('splash'); sound.play('eek', { delay: 0.05 }); buzz([20, 40, 20]);
      fx.freeze(0.09); fx.kick(6);
      fx.burst('drop', x, y, 16, { col: '#7FD0F0', size: 0.16, speed: 12, life: 0.7 });
      fx.burst('bubble', x, y, 6, { size: 0.2, speed: 4, grav: -4, life: 0.9 });
      fx.ring(x, y, 2, '#FFFFFF');
      fx.say('+' + pts, x, y - T * 0.4, { size: 1.25, col: '#8BE39D', life: 1.1 });
      K.ui.flash(el.msg, 'FLUSHED ' + e.name.toUpperCase() + '!', 'good', 950, '30px');
      const [hx, hy] = spot[1];
      Object.assign(e, { x: hx, y: hy, tx: hx, ty: hy, dx: 0, dy: 0, mode: 'house', wait: 2.5, sick: false, grow: -1.2 });
    }

    // ── DRAW ──
    function shadow(x, y, w) { ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.34, 0, 0, K.TAU); ctx.fill(); }

    function draw() {
      if (!bg) return;
      const t = g.clock;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      let room = bg;
      // Cleared: the walls blink white
      if (g.state === 'clear' && !still && Math.floor(g.timer * 6) % 2) room = bgLite || (bgLite = buildRoom(true));
      ctx.drawImage(room, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      const dots = g.dots || maze;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const ch = dots[r][c];
        if (ch === '.') {
          const s = T * 0.66, bob = still ? 0 : Math.sin(t * 3.2 + c * 0.9 + r * 0.6) * T * 0.035;
          ctx.drawImage(pooImg, px(c) - s / 2, py(r) - s / 2 + bob, s, s);
        } else if (ch === 'o') {
          const p = still ? 0 : Math.sin(t * 5 + c);
          ctx.save();
          ctx.translate(px(c), py(r));
          ctx.rotate(still ? 0 : t * 0.8);
          ctx.fillStyle = 'rgba(255,225,110,0.3)';
          ctx.beginPath();
          for (let i = 0; i < 16; i++) { const a = i * K.TAU / 16, k = T * (i % 2 ? 0.5 : 0.82 + p * 0.06); ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
          ctx.fill();
          ctx.restore();
          K.at(ctx, px(c), py(r) - T * 0.04, T * 1.12, x => art.poo(x, { tone: 'gold', mood: 'glee' }), { bold: 1.5, sx: 1 + p * 0.05, sy: 1 - p * 0.05 });
        }
      }
      if (g.player) { drawSquad(t); drawPlayer(t); }
      fx.draw(ctx);
      ctx.restore();
    }

    function drawSquad(t) {
      const flashing = g.fright > 0 && g.fright < 1.5 && Math.floor(t * 7) % 2 === 0;
      const size = T * 1.46;
      for (const e of g.enemies) {
        if (e.grow <= 0) continue;
        const home = e.mode === 'house', walk = still ? 0 : t * (home ? 5 : 10) + e.seed;
        const hop = Math.abs(Math.sin(walk)), grow = K.ease.back(Math.max(0.01, e.grow));
        const x = px(e.x), y = py(e.y) + T * 0.56;
        shadow(x, y - T * 0.02, T * 0.42 * grow);
        const near = g.player ? [K.clamp((g.player.x - e.x) / 3, -1, 1), K.clamp((g.player.y - e.y) / 3, -1, 1)] : [0, 0];
        const look = e.sick ? [Math.sin(t * 13 + e.seed), 0.2] : near;
        ctx.save();
        if (e.sick && flashing) ctx.globalAlpha = 0.45;
        K.at(ctx, x, y - (still ? 0 : hop * T * 0.13), size, c => e.draw(c, { sick: e.sick, look, shut: still ? 0 : art.blink(t, e.seed) }), {
          bold: 1.45, foot: true, rot: still ? 0 : Math.sin(walk) * (e.sick ? 0.16 : 0.09),
          sx: grow * (1.05 - hop * 0.08), sy: grow * (0.95 + hop * 0.1),
        });
        ctx.restore();
      }
    }

    function drawPlayer(t) {
      const p = g.player, moving = p.dx || p.dy, dying = g.state === 'dying';
      if (moving) p.face = [p.dx, p.dy];
      const run = still ? 0 : (p.x + p.y) * Math.PI, hop = moving ? Math.abs(Math.sin(run)) : 0;
      const x = px(p.x), y = py(p.y) + T * 0.56;
      // Anyone too close and it looks worried
      const close = g.fright <= 0 && g.enemies.some(e => e.mode === 'roam' && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < 3.2);
      let mood = close ? 'scared' : g.fright > 0 ? 'angry' : 'happy', gape = Math.max(g.chomp, moving ? 0.35 + 0.3 * Math.sin(t * 16) : 0.3 + 0.08 * Math.sin(t * 3));
      let rot = moving ? p.dx * 0.13 + (still ? 0 : Math.sin(run) * 0.05) : 0, sx = 1.04 - hop * 0.07, sy = 0.96 + hop * 0.09, alpha = 1;
      if (dying) {
        const k = 1 - g.timer / 1.5;
        mood = 'dizzy'; gape = 1;
        if (!still) { rot = Math.sin(k * 40) * 0.2 * (1 - k); sx = 1 + 0.18 * Math.sin(k * 34) * (1 - k); sy = 1 / sx; }
        alpha = k > 0.8 ? (1 - k) * 5 : 1;
      } else if (g.state === 'clear') { mood = 'glee'; if (!still) { sy = 1 + 0.12 * Math.sin(t * 16); sx = 2 - sy; } }
      shadow(x, y - T * 0.02, T * 0.5);
      if (g.fright > 0 && !dying) {
        ctx.fillStyle = `rgba(255,220,90,${0.22 + (still ? 0 : 0.1 * Math.sin(t * 12))})`;
        ctx.beginPath(); ctx.arc(x, y - T * 0.6, T * 0.95, 0, K.TAU); ctx.fill();
      }
      const turbo = g.fright > 0 && (g.fright > 1.5 || Math.floor(t * 7) % 2 === 0);
      K.at(ctx, x, y - hop * T * 0.12, T * 1.6, c => art.toilet(c, { tone: turbo ? 'gold' : 'por', skin: turbo ? '#E3A200' : undefined, mood, gape: K.clamp(gape, 0, 1), look: [p.face[0] * 0.9, p.face[1] * 0.9 - 0.05], shut: still || dying ? 0 : art.blink(t, 2) }),
        { bold: 1.35, foot: true, rot, sx, sy, alpha });
    }

    function renderHud() {
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      // The score rolls up to where it should be
      if (g.shown < g.score) g.shown = Math.min(g.score, g.shown + Math.max(10, Math.ceil((g.score - g.shown) / 80) * 10));
      else g.shown = g.score;
      if (hud.score !== g.shown) el.score.textContent = (hud.score = g.shown).toLocaleString('en-US');
      if (hud.big !== g.score) { if (g.score - (hud.big || 0) >= 50) K.ui.bump(el.score); hud.big = g.score; }
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
      if (hud.lives !== g.lives) { el.rolls.innerHTML = K.pic('roll', 24, { plain: true }).repeat(Math.max(0, g.lives)) || '—'; hud.lives = g.lives; }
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
      const best = load(BEST_KEY, 0);
      K.ui.show(el.screen, `
        <div class="dr-hero"><img class="game-hero-art gik-idle" src="icons/games/dung-run.svg" alt="" width="112" height="112"></div>
        <div class="dr-title gik-title">Dung Run</div>
        <div class="dr-sub">Catch every poo. Dodge the Clean Squad.</div>
        <div class="dr-box dr-grid">
          <div><div class="dr-lbl">Your bog record</div><div class="dr-val">${best.toLocaleString('en-US')}</div></div>
          <div><div class="dr-lbl">Lives</div><div class="dr-val">${K.pic('roll', 34, { plain: true }).repeat(3)}</div></div>
        </div>
        <div class="dr-box">
          <div class="dr-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="dr-instr-text">Swipe to steer the toilet and catch every poo to clear the bowl. Don't let the Clean Squad get you. You've got 3 lives.</div>
          <div class="dr-lbl" style="margin-bottom:6px">The Clean Squad</div>
          ${SQUAD.map(s => `<div class="dr-squad">${K.pic(s.draw, 40, {}, s.name)}
            <div><b style="color:${s.color}">${s.name}</b><span>${s.desc}</span></div></div>`).join('')}
          <div class="dr-squad">${K.pic('poo', 40, { tone: 'gold', mood: 'glee' })}
            <div><b style="color:#f5c842">Golden poo</b><span>turbo flush: the Squad turns green and runs</span></div></div>
        </div>
        <button type="button" class="dr-btn" data-go>${PLAY_ICON} Start flushing</button>`);
      el.screen.querySelector('[data-go]').onclick = newGame;
    }

    function gameOver() {
      g.state = 'over';
      el.msg.hidden = true;
      el.stage.classList.remove('turbo');
      const best = load(BEST_KEY, 0);
      const record = g.score > best;
      if (record) save(BEST_KEY, g.score);
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      const k = g.killer || SQUAD[0];
      sound.play(record ? 'win' : 'lose');
      K.ui.show(el.screen, `
        <div class="dr-hero" data-hero style="filter:drop-shadow(0 0 24px rgba(224,123,0,0.5))"></div>
        <div class="dr-title gik-title amber">Clogged!</div>
        <div class="dr-sub">${k.name} got you on level ${g.level}</div>
        <div class="dr-box">
          <div class="dr-grid">
            <div><div class="dr-lbl">Score</div><div class="dr-val">${g.score.toLocaleString('en-US')}</div></div>
            <div><div class="dr-lbl">Poos caught</div><div class="dr-val" style="color:#f5c842">${g.caught}</div></div>
            <div><div class="dr-lbl">Paid to play</div><div class="dr-val green">${paid}</div></div>
            <div><div class="dr-lbl">New bog record?</div><div class="dr-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + best.toLocaleString('en-US')}</div></div>
          </div>
          <div class="dr-note">You caught ${g.caught} poo${g.caught === 1 ? '' : 's'} on company time.</div>
        </div>
        <button type="button" class="dr-btn" data-go>${PLAY_ICON} One more run</button>
        <button type="button" class="dr-link" data-exit><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/></svg>Back to the bog timer</button>`);
      // Whoever got you has a little dance about it
      K.ui.hero(el.screen.querySelector('[data-hero]'), 116, (c, t) => {
        const b = Math.abs(Math.sin(t * 5));
        c.translate(100, 186); c.rotate(Math.sin(t * 5) * 0.09); c.scale(1.05 - b * 0.08, 0.95 + b * 0.09); c.translate(-100, -186 - b * 10);
        k.draw(c, { mood: 'glee', look: [0, 0] });
      });
      if (record) K.ui.party(el.wrap);
      el.screen.querySelector('[data-go]').onclick = newGame;
      el.screen.querySelector('[data-exit]').onclick = () => opts.onExit && opts.onExit();
    }

    // ── INPUT ──
    const KEYS = { ArrowUp: 0, KeyW: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowRight: 3, KeyD: 3 };
    function onKey(e) {
      if (e.code in KEYS) { e.preventDefault(); g.want = DIRS[KEYS[e.code]]; }
      else if (e.key === 'Escape' && opts.onExit) opts.onExit();
    }
    let sx = 0, sy = 0, touching = false;
    function onTouchStart(e) {
      if (e.target.closest('button, .dr-screen')) return;
      sound.init();
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY; touching = true;
    }
    function onTouchMove(e) {
      if (!touching) return;
      e.preventDefault();
      const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      g.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS[3] : DIRS[1]) : (dy > 0 ? DIRS[2] : DIRS[0]);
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
      _test: { g, start: newGame, setState, gameOver, eat },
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

  window.DungRun = { mount, MAZES };
})();
