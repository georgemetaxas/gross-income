// ══ BACKED UP ══
// You're Dazza the plumber. The dunny is about to flush and the pipes are all over the shop.
// Tap a pipe to twist it and line up a run from the dunny (top) to the drain (bottom)
// before the sludge gets there. Leave a gap and she blows: poo (and a bit of wee) all over the screen.
// Loaded only when someone opens it. Art, sound and effects come from games/kit.js.
//
// window.BackedUp.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K;

  // Add a job by adding a line. head = seconds before the flush, tile = seconds the sludge
  // takes per pipe, roots = dead squares, rusty = seized pipes that won't twist.
  const LEVELS = [
    { name: 'Blocked Dunny', cols: 5, rows: 6, head: 9, tile: 1.7, roots: 0, rusty: 0, sub: '5×6 · nice and slow' },
    { name: 'Share House', cols: 5, rows: 7, head: 8, tile: 1.5, roots: 0, rusty: 0, sub: '5×7 · five blokes, one loo' },
    { name: 'Tree Roots', cols: 6, rows: 7, head: 8, tile: 1.4, roots: 5, rusty: 0, sub: '6×7 · roots in the line' },
    { name: 'Rusty Reno', cols: 6, rows: 8, head: 7, tile: 1.3, roots: 3, rusty: 3, sub: '6×8 · seized pipes' },
    { name: 'Half-Time Rush', cols: 6, rows: 8, head: 6, tile: 1.1, roots: 5, rusty: 3, sub: '6×8 · the whole pub at once' },
    { name: 'Curry Night', cols: 7, rows: 8, head: 6, tile: 1.0, roots: 7, rusty: 4, sub: '7×8 · God help us' },
  ];
  // Where each job is. wall = the room above the floor (see paintWall), slab = the floor,
  // soil = top and bottom of the ground, left and right = what's standing about (names from PROPS)
  const SITES = [
    { wall: 'tiles', a: '#CDEBF7', b: '#8FC3DB', slab: ['#FFFFFF', '#B9CBD6'], soil: ['#A56C3B', '#55331A'], left: 'basin', right: 'roll' },
    { wall: 'tiles', a: '#D5DBA0', b: '#A2AA62', slab: ['#C9B083', '#8E7448'], soil: ['#9A6A3E', '#4C3019'], left: 'cans', right: 'pizza' },
    { wall: 'garden', a: '#7CCBF2', b: '#DDF5FF', slab: ['#86D46C', '#4C9E45'], soil: ['#9C6436', '#4A2B14'], left: 'tree', right: 'gnome' },
    { wall: 'studs', a: '#E9D3AC', b: '#C89F66', slab: ['#CFD6DB', '#8F9BA4'], soil: ['#A8643E', '#532C18'], left: 'ladder', right: 'paint' },
    { wall: 'planks', a: '#3E8A62', b: '#23563C', slab: ['#B9743A', '#74431B'], soil: ['#8E5B34', '#432813'], left: 'keg', right: 'footy' },
    { wall: 'paper', a: '#C9383F', b: '#8C1F2C', slab: ['#F5C842', '#B5830F'], soil: ['#A05A2E', '#4B2410'], left: 'curry', right: 'chilli' },
  ];
  const FAST = 6; // how much quicker the sludge runs once you hit Flush it
  const PROGRESS_KEY = 'gi.backedup.v1';
  const OUT = '#3F230C', DARK = '#1A1208', MUCK = ['#A9642F', '#6E3E1A'], WEE = ['#FFE96B', '#E3B411'];
  // Sides: 0 north, 1 east, 2 south, 3 west
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  // Dazza's one-liners
  const SAY = {
    start: ["Twist 'em into line before she flushes.", "Dunny to drain. Don't muck about.", "Righto. Tap a pipe to twist it."],
    roots: ['Tree roots. Go round them.', "Roots in the line. Classic."],
    rusty: ["Green ones are seized. Work round 'em.", 'Rusty pipes won\'t budge, mate.'],
    flow: ['Here she comes!', "She's away!", 'Incoming!'],
    danger: ['Twist that one, quick!', 'That one! THAT ONE!', 'Mate. MATE. The pipe!'],
    linked: ["She's connected. Flush it!", 'Beauty. Send it!'],
    fast: ['Sending it!', 'Hold your nose!'],
    seized: ['Seized solid, that one.', "Won't budge. Go round."],
    win: ["Beauty. I'll send the invoice.", 'Too easy.', "She's flowing like a dream."],
  };
  const BURSTS = [
    "That's a hazmat job now.",
    "Don't. Touch. Anything.",
    'The carpet was new, too.',
    "You're wearing most of it.",
    "I'd open a window. All of them.",
  ];
  // Branch previews unlock every job so they can all be tested
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  // ── ART ──
  // Drawn in the arcade's 200 × 200 cartoon box
  const SKIN = ['#F6C9A0', '#DFA273'];
  // A splat with fat, uneven arms. seed keeps it the same shape every time.
  function splat(c, x, y, r, fill, seed, lw) {
    const n = 9, h = k => ((k * 37 + seed * 53 + 11) % 29) / 29, pts = [], step = K.TAU / n;
    for (let i = 0; i < n; i++) {
      const t = step * (i + h(i) * 0.4), out = r * ((i + seed) % 3 ? 1.02 + h(i + 5) * 0.22 : 1.36 + h(i + 9) * 0.26), w = 0.15 + h(i + 3) * 0.07;
      for (const [q, k] of [[-w, out], [w, out], [step * 0.52, r * 0.72]]) pts.push([x + Math.cos(t + q) * k, y + Math.sin(t + q) * k]);
    }
    const p = new Path2D(), mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
    p.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((q, i) => p.quadraticCurveTo(q[0], q[1], ...mid(q, pts[(i + 1) % pts.length])));
    p.closePath();
    K.art.ink(c, p, fill, y - r, y + r, lw == null ? 6 : lw);
    K.art.shine(c, x - r * 0.34, y - r * 0.42, r * 0.24, r * 0.09, 0.5, -0.5);
  }
  // Dazza. up = plunger raised (0 to 1), wave = the spanner arm, muck = covered in it
  function dazza(c, o) {
    o = o || {};
    const { ink, line, oval, box, shine, eyes, face, mouth } = K.art, mood = o.mood || 'happy', up = o.up || 0, wave = o.wave || 0;
    c.save(); c.translate(100, 186); c.scale(0.76, 0.76); c.translate(-100, -248);
    const limb = (d, w, k) => { line(c, d, OUT, w + 11); line(c, d, k, w); };
    for (const s of [-1, 1]) { box(c, 100 + s * 22 - 11, 194, 22, 44, 9, SKIN, 6); oval(c, 100 + s * 26, 243, 22, 9, ['#7BD88F', '#3C9A58'], 6); oval(c, 100 + s * 26, 238, 15, 7, SKIN[0], 5); }
    // Spanner arm
    c.save(); c.translate(146, 138); c.rotate(-wave); c.translate(-146, -138);
    limb('M172 152 L188 196', 10, '#C9D8E2'); ink(c, 'M176 208 A18 18 0 1 0 204 204 L192 208 L190 198 Z', K.TONES.steel, 184, 222, 6);
    limb('M146 138 Q168 142 172 158', 19, '#E9B48A'); oval(c, 173, 160, 12, 12, SKIN[0], 5);
    c.restore();
    ink(c, 'M52 176 L148 176 L150 212 L106 212 L100 198 L94 212 L50 212 Z', ['#4A82BC', '#264E79'], 176, 212, 6);
    oval(c, 100, 182, 45, 17, SKIN, 6); oval(c, 100, 187, 3, 3, OUT);
    ink(c, 'M46 150 Q40 108 76 104 L124 104 Q160 108 154 150 Q156 182 100 180 Q44 182 46 150 Z', ['#FFA63D', '#E87010'], 104, 182, 6);
    for (const [x, y, w, h] of [[62, 107, 11, 34], [127, 107, 11, 34], [47, 140, 106, 12]]) { box(c, x, y, w, h, 2, ['#FFFFFF', '#D7E2A0'], 3); }
    ink(c, 'M86 104 L100 126 L114 104', SKIN, 104, 126, 6);
    // Plunger arm
    c.save(); c.translate(54, 138); c.rotate(0.12 - up * 0.32); c.translate(-54, -138 - up * 12);
    limb('M30 132 L22 46', 7, '#E2AE74'); ink(c, 'M-6 44 Q-4 10 22 10 Q48 10 50 44 Q22 54 -6 44 Z', K.TONES.red, 10, 50, 6); shine(c, 10, 25, 7, 3, 0.6, -0.5);
    limb('M54 138 Q30 140 30 118', 19, '#E9B48A'); oval(c, 29, 114, 12, 12, SKIN[0], 5);
    c.restore();
    for (const s of [-1, 1]) oval(c, 100 + s * 46, 74, 10, 11, SKIN, 6);
    ink(c, 'M56 70 Q56 110 100 112 Q144 110 144 70 Q144 30 100 30 Q56 30 56 70 Z', SKIN, 30, 112, 6);
    for (const s of [-1, 1]) oval(c, 100 + s * 29, 90, 9, 5, '#F08A7A');
    face(c, 100, 66, 1, { mood, gap: 38, look: o.look, shut: o.shut, skin: '#E2A77C', mouth: false });
    const jaw = { happy: 'grin', glee: 'laugh', wow: 'o', scared: 'wobble', sad: 'sad', strain: 'grit', dizzy: 'wobble', smug: 'smirk' }[mood] || 'grin';
    mouth(c, 100, 99, 34, 10 + (o.talk || 0) * 5, o.talk && jaw === 'grin' ? 'laugh' : jaw);
    ink(c, 'M100 88 Q84 78 66 92 Q71 105 100 96 Q129 105 134 92 Q116 78 100 88 Z', ['#9A5C2C', '#5E3413'], 80, 104, 5);
    oval(c, 100, 82, 14, 11, ['#F7AE93', '#E07F66'], 5); shine(c, 95, 78, 4.5, 2.6, 0.7);
    // Hard hat, poo badge
    ink(c, 'M52 52 Q54 12 100 12 Q146 12 148 52 Q100 40 52 52 Z', K.TONES.gold, 12, 52, 6); ink(c, 'M138 45 Q176 40 184 56 Q160 64 140 57 Z', K.TONES.gold, 40, 62, 6);
    line(c, 'M80 15 Q74 28 74 44 M120 15 Q126 28 126 44', '#C98A00', 4, 0.8); shine(c, 68, 28, 5, 9, 0.7, 0.5);
    ink(c, 'M100 16 Q107 23 104 29 L111 30 Q115 38 109 40 L91 40 Q85 38 89 30 L96 29 Q99 23 100 16 Z', MUCK, 16, 40, 3);
    if (o.muck) {
      splat(c, 74, 46, 19, MUCK, 2, 5); splat(c, 128, 142, 19, MUCK, 5, 5); splat(c, 66, 164, 11, MUCK, 7, 4); splat(c, 120, 60, 9, WEE, 3, 4); splat(c, 142, 24, 9, MUCK, 4, 4);
      for (const [x, y, h] of [[70, 56, 22], [80, 54, 12], [131, 152, 24], [122, 150, 12]]) { line(c, `M${x} ${y} L${x} ${y + h}`, OUT, 13); line(c, `M${x} ${y} L${x} ${y + h}`, MUCK[1], 6); }
    }
    c.restore();
  }
  // The sludge. Goes down like it's a waterslide.
  function sludgy(c, o) {
    o = o || {};
    const { ink, line, oval, shine, face } = K.art, a = o.arms == null ? 1 : o.arms, w = o.wag || 0;
    for (const s of [-1, 1]) { const d = `M${100 + s * 56} 116 Q${100 + s * 84} ${108 - a * 20} ${100 + s * (82 + w * s * 6)} ${112 - a * 78}`; line(c, d, OUT, 24); line(c, d, '#8A4F22', 11); oval(c, 100 + s * (82 + w * s * 6), 108 - a * 78, 13, 13, MUCK[0], 6); }
    ink(c, 'M100 14 Q122 34 114 54 Q174 58 176 112 Q176 178 100 180 Q24 178 24 112 Q26 58 86 54 Q104 40 100 14 Z', MUCK, 14, 180, 9);
    shine(c, 58, 78, 15, 7, 0.5, -0.5);
    for (const [x, y] of [[50, 140], [146, 146], [128, 160]]) oval(c, x, y, 7, 6, ['#FFE36B', '#E8A100'], 3.5);
    face(c, 100, 102, 1.25, { mood: o.mood || 'glee', look: o.look, shut: o.shut, skin: '#B97038' });
    // Goggles, up on the forehead
    line(c, 'M34 74 Q100 40 166 74', OUT, 13); line(c, 'M34 74 Q100 40 166 74', '#E5484D', 5);
    for (const s of [-1, 1]) { oval(c, 100 + s * 23, 58, 18, 14, ['#BDEBFF', '#4FA9DB'], 6); shine(c, 100 + s * 23 - 5, 54, 5, 3, 0.9, -0.4); }
  }
  // Lives down there. Loves a good flush.
  function rat(c, o) {
    o = o || {};
    const { ink, line, oval, shine, face } = K.art, cheer = o.cheer || 0;
    line(c, 'M150 150 Q196 150 190 108', OUT, 13); line(c, 'M150 150 Q196 150 190 108', '#F0A6B4', 5);
    for (const s of [-1, 1]) { oval(c, 100 + s * 40, 42, 26, 26, ['#B9AEBC', '#86798C'], 7); oval(c, 100 + s * 40, 44, 14, 14, '#F5B4C2'); }
    ink(c, 'M52 160 Q44 60 100 50 Q156 60 148 160 Z', ['#C2B7C6', '#83768A'], 50, 160);
    for (const s of [-1, 1]) { const d = `M${100 + s * 40} 120 Q${100 + s * 66} ${122 - cheer * 24} ${100 + s * 66} ${136 - cheer * 84}`; line(c, d, OUT, 23); line(c, d, '#A396AA', 10); }
    face(c, 100, 84, 0.98, { mood: o.mood || 'cheeky', look: o.look, shut: o.shut, skin: '#9C8FA3', mouth: false });
    oval(c, 100, 108, 24, 15, ['#E9DFEC', '#BFB2C5'], 5); oval(c, 100, 102, 8, 6, '#E4788F', 4);
    line(c, 'M74 106 L50 100 M74 112 L50 114 M126 106 L150 100 M126 112 L150 114', OUT, 3.5);
    if (cheer > 0.4) oval(c, 100, 122, 9, 8, DARK, 4); else { ink(c, 'M94 118 L94 129 L106 129 L106 118 Z', '#fff', 0, 0, 3.5); }
    // Rubber ring
    oval(c, 100, 160, 78, 26, ['#FF8A7A', '#D23A36'], 8);
    for (const x of [40, 82, 124, 160]) { c.save(); c.beginPath(); c.ellipse(100, 160, 75, 23, 0, 0, K.TAU); c.clip(); c.fillStyle = '#fff'; c.fillRect(x - 9, 130, 18, 60); c.restore(); }
    oval(c, 100, 152, 50, 11, '#7E7286', 6); shine(c, 60, 150, 12, 3.5, 0.7, -0.2);
  }
  // Roots in the line, and not sorry about it
  function roots(c, o) {
    const { ink, line, eyes, mouth } = K.art;
    for (const d of ['M16 28 Q90 70 176 178', 'M178 22 Q104 90 20 172', 'M8 112 Q100 128 194 92', 'M96 6 Q84 90 116 196']) { line(c, d, OUT, 31); line(c, d, '#A87B45', 17); line(c, d, '#C99A5E', 5, 0.7); }
    ink(c, 'M100 52 Q152 48 156 100 Q154 152 100 152 Q46 152 44 100 Q48 50 100 52 Z', ['#C0905A', '#7C5529'], 50, 152, 8);
    for (const [x, y, r] of [[166, 34, -0.6], [24, 158, 0.5], [40, 44, 0.8]]) { c.save(); c.translate(x, y); c.rotate(r); ink(c, 'M-22 0 Q0 -20 24 0 Q0 18 -22 0 Z', K.TONES.leaf, -14, 14, 6); c.restore(); }
    K.art.face(c, 100, 92, 1, Object.assign({ mood: 'angry', skin: '#B08350' }, o));
  }
  // What's lying about at each job
  const PROPS = {
    basin(c) {
      const { ink, box, oval, line, shine } = K.art;
      box(c, 56, -40, 88, 104, 14, ['#E9F9FF', '#A8D8EC'], 9); shine(c, 82, -6, 7, 26, 0.9, 0.5);
      box(c, 82, 126, 36, 60, 6, K.TONES.por, 8); ink(c, 'M24 100 L176 100 Q174 142 132 146 L68 146 Q26 142 24 100 Z', K.TONES.por, 100, 146, 8); line(c, 'M100 98 L100 78 Q100 68 118 70 L122 82', OUT, 19); line(c, 'M100 98 L100 78 Q100 68 118 70 L122 82', '#C9D8E2', 8);
    },
    cans(c) { for (const [x, y, k] of [[52, 126, 0], [104, 126, 1], [150, 126, 2], [78, 66, 2], [128, 66, 0]]) { K.art.box(c, x - 21, y, 42, 60, 8, [K.TONES.gold, K.TONES.leaf, K.TONES.red][k], 7); K.art.oval(c, x, y + 3, 19, 6, '#E8EEF2', 5); K.art.box(c, x - 18, y + 22, 36, 17, 2, '#FFF8EC', 4); } },
    pizza(c) { c.save(); c.translate(0, 14); K.art.pizza(c, { plain: 1 }); c.restore(); },
    roll(c) { K.art.roll(c, { mood: 'smile', shut: 0 }); },
    tree(c) {
      K.art.ink(c, 'M78 60 L66 192 L136 192 L122 60 Z', K.TONES.wood, 60, 192, 8); K.art.puffs(c, [[42, 30, 44], [158, 30, 42], [64, -28, 46], [138, -30, 44], [100, -58, 40], [100, 16, 56]], K.TONES.leaf, -96, 74, 8);
      for (const [x, y] of [[56, -14], [120, -44], [146, 24], [84, 28]]) K.art.oval(c, x, y, 10, 10, K.TONES.red, 5);
    },
    gnome(c) {
      const { ink, oval, eyes } = K.art;
      ink(c, 'M56 186 L62 116 L138 116 L144 186 Z', K.TONES.blue, 116, 186, 8); ink(c, 'M52 104 Q100 78 148 104 Q142 170 100 176 Q58 170 52 104 Z', ['#FFFFFF', '#D9DEE4'], 90, 176, 8);
      oval(c, 100, 92, 44, 30, SKIN, 7); ink(c, 'M48 82 Q74 -6 122 -16 Q116 30 152 82 Q100 62 48 82 Z', K.TONES.red, -16, 82, 8); eyes(c, 100, 90, 32, 10, 12, { look: [-0.5, 0.2] }); oval(c, 100, 106, 12, 10, ['#F7AE93', '#E07F66'], 5);
    },
    ladder(c) { const { line } = K.art, d = 'M62 188 L82 -46 M146 188 L122 -46 M66 146 L142 146 M70 100 L138 100 M74 54 L133 54 M78 8 L128 8'; line(c, d, OUT, 22); line(c, d, '#F5C842', 10); },
    paint(c) {
      const { ink, oval, line, box } = K.art;
      box(c, 40, 98, 104, 88, 8, K.TONES.steel, 8); oval(c, 92, 98, 52, 14, ['#FF9CC8', '#D1437F'], 7); ink(c, 'M52 104 L52 140 Q58 150 64 140 L66 122 Q74 114 78 124 L78 158 Q86 168 92 156 L94 110 Z', ['#FF9CC8', '#D1437F'], 104, 166, 5);
      line(c, 'M122 92 L164 22', OUT, 21); line(c, 'M122 92 L164 22', '#E2AE74', 9);
    },
    keg(c) { const { box, line, shine } = K.art; box(c, 34, 60, 132, 126, 22, K.TONES.steel, 8); line(c, 'M36 96 L164 96 M36 150 L164 150', OUT, 7); box(c, 62, 106, 76, 34, 6, K.TONES.gold, 6); box(c, 70, 38, 60, 26, 8, K.TONES.steel, 8); shine(c, 56, 124, 6, 34, 0.7); },
    footy(c) { const { box, line, shine } = K.art; box(c, 40, 142, 120, 18, 6, K.TONES.wood, 7); line(c, 'M58 162 L50 188 M142 162 L150 188', OUT, 17); line(c, 'M58 162 L50 188 M142 162 L150 188', '#C48A4C', 7); c.save(); c.translate(100, 100); c.rotate(-0.35); K.art.oval(c, 0, 0, 64, 40, ['#F0705C', '#A82A22'], 8); line(c, 'M-34 -14 Q0 -28 34 -14', '#fff', 6); line(c, 'M-18 -28 L-14 -12 M0 -31 L0 -15 M18 -28 L14 -12', '#fff', 5); shine(c, -30, -4, 5, 11, 0.5, 0.6); c.restore(); },
    curry(c) { K.art.curry(c, {}); },
    chilli(c) { K.art.chilli(c, {}); },
  };
  // Buried either side of the pipes, where there's room
  const BURIED = [
    c => { const d = 'M56 100 L144 100', k = ['#FFFDF4', '#E2D6BC']; K.art.line(c, d, OUT, 36); for (const [x, y] of [[46, 84], [46, 116], [154, 84], [154, 116]]) K.art.oval(c, x, y, 18, 18, k, 8); K.art.line(c, d, '#F4ECD8', 20); for (const [x, y] of [[48, 88], [48, 112], [152, 88], [152, 112]]) K.art.oval(c, x, y, 13, 13, '#F7F0DE'); },
    c => { const d = 'M34 128 Q58 70 84 112 Q108 150 128 96 Q138 70 162 82'; K.art.line(c, d, OUT, 40); K.art.line(c, d, '#F08FA6', 24); K.art.line(c, d, '#FFC4D0', 7, 0.8); K.art.eyes(c, 158, 74, 20, 10, 12, { look: [0.4, 0.2] }); },
    c => { K.art.ink(c, 'M62 34 L118 34 L118 102 Q172 106 170 150 L62 150 Z', ['#7A8794', '#4B5663'], 34, 150, 9); K.art.box(c, 54, 148, 122, 18, 6, ['#5A4030', '#3A271B'], 8); K.art.line(c, 'M84 66 L116 66 M84 88 L118 88', '#F5EAD6', 7); K.art.shine(c, 74, 54, 5, 15, 0.4); },
    c => { K.art.box(c, 56, 48, 88, 108, 10, K.TONES.steel, 9); K.art.box(c, 56, 72, 88, 56, 0, K.TONES.leaf, 7); K.art.oval(c, 100, 100, 17, 17, ['#FFE36B', '#E8A100'], 5); K.art.oval(c, 100, 48, 44, 13, '#E4EBF0', 8); K.art.line(c, 'M132 42 L160 18', OUT, 10); },
    c => { const { line, oval, ink } = K.art; line(c, 'M62 100 L148 100 M84 76 L84 124 M104 72 L104 128 M124 78 L124 122', OUT, 20); line(c, 'M62 100 L148 100 M84 76 L84 124 M104 72 L104 128 M124 78 L124 122', '#F4ECD8', 8); ink(c, 'M66 70 Q24 74 22 100 Q24 126 66 130 Z', ['#FFFDF4', '#E2D6BC'], 70, 130, 8); oval(c, 48, 94, 7, 7, OUT); ink(c, 'M144 100 L176 74 L168 100 L176 126 Z', ['#FFFDF4', '#E2D6BC'], 74, 126, 8); },
  ];
  // Pictures for the instructions
  function demo(c, o) {
    const { box, line, face } = K.art;
    const pipe = (d, k, wet) => { line(c, d, OUT, 60); line(c, d, k || '#D98543', 42); line(c, d, '#F2B37A', 18); if (wet) { line(c, d, '#4E2A10', 32); line(c, d, '#8A4F22', 24); } };
    c.save(); box(c, 14, 14, 172, 172, 22, ['#7A4A28', '#4A2B14'], 8); c.clip();
    if (o.k === 0) { pipe('M100 0 Q100 100 200 100'); c.restore(); line(c, 'M42 142 A64 64 0 0 1 58 48', OUT, 21); line(c, 'M42 142 A64 64 0 0 1 58 48', '#FFE25A', 10); K.art.ink(c, 'M44 26 L84 42 L52 72 Z', '#FFE25A', 0, 0, 7); return; }
    if (o.k === 1) { pipe('M100 -10 L100 210', 0, 1); c.restore(); K.at(c, 100, 112, 106, x => sludgy(x, { mood: 'glee' }), { bold: 1.1 }); return; }
    pipe('M100 -10 L100 92'); c.restore(); splat(c, 100, 122, 46, MUCK, 3, 8); face(c, 100, 112, 0.9, { mood: 'wow' });
  }

  const CSS = `
  .bu { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .bu-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .bu-stat { flex: 1; min-width: 0; }
  .bu-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .bu-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; }
  .bu-val.green { color: var(--green, #4caf6e); }
  .bu-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .bu-press { display: flex; align-items: center; gap: 8px; margin: 0 2px 6px; flex-shrink: 0; }
  .bu-press .bu-lbl { min-width: 78px; }
  .bu-press-bar { flex: 1; height: 15px; border-radius: 8px; background: #120c05; border: 2px solid ${OUT}; box-shadow: 0 0 0 1px rgba(224,123,0,0.3); overflow: hidden; }
  .bu-press-fill { position: relative; height: 100%; width: 0; border-radius: 6px; background: linear-gradient(#ffb04a, #d96b00); }
  .bu-press-fill::before { content: ''; position: absolute; left: 5px; right: 5px; top: 2px; height: 3px; border-radius: 2px; background: rgba(255,255,255,0.6); }
  .bu-press-fill.hot { background: linear-gradient(#ff8076, #cf2f2f); }
  .bu-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; }
  .bu-stage canvas { display: block; touch-action: none; }
  .bu-bar { display: flex; align-items: flex-end; gap: 6px; flex-shrink: 0; padding-top: 4px; min-height: 82px; }
  .bu-daz { width: 100px; height: 82px; flex-shrink: 0; margin: 0 -24px 0 -6px; position: relative; z-index: 1; pointer-events: none; }
  .bu-say { flex: 1; min-width: 0; align-self: center; position: relative; background: #fff8ec; color: ${OUT}; border: 3px solid ${OUT};
    border-radius: 14px; padding: 8px 10px; font-size: 13px; font-weight: 700; line-height: 1.25; box-shadow: 0 4px 0 rgba(0,0,0,0.3); transform-origin: 0 80%; }
  .bu-say.new { animation: buSay 0.34s cubic-bezier(.2,1.6,.4,1); }
  @keyframes buSay { from { transform: scale(0.5) rotate(-4deg); opacity: 0; } }
  .bu-say::before { content: ''; position: absolute; left: -11px; bottom: 12px; border: 6px solid transparent; border-right-color: ${OUT}; border-left-width: 0; border-right-width: 9px; }
  .bu-say::after { content: ''; position: absolute; left: -6px; bottom: 13px; border: 5px solid transparent; border-right-color: #fff8ec; border-left-width: 0; border-right-width: 7px; }
  .bu-flush { flex-shrink: 0; align-self: center; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208; cursor: pointer;
    font-family: 'Bebas Neue', sans-serif; font-size: 21px; letter-spacing: 2px; line-height: 1; padding: 14px 14px; }
  .bu-flush:disabled { opacity: 0.45; cursor: default; }
  .bu-flush.ready { animation: buReady 0.7s infinite alternate; }
  @keyframes buReady { from { box-shadow: 0 4px 0 #A87808, 0 0 0 0 rgba(245,200,66,0.8); } to { box-shadow: 0 4px 0 #A87808, 0 0 0 10px rgba(245,200,66,0); transform: scale(1.07) rotate(-2deg); } }
  .bu-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .bu-screen > :first-child { margin-top: auto; }
  .bu-screen > :last-child { margin-bottom: auto; }
  .bu-screen[hidden] { display: none; }
  .bu-hero { position: relative; flex-shrink: 0; line-height: 1; }
  .bu-hero canvas { filter: drop-shadow(0 0 24px rgba(245,200,66,0.4)); }
  .bu-hero.mucky canvas { filter: drop-shadow(0 0 24px rgba(224,123,0,0.5)); }
  .bu-hero-say { position: absolute; left: 80%; top: 4px; z-index: 1; white-space: nowrap; background: #fff8ec; color: ${OUT}; border: 3px solid ${OUT};
    border-radius: 14px; padding: 6px 10px; font-size: 13px; font-weight: 700; transform: rotate(4deg); box-shadow: 0 4px 0 rgba(0,0,0,0.3); animation: buSay 0.4s 0.35s cubic-bezier(.2,1.6,.4,1) backwards; }
  .bu-title { font-family: 'Bebas Neue', sans-serif; font-size: min(64px, 15.9vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .bu-title.amber { color: #ff9440; }
  .bu-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .bu-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .bu-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 8px; }
  .bu-demo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 2px 0 10px; text-align: center; }
  .bu-demo img { width: 100%; max-width: 84px; height: auto; margin-bottom: 3px; }
  .bu-demo b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .bu-demo span { font-family: 'DM Mono', monospace; font-size: 10px; line-height: 1.3; color: var(--muted, #a08060); display: block; }
  .bu-levels { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 4px; }
  .bu-level { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; cursor: pointer;
    background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.45); border-radius: 16px; padding: 10px 14px; color: inherit; }
  .bu-level:disabled { opacity: 0.4; cursor: default; border-color: rgba(224,123,0,0.25); }
  .bu-level-n { font-family: 'Bebas Neue', sans-serif; font-size: 34px; color: var(--gold, #f5c842); width: 26px; text-align: center; }
  .bu-level-t { flex: 1; min-width: 0; }
  .bu-level-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .bu-level-t span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .bu-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .bu-play.locked { background: none; color: var(--muted, #a08060); border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .bu-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .bu-grid .bu-val { font-size: min(32px, 7.6vw); }
  /* A paper invoice, torn off the roll */
  .bu-inv { position: relative; width: 100%; max-width: 340px; background: linear-gradient(#fffaf0, #f1e4c8); color: ${OUT}; padding: 12px 18px 18px; margin-bottom: 12px; text-align: left; border-radius: 10px 10px 0 0;
    -webkit-mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 14px 100%; mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 14px 100%; }
  .bu-inv-head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 3px solid ${OUT}; padding-bottom: 5px; margin-bottom: 3px; }
  .bu-inv-head b { font-family: 'Bebas Neue', sans-serif; font-size: 25px; font-weight: 400; letter-spacing: 1px; line-height: 1; }
  .bu-inv-head span { font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 1px; text-transform: uppercase; opacity: 0.75; }
  .bu-inv-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 4px 0; border-bottom: 1.5px dashed rgba(63,35,12,0.3); font-size: 14px; }
  .bu-inv-row b { font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; }
  .bu-inv-row.total { border-bottom: none; padding-top: 7px; }
  .bu-inv-row.total b { font-size: 31px; line-height: 1; color: #1f8a45; }
  .bu-stamp { position: absolute; left: 50%; bottom: 13px; font-family: 'Bebas Neue', sans-serif; font-size: 30px; line-height: 1; letter-spacing: 3px; color: #d6322f; border: 4px solid #d6322f; border-radius: 8px;
    padding: 4px 8px 1px 11px; opacity: 0.8; transform: translateX(-50%) rotate(-13deg); animation: buStamp 0.28s 1s cubic-bezier(.5,0,.8,.5) backwards; }
  @keyframes buStamp { from { transform: translateX(-50%) rotate(-40deg) scale(3.4); opacity: 0; } }
  .bu-quip { font-size: 15px; line-height: 1.4; margin: -4px 0 14px; opacity: 0.9; }
  .bu-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .bu-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .bu-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .bu-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  /* The mess: sits over everything, taps go straight through, a swipe wipes it off */
  .bu-mess { position: absolute; inset: 0; z-index: 5; pointer-events: none; overflow: hidden; border-radius: 12px; }
  .bu-splat { position: absolute; transform: translate(-50%,-50%); transition: opacity 0.3s, transform 0.3s; }
  .bu-splat img { position: relative; display: block; animation: buSplat 0.32s cubic-bezier(.2,1.6,.4,1) both; }
  @keyframes buSplat { from { transform: scale(0.1); } to { transform: scale(1); } }
  .bu-drip { position: absolute; top: 50%; border: 3px solid ${OUT}; border-radius: 99px; height: 0; animation: buDrip 2.6s 0.25s cubic-bezier(.3,.6,.4,1) forwards; }
  @keyframes buDrip { to { height: var(--h); } }
  .bu-splat.wiped { opacity: 0; transform: translate(-50%,-50%) scale(1.25) rotate(8deg); }
  .bu-boom { position: absolute; left: 50%; top: 40%; font-family: 'Bebas Neue', sans-serif; font-size: min(22vw, 96px); line-height: 1; white-space: nowrap;
    color: var(--gold, #f5c842); -webkit-text-stroke: 10px ${OUT}; paint-order: stroke fill; letter-spacing: 2px;
    transform: translate(-50%,-50%) rotate(-7deg); animation: buBoom 1.7s cubic-bezier(.2,1.5,.4,1) forwards; }
  @keyframes buBoom { 0% { transform: translate(-50%,-50%) rotate(-7deg) scale(0.1); opacity: 0; } 18% { transform: translate(-50%,-50%) rotate(-7deg) scale(1.1); opacity: 1; }
    30% { transform: translate(-50%,-50%) rotate(-7deg) scale(1); } 80% { opacity: 1; } 100% { transform: translate(-50%,-50%) rotate(-7deg) scale(1.05); opacity: 0; } }
  .bu-wipe { position: absolute; left: 50%; transform: translateX(-50%); bottom: 6px; padding: 5px 10px; border-radius: 10px; background: rgba(26,18,8,0.88); white-space: nowrap; font-family: 'DM Mono', monospace; font-size: 10px;
    letter-spacing: 1.5px; text-transform: uppercase; color: var(--cream, #f5ead6); text-shadow: 0 1px 4px #000; opacity: 0.85; }
  @media (max-height: 600px) { .bu-inv { padding: 8px 16px 16px; } .bu-inv-row { padding: 1px 0; } .bu-sub { margin: 4px 0 6px; } }
  @media (prefers-reduced-motion: reduce) {
    .bu-splat img, .bu-say.new, .bu-hero-say, .bu-stamp, .bu-flush.ready { animation: none; }
    .bu-drip { animation: none; height: var(--h); }
    .bu-boom { animation: buBoomStill 1.7s forwards; }
    @keyframes buBoomStill { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
  }
  `;

  function injectCss() {
    if (document.getElementById('bu-style')) return;
    const s = document.createElement('style');
    s.id = 'bu-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── PIPES ──
  // A tile is { type: 'I' straight | 'L' bend | 'X' crossover | 'R' roots, rot 0-3, locked, routes: [{a, b}] }.
  // routes are the runs the sludge has taken through it (a crossover can be used twice).
  function opens(t, side) {
    if (t.type === 'X') return true;
    if (t.type === 'I') return side % 2 === t.rot % 2;
    if (t.type === 'L') return side === t.rot || side === (t.rot + 1) % 4;
    return false;
  }
  // Where sludge that comes in on `side` leaves, or -1 if it can't get in
  function exitOf(t, side) {
    if (!opens(t, side)) return -1;
    if (t.type === 'L') return side === t.rot ? (t.rot + 1) % 4 : t.rot;
    if (t.routes.some(r => r.a % 2 === side % 2)) return -1; // that run is already full
    if (t.type !== 'X' && t.routes.length) return -1;
    return (side + 2) % 4;
  }
  function canEnter(t, side) {
    if (!t || t.type === 'R') return false;
    if (t.type !== 'X' && t.routes.length) return false;
    return exitOf(t, side) >= 0;
  }

  // Lays one guaranteed run from a top square to a bottom square, fills the rest with
  // random pipe, then twists everything that isn't seized.
  function generate(L) {
    const { cols, rows } = L, n = cols * rows, rnd = K ? K.rnd : m => Math.floor(Math.random() * m);
    const minLen = rows + Math.floor(cols * 0.8), maxLen = Math.min(Math.floor(n * 0.6), minLen + 5);
    let path = null;
    for (let tries = 0; tries < 300 && !path; tries++) {
      const src = rnd(cols), drain = rnd(cols);
      const seen = new Uint8Array(n), cur = [src];
      seen[src] = 1;
      let budget = 3000;
      const target = (rows - 1) * cols + drain;
      (function walk() {
        const i = cur[cur.length - 1];
        if (i === target) return cur.length >= minLen;
        if (cur.length >= maxLen || budget-- <= 0) return false;
        const r = Math.floor(i / cols), c = i % cols;
        const dirs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
        for (const d of dirs) {
          const rr = r + DY[d], cc = c + DX[d];
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
          const j = rr * cols + cc;
          if (seen[j]) continue;
          seen[j] = 1; cur.push(j);
          if (walk()) return true;
          cur.pop(); seen[j] = 0;
        }
        return false;
      })() && (path = cur.slice());
    }
    if (!path) { // straight down the first column: can't fail
      path = [];
      for (let r = 0; r < rows; r++) path.push(r * cols);
    }
    const tiles = new Array(n).fill(null);
    const dirTo = (a, b) => b === a - cols ? 0 : b === a + 1 ? 1 : b === a + cols ? 2 : 3;
    path.forEach((i, k) => {
      const a = k === 0 ? 0 : (dirTo(path[k - 1], i) + 2) % 4;
      const b = k === path.length - 1 ? 2 : dirTo(i, path[k + 1]);
      if (b === (a + 2) % 4) tiles[i] = { type: Math.random() < 0.12 ? 'X' : 'I', rot: a % 2, locked: false, routes: [], onPath: true };
      else tiles[i] = { type: 'L', rot: (a + 1) % 4 === b ? a : b, locked: false, routes: [], onPath: true };
    });
    const free = [];
    for (let i = 0; i < n; i++) if (!tiles[i]) free.push(i);
    free.sort(() => Math.random() - 0.5);
    for (let k = 0; k < L.roots && free.length; k++) tiles[free.pop()] = { type: 'R', rot: 0, locked: true, routes: [] };
    free.forEach(i => {
      const x = Math.random();
      tiles[i] = { type: x < 0.36 ? 'I' : x < 0.86 ? 'L' : 'X', rot: rnd(4), locked: false, routes: [] };
    });
    // Seized pipes: some on the run (left the right way round) and the same number off it
    const onRun = path.slice(1, -1).filter(i => tiles[i].type !== 'X').sort(() => Math.random() - 0.5);
    for (let k = 0; k < L.rusty && k < onRun.length; k++) tiles[onRun[k]].locked = true;
    const offRun = free.filter(i => tiles[i].type !== 'X');
    for (let k = 0; k < L.rusty && k < offRun.length; k++) tiles[offRun[k]].locked = true;
    tiles.forEach(t => { if (!t.locked) t.rot = rnd(4); });
    return { tiles, src: path[0], drain: path[path.length - 1] - (rows - 1) * cols, len: path.length };
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, clock, pick, rnd, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="bu">
        <div class="bu-hud">
          <div class="bu-stat"><div class="bu-lbl">Job</div><div class="bu-val" data-job>1</div></div>
          <div class="bu-stat"><div class="bu-lbl">Pipes</div><div class="bu-val" data-pipes>0</div></div>
          <div class="bu-stat"><div class="bu-lbl">Paid to play</div><div class="bu-val green" data-paid>$0.00</div></div>
          <button type="button" class="bu-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="bu-press"><div class="bu-lbl" data-presslbl>Pressure</div><div class="bu-press-bar"><div class="bu-press-fill" data-press></div></div></div>
        <div class="bu-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="bu-bar">
          <canvas class="bu-daz" data-daz width="2" height="2"></canvas>
          <div class="bu-say" data-say aria-live="polite"></div>
          <button type="button" class="bu-flush gik-chunk" data-flush>Flush it</button>
        </div>
        <div class="bu-screen" data-screen></div>
        <div class="bu-mess" data-mess></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      wrap: $('.bu'), stage: $('.bu-stage'), canvas: $('.bu-stage canvas'), screen: $('[data-screen]'), mess: $('[data-mess]'), msg: $('[data-msg]'),
      job: $('[data-job]'), pipes: $('[data-pipes]'), paid: $('[data-paid]'),
      press: $('[data-press]'), pressLbl: $('[data-presslbl]'), daz: $('[data-daz]'), say: $('[data-say]'), flush: $('[data-flush]'),
    };
    sound.prime(['start', 'ratchet', 'clonk', 'clunk', 'pop', 'tap', 'glug', 'flush', 'sludge', 'alarm', 'sparkle', 'ding', 'boom', 'splat', 'gulp', 'splash', 'squeak', 'thunk', 'win', 'lose']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d'), dctx = el.daz.getContext('2d');
    const fx = K.fx(20);

    let T = 48, SW = 0, SH = 0, ox = 0, dpr = 1, topH = 0, floorY = 0, sewY = 0, bg = null, base = null, bctx = null, baked = [], spr = null, flow = null;
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], S: SITES[0], tiles: null, src: 0, drain: 0, len: 0,
      phase: 'build', t: 0, secs: 0, head: null, fast: false, count: 0, burst: null, bulge: 0,
      bad: -1, linked: false, warned: -1, down: 0, run: new Map(), path: [], clk: 0, ooze: 0, talk: 0, mood: '', moodT: 0, tick: 0, puff: 0,
    };
    let alive = true, frame = null, last = 0, endTimer = 0, hud = {};
    const hash = i => { let h = Math.imul(i + 1 + g.lv * 977, 0x9E3779B1); h = Math.imul(h ^ h >>> 15, 0x85EBCA6B); h = Math.imul(h ^ h >>> 13, 0xC2B2AE35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

    // ── LAYOUT ──
    function layout() {
      if (!g.tiles) return;
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const { cols, rows } = g.L;
      SW = Math.floor(r.width); SH = Math.floor(r.height);
      // Room above for the dunny and below for the sewer. The room gets most of whatever's left.
      T = clamp(Math.floor(Math.min((SW - 8) / cols, SH / (rows + 1.9))), 24, 88);
      topH = Math.round(T * 1.15 + Math.min((SH - T * (rows + 1.9)) * 0.75, T * 1.7));
      floorY = topH - T * 0.28; sewY = topH + T * rows; ox = Math.round((SW - T * cols) / 2);
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      el.canvas.width = Math.floor(SW * dpr); el.canvas.height = Math.floor(SH * dpr);
      el.canvas.style.width = SW + 'px'; el.canvas.style.height = SH + 'px';
      el.daz.width = 100 * dpr; el.daz.height = 82 * dpr;
      fx.unit = T * 0.5;
      spr = { root: K.spr(T * 1.04 * dpr, roots, { bold: 1.15 }), rootEek: K.spr(T * 1.04 * dpr, c => roots(c, { mood: 'wow' }), { bold: 1.15 }) };
      for (const type of ['I', 'L', 'X']) for (const seized of [0, 1]) spr[type + seized] = pipeSprites(type, seized);
      paintSite();
      base = document.createElement('canvas'); base.width = bg.width; base.height = bg.height;
      bctx = base.getContext('2d'); bctx.drawImage(bg, 0, 0); baked = [];
      draw();
    }
    const cx = i => ox + (i % g.L.cols) * T + T / 2;
    const cy = i => topH + Math.floor(i / g.L.cols) * T + T / 2;
    const neighbour = (i, side) => {
      const c = (i % g.L.cols) + DX[side], r = Math.floor(i / g.L.cols) + DY[side];
      return c < 0 || c >= g.L.cols || r < 0 || r >= g.L.rows ? -1 : r * g.L.cols + c;
    };

    // A pipe in three layers: a glow for when it's joined up, the pipe, and the shine and collars that
    // go over the sludge. Drawn once each, then turned to suit. One unit is one square.
    const PIPE = 1.24;
    function pipeSprites(type, seized) {
      const tone = seized ? ['#4C705C', '#7DA58C', '#B5D2BE'] : ['#AF5C26', '#DE8F4A', '#FBC892'], rim = seized ? ['#D3E5D8', '#6B917C'] : ['#FFDDB0', '#C27234'];
      const layer = paint => { const k = document.createElement('canvas'); k.width = k.height = Math.ceil(T * PIPE * dpr); const c = k.getContext('2d'); c.translate(k.width / 2, k.height / 2); c.scale(T * dpr, T * dpr); c.lineJoin = 'round'; paint(c); return k; };
      const trace = (c, off) => { off = off || 0; c.beginPath(); if (type === 'L') { c.moveTo(off, -0.5); c.quadraticCurveTo(off, -off, 0.5, -off); } else { c.moveTo(off, -0.5); c.lineTo(off, 0.5); if (type === 'X' && !off) { c.moveTo(-0.5, 0); c.lineTo(0.5, 0); } } };
      const stroke = (c, w, col, off) => { trace(c, off); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
      const sides = type === 'X' ? [0, 1, 2, 3] : type === 'I' ? [0, 2] : [0, 1];
      const S = {
        glow: layer(c => { stroke(c, 0.68, '#FFD83D'); }), hot: layer(c => { stroke(c, 0.46, '#FF2D1F'); }),
        body: layer(c => { stroke(c, 0.5, OUT); stroke(c, 0.375, tone[0]); stroke(c, 0.29, tone[1]); stroke(c, 0.12, tone[2]); if (type === 'X') { art.oval(c, 0, 0, 0.235, 0.235, tone[1], 0.06); art.oval(c, 0, 0, 0.13, 0.13, tone[2]); } }),
        top: layer(c => {
          c.lineCap = 'round';
          if (type !== 'X') { c.save(); c.globalAlpha = 0.6; stroke(c, 0.036, '#FFF3DC', -0.152); c.restore(); }
          if (seized) for (const [x, y, r] of type === 'L' ? [[0.03, -0.2, 0.06], [0.13, -0.05, 0.045], [0.25, 0.05, 0.05]] : [[0.05, -0.16, 0.055], [-0.06, 0.02, 0.075], [0.06, 0.17, 0.05]]) { art.oval(c, x, y, r * 1.2, r, '#A4582B'); art.oval(c, x - r * 0.2, y - r * 0.2, r * 0.6, r * 0.5, '#D0824A'); }
          for (const s of sides) {
            c.save(); c.rotate(s * TAU / 4); c.translate(0, -0.405);
            const f = c.createLinearGradient(-0.29, 0, 0.29, 0); f.addColorStop(0, rim[1]); f.addColorStop(0.3, rim[0]); f.addColorStop(0.55, rim[0]); f.addColorStop(1, rim[1]);
            art.box(c, -0.295, -0.09, 0.59, 0.18, 0.055, f, 0.062);
            c.fillStyle = 'rgba(255,255,255,0.6)'; art.box(c, -0.17, -0.055, 0.2, 0.035, 0.017); c.fill();
            for (const x of [-0.21, 0.21]) art.oval(c, x, 0.005, 0.03, 0.03, OUT);
            c.restore();
          }
        }),
      };
      const both = (...a) => layer(c => { c.setTransform(1, 0, 0, 1, 0, 0); for (const k of a) c.drawImage(k, 0, 0); });
      S.dry = both(S.body, S.top); S.lit = both(S.glow, S.body, S.top); // the two you see most, in one piece
      return S;
    }

    // ── SITE ── everything that doesn't move, drawn once
    function paintSite() {
      const { S, L } = g;
      bg = document.createElement('canvas'); bg.width = Math.ceil(SW * dpr); bg.height = Math.ceil(SH * dpr);
      const c = bg.getContext('2d'); c.scale(dpr, dpr);
      paintWall(c, S);
      const size = Math.min(floorY * 0.94, 104), bowl = Math.min(floorY * 1.2, T * 2.1);
      for (const [name, x] of [[S.left, Math.max(size * 0.46, SW * 0.14)], [S.right, Math.min(SW - size * 0.46, SW * 0.86)]]) if (Math.abs(x - cx(g.src)) > (size + bowl) * 0.43) { art.oval(c, x, floorY + 1, size * 0.36, 4, 'rgba(40,20,5,0.25)'); K.at(c, x, floorY + 2, size, PROPS[name], { foot: true, bold: 1.15 }); }
      // Dirt
      c.fillStyle = art.shade(c, S.soil, topH, sewY); c.fillRect(0, floorY, SW, sewY - floorY + 2);
      for (let k = 1; k < 5; k++) { const y = topH + (sewY - topH) * k / 5; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= SW + 10; x += 10) c.lineTo(x, y + Math.sin(x * 0.03 + k * 2) * 5); c.lineWidth = 7; c.strokeStyle = 'rgba(40,18,4,0.13)'; c.stroke(); }
      for (let i = 0; i < 34; i++) { const x = hash(i + 100) * SW, y = topH + hash(i + 200) * (sewY - topH), r = 2 + hash(i + 300) * 4; art.oval(c, x, y, r * 1.4, r, ['#C9B79A', '#8B7355'], 1.6); }
      const side = (SW - T * L.cols) / 2 - 6;
      if (side > 26) for (let k = 0, y = topH + 30; y < sewY - 24; k++, y += 58 + hash(k + 60) * 40) { const left = (k + g.lv) % 2, sz = Math.min(side * 0.86, 40); K.at(c, left ? side / 2 + 2 : SW - side / 2 - 2, y, sz, BURIED[Math.floor(hash(k + 500) * 97 + k) % BURIED.length], { rot: (hash(k + 80) - 0.5) * 1.6, bold: 1.25, alpha: 0.92 }); }
      // A square hole for every pipe
      for (let i = 0; i < L.cols * L.rows; i++) {
        const x = cx(i) - T / 2 + 1.5, y = cy(i) - T / 2 + 1.5, w = T - 3;
        c.save(); art.box(c, x, y, w, w, T * 0.17, null, 0); c.fillStyle = 'rgba(28,12,3,0.62)'; c.fill(); c.clip();
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y, w, T * 0.08); c.fillStyle = 'rgba(255,220,170,0.1)'; c.fillRect(x, y + w - T * 0.05, w, T * 0.05);
        for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(255,220,170,0.09)'; c.beginPath(); c.arc(x + hash(i * 3 + k) * w, y + hash(i * 5 + k + 40) * w, T * 0.03, 0, TAU); c.fill(); }
        c.restore();
      }
      // Floor
      c.fillStyle = art.shade(c, S.slab, floorY, topH); c.fillRect(-4, floorY, SW + 8, topH - floorY - T * 0.05);
      c.strokeStyle = OUT; c.lineWidth = Math.max(2, T * 0.05); c.beginPath(); c.moveTo(0, floorY); c.lineTo(SW, floorY); c.moveTo(0, topH - T * 0.05); c.lineTo(SW, topH - T * 0.05); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(0, floorY + T * 0.05, SW, T * 0.04);
      if (S.wall === 'garden') { c.lineCap = 'round'; for (let x = 3; x < SW; x += 8) { const h = 5 + hash(x) * 6; c.beginPath(); c.moveTo(x, floorY + 1); c.lineTo(x + (hash(x + 1) - 0.5) * 6, floorY - h); c.strokeStyle = OUT; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = '#7ACB62'; c.lineWidth = 2; c.stroke(); } }
      // Sewer
      c.fillStyle = '#2E3B3A'; c.fillRect(0, sewY + T * 0.04, SW, SH - sewY);
      const bh = Math.max(7, T * 0.19);
      for (let y = sewY + T * 0.04, r = 0; y < SH; y += bh, r++) for (let x = (r % 2 ? -bh : 0); x < SW; x += bh * 2) { art.box(c, x + 1, y + 1, bh * 2 - 2, bh - 2, 2, hash(r * 40 + Math.round(x)) < 0.25 ? '#4F6562' : '#435855', 0); c.fill(); }
      c.fillStyle = art.shade(c, ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'], sewY, sewY + T * 0.4); c.fillRect(0, sewY, SW, T * 0.4);
      c.strokeStyle = OUT; c.lineWidth = Math.max(2.5, T * 0.07); c.beginPath(); c.moveTo(0, sewY + T * 0.04); c.lineTo(SW, sewY + T * 0.04); c.stroke();
    }
    function paintWall(c, S) {
      const h = floorY;
      if (S.wall === 'garden') {
        c.fillStyle = art.shade(c, [S.a, S.b], 0, h); c.fillRect(0, 0, SW, h);
        K.at(c, SW * 0.62, h * 0.3, 66, x => art.puffs(x, [[54, 112, 28], [146, 112, 28], [82, 86, 32], [124, 90, 28], [100, 118, 30]], ['#FFFFFF', '#DCEBF5'], 56, 148, 5));
        for (let x = -4; x < SW; x += 19) art.ink(c, new Path2D(`M${x} ${h + 4} L${x} ${h * 0.5 + 7} L${x + 8.5} ${h * 0.5} L${x + 17} ${h * 0.5 + 7} L${x + 17} ${h + 4} Z`), ['#E9C58E', '#B98A50'], h * 0.5, h, 2.4);
        return;
      }
      if (S.wall === 'tiles') K.tiles(c, SW, h, Math.max(15, T * 0.36), S.a, S.a, S.b);
      else {
        c.fillStyle = art.shade(c, [S.a, S.b], 0, h); c.fillRect(0, 0, SW, h);
        if (S.wall === 'planks') { for (let x = 0; x < SW; x += 24) { c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, 0, 2.4, h); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(x + 3, 0, 2, h); } art.box(c, -5, h * 0.6, SW + 10, 9, 0, ['#D79A58', '#8A5426'], 2.4); }
        else if (S.wall === 'studs') {
          for (let y = h * 0.24, r = 0; y < h; y += 11, r++) for (let x = SW * 0.3 + (r % 2 ? 12 : 0); x < SW * 0.7; x += 24) { art.box(c, x, y, 22, 9, 2, ['#D8714C', '#A84A2E'], 1.6); }
          for (const x of [0.29, 0.5, 0.71]) art.box(c, SW * x - 7, -4, 14, h + 8, 0, ['#F0CB93', '#BE8C50'], 2.4);
        } else { c.fillStyle = '#F5C842'; for (let y = 10, r = 0; y < h; y += 22, r++) for (let x = r % 2 ? 11 : 0; x < SW + 10; x += 22) { c.globalAlpha = 0.5; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * TAU / 4) * 3.6, y + Math.sin(k * TAU / 4) * 3.6, 3.4, 1.7, k * TAU / 4, 0, TAU); c.fill(); } c.globalAlpha = 1; } }
      }
      c.fillStyle = art.shade(c, ['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 'rgba(30,10,0,0.2)'], 0, h); c.fillRect(0, 0, SW, h);
    }

    // ── DRAW ──
    // How far round a pipe is right now, in radians: twists swing past and settle, seized ones just rattle
    function turned(p) {
      const q = (g.clk - (p.tw == null ? -9 : p.tw)) / (p.stuck ? 0.42 : 0.24);
      if (still || q >= 1) return p.rot * TAU / 4;
      return p.rot * TAU / 4 + (p.stuck ? Math.sin(q * 26) * 0.15 * (1 - q) : -TAU / 4 * (1 - ease.back(q)));
    }
    // Lays a path along one run of a square, from u to v (0 is one edge, 1 the other). Returns where it ends.
    function trail(c, i, a, b, u, v) {
      const x = cx(i), y = cy(i), h = T / 2, A = [x + DX[a] * h, y + DY[a] * h], B = [x + DX[b] * h, y + DY[b] * h];
      const at = (q, k) => (1 - q) * (1 - q) * A[k] + 2 * q * (1 - q) * [x, y][k] + q * q * B[k], bend = k => (1 - u) * (1 - v) * A[k] + ((1 - u) * v + u * (1 - v)) * [x, y][k] + u * v * B[k];
      c.moveTo(at(u, 0), at(u, 1)); c.quadraticCurveTo(bend(0), bend(1), at(v, 0), at(v, 1));
      return [at(v, 0), at(v, 1)];
    }
    // Sludge, with lumps and corn going past. It stops short of the collars, which would hide it anyway.
    function sludge(i, r, p) {
      const gap = r.b === (r.a + 2) % 4 ? 0.216 : 0.246, to = Math.min(p, 1 - gap);
      if (to <= gap) return;
      const run = (w, col, dash, off) => { ctx.lineCap = dash ? 'round' : 'butt'; ctx.setLineDash(dash ? [0.01, T * dash] : []); ctx.lineDashOffset = -(g.ooze + (off || 0)) * T; ctx.strokeStyle = col; ctx.lineWidth = T * w; ctx.stroke(); };
      ctx.beginPath(); trail(ctx, i, r.a, r.b, gap, to);
      run(0.29, OUT); run(0.225, '#96552A'); run(0.15, '#B8743C', 0.34); run(0.065, '#E0A766', 0.34, 0.04);
      if (i % 2) run(0.08, '#FFD84D', 1.02, 0.18);
      ctx.setLineDash([]);
    }
    const flowIn = i => g.tiles[i].routes.forEach(r => sludge(i, r, r === g.headRoute ? Math.min(1, g.head.p) : 1));
    const came = (i, t) => still ? 1 : clamp((t - (i % g.L.cols + Math.floor(i / g.L.cols)) * 0.03) / 0.34, 0, 1);
    // How a square looks when it's sitting still, or '' while it's moving and has to be drawn live
    function resting(i, t) {
      const p = g.tiles[i];
      if (came(i, t) < 1 || i === g.bulgeAt) return '';
      if (p.type === 'R') return i === g.bad ? '' : 'R';
      if (!still && p.tw != null && t - p.tw < (p.stuck ? 0.42 : 0.24)) return '';
      if (!still && p.routes.length && g.phase === 'flow' && g.count - p.n < 3) return ''; // just filled, still wobbling
      return p.type + (p.locked ? 1 : 0) + p.rot + (g.run.has(i) && !p.routes.length && g.state === 'play' ? (g.linked ? 'L' : 'l') : '');
    }
    function drawResting(c, i, s) {
      const x = cx(i), y = cy(i), size = T * PIPE;
      if (s === 'R') { K.stamp(c, spr.root, x, y, T * 1.02); return; }
      const S = spr[s.slice(0, 2)];
      c.save(); c.translate(x, y); c.rotate(+s[2] * TAU / 4);
      if (s[3] === 'l') { c.globalAlpha = 0.72; c.drawImage(S.glow, -size / 2, -size / 2, size, size); c.globalAlpha = 1; }
      c.drawImage(s[3] === 'L' ? S.lit : S.dry, -size / 2, -size / 2, size, size);
      c.restore();
    }
    // Repaints one square of the picture that holds everything sitting still: the hole, its pipe, and
    // the bits of collar poking in from next door
    function bake(i) {
      const e = T * 0.04, px = q => Math.round(q * dpr), x = px(cx(i) - T / 2 - e), y = px(cy(i) - T / 2 - e), w = px(cx(i) + T / 2 + e) - x, h = px(cy(i) + T / 2 + e) - y;
      if (x < 0 || y < 0 || x + w > bg.width || y + h > bg.height) { bctx.save(); bctx.beginPath(); bctx.rect(x, y, w, h); bctx.clip(); bctx.drawImage(bg, 0, 0); } else { bctx.save(); bctx.beginPath(); bctx.rect(x, y, w, h); bctx.clip(); bctx.drawImage(bg, x, y, w, h, x, y, w, h); }
      bctx.scale(dpr, dpr);
      for (const j of [i, neighbour(i, 0), neighbour(i, 1), neighbour(i, 2), neighbour(i, 3)]) if (j >= 0 && baked[j]) drawResting(bctx, j, baked[j]);
      bctx.restore();
    }
    function drawTile(i, t) {
      const p = g.tiles[i], x = cx(i), y = cy(i), size = T * PIPE, q = came(i, t);
      if (q <= 0) return;
      if (p.type === 'R') { K.stamp(ctx, i === g.bad ? spr.rootEek : spr.root, x, y, T * 1.02, { sx: ease.back(q), sy: ease.back(q), rot: still || i !== g.bad ? 0 : Math.sin(t * 30) * 0.04 }); return; }
      const wet = p.routes.length && g.phase === 'flow' && !still ? 1 + Math.sin(t * (g.fast ? 22 : 11) - (p.n || 0) * 1.1) * 0.035 : 1;
      const spin = clamp((t - (p.tw == null ? -9 : p.tw)) / 0.24, 0, 1), s = ease.back(q) * wet * (i === g.bulgeAt ? 1 + g.bulge * 0.26 : 1) * (still || p.stuck ? 1 : 1 + Math.sin(spin * Math.PI) * 0.1), S = spr[p.type + (p.locked ? 1 : 0)], a = turned(p);
      const layer = k => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(a); ctx.drawImage(k, -size / 2, -size / 2, size, size); ctx.restore(); };
      layer(g.run.has(i) && !p.routes.length && g.state === 'play' ? S.lit : S.dry);
      if (p.routes.length) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-x, -y); flowIn(i); ctx.restore(); }
      if (i === g.bulgeAt && g.state === 'burst') { ctx.globalAlpha = clamp(g.bulge * 0.62, 0, 0.7); layer(S.hot); ctx.globalAlpha = 1; const [fx1, fy1] = belly(i); K.at(ctx, x + fx1 * s, y + fy1 * s, T * 1.2 * s, c => art.face(c, 100, 90, 1.35, { mood: 'strain', skin: '#E5745A' }), { bold: 1.2 }); }
    }
    // Where a face goes on a pipe: bends curve away from the middle of the square
    const belly = i => { const p = g.tiles[i], b = (p.rot + 1) % 4; return p.type === 'L' ? [T * 0.13 * (DX[p.rot] + DX[b]), T * 0.13 * (DY[p.rot] + DY[b])] : [0, 0]; };
    // Pressure from 0 to 1: how close she is to going
    const pressure = () => g.phase === 'build' ? Math.min(1, g.t / g.L.head) : 0;
    function drawDunny(t) {
      const x = cx(g.src), pr = pressure(), size = Math.min(floorY * 1.2, T * 2.1), foot = floorY + T * 0.05, run = g.phase === 'flow' && g.state === 'play';
      const shake = still || g.state !== 'play' || run ? 0 : pr * pr * 2.6, dx = Math.sin(t * 47) * shake, blow = g.state === 'lost' && !still && t - g.end < 0.9;
      // Down through the floor
      ctx.fillStyle = OUT; ctx.fillRect(x - T * 0.25, floorY, T * 0.5, topH - floorY + T * 0.04); ctx.fillStyle = art.shade(ctx, ['#DE8F4A', '#AF5C26'], floorY, topH); ctx.fillRect(x - T * 0.185, floorY, T * 0.37, topH - floorY + T * 0.04); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x - T * 0.11, floorY, T * 0.05, topH - floorY);
      const mood = g.state === 'won' ? 'glee' : g.state === 'lost' ? 'dizzy' : g.state === 'burst' ? 'scared' : run ? 'smile' : pr > 0.72 ? 'strain' : pr > 0.4 ? 'scared' : 'smug', puff = still ? 0 : run ? Math.abs(Math.sin(t * 16)) * 0.05 : pr * 0.07 + Math.sin(t * 20) * pr * 0.025;
      K.at(ctx, x + dx, foot, size, c => art.toilet(c, { mood, look: g.head ? [0, 0.9] : [0.1, 0.8], shut: art.blink(t, 0.8), gape: 0.55 + pr * 0.3 }), { foot: true, sx: 1 + puff, sy: 1 - puff * 0.8 });
      const u = size / 200, ry = foot - (186 - 115) * u * (1 - puff * 0.8);
      // Something's waiting its turn
      if (g.state === 'play' && !run && pr > 0.08) {
        ctx.save(); ctx.beginPath(); ctx.rect(x - size, 0, size * 2, ry); ctx.ellipse(x + dx, ry, 52 * u, 13 * u, 0, 0, Math.PI); ctx.clip();
        art.oval(ctx, x + dx, ry + 2 * u, 50 * u, 11 * u, '#6E3E1A'); const bob = still ? 0 : Math.sin(t * 5) * 3 * u;
        K.at(ctx, x + dx, ry + 40 * u - pr * 52 * u + bob, 88 * u, c => sludgy(c, { mood: pr > 0.75 ? 'glee' : 'cheeky', arms: pr > 0.75 ? 1 : 0, look: [0, 0.8], wag: Math.sin(t * 14), shut: art.blink(t, 2.2) }), { bold: 1.4 });
        ctx.restore();
      }
      if (blow && Math.random() < 0.7) fx.burst(Math.random() < 0.25 ? 'drop' : 'blob', x, ry, 2, { speed: 24, arc: 0.7, size: 0.32, life: 0.9, col: Math.random() < 0.2 ? '#FFD84D' : '#8A4F22' });
    }
    function drawSewer(t) {
      const x = cx(drainCell()), h = SH - sewY, wy = sewY + Math.max(h * 0.62, T * 0.44), hungry = g.linked && g.state === 'play', won = g.state === 'won';
      // The rat keeps to the other side of the drain
      const rx = x < SW / 2 ? SW * 0.82 : SW * 0.18, rs = Math.min(h * 1.3, T * 1.25), bob = still ? 0 : Math.sin(t * 2.3) * 2;
      K.at(ctx, rx, wy + rs * 0.1 + bob - (won && !still ? Math.abs(Math.sin(t * 9)) * rs * 0.16 : 0), rs, c => rat(c, { mood: won ? 'glee' : g.state === 'lost' ? 'sad' : hungry ? 'happy' : g.bad !== -1 && g.phase === 'flow' ? 'wow' : 'cheeky', cheer: won ? 1 : hungry ? 0.6 + Math.sin(t * 9) * 0.3 : 0, look: [x < rx ? -0.7 : 0.7, -0.6], shut: art.blink(t, 1.9) }), { foot: true, rot: bob * 0.03, bold: 1.35 });
      // What comes out the bottom
      if (won && g.down > 0) { const w = T * 0.2 * g.down, y0 = sewY + T * 0.34; ctx.fillStyle = OUT; ctx.fillRect(x - w - 2, y0, w * 2 + 4, wy - y0 + 4); ctx.fillStyle = '#8A4F22'; ctx.fillRect(x - w, y0, w * 2, wy - y0 + 4); ctx.fillStyle = '#B97038'; ctx.fillRect(x - w * 0.5, y0, w * 0.4, wy - y0 + 4); }
      const open = won ? 0.7 + Math.sin(t * 22) * 0.3 : hungry ? 0.75 + (still ? 0 : Math.sin(t * 9) * 0.25) : 0.15;
      K.at(ctx, x, sewY + T * 0.44, T * 0.92, c => {
        art.box(c, 44, 22, 112, 84, 12, K.TONES.steel, 9); art.box(c, 22, -4, 156, 34, 9, K.TONES.steel, 9); for (const k of [42, 158]) art.oval(c, k, 13, 5, 5, OUT);
        art.oval(c, 100, 108, 56, 14 + open * 14, ['#0F0A05', '#2A1C0E'], 9); if (won) art.oval(c, 100, 108, 40, 9 + open * 8, MUCK[0]); else if (hungry) art.oval(c, 104, 116 + open * 6, 24, 8, '#E4606A');
        art.eyes(c, 100, 62, 46, 16, 18, { look: [0, -0.85], happy: won, shut: art.blink(t, 2.6), pupil: hungry ? 0.62 : 0.5, skin: '#B9C8D2', lw: 5 });
      }, { bold: 1.1 });
      // Water
      const wave = (y, a, k) => { ctx.beginPath(); ctx.moveTo(-6, SH + 4); for (let q = -6; q <= SW + 8; q += 8) ctx.lineTo(q, y + Math.sin(q * 0.05 + (still ? 0 : t * k)) * a); ctx.lineTo(SW + 8, SH + 4); ctx.closePath(); };
      wave(wy, 2.2, 1.8); ctx.fillStyle = art.shade(ctx, ['rgba(126,170,74,0.94)', 'rgba(64,98,42,0.98)'], wy, SH); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.stroke();
      wave(wy + 6, 1.8, -1.4); ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(200,230,120,0.22)'; ctx.fillRect(0, wy + 4, SW, 4); ctx.restore();
    }
    // Where the next gap is: a point on the edge of the square the sludge is about to leave
    function gapPoint() {
      if (g.head) return [cx(g.head.cell) + DX[g.head.out] * T / 2, cy(g.head.cell) + DY[g.head.out] * T / 2];
      return [cx(g.src), topH];
    }
    function draw() {
      if (!alive || !g.tiles || !bg) return;
      const t = g.clk;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      const live = [];
      for (let i = 0; i < g.tiles.length; i++) {
        const s = resting(i, t);
        if (baked[i] !== s) { baked[i] = s; bake(i); }
        if (!s && i !== g.bulgeAt) live.push(i); else if (s && g.tiles[i].routes.length) live.push(-1 - i);
      }
      K.blit(ctx, base, 0, 0);
      drawSewer(t);
      for (const i of live) if (i < 0) flowIn(-1 - i); else drawTile(i, t);
      // All joined up: light runs down the line to the drain
      if (g.linked && g.state === 'play' && !g.fast && g.path.length) {
        ctx.beginPath(); for (const [c, a, b] of g.path) trail(ctx, c, a, b, 0, 1);
        ctx.lineCap = 'round'; ctx.setLineDash([T * 0.16, T * 0.5]); ctx.lineDashOffset = still ? 0 : -t * T * 2.4;
        ctx.strokeStyle = 'rgba(160,96,20,0.55)'; ctx.lineWidth = T * 0.17; ctx.stroke(); ctx.strokeStyle = '#FFF7CF'; ctx.lineWidth = T * 0.1; ctx.stroke(); ctx.setLineDash([]);
      }
      drawDunny(t);
      if (g.bulgeAt >= 0) drawTile(g.bulgeAt, t);
      // The pipe that's about to cop it: red ring, worried face, a bead of sweat
      if (g.state === 'play' && g.bad !== -1) {
        const soon = g.phase === 'flow' || pressure() > 0.55, pulse = still ? 1 : 1 + Math.sin(t * (soon ? 14 : 6)) * 0.06;
        const [x, y] = g.bad >= 0 ? [cx(g.bad), cy(g.bad)] : gapPoint();
        ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, T * (g.bad >= 0 ? 0.55 : 0.3), 0, TAU); ctx.strokeStyle = OUT; ctx.lineWidth = T * 0.13; ctx.stroke();
        ctx.setLineDash([T * 0.17, T * 0.15]); ctx.lineDashOffset = still ? 0 : -t * T * 0.5; ctx.strokeStyle = '#FF5A50'; ctx.lineWidth = T * 0.075; ctx.stroke(); ctx.setLineDash([]);
        if (g.bad >= 0 && g.tiles[g.bad].type !== 'R') K.at(ctx, ...belly(g.bad), T * 1.05, c => { art.face(c, 100, 90, 1.05, { mood: 'scared', look: g.head ? [-DX[g.head.out], -DY[g.head.out]] : [0, -1], skin: '#DE8F4A' }); const q = still ? 0.4 : (t * 1.4) % 1; art.ink(c, `M154 ${34 + q * 40} Q170 ${58 + q * 40} 154 ${66 + q * 40} Q138 ${58 + q * 40} 154 ${34 + q * 40} Z`, '#8FD6FF', 0, 0, 5); }, { bold: 1.3 });
        ctx.restore();
      }
      // The sludge itself, out in front
      if (g.head && g.state === 'play') {
        const r = g.headRoute, p = Math.min(1, g.head.p), [x, y] = (ctx.beginPath(), trail(ctx, g.head.cell, r.a, r.b, 0, p)), lx = p < 0.5 ? -DX[r.a] : DX[r.b], ly = p < 0.5 ? -DY[r.a] : DY[r.b], sq = still ? 0 : Math.sin(t * (g.fast ? 30 : 15)) * 0.07;
        K.at(ctx, x, y, T * 0.92, c => sludgy(c, { mood: g.bad !== -1 ? 'wow' : 'glee', look: [lx, ly], arms: g.bad !== -1 ? 0.35 : 1, wag: Math.sin(t * 18), shut: g.bad !== -1 ? 0 : art.blink(t, 1) }), { sx: 1 + sq, sy: 1 - sq, rot: lx * 0.2, bold: 1.25 });
      }
      fx.draw(ctx);
      ctx.restore();
      drawDazza(t);
    }
    function drawDazza(t) {
      const c = dctx, w = el.daz.width, h = el.daz.height, talk = g.talk > t && !still ? Math.abs(Math.sin(t * 15)) : 0, won = g.state === 'won', mess = g.state === 'lost';
      const mood = mess ? 'dizzy' : won ? 'glee' : g.state === 'burst' ? 'wow' : g.moodT > t ? g.mood : g.bad !== -1 && g.phase === 'flow' ? 'scared' : 'happy', hop = won && !still ? Math.abs(Math.sin(t * 8)) * 7 : 0, br = still ? 0 : Math.sin(t * 2.6) * 0.012;
      const [lx, ly] = g.head ? [cx(g.head.cell), cy(g.head.cell)] : [cx(g.src), topH];
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
      K.at(c, 40 * dpr, h * 0.97 - hop * dpr, 82 * dpr, x => dazza(x, { mood, talk, muck: mess, look: [clamp((lx - 30) / SW * 1.6 - 0.3, -1, 1), clamp((ly - SH) / SH * 1.4, -1, 0.2)], shut: art.blink(t, 0.2), up: won ? 0.6 + Math.sin(t * 16) * 0.4 : g.fast ? 0.5 + Math.sin(t * 24) * 0.5 : g.linked ? 0.9 : 0.15 + (still ? 0 : Math.sin(t * 2.2) * 0.1), wave: won ? 2.2 + Math.sin(t * 16) * 0.35 : mood === 'scared' || mood === 'wow' ? 1.9 + (still ? 0 : Math.sin(t * 20) * 0.25) : 0.05 }), { foot: true, sx: 1 - br, sy: 1 + br, bold: 1.1 });
    }

    function renderHud() {
      const job = String(g.lv + 1), pipes = String(g.count), paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      if (hud.job !== job) el.job.textContent = hud.job = job;
      if (hud.pipes !== pipes) { if (hud.pipes != null) K.ui.bump(el.pipes); el.pipes.textContent = hud.pipes = pipes; }
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
      const pr = g.phase === 'build' ? Math.min(1, g.t / g.L.head) : 1;
      el.press.style.width = (pr * 100).toFixed(1) + '%';
      const hot = pr > 0.7;
      if (hud.hot !== hot) { el.press.classList.toggle('hot', hot); hud.hot = hot; }
      const lbl = g.phase === 'build' ? 'Flush in ' + Math.max(0, Math.ceil(g.L.head - g.t)) : g.fast ? 'Flushing' : 'Flowing';
      if (hud.lbl !== lbl) el.pressLbl.textContent = hud.lbl = lbl;
      const ready = g.state === 'play' && g.linked && !g.fast;
      if (hud.ready !== ready) { el.flush.classList.toggle('ready', ready); hud.ready = ready; }
      const off = g.state !== 'play' || g.fast;
      if (hud.off !== off) { el.flush.disabled = hud.off = off; }
    }
    function say(key, mood) {
      el.say.textContent = SAY[key] ? pick(SAY[key]) : key;
      el.say.classList.remove('new'); void el.say.offsetWidth; el.say.classList.add('new');
      g.talk = g.clk + 0.9;
      if (mood) { g.mood = mood; g.moodT = g.clk + 1.3; }
    }

    // ── GAME ──
    // Follows the pipes from the front of the sludge as they sit right now.
    // Sets g.linked (the run reaches the drain), g.run (the squares joined up so far, in order) and
    // g.path (the same, with the way in and out of each) and
    // g.bad (the square where it would burst: -1 none, -2 off the edge, otherwise a tile) but only
    // when that's the very next square.
    function look() {
      const used = new Map();
      const taken = (i, side) => {
        const t = g.tiles[i];
        if (t.type === 'X') return t.routes.some(r => r.a % 2 === side % 2) || (used.get(i) || []).includes(side % 2);
        return t.routes.length > 0 || used.has(i);
      };
      let cell, side, first = true;
      g.bad = -1; g.linked = false; g.run = new Map(); g.path = [];
      if (g.head) { cell = neighbour(g.head.cell, g.head.out); side = (g.head.out + 2) % 4; if (g.head.cell === drainCell() && g.head.out === 2) { g.linked = true; return; } }
      else { cell = g.src; side = 0; }
      for (let guard = 0; guard < 200; guard++) {
        const t = cell >= 0 ? g.tiles[cell] : null;
        if (!t || t.type === 'R' || !opens(t, side) || taken(cell, side)) { if (first) g.bad = cell >= 0 ? cell : -2; return; }
        first = false;
        const out = t.type === 'L' ? (side === t.rot ? (t.rot + 1) % 4 : t.rot) : (side + 2) % 4;
        used.set(cell, (used.get(cell) || []).concat(side % 2));
        if (!g.run.has(cell)) g.run.set(cell, g.run.size);
        g.path.push([cell, side, out]);
        if (cell === drainCell() && out === 2) { g.linked = true; return; }
        cell = neighbour(cell, out); side = (out + 2) % 4;
      }
    }
    const drainCell = () => (g.L.rows - 1) * g.L.cols + g.drain;

    function startLevel(i) {
      sound.init();
      clearTimeout(endTimer);
      clearMess();
      stopFlow();
      g.lv = i; g.L = LEVELS[i]; g.S = SITES[i % SITES.length];
      const made = generate(g.L);
      g.tiles = made.tiles; g.src = made.src; g.drain = made.drain; g.len = made.len;
      g.phase = 'build'; g.t = 0; g.secs = 0; g.head = null; g.headRoute = null; g.fast = false; g.count = 0;
      g.burst = null; g.bulge = 0; g.bulgeAt = -1; g.warned = -1; g.down = 0; g.clk = 0; g.ooze = 0; g.talk = 0; g.moodT = 0; g.tick = 0; g.puff = 0;
      // A job that starts already connected is no job at all
      look();
      for (let k = 0; g.linked && k < 8; k++) {
        const loose = g.tiles.filter(t => t.onPath && !t.locked && t.type !== 'X');
        if (!loose.length) break;
        pick(loose).rot = rnd(4);
        look();
      }
      fx.clear();
      el.screen.hidden = el.msg.hidden = true;
      g.state = 'play';
      hud = {};
      renderHud();
      layout();
      sound.play('start', { vol: 0.8 });
      for (let k = 0; k < 4; k++) sound.play('clonk', { delay: 0.1 + k * 0.08, vol: 0.22, rate: 0.9 + k * 0.12 });
      say(g.L.rusty && i === 3 ? 'rusty' : g.L.roots && i === 2 ? 'roots' : 'start');
      startLoop();
    }

    function enter(cell, side, carry) {
      const t = cell >= 0 ? g.tiles[cell] : null;
      if (!canEnter(t, side)) return false;
      const out = exitOf(t, side);
      t.tw = null; t.n = g.count;
      g.headRoute = { a: side, b: out };
      t.routes.push(g.headRoute);
      g.head = { cell, out, p: carry || 0 };
      g.count++;
      sound.play('glug', { rate: 0.85 + Math.min(0.7, g.count * 0.035), vol: g.fast ? 0.5 : 0.8, pan: (cx(cell) / SW - 0.5) });
      fx.burst('bubble', cx(cell) + DX[side] * T * 0.5, cy(cell) + DY[side] * T * 0.5, g.fast ? 1 : 3, { speed: 5, size: 0.15, life: 0.7, grav: -8, drag: 2 });
      return true;
    }

    function startFlow() {
      g.phase = 'flow';
      sound.play('flush'); buzz(40);
      flow = sound.loop('sludge', 0.32); if (g.fast) flow.set(1.7, 0.45);
      const x = cx(g.src), y = floorY - T * 0.7;
      fx.burst('drop', x, y, 12, { speed: 15, arc: 1.6, size: 0.22, life: 0.6, col: '#8FD6FF' }); fx.burst('blob', x, y, 5, { speed: 12, arc: 1.4, size: 0.2, life: 0.6, col: '#8A4F22' }); fx.kick(4);
      if (!enter(g.src, 0, 0)) { burstAt(cx(g.src), topH, -1); return; }
      say('flow');
      look();
    }
    function stopFlow() { if (flow) flow.stop(); flow = null; }

    function advance() {
      const h = g.head, carry = h.p - 1;
      if (h.cell === drainCell() && h.out === 2) { win(); return; }
      const next = neighbour(h.cell, h.out);
      if (!enter(next, (h.out + 2) % 4, carry)) {
        h.p = 1;
        burstAt(cx(h.cell) + DX[h.out] * T / 2, cy(h.cell) + DY[h.out] * T / 2, h.cell);
        return;
      }
      look();
    }

    function tick(dt) {
      g.clk += dt;
      if (g.phase === 'flow' && (g.state === 'play' || g.state === 'won')) g.ooze += dt / g.L.tile * (g.fast ? FAST * 0.6 : 1);
      if (g.state === 'play') {
        g.secs += dt;
        if (g.phase === 'build') {
          g.t += dt;
          const pr = g.t / g.L.head, left = Math.ceil(g.L.head - g.t);
          // Steam, and a tick for each of the last three seconds
          if (pr > 0.55 && g.clk > g.puff) { g.puff = g.clk + 0.42 - pr * 0.24; const s = Math.random() < 0.5 ? -1 : 1; fx.burst('puff', cx(g.src) + s * T * 0.42, floorY - T * 1.15, 1, { speed: 8, dir: s > 0 ? -0.5 : -2.64, arc: 0.4, size: 0.3, life: 0.6, grav: -5, drag: 2, col: '#FFFFFF' }); }
          if (left <= 3 && left > 0 && g.tick !== left) { g.tick = left; sound.play('tap', { rate: 1.5 - left * 0.14 }); }
          if (g.t >= g.L.head) startFlow();
        } else {
          g.head.p += dt / g.L.tile * (g.fast ? FAST : 1);
          while (g.state === 'play' && g.head.p >= 1) advance();
        }
        if (g.state === 'play') {
          // Dazza shouts once the sludge is halfway to a gap
          const key = g.head ? g.head.cell : -5;
          if (g.bad !== -1 && g.warned !== key && (g.head ? g.head.p > 0.35 : g.t / g.L.head > 0.6)) {
            g.warned = key; say('danger', 'wow'); sound.play('alarm', { vol: 0.7 });
          }
        }
      } else if (g.state === 'burst') {
        g.burst.t += dt;
        g.bulge = Math.min(1, g.burst.t / 0.45) * (1 + Math.sin(g.burst.t * 60) * 0.12);
        if (Math.random() < 0.5) fx.burst('drop', g.burst.x, g.burst.y, 1, { speed: 20, size: 0.14, life: 0.4, col: pick(['#8A4F22', '#FFD84D']) });
        if (g.burst.t >= 0.45 && !g.burst.done) explode();
      } else if (g.state === 'won') {
        if (g.down < 1) g.down = Math.min(1, g.down + dt * 2.5);
        if (g.clk - g.end < 1.3 && Math.random() < 0.5) fx.burst(Math.random() < 0.6 ? 'drop' : 'blob', cx(drainCell()), sewY + Math.max((SH - sewY) * 0.62, T * 0.44), 1, { speed: 13, arc: 1.5, size: 0.2, life: 0.6, col: pick(['#8FB85A', '#8A4F22', '#A9CF6E']) });
      }
    }

    function loop(now) {
      frame = null;
      if (!alive || g.state === 'title') return;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      tick(fx.step(dt));
      renderHud();
      draw();
      if (g.state === 'play' || g.state === 'burst' || el.screen.hidden) frame = requestAnimationFrame(loop);
    }
    function startLoop() {
      last = performance.now();
      if (!frame) frame = requestAnimationFrame(loop);
    }

    function twist(i) {
      const t = g.tiles[i];
      if (!t || t.type === 'R') return;
      const x = cx(i), y = cy(i), pan = x / SW - 0.5;
      if (t.routes.length) { sound.play('clunk', { vol: 0.4 }); return; } // full of sludge, too late
      t.tw = g.clk; t.stuck = t.locked;
      if (t.locked) {
        sound.play('clunk', { pan }); buzz(20); say('seized', 'sad');
        fx.burst('bit', x, y + T * 0.2, 7, { speed: 6, size: 0.13, life: 0.5, cols: ['#A4582B', '#D0824A', '#7DA58C'] });
        return;
      }
      t.rot = (t.rot + 1) % 4;
      sound.play('ratchet', { vol: 0.55, pan }); sound.play('clonk', { delay: 0.13, vol: 0.4, pan, loose: 0.1 });
      fx.burst('spark', x, y, 4, { speed: 12, size: 0.13, life: 0.24, grav: 0, col: '#FFE9B0' });
      const was = g.linked, had = g.run.size;
      look();
      // Each pipe that joins up sounds a bit better than the last
      if (g.run.size > had) sound.climb('pop', Math.min(10, g.run.size - 1), { delay: 0.12, vol: 0.6 });
      if (g.linked && !was && !g.fast) {
        say('linked', 'glee'); sound.play('sparkle', { delay: 0.15 });
        [...g.run.keys()].forEach((k, n) => { if (n % 2 === 0) fx.burst('star', cx(k), cy(k), 2, { speed: 7, size: 0.26, life: 0.7, col: '#FFE25A' }); });
        K.ui.flash(el.msg, 'Connected!', 'good', 900, '38%');
      }
    }

    function flushNow() {
      if (g.state !== 'play' || g.fast) return;
      sound.init(); sound.play('clunk');
      g.fast = true;
      if (flow) flow.set(1.7, 0.45);
      say('fast', 'glee');
      if (g.phase === 'build') g.t = g.L.head; // skip the wait
    }

    // ── KABLOOEY ──
    function burstAt(x, y, cell) {
      stopFlow();
      g.state = 'burst';
      g.burst = { x, y, t: 0, done: false };
      g.bulgeAt = cell;
      g.bad = -1;
      sound.play('squeak', { rate: 0.7 }); sound.play('ratchet', { rate: 0.6, vol: 0.6 });
    }
    function explode() {
      const { x, y } = g.burst;
      g.burst.done = true;
      g.bulge = 0; g.bulgeAt = -1;
      g.state = 'lost'; g.end = g.clk;
      sound.play('boom'); [0.05, 0.2, 0.34, 0.5].forEach((d, i) => sound.play('splat', { delay: d, rate: 0.8 + i * 0.15, vol: 0.8 - i * 0.12 })); buzz([80, 40, 160, 40, 80]);
      fx.ring(x, y, 7, '#FFFFFF', 0.4);
      fx.burst('blob', x, y, 30, { speed: 34, size: 0.4, life: 1.1, col: '#8A4F22' }); fx.burst('drop', x, y, 12, { speed: 38, size: 0.24, life: 0.9, col: '#FFD84D' }); fx.burst('bit', x, y, 7, { speed: 30, size: 0.4, life: 1.1, cols: ['#DE8F4A', '#FBC892'] });
      fx.kick(15); fx.freeze(0.07);
      say(pick(BURSTS));
      makeMess();
      endTimer = setTimeout(() => { if (alive) loseScreen(); }, 1700);
    }
    // Splats across the whole game: mostly poo, a bit of wee, one of them looking at you
    function makeMess() {
      const box = el.wrap.getBoundingClientRect(), stage = el.canvas.getBoundingClientRect();
      const bx = stage.left - box.left + g.burst.x, by = stage.top - box.top + g.burst.y;
      let html = '';
      const add = (x, y, r, wee, face, delay) => {
        const fill = wee ? WEE : MUCK;
        let drips = '';
        const nd = wee ? 1 + rnd(2) : 2 + rnd(3);
        for (let k = 0; k < nd; k++) {
          const w = r * (0.24 + Math.random() * 0.16), dx = (Math.random() - 0.5) * r * 1.1;
          drips += `<div class="bu-drip" style="left:calc(50% + ${dx.toFixed(0)}px);width:${w.toFixed(0)}px;margin-left:${(-w / 2).toFixed(0)}px;background:${fill[1]};--h:${(r * (1.3 + Math.random() * 1.6)).toFixed(0)}px;animation-delay:${(delay + 0.2 + Math.random() * 0.3).toFixed(2)}s"></div>`;
        }
        // Drawn once, then stuck on the glass
        const px = Math.round(r * 4.2), k = K.spr(px * Math.min(dpr, 2), c => {
          splat(c, 100, 100, 46, fill, rnd(40), r > 20 ? 1000 / px : 660 / px);
          for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, d = 78 + Math.random() * 14; art.oval(c, 100 + Math.cos(a) * d, 100 + Math.sin(a) * d, 5 + Math.random() * 4, 5 + Math.random() * 4, fill[0], 600 / px); }
          if (!wee && r > 22) for (const [cx1, cy1] of [[118, 122], [76, 112]]) art.oval(c, cx1, cy1, 5, 4, '#FFD84D', 2.4);
          if (face) art.face(c, 100, 92, 0.92, { mood: face, skin: MUCK[0], look: [0, 0.2] });
        });
        html += `<div class="bu-splat" data-r="${r.toFixed(0)}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px">${drips}<img src="${k.toDataURL()}" width="${px}" height="${px}" alt="" style="animation-delay:${delay.toFixed(2)}s"></div>`;
      };
      const spots = Math.max(7, Math.round(box.width * box.height / 26000));
      for (let k = 0; k < spots; k++) {
        const far = k / spots;
        add(12 + Math.random() * (box.width - 24), 12 + Math.random() * (box.height * 0.8), 18 + Math.random() * 38, false, k === 1 ? 'cheeky' : k === 4 ? 'dizzy' : '', 0.04 + far * 0.25);
      }
      for (let k = 0; k < 3; k++) add(16 + Math.random() * (box.width - 32), 16 + Math.random() * (box.height * 0.8), 11 + Math.random() * 10, true, '', 0.1 + k * 0.08);
      add(bx, by, Math.min(box.width * 0.2, 80), false, 'glee', 0); // last, so nothing covers its face
      html += '<div class="bu-boom">KABLOOEY!</div><div class="bu-wipe" hidden>Swipe to wipe it off</div>';
      el.mess.innerHTML = html;
    }
    function clearMess() { el.mess.innerHTML = ''; }
    // A finger dragged across the screen wipes off whatever it passes over
    function onWipe(e) {
      if (!el.mess.firstChild) return;
      if (e.type === 'pointermove' && e.pointerType === 'mouse' && !e.buttons) return;
      const box = el.wrap.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
      let hit = false;
      el.mess.querySelectorAll('.bu-splat:not(.wiped)').forEach(s => {
        const r = +s.dataset.r + 26;
        if (Math.hypot(parseFloat(s.style.left) - x, parseFloat(s.style.top) - y) < r) { s.classList.add('wiped'); hit = true; setTimeout(() => s.remove(), 320); }
      });
      if (hit) {
        sound.play('squeak', { rate: 1 + Math.random() * 0.5, vol: 0.6 });
        if (!el.mess.querySelector('.bu-splat:not(.wiped)')) { sound.play('sparkle', { delay: 0.1 }); setTimeout(() => { if (alive && !el.mess.querySelector('.bu-splat:not(.wiped)')) clearMess(); }, 340); }
      }
    }

    // ── SCREENS ──
    const progress = () => K.load(PROGRESS_KEY, { unlocked: 0, stars: [], best: [] });
    // Three stars means flushing it early, not waiting for it to trickle through
    const starsFor = secs => secs <= g.L.head + g.len * g.L.tile * 0.6 ? 3 : secs <= g.L.head + g.len * g.L.tile * 0.95 ? 2 : 1;
    const endButtons = (again, ghost) => `
        <button type="button" class="bu-btn ${ghost ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} ${again}</button>
        <button type="button" class="bu-link" data-levels>${K.ui.icon('levels')}All jobs</button>
        <button type="button" class="bu-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`;
    function wireEnd(extra) {
      const on = (sel, fn) => { const b = el.screen.querySelector(sel); if (b) b.onclick = fn; };
      on('[data-again]', () => startLevel(g.lv));
      on('[data-levels]', () => { sound.play('pop'); titleScreen(); });
      on('[data-exit]', () => opts.onExit && opts.onExit());
      if (extra) extra(on);
    }

    function titleScreen() {
      g.state = 'title';
      clearTimeout(endTimer);
      clearMess();
      if (frame) { cancelAnimationFrame(frame); frame = null; }
      const p = progress();
      const open = i => preview || i <= p.unlocked;
      const pic = (k, name, desc) => `<div>${K.pic(demo, 84, { k }, 'bu-demo')}<b>${name}</b><span>${desc}</span></div>`;
      K.ui.show(el.screen, `
        <div class="bu-hero" data-hero><div class="bu-hero-say">She'll be right!</div></div>
        <div class="bu-title gik-title">Backed Up</div>
        <div class="bu-sub">Twist the pipes before she blows</div>
        <div class="bu-levels">
          ${LEVELS.map((L, i) => `<button type="button" class="bu-level" data-lv="${i}" ${open(i) ? '' : 'disabled'}>
            <div class="bu-level-n gik-num">${i + 1}</div>
            <div class="bu-level-t"><b>${L.name}</b><span>${open(i) ? L.sub + (p.best[i] ? ' · best ' + clock(p.best[i]) : '') : 'Finish job ' + i + ' first'}</span></div>
            ${p.stars[i] ? K.ui.stars(p.stars[i]) : ''}
            ${open(i) ? `<div class="bu-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="bu-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
          </button>`).join('')}
        </div>
        <div class="bu-box" style="margin-top:8px">
          <div class="bu-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="bu-demo">${pic(0, 'Tap', 'to twist a pipe')}${pic(1, 'Join up', 'dunny to drain')}${pic(2, 'No gaps', 'or it goes everywhere')}</div>
          <div class="bu-instr-text">When the pressure bar fills, she flushes and the sludge starts moving. Keep twisting ahead of it. Pipes with sludge in them are stuck.</div>
          <div class="bu-instr-text">All connected? Hit Flush it to send it through fast for more stars.</div>
        </div>`);
      K.ui.hero(el.screen.querySelector('[data-hero]'), 138, (c, t) => { const w = t % 5; dazza(c, { look: [Math.sin(t * 0.9) * 0.6, 0.1], shut: art.blink(t, 0.5), up: 0.3 + Math.sin(t * 2.4) * 0.22 + (w > 4 ? Math.sin((w - 4) * 25) * 0.4 : 0), wave: 0.25 + Math.sin(t * 2.4 + 1) * 0.15, talk: t < 1.6 ? Math.abs(Math.sin(t * 14)) : 0 }); });
      el.screen.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lv); });
    }

    function win() {
      stopFlow();
      g.state = 'won'; g.end = g.clk;
      g.head.p = 1;
      const total = Math.max(1, Math.round(g.secs));
      const stars = starsFor(g.secs);
      const p = progress();
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      const record = !p.best[g.lv] || total < p.best[g.lv];
      if (record) p.best[g.lv] = total;
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      K.save(PROGRESS_KEY, p);
      buzz([30, 60, 30]);
      sound.play('gulp'); sound.play('splash', { delay: 0.12 }); sound.play('flush', { delay: 0.2, vol: 0.6 }); sound.play('squeak', { delay: 0.35, rate: 1.4, vol: 0.5 });
      fx.burst('conf', SW / 2, SH * 0.55, 46, { speed: 34, size: 0.36, life: 1.7, grav: 15, drag: 1, cols: K.PARTY }); fx.kick(5);
      K.ui.flash(el.msg, g.fast ? 'Whoosh!' : 'Down she goes!', 'good', 1500, '42%');
      say('win', 'glee');
      const more = g.lv + 1 < LEVELS.length;
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      endTimer = setTimeout(() => {
        if (!alive) return;
        sound.play('win'); sound.play('thunk', { delay: 1.15 });
        K.ui.show(el.screen, `
          <div class="bu-hero" data-hero></div>
          <div class="bu-title gik-title">Job Done!</div>
          <div class="bu-sub">Job ${g.lv + 1} · ${g.L.name}</div>
          ${K.ui.bigStars(stars)}
          <div class="bu-inv">
            <div class="bu-inv-head"><b>Dazza's Drains</b><span>Tax invoice</span></div>
            <div class="bu-inv-row"><span>Pipes flushed</span><b>${g.count}</b></div>
            <div class="bu-inv-row"><span>Time on the tools</span><b>${clock(total)}${record ? ' · record' : ''}</b></div>
            <div class="bu-inv-row"><span>Mess made</span><b>None</b></div>
            <div class="bu-inv-row total"><span>Paid to play</span><b>${paid}</b></div>
            <div class="bu-stamp">Paid</div>
          </div>
          ${more ? `<button type="button" class="bu-btn gik-chunk" data-next>${K.ui.icon('play')} Next job</button>` : ''}
          ${endButtons(more ? 'Do it again' : 'Play again', more)}`);
        K.ui.hero(el.screen.querySelector('[data-hero]'), window.innerHeight < 600 ? 58 : window.innerHeight < 700 ? 88 : 108, (c, t) => {
          const hop = Math.abs(Math.sin(t * 6));
          c.save(); c.translate(0, -hop * 16); c.translate(100, 186); c.scale(1 + (1 - hop) * 0.04, 1 - (1 - hop) * 0.05); c.translate(-100, -186);
          dazza(c, { mood: 'glee', up: 0.5 + Math.sin(t * 12) * 0.5, wave: 2.1 + Math.sin(t * 12) * 0.35, look: [0, -0.3] });
          c.restore();
        });
        K.ui.party(el.screen);
        wireEnd(on => { if (more) on('[data-next]', () => startLevel(g.lv + 1)); });
      }, 1750);
    }

    function loseScreen() {
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      sound.play('lose');
      K.ui.show(el.screen, `
        <div class="bu-hero mucky" data-hero></div>
        <div class="bu-title gik-title amber">No Fix, No Fee</div>
        <div class="bu-sub">Job ${g.lv + 1} · ${g.L.name}</div>
        <div class="bu-quip">${el.say.textContent}</div>
        <div class="bu-box bu-grid">
          <div><div class="bu-lbl">Pipes flushed</div><div class="bu-val">${g.count}</div></div>
          <div><div class="bu-lbl">Paid to play</div><div class="bu-val green">${paid}</div></div>
          <div><div class="bu-lbl">Time</div><div class="bu-val">${clock(g.secs)}</div></div>
          <div><div class="bu-lbl">Dazza's fee</div><div class="bu-val">$0.00</div></div>
        </div>
        ${endButtons('Have another crack')}`);
      // Dripping, and the flies have found him
      K.ui.hero(el.screen.querySelector('[data-hero]'), 120, (c, t) => {
        dazza(c, { mood: 'sad', muck: 1, shut: art.blink(t, 0.3), look: [Math.sin(t * 1.3) * 0.7, 0.3], up: -0.1, wave: -0.05 });
        for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; art.oval(c, 72 + i * 30, 120 + q * q * 66, 4.5, 6 + q * 3, MUCK[0], 4); }
        for (let i = 0; i < 3; i++) K.at(c, 100 + Math.cos(t * 2.8 + i * 2.1) * (64 + i * 9), 40 + Math.sin(t * 4.1 + i * 2) * 30, 28, x => art.fly(x, { flap: Math.sin(t * 60 + i) }), { bold: 1.3 });
      });
      wireEnd();
      const hint = el.mess.querySelector('.bu-wipe');
      if (hint) hint.hidden = false;
    }

    // ── INPUT ──
    function cellAt(e) {
      const r = el.canvas.getBoundingClientRect();
      const c = Math.floor((e.clientX - r.left - ox) / T), rr = Math.floor((e.clientY - r.top - topH) / T);
      return rr >= 0 && rr < g.L.rows && c >= 0 && c < g.L.cols ? rr * g.L.cols + c : -1;
    }
    function onDown(e) {
      if (g.state !== 'play') return;
      const i = cellAt(e);
      if (i < 0) return;
      e.preventDefault();
      sound.init();
      twist(i);
    }
    function onKey(e) {
      if (e.key === 'Escape' && opts.onExit) opts.onExit();
      else if (e.key === ' ' && g.state === 'play') { e.preventDefault(); flushNow(); }
    }
    // Phone locked or app switched mid-job: stop, then wait for a tap so nobody comes back to a burst pipe
    function onVisible() {
      if (g.state !== 'play') return;
      if (document.visibilityState === 'hidden') { if (frame) cancelAnimationFrame(frame); frame = null; stopFlow(); return; }
      const go = () => {
        if (!alive) return;
        sound.init();
        if (g.phase === 'flow' && !flow) { flow = sound.loop('sludge', 0.32); if (g.fast) flow.set(1.7, 0.45); }
        startLoop();
      };
      if (window.GIPause) window.GIPause(root, go); else go();
    }

    el.flush.onclick = flushNow;
    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('contextmenu', e => e.preventDefault());
    el.wrap.addEventListener('pointerdown', onWipe);
    el.wrap.addEventListener('pointermove', onWipe);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    titleScreen();

    return {
      destroy() {
        alive = false;
        stopFlow();
        sound.rest(); // lets the phone power the audio down; the next tap on Play wakes it
        if (frame) cancelAnimationFrame(frame);
        clearTimeout(endTimer);
        clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, twist, start: startLevel, flush: flushNow, look, pos: i => { const b = el.canvas.getBoundingClientRect(); return [b.left + cx(i), b.top + cy(i)]; } },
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

  window.BackedUp = { mount, LEVELS, _gen: generate, _opens: opens };
})();
