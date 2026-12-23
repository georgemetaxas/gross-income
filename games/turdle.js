// ══ TURDLE ══
// Newspaper-style word search where every word is toilet talk. Easy is the
// school-yard stuff (poo, wee, bum), hard is the stuff your GP says (colonoscopy).
// Loaded only when someone opens it.
//
// window.Turdle.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K; // games/kit.js: sounds, cartoon art, effects

  // Every word gets a one-liner, shown when it's found and on the win screen.
  // No word may sit inside another in the same level (POO in POOP), or it'd be found twice.
  const EASY = [
    ['POO', 'the main event'], ['WEE', 'the opening act'], ['BUM', 'where it all happens'],
    ['LOO', 'posh for dunny'], ['BOG', 'your office for the next ten minutes'], ['FART', "a bum's way of saying hello"],
    ['TURD', 'a solid effort'], ['PLOP', 'the sound of success'], ['FLUSH', 'goodbye, old friend'],
    ['POTTY', 'where it all began'], ['DUNNY', 'Aussie for the throne room'], ['WIPE', 'front to back, please'],
    ['STINK', 'light a match'], ['THRONE', "you're on it right now"], ['TOILET', 'the porcelain god'],
    ['SQUAT', 'how nature intended'],
  ];
  const MEDIUM = [
    ['PLUNGER', "the bog's defibrillator"], ['BIDET', 'a fountain for your bum'], ['URINAL', 'stand and deliver'],
    ['CISTERN', 'the tank behind you'], ['SEWAGE', 'where it all ends up'], ['SKIDMARK', 'undie evidence'],
    ['PRUNES', "nature's laxative"], ['FIBRE', 'keeps things moving'], ['STOOL', 'doctor speak for poo'],
    ['BLOATED', 'a fart in waiting'], ['GASSY', 'chilli last night?'], ['SPLASHBACK', 'the bounce nobody wants'],
    ['DUMP', 'best taken on company time'], ['LOOROLL', 'never, ever run out'], ['PORCELAIN', "the throne's finest"],
  ];
  const HARD = [
    ['COLONOSCOPY', 'a camera tour of your back passage'], ['HAEMORRHOID', "a grape you didn't ask for"],
    ['DIARRHOEA', 'code brown'], ['CONSTIPATION', 'the great backlog'], ['PERISTALSIS', "your gut's slow-mo Mexican wave"],
    ['FLATULENCE', 'a fart in a lab coat'], ['SPHINCTER', 'the bouncer on the back door'], ['RECTUM', 'last stop before the bowl'],
    ['LAXATIVE', 'an eviction notice'], ['DEFECATE', "doctor for 'drop the kids off'"], ['ENEMA', 'the reverse flush'],
    ['DYSENTERY', 'you have died of...'], ['INTESTINE', 'seven-odd metres of plumbing'], ['PROCTOLOGIST', 'a bum doctor, literally'],
    ['FAECES', 'poo with a degree'], ['GASTRO', 'the bug that empties both ends'], ['DINGLEBERRY', 'clinging on for dear life'],
  ];
  // [row step, col step]: across, down, diagonal down, diagonal up, then the four backwards ones
  const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
  // Add a level by adding a line. dirs = how many of DIRS words can run in,
  // decoy = how often the filler letters are borrowed from the hidden words (makes it harder),
  // par = seconds for 3 stars (2 stars inside double).
  const LEVELS = [
    { name: 'Number One', size: 8, count: 6, dirs: 2, decoy: 0.15, par: 75, words: EASY, sub: 'Across and down · toilet talk' },
    { name: 'Number Two', size: 10, count: 8, dirs: 4, decoy: 0.35, par: 150, words: MEDIUM, sub: 'Diagonals join in · bathroom basics' },
    { name: 'Code Brown', size: 12, count: 8, dirs: 8, decoy: 0.55, par: 270, words: HARD, sub: 'Every way, even backwards · GP words' },
  ];
  const HINT_SECS = 15;
  // Felt tips: [highlighter, pen]
  const INKS = [['#FFD84D', '#B07C00'], ['#86E8A2', '#1F8A4C'], ['#93D2FF', '#1E6FB8'], ['#FFA6C9', '#C4276F'],
    ['#FFB673', '#C45A00'], ['#CFB5FF', '#6B3FC0'], ['#8EEBDD', '#12877A'], ['#FFA29C', '#C02F35']];
  // Something to read at the foot of the page. art is a character from the kit.
  const STORIES = [
    { art: 'gas', head: 'Weather', text: 'Gassy. Strong winds after lunch.' },
    { art: 'plunger', head: 'For sale', text: 'Plunger. One careful owner.' },
    { art: 'poo', o: { tone: 'gold' }, head: 'Lost', text: 'One golden poo. Reward: two-ply.' },
    { art: 'star', o: { face: true }, head: 'Horoscope', text: 'Something big is coming. Stay seated.' },
    { art: 'corn', head: 'Health', text: "Eat your corn. You'll meet again." },
    { art: 'curry', head: 'Food', text: 'Hottest curry in town. Twice.' },
    { art: 'toilet', head: 'Property', text: 'Cosy one-seater. Water views.' },
    { art: 'roll', head: 'Business', text: 'Loo paper shares are on a roll.' },
    { art: 'beans', head: 'Music', text: 'Beans on tour. Wind section only.' },
    { art: 'poo', head: 'Sport', text: 'Dunny Derby called off. Log jam.' },
  ];
  const PROGRESS_KEY = 'gi.turdle.v1';
  // Branch previews unlock every level so they can all be tested
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  const rnd = n => Math.floor(Math.random() * n);
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ── PUZZLE ──
  // Longest words go in first. Filler letters can't spell a hidden word a second time.
  function makePuzzle(L) {
    const N = L.size, dirs = DIRS.slice(0, L.dirs);
    const pick = shuffle(L.words.slice()).slice(0, L.count).sort((a, b) => b[0].length - a[0].length);
    const letters = pick.map(w => w[0]).join('');
    const count = (grid, w) => {
      let n = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of DIRS) {
        let k = 0;
        while (k < w.length) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= N || cc < 0 || cc >= N || grid[rr][cc] !== w[k]) break;
          k++;
        }
        if (k === w.length) n++;
      }
      return n;
    };
    for (let attempt = 0; attempt < 80; attempt++) {
      const grid = Array.from({ length: N }, () => Array(N).fill(null));
      const placed = [];
      const ok = pick.every(([w, blurb]) => {
        for (let t = 0; t < 300; t++) {
          const [dr, dc] = dirs[rnd(dirs.length)];
          const r = rnd(N), c = rnd(N), er = r + dr * (w.length - 1), ec = c + dc * (w.length - 1);
          if (er < 0 || er >= N || ec < 0 || ec >= N) continue;
          let fits = true;
          for (let k = 0; k < w.length && fits; k++) { const ch = grid[r + dr * k][c + dc * k]; fits = ch === null || ch === w[k]; }
          if (!fits) continue;
          for (let k = 0; k < w.length; k++) grid[r + dr * k][c + dc * k] = w[k];
          placed.push({ w, blurb, r, c, er, ec, found: -1 });
          return true;
        }
        return false;
      });
      if (!ok) continue;
      for (let fill = 0; fill < 6; fill++) {
        const g = grid.map(row => row.map(ch => ch || (Math.random() < L.decoy ? letters[rnd(letters.length)] : String.fromCharCode(65 + rnd(26)))));
        if (placed.every(p => count(g, p.w) === 1)) {
          // Word list shows in A–Z order, like the paper
          return { grid: g, words: placed.sort((a, b) => a.w.localeCompare(b.w)) };
        }
      }
    }
    return null;
  }

  const CSS = `
  .td { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .td-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .td-stat { flex: 1; min-width: 0; }
  .td-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .td-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; transform-origin: 0 60%; }
  .td-val.green { color: var(--green, #4caf6e); }
  .td-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px; padding: 0; cursor: pointer; flex-shrink: 0; }
  .td-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; }
  .td-stage canvas { position: absolute; left: 0; top: 0; display: block; touch-action: none; }
  /* What the word means, said by whoever's at the foot of the page */
  .td-toast { position: absolute; z-index: 1; pointer-events: none; box-sizing: border-box; background: #fff; border: 3px solid #3f230c; color: #2a1d0c; border-radius: 14px;
    padding: 6px 12px 7px; font-size: 13.5px; line-height: 1.25; text-align: left; box-shadow: 0 4px 0 rgba(0,0,0,0.3); animation: td-toast 0.35s cubic-bezier(.2,1.6,.4,1); transform-origin: 0 60%; }
  .td-toast.up { left: 50%; top: 4px; width: max-content; max-width: 94%; transform: translateX(-50%); text-align: center; animation: none; }
  .td-toast.side::before { content: ''; position: absolute; left: -11px; top: 50%; width: 13px; height: 13px; margin-top: -8px; background: #fff; border: 3px solid #3f230c; border-width: 0 0 3px 3px; transform: rotate(45deg); }
  .td-toast b { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 20px; letter-spacing: 1.5px; line-height: 1; color: #c4302b; margin-right: 6px; }
  .td-toast.side b { display: block; margin: 0 0 1px; }
  .td-toast[hidden] { display: none; }
  @keyframes td-toast { from { transform: scale(0.3); opacity: 0; } }
  /* The list hangs off a loo roll */
  .td-words { position: relative; margin: 14px 6px 8px; flex-shrink: 0; }
  .td-words::before { content: ''; position: absolute; left: -4px; right: -4px; top: -8px; height: 15px; box-sizing: border-box; border: 2.5px solid #3f230c; border-radius: 8px;
    background: linear-gradient(#fff, #e6d9c4); z-index: 1; }
  .td-sheet { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 5px; padding: 13px 8px 13px; background: linear-gradient(#dccfb8, #fff8ec 14px);
    -webkit-mask: linear-gradient(#000 0 0) top/100% calc(100% - 5px) no-repeat, radial-gradient(circle 5px at 50% 0, #000 96%, transparent) bottom/11px 5px repeat-x;
    mask: linear-gradient(#000 0 0) top/100% calc(100% - 5px) no-repeat, radial-gradient(circle 5px at 50% 0, #000 96%, transparent) bottom/11px 5px repeat-x; }
  .td-chip { position: relative; font-family: 'DM Mono', monospace; font-weight: 500; font-size: 12.5px; line-height: 1.2; letter-spacing: 1px; padding: 3px 8px; border-radius: 7px; color: #2a1d0c; background: rgba(63,35,12,0.07); }
  .td-chip.found { color: rgba(42,29,12,0.75); background: var(--ink); }
  .td-chip.found::after { content: ''; position: absolute; left: 3px; right: 3px; top: 50%; height: 3px; margin-top: -1px; border-radius: 2px; background: var(--pen); transform: rotate(-2deg); }
  .td-chip.fresh { animation: td-chip 0.5s cubic-bezier(.2,1.7,.4,1); }
  .td-chip.fresh::after { animation: td-strike 0.3s ease-out 0.12s backwards; transform-origin: 0 50%; }
  @keyframes td-chip { 40% { transform: scale(1.3) rotate(-4deg); } }
  @keyframes td-strike { from { transform: rotate(-2deg) scaleX(0); } }
  .td-hint { width: 100%; flex-shrink: 0; background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.5); border-radius: 12px;
    font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; padding: 6px; cursor: pointer; }
  .td-hint img { margin: -3px 5px 0 0; }
  .td-hint:disabled { opacity: 0.35; cursor: default; }
  .td-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .td-screen > :first-child { margin-top: auto; }
  .td-screen > :last-child { margin-bottom: auto; }
  .td-screen[hidden] { display: none; }
  .td-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.45)); }
  .td-title { font-family: 'Bebas Neue', sans-serif; font-size: 68px; line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .td-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .td-box { width: 100%; box-sizing: border-box; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .td-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 4px; }
  .td-levels { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 4px; }
  .td-level { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; cursor: pointer;
    background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.45); border-radius: 16px; padding: 10px 14px; color: inherit; }
  .td-level:disabled { opacity: 0.5; cursor: default; border-color: rgba(224,123,0,0.25); }
  .td-level-n { font-family: 'Bebas Neue', sans-serif; font-size: 34px; color: var(--gold, #f5c842); width: 26px; text-align: center; }
  .td-level-t { flex: 1; min-width: 0; }
  .td-level-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .td-level-t span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .td-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .td-play.locked { background: none; border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .td-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .td-grid .td-val { font-size: min(32px, 7.6vw); }
  .td-learned { display: flex; flex-direction: column; gap: 6px; }
  .td-learned div { font-size: 13px; line-height: 1.35; }
  .td-learned b { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 18px; letter-spacing: 1.5px; color: var(--gold, #f5c842); margin-right: 6px; }
  .td-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .td-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 18px; padding: 10px; font-size: 21px; }
  .td-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 12px; cursor: pointer; }
  .td-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  @media (max-height: 640px) { .td-chip { font-size: 11px; padding: 2px 6px; } .td-sheet { gap: 3px; padding: 10px 4px 9px; } .td-words { margin: 10px 4px 5px; } .td-hint { font-size: 16px; padding: 3px; } }
  @media (prefers-reduced-motion: reduce) { .td-toast, .td-chip.fresh, .td-chip.fresh::after { animation: none; } }
  `;

  function injectCss() {
    if (document.getElementById('td-style')) return;
    const s = document.createElement('style');
    s.id = 'td-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // A felt tip loop drawn round the letters from (x0,y0) to (x1,y1), a bit wobbly, like a person did it
  function penLoop(x0, y0, x1, y1, half) {
    const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), arc = Math.PI * half, all = 2 * L + 2 * arc;
    const steps = Math.max(18, Math.round(all / (half * 0.55))), p = new Path2D(), pts = [];
    let wob = 0;
    for (let i = 0; i <= steps + 3; i++) {
      let d = (i / steps * all + L * 0.3) % all;
      wob += (K.rand() * 0.07 - wob) * 0.6;
      const out = half * (1 + wob + 0.13 * i / steps); // spirals out a touch, so the ends miss each other
      let x, y;
      if (d < L) { x = d; y = -out; }
      else if (d < L + arc) { const q = (d - L) / half - Math.PI / 2; x = L + Math.cos(q) * out; y = Math.sin(q) * out; }
      else if (d < 2 * L + arc) { x = 2 * L + arc - d; y = out; }
      else { const q = (d - 2 * L - arc) / half + Math.PI / 2; x = Math.cos(q) * out; y = Math.sin(q) * out; }
      pts.push([x0 + x * Math.cos(a) - y * Math.sin(a), y0 + x * Math.sin(a) + y * Math.cos(a)]);
    }
    p.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) p.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    return { p, len: all * 1.25 };
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, lerp, clock, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="td">
        <div class="td-hud">
          <div class="td-stat"><div class="td-lbl">Found</div><div class="td-val" data-found>0/0</div></div>
          <div class="td-stat"><div class="td-lbl">Time</div><div class="td-val" data-time>0:00</div></div>
          <div class="td-stat"><div class="td-lbl">Paid to play</div><div class="td-val green" data-paid>$0.00</div></div>
          <button type="button" class="td-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="td-stage">
          <canvas></canvas>
          <div class="td-toast" role="status" hidden></div>
        </div>
        <div class="td-words"><div class="td-sheet" data-words></div></div>
        <button type="button" class="td-hint" data-hint>${K.pic('fly', 24, { plain: true })}Sniff out a hint (+${HINT_SECS}s)</button>
        <div class="td-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      stage: $('.td-stage'), canvas: $('canvas'), toast: $('.td-toast'), screen: $('[data-screen]'),
      found: $('[data-found]'), time: $('[data-time]'), paid: $('[data-paid]'), words: $('[data-words]'), hint: $('[data-hint]'),
    };
    sound.prime(['pop', 'tap', 'pen', 'plop', 'nope', 'fart', 'sparkle', 'whoosh', 'thud', 'swish', 'win', 'ding', 'record', 'start', 'eek']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d');
    const fx = K.fx(30);

    let W = 0, H = 0, T = 30, S = 0, dpr = 1;
    const sheet = { x: 0, y: 0, w: 0, h: 0, mast: 0, foot: 0, gx: 0, gy: 0 }; // the newspaper, and where its grid starts
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], grid: [], words: [], secs: 0, penalty: 0, hints: 0, story: STORIES[0],
      sel: null, tip: null, tapStart: null, hintCell: null, hintUntil: 0, fly: null, flash: null,
      hop: [], openAt: 0, wipeAt: 0, mood: 'smile', moodUntil: 0, blinkAt: 0,
    };
    let alive = true, timer = 0, last = 0, toastTimer = 0, endTimer = 0, frame = 0, lastDraw = 0;
    let wall = null, page = null;

    // ── LAYOUT ──
    function layout() {
      if (!g.grid.length) return;
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const N = g.L.size, edge = 9;
      W = Math.floor(r.width); H = Math.floor(r.height); dpr = Math.min(window.devicePixelRatio || 1, 3);
      const mast = H < 400 ? 30 : 50;
      T = Math.max(17, Math.floor(Math.min((W - edge * 2 - 4) / N, (H - mast - edge - 8) / N, 58)));
      S = T * N;
      // Whatever height is left goes to the story at the foot of the page
      const spare = H - 12 - mast - S - edge;
      sheet.mast = mast; sheet.foot = spare >= 66 ? Math.min(spare, 128) : 0;
      sheet.w = S + edge * 2; sheet.h = mast + S + edge + sheet.foot;
      sheet.x = Math.round((W - sheet.w) / 2); sheet.y = Math.round(Math.max(3, (H - sheet.h - (sheet.foot ? 6 : 0)) / 2));
      sheet.gx = sheet.x + edge; sheet.gy = sheet.y + mast;
      fx.unit = T;
      el.canvas.width = W * dpr; el.canvas.height = H * dpr;
      el.canvas.style.width = W + 'px'; el.canvas.style.height = H + 'px';
      for (const p of g.words) if (p.found >= 0) mark(p);
      printPage();
      draw(performance.now());
    }
    function canvas(w, h) { const k = document.createElement('canvas'); k.width = Math.ceil(w * dpr); k.height = Math.ceil(h * dpr); const c = k.getContext('2d'); c.scale(dpr, dpr); return [k, c]; }

    // Splits text into lines that fit
    function lines(c, text, room) {
      const out = [''];
      for (const w of text.split(' ')) {
        const next = (out[out.length - 1] + ' ' + w).trim();
        if (c.measureText(next).width > room && out[out.length - 1]) out.push(w); else out[out.length - 1] = next;
      }
      return out;
    }

    // The bathroom wall, and the paper with its headlines. Letters are drawn on top, live.
    function printPage() {
      let c;
      [wall, c] = canvas(W, H);
      K.tiles(c, W, H, clamp(W / 7, 40, 64), '#357A7C', '#2F6F72', '#1D4C4F');
      K.vignette(c, W, H, 0.45);

      const { w, h, mast, foot } = sheet, pad = 16;
      [page, c] = canvas(w + pad * 2, h + pad * 2);
      c.translate(pad, pad);
      // Two sheets behind, one in front, with a slightly chewed edge
      const torn = (dx, dy) => {
        c.beginPath(); c.moveTo(dx, dy + 4);
        for (let x = 0; x <= w; x += 9) c.lineTo(dx + x, dy + (x / 9 % 2 ? 0 : 2.4));
        for (let y = 0; y <= h; y += 34) c.lineTo(dx + w + Math.sin(y) * 1.2, dy + y);
        for (let x = w; x >= 0; x -= 9) c.lineTo(dx + x, dy + h + (Math.round(x / 9) % 2 ? 0 : 2.4));
        for (let y = h; y >= 0; y -= 34) c.lineTo(dx + Math.sin(y * 2) * 1.2, dy + y);
        c.closePath();
      };
      c.lineJoin = 'round';
      c.save(); c.shadowColor = 'rgba(8,20,20,0.6)'; c.shadowBlur = 14 * dpr; c.shadowOffsetY = 6 * dpr; torn(3, 4); c.fillStyle = '#CFC1A3'; c.fill(); c.restore();
      c.strokeStyle = K.OUT; c.lineWidth = 3; torn(3, 4); c.stroke(); torn(3, 4); c.fillStyle = '#DCCFB3'; c.fill();
      torn(0, 0); c.stroke();
      const paper = c.createLinearGradient(0, 0, w, h);
      paper.addColorStop(0, '#FFFAEE'); paper.addColorStop(0.55, '#F8EFDC'); paper.addColorStop(1, '#EADDC2');
      c.fillStyle = paper; c.fill();
      c.save(); torn(0, 0); c.clip();
      // Fold down the middle, and a few specks of who knows what
      const fold = c.createLinearGradient(w / 2 - 12, 0, w / 2 + 12, 0);
      fold.addColorStop(0, 'rgba(110,80,40,0)'); fold.addColorStop(0.5, 'rgba(110,80,40,0.13)'); fold.addColorStop(0.52, 'rgba(255,255,255,0.4)'); fold.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = fold; c.fillRect(w / 2 - 12, 0, 24, h);
      for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(110,80,40,${0.05 + Math.random() * 0.1})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.1, 0, TAU); c.fill(); }
      c.restore();

      // Masthead
      const ink = '#2A1D0C', small = `500 ${mast > 40 ? 8.5 : 8}px 'DM Mono', monospace`;
      c.fillStyle = ink; c.textBaseline = 'middle';
      const level = 'Lvl ' + (g.lv + 1) + ' · ' + g.L.name;
      if (mast > 40) {
        c.textAlign = 'center'; c.font = "31px 'Bebas Neue', sans-serif";
        if ('letterSpacing' in c) c.letterSpacing = '3px';
        c.fillText('The Daily Dump', w / 2 + 1, 21);
        const half = c.measureText('The Daily Dump').width / 2;
        if ('letterSpacing' in c) c.letterSpacing = '0px';
        for (const s of [-1, 1]) K.at(c, w / 2 + s * (half + 16), 18, 25, k => art.poo(k, { look: [-s, 0] }), { bold: 1.6 });
        c.fillRect(9, 35, w - 18, 1.6); c.fillRect(9, 47, w - 18, 0.9);
        c.font = small;
        c.textAlign = 'left'; c.fillText(level.toUpperCase(), 11, 42.3);
        c.textAlign = 'right'; c.fillText('PRICE: ONE FLUSH', w - 11, 42.3);
      } else {
        c.textAlign = 'left'; c.font = "20px 'Bebas Neue', sans-serif"; c.fillText('The Daily Dump', 10, 15);
        c.textAlign = 'right'; c.font = small; c.fillText(level.toUpperCase(), w - 10, 16);
        c.fillRect(9, 25, w - 18, 1.6);
      }
      // Foot of the page
      if (foot) {
        const y = mast + S + 7, [px, py, ps] = picSpot();
        c.fillRect(9, y, w - 18, 1.6); c.fillRect(9, y + 4, w - 18, 0.9);
        c.save();
        art.box(c, px - ps / 2 - 2, py - ps / 2, ps + 4, ps, 8, 'rgba(47,111,114,0.16)', 0);
        c.restore();
        const tx = px + ps / 2 + 12, room = w - tx - 34;
        c.textAlign = 'left'; c.fillStyle = '#C4302B'; c.font = "24px 'Bebas Neue', sans-serif";
        const text = (c.save(), c.font = "500 14px 'DM Sans', sans-serif", lines(c, g.story.text, room)), tall = 26 + text.length * 17 - 4;
        c.restore();
        let ty = y + 5 + (foot - 12 - tall) / 2 + 13;
        c.fillStyle = '#C4302B'; c.font = "24px 'Bebas Neue', sans-serif"; c.textAlign = 'left'; c.fillText(g.story.head, tx, ty);
        c.fillStyle = ink; c.font = "500 14px 'DM Sans', sans-serif";
        text.forEach((t, i) => c.fillText(t, tx, ty + 21 + i * 17));
      }
    }
    // Where the character at the foot of the page stands, on the page
    function picSpot() { const s = Math.min(sheet.foot - 18, 92); return [34 + s / 2, sheet.mast + S + 12 + (sheet.foot - 12) / 2, s]; }

    // ── DRAW ──
    const centre = (r, c) => [sheet.gx + (c + 0.5) * T, sheet.gy + (r + 0.5) * T];
    function marker(x0, y0, x1, y1, colour, wide) {
      ctx.strokeStyle = colour; ctx.lineWidth = T * (wide || 0.8); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 + 0.01, y1); ctx.stroke();
    }
    function mark(p) {
      const loop = penLoop(...centre(p.r, p.c), ...centre(p.er, p.ec), T * 0.43);
      p.loop = loop.p; p.len = loop.len;
    }

    function loop() { if (!frame && alive) { lastDraw = performance.now(); frame = requestAnimationFrame(turn); } }
    function turn(now) {
      frame = 0;
      const dt = clamp((now - lastDraw) / 1000, 0, 0.05);
      lastDraw = now;
      fx.step(dt);
      if (g.sel && g.tip) {
        const [x, y] = centre(g.sel.r1, g.sel.c1), k = still ? 1 : 1 - Math.exp(-dt * 26);
        g.tip[0] += (x - g.tip[0]) * k; g.tip[1] += (y - g.tip[1]) * k;
      }
      const busy = draw(now);
      if ((busy || fx.busy) && alive && !frame) frame = requestAnimationFrame(turn);
    }

    // Draws everything. Says whether something is still moving.
    function draw(now) {
      if (!alive || !g.grid.length || !page) return false;
      const N = g.L.size;
      let busy = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(wall, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      // Hot off the press: the paper spins in
      const open = still ? 1 : clamp((now - g.openAt) / 620, 0, 1);
      if (open < 1) {
        const e = ease.out(open);
        ctx.translate(W / 2, H / 2); ctx.rotate((1 - e) * -TAU * 1.5); ctx.scale(0.08 + 0.92 * e, 0.08 + 0.92 * e); ctx.translate(-W / 2, -H / 2);
        busy = true;
      }
      ctx.drawImage(page, sheet.x - 16, sheet.y - 16, page.width / dpr, page.height / dpr);
      if (sheet.foot) drawFoot(now);
      if (now < g.moodUntil || now - g.blinkAt < 160) busy = true;

      // Wiping the page clean: three swipes of the roll
      const wipe = g.wipeAt ? Math.max(0, (now - g.wipeAt) / 380) : 0;
      if (g.wipeAt) busy = true;
      ctx.save();
      if (wipe) {
        ctx.beginPath();
        for (let b = 0; b < 3; b++) {
          const q = clamp(wipe - b, 0, 1), y = Math.round(N * b / 3) * T, end = Math.round(N * (b + 1) / 3) * T;
          if (q < 1) ctx.rect(b % 2 ? sheet.gx - 9 : sheet.gx - 9 + (S + 18) * q, sheet.gy + y, (S + 18) * (1 - q), end - y);
        }
        ctx.clip();
      }
      drawMarks(now) && (busy = true);
      drawLetters(now) && (busy = true);
      ctx.restore();

      const ring = (r, c, colour, size, wide) => {
        const [x, y] = centre(r, c);
        for (const [col, lw] of [[K.OUT, wide + 2.5], [colour, wide]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, T * size, 0, TAU); ctx.stroke(); }
      };
      if (g.tapStart) { ring(g.tapStart[0], g.tapStart[1], '#F5C842', still ? 0.44 : 0.44 + 0.03 * Math.sin(now / 130), Math.max(2, T * 0.09)); if (!still) busy = true; }
      if (g.hintCell && now < g.hintUntil) {
        if (now > g.hintUntil - 3900) ring(g.hintCell[0], g.hintCell[1], '#6BD98A', still ? 0.46 : 0.48 + 0.07 * Math.sin(now / 110), Math.max(2.5, T * 0.11));
        busy = true;
      }
      if (wipe) drawWipe(now, wipe);
      ctx.restore();
      if (g.fly) { drawFly(now); busy = true; }
      if (sheet.foot && open === 1) drawThumbs(now);
      if (g.sel) { drawBubble(); if (!still) busy = true; }
      fx.draw(ctx);
      return busy;
    }

    function drawFoot(now) {
      const [x, y, s] = picSpot(), glad = now < g.moodUntil, b = (now - g.blinkAt) / 150;
      const hop = glad && !still && g.mood === 'glee' ? Math.abs(Math.sin((now - g.moodUntil) / 95)) * s * 0.12 : 0;
      const shake = glad && !still && g.mood === 'scared' ? Math.sin(now / 22) * 1.6 : 0;
      K.at(ctx, sheet.x + x + shake, sheet.y + y - hop, s * 0.94, c => art[g.story.art](c, Object.assign({}, g.story.o, {
        mood: glad ? g.mood : 'smile', look: [0.1, -0.8], shut: b < 1 ? Math.sin(b * Math.PI) : 0,
      })), { bold: s < 70 ? 1.3 : 1.1 });
    }

    function drawMarks(now) {
      let busy = false;
      for (const p of g.words) {
        if (p.found < 0) continue;
        const q = still ? 1 : clamp((now - p.at) / 260, 0, 1), r = still ? 1 : clamp((now - p.at - 170) / 420, 0, 1), [fill, pen] = INKS[p.found % INKS.length];
        const [x0, y0] = centre(p.r, p.c), [x1, y1] = centre(p.er, p.ec);
        ctx.save();
        ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.85;
        marker(x0, y0, lerp(x0, x1, ease.out(q)), lerp(y0, y1, ease.out(q)), fill, 0.8);
        ctx.restore();
        if (r > 0 && p.loop) {
          ctx.save();
          ctx.strokeStyle = pen; ctx.lineWidth = Math.max(1.8, T * 0.075); ctx.lineCap = ctx.lineJoin = 'round';
          if (r < 1) { ctx.setLineDash([p.len, p.len]); ctx.lineDashOffset = p.len * (1 - r); }
          ctx.stroke(p.loop);
          ctx.restore();
        }
        if (r < 1) busy = true;
      }
      if (g.flash) {
        // Nope: a red scribble that shakes its head
        const f = g.flash, q = (now - f.at) / 480;
        if (q < 1) {
          const [x0, y0] = centre(f.r0, f.c0), [x1, y1] = centre(f.r1, f.c1), sway = still ? 0 : Math.sin(q * 26) * T * 0.14 * (1 - q);
          ctx.save(); ctx.globalAlpha = 0.6 * (1 - q * q); marker(x0 + sway, y0, x1 + sway, y1, '#F0605A', 0.8); ctx.restore();
          busy = true;
        } else g.flash = null;
      }
      if (g.sel) {
        const [x0, y0] = centre(g.sel.r0, g.sel.c0), [x1, y1] = g.tip || centre(g.sel.r1, g.sel.c1);
        marker(x0, y0, x1, y1, '#C96A00', 0.94); marker(x0, y0, x1, y1, '#FFC94A', 0.82);
      }
      return busy;
    }

    function drawLetters(now) {
      const N = g.L.size, s = g.sel;
      let busy = false;
      ctx.font = `${Math.round(T * 0.74)}px 'Bebas Neue', sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const n = s ? Math.max(Math.abs(s.r1 - s.r0), Math.abs(s.c1 - s.c0)) : -1, dr = s ? Math.sign(s.r1 - s.r0) : 0, dc = s ? Math.sign(s.c1 - s.c0) : 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const [x, y] = centre(r, c), t0 = g.hop[r * N + c];
        let k = 1, up = 0, on = false;
        if (s) for (let i = 0; i <= n; i++) if (r === s.r0 + dr * i && c === s.c0 + dc * i) on = true;
        if (on) k = 1.18;
        if (t0) {
          const q = (now - t0) / 430;
          if (q < 0 && g.fresh) { busy = true; continue; } // not printed yet
          if (q < 1) {
            busy = true;
            if (q >= 0) { if (g.fresh) k *= ease.back(q); else { k *= 1 + 0.35 * Math.sin(q * Math.PI); up = Math.sin(q * Math.PI) * T * 0.3; } }
          } else g.hop[r * N + c] = 0;
        }
        ctx.fillStyle = on ? '#5A2A00' : '#2A1D0C';
        if (k === 1 && !up) { ctx.fillText(g.grid[r][c], x, y + T * 0.05); continue; }
        ctx.save();
        ctx.translate(x, y + T * 0.05 - up); ctx.scale(k, k);
        ctx.fillText(g.grid[r][c], 0, 0);
        ctx.restore();
      }
      return busy;
    }

    // The letters so far, held up above your finger
    function drawBubble() {
      const text = lineText(g.sel);
      if (text.length < 2) return;
      const size = clamp(T * 0.8, 20, 30), [x, y] = g.tip || centre(g.sel.r1, g.sel.c1);
      ctx.font = `${size}px 'Bebas Neue', sans-serif`;
      const w = ctx.measureText(text).width + size * 0.9 + text.length * 2, h = size * 1.35;
      // Above the line for words that run across, beside it for the rest, so it never sits on the word
      const across = g.sel.r0 === g.sel.r1;
      const bx = clamp(across ? x - w / 2 : x < W / 2 ? x + T * 0.9 : x - T * 0.9 - w, 4, W - w - 4);
      const by = !across ? clamp(y - h - T * 0.3, 2, H - h - 6) : y - T * 1.15 - h > 2 ? y - T * 1.15 - h : y + T * 1.3;
      art.box(ctx, bx, by + 3, w, h, 9, 'rgba(0,0,0,0.3)');
      art.box(ctx, bx, by, w, h, 9, '#231A0A', 0);
      ctx.strokeStyle = '#F5C842'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#F5C842'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
      ctx.fillText(text, bx + w / 2 + 1, by + h * 0.55);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }

    // The hint is a fly. It knows where the good stuff is.
    function drawFly(now) {
      const f = g.fly, t = (now - f.at) / 1000, [x, y] = centre(f.r, f.c), size = clamp(T * 1.05, 26, 46);
      const from = [W * 0.5, H + 30], stay = 4;
      let fx_ = x, fy = y - T * 0.62;
      if (t < 0.75) { const e = ease.io(t / 0.75); fx_ = lerp(from[0], x, e) + Math.sin(t * 15) * T * 0.8 * (1 - e); fy = lerp(from[1], y - T * 0.62, e) + Math.cos(t * 12) * T * 0.4 * (1 - e); }
      else if (t < stay) { const a = (t - 0.75) * 2.6 - Math.PI / 2; fx_ = x + Math.cos(a) * T * 0.62; fy = y + Math.sin(a) * T * 0.62; }
      else { const q = (t - stay) / 0.6; fy = y - T * 0.6 - q * q * (H * 0.7); fx_ = x + Math.sin(q * 6) * T; if (q > 1) { g.fly = null; return; } }
      K.at(ctx, fx_, fy, size, c => art.fly(c, { flap: still ? 0 : Math.sin(now / 9) }), { bold: 1.3, rot: Math.sin(now / 90) * 0.15 });
    }

    // Rubber gloves on. You never know who had the paper before you.
    function drawThumbs(now) {
      const push = !still && now < g.moodUntil && g.mood === 'glee' ? Math.sin((now - g.moodUntil) / 95) * 3 : 0;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(s < 0 ? sheet.x + 4 : sheet.x + sheet.w - 4, Math.min(H + 12, sheet.y + sheet.h + 20) + push);
        ctx.rotate(-s * 0.42); ctx.scale(-s * 0.86, 0.86);
        art.ink(ctx, 'M-17 40 L-17 -30 Q-17 -50 1 -50 Q19 -50 19 -30 L19 40 Z', ['#FFB0D0', '#E0609C'], -50, 40, 4);
        art.box(ctx, -7, -44, 17, 17, 8, 'rgba(255,255,255,0.5)');
        art.line(ctx, 'M-9 -12 Q1 -8 11 -12 M-9 -4 Q1 0 11 -4', '#A83A6E', 2.4, 0.5);
        ctx.restore();
      }
    }

    // The clean-up: a loo roll does the wiping, then the page gets its stamp
    function drawWipe(now, wipe) {
      if (wipe < 3) {
        const b = Math.floor(wipe), q = wipe - b, y = sheet.gy + S * (b + 0.5) / 3, x = b % 2 ? sheet.gx + S * (1 - q) : sheet.gx + S * q;
        K.at(ctx, x, y + Math.sin(q * 20) * 3, S * 0.36, c => art.roll(c, { mood: 'glee' }), { rot: (b % 2 ? -1 : 1) * 0.25 + Math.sin(q * 16) * 0.08 });
        return;
      }
      const q = clamp((wipe - 3.1) / 0.45, 0, 1);
      if (!q) return;
      if (!g.stamped) { g.stamped = true; sound.play('thud'); buzz(30); fx.kick(7); fx.burst('star', sheet.gx + S / 2, sheet.gy + S / 2, 18, { speed: 13, size: 0.35, life: 0.9, grav: 9, col: '#F5C842' }); }
      ctx.save();
      ctx.translate(sheet.gx + S / 2, sheet.gy + S / 2); ctx.rotate(-0.16);
      const k = still ? 1 : 2.2 - 1.2 * ease.bounce(q);
      ctx.scale(k, k); ctx.globalAlpha = Math.min(1, q * 3);
      const size = S * 0.2;
      ctx.font = `${size}px 'Bebas Neue', sans-serif`;
      const w = ctx.measureText('Wiped clean').width + size * 0.7;
      ctx.strokeStyle = '#C4302B'; ctx.lineWidth = size * 0.09; art.box(ctx, -w / 2, -size * 0.68, w, size * 1.36, size * 0.2); ctx.stroke();
      ctx.lineWidth = size * 0.03; art.box(ctx, -w / 2 + size * 0.12, -size * 0.56, w - size * 0.24, size * 1.12, size * 0.12); ctx.stroke();
      ctx.fillStyle = '#C4302B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Wiped clean', 0, size * 0.06);
      ctx.restore();
    }

    function renderHud() {
      const found = g.words.filter(p => p.found >= 0).length;
      el.found.textContent = found + '/' + g.words.length;
      el.time.textContent = clock(g.secs + g.penalty);
      el.paid.textContent = '$' + (hourly() * g.secs / 3600).toFixed(2);
    }
    function renderWords(fresh) {
      el.words.innerHTML = g.words.map(p => {
        const [fill, pen] = INKS[Math.max(0, p.found) % INKS.length];
        return p.found >= 0 ? `<span class="td-chip found${p === fresh ? ' fresh' : ''}" style="--ink:${fill};--pen:${pen}">${p.w}</span>` : `<span class="td-chip">${p.w}</span>`;
      }).join('');
    }
    // Speech from the foot of the page, or over the masthead when there's no room for one
    // (or at the bottom, if that's where it would hide what it's on about).
    function toast(html, ms, low) {
      clearTimeout(toastTimer);
      const s = el.toast.style;
      if (sheet.foot) {
        const [x, y, size] = picSpot();
        el.toast.className = 'td-toast side';
        s.left = sheet.x + x + size / 2 + 12 + 'px'; s.width = sheet.w - (x + size / 2) - 12 - 8 + 'px'; s.top = sheet.y + y + 'px';
      } else { el.toast.className = 'td-toast up'; s.left = s.width = ''; s.top = low ? 'auto' : ''; s.bottom = low ? '8px' : ''; }
      el.toast.innerHTML = html;
      el.toast.hidden = false;
      el.toast.style.marginTop = sheet.foot ? -el.toast.offsetHeight / 2 + 'px' : '';
      el.toast.style.animation = 'none'; void el.toast.offsetWidth; el.toast.style.animation = '';
      toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms || 2800);
    }
    function feel(mood, ms) { g.mood = mood; g.moodUntil = performance.now() + ms; loop(); }

    // ── GAME ──
    async function startLevel(i) {
      sound.init();
      const puzzle = makePuzzle(LEVELS[i]);
      if (!puzzle) return;
      if (document.fonts && document.fonts.load) await Promise.race([Promise.all(["40px 'Bebas Neue'", "20px 'DM Mono'"].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 900))]);
      if (!alive) return;
      g.lv = i; g.L = LEVELS[i];
      g.grid = puzzle.grid; g.words = puzzle.words;
      g.secs = 0; g.penalty = 0; g.hints = 0; g.sel = null; g.tapStart = null; g.hintCell = null; g.flash = null; g.fly = null;
      g.wipeAt = 0; g.stamped = false; g.moodUntil = 0;
      let next = g.story;
      while (next === g.story) next = K.pick(STORIES);
      g.story = next;
      clearTimeout(endTimer);
      fx.clear();
      el.hint.disabled = false;
      el.toast.hidden = true;
      el.screen.hidden = true;
      g.state = 'play';
      renderWords();
      renderHud();
      // The paper lands, then the letters pop up in a wave
      const now = performance.now(), N = g.L.size;
      g.openAt = now; g.fresh = !still;
      g.hop = still ? [] : Array.from({ length: N * N }, (_, k) => now + 560 + (Math.floor(k / N) + k % N) * 22);
      layout();
      sound.play('whoosh'); sound.play('thud', { delay: 0.56 }); sound.play('start', { delay: 0.6 });
      if (!still) setTimeout(() => { if (alive && g.openAt === now) { fx.kick(5); fx.burst('puff', W / 2, sheet.y + sheet.h, 10, { speed: 8, arc: 2.6, size: 0.4, life: 0.5, grav: 0, drag: 3, spread: 4, col: '#E9DCC3' }); loop(); } }, 600);
      loop();
      last = performance.now();
      clearInterval(timer);
      timer = setInterval(tickClock, 250);
    }

    function tickClock() {
      const now = performance.now();
      // A locked phone or a long pause doesn't count as time spent searching
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      if (g.state === 'play' && document.visibilityState === 'visible') g.secs += dt;
      if (!still && sheet.foot && now - g.blinkAt > 3300) { g.blinkAt = now; loop(); }
      renderHud();
    }

    // Letters along the line from (r0,c0) to (r1,c1)
    function lineText(s) {
      const n = Math.max(Math.abs(s.r1 - s.r0), Math.abs(s.c1 - s.c0));
      const dr = Math.sign(s.r1 - s.r0), dc = Math.sign(s.c1 - s.c0);
      let out = '';
      for (let k = 0; k <= n; k++) out += g.grid[s.r0 + dr * k][s.c0 + dc * k];
      return out;
    }

    function check(s) {
      if (s.r0 === s.r1 && s.c0 === s.c1) return;
      const text = lineText(s), back = text.split('').reverse().join('');
      const hit = g.words.find(p => p.found < 0 && (p.w === text || p.w === back));
      const now = performance.now();
      if (!hit) {
        if (text.length >= 3) {
          sound.play('nope'); buzz(20);
          g.flash = { ...s, at: now };
          feel('scared', 500);
        }
        return;
      }
      const nth = g.words.filter(p => p.found >= 0).length, N = g.L.size, len = hit.w.length;
      hit.found = nth; hit.at = now;
      mark(hit);
      if (g.hintCell && g.hintCell[0] === hit.r && g.hintCell[1] === hit.c) { g.hintCell = null; if (g.fly) g.fly.at = now - 4000; }
      // Each letter jumps in turn, and the pen goes round the lot
      g.fresh = false;
      const dr = Math.sign(hit.er - hit.r), dc = Math.sign(hit.ec - hit.c);
      if (!still) for (let k = 0; k < len; k++) g.hop[(hit.r + dr * k) * N + hit.c + dc * k] = now + 60 + k * 45;
      const [x0, y0] = centre(hit.r, hit.c), [x1, y1] = centre(hit.er, hit.ec), cols = INKS[nth % INKS.length];
      for (let k = 0; k < len; k++) fx.burst('star', lerp(x0, x1, k / (len - 1)), lerp(y0, y1, k / (len - 1)), 2, { speed: 6, size: 0.22, life: 0.7, grav: 8, col: cols[0] });
      sound.play('pen'); sound.play('plop', { delay: 0.05 }); sound.climb('ding', nth, { delay: 0.12 }); buzz(25);
      toast(`<b>${hit.w}</b>${hit.blurb}`);
      feel('glee', 1300);
      renderWords(hit);
      renderHud(); K.ui.bump(el.found);
      if (g.words.every(p => p.found >= 0)) {
        el.hint.disabled = true;
        endTimer = setTimeout(wipeClean, still ? 700 : 900);
      }
      loop();
    }

    // Every word found: the page gets wiped, stamped, and it's on to the results
    function wipeClean() {
      if (!alive || g.state !== 'play') return;
      g.state = 'wipe';
      el.toast.hidden = true;
      if (still) { win(); return; }
      g.wipeAt = performance.now(); g.fresh = false;
      feel('glee', 2600);
      [0, 0.38, 0.76].forEach(d => sound.play('swish', { delay: d + 0.04, vol: 1.6 }));
      sound.play('sparkle', { delay: 1 });
      endTimer = setTimeout(() => { if (alive && g.state === 'wipe') win(); }, 2300);
      loop();
    }

    function hint() {
      if (g.state !== 'play') return;
      sound.init();
      const left = g.words.filter(p => p.found < 0);
      if (!left.length) return;
      const p = K.pick(left), now = performance.now();
      g.hintCell = [p.r, p.c];
      g.hintUntil = now + 4600;
      if (!still) g.fly = { r: p.r, c: p.c, at: now };
      g.penalty += HINT_SECS; g.hints++;
      sound.play('fart'); sound.play('eek', { delay: 0.7, vol: 0.6 });
      toast(`<b>${p.w}</b>starts ${still ? 'at the green ring' : 'where the fly lands'}`, 2600, p.r < 4);
      renderHud(); K.ui.bump(el.time);
      loop();
    }

    // ── SCREENS ──
    const progress = () => K.load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    const starsFor = (L, secs) => secs <= L.par ? 3 : secs <= L.par * 2 ? 2 : 1;

    function titleScreen() {
      g.state = 'title';
      clearInterval(timer); clearTimeout(endTimer);
      const p = progress();
      const open = i => preview || i <= p.unlocked;
      K.ui.show(el.screen, `
        <div class="td-hero"><img class="game-hero-art gik-idle" src="icons/games/turdle.svg" alt="" width="112" height="112"></div>
        <div class="td-title gik-title">Turdle</div>
        <div class="td-sub">The Daily Dump word search</div>
        <div class="td-levels">
          ${LEVELS.map((L, i) => `<button type="button" class="td-level" data-lv="${i}" ${open(i) ? '' : 'disabled'}>
            <div class="td-level-n gik-num">${i + 1}</div>
            <div class="td-level-t"><b>${L.name}</b><span>${open(i) ? L.sub + (p.best[i] ? ' · best ' + clock(p.best[i]) : '') : 'Finish level ' + i + ' first'}</span></div>
            ${p.stars[i] ? K.ui.stars(p.stars[i]) : ''}
            ${open(i) ? `<div class="td-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="td-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
          </button>`).join('')}
        </div>
        <div class="td-box" style="margin-top:8px">
          <div class="td-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="td-instr-text">Drag across the letters to circle a word, or tap its first letter then its last. Find every word on the list to wipe the page clean.</div>
          <div class="td-instr-text">Level 1 words run across and down. Level 2 adds diagonals. Level 3 goes every which way, even backwards.</div>
          <div class="td-instr-text">Stuck? Send a fly ${K.pic('fly', 22, { plain: true })} to sniff out a hint, but it adds ${HINT_SECS} seconds. Finish under par for 3 stars.</div>
        </div>`);
      el.screen.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lv); });
    }

    function win() {
      g.state = 'over';
      clearInterval(timer);
      const total = Math.round(g.secs + g.penalty);
      const stars = starsFor(g.L, total);
      const p = progress();
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      const record = !p.best[g.lv] || total < p.best[g.lv];
      if (record) p.best[g.lv] = total;
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      K.save(PROGRESS_KEY, p);
      sound.play('win'); buzz([30, 60, 30]);
      const more = g.lv + 1 < LEVELS.length;
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      K.ui.show(el.screen, `
        <div class="td-hero" data-hero></div>
        <div class="td-title gik-title">Wiped Clean!</div>
        <div class="td-sub">Level ${g.lv + 1} · ${g.L.name}</div>
        ${K.ui.bigStars(stars)}
        <div class="td-box td-grid">
          <div><div class="td-lbl">Time</div><div class="td-val">${clock(total)}</div></div>
          <div><div class="td-lbl">Paid to play</div><div class="td-val green">${paid}</div></div>
          <div><div class="td-lbl">Hints</div><div class="td-val">${g.hints ? g.hints + ' · +' + g.hints * HINT_SECS + 's' : 'None'}</div></div>
          <div><div class="td-lbl">Level record?</div><div class="td-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + clock(p.best[g.lv])}</div></div>
        </div>
        <div class="td-box">
          <div class="td-lbl" style="margin-bottom:8px">Today's words</div>
          <div class="td-learned">${g.words.map(w => `<div><b>${w.w}</b>${w.blurb}</div>`).join('')}</div>
        </div>
        ${more ? `<button type="button" class="td-btn gik-chunk" data-next>${K.ui.icon('play')} Next level</button>` : ''}
        <button type="button" class="td-btn ${more ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} New puzzle</button>
        <button type="button" class="td-link" data-levels>${K.ui.icon('levels')}All levels</button>
        <button type="button" class="td-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`);
      // The roll that did the wiping takes a bow
      K.ui.hero(el.screen.querySelector('[data-hero]'), 104, (c, t) => {
        const jump = Math.abs(Math.sin(t * 5)) * 16 * Math.max(0.25, 1 - t / 4);
        c.translate(100, 190 - jump); c.rotate(Math.sin(t * 5) * 0.08); c.scale(1 + (jump < 2 ? 0.05 : 0), 1 - (jump < 2 ? 0.06 : 0)); c.translate(-100, -190);
        art.roll(c, { mood: 'glee' });
      });
      K.ui.party(el.screen);
      const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
      if (more) on('[data-next]', () => startLevel(g.lv + 1));
      on('[data-again]', () => startLevel(g.lv));
      on('[data-levels]', () => { sound.play('pop'); titleScreen(); });
      on('[data-exit]', () => opts.onExit && opts.onExit());
    }

    // ── INPUT ──
    // Drag snaps to the nearest of the 8 directions. A tap without dragging marks
    // a start letter, and a second tap in line with it circles everything between.
    let down = null;
    function local(e) { const r = el.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function cellAt(e) {
      const [x, y] = local(e), c = Math.floor((x - sheet.gx) / T), r = Math.floor((y - sheet.gy) / T), N = g.L.size;
      return r >= 0 && r < N && c >= 0 && c < N ? [r, c] : null;
    }
    function snap(r0, c0, e) {
      const [x, y] = local(e), [x0, y0] = centre(r0, c0), dx = x - x0, dy = y - y0;
      const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      const dc = Math.round(Math.cos(a * Math.PI / 4)), dr = Math.round(Math.sin(a * Math.PI / 4));
      let n = Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / T);
      const N = g.L.size;
      while (n > 0 && (r0 + dr * n < 0 || r0 + dr * n >= N || c0 + dc * n < 0 || c0 + dc * n >= N)) n--;
      return { r0, c0, r1: r0 + dr * n, c1: c0 + dc * n };
    }
    function onDown(e) {
      if (g.state !== 'play') return;
      const cell = cellAt(e);
      if (!cell) return;
      sound.init();
      down = { cell, moved: false };
      g.sel = { r0: cell[0], c0: cell[1], r1: cell[0], c1: cell[1] };
      g.tip = centre(...cell);
      sound.play('pop', { vol: 0.5, rate: 0.9 }); buzz(6);
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      loop();
    }
    function onMove(e) {
      if (!down) return;
      const s = snap(down.cell[0], down.cell[1], e);
      if (s.r1 !== g.sel.r1 || s.c1 !== g.sel.c1) {
        g.sel = s;
        down.moved = true;
        // Each letter's a step up the scale
        sound.climb('pop', Math.max(Math.abs(s.r1 - s.r0), Math.abs(s.c1 - s.c0)), { vol: 0.45 }); buzz(4);
        loop();
      }
    }
    function onUp() {
      if (!down) return;
      const d = down, s = g.sel;
      down = null; g.sel = null;
      loop();
      if (d.moved && (s.r0 !== s.r1 || s.c0 !== s.c1)) { g.tapStart = null; check(s); return; }
      const [r, c] = d.cell, t = g.tapStart;
      if (t && (t[0] !== r || t[1] !== c)) {
        const dr = r - t[0], dc = c - t[1];
        if (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) {
          g.tapStart = null;
          check({ r0: t[0], c0: t[1], r1: r, c1: c });
          return;
        }
      }
      g.tapStart = t && t[0] === r && t[1] === c ? null : [r, c];
    }
    function onCancel() { down = null; g.sel = null; loop(); }
    function onKey(e) { if (e.key === 'Escape' && opts.onExit) opts.onExit(); }
    function onVisible() { last = performance.now(); }

    el.hint.onclick = hint;
    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    titleScreen();

    return {
      destroy() {
        alive = false;
        sound.rest(); // lets the phone power the audio down; the next tap on Play wakes it
        if (frame) cancelAnimationFrame(frame);
        clearInterval(timer);
        clearTimeout(toastTimer); clearTimeout(endTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, check, start: startLevel, win, hint, cell: (r, c) => { const b = el.canvas.getBoundingClientRect(), [x, y] = centre(r, c); return [b.left + x, b.top + y]; } },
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

  window.Turdle = { mount, LEVELS, makePuzzle };
})();
