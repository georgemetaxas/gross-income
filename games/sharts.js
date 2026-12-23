// ══ SHARTS ══
// Pub darts, bog edition. The dartboard hangs inside a toilet seat on the
// bathroom wall. Drag to aim, let go to throw. Your hand wobbles, it gets
// worse the longer you hold, and on some levels a draught (you know the one)
// pushes the dart sideways.
// Loaded only when someone opens it. Art, sound and effects come from games/kit.js.
//
// window.Sharts.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 2; // the kit version this game was written for
  let K;

  // Everything runs in a world 300 wide, scaled to fit the screen. Its height
  // follows the screen's shape (450 to 640) and is set when a level starts.
  const W = 300;
  let H = 450, BY = 180;
  const BX = 150, R = 96;            // board centre x and radius (outside of the double ring)
  const SEAT_IN = 1.18;              // black surround with the numbers, in board radii
  const SEAT_W = 1.34, SEAT_H = 1.46; // toilet seat oval around it
  const BOX = 1.58;                   // half the board picture's size, in board radii
  // Real dartboard rings, as a share of R
  const RING = { bull: 0.037, outer: 0.094, tIn: 0.582, tOut: 0.629, dIn: 0.953 };
  const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const DRIFT = 7;                   // world units a dart is pushed per unit of wind
  function setHeight(h) {
    H = h;
    BY = Math.round(Math.max(178, Math.min(H * 0.42, H - 250)));
  }
  // Add a level by adding a line.
  //   darts = darts you get, wobble = how far your hand drifts, wind = strongest draught,
  //   slide = how far the seat swings side to side (0 = still).
  //   score levels: stars = points needed for 1, 2, 3 stars (1 star passes).
  //   count levels: start = where you count down from, stars = most darts used for 3, 2, 1 stars.
  //   wall = tile colours, crowd = who's watching from the bar, tags = what's scratched on the wall.
  const LEVELS = [
    { name: 'First Drop', sub: '9 darts · score 150 to pass', mode: 'score', darts: 9, wobble: 7, wind: 0, slide: 0, stars: [150, 220, 300],
      wall: ['#5DA98A', '#4F987B', '#2C5F4C'], crowd: ['roll', 'corn', 'coffee'], tags: ['DAVE WOZ ERE', 'WASH YA HANDS'] },
    { name: 'Curry Shakes', sub: '9 darts · shakier hands', mode: 'score', darts: 9, wobble: 13, wind: 0, slide: 0, stars: [150, 220, 300],
      wall: ['#D08A45', '#BF7835', '#7C481B'], crowd: ['curry', 'chilli', 'roll'], tags: ['NEVER AGAIN', 'HOT HOT HOT'] },
    { name: 'Gale Force Guff', sub: '9 darts · mind the draught', mode: 'score', darts: 9, wobble: 8, wind: 3, slide: 0, stars: [150, 220, 300],
      wall: ['#5C9DBE', '#4C8AAB', '#28546D'], crowd: ['beans', 'broccoli', 'corn'], tags: ['LIGHT A MATCH', 'IT WOZ DAVE'] },
    { name: 'Wobbly Seat', sub: '9 darts · the seat swings', mode: 'score', darts: 9, wobble: 8, wind: 0, slide: 34, stars: [140, 210, 280],
      wall: ['#B07FBF', '#9C6CAC', '#5C3A69'], crowd: ['plunger', 'roll', 'taco'], tags: ['HOLD ON TIGHT', 'FIX THIS SEAT'] },
    { name: '301 Blowout', sub: 'Hit exactly 0 · 18 darts', mode: 'count', start: 301, darts: 18, wobble: 8, wind: 1.5, slide: 0, stars: [9, 12, 18],
      wall: ['#C4606A', '#AF4F5A', '#672832'], crowd: ['pizza', 'coffee', 'beans'], tags: ['I MISS U PAPER', 'DAVE AGAIN'] },
  ];
  const PROGRESS_KEY = 'gi.sharts.v1';

  // Where a dart landed, relative to the board centre → { pts, label, ring }
  function scoreAt(dx, dy) {
    const r = Math.hypot(dx, dy) / R;
    if (r <= RING.bull) return { pts: 50, label: 'BULLSHART!', ring: 'bull' };
    if (r <= RING.outer) return { pts: 25, label: 'Outer bull · 25', ring: 'outer' };
    if (r > 1) return { pts: 0, label: 'Missed · plop', ring: 'miss' };
    // Angle clockwise from straight up; 20 sits at the top, each number gets 18°
    const deg = (Math.atan2(dx, -dy) * 180 / Math.PI + 360 + 9) % 360;
    const n = ORDER[Math.floor(deg / 18)];
    if (r >= RING.tIn && r <= RING.tOut) return { pts: n * 3, label: 'Triple ' + n + ' · ' + n * 3, ring: 'triple' };
    if (r >= RING.dIn) return { pts: n * 2, label: 'Double ' + n + ' · ' + n * 2, ring: 'double' };
    return { pts: n, label: String(n), ring: 'single' };
  }

  const CSS = `
  .sh { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .sh-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .sh-stat { flex: 1; min-width: 0; }
  .sh-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; white-space: nowrap; }
  .sh-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; white-space: nowrap; }
  .sh-val .gik-i { margin: -5px 2px 0 -3px; }
  .sh-val.green { color: var(--green, #4caf6e); }
  .sh-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .sh-stage { flex: 1; min-height: 0; position: relative; display: flex; align-items: flex-start; justify-content: center; }
  .sh-stage canvas { display: block; touch-action: none; border-radius: 20px; }
  .sh-hint { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 2px; text-transform: uppercase;
    color: var(--muted, #a08060); text-align: center; padding: 8px 0 0; }
  .sh-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    overscroll-behavior: contain; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .sh-screen > :first-child { margin-top: auto; }
  .sh-screen > :last-child { margin-bottom: auto; }
  .sh-screen[hidden] { display: none; }
  .sh-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.35)); }
  .sh-title { font-family: 'Bebas Neue', sans-serif; font-size: min(64px, 15.9vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .sh-title.amber { color: #ff9440; }
  .sh-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .sh-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .sh-rings { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; }
  .sh-ring { display: flex; align-items: center; gap: 8px; }
  .sh-ring .gik-i { flex-shrink: 0; }
  .sh-ring b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .sh-ring span { font-family: 'DM Mono', monospace; font-size: 9.5px; color: var(--muted, #a08060); line-height: 1.3; display: block; }
  .sh-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .sh-grid .sh-val { font-size: min(32px, 7.6vw); }
  .sh-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .sh-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .sh-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .sh-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  @media (max-width: 359px) {
    .sh-hud { gap: 6px; padding: 8px 10px; }
    .sh-val { font-size: 21px; }
    .sh-lbl { letter-spacing: 1px; }
  }
  `;

  function injectCss() {
    if (document.getElementById('sh-style')) return;
    const s = document.createElement('style');
    s.id = 'sh-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── ART ──
  const CREAM = ['#FFF6DF', '#EAD6AE'], BROWN = ['#5E3A1A', '#38200C'], GREEN = ['#63CF85', '#2F8E50'], AMBER = ['#FF9E3D', '#D0600A'];
  // The dartboard inside a toilet seat, lid up behind it. Drawn into an s × s box, board radius r = s / 2 / BOX.
  // only = light up one ring and dim the rest, for the instructions.
  function drawBoard(x, s, o) {
    o = o || {};
    const { shade, box, oval } = K.art, c = s / 2, r = s / 2 / BOX, lw = r * (o.only ? 0.07 : 0.034), TAU = K.TAU;
    const sector = (r0, r1, a0, a1, fill) => {
      x.beginPath(); x.arc(c, c, r1 * r, a0, a1); x.arc(c, c, r0 * r, a1, a0, true); x.closePath();
      x.fillStyle = fill; x.fill();
    };
    const ell = (y, rx, ry, fill, w) => { x.beginPath(); x.ellipse(c, y, rx * r, ry * r, 0, 0, TAU); x.fillStyle = fill; x.fill(); if (w) { x.strokeStyle = K.OUT; x.lineWidth = w; x.stroke(); } };
    const sy = c + r * 0.05, top = sy - SEAT_H * r;
    // Lid, up against the wall
    ell(sy - r * 0.07, SEAT_W - 0.03, SEAT_H - 0.03, shade(x, ['#DCCBA6', '#A98F63'], top, sy), lw);
    // Hinges
    for (const d of [-1, 1]) box(x, c + d * r * 0.56 - r * 0.11, top - r * 0.03, r * 0.22, r * 0.13, r * 0.04, ['#FFE38A', '#C98A10'], 0);
    for (const d of [-1, 1]) { box(x, c + d * r * 0.56 - r * 0.11, top - r * 0.03, r * 0.22, r * 0.13, r * 0.04); x.strokeStyle = K.OUT; x.lineWidth = lw * 0.9; x.stroke(); }
    // Seat: a slightly long oval around the board, like the real thing
    ell(sy, SEAT_W, SEAT_H, shade(x, ['#FFFDF6', '#DCC9A2'], top, sy + SEAT_H * r), lw);
    x.beginPath(); x.ellipse(c, sy, (SEAT_W - 0.055) * r, (SEAT_H - 0.055) * r, 0, 0, TAU); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = lw * 0.8; x.stroke();
    if (!o.only) {
      x.save(); x.translate(c - r * 0.86, sy - r * 0.86); x.rotate(-0.86); oval(x, 0, 0, r * 0.26, r * 0.045, '#fff'); oval(x, r * 0.37, r * 0.02, r * 0.05, r * 0.04, '#fff'); x.restore();
      x.save(); x.globalAlpha = 0.16; x.beginPath(); x.ellipse(c, sy, (SEAT_W - 0.03) * r, (SEAT_H - 0.03) * r, 0, 0.3, 1.9); x.strokeStyle = '#6B4A1A'; x.lineWidth = lw * 1.6; x.stroke(); x.restore();
    }
    // Black surround with the numbers
    x.beginPath(); x.arc(c, c, SEAT_IN * r, 0, TAU); x.fillStyle = shade(x, ['#2C2016', '#120C06'], c - r, c + r); x.fill(); x.strokeStyle = K.OUT; x.lineWidth = lw; x.stroke();
    const dim = ring => o.only && o.only !== ring;
    for (let i = 0; i < 20; i++) {
      const a0 = (-90 - 9 + i * 18) * Math.PI / 180, a1 = a0 + Math.PI / 10, dark = i % 2 === 0;
      const flat = shade(x, dark ? BROWN : CREAM, c - r, c + r), thin = shade(x, dark ? AMBER : GREEN, c - r, c + r), off = dark ? '#4A3A28' : '#8C7E66', lit = '#FFD23F';
      sector(RING.outer, RING.tIn, a0, a1, o.only ? off : flat);
      sector(o.only ? RING.tIn - 0.04 : RING.tIn, o.only ? RING.tOut + 0.05 : RING.tOut, a0, a1, o.only ? (dim('triple') ? off : lit) : thin);
      sector(o.only ? RING.tOut + 0.05 : RING.tOut, RING.dIn, a0, a1, o.only ? off : flat);
      sector(o.only ? RING.dIn - 0.05 : RING.dIn, 1, a0, a1, o.only ? (dim('double') ? off : lit) : thin);
    }
    if (o.only) { oval(x, c, c, r * 0.24, r * 0.24, dim('outer') ? '#4A3A28' : '#FFD23F', 0); oval(x, c, c, r * 0.12, r * 0.12, dim('bull') ? '#2C2016' : '#FFD23F', 0); if (o.only === 'bull') oval(x, c, c, r * 0.2, r * 0.2, '#FFD23F'); return; }
    // Wires
    for (const [col, w, off] of [['rgba(0,0,0,0.35)', 0.016, 0.008], ['#E6DCC8', 0.009, 0]]) {
      x.save(); x.translate(off * r, off * r); x.strokeStyle = col; x.lineWidth = Math.max(0.5, r * w);
      for (const k of [RING.outer, RING.tIn, RING.tOut, RING.dIn, 1]) { x.beginPath(); x.arc(c, c, k * r, 0, TAU); x.stroke(); }
      for (let i = 0; i < 20; i++) {
        const a = (-90 - 9 + i * 18) * Math.PI / 180;
        x.beginPath(); x.moveTo(c + Math.cos(a) * RING.outer * r, c + Math.sin(a) * RING.outer * r);
        x.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); x.stroke();
      }
      x.restore();
    }
    oval(x, c, c, RING.outer * r, RING.outer * r, GREEN, 0); x.strokeStyle = K.OUT; x.lineWidth = r * 0.016; x.stroke();
    // The bullseye is a gold plughole
    oval(x, c, c, RING.bull * r * 1.05, RING.bull * r * 1.05, ['#FFF0A0', '#F0AE12'], 0); x.strokeStyle = K.OUT; x.lineWidth = r * 0.014; x.stroke();
    // Light catching the top of the board
    const gl = x.createRadialGradient(c - r * 0.35, c - r * 0.55, 0, c - r * 0.35, c - r * 0.55, r * 1.3);
    gl.addColorStop(0, 'rgba(255,255,255,0.2)'); gl.addColorStop(0.6, 'rgba(255,255,255,0.03)'); gl.addColorStop(1, 'rgba(0,0,0,0.18)');
    x.fillStyle = gl; x.beginPath(); x.arc(c, c, r, 0, TAU); x.fill();
    ORDER.forEach((n, i) => {
      const a = (-90 + i * 18) * Math.PI / 180;
      K.words(x, String(n), c + Math.cos(a) * r * 1.09, c + Math.sin(a) * r * 1.09 + r * 0.008, r * 0.145, '#FFF1CF', { lw: r * 0.02, line: '#120C06' });
    });
  }
  // The seat's got eyes. The board's its mouth.
  function seatEyes(c, x, y, o) { K.art.eyes(c, x, y, 25, 10.5, 11.5, Object.assign({ lw: 2.6, skin: '#EAD9B6' }, o)); }

  // A dart: steel point at 0,0, gold barrel, and a small worried poo for a flight. Hangs down and to the right.
  const TILT = -0.42;
  function dart(c, o) {
    o = o || {};
    const { box, line } = K.art;
    c.save(); c.rotate(TILT + (o.rot || 0));
    line(c, 'M0 0.4 L0 8', K.OUT, 3); line(c, 'M0 0.6 L0 8', '#E8F0F6', 1.3);
    box(c, -2.7, 6.4, 5.4, 9.4, 1.9, ['#FFE98A', '#D8920C'], 1.25);
    line(c, 'M-1.6 9.4 L1.6 9.4 M-1.6 11.6 L1.6 11.6', '#9A5F00', 0.7, 0.8);
    K.at(c, 0, 21.6, 17.5, x => K.art.poo(x, { mood: o.mood || 'happy', look: o.look, shut: o.shut }), { bold: 1.45 });
    c.restore();
  }
  // The same dart in the arcade's 200 box, for buttons and screens
  const dartPic = (c, o) => { c.save(); c.translate(52, 18); c.scale(5.6, 5.6); dart(c, o); c.restore(); };

  // Your hand, in a rubber glove (you've seen the state of this place), with the dart's barrel at 0,0.
  // open = 0 holding to 1 just let go
  const GLOVE = ['#FFE973', '#F0A81A'];
  function glove(c, open, o) {
    const { ink, shine, box, oval } = K.art, q = open || 0;
    const cap = (x, y, w, h, rot) => { c.save(); c.translate(x, y); c.rotate(rot); box(c, -w / 2, -h / 2, w, h, h / 2, GLOVE, 2.2); shine(c, w * 0.1, -h * 0.2, w * 0.22, h * 0.1, 0.65); c.restore(); };
    // Forearm, cuff and the back of the hand
    ink(c, 'M36 62 L66 36 L140 116 L104 146 Z', ['#F9D0A8', '#D9986A'], 36, 146, 2.4);
    ink(c, 'M2 34 Q0 14 22 8 Q44 4 56 20 L74 40 L40 70 L22 56 Q4 48 2 34 Z', GLOVE, 6, 70, 2.4);
    c.save(); c.translate(58, 56); c.rotate(-0.72); box(c, -27, -6.5, 54, 13, 6, ['#FFF3B0', '#F5BE34'], 2.3); c.restore();
    shine(c, 44, 24, 7, 2.6, 0.7, 0.9);
    // Three fingers tucked round the far side
    cap(-1 - q * 6, 40 + q * 2, 26, 12, 0.5 + q * 0.2); cap(-8 - q * 8, 30, 27, 12.5, 0.32); cap(-11 - q * 9, 18 - q * 5, 27, 12.5, 0.12 - q * 0.1);
    if (!q) { c.save(); c.scale(2.05, 2.05); c.rotate(0.06); c.translate(-4.6, -10.4); dart(c, o); c.restore(); }
    else oval(c, 12, 26, 17, 15, ['#FFDF5C', '#EDA51C'], 0);
    // Finger and thumb on the barrel
    cap(-13 - q * 8, 4 - q * 13, 28, 13, -0.22 + q * 0.35);
    cap(17 + q * 7, 2 - q * 7, 30, 14, 0.62 - q * 1.3);
  }
  const put = (c, x, y, k, draw, rot) => { c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(k, k); draw(c); c.restore(); };
  // Pictures for the instructions
  function demo(c, { k }) {
    const { line, frame, star } = K.art, [a, b, grout] = LEVELS[0].wall;
    frame(c, () => {
      K.tiles(c, 200, 200, 42, a, b, grout);
      if (k === 0) {
        K.at(c, 58, 64, 190, x => drawBoard(x, 200, {}));
        const d = 'M106 46 L164 46 M119 33 L105 46 L119 59 M151 33 L165 46 L151 59';
        line(c, d, K.OUT, 19); line(c, d, '#FFE25A', 8);
        put(c, 112, 92, 0.8, x => glove(x, 0, { mood: 'happy', look: [-0.8, -0.6] }));
      } else if (k === 1) {
        K.at(c, 100, 100, 236, x => drawBoard(x, 200, {}));
        for (const [x, y, z] of [[62, 62, 34], [142, 66, 28], [56, 126, 26]]) K.at(c, x, y, z, star, { bold: 1.5 });
        put(c, 100, 100, 3.1, x => dart(x, { mood: 'glee' }));
      } else {
        for (const [x, y] of [[36, 52], [34, 98], [44, 144], [146, 36], [160, 76]]) { const d = `M${x} ${y} l9 9 l-9 9 l9 9 l-9 9`; line(c, d, K.OUT, 15); line(c, d, '#FFFFFF', 6); }
        put(c, 88, 66, 0.92, x => glove(x, 0, { mood: 'scared' }));
      }
    });
  }
  // Each night at the dunny: same board, different trouble
  function nightPic(c, { i }) {
    const { line, frame, curry, chilli } = K.art, [a, b, grout] = LEVELS[i].wall;
    frame(c, () => {
      K.tiles(c, 200, 200, 42, a, b, grout);
      const swing = i === 3 ? 0.3 : 0;
      if (swing) for (const s of [-1, 1]) for (const r of [84, 98]) { c.beginPath(); c.arc(100, 96, r, s < 0 ? Math.PI - 0.5 : -0.5, s < 0 ? Math.PI + 0.5 : 0.5); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 6; c.stroke(); }
      K.at(c, 100, 98, 176, x => drawBoard(x, 200, {}), { rot: swing });
      if (i === 0) put(c, 100, 98, 2.6, x => dart(x, { mood: 'glee' }));
      if (i === 1) { K.at(c, 134, 148, 96, x => curry(x, { plain: true }), { bold: 1.4 }); K.at(c, 56, 150, 80, x => chilli(x, { plain: true }), { bold: 1.4 }); }
      if (i === 2) for (const d of ['M4 66 L120 66 Q150 66 150 46 Q150 30 132 32', 'M4 102 L150 102 Q184 102 184 78 Q184 60 164 64', 'M4 138 L106 138 Q134 138 134 158 Q134 172 118 170']) { line(c, d, K.OUT, 19); line(c, d, '#FFFFFF', 9); }
      if (i === 4) K.words(c, '301', 100, 104, 104, '#FFE25A', { lw: 22 });
    }, 10);
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, pick, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="sh">
        <div class="sh-hud">
          <div class="sh-stat"><div class="sh-lbl" data-score-lbl>Score</div><div class="sh-val" data-score>0</div></div>
          <div class="sh-stat"><div class="sh-lbl">Darts</div><div class="sh-val">${K.pic(dartPic, 26, {}, 'sh-dart')}<span data-darts></span></div></div>
          <div class="sh-stat"><div class="sh-lbl">Paid to play</div><div class="sh-val green" data-paid>$0.00</div></div>
          <button type="button" class="sh-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="sh-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="sh-hint">Drag to aim · let go to throw</div>
        <div class="sh-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      stage: $('.sh-stage'), canvas: $('canvas'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      score: $('[data-score]'), scoreLbl: $('[data-score-lbl]'), darts: $('[data-darts]'), paid: $('[data-paid]'),
    };
    sound.prime(['toot', 'squeaker', 'whoosh', 'thunk', 'ding', 'clonk', 'clack', 'plop', 'pop', 'squeak', 'nope', 'slidedown', 'ripper', 'boom', 'win', 'lose', 'start', 'sparkle', 'thud']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d');
    const fx = K.fx(12); // works in world units

    let scale = 1, dpr = 1, bg = null, board = null;
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], score: 0, left: 0, used: 0, playSecs: 0, clock: 0,
      aim: { x: BX, y: BY }, hold: 0, holding: false, ph: [0, 0, 0, 0], wind: 0, slide: 0,
      flight: null, stuck: [], round: 0, roundStart: 0, pause: 0, pauseFn: null,
      marks: [], hit: null, falls: [], cracks: [], toss: 9, mood: '', moodT: 0, gust: 0,
    };
    let frame = null, last = 0, alive = true, hud = {};

    // ── LAYOUT ──
    function layout() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      scale = Math.min(r.width / W, r.height / H);
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      const cw = Math.floor(W * scale), ch = Math.floor(H * scale); // never bigger than what's drawn, or the last row smears
      el.canvas.width = cw * dpr; el.canvas.height = ch * dpr;
      el.canvas.style.width = cw + 'px'; el.canvas.style.height = ch + 'px';
      const k = scale * dpr;
      board = document.createElement('canvas');
      board.width = board.height = Math.round(2 * R * BOX * k);
      drawBoard(board.getContext('2d'), board.width);
      paintWall(k);
      draw();
    }
    // The gents, drawn once: tiles, a lamp over the board, things scratched on the wall, and the bar
    const BAR = 40; // how high the bar stands
    function paintWall(k) {
      bg = document.createElement('canvas');
      bg.width = W * k; bg.height = H * k;
      const b = bg.getContext('2d'), L = g.L, top = H - BAR;
      b.scale(k, k);
      K.tiles(b, W, H, 25, L.wall[0], L.wall[1], L.wall[2]);
      // A few tiles have seen better days
      b.strokeStyle = L.wall[2]; b.lineWidth = 0.9; b.lineCap = 'round';
      for (const [x, y] of [[12, 62], [262, 88], [34, 372], [280, 330]]) if (y < top) { b.beginPath(); b.moveTo(x, y); b.lineTo(x + 7, y + 6); b.lineTo(x + 5, y + 12); b.moveTo(x + 7, y + 6); b.lineTo(x + 13, y + 7); b.stroke(); }
      const pool = b.createRadialGradient(BX, BY - 30, 30, BX, BY, 250);
      pool.addColorStop(0, 'rgba(255,240,190,0.42)'); pool.addColorStop(0.5, 'rgba(255,240,190,0.08)'); pool.addColorStop(1, 'rgba(20,8,0,0.5)');
      b.fillStyle = pool; b.fillRect(0, 0, W, H);
      const scrawl = (text, x, y, rot, size) => { b.save(); b.translate(x, y); b.rotate(rot); b.globalAlpha = 0.62; b.fillStyle = '#2A1408'; b.font = `${size}px 'Bebas Neue', sans-serif`; b.textAlign = 'center'; b.fillText(text, 0, 0); b.restore(); };
      const low = Math.min(BY + 150, top - 78);
      if (L.wind) scrawl(L.tags[0], 38, BY - 92, -0.3, 11); // the draught needs the corner
      else scrawl(L.tags[0], 46, Math.max(42, BY - 128), -0.2, 13);
      scrawl(L.tags[1], 254, low + 6, -0.14, 13);
      // The bar
      b.fillStyle = 'rgba(0,0,0,0.25)'; b.fillRect(0, top - 5, W, 6);
      b.fillStyle = art.shade(b, ['#8A5328', '#4C2A10'], top, H); b.fillRect(0, top, W, BAR);
      b.strokeStyle = 'rgba(40,18,4,0.35)'; b.lineWidth = 1;
      for (let y = top + 15, i = 0; y < H; y += 6, i++) { b.beginPath(); b.moveTo(0, y); b.bezierCurveTo(W * 0.3, y - 3 + i % 3 * 3, W * 0.6, y + 4 - i % 2 * 5, W, y); b.stroke(); }
      b.fillStyle = art.shade(b, ['#D9975A', '#A4662E'], top, top + 10); b.fillRect(0, top, W, 10);
      b.fillStyle = 'rgba(255,255,255,0.35)'; b.fillRect(0, top + 1.4, W, 1.4);
      b.fillStyle = K.OUT; b.fillRect(0, top - 1.2, W, 2.2); b.fillRect(0, top + 9.4, W, 1.8);
      // Chalkboard for the round
      b.save(); b.translate(56, top - 30); b.rotate(-0.045);
      b.fillStyle = 'rgba(0,0,0,0.3)'; b.fillRect(-42, -26, 92, 60);
      art.box(b, -46, -32, 92, 62, 5, ['#C98A4B', '#8A5426'], 2.4);
      art.box(b, -40.5, -26.5, 81, 51, 3, ['#33483C', '#22332A'], 1.6);
      b.restore();
      K.vignette(b, W, H, 0.22);
    }

    // ── GAME ──
    const boardX = () => BX + g.slide;
    const newWind = () => g.L.wind ? Math.round((Math.random() * 2 - 1) * g.L.wind * 2) / 2 : 0;
    function newPhases() { g.ph = [0, 1, 2, 3].map(() => Math.random() * Math.PI * 2); }
    function blow() { g.gust = 0; if (g.wind) sound.play('whoosh', { vol: 0.12 + Math.abs(g.wind) * 0.1, rate: 0.7, delay: 0.1 }); }
    // How the room feels about it: glee, sad, wow
    function react(mood, secs) { g.mood = mood; g.moodT = secs; }

    function startLevel(i) {
      sound.init();
      const r = el.stage.getBoundingClientRect();
      if (r.width && r.height) setHeight(Math.round(Math.max(450, Math.min(640, W * r.height / r.width))));
      g.lv = i; g.L = LEVELS[i];
      g.score = 0; g.left = g.L.darts; g.used = 0; g.playSecs = 0; g.clock = 0;
      g.aim = { x: BX, y: BY }; g.hold = 0; g.holding = false; newPhases();
      g.wind = newWind(); g.slide = 0; g.flight = null; g.stuck = []; g.round = 0;
      g.pause = 0; g.pauseFn = null; g.marks = []; g.hit = null; g.falls = []; g.cracks = []; g.toss = 9; g.mood = ''; g.moodT = 0;
      g.roundStart = g.L.mode === 'count' ? g.L.start : 0;
      if (g.L.mode === 'count') g.score = g.L.start;
      el.scoreLbl.textContent = g.L.mode === 'count' ? 'Left' : 'Score';
      fx.clear(); hud = {};
      el.screen.hidden = true;
      g.state = 'play';
      layout();
      sound.play('start'); blow();
      flash(g.L.name);
      startLoop();
    }

    const flash = (text, tone, ms) => K.ui.flash(el.msg, text, tone, ms || 1200, (BY + 20) / H * 100 + '%');

    // The hand drift: two wobbles on each axis, so it never settles into a pattern.
    // Holding longer than a second and a half makes it worse.
    function wobble() {
      const t = g.clock, p = g.ph;
      const a = g.L.wobble * (1 + Math.max(0, g.hold - 1.5) * 0.7);
      return {
        x: a * (Math.sin(t * 1.9 + p[0]) * 0.7 + Math.sin(t * 3.7 + p[1]) * 0.3),
        y: a * (Math.cos(t * 1.6 + p[2]) * 0.7 + Math.sin(t * 3.1 + p[3]) * 0.3),
      };
    }
    const aimPoint = () => { const w = wobble(); return { x: g.aim.x + w.x, y: g.aim.y + w.y }; };
    // Where the glove is: it follows the aim, but only so far
    const handAt = () => { const a = aimPoint(); return { x: 226 + (a.x - BX) * 0.34, y: H - 62 + (a.y - BY) * 0.13 }; };

    function throwDart() {
      if (g.state !== 'play' || g.flight || g.pause > 0 || g.left <= 0) return;
      const a = aimPoint(), h = handAt();
      const jit = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2.6;
      g.flight = {
        x0: h.x - 9, y0: h.y - 20, x1: a.x + jit(), y1: a.y + jit(), drift: g.wind * DRIFT,
        t: 0, dur: still ? 0.12 : 0.3,
      };
      g.left--; g.used++;
      g.hold = 0; g.toss = 0;
      // Every throw is a quick little shart, never quite the same twice
      sound.play(pick(['toot', 'squeaker', 'toot']), { loose: 0.2, vol: 0.85 }); sound.play('whoosh', { vol: 0.45, rate: 1.3 });
      fx.burst('puff', h.x + 14, h.y + 22, 4, { speed: 5, size: 0.7, life: 0.5, grav: -2, drag: 3, col: '#D4F07A' });
    }

    function land(f) {
      const x = f.x1 + f.drift, y = f.y1, bx = boardX();
      const res = scoreAt(x - bx, y - BY);
      // Darts that land on the board ride along with it when it swings
      if (res.ring !== 'miss') g.stuck.push({ dx: x - bx, y, t: 0, good: res.pts >= 25 });
      const L = g.L;
      const gold = res.ring === 'bull' || res.ring === 'triple' || res.ring === 'outer' || res.ring === 'double';
      const say = (text, big) => fx.say(text, clamp(x, 58, W - 58), Math.max(44, y - 14), { size: big ? 1.8 : 1.5, life: big ? 1.25 : 0.95, rise: 1.6, col: res.ring === 'miss' ? '#FF9440' : gold ? '#F5C842' : '#FFF6DF' });
      const short = { triple: 'T', double: 'D' }[res.ring];
      g.marks.push(res.ring === 'miss' ? '–' : short ? short + res.pts / (short === 'T' ? 3 : 2) : String(res.pts));
      if (L.mode === 'count') {
        const next = g.score - res.pts;
        if (next < 0) {
          g.score = g.roundStart;
          sound.play('thunk'); sound.play('nope', { delay: 0.1 }); sound.play('slidedown', { delay: 0.2 }); buzz(80);
          flash('Bust! Back to ' + g.score, 'bad', 1400); react('sad', 1.4);
          say('-' + res.pts);
          return endRound(true);
        }
        g.score = next;
      } else g.score += res.pts;
      if (res.ring === 'miss') missed(x, y, bx);
      else {
        sound.play('thunk'); buzz(12);
        fx.burst('bit', x, y, 6, { speed: 7, size: 0.13, life: 0.45, cols: ['#5E3A1A', '#EAD6AE', '#8A5A2A'] });
        fx.ring(x, y, gold ? 2 : 1.3, '#FFF6DF', 0.3);
        const deg = (Math.atan2(x - bx, -(y - BY)) * 180 / Math.PI + 360 + 9) % 360;
        g.hit = { ring: res.ring, i: Math.floor(deg / 18), t: 0 };
      }
      if (res.ring !== 'bull') say(res.pts ? (res.ring === 'single' ? '+' + res.pts : res.label) : res.label, res.ring === 'triple');
      if (res.ring === 'bull') {
        sound.play('ripper', { delay: 0.06 }); sound.play('boom', { vol: 0.8 }); sound.play('sparkle', { delay: 0.2 });
        flash('Bullshart!', '', 1300); react('glee', 1.8); fx.kick(5); buzz([20, 40, 60]);
        fx.burst('conf', x, y, 40, { speed: 26, size: 0.26, life: 1.4, grav: 13, drag: 1, cols: K.PARTY });
        fx.burst('puff', x, y, 8, { speed: 10, size: 0.8, life: 0.7, grav: -2, drag: 2.5, col: '#D4F07A' });
      } else if (res.ring === 'triple') {
        for (let i = 0; i < 3; i++) sound.climb('ding', i * 2, { delay: 0.06 + i * 0.08 });
        fx.burst('star', x, y, 9, { speed: 14, size: 0.4, life: 0.85, col: '#F5C842' }); react('glee', 1.1);
      } else if (res.ring === 'double' || res.ring === 'outer') {
        for (let i = 0; i < 2; i++) sound.climb('ding', i * 2, { delay: 0.06 + i * 0.08 });
        fx.burst('star', x, y, 5, { speed: 11, size: 0.34, life: 0.7, col: '#8BE39D' }); react('glee', 0.9);
      }
      g.round += res.pts;
      if (L.mode === 'count' && g.score === 0) { flash('Bang on zero!', 'good', 1200); react('glee', 3); g.pause = still ? 0.4 : 0.9; g.pauseFn = () => finish(true); return; }
      if (g.stuck.length >= 3 || g.left <= 0 || g.used % 3 === 0) endRound(false);
    }
    // Off the seat, or into the tiles, and down behind the bar with a plop
    function missed(x, y, bx) {
      const seat = Math.hypot((x - bx) / SEAT_W, (y - BY - R * 0.05) / SEAT_H) <= R;
      sound.play(seat ? 'clonk' : 'clack'); buzz(30); react('sad', 1);
      if (!seat && y < H - BAR) g.cracks.push({ x, y, a: Math.random() * TAU });
      fx.burst('spark', x, y, 7, { speed: 12, size: 0.24, life: 0.3, col: '#FFE98A' });
      g.falls.push({ x, y, vx: (x < bx ? -1 : 1) * (24 + Math.random() * 30), vy: -95, rot: 0, spin: (Math.random() < 0.5 ? -1 : 1) * 9 });
    }

    function endRound(bust) {
      if (!bust && g.round === 180) {
        flash('One hundred and eighty!', '', 1600); sound.play('win'); react('glee', 2);
        for (const s of [0, W]) fx.burst('conf', s, H * 0.7, 40, { speed: 44, dir: s ? -2.1 : -1, arc: 0.9, size: 0.28, life: 2, grav: 18, drag: 1, cols: K.PARTY });
      }
      g.pause = still ? 0.6 : 0.95;
      g.pauseFn = () => {
        g.stuck.forEach((d, i) => { sound.play('pop', { delay: i * 0.07, rate: 1 + i * 0.12, vol: 0.6 }); if (!still) g.falls.push({ x: boardX() + d.dx, y: d.y, vx: 40 + i * 14, vy: -130 - i * 20, rot: 0, spin: 5, dry: true }); });
        g.stuck = []; g.round = 0; g.marks = []; g.cracks = [];
        g.roundStart = g.score;
        // A bust uses the rest of that round's darts, like the pub rule
        if (bust) { const r = g.used % 3 ? 3 - g.used % 3 : 0; g.used += r; g.left = Math.max(0, g.left - r); }
        if (g.left <= 0) return finish(g.L.mode === 'score' && g.score >= g.L.stars[0]);
        g.wind = newWind(); newPhases(); blow();
      };
    }

    function update(dt) {
      g.clock += dt;
      if (g.state !== 'play') return;
      g.playSecs += dt; g.toss += dt; g.gust += dt; g.moodT -= dt;
      if (g.holding) {
        if (g.hold <= 1.5 && g.hold + dt > 1.5 && !g.flight && g.pause <= 0) sound.play('squeak', { vol: 0.35 });
        g.hold += dt;
      }
      if (g.L.slide) g.slide = Math.sin(g.clock * 1.25) * g.L.slide;
      for (const d of g.stuck) d.t += dt;
      if (g.hit) { g.hit.t += dt; if (g.hit.t > 0.55) g.hit = null; }
      for (const f of g.falls) {
        f.vy += 620 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.spin * dt;
        if (f.y > H + 24) {
          f.gone = true;
          if (!f.dry) { sound.play('plop'); fx.burst('drop', clamp(f.x, 12, W - 12), H, 9, { col: '#8FD6FF', speed: 14, size: 0.24, life: 0.7, arc: 1.5 }); }
        }
      }
      g.falls = g.falls.filter(f => !f.gone);
      if (g.flight) {
        const f = g.flight;
        f.t += dt;
        if (!still) { const a = path(f, Math.min(1, f.t / f.dur)); fx.burst('puff', a.x + 5 * a.k, a.y + 13 * a.k, 1, { speed: 2, size: 0.34 * a.k, life: 0.45, grav: -1, drag: 3, col: '#D4F07A' }); }
        if (f.t >= f.dur) { g.flight = null; land(f); }
      } else if (g.pause > 0) {
        g.pause -= dt;
        if (g.pause <= 0) { const fn = g.pauseFn; g.pauseFn = null; fn && fn(); }
      }
    }
    // Up from the hand, shrinking as it goes, curving with the draught. p = 0 to 1
    function path(f, p) {
      const e = 1 - (1 - p) * (1 - p);
      return { x: f.x0 + (f.x1 - f.x0) * e + f.drift * p * p, y: f.y0 + (f.y1 - f.y0) * e - Math.sin(p * Math.PI) * 30, k: 1 + (1 - p) * 1.05 };
    }

    // ── DRAW ──
    // Lights up the bit of board that was just hit
    function drawHit() {
      const h = g.hit, a = 1 - h.t / 0.55, x = boardX(), r = R;
      ctx.save(); ctx.globalAlpha = a * 0.85; ctx.fillStyle = h.ring === 'single' ? '#FFF6DF' : '#FFE25A';
      ctx.beginPath();
      if (h.ring === 'bull' || h.ring === 'outer') ctx.arc(x, BY, r * (RING.outer + h.t * 0.1), 0, TAU);
      else {
        const [r0, r1] = { triple: [RING.tIn, RING.tOut], double: [RING.dIn, 1] }[h.ring] || [RING.outer, RING.dIn], a0 = (-99 + h.i * 18) * Math.PI / 180, a1 = a0 + Math.PI / 10, fat = h.ring === 'single' ? 0 : 0.02;
        if (h.ring === 'single') ctx.globalAlpha = a * 0.5;
        ctx.arc(x, BY, r * (r1 + fat), a0, a1); ctx.arc(x, BY, r * (r0 - fat), a1, a0, true); ctx.closePath();
      }
      ctx.fill(); ctx.restore();
    }
    // Whoever dropped it hovers in the corner it's coming from
    function drawDraught(t) {
      const w = g.wind, side = w > 0 ? 0 : 1, force = Math.abs(w) / 3, x = w ? (side ? W - 30 : 30) : 30, puff = still ? 0 : Math.sin(t * 6) * 0.03 * (w ? 1 : 0.4);
      const inn = still ? 1 : ease.back(clamp(g.gust / 0.4, 0, 1));
      if (w && !still) {
        // Streaks of it, faster the stronger it blows
        ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#DDF5A0';
        for (let i = 0; i < 7; i++) {
          const q = (t * (0.35 + force * 0.75) + i * 0.37) % 1, len = 18 + force * 34, y = 34 + i * ((H - 130) / 7) + Math.sin(i * 9) * 8, px = side ? W + 20 - q * (W + 80) : -20 + q * (W + 80), d = side ? 1 : -1;
          ctx.globalAlpha = Math.sin(q * Math.PI) * (0.3 + force * 0.4); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(px, y); ctx.bezierCurveTo(px + d * len * 0.35, y - 5, px + d * len * 0.65, y + 5, px + d * len, y); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(x, 32); ctx.scale(inn * (0.8 + force * 0.35 + puff), inn * (0.8 + force * 0.35 - puff)); if (side && w) ctx.scale(-1, 1);
      K.at(ctx, 0, 0, 46, c => {
        art.gas(c, { plain: true });
        art.eyes(c, 116, 84, 40, 15, 17, { look: [0.8, 0.4], lid: w ? 0.3 : 0.7, skin: '#A9D155' });
        if (w) { art.oval(c, 74, 118, 15, 11, 'rgba(255,140,120,0.55)'); art.oval(c, 150, 122, 13, 13, K.DARK, 6); } else art.mouth(c, 116, 116, 40, 14, 'flat');
      }, { bold: 1.3 });
      ctx.restore();
      K.words(ctx, w ? 'Draught ' + Math.abs(w) : 'No draught', w && side ? W - 62 : 62, 18, 13, w ? '#D4F07A' : '#FFF6DF', { align: w && side ? 'right' : 'left', lw: 3.4 });
    }
    function drawCrowd(t) {
      const f = g.flight, mood = g.moodT > 0 ? g.mood : '';
      g.L.crowd.forEach((id, i) => {
        const n = i * 1.3, hop = still ? 0 : mood === 'glee' ? Math.abs(Math.sin(t * 9 + n)) * 9 : Math.sin(t * 2.4 + n) * 0.6, a = f ? path(f, Math.min(1, f.t / f.dur)) : aimPoint(), x = 122 + i * 26;
        const look = [clamp((a.x - x) / 90, -1, 1), -0.9];
        art.oval(ctx, x, H - BAR + 5, 11, 2.4, 'rgba(0,0,0,0.3)');
        K.at(ctx, x, H - BAR + 5 - hop, 34, c => art[id](c, { mood: mood || (f ? 'wow' : ['smile', 'happy', 'cheeky'][i]), look, shut: art.blink(t, i + 1) }), { foot: true, bold: 1.25, sy: 1 + (still ? 0 : Math.sin(t * 2.4 + n) * 0.02), rot: mood === 'glee' && !still ? Math.sin(t * 9 + n) * 0.12 : 0 });
      });
    }
    function drawChalk() {
      ctx.save(); ctx.translate(56, H - BAR - 30); ctx.rotate(-0.045);
      ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(240,248,240,0.92)'; ctx.textAlign = 'left';
      ctx.font = "9.5px 'Bebas Neue', sans-serif";
      const busy = g.flight || g.pause > 0;
      ctx.fillText('ROUND ' + (busy ? Math.ceil(g.used / 3) : Math.floor(g.used / 3) + 1), -36, -19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#FFE25A'; ctx.font = "13px 'Bebas Neue', sans-serif"; ctx.fillText(g.round, 36, -18.5);
      ctx.fillStyle = 'rgba(240,248,240,0.25)'; ctx.fillRect(-36, -11.5, 72, 0.9);
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const m = g.marks[i], x = -24 + i * 24;
        ctx.fillStyle = m ? 'rgba(250,255,250,0.95)' : 'rgba(240,248,240,0.22)'; ctx.font = `${m && m.length > 2 ? 16 : 19}px 'Bebas Neue', sans-serif`;
        ctx.fillText(m || '·', x, 6);
      }
      ctx.restore();
    }

    function draw() {
      if (!bg) return;
      const k = scale * dpr, t = g.clock;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.drawImage(bg, 0, 0, W, H);
      ctx.save();
      fx.shove(ctx);
      for (const c of g.cracks) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.strokeStyle = 'rgba(30,14,4,0.75)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * 1.05, l = 5 + (i * 7) % 6; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5); ctx.lineTo(Math.cos(a + 0.35) * l, Math.sin(a + 0.35) * l); }
        ctx.stroke(); ctx.restore();
      }
      const bs = 2 * R * BOX, bx = boardX();
      // A swinging seat hangs on chains
      if (g.L.slide) for (const d of [-1, 1]) { const x0 = BX + d * R * 0.56, x1 = bx + d * R * 0.56, y1 = BY - R * 1.36; art.line(ctx, new Path2D(`M${x0} -4 L${x1} ${y1}`), K.OUT, 5); ctx.setLineDash([3.4, 2.6]); art.line(ctx, new Path2D(`M${x0} -4 L${x1} ${y1}`), '#D7DEE4', 2.4); ctx.setLineDash([]); }
      ctx.save(); ctx.globalAlpha = 0.28; art.oval(ctx, bx + 5, BY + 12, SEAT_W * R, SEAT_H * R, '#000'); ctx.restore();
      K.blit(ctx, board, bx - bs / 2, BY - bs / 2);
      if (g.state === 'title') { ctx.restore(); return; }
      if (g.hit) drawHit();
      const a = aimPoint(), f = g.flight, at = f ? path(f, Math.min(1, f.t / f.dur)) : null, eye = at || a, mood = g.moodT > 0 ? g.mood : '';
      const ouch = g.hit && g.hit.t < 0.14;
      seatEyes(ctx, bx, BY - R * 1.285, { look: [clamp((eye.x - bx) / 70, -1, 1), clamp((eye.y - BY + 120) / 110, -1, 1)], shut: ouch ? 1 : art.blink(t, 0), happy: mood === 'glee' && !ouch, pupil: f ? 0.32 : 0.5, lid: mood === 'sad' ? 0.42 : 0 });

      for (const d of g.stuck) {
        // Still shivering from the landing
        const wob = still ? 0 : Math.sin(d.t * 55) * 0.3 * Math.exp(-d.t * 8);
        ctx.save(); ctx.translate(bx + d.dx + 3, d.y + 4); ctx.globalAlpha = 0.25; art.line(ctx, 'M0 0 L7 16', '#000', 8, 1); ctx.restore();
        ctx.save(); ctx.translate(bx + d.dx, d.y); dart(ctx, { rot: wob, mood: d.good ? 'glee' : d.t < 0.8 ? 'dizzy' : 'smile', look: [-0.3, -0.5] }); ctx.restore();
      }
      if (g.L.wind) drawDraught(t);
      drawCrowd(t);
      drawChalk();

      // Aim ring, while no dart is in the air
      if (!f && g.pause <= 0 && g.left > 0) {
        const shaky = g.hold > 1.5, col = shaky ? '#FF8A2B' : '#FFD84D', pr = still ? 8 : 8 + Math.sin(t * 5) * 0.7;
        const cross = () => {
          ctx.beginPath(); ctx.arc(a.x, a.y, pr, 0, TAU);
          for (let i = 0; i < 4; i++) { const c = Math.cos(i * TAU / 4), s = Math.sin(i * TAU / 4); ctx.moveTo(a.x + c * (pr - 3.4), a.y + s * (pr - 3.4)); ctx.lineTo(a.x + c * (pr + 5.5), a.y + s * (pr + 5.5)); }
          ctx.stroke();
        };
        ctx.lineCap = 'round'; ctx.strokeStyle = K.OUT; ctx.lineWidth = 4.6; cross(); ctx.strokeStyle = col; ctx.lineWidth = 2; cross();
        art.oval(ctx, a.x, a.y, 1.7, 1.7, col, 0); ctx.strokeStyle = K.OUT; ctx.lineWidth = 0.9; ctx.stroke();
        // Where the draught will carry it
        if (g.wind) {
          const gx = a.x + g.wind * DRIFT;
          ctx.strokeStyle = K.OUT; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.arc(gx, a.y, 5, 0, TAU); ctx.stroke();
          ctx.setLineDash([2.6, 2.6]); ctx.lineCap = 'butt'; ctx.strokeStyle = '#C9F77E'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(gx, a.y, 5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      if (at) { ctx.save(); ctx.translate(at.x, at.y); ctx.scale(at.k, at.k); dart(ctx, { mood: 'scared', look: [0, -1] }); ctx.restore(); }
      for (const d of g.falls) { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot); ctx.translate(-5, -12); dart(ctx, { mood: d.dry ? 'smile' : 'dizzy' }); ctx.restore(); }
      drawHand(t);
      fx.draw(ctx);
      ctx.restore();
    }
    // Holds still-ish, flicks when you throw, then comes back up with the next dart
    function drawHand(t) {
      const h = handAt(), shaky = Math.max(0, g.hold - 1.5), s = g.toss;
      let x = h.x, y = h.y, open = 0, rot = 0;
      if (shaky && !still) { x += Math.sin(t * 60) * Math.min(1.6, shaky); y += Math.cos(t * 47) * Math.min(1.4, shaky); }
      if (g.holding && s > 0.5) y += Math.min(1, g.hold * 5) * 7; // wind up
      if (!still && s < 0.5) {
        open = 1;
        const q = clamp(s / 0.12, 0, 1), away = clamp((s - 0.16) / 0.34, 0, 1);
        x -= Math.sin(q * Math.PI / 2) * 14; y -= Math.sin(q * Math.PI / 2) * 26 - ease.in(away) * 130; rot = -0.2 * q;
      } else if (g.left <= 0 || (g.pause > 0 && g.pauseFn)) y += 130; // nothing left to hold
      else if (!still) { const up = clamp((s - 0.5) / 0.26, 0, 1); y += (1 - ease.back(up)) * 110; }
      if (y > H + 40) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      glove(ctx, open, { mood: shaky ? 'scared' : g.holding ? 'strain' : 'smug', look: [-0.5, -0.7], shut: g.holding ? 0 : art.blink(t, 4) });
      ctx.restore();
      if (shaky > 0.2 && !still) for (let i = 0; i < 2; i++) { const q = (t * 1.5 + i * 0.5) % 1; art.oval(ctx, x - 16 + i * 46 + q * (i ? 10 : -10), y - 12 + q * q * 30, 2.2, 3, '#8FD6FF', 1.2); }
    }

    function renderHud() {
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      if (hud.score !== g.score) { el.score.textContent = g.score.toLocaleString('en-US'); if (hud.score != null) K.ui.bump(el.score); hud.score = g.score; }
      if (hud.left !== g.left) el.darts.textContent = hud.left = g.left;
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
    }

    // ── LOOP ──
    function tick(now) {
      frame = null;
      if (!alive) return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0));
      last = now;
      update(fx.step(dt));
      draw();
      renderHud();
      if (g.state === 'play') frame = requestAnimationFrame(tick);
    }
    function startLoop() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    // ── SCREENS ──
    const progress = () => K.load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    // Best for score levels = highest score; for count levels = fewest darts
    const bestText = (L, b) => L.mode === 'count' ? b + ' darts' : b.toLocaleString('en-US');
    const ringRow = (pic, name, desc) => `<div class="sh-ring">${pic}<div><b>${name}</b><span>${desc}</span></div></div>`;
    const ring = only => K.pic(c => drawBoard(c, 200, { only }), 40, { only }, 'sh-ring');
    const dotted = c => { c.beginPath(); c.arc(100, 100, 62, 0, K.TAU); c.setLineDash([26, 23]); c.lineCap = 'round'; c.strokeStyle = '#FFFFFF'; c.lineWidth = 15; c.stroke(); c.setLineDash([]); };

    function titleScreen() {
      g.state = 'title';
      el.msg.hidden = true;
      const p = progress();
      K.ui.title(el.screen, {
        id: 'sharts', name: 'Sharts', sub: 'Darts for the dunny', glow: 'rgba(245,200,66,0.45)',
        how: {
          draw: demo, key: 'sh-demo', line: ['Hit the score before you run out of darts.'],
          pics: [[{ k: 0 }, 'Drag', 'to move the aim'], [{ k: 1 }, 'Let go', 'to throw'], [{ k: 2 }, "Don't dither", 'or you get the shakes']],
        },
        levels: LEVELS, pic: nightPic, stars: p.stars, best: i => p.best[i] && bestText(LEVELS[i], p.best[i]), play: startLevel,
        more: `<div class="sh-box">
          <div class="sh-lbl" style="margin-bottom:8px">The board</div>
          <div class="sh-rings">
            ${ringRow(ring('bull'), 'Bullshart · 50', 'the gold plughole')}
            ${ringRow(ring('outer'), 'Outer bull · 25', 'green ring around it')}
            ${ringRow(ring('triple'), 'Triple ring', 'inner thin ring, 3×')}
            ${ringRow(ring('double'), 'Double ring', 'outer thin ring, 2×')}
            ${ringRow(K.pic(dotted, 40, {}, 'sh-dotted'), 'Dotted ring', 'where the draught blows it')}
            ${ringRow(K.pic(c => K.words(c, '301', 100, 106, 112, '#F5C842', { lw: 24 }), 40, {}, 'sh-301'), '301 Blowout', 'down to 0, no lower')}
          </div>
        </div>`,
      });
      draw();
    }

    const ends = () => `
        <button type="button" class="sh-link" data-levels>${K.ui.icon('levels')}All levels</button>
        <button type="button" class="sh-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`;

    function finish(won) {
      g.state = 'over';
      g.holding = false;
      const L = g.L, p = progress();
      const count = L.mode === 'count';
      const paid = '$' + (hourly() * g.playSecs / 3600).toFixed(2);
      if (!won) {
        if (!count && g.score > (p.best[g.lv] || 0)) { p.best[g.lv] = g.score; K.save(PROGRESS_KEY, p); }
        sound.play('lose');
        K.ui.show(el.screen, `
          <div class="sh-hero" data-hero style="filter:drop-shadow(0 0 24px rgba(224,123,0,0.5))"></div>
          <div class="sh-title gik-title amber">${count ? 'Out of darts!' : 'Bog standard'}</div>
          <div class="sh-sub">${count ? g.score + ' still to go' : g.score + ' of ' + L.stars[0] + ' needed'}</div>
          <div class="sh-box sh-grid">
            <div><div class="sh-lbl">${count ? 'Left' : 'Score'}</div><div class="sh-val">${g.score}</div></div>
            <div><div class="sh-lbl">Paid to play</div><div class="sh-val green">${paid}</div></div>
          </div>
          <button type="button" class="sh-btn gik-chunk" data-again>${K.ui.icon('again')} Try again</button>${ends()}`);
        // Darts that never made it, in a heap
        K.ui.hero(el.screen.querySelector('[data-hero]'), 120, (c, t) => {
          art.oval(c, 100, 178, 84, 14, 'rgba(0,0,0,0.3)');
          [[52, 128, 1.5, 'dizzy'], [150, 134, -1.2, 'sad'], [92, 62, 0.42 + Math.sin(t * 2) * 0.05, 'sad']].forEach(([x, y, rot, mood], i) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(4.3, 4.3); c.translate(-6, -13); dart(c, { mood, shut: art.blink(t, i) }); c.restore(); });
        });
        return wireEnd(false);
      }
      sound.play('win');
      const stars = count ? (g.used <= L.stars[0] ? 3 : g.used <= L.stars[1] ? 2 : 1)
        : (g.score >= L.stars[2] ? 3 : g.score >= L.stars[1] ? 2 : 1);
      const mine = count ? g.used : g.score;
      const record = !p.best[g.lv] || (count ? mine < p.best[g.lv] : mine > p.best[g.lv]);
      if (record) p.best[g.lv] = mine;
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      K.save(PROGRESS_KEY, p);
      const more = g.lv + 1 < LEVELS.length;
      const next = count ? `${L.stars[stars === 1 ? 1 : 0]} darts` : L.stars[Math.min(2, stars)];
      K.ui.show(el.screen, `
        <div class="sh-hero" data-hero></div>
        <div class="sh-title gik-title">${count ? 'Checked out!' : 'Nailed it!'}</div>
        <div class="sh-sub">Level ${g.lv + 1} · ${L.name}</div>
        ${K.ui.bigStars(stars)}
        ${stars < 3 ? `<div style="font-size:13px;opacity:0.8;margin:-4px 0 12px">Next star: ${count ? 'finish in ' + next : 'score ' + next}</div>` : ''}
        <div class="sh-box sh-grid">
          <div><div class="sh-lbl">${count ? 'Darts used' : 'Score'}</div><div class="sh-val">${mine}</div></div>
          <div><div class="sh-lbl">Paid to play</div><div class="sh-val green">${paid}</div></div>
          <div><div class="sh-lbl">Level record?</div><div class="sh-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + bestText(L, p.best[g.lv])}</div></div>
        </div>
        ${more ? `<button type="button" class="sh-btn gik-chunk" data-next>${K.ui.icon('play')} Next level</button>` :
          '<div style="font-size:14px;opacity:0.8;margin-bottom:8px">That\'s every level so far. More on the way.</div>'}
        <button type="button" class="sh-btn ${more ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} Play again</button>${ends()}`);
      // The seat, over the moon with one in the bull
      const face = document.createElement('canvas'); face.width = face.height = 400; drawBoard(face.getContext('2d'), 400);
      K.ui.hero(el.screen.querySelector('[data-hero]'), 128, (c, t) => {
        c.save(); c.translate(100, 104 - Math.abs(Math.sin(t * 5)) * 8); c.rotate(Math.sin(t * 5) * 0.06);
        c.drawImage(face, -96, -96, 192, 192);
        c.scale(192 / (2 * R * BOX), 192 / (2 * R * BOX)); seatEyes(c, 0, -R * 1.285, { happy: true, lw: 3 });
        c.scale(2.6, 2.6); dart(c, { mood: 'glee', rot: Math.sin(t * 10) * 0.05 });
        c.restore();
      });
      K.ui.party(el.screen);
      wireEnd(more);
    }

    function wireEnd(more) {
      const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
      if (more) on('[data-next]', () => startLevel(g.lv + 1));
      on('[data-again]', () => startLevel(g.lv));
      on('[data-levels]', () => { sound.play('pop'); titleScreen(); });
      on('[data-exit]', () => opts.onExit && opts.onExit());
    }

    // ── INPUT ──
    // Put a thumb down anywhere and drag: the aim moves with it, from wherever it was,
    // so your thumb never covers the board. Let go to throw. A plain tap throws where the aim is.
    let drag = null;
    function onDown(e) {
      if (g.state !== 'play' || drag) return;
      sound.init();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: g.aim.x, ay: g.aim.y };
      g.holding = true; g.hold = 0;
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      g.aim.x = Math.max(10, Math.min(W - 10, drag.ax + (e.clientX - drag.x) / scale));
      g.aim.y = Math.max(10, Math.min(H - 40, drag.ay + (e.clientY - drag.y) / scale));
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      g.holding = false;
      if (e.type === 'pointerup') throwDart();
      g.hold = 0;
    }
    // Keyboard on a computer: arrows aim, space throws
    function onKey(e) {
      if (e.key === 'Escape' && opts.onExit) { opts.onExit(); return; }
      if (g.state !== 'play') return;
      const step = e.shiftKey ? 1 : 4;
      if (e.key === 'ArrowLeft') g.aim.x -= step;
      else if (e.key === 'ArrowRight') g.aim.x += step;
      else if (e.key === 'ArrowUp') g.aim.y -= step;
      else if (e.key === 'ArrowDown') g.aim.y += step;
      else if (e.key === ' ' || e.key === 'Enter') throwDart();
      else return;
      e.preventDefault();
    }
    // Phone locked or app switched mid-round: stop, then wait for a tap before carrying on
    function onVisible() {
      if (g.state !== 'play') return;
      if (document.visibilityState === 'hidden') {
        if (frame) cancelAnimationFrame(frame);
        frame = null; drag = null; g.holding = false; g.hold = 0;
        return;
      }
      if (window.GIPause) window.GIPause(root, () => { if (alive) { sound.init(); startLoop(); } }); else startLoop();
    }

    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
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
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, finish, throwDart, aimPoint, land, start: startLevel, by: () => BY },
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

  window.Sharts = { mount, LEVELS, scoreAt };
})();
