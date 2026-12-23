// ══ FLING BONUS ══
// Distance game: Moe the monkey flings a turd as far as it'll go. Pull back
// anywhere, let go to fling. Best of three turds per round. Later levels bring
// heavier turds, pigeons, weeing clouds and hand dryers.
//
// window.FlingBonus.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  // The shared sounds, art and effects (games/kit.js). Set when the game opens.
  const NEED = 1;
  let K;

  // ── LEVELS ──
  // Adding a level is a new entry here. World units are metres; y is up, ground is y = 0.
  //   turd: size (m), vmax (launch speed m/s), rest (bounce 0-1), drag, windK (how much wind moves it), fric (skid)
  //   obstacles: pigeon { x, y } paces ±range, knocks your speed down
  //              wee { x, w, h } a cherub of a cloud; its stream drags you to the ground
  //              dryer { x, w, h } a hand dryer blowing up; free lift
  const LEVELS = [
    {
      name: 'Monkey Business', blurb: 'Just Moe and a fresh one. Mind the wind.',
      turd: { name: 'The Regular', size: 0.8, vmax: 26, rest: 0.35, drag: 0.02, windK: 1, fric: 2.2 },
      wind: 3, target: 80, obstacles: [],
    },
    {
      name: 'Heavy Load', blurb: 'A big log and a sky full of pigeons.',
      turd: { name: 'The Big Log', size: 1.25, vmax: 24, rest: 0.12, drag: 0.012, windK: 0.5, fric: 3.2 },
      wind: 4, target: 60, obstacles: [
        { type: 'pigeon', x: 16, y: 6 }, { type: 'pigeon', x: 26, y: 11 }, { type: 'pigeon', x: 34, y: 4.5 },
        { type: 'pigeon', x: 44, y: 9 }, { type: 'pigeon', x: 24, y: 16 },
      ],
    },
    {
      name: 'Wee Hours', blurb: 'Cherubic clouds with full bladders. Hand dryers give you a lift.',
      turd: { name: 'The Corn Star', size: 0.9, vmax: 27, rest: 0.4, drag: 0.02, windK: 1, fric: 2, corn: true },
      wind: 3, target: 100, obstacles: [
        { type: 'wee', x: 24, w: 5, h: 15 }, { type: 'dryer', x: 36, w: 6, h: 18 },
        { type: 'wee', x: 52, w: 6, h: 13 }, { type: 'dryer', x: 68, w: 6, h: 16 },
        { type: 'wee', x: 86, w: 7, h: 12 }, { type: 'pigeon', x: 30, y: 13 }, { type: 'pigeon', x: 60, y: 7 },
      ],
    },
  ];
  const SOON = ['Code Brown', 'Seagull Season', 'Zero Gravity Dunny'];
  const SHOTS = 3;
  const G = 9.8;
  const HAND = { x: 0.3, y: 4.4 };
  const BEST_KEY = 'gi.fling.best';
  // Branch previews unlock every level so they can all be tested
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  const bests = () => K.load(BEST_KEY, {});
  const unlocked = i => preview || i === 0 || (bests()[i - 1] || 0) >= LEVELS[i - 1].target;
  const metres = m => m.toFixed(1) + 'm';

  // Each level has its own time of day. Colours go top to bottom.
  const SKIES = [
    { sky: ['#2F9FDC', '#8ED6F3', '#FFF3CF'], city: '#8FCBE6', city2: '#6FB3D3', win: '#E4F8FF', hill: ['#8FD67A', '#4FA35A'], grass: ['#A3E268', '#4E9E3E'], soil: ['#A8703E', '#6B4322'], stone: '#C08A56', cloud: ['#FFFFFF', '#D5ECF7'] },
    { sky: ['#5A3A7C', '#DE5F6C', '#FFC979'], city: '#9A4C6C', city2: '#7B3A5C', win: '#FFDD93', hill: ['#C7744E', '#84423B'], grass: ['#E0B54A', '#946B22'], soil: ['#8A5230', '#4F2B18'], stone: '#A96F45', cloud: ['#FFD9C2', '#EE9A8E'] },
    { sky: ['#10163C', '#2A3676', '#6A62AE'], city: '#2B3873', city2: '#1D2759', win: '#FFE27A', hill: ['#2F6B66', '#1B3F49'], grass: ['#5FB36E', '#2A6A4C'], soil: ['#55404F', '#2B1F2C'], stone: '#75596C', cloud: ['#8E97CF', '#5A639F'], night: true },
  ];

  const CSS = `
  .fb { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .fb-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .fb-stat { flex: 1; min-width: 0; }
  .fb-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .fb-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; white-space: nowrap; transform-origin: 0 50%; }
  .fb-val.green { color: var(--green, #4caf6e); }
  .fb-val.gold { color: var(--gold, #f5c842); }
  .fb-turds { display: flex; gap: 2px; height: 26px; align-items: center; }
  .fb-turds .gik-i { transition: transform 0.3s, opacity 0.3s; }
  .fb-turds .used { opacity: 0.22; transform: scale(0.8); filter: grayscale(1); }
  .fb-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .fb-stage { flex: 1; min-height: 0; position: relative; border-radius: 20px; overflow: hidden; touch-action: none; cursor: crosshair; }
  .fb-stage canvas { display: block; width: 100%; height: 100%; }
  .fb-hint { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 2px; text-transform: uppercase;
    color: var(--muted, #a08060); text-align: center; padding: 8px 0 0; }
  .fb-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .fb-screen > :first-child { margin-top: auto; }
  .fb-screen > :last-child { margin-bottom: auto; }
  .fb-screen[hidden] { display: none; }
  .fb-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(224,123,0,0.5)); }
  .fb-title { font-family: 'Bebas Neue', sans-serif; font-size: 72px; line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .fb-title.amber { color: #ff9440; }
  .fb-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 16px; }
  .fb-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 10px; }
  .fb-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 14px 16px; text-align: left; margin-bottom: 12px; }
  .fb-lvl { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 0; background: none; border: none;
    border-top: 1px solid rgba(224,123,0,0.15); color: inherit; text-align: left; cursor: pointer; font: inherit; }
  .fb-lvl:first-of-type { border-top: none; }
  .fb-lvl:disabled { cursor: default; opacity: 0.45; }
  .fb-num { width: 20px; text-align: center; color: var(--gold, #f5c842); font-family: 'Bebas Neue', sans-serif; font-size: 34px; line-height: 1; flex-shrink: 0; }
  .fb-lvl-text { flex: 1; min-width: 0; }
  .fb-lvl b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 20px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; color: var(--gold, #f5c842); }
  .fb-lvl span { display: block; font-family: 'DM Mono', monospace; font-size: 10px; line-height: 1.45; margin-top: 2px; color: var(--muted, #a08060); }
  .fb-lvl-best:empty { display: none; }
  .fb-lvl-best { font-family: 'Bebas Neue', sans-serif; font-size: 20px; letter-spacing: 1px; white-space: nowrap; }
  .fb-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .fb-play.locked { background: none; color: var(--muted, #a08060); border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .fb-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .fb-grid .fb-val { font-size: min(34px, 8vw); }
  .fb-note { font-size: 14px; opacity: 0.8; margin-top: 12px; }
  .fb-soon { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); padding-top: 8px; }
  .fb-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .fb-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .fb-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .fb-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  `;

  function injectCss() {
    if (document.getElementById('fb-style')) return;
    const s = document.createElement('style');
    s.id = 'fb-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── ART ──
  // Drawn in the arcade's 200 × 200 cartoon box
  const FUR = ['#A8693A', '#6E3E1A'], TAN = ['#FBD9AE', '#E2AE7A'];
  // A bendy arm with a hand on the end
  function arm(c, x0, y0, x1, y1, bx, by) {
    const { line, oval } = K.art, p = new Path2D(`M${x0} ${y0} Q${(x0 + x1) / 2 + bx} ${(y0 + y1) / 2 + by} ${x1} ${y1}`);
    line(c, p, K.OUT, 28); line(c, p, '#8E552B', 15);
    oval(c, x1, y1, 15, 14, TAN, 6);
  }
  // Moe. pose: hold (hand at o.hand), cheer, shame (can't look) or watch (hand over his eyes)
  function moe(c, o) {
    const { ink, line, oval, eyes, mouth, shine } = K.art, t = o.t || 0, pose = o.pose || 'hold', up = Math.sin(t * 14) * 7;
    const tail = new Path2D(`M62 160 Q14 178 10 136 Q8 ${98 + Math.sin(t * 2.2) * 6} 36 ${104 + Math.sin(t * 2.2) * 8}`);
    line(c, tail, K.OUT, 23); line(c, tail, '#8E552B', 10);
    if (pose === 'cheer') arm(c, 66, 122, 26, 62 + up, -20, 6);
    oval(c, 98, 144, 42, 42, FUR, 7);
    oval(c, 104, 150, 27, 30, TAN);
    oval(c, 74, 180, 23, 12, TAN, 7); oval(c, 126, 180, 23, 12, TAN, 7);
    // Dressed for the corner office
    ink(c, 'M96 112 L116 112 L113 124 L122 154 L108 168 L96 154 L101 124 Z', K.TONES.red, 112, 168, 6);
    for (const s of [-1, 1]) { oval(c, 100 + s * 52, 62, 19, 20, FUR, 7); oval(c, 100 + s * 52, 63, 10, 11, '#F0C08E'); }
    ink(c, 'M92 22 Q90 4 108 4 Q102 12 114 12 Q108 18 112 26 Z', FUR, 4, 60, 6);
    oval(c, 100, 66, 50, 48, FUR, 7);
    oval(c, 82, 58, 24, 25, TAN); oval(c, 120, 58, 24, 25, TAN); oval(c, 101, 84, 37, 25, TAN);
    shine(c, 72, 34, 14, 5, 0.4, -0.5);
    if (pose !== 'shame') eyes(c, 101, 56, 37, 15, 17, { look: o.look, shut: o.shut, happy: o.mood === 'glee', tilt: o.mood === 'strain' ? 0.34 : 0, lid: o.mood === 'strain' ? 0.3 : 0, skin: '#C98F58', pupil: o.mood === 'wow' ? 0.36 : 0.5 });
    oval(c, 96, 75, 2.6, 2.2, K.DARK); oval(c, 108, 75, 2.6, 2.2, K.DARK);
    mouth(c, 102, pose === 'shame' ? 90 : 85, 44, 15, { glee: 'laugh', strain: 'grit', wow: 'o', sad: 'sad' }[pose === 'shame' ? 'sad' : o.mood] || 'grin');
    if (pose === 'cheer') arm(c, 134, 122, 176, 58 - up, 20, 6);
    else if (pose === 'shame') { arm(c, 66, 124, 80, 60, -34, 12); arm(c, 134, 124, 122, 60, 34, 12); }
    else if (pose === 'watch') { arm(c, 66, 124, 60, 160, -16, 0); arm(c, 134, 122, 142, 42, 26, 8); }
    else { arm(c, 66, 124, 62, 162, -18, 0); const h = o.hand || [170, 134]; arm(c, 132, 124, h[0], h[1], 4, 20); }
  }
  // The star of the round. kind: Regular, Log or Corn
  function turd(c, kind, o) {
    const { ink, line, oval, box, shine, face, poo, mouth } = K.art;
    if (kind === 1) {
      ink(c, 'M20 108 Q12 66 54 64 Q74 52 98 62 Q128 52 150 64 Q190 68 188 106 Q190 142 152 144 Q126 156 98 146 Q70 156 50 144 Q22 142 20 108 Z', K.TONES.poo, 58, 150, 8);
      line(c, 'M62 66 Q54 84 60 98 M144 66 Q152 80 148 92 M66 146 Q58 136 62 126', '#5A3114', 6, 0.55);
      shine(c, 84, 74, 24, 6, 0.4, -0.05); shine(c, 40, 88, 8, 5, 0.4, -0.7);
      face(c, 104, 100, 1.02, Object.assign({ skin: '#A9642F' }, o));
      return;
    }
    poo(c, kind === 2 ? { plain: true } : o);
    if (kind !== 2) return;
    [[62, 160, 0.3], [146, 164, -0.4], [128, 104, 0.6], [66, 106, -0.5], [100, 176, 0.1], [104, 58, 0.4]].forEach(([x, y, r]) => { c.save(); c.translate(x, y); c.rotate(r); box(c, -9, -7, 18, 14, 5, ['#FFE98A', '#F0AE12'], 4.5); c.restore(); });
    // Shades, because she's a star
    ink(c, 'M56 108 L146 108 Q148 134 126 134 Q108 134 103 118 L99 118 Q94 134 76 134 Q54 134 56 108 Z', ['#3A3F5C', '#12141F'], 108, 134, 6);
    line(c, 'M68 115 L62 126 M118 115 L112 126', '#fff', 5, 0.7);
    mouth(c, 101, 146, 44, 14, { wow: 'o', dizzy: 'wobble', scared: 'wobble', glee: 'laugh' }[o && o.mood] || 'grin');
  }
  function pigeon(c, o) {
    const { ink, line, eyes } = K.art;
    ink(c, 'M46 104 L6 92 L14 112 L0 128 L46 134 Z', ['#8390AA', '#5F6A85'], 90, 136);
    line(c, 'M92 154 L88 178 M112 154 L114 178', K.OUT, 13); line(c, 'M92 154 L88 178 M112 154 L114 178', '#F2933A', 5);
    ink(c, 'M30 120 Q38 80 92 80 Q104 48 140 46 Q180 50 176 96 Q170 156 104 160 Q42 160 30 120 Z', ['#C3CDDD', '#7E8AA6'], 46, 160);
    line(c, 'M108 88 Q136 112 168 96', '#6FD39A', 9, 0.9); line(c, 'M104 100 Q134 124 164 110', '#B79BE8', 8, 0.8);
    ink(c, 'M172 80 L200 92 L170 102 Q164 90 172 80 Z', ['#FFC36B', '#E8862B'], 80, 102, 6);
    eyes(c, 144, 74, 30, 14, 16, { look: [0.5, 0], dizzy: o.hit, lw: 5 });
    c.save(); c.translate(84, 108); c.rotate((o.flap || 0) * 0.75); c.scale(1, o.flap > 0 ? 1 - o.flap * 0.5 : 1);
    ink(c, 'M-40 6 Q-44 -58 26 -74 Q16 -52 34 -40 Q22 -28 34 -14 Q20 14 -40 6 Z', ['#E3E9F3', '#93A0BA'], -74, 12);
    c.restore();
  }
  // A cherub of a cloud that couldn't hold on
  function weeCloud(c, o) {
    const { puffs, eyes, mouth, ink, oval, shine } = K.art;
    for (const s of [-1, 1]) {
      c.save(); c.translate(100 + s * 66, 96); c.scale(s, 1); c.rotate(-0.2 + (o.flap || 0) * 0.35);
      ink(c, 'M0 12 Q14 -44 60 -46 Q50 -30 62 -22 Q48 -14 54 -2 Q38 0 38 12 Q18 20 0 12 Z', ['#FFFFFF', '#D8E6F2'], -46, 16, 6);
      c.restore();
    }
    c.beginPath(); c.ellipse(100, 18, 34, 10, 0, 0, K.TAU); c.strokeStyle = K.OUT; c.lineWidth = 15; c.stroke(); c.strokeStyle = '#FFD84D'; c.lineWidth = 7; c.stroke();
    puffs(c, [[52, 118, 34], [148, 118, 34], [74, 82, 36], [126, 82, 36], [100, 126, 38]], ['#FFFFFF', '#C6D8E8'], 44, 164);
    shine(c, 70, 62, 14, 6, 0.9, -0.5);
    eyes(c, 100, 98, 40, 13, 14, { happy: true });
    mouth(c, 100, 114, 30, 12, 'smile');
    for (const s of [-1, 1]) { c.globalAlpha = 0.5; oval(c, 100 + s * 40, 114, 10, 6, '#FF8FA8'); c.globalAlpha = 1; }
  }
  function dryer(c, o) {
    const { ink, box, oval, shine, eyes, line } = K.art, puff = o.puff || 0;
    ink(c, 'M62 74 L52 30 Q100 14 148 30 L138 74 Z', K.TONES.steel, 16, 74);
    oval(c, 100, 29, 46, 11, K.DARK, 6);
    box(c, 26, 70, 148, 116, 24, ['#F4F9FC', '#A9BBC8'], 8);
    shine(c, 46, 98, 6, 18, 0.9, 0.1);
    eyes(c, 100, 108, 44, 16, 18, { look: [0, -1], shut: o.shut });
    for (const s of [-1, 1]) { oval(c, 100 + s * 40, 142, 15 + puff * 3, 12 + puff * 3, '#FFB7A8', 0); }
    oval(c, 100, 144, 10 + puff * 2, 9 + puff * 2, K.DARK, 5);
    oval(c, 154, 90, 8, 8, K.TONES.red, 5);
    line(c, 'M64 172 L136 172', '#7F93A2', 5, 0.8);
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, save, art, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    const LIVES = K.pic('poo', 24, { plain: true });
    root.innerHTML = `
      <div class="fb">
        <div class="fb-hud">
          <div class="fb-stat"><div class="fb-lbl">Distance</div><div class="fb-val gold" data-dist>0.0m</div></div>
          <div class="fb-stat"><div class="fb-lbl">Paid to play</div><div class="fb-val green" data-paid>$0.00</div></div>
          <div class="fb-stat"><div class="fb-lbl">Turds left</div><div class="fb-turds" data-turds>${LIVES.repeat(SHOTS)}</div></div>
          <button type="button" class="fb-mute" data-mute></button>
        </div>
        <div class="fb-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="fb-hint">Pull back anywhere · let go to fling</div>
        <div class="fb-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      wrap: $('.fb'), stage: $('.fb-stage'), canvas: $('canvas'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      dist: $('[data-dist]'), paid: $('[data-paid]'), turds: $('[data-turds]'), mute: $('[data-mute]'),
    };
    const ctx = el.canvas.getContext('2d');
    sound.prime(['start', 'tap', 'whoosh', 'monkey', 'toot', 'splat', 'boing', 'squelch', 'slidedown', 'squawk', 'thud', 'drip', 'slideup', 'kaching', 'record', 'thunk', 'ding', 'nope', 'fart', 'win', 'lose']);

    // How much ground shows under everyone's feet, in metres
    const FLOOR = 2.3;
    let W = 0, H = 0, dpr = 1, ppm = 25, look = SKIES[0], layers = null;
    const cam = { x: -4, y: -FLOOR };
    // Screen effects, and effects that live in the world (metres, y pointing down)
    const fx = K.fx(28), wfx = K.fx(1);
    const g = {
      state: 'title', li: 0, lv: LEVELS[0], shot: 0, shots: [], best: 0, playSecs: 0, clock: 0, timer: 0,
      wind: 0, turd: null, aim: null, piles: [], splats: [], obs: [], acc: 0, inWee: false, inDryer: false,
      swing: null, trail: [], paid: false, notch: 0, peaked: false, leaf: 0,
    };
    let frame = null, last = 0, alive = true, hud = {};

    // ── LAYOUT ──
    function layout() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      el.canvas.width = Math.round(W * dpr); el.canvas.height = Math.round(H * dpr);
      ppm = Math.max(12, Math.min(H / 20, W / 11.8));
      fx.unit = ppm;
      paintScene();
      draw();
    }
    const sx = wx => (wx - cam.x) * ppm;
    const sy = wy => H - (wy - cam.y) * ppm;

    // A long picture that repeats sideways forever. Drawn once, then slid along.
    function strip(w, h, paint, once) {
      const k = document.createElement('canvas');
      k.width = Math.round(w * dpr); k.height = Math.round(h * dpr);
      const c = k.getContext('2d');
      c.scale(k.width / w, k.height / h);
      // Anything poking off one end comes back in the other
      for (const dx of once ? [0] : [0, -w, w]) { c.save(); c.translate(dx, 0); paint(c); c.restore(); }
      return { k, w, h };
    }
    // The same "random" numbers every time, so the scenery doesn't jump about
    const chance = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

    function paintScene() {
      look = SKIES[g.li] || SKIES[0];
      const u = ppm;
      layers = {
        sky: strip(W, H, c => {
          c.fillStyle = art.shade(c, look.sky, 0, H - FLOOR * u); c.fillRect(0, 0, W, H);
          const x = W * 0.78, y = H * (look === SKIES[1] ? 0.5 : 0.17), s = Math.min(W * 0.27, 116);
          if (look.night) {
            for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + chance(i) * 0.6})`; const z = 0.7 + chance(i + 99) * 1.6; c.fillRect(chance(i + 7) * W, chance(i + 31) * H * 0.7, z, z); }
          } else {
            // Sunbeams
            c.save(); c.translate(x, y); c.fillStyle = 'rgba(255,248,210,0.16)';
            for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(-H * 0.12, -H); c.lineTo(H * 0.12, -H); c.fill(); }
            c.restore();
          }
          const glow = c.createRadialGradient(x, y, s * 0.3, x, y, s * 1.5);
          glow.addColorStop(0, look.night ? 'rgba(220,228,255,0.45)' : 'rgba(255,244,190,0.8)'); glow.addColorStop(1, 'rgba(255,244,190,0)');
          c.fillStyle = glow; c.fillRect(0, 0, W, H);
          K.at(c, x, y, s, b => {
            art.oval(b, 100, 100, 74, 74, look.night ? ['#FFFDF0', '#D9D3B4'] : ['#FFE98A', '#FFB52E'], 7);
            if (look.night) { [[60, 70, 12], [138, 134, 15], [70, 138, 8]].forEach(([a, d, q]) => art.oval(b, a, d, q, q * 0.9, 'rgba(150,140,110,0.35)')); }
            art.shine(b, 66, 56, 16, 8, 0.7, -0.7);
            art.face(b, 100, 94, 1.15, { mood: look.night ? 'sleepy' : look === SKIES[1] ? 'smug' : 'happy', skin: look.night ? '#E6E0C2' : '#FFCB52', look: [-0.6, 0.6] });
          });
        }, true),
        clouds: strip(u * 26, H * 0.62, c => {
          for (let i = 0; i < 6; i++) {
            const x = (i + chance(i) * 0.5) * u * 4.4, y = H * (0.07 + 0.5 * ((i * 0.37) % 1)), s = u * (0.5 + chance(i + 5) * 0.55);
            c.save(); c.beginPath(); c.rect(x - s * 3, y - s * 2, s * 6, s * 2.75); c.clip(); // flat bottoms
            art.puffs(c, [[x, y, s], [x + s * 1.1, y + s * 0.25, s * 0.78], [x - s * 1.1, y + s * 0.3, s * 0.72], [x + s * 0.45, y - s * 0.5, s * 0.7]], look.cloud, y - s * 1.2, y + s, 0);
            c.restore();
          }
        }),
        city: strip(u * 24, u * 8.4, c => {
          const h = u * 8.4;
          for (let i = 0; i < 12; i++) {
            const w = u * (1.6 + chance(i) * 1.1), x = i * u * 2, tall = h * (0.32 + chance(i + 3) * 0.46), boss = i === 7;
            const t = boss ? h * 0.86 : tall;
            c.fillStyle = i % 2 ? look.city : look.city2; c.fillRect(x, h - t, w, t);
            if (chance(i + 9) > 0.5 && !boss) c.fillRect(x + w * 0.44, h - t - u * 0.7, u * 0.12, u * 0.7);
            c.fillStyle = look.win;
            for (let r = 0; r < t / (u * 0.62) - 1.4; r++) for (let q = 0; q < 3; q++) if (chance(i * 50 + r * 3 + q) > 0.35) { c.globalAlpha = 0.55; c.fillRect(x + w * (0.16 + q * 0.26), h - t + u * (0.5 + r * 0.62), w * 0.16, u * 0.3); }
            c.globalAlpha = 1;
            if (boss) { // the corner office everyone wants
              art.box(c, x - u * 0.12, h - t - u * 0.2, w + u * 0.24, u * 1.05, u * 0.12, K.TONES.gold);
              K.words(c, 'BOSS', x + w / 2, h - t + u * 0.36, u * 0.72, '#7A4A05', { line: 'rgba(0,0,0,0)', lw: 0.01 });
            }
          }
        }),
        hills: strip(u * 30, u * 7, c => {
          const h = u * 5, w = u * 30;
          c.translate(0, u * 2);
          c.fillStyle = art.shade(c, look.hill, 0, h);
          c.beginPath(); c.moveTo(0, h);
          for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU; c.lineTo(i / 90 * w, h * 0.5 - h * 0.24 * (Math.sin(a * 2) + 0.55 * Math.sin(a * 5 + 1))); }
          c.lineTo(w, h); c.fill();
          for (let i = 0; i < 9; i++) {
            const x = (i + chance(i + 40) * 0.6) * w / 9, a = x / w * TAU, y = h * 0.5 - h * 0.24 * (Math.sin(a * 2) + 0.55 * Math.sin(a * 5 + 1)) + u * 0.1;
            palm(c, x, y, u * (1.5 + chance(i + 60)), 0.75);
          }
        }),
        ground: strip(u * 20, u * (FLOOR + 1), c => {
          const top = u, h = u * (FLOOR + 1), w = u * 20;
          c.fillStyle = art.shade(c, look.soil, top, h); c.fillRect(0, top, w, h);
          for (let i = 0; i < 34; i++) { const x = chance(i + 200) * w, y = top + u * (0.75 + chance(i + 300) * (FLOOR - 0.8)), z = u * (0.08 + chance(i + 400) * 0.16); art.oval(c, x, y, z * 1.4, z, look.stone); }
          // Grass that drips over the edge
          c.beginPath(); c.moveTo(0, top);
          for (let i = 0; i < 24; i++) { const a = i * w / 24, b = (i + 1) * w / 24, d = u * (0.34 + chance(i + 500) * 0.3); c.lineTo(a, top + u * 0.24); c.quadraticCurveTo((a + b) / 2, top + u * 0.24 + d, b, top + u * 0.24); }
          c.lineTo(w, top); c.closePath();
          c.fillStyle = art.shade(c, look.grass, top, top + u * 0.7); c.fill();
          c.strokeStyle = K.OUT; c.lineWidth = Math.max(1.6, u * 0.07); c.lineJoin = 'round'; c.stroke();
          c.beginPath(); c.moveTo(-5, top); c.lineTo(w + 5, top); c.lineWidth = Math.max(2.2, u * 0.1); c.stroke();
          c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = u * 0.07; c.beginPath(); c.moveTo(0, top + u * 0.12); c.lineTo(w, top + u * 0.12); c.stroke();
          for (let i = 0; i < 15; i++) {
            const x = (i + chance(i + 600) * 0.7) * w / 15;
            if (chance(i + 700) > 0.66) { art.line(c, `M${x} ${top} L${x} ${top - u * 0.3}`, K.OUT, u * 0.12); K.at(c, x, top - u * 0.38, u * 0.62, b => art.flower(b, { petal: ['#FF9CC8', '#FFFFFF', '#FFE27A'][i % 3] }), { bold: 1.6 }); } else {
              for (const k of [-1, 0, 1]) { art.line(c, `M${x + k * u * 0.1} ${top + 1} Q${x + k * u * 0.12} ${top - u * 0.2} ${x + k * u * 0.24} ${top - u * 0.34}`, K.OUT, u * 0.15); }
              for (const k of [-1, 0, 1]) { art.line(c, `M${x + k * u * 0.1} ${top + 1} Q${x + k * u * 0.12} ${top - u * 0.2} ${x + k * u * 0.24} ${top - u * 0.34}`, look.grass[0], u * 0.07); }
            }
          }
        }),
      };
      layers.coin = K.spr(ppm * 1.2 * dpr, art.coin, { bold: 1.4 });
      layers.feather = K.spr(40, c => art.ink(c, 'M20 180 Q60 40 180 20 Q170 130 60 160 Z', ['#EEF2F8', '#A9B4CA'], 20, 180, 10));
      layers.leaf = K.spr(40, c => art.ink(c, 'M20 110 Q90 20 180 90 Q100 170 20 110 Z', look.grass, 40, 160, 12));
    }

    // A palm tree standing at x, y. s = how tall
    function palm(c, x, y, s, a, lean) {
      const tx = x + s * (lean == null ? 0.16 : lean), ty = y - s, lw = Math.max(1.4, s * 0.034);
      c.save(); c.globalAlpha *= a;
      const trunk = grow => {
        c.beginPath(); c.moveTo(x - s * 0.075 - grow, y); c.quadraticCurveTo(x + s * 0.0 - grow, y - s * 0.5, tx - s * 0.035 - grow, ty);
        c.lineTo(tx + s * 0.035 + grow, ty); c.quadraticCurveTo(x + s * 0.09 + grow, y - s * 0.5, x + s * 0.075 + grow, y); c.closePath();
      };
      c.fillStyle = K.OUT; trunk(lw); c.fill();
      c.fillStyle = art.shade(c, ['#C98D55', '#8A5528'], ty, y); trunk(0); c.fill();
      c.strokeStyle = 'rgba(80,42,14,0.55)'; c.lineWidth = lw * 0.8;
      for (let i = 1; i < 9; i++) { const p = i / 9, q = (1 - p) * (1 - p), m = 2 * p * (1 - p), cx = x * q + (x + s * 0.045) * m + tx * p * p, w = s * K.lerp(0.075, 0.035, p); c.beginPath(); c.moveTo(cx - w, y - s * p); c.quadraticCurveTo(cx, y - s * p + s * 0.025, cx + w, y - s * p); c.stroke(); }
      const sway = still ? 0 : Math.sin(g.clock * 1.4) * 0.03;
      for (const q of [2.75, -0.3, 2.2, 0.35, -2.5, -0.95, -1.75]) {
        const an = q + sway, l = s * 0.42, ex = tx + Math.cos(an) * l, ey = ty + Math.sin(an) * l * 0.7 + l * 0.2, mx = tx + Math.cos(an) * l * 0.55, my = ty + Math.sin(an) * l * 0.55 - l * 0.34;
        c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my - l * 0.12, ex, ey); c.quadraticCurveTo(mx, my + l * 0.26, tx, ty); c.closePath();
        c.strokeStyle = K.OUT; c.lineWidth = lw * 2; c.lineJoin = 'round'; c.stroke();
        c.fillStyle = art.shade(c, K.TONES.leaf, ty - l * 0.7, ty + l * 0.6); c.fill();
      }
      for (const [dx, dy] of [[-0.03, 0.03], [0.045, 0.045]]) { art.oval(c, tx + dx * s, ty + dy * s, s * 0.04, s * 0.045, ['#8A5528', '#5A3114']); c.strokeStyle = K.OUT; c.lineWidth = lw; c.stroke(); }
      c.restore();
    }

    // ── ROUND SETUP ──
    function startLevel(i) {
      sound.init();
      g.li = i; g.lv = LEVELS[i];
      g.shot = 0; g.shots = []; g.best = 0; g.piles = []; g.splats = []; g.paid = false;
      g.obs = g.lv.obstacles.map((o, k) => ({ ...o, phase: k * 1.7, hit: false, fall: 0 }));
      el.screen.hidden = true;
      cam.x = -4; cam.y = -FLOOR;
      fx.clear(); wfx.clear();
      layout();
      nextShot();
      sound.play('start');
      flash(g.lv.name.toUpperCase(), '', 1500);
      startLoop();
    }

    function nextShot() {
      const s = g.lv.turd;
      g.turd = { x: HAND.x, y: HAND.y, vx: 0, vy: 0, rot: 0, r: s.size * 0.38, ground: false, splatted: false, still: 0, age: 0, sq: 0 };
      g.wind = Math.round((Math.random() * 2 - 1) * g.lv.wind * 10) / 10;
      g.aim = null; g.swing = null; g.trail = []; g.notch = 0; g.peaked = false;
      for (const o of g.obs) { o.hit = false; o.fall = 0; }
      g.state = 'aim';
    }

    const flash = (text, tone, ms) => K.ui.flash(el.msg, text, tone, ms || 1300, '26%');

    // ── AIM ──
    // Pull vector in screen px → launch velocity. Dragging down-left flings up-right.
    function aimVel(a) {
      const dx = a.x0 - a.x, dy = a.y - a.y0;
      const pull = Math.hypot(dx, dy);
      const power = Math.min(1, pull / (Math.min(W, H) * 0.38));
      const ang = Math.max(-0.2, Math.min(1.45, Math.atan2(dy, dx)));
      const v = power * g.lv.turd.vmax;
      return { vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, power, ang };
    }

    function fling() {
      const v = aimVel(g.aim);
      g.aim = null; g.notch = 0;
      if (v.power < 0.12) { g.state = 'aim'; return; }
      Object.assign(g.turd, { vx: v.vx, vy: v.vy, x: HAND.x, y: HAND.y });
      g.state = 'fly';
      g.swing = { t: 0, ang: v.ang, pull: v.power * 1.4 };
      sound.play('whoosh', { vol: 0.6 + v.power * 0.6, rate: 0.8 + v.power * 0.5 });
      if (v.power > 0.55) sound.play('monkey', { delay: 0.05 }); else sound.play('toot', { delay: 0.05 });
      buzz(15);
      wfx.burst('puff', HAND.x, -HAND.y, 6, { col: '#D9C29A', size: 0.28, speed: 3, grav: 0, life: 0.5 });
      if (v.power > 0.95) { flash('FULL SEND!', 'bad', 900); fx.kick(7); }
    }

    // ── PHYSICS ──
    function pigeonPos(o) {
      if (o.hit) return { x: o.hx, y: Math.max(0.4, o.hy - o.fall) };
      const t = g.clock * 0.6 + o.phase;
      return { x: o.x + Math.sin(t) * 5, y: o.y + Math.sin(t * 3.3) * 0.5, dir: Math.cos(t) };
    }

    function physics(dt) {
      const t = g.turd, s = g.lv.turd;
      t.age += dt;
      let weeNow = false, dryNow = false;
      if (t.y > t.r + 0.05) t.vx += g.wind * s.windK * 0.35 * dt;
      t.vy -= G * dt;
      for (const o of g.obs) {
        if (o.type === 'wee' && t.x > o.x && t.x < o.x + o.w && t.y < o.h) {
          weeNow = true; t.vy -= 14 * dt; t.vx *= 1 - 0.7 * dt;
        } else if (o.type === 'dryer' && t.x > o.x && t.x < o.x + o.w && t.y < o.h) {
          dryNow = true; t.vy += 18 * dt;
        } else if (o.type === 'pigeon' && !o.hit) {
          const p = pigeonPos(o);
          if (Math.hypot(p.x - t.x, p.y - t.y) < t.r + 0.6) {
            o.hit = true; o.hx = p.x; o.hy = p.y;
            t.vx *= 0.45; t.vy = Math.abs(t.vy) * 0.3 + 2;
            wfx.burst('pic', p.x, -p.y, 12, { img: layers.feather, size: 0.34, speed: 6, grav: 4, drag: 1.4, life: 1.6 });
            wfx.burst('blob', p.x, -p.y, 8, { col: '#8A4F22', size: 0.14, speed: 6 });
            wfx.ring(p.x, -p.y, 1.6, '#fff', 0.35);
            sound.play('squawk'); sound.play('thud'); buzz(30);
            flash('PIGEON\'D!', 'bad', 900);
            fx.freeze(0.07); fx.kick(8);
          }
        }
      }
      if (weeNow && !g.inWee) { flash('WEE\'D ON!', '', 900); sound.play('squelch'); }
      if (dryNow && !g.inDryer) { flash('HAND DRYER BOOST', 'good', 900); sound.play('whoosh'); sound.play('slideup'); }
      if (weeNow && Math.random() < dt * 14) { sound.play('drip'); wfx.burst('drop', t.x, -t.y, 2, { col: '#FFE14D', size: 0.1, speed: 5, life: 0.5 }); }
      g.inWee = weeNow; g.inDryer = dryNow;
      const k = 1 - s.drag * Math.hypot(t.vx, t.vy) * dt * 0.1;
      t.vx *= k; t.vy *= k;
      // Over the top: down it whistles
      if (!g.peaked && t.vy < 0 && t.y > 7 && !weeNow && !dryNow) { g.peaked = true; sound.play('slidedown', { vol: 0.75, rate: Math.max(0.6, 1.25 - t.y * 0.025) }); }
      t.x += t.vx * dt; t.y += t.vy * dt;
      if (!g.paid && t.x - HAND.x >= g.lv.target) payday(t);
      if (t.y < t.r) {
        t.y = t.r;
        if (t.vy < -3) {
          const hit = -t.vy;
          t.vy = hit * s.rest; t.vx *= 0.72;
          t.sq = Math.min(1, hit * 0.07);
          wfx.burst('blob', t.x, -0.1, Math.min(18, 5 + hit), { speed: 3 + hit * 0.35, arc: 2.6, size: 0.15, life: 0.9 });
          wfx.burst('puff', t.x, -0.1, 4, { col: look.grass[0], size: 0.3, speed: 2.5, arc: 2.8, grav: -1, life: 0.5 });
          g.splats.push({ x: t.x, r: 0.5 + Math.min(0.8, hit * 0.05), seed: g.splats.length });
          if (g.splats.length > 30) g.splats.shift();
          sound.play('splat', { vol: Math.min(1.1, 0.35 + hit * 0.05) });
          if (s.rest > 0.3 && hit > 6) sound.play('boing', { vol: Math.min(0.9, hit * 0.06), rate: 1.2 });
          buzz(hit > 12 ? 40 : 15);
          if (!t.splatted) { t.splatted = true; fx.kick(Math.min(11, hit * 0.7)); }
        } else {
          if (!t.ground && Math.abs(t.vx) > 1.5) sound.play('squelch', { vol: 0.8 });
          t.vy = 0; t.ground = true;
          t.vx *= Math.max(0, 1 - s.fric * dt);
          t.vx -= Math.sign(t.vx) * Math.min(Math.abs(t.vx), 1.5 * dt);
          if (Math.abs(t.vx) > 1.2 && Math.random() < dt * 40) wfx.burst('blob', t.x, -0.05, 1, { speed: 3, arc: 1.6, size: 0.1, life: 0.5 });
        }
      } else t.ground = false;
      if (!t.ground) t.rot += t.vx * 0.25 * dt;
      else {
        // Skid along the ground and settle the right way up
        const up = Math.round(t.rot / TAU) * TAU;
        t.rot += (up - t.rot) * Math.min(1, dt * 8);
      }
      if (t.ground && Math.abs(t.vx) < 0.25) t.still += dt; else t.still = 0;
      if (t.still > 0.25 || t.age > 15 || t.x < -6) landed();
    }

    // Past the green flag: it rains money
    function payday(t) {
      g.paid = true;
      sound.play('kaching'); sound.play('record', { delay: 0.12 }); buzz([20, 30, 40]);
      const x = HAND.x + g.lv.target;
      wfx.burst('pic', x, -3.6, 16, { img: layers.coin, size: 0.42, speed: 9, arc: 2.4, grav: 14, life: 1.5, spin: 6 });
      wfx.burst('conf', x, -3.6, 26, { speed: 11, arc: 3, size: 0.17, grav: 8, drag: 0.8, life: 1.8, cols: K.PARTY });
      wfx.ring(t.x, -t.y, 2.6, '#FFE98A', 0.5);
    }

    function landed() {
      const t = g.turd;
      const d = Math.max(0, t.x - HAND.x);
      g.shots.push(d);
      g.piles.push({ x: t.x, d, born: g.clock });
      g.shot++;
      const lvBest = bests()[g.li] || 0;
      const prevBest = g.best;
      g.best = Math.max(g.best, d);
      g.state = 'landed'; g.timer = 1.6;
      sound.play('thunk', { delay: 0.12 });
      K.ui.bump(el.dist);
      if (d >= g.lv.target && prevBest < g.lv.target) { flash(`BONUS PAID! ${metres(d)}`, 'good', 1500); sound.play('monkey', { delay: 0.25 }); }
      else if (d > lvBest && lvBest > 0) { flash(`NEW RECORD ${metres(d)}`, 'good', 1500); sound.play('record'); }
      else {
        flash(`${rate(d)} · ${metres(d)}`, d < 15 ? 'bad' : '', 1500);
        sound.play(d < 15 ? 'nope' : 'ding', { delay: 0.2 });
      }
    }

    function rate(d) {
      const tg = g.lv.target;
      if (d < 5) return 'DROPPED IT';
      if (d < tg * 0.3) return 'LIMP WRIST';
      if (d < tg * 0.6) return 'DECENT CHUCK';
      if (d < tg) return 'BIG FLING';
      return 'MONSTER';
    }

    function update(dt) {
      g.clock += dt;
      g.playSecs += dt;
      const t = g.turd;
      t.sq = Math.max(0, t.sq - dt * 5);
      if (g.swing && (g.swing.t += dt) > 0.5) g.swing = null;
      if (g.state === 'fly') {
        g.acc += dt * 1.6; // flights play a bit faster than real time
        while (g.acc > 1 / 120 && g.state === 'fly') { physics(1 / 120); g.acc -= 1 / 120; }
        g.trail.push([t.x, t.y]);
        if (g.trail.length > 14) g.trail.shift();
        // Leaves a whiff behind it
        if (!t.ground && Math.random() < dt * 22) wfx.burst('puff', t.x, -t.y, 1, { cols: ['#B7D45C', '#CDE58A', '#9BB94A'], size: 0.2, speed: 0.6, grav: -0.8, life: 0.8 });
      } else { g.acc = 0; g.trail.shift(); }
      if (g.state === 'landed' && (g.timer -= dt) <= 0) {
        if (g.shot >= SHOTS) roundOver(); else nextShot();
      }
      for (const o of g.obs) if (o.hit) o.fall = Math.min(o.hy, o.fall + dt * 6);
      // Leaves on the wind
      const view = W / ppm, viewH = H / ppm;
      if (Math.abs(g.wind) > 0.4 && (g.leaf -= dt * Math.abs(g.wind)) < 0) {
        g.leaf = 1.1;
        wfx.burst('pic', cam.x + Math.random() * view, -(cam.y + viewH * (0.25 + Math.random() * 0.6)), 1, { img: layers.leaf, size: 0.2, speed: 0.4 + Math.abs(g.wind) * 1.1, dir: g.wind > 0 ? 0 : Math.PI, arc: 0.4, grav: 0.35, life: 2.6, spin: 3 });
      }

      // Camera: follow the turd in flight, drift back to Moe while aiming
      let tx = -4, ty = -FLOOR;
      if (g.state === 'fly' || g.state === 'landed') {
        tx = Math.max(-4, t.x - view * 0.38);
        ty = Math.max(-FLOOR, t.y - viewH * 0.7);
      }
      const ease = g.state === 'aim' ? 4 : 8;
      cam.x += (tx - cam.x) * Math.min(1, dt * ease);
      cam.y += (ty - cam.y) * Math.min(1, dt * ease);
    }

    // ── DRAW ──
    function roll(st, par, y, under, drift) {
      const off = (((cam.x + 4) * ppm * par + (drift || 0)) % st.w + st.w) % st.w;
      const top = y + (cam.y + FLOOR) * ppm * par;
      if (top > H) return;
      // On whole pixels, end to end: see K.blit
      const m = ctx.getTransform(), py = Math.round(m.f + top * dpr);
      let px = Math.round(m.e - off * dpr);
      if (px > 0) px -= st.k.width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (; px < W * dpr; px += st.k.width) ctx.drawImage(st.k, px, py);
      ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      if (under && top + st.h < H + 20) { ctx.fillStyle = under; ctx.fillRect(-20, top + st.h - 1, W + 40, H - top - st.h + 40); }
    }

    function post(x, text, col, h, size) {
      const gy = sy(0), w = Math.max(ppm * 1.15, text.length * size * 0.42 + ppm * 0.4), top = gy - h;
      art.box(ctx, x - ppm * 0.09, top, ppm * 0.18, h, 1, ['#C98D55', '#8A5528'], 2);
      art.box(ctx, x - w / 2, top - size * 0.75, w, size * 1.5, ppm * 0.14, col, Math.max(2, ppm * 0.08));
      art.shine(ctx, x - w * 0.18, top - size * 0.48, w * 0.24, size * 0.1, 0.55);
      K.words(ctx, text, x, top + size * 0.06, size, '#fff', { lw: size * 0.26 });
    }

    function draw() {
      if (!W || !layers) return;
      const t = g.turd, u = ppm, c0 = g.clock;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(layers.sky.k, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      const base = H - FLOOR * u;
      roll(layers.clouds, 0.1, H * 0.02, null, still ? 0 : -c0 * (4 + g.wind * 3));
      roll(layers.city, 0.18, base - u * 7.6, look.city2);
      roll(layers.hills, 0.42, base - u * 6, look.hill[1]);

      const gy = sy(0), view = W / u;
      if (gy < H + u) roll(layers.ground, 1, base - u, look.soil[1]);

      // Splats where it bounced
      for (const s of g.splats) {
        const x = sx(s.x);
        if (x < -40 || x > W + 40) continue;
        ctx.fillStyle = '#5F3517';
        ctx.beginPath(); ctx.ellipse(x, gy + u * 0.09, s.r * u, u * 0.14, 0, 0, TAU);
        for (let i = 0; i < 4; i++) ctx.ellipse(x + (chance(s.seed * 9 + i) - 0.5) * s.r * u * 3, gy + u * 0.1, u * 0.12, u * 0.05, 0, 0, TAU);
        ctx.fill();
      }

      // Signposts every 10m, your best, and the green flag
      for (let m = Math.ceil((cam.x - 1) / 10) * 10; m < cam.x + view + 1; m += 10) {
        if (m > 0 && m !== g.lv.target) post(sx(HAND.x + m), m + 'm', ['#D9A066', '#A8703A'], u * 1.15, u * 0.52);
      }
      const lvBest = Math.max(bests()[g.li] || 0, g.best);
      if (lvBest > 0) {
        const x = sx(HAND.x + lvBest);
        if (x > -u * 3 && x < W + u * 3) {
          ctx.strokeStyle = '#FFE98A'; ctx.setLineDash([u * 0.22, u * 0.22]); ctx.lineWidth = u * 0.09;
          ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x, gy - u * 5.6); ctx.stroke(); ctx.setLineDash([]);
          K.at(ctx, x, gy - u * 6.6, u * 1.1, art.star, { bold: 1.5, rot: still ? 0 : Math.sin(c0 * 2) * 0.15 });
          K.words(ctx, 'BEST ' + metres(lvBest), x, gy - u * 5.6, u * 0.56, '#FFE98A');
        }
      }
      drawFlag(sx(HAND.x + g.lv.target), gy);
      for (const o of g.obs) { if (o.type === 'dryer') drawDryer(o); else if (o.type === 'wee') drawWee(o); }

      // Moe's palm, his lookout, and Moe
      if (sx(3) > 0 && sy(9.6) < H) {
        palm(ctx, sx(-2.2), gy + 2, u * 8.2, 1, -0.09);
        art.line(ctx, new Path2D(`M${sx(-2.3)} ${sy(1.9)} L${sx(-0.7)} ${sy(3.4)}`), K.OUT, u * 0.42); art.line(ctx, new Path2D(`M${sx(-2.3)} ${sy(1.9)} L${sx(-0.7)} ${sy(3.4)}`), '#A8703A', u * 0.24);
        for (const [x, w] of [[-3.1, 1.5], [-1.55, 1.6], [0.1, 1.15]]) art.box(ctx, sx(x), sy(3.66), w * u, u * 0.42, u * 0.08, ['#E2AE74', '#A8703A'], Math.max(2, u * 0.09));
        drawMoe(t);
      }

      // Earlier turds this round, each with a sign
      for (const p of g.piles) {
        const x = sx(p.x);
        if (x < -u * 2 || x > W + u * 2) continue;
        const now = p === g.piles[g.piles.length - 1] && g.state === 'landed', age = c0 - p.born;
        const k = still ? 1 : K.ease.back(K.clamp((age - 0.1) * 4, 0, 1));
        if (k > 0) { ctx.save(); ctx.translate(x + u * 0.1, gy); ctx.scale(k, k); ctx.translate(-x - u * 0.1, -gy); post(x + u * 0.1, metres(p.d), p.d >= g.lv.target ? ['#7BD88F', '#2E7D4A'] : ['#FFB65C', '#D9731A'], u * 1.95, u * 0.56); ctx.restore(); }
        if (!now) K.at(ctx, x, gy + u * 0.12, g.lv.turd.size * u * 1.45, c => turd(c, g.li, { mood: 'sleepy' }), { foot: true, bold: 1.25 });
        for (let i = 0; i < 2; i++) {
          const a = c0 * (3 + i) + p.x + i * 2;
          K.at(ctx, x + Math.cos(a) * u * 0.8, gy - g.lv.turd.size * u * 0.9 + Math.sin(a * 1.7) * u * 0.4, u * 0.62, c => art.fly(c, { flap: still ? 0 : Math.sin(c0 * 60 + i) }), { bold: 1.7 });
        }
      }

      for (const o of g.obs) {
        if (o.type !== 'pigeon') continue;
        const p = pigeonPos(o), x = sx(p.x);
        if (x < -u * 2 || x > W + u * 2) continue;
        K.at(ctx, x, sy(p.y), u * 1.9, c => pigeon(c, { hit: o.hit, flap: still ? 0 : Math.sin((c0 + o.phase) * (o.hit ? 30 : 13)) }), { sx: !o.hit && p.dir < 0 ? -1 : 1, rot: o.hit && o.fall < o.hy - 0.5 ? c0 * 7 : 0, bold: 1.25 });
      }

      // Speed streaks, then the turd itself
      if (g.trail.length > 2 && !still) {
        ctx.lineCap = 'round';
        for (const [off, a] of [[0, 0.55], [0.26, 0.3], [-0.26, 0.3]]) {
          for (let i = 1; i < g.trail.length; i++) {
            const p = i / g.trail.length, [ax, ay] = g.trail[i - 1], [bx, by] = g.trail[i];
            ctx.strokeStyle = `rgba(255,255,255,${a * p})`; ctx.lineWidth = Math.max(0.5, u * 0.2 * p);
            ctx.beginPath(); ctx.moveTo(sx(ax), sy(ay + off * p)); ctx.lineTo(sx(bx), sy(by + off * p)); ctx.stroke();
          }
        }
      }
      if (g.state !== 'aim') drawTurd(t, sx(t.x), sy(t.y));

      // Things in the world move with the camera
      ctx.save();
      ctx.translate(-cam.x * u, H + cam.y * u); ctx.scale(u, u);
      wfx.draw(ctx);
      ctx.restore();

      if (g.state === 'aim' && g.aim) drawAim();

      // Off the top of the screen: an arrow says how high
      const ty = sy(t.y);
      if (ty < -u * 0.4) {
        const x = K.clamp(sx(t.x), u * 1.6, W - u * 1.6), b = still ? 0 : Math.sin(c0 * 10) * 3;
        ctx.beginPath(); ctx.moveTo(x, 44 + b); ctx.lineTo(x - 11, 60 + b); ctx.lineTo(x + 11, 60 + b); ctx.closePath();
        ctx.strokeStyle = K.OUT; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#F5C842'; ctx.fill();
        K.words(ctx, metres(t.y), x, 76 + b, 20, '#F5C842');
      }
      fx.draw(ctx);
      ctx.restore();
      if (g.state !== 'title') chips();
    }

    function drawTurd(t, x, y) {
      const s = g.lv.turd.size, down = g.state === 'landed', v = Math.hypot(t.vx, t.vy);
      const mood = down ? (g.shots[g.shots.length - 1] >= g.lv.target ? 'glee' : 'dizzy') : t.ground ? 'strain' : t.vy > 0 ? 'wow' : 'scared';
      const q = still ? 0 : t.sq * 0.4 * Math.cos((1 - t.sq) * 9), long = t.ground || still ? 0 : Math.min(0.14, v * 0.005);
      K.at(ctx, x, y - (t.ground ? s * ppm * 0.18 : 0), s * ppm * 1.75, c => turd(c, g.li, { mood }), { rot: t.rot, sx: 1 + q + long, sy: 1 - q - long, bold: 1.2 });
    }

    // Moe's feet stay on the planks; his throwing hand goes wherever the turd is
    function drawMoe(t) {
      const u = ppm, size = u * 3.3, mx = sx(-0.85), my = sy(3.62), k = size / 200, c0 = g.clock;
      const box = (x, y) => [100 + (x - mx) / k, 186 + (y - my) / k];
      const o = { t: c0, mood: 'happy', look: [0.5, 0], shut: still ? 0 : art.blink(c0, 1), pose: 'hold', hand: box(sx(HAND.x), sy(HAND.y)) };
      let hx = HAND.x, hy = HAND.y, hop = 0, rot = 0;
      const res = g.shots[g.shots.length - 1];
      if (g.state === 'aim' && g.aim) {
        const v = aimVel(g.aim), pull = v.power * 1.4, shake = v.power > 0.85 && !still ? K.rand() * 0.05 : 0;
        hx = HAND.x - Math.cos(v.ang) * pull + shake; hy = HAND.y - Math.sin(v.ang) * pull + shake;
        o.mood = v.power > 0.5 ? 'strain' : 'smile'; o.look = [Math.cos(v.ang), -Math.sin(v.ang) * 1.2]; o.shut = 0; rot = -v.power * 0.14;
      } else if (g.state === 'aim') {
        const b = still ? 0 : Math.abs(Math.sin(c0 * 3)) * 0.14;
        hy += b;
      } else if (g.swing) {
        // Follow through
        const p = Math.min(1, g.swing.t / 0.16), a = g.swing.ang, r = K.lerp(-g.swing.pull, 1.5, K.ease.out(p));
        hx = HAND.x - 0.2 + Math.cos(a) * r; hy = HAND.y + Math.sin(a) * r;
        o.mood = 'wow'; o.look = [Math.cos(a), -Math.sin(a)]; rot = 0.12 * p; o.shut = 0;
      } else if (g.state === 'fly') { o.pose = 'watch'; o.mood = 'wow'; o.look = [0.9, t.y > HAND.y ? -0.6 : 0.5]; } else if (g.state === 'landed') {
        o.pose = res < 15 ? 'shame' : 'cheer'; o.mood = 'glee';
        if (res >= 15 && !still) hop = Math.abs(Math.sin(c0 * 9)) * u * 0.5;
      }
      o.hand = box(sx(hx), sy(hy));
      const breathe = still ? 0 : Math.sin(c0 * 3) * 0.015;
      K.at(ctx, mx, my - hop, size, c => moe(c, o), { foot: true, rot, sx: 1 + breathe, sy: 1 - breathe, bold: 1.1 });
      if (g.state === 'aim') drawTurdInHand(sx(hx), sy(hy) - g.lv.turd.size * u * 0.52);
    }
    function drawTurdInHand(x, y) {
      const p = g.aim ? aimVel(g.aim).power : 0;
      K.at(ctx, x, y, g.lv.turd.size * ppm * 1.75, c => turd(c, g.li, { mood: p > 0.8 ? 'scared' : p > 0.15 ? 'wow' : 'happy', shut: still || p ? 0 : art.blink(g.clock, 2) }), { bold: 1.2, sx: 1 + p * 0.08, sy: 1 - p * 0.08 });
    }

    function drawAim() {
      const v = aimVel(g.aim), u = ppm;
      if (v.power < 0.05) return;
      let px = HAND.x, py = HAND.y, vx = v.vx, vy = v.vy;
      const run = still ? 0 : (g.clock * 3) % 1;
      for (let i = 1; i <= 15; i++) {
        for (let k = 0; k < 4; k++) { vy -= G * 0.012; px += vx * 0.012; py += vy * 0.012; }
        if (py < 0) break;
        const r = Math.max(1.5, u * (0.17 - i * 0.007)) * (1 + 0.25 * Math.sin((i / 3 - run) * TAU));
        ctx.globalAlpha = Math.min(1, 1.25 - i * 0.07);
        art.oval(ctx, sx(px), sy(py), r, r, '#FFE98A'); ctx.strokeStyle = K.OUT; ctx.lineWidth = Math.max(1.5, u * 0.06); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Power gauge, green to red
      const w = u * 3.4, h = u * 0.56, x = sx(-0.6) - w / 2, y = sy(8.1);
      art.box(ctx, x, y, w, h, h / 2, '#1A1208', Math.max(2, u * 0.1));
      ctx.save(); art.box(ctx, x + 2, y + 2, (w - 4) * v.power, h - 4, h / 2); ctx.clip();
      const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#7BD88F'); gr.addColorStop(0.55, '#F5C842'); gr.addColorStop(1, '#F0483E');
      ctx.fillStyle = gr; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x, y + h * 0.18, w, h * 0.2);
      ctx.restore();
      const j = v.power > 0.95 && !still ? K.rand() * 2 : 0;
      K.words(ctx, Math.round(v.power * 100) + '%', x + w / 2 + j, y - u * 0.42 + j, u * 0.95, v.power > 0.95 ? '#FF6B5E' : '#F5C842');
    }

    function drawFlag(x, gy) {
      const u = ppm;
      if (x < -u * 4 || x > W + u * 2) return;
      const top = gy - u * 4.4, t = still ? 0 : g.clock * 4;
      art.box(ctx, x - u * 0.09, top, u * 0.18, u * 4.4, 2, ['#F4F9FC', '#A9BBC8'], 2.5);
      art.oval(ctx, x, top, u * 0.2, u * 0.2, K.TONES.gold); ctx.strokeStyle = K.OUT; ctx.lineWidth = 2.5; ctx.stroke();
      const w = u * 3, h = u * 1.5, wave = p => Math.sin(p * 5 - t) * u * 0.14 * p;
      ctx.beginPath(); ctx.moveTo(x + u * 0.09, top + u * 0.2);
      for (let i = 1; i <= 10; i++) ctx.lineTo(x + u * 0.09 + w * i / 10, top + u * 0.2 + wave(i / 10));
      for (let i = 10; i >= 0; i--) ctx.lineTo(x + u * 0.09 + w * i / 10, top + u * 0.2 + h + wave(i / 10));
      ctx.closePath();
      ctx.fillStyle = art.shade(ctx, g.paid ? ['#FFE98A', '#E3A200'] : ['#7BD88F', '#2E9A55'], top, top + h); ctx.fill();
      ctx.strokeStyle = K.OUT; ctx.lineWidth = Math.max(2, u * 0.1); ctx.lineJoin = 'round'; ctx.stroke();
      K.words(ctx, 'BONUS', x + w * 0.52, top + u * 0.72 + wave(0.5), u * 0.8, '#fff');
      K.words(ctx, g.lv.target + 'm', x + w * 0.52, top + u * 1.36 + wave(0.5), u * 0.56, '#FFF3C4');
      [[-0.7, 0], [-0.15, 0.02], [0.45, 0], [-0.42, 0.42], [0.18, 0.44], [-0.12, 0.84]].forEach(([dx, dy]) => K.stamp(ctx, layers.coin, x + dx * u, gy - u * (0.4 + dy), u * 0.86));
    }

    function drawWee(o) {
      const u = ppm, x0 = sx(o.x), x1 = sx(o.x + o.w), top = sy(o.h), gy = sy(0), cx = (x0 + x1) / 2;
      if (x1 < -u * 2 || x0 > W + u * 2) return;
      const grd = ctx.createLinearGradient(0, top, 0, gy);
      grd.addColorStop(0, 'rgba(255,225,77,0.42)'); grd.addColorStop(1, 'rgba(255,225,77,0.16)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(x0 + u * 0.8, top); ctx.lineTo(x1 - u * 0.8, top); ctx.lineTo(x1, gy); ctx.lineTo(x0, gy); ctx.fill();
      const n = Math.round(o.w * 4);
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const fx0 = o.x + ((i * 0.618) % 1) * o.w, fy = o.h - ((g.clock * 9 + i * 1.37) % o.h), x = sx(fx0), y = sy(fy);
        ctx.strokeStyle = i % 3 ? '#FFE14D' : '#FFF6B8'; ctx.lineWidth = u * 0.1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + u * 0.42); ctx.stroke();
      }
      // A puddle
      art.oval(ctx, cx, gy + u * 0.12, o.w * u * 0.48, u * 0.17, '#F2CE3A'); ctx.strokeStyle = K.OUT; ctx.lineWidth = u * 0.07; ctx.stroke();
      if (!still) for (let i = 0; i < 3; i++) { const p = (g.clock * 1.6 + i / 3) % 1; ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#FFF6B8'; ctx.lineWidth = u * 0.05; ctx.beginPath(); ctx.ellipse(cx + (i - 1) * o.w * u * 0.25, gy + u * 0.12, p * u * 0.7, p * u * 0.15, 0, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
      const bob = still ? 0 : Math.sin(g.clock * 2 + o.x) * u * 0.15;
      K.at(ctx, cx, top - u * 0.7 + bob, o.w * u * 0.98, c => weeCloud(c, { flap: still ? 0 : Math.sin(g.clock * 7 + o.x) }));
    }

    function drawDryer(o) {
      const u = ppm, x0 = sx(o.x), x1 = sx(o.x + o.w), top = sy(o.h), gy = sy(0), cx = (x0 + x1) / 2;
      if (x1 < -u * 2 || x0 > W + u * 2) return;
      const grd = ctx.createLinearGradient(0, gy, 0, top);
      grd.addColorStop(0, 'rgba(235,250,255,0.6)'); grd.addColorStop(1, 'rgba(235,250,255,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(cx - u * 0.6, gy - u * 2); ctx.lineTo(x0, top); ctx.lineTo(x1, top); ctx.lineTo(cx + u * 0.6, gy - u * 2); ctx.fill();
      ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const p = ((still ? 0.4 : g.clock * 0.8) + i * 0.111) % 1, y = K.lerp(gy - u * 2, top, p), sp = K.lerp(0.5, o.w * 0.46, p) * u, x = cx + (((i * 0.618) % 1) * 2 - 1) * sp;
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * Math.sin(p * Math.PI)})`; ctx.lineWidth = u * 0.12;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - u * 0.3, y - u * 0.5, x, y - u); ctx.quadraticCurveTo(x + u * 0.3, y - u * 1.5, x, y - u * 2); ctx.stroke();
      }
      const p = still ? 0 : Math.sin(g.clock * 16);
      K.at(ctx, cx, gy + u * 0.1, u * 2.9, c => dryer(c, { puff: p, shut: art.blink(g.clock, o.x) }), { foot: true, sx: 1 + p * 0.012, sy: 1 - p * 0.012 });
    }

    // Wind and which turd you're on, in the top corners
    function chips() {
      const w = Math.abs(g.wind), strong = w > g.lv.wind * 0.6;
      art.box(ctx, 10, 10, 104, 30, 10, 'rgba(26,18,8,0.72)');
      const label = `${Math.min(g.shot + 1, SHOTS)}/${SHOTS} ${g.lv.turd.name.toUpperCase()}`;
      ctx.font = "17px 'Bebas Neue', sans-serif";
      const lw = ctx.measureText(label).width + 20;
      art.box(ctx, W - lw - 10, 10, lw, 30, 10, 'rgba(26,18,8,0.72)');
      ctx.fillStyle = '#F5EAD6'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right'; ctx.fillText(label, W - 20, 26);
      ctx.textAlign = 'left'; ctx.fillText('WIND', 19, 26);
      ctx.fillStyle = strong ? '#FF9440' : '#F5C842'; ctx.textAlign = 'right'; ctx.fillText(w.toFixed(1), 106, 26);
      // The arrow grows with the wind
      const l = w < 0.05 ? 0 : 7 + 9 * w / g.lv.wind, x = 66, d = Math.sign(g.wind) || 1;
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      if (l) { ctx.moveTo(x - d * l * 0.7, 25); ctx.lineTo(x + d * l * 0.7, 25); ctx.moveTo(x + d * (l * 0.7 - 5), 20); ctx.lineTo(x + d * l * 0.7, 25); ctx.lineTo(x + d * (l * 0.7 - 5), 30); } else { ctx.moveTo(x, 25); ctx.lineTo(x, 25); }
      ctx.stroke();
    }

    function renderHud() {
      const d = g.state === 'fly' || g.state === 'landed' ? Math.max(0, g.turd.x - HAND.x) : g.best;
      const dist = metres(d);
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      const left = Math.max(0, SHOTS - g.shot - (g.state === 'fly' ? 1 : 0));
      if (hud.state !== g.state) el.wrap.dataset.state = hud.state = g.state;
      if (hud.dist !== dist) el.dist.textContent = hud.dist = dist;
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
      if (hud.left !== left) { hud.left = left; [...el.turds.children].forEach((p, i) => p.classList.toggle('used', i >= left)); }
    }

    // ── LOOP ──
    function tick(now) {
      frame = null;
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      const run = fx.step(dt);
      wfx.step(run);
      update(run);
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
    function levelRows() {
      const b = bests();
      return LEVELS.map((lv, i) => {
        const open = unlocked(i), best = b[i] || 0;
        const sub = open ? `${lv.turd.name}<br>bonus at ${lv.target}m` : `Fling ${LEVELS[i - 1].target}m on level ${i} to unlock`;
        return `<button type="button" class="fb-lvl" data-lvl="${i}" ${open ? '' : 'disabled'}>
          <div class="fb-num gik-num">${i + 1}</div>
          ${K.pic(c => turd(c, i, {}), 38, {}, 'fb-turd' + i)}
          <div class="fb-lvl-text"><b>${lv.name}</b><span>${sub}</span></div>
          <div class="fb-lvl-best" style="color:${best >= lv.target ? '#4caf6e' : '#a08060'}">${best ? metres(best) : ''}</div>
          ${open ? `<div class="fb-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="fb-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
        </button>`;
      }).join('');
    }

    function titleScreen() {
      g.state = 'title';
      el.msg.hidden = true;
      K.ui.show(el.screen, `
        <div class="fb-hero" data-hero></div>
        <div class="fb-title gik-title">Fling Bonus</div>
        <div class="fb-sub">Fling a turd for the corner office</div>
        <div class="fb-box">
          <div class="fb-lbl" style="margin-bottom:4px">Levels · best fling</div>
          ${levelRows()}
          <div class="fb-soon">Coming soon: ${SOON.join(', ')}</div>
        </div>
        <div class="fb-box">
          <div class="fb-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="fb-instr-text" style="margin:0">Pull back anywhere on the screen and let go. Three turds a round, your longest counts.
          Hit the green flag to get your bonus and unlock the next level.</div>
        </div>`);
      // Moe tossing one up and down
      K.ui.hero(el.screen.querySelector('[data-hero]'), 136, (c, t) => {
        const p = (t * 1.1) % 1, y = 118 - Math.sin(p * Math.PI) * 74, dip = Math.sin(p * Math.PI) < 0.25 ? 8 : 0;
        c.save(); c.translate(-18, 0);
        moe(c, { t, mood: 'happy', look: [0.8, (y - 90) / 60], shut: art.blink(t), hand: [172, 130 + dip] });
        K.at(c, 176, y - 14, 62, x => turd(x, 0, { mood: p < 0.5 ? 'wow' : 'glee' }), { rot: Math.sin(p * TAU) * 0.3, bold: 1.3 });
        c.restore();
      });
      el.screen.querySelectorAll('[data-lvl]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lvl); });
    }

    function roundOver() {
      g.state = 'over';
      el.wrap.dataset.state = hud.state = g.state;
      el.msg.hidden = true;
      const b = bests();
      const prev = b[g.li] || 0;
      const record = g.best > prev;
      if (record) { b[g.li] = Math.round(g.best * 10) / 10; save(BEST_KEY, b); }
      const bonus = g.best >= g.lv.target;
      const next = LEVELS[g.li + 1];
      const newUnlock = next && bonus && prev < g.lv.target && !preview;
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      const goNext = next && unlocked(g.li + 1);
      sound.play(bonus ? 'win' : 'lose');
      K.ui.show(el.screen, `
        <div class="fb-hero" data-hero></div>
        <div class="fb-title gik-title ${bonus ? '' : 'amber'}">${bonus ? 'Bonus paid!' : 'No bonus'}</div>
        <div class="fb-sub">Level ${g.li + 1}: ${g.lv.name}</div>
        <div class="fb-box">
          <div class="fb-grid">
            <div><div class="fb-lbl">Longest fling</div><div class="fb-val gold">${metres(g.best)}</div></div>
            <div><div class="fb-lbl">Bonus at</div><div class="fb-val" style="color:#4caf6e">${g.lv.target}m</div></div>
            <div><div class="fb-lbl">Paid to play</div><div class="fb-val green">${paid}</div></div>
            <div><div class="fb-lbl">New record?</div><div class="fb-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + metres(prev)}</div></div>
          </div>
          <div class="fb-note">${g.shots.map(metres).join(' · ')}${newUnlock ? `<br><b style="color:#4caf6e">Level ${g.li + 2} unlocked: ${next.name}</b>` : ''}</div>
        </div>
        ${goNext ? `<button type="button" class="fb-btn gik-chunk" data-next>${K.ui.icon('play')} Level ${g.li + 2}: ${next.name}</button>` : ''}
        <button type="button" class="fb-btn ${goNext ? 'ghost' : 'gik-chunk'}" data-go>${K.ui.icon('again')} Fling again</button>
        <button type="button" class="fb-link" data-levels>${K.ui.icon('levels')}All levels</button>
        <button type="button" class="fb-link" data-exit>${K.ui.icon('back')}Back to the bog timer</button>`);
      const pose = bonus ? { pose: 'cheer', mood: 'glee' } : g.best < 15 ? { pose: 'shame' } : { mood: 'sad' };
      K.ui.hero(el.screen.querySelector('[data-hero]'), 136, (c, t) => {
        const hop = bonus ? Math.abs(Math.sin(t * 6)) * 14 : 0;
        if (bonus) for (let i = 0; i < 5; i++) { const p = (t * 0.7 + i * 0.2) % 1; K.at(c, 100 + Math.sin(i * 2.4) * 96, -10 + p * 200, 34, art.coin, { bold: 1.5, sx: Math.cos(t * 6 + i), alpha: Math.min(1, 4 - p * 4) }); }
        c.save(); c.translate(0, -hop); moe(c, Object.assign({ t, look: [0, 0.6], shut: art.blink(t), hand: [140, 162] }, pose)); c.restore();
      });
      if (bonus) K.ui.party(el.wrap);
      if (goNext) el.screen.querySelector('[data-next]').onclick = () => startLevel(g.li + 1);
      el.screen.querySelector('[data-go]').onclick = () => startLevel(g.li);
      el.screen.querySelector('[data-levels]').onclick = titleScreen;
      el.screen.querySelector('[data-exit]').onclick = () => opts.onExit && opts.onExit();
    }

    // ── INPUT ──
    function point(e) {
      const r = el.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function onDown(e) {
      if (g.state !== 'aim') return;
      sound.init();
      const p = point(e);
      g.aim = { x0: p.x, y0: p.y, x: p.x, y: p.y, id: e.pointerId };
      try { el.stage.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    }
    function onMove(e) {
      if (!g.aim || e.pointerId !== g.aim.id) return;
      const p = point(e);
      g.aim.x = p.x; g.aim.y = p.y;
      // Ticks up as you pull, like winding a spring
      const notch = Math.floor(aimVel(g.aim).power * 10);
      if (notch > g.notch) sound.climb('tap', notch, { vol: 0.9 });
      g.notch = notch;
      e.preventDefault();
    }
    function onUp(e) {
      if (!g.aim || e.pointerId !== g.aim.id) return;
      if (e.type === 'pointercancel') { g.aim = null; return; }
      fling();
    }
    function onKey(e) {
      if (e.key === 'Escape' && opts.onExit) opts.onExit();
    }
    // Phone locked or app switched mid-run: stop, then wait for a tap so nobody comes back to a lost life
    function onVisible() {
      if (!(g.state !== 'over' && g.state !== 'title')) return;
      if (document.visibilityState === 'hidden') { if (frame) cancelAnimationFrame(frame); frame = null; return; }
      if (window.GIPause) window.GIPause(root, () => { if (alive) startLoop(); }); else startLoop();
    }

    el.stage.addEventListener('pointerdown', onDown);
    el.stage.addEventListener('pointermove', onMove);
    el.stage.addEventListener('pointerup', onUp);
    el.stage.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    K.ui.mute(el.mute);
    nextShot();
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
      _test: {
        g, cam, start: startLevel, roundOver,
        // Pull back: power 0 to 1, angle in radians
        pull(power, ang) { const d = Math.min(W, H) * 0.38 * power, x = W * 0.6, y = H * 0.6; g.aim = { x0: x, y0: y, x: x - Math.cos(ang) * d, y: y + Math.sin(ang) * d, id: -1 }; },
        fling,
      },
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

  window.FlingBonus = { mount };
})();
