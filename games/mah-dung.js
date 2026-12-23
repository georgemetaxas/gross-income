// ══ MAH-DUNG ══
// Tile-matching solitaire with a stack of bathroom tiles. Tap two matching tiles to
// clear them, but only tiles that are free: nothing on top, and open on the left or right.
// Clear the whole stack to win. Every deal can be solved; if you paint yourself into a
// corner the stack gets reshuffled.
// Loaded only when someone opens it. Art, sound and effects come from games/kit.js.
//
// window.MahDung.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K;

  // Tile faces. Each level uses the first `faces` of these.
  // Heavy on the foods that send you running to the bog, plus cameos from the other
  // games: Turd Snake's menu and U-bend, Moe from Fling Bonus, Dung Run's plunger.
  // draw: only for the ones that aren't in the kit. quip: pops up when you match a pair. snd: the noise it makes.
  const FACES = [
    { id: 'poo', name: 'Poo', mood: 'happy', snd: 'fart', quip: 'The main event.' },
    { id: 'taco', name: 'Taco', mood: 'cheeky', snd: 'crunch', quip: 'Taco Tuesday. Bog Wednesday.' },
    { id: 'chilli', name: 'Chilli', mood: 'angry', snd: 'ripper', quip: 'Burns twice.' },
    { id: 'coffee', name: 'Coffee', mood: 'sleepy', snd: 'glug', quip: "Morning coffee: nature's alarm clock." },
    { id: 'roll', name: 'Toilet roll', mood: 'smile', snd: 'tear', quip: 'Two-ply. Fancy.' },
    { id: 'curry', name: 'Curry', mood: 'wow', snd: 'squelch', quip: 'Extra hot vindaloo. Clear your diary.' },
    { id: 'sauce', name: 'Hot sauce', mood: 'smug', snd: 'squeaker', quip: 'The hot sauce warning label was a suggestion.', draw: sauce },
    { id: 'corn', name: 'Corn', mood: 'glee', snd: 'pop', quip: 'See you again tomorrow, corn.' },
    { id: 'pizza', name: 'Pizza', mood: 'happy', snd: 'gulp', quip: 'Servo pizza. Godspeed.' },
    { id: 'burrito', name: 'Burrito', mood: 'sleepy', snd: 'crunch', quip: 'One burrito, three toilet trips.', draw: burrito },
    { id: 'plunger', name: 'Plunger', mood: 'happy', snd: 'plunge', quip: 'Always there when you need one.' },
    { id: 'monkey', name: 'Monkey', mood: 'happy', snd: 'monkey', quip: 'Fling Bonus says hi.', draw: monkey },
    { id: 'fly', name: 'Fly', snd: 'squeak', quip: 'Lord of the flies.' },
    { id: 'broccoli', name: 'Broccoli', mood: 'smug', snd: 'crunch', quip: 'Fibre-rich. Very regular.' },
    { id: 'cheese', name: 'Cheese', mood: 'smile', snd: 'squelch', quip: 'Cheese: the great blocker-upper.', draw: cheese },
    { id: 'milk', name: 'Milk', mood: 'cheeky', snd: 'glug', quip: 'Lactose intolerant? Brave.', draw: milk },
    { id: 'bend', name: 'U-bend', mood: 'dizzy', snd: 'drip', quip: 'Straight round the U-bend.', draw: bend },
    { id: 'beans', name: 'Beans', mood: 'strain', snd: 'toot', quip: 'Beans, beans, good for the heart...' },
  ];
  const FACE = {};
  FACES.forEach(f => { FACE[f.id] = f; });

  // Layouts: [layer, x, y] in half-tile steps, so a tile is 2 wide and 2 tall and can sit
  // half over the ones below. rect() lays out a block of tiles.
  function rect(layer, x0, y0, cols, rows) {
    const out = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push([layer, x0 + i * 2, y0 + j * 2]);
    return out;
  }
  // Add a level by adding a line: tiles must be a multiple of 4. Up to 72 tiles every face
  // shows up 4 times; bigger stacks reuse all 18 faces, so some appear 6 times.
  // par = seconds for 3 stars (2 stars inside double). felt = the table's colour, light and dark.
  const LEVELS = [
    { name: 'Half Flush', par: 60, felt: ['#3FA36B', '#16502F'],
      tiles: [...rect(0, 0, 0, 5, 4), ...rect(1, 3, 2, 2, 2)] },
    { name: 'Full Flush', par: 180, felt: ['#3D8FB8', '#153F5E'],
      tiles: [...rect(0, 0, 0, 6, 6), ...rect(1, 2, 3, 4, 3)] },
    { name: 'The Big Clog', par: 360, felt: ['#A5485A', '#4E1626'],
      tiles: [...rect(0, 0, 0, 6, 8), ...rect(1, 2, 4, 4, 4), ...rect(2, 4, 5, 2, 3), ...rect(3, 4, 7, 2, 1)] },
    // Two arms and a bend at the bottom, stacked 3 high up the arms
    { name: 'The U-Bend', par: 330, felt: ['#2F9E98', '#0F4A4C'],
      tiles: [...rect(0, 0, 0, 2, 8), ...rect(0, 8, 0, 2, 8), ...rect(0, 4, 12, 2, 2),
        ...rect(1, 1, 1, 1, 6), ...rect(1, 9, 1, 1, 6), ...rect(1, 4, 13, 2, 1),
        ...rect(2, 1, 4, 1, 3), ...rect(2, 9, 4, 1, 3)] },
    // A stepped pyramid, 3 layers high in the middle
    { name: 'Porcelain Pyramid', par: 420, felt: ['#7A62B8', '#33225F'],
      tiles: [...rect(0, 0, 0, 6, 7), ...rect(1, 2, 2, 4, 5), ...rect(2, 4, 4, 2, 3)] },
    // Every layer sits half a tile over the one below, so nearly everything starts buried
    { name: 'Total Blockage', par: 600, felt: ['#A8743C', '#4B2C10'],
      tiles: [...rect(0, 0, 0, 6, 8), ...rect(1, 1, 1, 5, 7), ...rect(2, 3, 4, 3, 3)] },
  ];
  LEVELS.forEach(L => {
    L.faces = Math.min(FACES.length, L.tiles.length / 4);
    L.sub = L.tiles.length + ' tiles · ' + (Math.max(...L.tiles.map(t => t[0])) + 1) + ' layers';
  });
  const HINT_SECS = 15;
  const PROGRESS_KEY = 'gi.mahdung.v1';
  // Branch previews unlock every level so they can all be tested
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  const rnd = n => Math.floor(Math.random() * n);
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ── RULES ──
  // tiles: [{ l, x, y, face, gone }]. Free = nothing on top and nothing on the left or the right.
  function isFree(t, tiles) {
    let left = false, right = false;
    for (const o of tiles) {
      if (o === t || o.gone) continue;
      if (Math.abs(o.y - t.y) >= 2) continue;
      if (o.l === t.l + 1 && Math.abs(o.x - t.x) < 2) return false;
      if (o.l === t.l) {
        if (o.x === t.x - 2) left = true;
        else if (o.x === t.x + 2) right = true;
      }
    }
    return !(left && right);
  }

  // Deals by playing the game backwards: keep taking two random free tiles off the
  // stack, and give each pair taken the same face. That order of play always works,
  // so every deal can be cleared. faces = list of faces, one entry per pair.
  function deal(tiles, facePairs) {
    for (let attempt = 0; attempt < 300; attempt++) {
      tiles.forEach(t => { t.sim = false; });
      const live = tiles.filter(t => !t.gone);
      const order = [];
      let left = live.length, ok = true;
      while (left) {
        const free = live.filter(t => !t.sim && isFreeSim(t, live));
        if (free.length < 2) { ok = false; break; }
        const a = free.splice(rnd(free.length), 1)[0], b = free[rnd(free.length)];
        a.sim = b.sim = true;
        order.push([a, b]);
        left -= 2;
      }
      if (!ok) continue;
      const faces = shuffle(facePairs.slice());
      order.forEach(([a, b], i) => { a.face = b.face = faces[i]; });
      tiles.forEach(t => { delete t.sim; });
      return true;
    }
    return false;
  }
  function isFreeSim(t, live) {
    let left = false, right = false;
    for (const o of live) {
      if (o === t || o.sim) continue;
      if (Math.abs(o.y - t.y) >= 2) continue;
      if (o.l === t.l + 1 && Math.abs(o.x - t.x) < 2) return false;
      if (o.l === t.l) {
        if (o.x === t.x - 2) left = true;
        else if (o.x === t.x + 2) right = true;
      }
    }
    return !(left && right);
  }
  function findPair(tiles) {
    const free = tiles.filter(t => !t.gone && isFree(t, tiles));
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) {
      if (free[i].face === free[j].face) return [free[i], free[j]];
    }
    return null;
  }

  // ── ART ──
  // The faces the kit doesn't have, in the arcade's 200 × 200 cartoon box
  function sauce(c, o) {
    const { ink, box, line, shine, face } = K.art;
    ink(c, 'M80 10 Q100 2 120 10 L116 42 L84 42 Z', K.TONES.leaf, 6, 42);
    line(c, 'M92 14 L93 36 M107 14 L106 36', '#1F5C36', 4, 0.6);
    ink(c, 'M84 42 L116 42 L116 52 Q118 64 136 76 Q152 88 152 108 L152 168 Q152 190 130 190 L70 190 Q48 190 48 168 L48 108 Q48 88 64 76 Q82 64 84 52 Z', K.TONES.red, 42, 190);
    box(c, 48, 98, 104, 66, 6, ['#FFF8EC', '#EAD9BB'], 6);
    if (!o.plain) face(c, 100, 122, 0.92, Object.assign({ skin: '#E8D5B2' }, o));
    // A little flame, so you know what you're in for
    ink(c, 'M100 60 Q116 72 110 84 Q106 92 100 92 Q90 92 89 82 Q89 76 95 72 Q94 78 98 79 Q103 72 100 60 Z', ['#FFE27A', '#F2A92B'], 60, 92, 4);
    shine(c, 64, 92, 4, 10, 0.6, 0.6); shine(c, 60, 176, 5, 4, 0.5);
  }
  function burrito(c, o) {
    const { ink, line, oval, puffs, shine, face } = K.art;
    c.save(); c.translate(100, 100); c.rotate(0.14); c.translate(-100, -100);
    puffs(c, [[74, 34, 15], [98, 24, 16], [124, 32, 15]], ['#A6E66B', '#4FA83A'], 8, 50, 6);
    oval(c, 86, 38, 10, 9, '#E5484D', 4); oval(c, 114, 40, 10, 8, '#8A4F22', 4); oval(c, 101, 34, 7, 6, '#FFDE5C', 3.5);
    ink(c, 'M50 58 Q52 38 76 42 Q100 52 126 42 Q150 38 150 58 L150 150 L50 150 Z', ['#FBE3B0', '#DDA45A'], 40, 150);
    [[66, 68, 9, 5], [136, 78, 8, 5], [62, 104, 6, 4], [140, 110, 6, 4], [96, 62, 7, 3.5]].forEach(([x, y, a, b]) => oval(c, x, y, a, b, 'rgba(176,104,40,0.5)'));
    ink(c, 'M44 122 L60 134 L76 122 L92 134 L108 122 L124 134 L140 122 L156 134 L150 178 Q146 192 126 192 L74 192 Q54 192 50 178 Z', K.TONES.steel, 122, 192);
    line(c, 'M64 144 L70 180 M88 146 L84 182 M112 144 L116 182 M136 146 L130 178', '#8FA3B2', 4, 0.7);
    if (!o.plain) face(c, 100, 84, 0.9, Object.assign({ skin: '#EBC583' }, o));
    shine(c, 60, 152, 3, 12, 0.8, -0.1);
    c.restore();
  }
  // Moe, from the shoulders up
  function monkey(c, o) {
    const { ink, oval, eyes, mouth, shine } = K.art, fur = ['#A8693A', '#6E3E1A'], tan = ['#FBD9AE', '#E2AE7A'];
    for (const s of [-1, 1]) { oval(c, 100 + s * 74, 104, 24, 26, fur, 7); oval(c, 100 + s * 74, 106, 12, 14, '#F0C08E'); }
    ink(c, 'M88 40 Q84 12 110 12 Q102 24 120 24 Q110 32 116 46 Z', fur, 12, 60);
    oval(c, 100, 106, 70, 70, fur, 7);
    oval(c, 74, 94, 33, 34, tan); oval(c, 126, 94, 33, 34, tan); oval(c, 100, 136, 52, 34, tan);
    shine(c, 60, 58, 18, 6, 0.4, -0.6);
    const m = o.mood;
    eyes(c, 100, 92, 48, 19, 21, { look: o.look, shut: o.shut || (m === 'strain' ? 1 : 0), happy: m === 'glee', lid: m === 'sad' ? 0.3 : 0, tilt: m === 'sad' ? -0.3 : 0, skin: '#D9A468' });
    oval(c, 93, 118, 3.4, 3, K.DARK); oval(c, 109, 118, 3.4, 3, K.DARK);
    mouth(c, 101, 132, 58, 18, { glee: 'laugh', sad: 'sad', strain: 'grit' }[m] || 'grin');
  }
  function cheese(c, o) {
    const { ink, oval, shine, face } = K.art;
    ink(c, 'M16 98 L128 32 Q180 40 186 98 Z', ['#FFF0A8', '#FFD658'], 32, 98);
    ink(c, 'M16 96 L186 96 L186 164 Q186 174 176 174 L26 174 Q16 174 16 164 Z', K.TONES.cheese, 96, 174);
    [[128, 62, 13, 7], [92, 78, 9, 5], [158, 80, 9, 5]].forEach(([x, y, a, b]) => oval(c, x, y, a, b, '#E39A1C', 4.5));
    [[36, 152, 11, 12], [168, 122, 10, 11], [160, 158, 7, 7], [38, 114, 6, 6]].forEach(([x, y, a, b]) => oval(c, x, y, a, b, '#D98A14', 4.5));
    if (!o.plain) face(c, 102, 122, 0.96, Object.assign({ skin: '#F9BE45' }, o));
    shine(c, 64, 106, 16, 3.5, 0.6);
  }
  function milk(c, o) {
    const { ink, box, line, oval, shine, face } = K.art;
    ink(c, 'M46 74 L72 34 L128 34 L154 74 Z', ['#FFFFFF', '#D3E2EE'], 34, 74);
    line(c, 'M72 36 L84 72 M128 36 L116 72', '#A9BFD0', 4, 0.8);
    box(c, 66, 12, 68, 25, 6, K.TONES.blue, 7);
    ink(c, 'M46 74 L154 74 L154 178 Q154 190 142 190 L58 190 Q46 190 46 178 Z', ['#FFFFFF', '#DCE8F1'], 74, 190);
    ink(c, 'M46 156 Q64 144 82 156 T118 156 T154 156 L154 178 Q154 190 142 190 L58 190 Q46 190 46 178 Z', K.TONES.blue, 146, 190, 6);
    // Cow patches
    [[62, 86, 12, 8, 0.3], [142, 92, 9, 12, 0.2], [140, 138, 9, 6, -0.4]].forEach(([x, y, a, b, r]) => oval(c, x, y, a, b, '#4A4458', 0, r));
    if (!o.plain) face(c, 98, 110, 0.96, Object.assign({ skin: '#DCE8F1' }, o));
    shine(c, 60, 172, 4, 8, 0.6);
  }
  function bend(c, o) {
    const { ink, box, line, oval, shine, face } = K.art;
    ink(c, 'M22 50 L22 108 A78 78 0 0 0 178 108 L178 50 L126 50 L126 106 A26 26 0 0 1 74 106 L74 50 Z', K.TONES.blue, 50, 186);
    line(c, 'M34 66 L34 108 A66 66 0 0 0 62 160', '#fff', 7, 0.5);
    box(c, 12, 28, 72, 30, 9, K.TONES.gold, 7); box(c, 116, 28, 72, 30, 9, K.TONES.gold, 7);
    shine(c, 32, 39, 11, 3.5, 0.7); shine(c, 136, 39, 11, 3.5, 0.7);
    if (!o.plain) face(c, 100, 148, 0.74, Object.assign({ skin: '#5FA9DC', gap: 38 }, o));
    c.save(); c.translate(155, 12); ink(c, 'M0 -10 Q9 2 9 6 A9 9 0 0 1 -9 6 Q-9 2 0 -10 Z', ['#D6F2FF', '#59B7DF'], -10, 15, 4.5); c.restore();
  }
  const drawFace = (c, id, o) => { const f = FACE[id]; o = Object.assign({ mood: f.mood }, o); if (f.draw) f.draw(c, o); else K.art[id](c, o); };

  // One bathroom tile: ivory on top, honey underneath. w × h is the front, d how thick it is.
  function slab(c, w, h, d, o) {
    o = o || {};
    const { box, shine } = K.art, r = w * 0.17, lw = Math.max(1.5, w * 0.052), n = Math.max(3, Math.ceil(d));
    const path = k => box(c, k, k, w, h, r);
    c.save();
    if (o.shadow) { c.shadowColor = `rgba(8,4,0,${o.shadow.a})`; c.shadowBlur = o.shadow.blur; c.shadowOffsetX = o.shadow.x; c.shadowOffsetY = o.shadow.y; }
    path(d); c.fillStyle = K.OUT; c.fill(); c.lineWidth = lw * 2; c.strokeStyle = K.OUT; c.stroke();
    c.restore();
    c.strokeStyle = K.OUT; c.lineWidth = lw * 2;
    for (let i = 0; i <= n; i++) { path(d * i / n); c.stroke(); }
    const under = K.art.shade(c, o.on ? ['#FFB23E', '#D4620E'] : ['#E9B95C', '#A9762F'], 0, h + d), mid = o.on ? '#FFE9A0' : '#D9C5A0';
    for (let i = n; i > 0; i--) { path(d * i / n); c.fillStyle = i / n > 0.42 ? under : mid; c.fill(); }
    path(0); c.fillStyle = K.art.shade(c, o.on ? ['#FFFBE0', '#FFD95E'] : ['#FFFEFA', '#F0E0C2'], 0, h); c.fill();
    c.lineWidth = lw * 0.8; c.stroke();
    // Glaze: a bright edge inside the outline and a shine in the corner
    box(c, lw * 1.1, lw * 1.1, w - lw * 2.2, h - lw * 2.2, r * 0.8);
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = lw * 0.7; c.stroke();
    shine(c, w * 0.24, h * 0.09, w * 0.12, h * 0.028, 1, -0.1);
  }
  // Pictures for the instructions: a free tile, one boxed in, one with a tile on top
  function demo(c, o) {
    const one = (x, y, id, m, on) => { c.save(); c.translate(x, y); slab(c, 58, 74, 8, { on }); c.translate(3, 10); c.scale(0.26, 0.26); drawFace(c, id, { mood: m }); c.restore(); };
    if (o.k === 0) { one(38, 62, 'roll', 'smile'); one(100, 62, 'poo', 'glee', true); }
    else if (o.k === 1) { one(6, 62, 'roll', 'smile'); one(68, 62, 'poo', 'sad'); one(130, 62, 'roll', 'smile'); }
    else { one(84, 76, 'poo', 'sad'); one(46, 42, 'roll', 'smile'); }
  }
  // What a clogged stack gets sucked down
  function whirl(c) {
    const { oval, line } = K.art;
    oval(c, 100, 100, 92, 92, ['#9BE0F7', '#2F86B8'], 7);
    for (let i = 0; i < 3; i++) {
      c.save(); c.translate(100, 100); c.rotate(i * K.TAU / 3);
      line(c, 'M84 0 Q70 58 14 52 Q-28 44 -22 12', '#E8FAFF', 8, 0.85);
      c.restore();
    }
    oval(c, 100, 100, 20, 20, '#0F3B55', 5);
  }

  const CSS = `
  .md { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .md-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .md-stat { flex: 1; min-width: 0; }
  .md-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .md-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; transform-origin: 0 50%; }
  .md-val.green { color: var(--green, #4caf6e); }
  .md-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .md-stage { flex: 1; min-height: 0; position: relative; display: flex; align-items: center; justify-content: center;
    overflow: hidden; border-radius: 20px; }
  .md-table, .md-fx { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .md-fx { z-index: 950; }
  .md .gik-msg { z-index: 960; }
  .md-board { position: relative; flex-shrink: 0; }
  .md-tile { position: absolute; padding: 0; border: none; background: none; cursor: pointer; display: flex; align-items: center; justify-content: center;
    touch-action: manipulation; -webkit-tap-highlight-color: transparent; outline: none; }
  .md-tile[hidden] { display: none; }
  .md-tile i { position: absolute; inset: calc(var(--pad) * -1); background-size: 100% 100%; pointer-events: none; }
  .md-tile img { position: relative; }
  .md-tile .l0 { background-image: var(--l0); } .md-tile .l1 { background-image: var(--l1); }
  .md-tile .l2 { background-image: var(--l2); } .md-tile .l3 { background-image: var(--l3); }
  .md-tile.on { transform: translate(-3px, -7px) rotate(-3deg) scale(1.05); }
  .md-tile.on i { background-image: var(--on); }
  .md-tile.on img { animation: md-bop 0.42s ease-in-out infinite alternate; }
  @keyframes md-bop { from { transform: rotate(-5deg) translateY(1px); } to { transform: rotate(5deg) translateY(-2px); } }
  .md-tile::after { content: ''; position: absolute; inset: -4px; border-radius: 22%; opacity: 0; pointer-events: none; }
  .md-tile:focus-visible::after { opacity: 1; box-shadow: 0 0 0 3px #fff; }
  .md-tile.hint { z-index: 700 !important; animation: md-wig 0.5s ease-in-out infinite alternate; }
  .md-tile.hint::after { opacity: 1; box-shadow: 0 0 0 4px #8BE39D, 0 0 16px 6px rgba(139,227,157,0.75); }
  @keyframes md-wig { from { transform: rotate(-4deg) scale(1.03); } to { transform: rotate(4deg) scale(1.09); } }
  .md-tile.nope { animation: md-nope 0.34s; }
  @keyframes md-nope { 20% { transform: translateX(-5px) rotate(-3deg); } 45% { transform: translateX(5px) rotate(3deg); } 70% { transform: translateX(-3px) rotate(-1deg); } }
  /* What's holding a stuck tile in */
  .md-tile.jam::after { opacity: 1; background: rgba(229,72,77,0.34); box-shadow: 0 0 0 3px #ff6b5a; animation: md-jam 0.7s both; }
  @keyframes md-jam { 0%, 60% { opacity: 1; } 100% { opacity: 0; } }
  .md-whirl { position: absolute; left: 50%; top: 50%; pointer-events: none; animation: md-whirl 1s linear both; }
  @keyframes md-whirl { 0% { transform: translate(-50%,-50%) scale(0); } 22%, 74% { transform: translate(-50%,-50%) rotate(420deg) scale(1); } 100% { transform: translate(-50%,-50%) rotate(700deg) scale(0); } }
  @media (prefers-reduced-motion: reduce) {
    .md-tile.on img, .md-tile.hint, .md-tile.nope, .md-tile.jam::after { animation: none; }
    .md-whirl { display: none; }
  }
  .md-toast { position: absolute; left: 50%; top: 5px; transform: translateX(-50%); pointer-events: none; width: max-content; max-width: 94%; z-index: 955;
    display: flex; align-items: center; gap: 7px; background: #fff8ec; border: 2.5px solid #3f230c; color: #3f230c; border-radius: 14px; padding: 5px 12px 5px 8px;
    font-size: 13px; font-weight: 600; line-height: 1.25; text-align: left; box-shadow: 0 4px 0 rgba(0,0,0,0.3); animation: md-toast 0.32s cubic-bezier(.2,1.6,.4,1); }
  @keyframes md-toast { from { transform: translateX(-50%) translateY(-34px) scale(0.6); } }
  .md-toast[hidden] { display: none; }
  .md-bar { display: flex; gap: 8px; flex-shrink: 0; padding-top: 10px; }
  .md-btn2 { flex: 1; display: flex; align-items: center; justify-content: center; gap: 7px; background: var(--surface, #231a0a); color: var(--gold, #f5c842);
    border: 1.5px solid rgba(245,200,66,0.5); border-radius: 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 1.5px;
    padding: 7px 6px; cursor: pointer; white-space: nowrap; }
  .md-btn2:disabled { opacity: 0.35; cursor: default; }
  .md-screen { position: absolute; inset: 0; z-index: 1000; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .md-screen > :first-child { margin-top: auto; }
  .md-screen > :last-child { margin-bottom: auto; }
  .md-screen[hidden] { display: none; }
  .md-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.45)); }
  .md-title { font-family: 'Bebas Neue', sans-serif; font-size: min(68px, 17vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .md-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .md-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .md-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 8px; }
  .md-demo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 2px 0 10px; text-align: center; }
  .md-demo img { width: 100%; max-width: 116px; height: auto; aspect-ratio: 5 / 3; object-fit: cover; margin-bottom: 4px; }
  .md-demo b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .md-demo span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .md-levels { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 4px; }
  .md-level { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; cursor: pointer;
    background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.45); border-radius: 16px; padding: 10px 14px; color: inherit; }
  .md-level:disabled { opacity: 0.4; cursor: default; border-color: rgba(224,123,0,0.25); }
  .md-level-n { font-family: 'Bebas Neue', sans-serif; font-size: 34px; color: var(--gold, #f5c842); width: 26px; text-align: center; }
  .md-level-t { flex: 1; min-width: 0; }
  .md-level-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .md-level-t span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .md-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .md-play.locked { background: none; color: var(--muted, #a08060); border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .md-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .md-grid .md-val { font-size: min(32px, 7.6vw); }
  .md-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .md-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .md-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .md-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  `;

  function injectCss() {
    if (document.getElementById('md-style')) return;
    const s = document.createElement('style');
    s.id = 'md-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clock, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="md">
        <div class="md-hud">
          <div class="md-stat"><div class="md-lbl">Tiles left</div><div class="md-val" data-left>0</div></div>
          <div class="md-stat"><div class="md-lbl">Time</div><div class="md-val" data-time>0:00</div></div>
          <div class="md-stat"><div class="md-lbl">Paid to play</div><div class="md-val green" data-paid>$0.00</div></div>
          <button type="button" class="md-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="md-stage">
          <canvas class="md-table"></canvas>
          <div class="md-board"></div>
          <canvas class="md-fx"></canvas>
          <div class="md-toast" hidden></div>
          <div class="gik-msg" data-msg hidden></div>
        </div>
        <div class="md-bar">
          <button type="button" class="md-btn2" data-hint>${K.pic('gas', 26, { mood: 'cheeky' })} Hint (+${HINT_SECS}s)</button>
          <button type="button" class="md-btn2" data-undo>${K.pic('plunger', 26, { plain: true })} Undo</button>
        </div>
        <div class="md-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      stage: $('.md-stage'), table: $('.md-table'), board: $('.md-board'), fx: $('.md-fx'), toast: $('.md-toast'), msg: $('[data-msg]'), screen: $('[data-screen]'),
      left: $('[data-left]'), time: $('[data-time]'), paid: $('[data-paid]'), hint: $('[data-hint]'), undo: $('[data-undo]'),
    };
    sound.prime(['clack', 'tap', 'pop', 'nope', 'fart', 'toot', 'flush', 'sparkle', 'win', 'slidedown', 'whoosh', 'glug', 'crunch', 'squelch', 'ripper']);
    K.ui.mute($('[data-mute]'));
    const fx = K.fx(24), fc = el.fx.getContext('2d');

    const g = {
      state: 'title', lv: 0, L: LEVELS[0], tiles: [], sel: null, history: [],
      secs: 0, penalty: 0, hints: 0, shuffles: 0, ready: 0, run: 0, runAt: 0, cheer: 0,
    };
    let alive = true, timer = 0, last = 0, toastTimer = 0, hintTimer = 0, endTimer = 0, blinkTimer = 0, frame = 0, was = 0, hud = {};
    let tw = 0, th = 0, size = 0, dpr = 1, sprKey = '';

    // Plays a move on a tile, unless the phone asks for calm
    const move = (b, frames, o) => (still || !b.animate ? null : b.animate(frames, o));

    // ── LAYOUT ──
    // Each layer shifts up-left by a little so the stack looks 3D
    const EDGE = 9; // the table's wooden rim
    function layout() {
      if (!g.tiles.length) return;
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const ts = g.tiles;
      const maxX = Math.max(...ts.map(t => t.x)) + 2, maxY = Math.max(...ts.map(t => t.y)) + 2;
      const maxL = Math.max(...ts.map(t => t.l));
      const ASPECT = 1.25, DEPTH = 0.12; // tile height / width, layer shift / width
      // Board width = maxX/2 tiles + layer shifts; height likewise
      const byW = (r.width - EDGE * 2) / (maxX / 2 + maxL * DEPTH + DEPTH);
      const byH = (r.height - EDGE * 2) / ((maxY / 2) * ASPECT + maxL * DEPTH + DEPTH);
      tw = Math.floor(Math.min(byW, byH, 84)); th = Math.round(tw * ASPECT);
      const d = Math.max(3, Math.round(tw * DEPTH));
      const bw = (maxX / 2) * tw + maxL * d + d, bh = (maxY / 2) * th + maxL * d + d;
      dpr = Math.min(3, window.devicePixelRatio || 1);
      fx.unit = tw * 0.46;
      size = Math.round(tw * 0.88);
      el.board.style.width = bw + 'px'; el.board.style.height = bh + 'px';
      // Room to spare? Leave it at the top, where the speech bubble goes
      el.board.style.marginTop = Math.max(0, Math.min(40, r.height - bh - EDGE * 2)) + 'px';
      sprites(d);
      ts.forEach(t => {
        t.px = t.x / 2 * tw + (maxL - t.l) * d; t.py = t.y / 2 * th + (maxL - t.l) * d;
        const b = t.el;
        if (!b) return;
        b.style.left = t.px + 'px'; b.style.top = t.py + 'px';
        b.style.width = (tw - 2) + 'px'; b.style.height = (th - 2) + 'px';
        const img = b.querySelector('img');
        img.width = img.height = size;
        look(t);
      });
      el.fx.width = r.width * dpr; el.fx.height = r.height * dpr;
      paintTable(r.width, r.height);
    }
    // The tile bodies, once each: one per layer (higher ones cast a longer shadow) and a glowing one
    function sprites(d) {
      const key = tw + ':' + dpr;
      if (key === sprKey) return;
      sprKey = key;
      const deep = Math.max(3, d * 0.95), pad = Math.ceil(deep + 14);
      const body = o => {
        const k = document.createElement('canvas'), w = tw - 2 + pad * 2, h = th - 2 + pad * 2;
        k.width = w * dpr; k.height = h * dpr;
        const c = k.getContext('2d');
        c.scale(dpr, dpr); c.translate(pad, pad);
        slab(c, tw - 2, th - 2, deep, o);
        return `url(${k.toDataURL()})`;
      };
      el.board.style.setProperty('--pad', pad + 'px');
      const s = l => ({ a: 0.42 + l * 0.06, blur: (3 + l * 3) * dpr, x: (1 + l * 1.5) * dpr, y: (2 + l * 2.5) * dpr });
      for (let l = 0; l < 4; l++) el.board.style.setProperty('--l' + l, body({ shadow: s(l) }));
      el.board.style.setProperty('--on', body({ on: true, shadow: s(3.4) }));
    }
    // A felt card table in a wooden frame, a different colour for every level
    function paintTable(w, h) {
      el.table.width = w * dpr; el.table.height = h * dpr;
      const c = el.table.getContext('2d'), [lite, deep] = g.L.felt;
      c.scale(dpr, dpr);
      c.fillStyle = art.shade(c, ['#B87A40', '#6E431F'], 0, h); c.fillRect(0, 0, w, h);
      art.box(c, 1.2, 1.2, w - 2.4, h - 2.4, 19, null, 2.4);
      art.box(c, 6, 6, w - 12, h - 12, 15, null, 0); c.save(); c.clip();
      const felt = c.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h * 0.5, Math.hypot(w, h) * 0.58);
      felt.addColorStop(0, lite); felt.addColorStop(1, deep);
      c.fillStyle = felt; c.fillRect(0, 0, w, h);
      // Pressed into the felt: rolls, poos and plungers
      const stamps = ['poo', 'roll', 'plunger'].map(id => ['#FFFFFF', '#000000'].map(col => {
        const s = K.spr(34 * dpr, x => art[id](x, { plain: true })), x = s.getContext('2d');
        x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, s.width, s.height);
        return s;
      }));
      for (let r = 0, n = 0; r * 44 < h + 40; r++) for (let q = -1; q * 62 < w + 60; q++, n++) {
        const x = q * 62 + (r % 2) * 31, y = r * 44 + 14, s = stamps[(r + q + 3) % 3], rot = ((r * 7 + q * 5) % 5 - 2) * 0.14;
        K.stamp(c, s[1], x + 0.8, y + 0.8, 30, { rot, alpha: 0.09 }); K.stamp(c, s[0], x - 0.6, y - 0.6, 30, { rot, alpha: 0.06 });
      }
      K.vignette(c, w, h, 0.3);
      // Small stack? There's room for a few things on the table
      const spare = (h - el.board.offsetHeight) / 2;
      if (spare > 70) {
        const put = (x, y, s, rot, draw) => { c.save(); c.globalAlpha = 0.28; art.oval(c, x + 3, y + s * 0.4, s * 0.42, s * 0.13, '#000'); c.restore(); K.at(c, x, y, s, draw, { rot }); };
        [[34, 0, 0.2], [58, 9, -0.3], [44, -12, 0.1]].forEach(([x, y, rot]) => put(x, h - 44 + y, 34, rot, x2 => art.coin(x2)));
        put(w - 44, h - 46, 62, 0.16, x => art.roll(x, { mood: 'smug', look: [-0.6, -0.8] }));
      }
      c.restore();
      art.box(c, 6, 6, w - 12, h - 12, 15, null, 2.2);
      art.box(c, 8.4, 8.4, w - 16.8, h - 16.8, 13, null, 0); c.strokeStyle = 'rgba(245,200,66,0.55)'; c.lineWidth = 1.2; c.stroke();
    }

    function build() {
      el.board.innerHTML = '';
      // Higher layers on top; on a layer, tiles to the right and below cover the edge of the one before
      g.tiles.slice().sort((a, b) => a.l - b.l || a.y - b.y || a.x - b.x).forEach((t, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'md-tile';
        b.style.zIndex = t.z = i + 1;
        b.innerHTML = `<i class="l${t.l}"></i><img alt="">`;
        b.onclick = () => tap(t);
        t.el = b; t.shown = '';
        el.board.appendChild(b);
      });
      layout();
      paint();
    }
    // Puts the right expression on a tile. mood = nothing for its usual face.
    function look(t, mood, shut) {
      const f = FACE[t.face], o = { mood: mood || (g.sel === t ? 'glee' : f.mood) };
      if (shut) o.shut = 1;
      const key = t.face + size + o.mood + (shut ? 1 : 0);
      if (!size || t.shown === key) return;
      t.shown = key;
      t.el.querySelector('img').src = K.src((c, x) => drawFace(c, t.face, x), size, o, 'md-' + t.face);
    }

    // Blocked tiles look the same as free ones (spotting them is the game); the label is only for screen readers
    function paint() {
      g.tiles.forEach(t => {
        if (!t.el) return;
        if (!t.anim) { look(t); t.el.hidden = !!t.gone; }
        const free = !t.gone && isFree(t, g.tiles);
        t.el.classList.toggle('on', g.sel === t);
        t.el.style.zIndex = g.sel === t ? 800 : t.anim ? 900 : t.z;
        t.el.setAttribute('aria-label', FACE[t.face].name + (free ? '' : ' (blocked)'));
        t.el.setAttribute('aria-pressed', String(g.sel === t));
      });
    }

    function renderHud() {
      const n = g.tiles.filter(t => !t.gone).length;
      if (hud.n !== n) { el.left.textContent = n; if (n < hud.n) K.ui.bump(el.left); hud.n = n; }
      el.time.textContent = clock(g.secs + g.penalty);
      el.paid.textContent = '$' + (hourly() * g.secs / 3600).toFixed(2);
      el.undo.disabled = !g.history.length || g.state !== 'play';
      el.hint.disabled = g.state !== 'play';
    }
    // A speech bubble, with whoever's talking
    function toast(text, ms, who) {
      clearTimeout(toastTimer);
      el.toast.innerHTML = who || '';
      el.toast.appendChild(document.createElement('span')).textContent = text;
      el.toast.hidden = false;
      el.toast.style.animation = 'none'; void el.toast.offsetWidth; el.toast.style.animation = still ? 'none' : '';
      toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms || 2200);
    }
    const facePic = (id, mood) => K.pic((c, o) => drawFace(c, id, o), 30, { mood }, 'md-' + id);
    function clearHint() {
      clearTimeout(hintTimer);
      g.tiles.forEach(t => t.el && t.el.classList.remove('hint'));
    }
    const mid = t => ({ x: t.px + tw / 2, y: t.py + th / 2 });
    // From a spot on the board to a spot on the effects layer
    const off = () => ({ x: el.board.offsetLeft, y: el.board.offsetTop });

    // ── EFFECTS ──
    function run() {
      if (frame || !alive) return;
      was = performance.now();
      frame = requestAnimationFrame(loop);
    }
    function loop(now) {
      frame = 0;
      if (!alive) return;
      const dt = Math.min(0.05, (now - was) / 1000);
      was = now;
      fx.step(dt);
      fc.setTransform(dpr, 0, 0, dpr, 0, 0);
      fc.clearRect(0, 0, el.fx.width, el.fx.height);
      if (g.cheer) {
        // The bog, cleared
        g.cheer += dt;
        const q = Math.min(1, g.cheer / 0.4), k = still ? 1 : ease.back(q), w = el.stage.clientWidth, h = el.stage.clientHeight, hop = still ? 0 : Math.abs(Math.sin(g.cheer * 7)) * 20 * q;
        art.oval(fc, w / 2, h / 2 + 76, 58 * k, 10 * k, 'rgba(0,0,0,0.25)');
        K.at(fc, w / 2, h / 2 + 76 - hop, 190 * k, c => art.toilet(c, { mood: 'glee', gape: 1 }), { foot: true, rot: still ? 0 : Math.sin(g.cheer * 7) * 0.07 });
      }
      fx.draw(fc);
      if (fx.busy || g.cheer) frame = requestAnimationFrame(loop);
    }

    // The stack lands on the table, bottom layer first
    function dealIn() {
      const list = g.tiles.slice().sort((a, b) => a.l - b.l || (a.x + a.y) - (b.x + b.y));
      const step = Math.min(26, 1050 / list.length), w = el.stage.clientWidth;
      list.forEach((t, i) => {
        const side = i % 2 ? 1 : -1;
        move(t.el, [
          { transform: `translate(${side * w * 0.5}px, ${-t.py - 160}px) rotate(${side * 200}deg) scale(1.5)` },
          { transform: 'translate(0, -7px) rotate(0deg) scale(1.07)', offset: 0.8, easing: 'ease-in' },
          { transform: 'none' },
        ], { duration: 420, delay: i * step, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'backwards' });
      });
      if (still) { sound.play('clack'); return 0; }
      const total = list.length * step + 420;
      for (let ms = 330; ms < total; ms += Math.max(58, step)) sound.play('clack', { delay: ms / 1000, vol: 0.34, rate: 0.85 + Math.random() * 0.35 });
      return total;
    }

    // ── GAME ──
    function facePairs(n) {
      const out = [];
      for (let k = 0; k < n / 2; k++) out.push(FACES[k % g.L.faces].id);
      return out;
    }

    function startLevel(i) {
      sound.init();
      clearTimeout(endTimer); clearHint();
      g.lv = i; g.L = LEVELS[i];
      g.tiles = g.L.tiles.map(([l, x, y]) => ({ l, x, y, face: '', gone: false, el: null, anim: null }));
      if (!deal(g.tiles, facePairs(g.tiles.length))) return;
      g.sel = null; g.history = []; g.secs = 0; g.penalty = 0; g.hints = 0; g.shuffles = 0; g.run = 0; g.cheer = 0;
      hud = {};
      fx.clear();
      el.toast.hidden = el.msg.hidden = true;
      el.screen.hidden = true;
      g.state = 'play';
      build();
      g.ready = performance.now() + dealIn();
      renderHud();
      last = performance.now();
      clearInterval(timer); clearInterval(blinkTimer);
      timer = setInterval(tickClock, 250);
      if (!still) blinkTimer = setInterval(blink, 420);
      run();
    }
    // Somebody on the table blinks
    function blink() {
      if (g.state !== 'play' || document.visibilityState !== 'visible') return;
      const up = g.tiles.filter(t => !t.gone && t !== g.sel), t = up[rnd(up.length)];
      if (!t) return;
      look(t, null, true);
      setTimeout(() => { if (alive && t.el) look(t); }, 130);
    }

    function tickClock() {
      const now = performance.now();
      // A locked phone or a long pause doesn't count, and nor does the deal
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      if (g.state === 'play' && document.visibilityState === 'visible' && now > g.ready) g.secs += dt;
      renderHud();
    }

    // Somebody tapped a stuck tile: wobble it, and show what's holding it in
    function stuckTile(t) {
      sound.play('nope');
      const on = g.tiles.filter(o => !o.gone && o.l === t.l + 1 && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2);
      const by = on.length ? on : g.tiles.filter(o => !o.gone && o.l === t.l && Math.abs(o.x - t.x) === 2 && Math.abs(o.y - t.y) < 2);
      const flick = (b, cls, ms) => { b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls); setTimeout(() => b.classList.remove(cls), ms); };
      flick(t.el, 'nope', 360);
      by.forEach(o => flick(o.el, 'jam', 700));
      look(t, 'sad');
      setTimeout(() => { if (alive && t.el) look(t); }, 700);
      toast(on.length ? "I'm stuck. Something's sitting on me." : "I'm stuck. Free up one of my sides.", 1700, facePic(t.face, 'sad'));
    }

    function tap(t) {
      if (g.state !== 'play' || t.gone) return;
      sound.init();
      if (!isFree(t, g.tiles)) { stuckTile(t); return; }
      if (!g.sel) { g.sel = t; sound.play('clack', { rate: 1.1 }); buzz(6); paint(); return; }
      if (g.sel === t) { g.sel = null; sound.play('tap'); paint(); return; }
      if (g.sel.face !== t.face) { g.sel = t; sound.play('clack', { rate: 1.1 }); buzz(6); paint(); return; }
      // A pair
      const a = g.sel, b = t, f = FACE[a.face], now = performance.now();
      g.sel = null;
      a.gone = b.gone = true;
      g.history.push([a, b]);
      clearHint();
      g.run = now - g.runAt < 5000 ? g.run + 1 : 1; g.runAt = now;
      buzz(20);
      clap(a, b);
      if (Math.random() < 0.6) toast(f.quip, 1700, facePic(a.face, f.mood));
      paint();
      renderHud();
      if (g.tiles.every(x => x.gone)) { win(); return; }
      if (!findPair(g.tiles)) stuck();
    }

    // The pair fly at each other, bump and shatter
    function clap(a, b) {
      const A = mid(a), B = mid(b), y = (A.y + B.y) / 2, first = A.x <= B.x ? a : b, n = g.run;
      // Never so close to the edge that half of it happens off the table
      const x = Math.max(tw, Math.min(el.board.clientWidth - tw, (A.x + B.x) / 2));
      const done = () => {
        [a, b].forEach(t => { if (t.anim) { t.anim.onfinish = null; t.anim.cancel(); t.anim = null; } if (t.gone && t.el) t.el.hidden = true; });
        const o = off();
        fx.burst('puff', x + o.x, y + o.y, 6, { speed: 8, size: 0.6, life: 0.5, grav: 0, drag: 3, col: '#FFF8EC' });
        fx.burst('bit', x + o.x, y + o.y, 9, { speed: 15, size: 0.3, life: 0.8, cols: ['#FFFDF6', '#F0E0C2', '#E9B95C'] });
        fx.burst('star', x + o.x, y + o.y, 5, { speed: 13, size: 0.42, life: 0.8, col: '#F5C842' });
        fx.ring(x + o.x, y + o.y, 3, '#FFFFFF', 0.35);
        const cheer = { 3: 'On a roll!', 5: 'Explosive!', 8: 'Unstoppable!', 12: 'Call a plumber!' }[n];
        if (cheer) fx.say(cheer, Math.max(80, Math.min(el.stage.clientWidth - 80, x + o.x)), y + o.y - tw * 0.4, { size: 1.3, life: 1.2 });
        sound.play('clack', { rate: 0.8 }); sound.climb('pop', Math.min(12, n - 1)); sound.play(FACE[a.face].snd, { delay: 0.05, vol: 0.75 });
        run();
      };
      if (still || !a.el.animate) { done(); return; }
      [a, b].forEach(t => {
        const s = t === first ? -1 : 1, dx = x - mid(t).x + s * tw * 0.42, dy = y - mid(t).y;
        t.el.classList.remove('on', 'nope', 'jam');
        t.anim = t.el.animate([
          { transform: t === a ? 'translate(-3px, -7px) rotate(-3deg) scale(1.05)' : 'none' },
          { transform: `translate(${dx * 0.45 + s * tw * 0.5}px, ${dy * 0.45 - th * 0.34}px) rotate(${s * 14}deg) scale(1.2)`, offset: 0.55, easing: 'cubic-bezier(.6,0,1,.7)' },
          { transform: `translate(${dx}px, ${dy}px) rotate(${s * -5}deg) scale(1.12)` },
        ], { duration: 330, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' });
        t.shown = ''; look(t, 'glee');
      });
      sound.play('whoosh', { vol: 0.4, rate: 1.4 });
      a.anim.onfinish = done;
    }

    // Nothing left to match: down the drain it all goes, and back up in a fresh, solvable order
    const drain = t => { const m = mid(t); return { x: el.board.clientWidth / 2 - m.x, y: el.board.clientHeight / 2 - m.y }; };
    function stuck() {
      g.state = 'shuffling';
      clearHint();
      renderHud();
      const live = g.tiles.filter(t => !t.gone);
      endTimer = setTimeout(() => {
        if (!alive) return;
        K.ui.flash(el.msg, 'Clogged!', 'bad', 1500, '26%');
        toast('No pairs left. Time for a flush and a shuffle.', 2300, K.pic('plunger', 30, { mood: 'glee' }));
        sound.play('flush');
        if (!still) {
          el.board.insertAdjacentHTML('beforeend', K.pic(whirl, Math.round(Math.min(el.board.clientWidth, el.board.clientHeight) * 0.62), {}, 'md-whirl').replace('gik-i', 'md-whirl'));
          live.forEach(t => {
            const d = drain(t);
            move(t.el, [
              { transform: 'none' },
              { transform: `translate(${d.x * 0.5 - d.y * 0.45}px, ${d.y * 0.5 + d.x * 0.45}px) rotate(200deg) scale(0.75)`, offset: 0.55 },
              { transform: `translate(${d.x}px, ${d.y}px) rotate(560deg) scale(0)` },
            ], { duration: 720, delay: 180 + rnd(140), easing: 'ease-in', fill: 'both' });
          });
        }
        endTimer = setTimeout(() => {
          if (!alive) return;
          g.tiles.forEach(t => t.el.getAnimations && t.el.getAnimations().forEach(a => { if (a !== t.anim) a.cancel(); }));
          reshuffle();
          live.forEach((t, i) => {
            const d = drain(t);
            move(t.el, [{ transform: `translate(${d.x}px, ${d.y}px) rotate(-300deg) scale(0)` }, { transform: 'none' }],
              { duration: 480, delay: i * Math.min(16, 500 / live.length), easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' });
            if (i % 3 === 0) sound.play('clack', { delay: 0.3 + i * 0.016, vol: 0.4, rate: 0.85 + Math.random() * 0.35 });
          });
          setTimeout(() => el.board.querySelectorAll('.md-whirl').forEach(w => w.remove()), 200);
          g.state = 'play';
          last = performance.now();
          renderHud();
        }, still ? 1200 : 1060);
      }, still ? 0 : 420);
    }
    function reshuffle() {
      const live = g.tiles.filter(t => !t.gone);
      const pairs = [];
      const byFace = {};
      live.forEach(t => { byFace[t.face] = (byFace[t.face] || 0) + 1; });
      Object.entries(byFace).forEach(([f, n]) => { for (let k = 0; k < n / 2; k++) pairs.push(f); });
      deal(g.tiles, pairs);
      g.shuffles++;
      g.history = []; // old moves don't line up with the new faces
      g.sel = null;
      paint();
    }

    function hint() {
      if (g.state !== 'play') return;
      sound.init();
      const p = findPair(g.tiles);
      if (!p) { stuck(); return; }
      clearHint();
      const o = off();
      p.forEach(t => {
        t.el.classList.add('hint');
        fx.burst('puff', mid(t).x + o.x, mid(t).y + o.y - th * 0.4, 3, { speed: 4, arc: 2, size: 0.42, life: 0.7, grav: -6, drag: 2, col: '#D4F07A' });
      });
      run();
      hintTimer = setTimeout(clearHint, 3500);
      g.penalty += HINT_SECS; g.hints++;
      sound.play('fart');
      fx.say('+' + HINT_SECS + 's', el.stage.clientWidth * 0.25, el.stage.clientHeight - 18, { size: 1, col: '#FF9440' });
      renderHud();
    }

    function undo() {
      if (g.state !== 'play' || !g.history.length) return;
      const [a, b] = g.history.pop(), A = mid(a), B = mid(b), x = (A.x + B.x) / 2, y = (A.y + B.y) / 2;
      sound.init();
      [a, b].forEach(t => {
        t.gone = false;
        if (t.anim) { t.anim.onfinish = null; t.anim.cancel(); t.anim = null; }
        t.el.hidden = false; t.shown = '';
        move(t.el, [{ transform: `translate(${x - mid(t).x}px, ${y - mid(t).y}px) rotate(180deg) scale(0)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.35,.4,1)' });
      });
      g.sel = null; g.run = 0; hud.n = 0;
      clearHint();
      sound.play('plunge'); sound.play('clack', { delay: 0.28 });
      paint();
      renderHud();
    }

    // ── SCREENS ──
    const progress = () => K.load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    const starsFor = (L, secs) => secs <= L.par ? 3 : secs <= L.par * 2 ? 2 : 1;

    function titleScreen() {
      g.state = 'title';
      clearInterval(timer); clearInterval(blinkTimer);
      clearTimeout(endTimer);
      const p = progress();
      const open = i => preview || i <= p.unlocked;
      const pic = (k, name, desc) => `<div>${K.pic(demo, 116, { k }, 'md-demo')}<b style="color:${k ? '#ff9440' : '#8be39d'}">${name}</b><span>${desc}</span></div>`;
      K.ui.show(el.screen, `
        <div class="md-hero"><img class="game-hero-art gik-idle" src="icons/games/mah-dung.svg" alt="" width="112" height="112"></div>
        <div class="md-title gik-title">Mah-Dung</div>
        <div class="md-sub">Match the tiles, clear the bog</div>
        <div class="md-levels">
          ${LEVELS.map((L, i) => `<button type="button" class="md-level" data-lv="${i}" ${open(i) ? '' : 'disabled'}>
            <div class="md-level-n gik-num">${i + 1}</div>
            <div class="md-level-t"><b>${L.name}</b><span>${open(i) ? L.sub + (p.best[i] ? ' · best ' + clock(p.best[i]) : '') : 'Clear level ' + i + ' first'}</span></div>
            ${p.stars[i] ? K.ui.stars(p.stars[i]) : ''}
            ${open(i) ? `<div class="md-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="md-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
          </button>`).join('')}
        </div>
        <div class="md-box" style="margin-top:8px">
          <div class="md-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="md-instr-text">Tap two matching tiles to clear them. Clear the whole stack to win. You can only take a tile that's free:</div>
          <div class="md-demo">${pic(0, 'Free', 'one side open')}${pic(1, 'Stuck', 'boxed in')}${pic(2, 'Stuck', 'one on top')}</div>
          <div class="md-instr-text">Every stack can be cleared. Hint shows a pair but adds ${HINT_SECS} seconds. No pairs left? The stack gets shuffled for you.</div>
        </div>`);
      el.screen.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lv); });
    }

    function win() {
      g.state = 'won';
      clearInterval(timer); clearInterval(blinkTimer);
      renderHud();
      const total = Math.round(g.secs + g.penalty);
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
        el.toast.hidden = true;
        fx.clear();
        g.cheer = 0.001;
        K.ui.flash(el.msg, 'Bog cleared!', 'good', 1500, '20%');
        sound.play('flush'); sound.play('sparkle', { delay: 0.2 });
        const w = el.stage.clientWidth, h = el.stage.clientHeight;
        fx.burst('conf', w / 2, h * 0.5, 50, { speed: 32, size: 0.34, life: 1.6, grav: 14, drag: 1, cols: K.PARTY });
        fx.burst('drop', w / 2, h * 0.5, 14, { speed: 22, size: 0.3, life: 0.9, col: '#8FD6FF', arc: 2.4 });
        run();
        endTimer = setTimeout(() => { if (alive) { g.cheer = 0; endScreen(); } }, 1550);
      }, still ? 0 : 420);

      function endScreen() {
        sound.play('win');
        K.ui.show(el.screen, `
          <div class="md-hero" data-hero></div>
          <div class="md-title gik-title">Bog Cleared!</div>
          <div class="md-sub">Level ${g.lv + 1} · ${g.L.name}</div>
          ${K.ui.bigStars(stars)}
          <div class="md-box md-grid">
            <div><div class="md-lbl">Time</div><div class="md-val">${clock(total)}</div></div>
            <div><div class="md-lbl">Paid to play</div><div class="md-val green">${paid}</div></div>
            <div><div class="md-lbl">Hints</div><div class="md-val">${g.hints ? g.hints + ' · +' + g.hints * HINT_SECS + 's' : 'None'}</div></div>
            <div><div class="md-lbl">Level record?</div><div class="md-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'YES!' : 'Nah · ' + clock(p.best[g.lv])}</div></div>
          </div>
          ${more ? `<button type="button" class="md-btn gik-chunk" data-next>${K.ui.icon('play')} Next level</button>` : ''}
          <button type="button" class="md-btn ${more ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} New stack</button>
          <button type="button" class="md-link" data-levels>${K.ui.icon('levels')}All levels</button>
          <button type="button" class="md-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`);
        // A pair of tiles, high-fiving for ever
        K.ui.hero(el.screen.querySelector('[data-hero]'), 124, (c, t) => {
          const q = Math.sin(t * 7), hit = Math.max(0, q);
          [[-1, 'roll'], [1, 'poo']].forEach(([s, id]) => {
            c.save();
            c.translate(100 + s * (58 - hit * 13), 112 - Math.abs(Math.cos(t * 7)) * 12); c.rotate(s * (0.16 - hit * 0.22));
            c.translate(-42, -54); slab(c, 80, 104, 11, { on: s > 0 });
            c.translate(2, 14); c.scale(0.38, 0.38); drawFace(c, id, { mood: 'glee' });
            c.restore();
          });
          if (hit > 0.75) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5; K.at(c, 100 + Math.cos(a) * 52, 66 + Math.sin(a) * 44, 26, x => art.star(x)); }
        });
        K.ui.party(el.screen);
        const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
        if (more) on('[data-next]', () => startLevel(g.lv + 1));
        on('[data-again]', () => startLevel(g.lv));
        on('[data-levels]', () => { sound.play('pop'); titleScreen(); });
        on('[data-exit]', () => opts.onExit && opts.onExit());
      }
    }

    function onKey(e) { if (e.key === 'Escape' && opts.onExit) opts.onExit(); }
    function onVisible() { last = performance.now(); }

    el.hint.onclick = hint;
    el.undo.onclick = undo;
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
        clearInterval(timer); clearInterval(blinkTimer);
        clearTimeout(toastTimer);
        clearTimeout(hintTimer);
        clearTimeout(endTimer);
        clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, tap, start: startLevel, findPair, isFree, hint, undo, stuck, drawFace, FACES },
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

  window.MahDung = { mount, LEVELS, deal, isFree };
})();
