// ══ GAS TRAP ══
// Someone's dropped a few silent ones in the dunny and the clouds are bouncing off the tiles.
// Swipe to spray a wall of air freshener across the room. Close a wall and every bit of floor
// with no cloud in it gets freshened. Freshen enough of the room to clear it. If a cloud touches
// a wall while it's still spraying, that half fizzles and you lose a can.
// Loaded only when someone opens it. Art, sound and effects come from games/kit.js.
//
// window.GasTrap.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K;

  // Add a room by adding a line. clouds = how many, speed = cells a second, target = % to freshen,
  // cans = walls you can lose, sbd = clouds that fade in and out, big = one big slow cloud.
  const LEVELS = [
    { name: 'First Whiff', clouds: 1, speed: 3.2, target: 70, cans: 3, sub: '1 cloud · nice and easy' },
    { name: 'Two Cheeks', clouds: 2, speed: 3.6, target: 70, cans: 3, sub: '2 clouds · double trouble' },
    { name: 'Bean Feast', clouds: 3, speed: 4.0, target: 72, cans: 3, sub: '3 clouds · it was the beans' },
    { name: 'Silent But Deadly', clouds: 3, speed: 4.0, target: 75, cans: 3, sbd: 2, sub: '3 clouds · two you can barely see' },
    { name: 'The Big One', clouds: 3, speed: 4.4, target: 75, cans: 3, big: 1, sub: '4 clouds · one absolute unit' },
    { name: 'Hotbox', clouds: 5, speed: 4.8, target: 75, cans: 4, sub: '5 clouds · windows painted shut' },
  ];
  // One scent per room. wall = the tiles round the edge, clean = two shades of clean floor,
  // murk = two shades of stinky floor and its grout, can = Spritz from left to right,
  // bloom = what comes up on clean floor (names from BLOOMS).
  const SCENTS = [
    { name: 'Lavender', wall: ['#C4A6F2', '#8D69CE'], clean: ['#F9F0FF', '#EBD8FC'], murk: ['#5E6834', '#525C2C', '#363D1C'], can: ['#DDB3FF', '#A867E4', '#7438AE'], bloom: ['lavender', 'daisy'] },
    { name: 'Sea Breeze', wall: ['#86D6F6', '#3C95D1'], clean: ['#EAF9FF', '#CDECFB'], murk: ['#50674A', '#465B41', '#2C3D2B'], can: ['#A5E4FF', '#3FA7E0', '#1F6CA6'], bloom: ['starfish', 'shell'] },
    { name: 'Lemon Zest', wall: ['#FFE486', '#E5A51C'], clean: ['#FFFCE6', '#FFF1B8'], murk: ['#6E5832', '#614D2A', '#3F311A'], can: ['#FFEE8F', '#F2BE22', '#B87D08'], bloom: ['lemon', 'daisy'] },
    { name: 'Cherry Blossom', wall: ['#FFA6CE', '#D34A85'], clean: ['#FFF2F8', '#FCD8E8'], murk: ['#454B3A', '#3B4131', '#262B1F'], can: ['#FF9CC8', '#E4508F', '#B0296A'], bloom: ['blossom', 'daisy'] },
    { name: 'Watermelon', wall: ['#86DD98', '#2F8A4B'], clean: ['#FFEAEA', '#FFD0D2'], murk: ['#58682C', '#4B5B24', '#303C16'], can: ['#FF9FA0', '#F04F60', '#AE2233'], bloom: ['melon', 'daisy'] },
    { name: 'Tropical', wall: ['#FFB478', '#E0682D'], clean: ['#FFF4E0', '#FFDFB6'], murk: ['#744B30', '#673F27', '#442917'], can: ['#FFC07A', '#F07F2E', '#B24F12'], bloom: ['hibiscus', 'pineapple'] },
  ];
  const COLS = 16;
  const GROW = 11; // cells a second each half of a wall sprays out
  // Cloud size in cells (half width), the big one is double. It bumps walls and fizzles sprays
  // at 85% of that, so the puffs squish a little against the tiles.
  const R = 0.85;
  const FLIP = 0.26; // how long a tile takes to turn over
  const PROGRESS_KEY = 'gi.gastrap.v1';
  const OUT = '#3F230C';
  // Spritz's one-liners
  const SAY = {
    start: ['Swipe to spray a wall. Box them in!', "Pssht! Let's freshen this place up.", 'Swipe across or down to spray.'],
    sbd: ["Some of them are sneaky. Watch the faint ones.", 'Silent but deadly. Keep your eyes peeled.'],
    big: ["Oh no. That big one's been brewing all day.", 'Mind the big fella. He bounces slow.'],
    hotbox: ['Five of them. Who did this?', 'Hold your breath and get spraying.'],
    trap: ['Pssht! Lovely.', 'Freshened!', 'Smells like a meadow now.', 'Get in there!', 'Boxed him in!'],
    small: ['Tight squeeze for that one.', 'Nowhere to go now, mate.'],
    fizzle: ['Ugh. Straight through it.', 'It touched my spray!', "Wasted a can. Don't let them touch it.", 'Phwoar. That got through.'],
    last: ['Last can! Careful!', 'One can left. Make it count.'],
    busy: ['One wall at a time!', "I'm still spraying!"],
    win: ['Room freshened!', 'You could eat off that floor. Please don\'t.'],
  };
  const GASSED = [
    "Out of cans. Someone open a window.",
    "The room wins. It always wins.",
    "That's not a smell, that's a weather system.",
    "Breathe through your mouth. No, wait, don't.",
    "Lock the door and walk away.",
  ];
  // Branch previews unlock every room so they can all be tested
  const preview = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname);

  const ARROW = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18"/><path d="M7 8l-4 4 4 4"/><path d="M17 8l4 4-4 4"/></svg>';

  // ── ART ──
  // Drawn in the arcade's 200 × 200 cartoon box
  // What comes up on clean floor
  const BLOOMS = {
    daisy: c => K.art.flower(c, {}),
    lavender: c => K.art.flower(c, { petal: '#C79BF2' }),
    blossom: c => K.art.flower(c, { petal: '#FF9FC6', mid: '#FFF3B0' }),
    hibiscus: c => K.art.flower(c, { petal: '#FF6F55', mid: '#FFE25A' }),
    starfish(c) {
      let d = '';
      for (let i = 0; i < 5; i++) {
        const a = i * K.TAU / 5 - K.TAU / 4, p = (r, b) => `${(100 + Math.cos(b) * r).toFixed(1)} ${(104 + Math.sin(b) * r).toFixed(1)}`;
        d += `${i ? 'L' : 'M'}${p(80, a - 0.2)} Q${p(98, a)} ${p(80, a + 0.2)} Q${p(46, a + 0.4)} ${p(36, a + K.TAU / 10)} Q${p(46, a + K.TAU / 5 - 0.4)} ${p(80, a + K.TAU / 5 - 0.2)} `;
      }
      K.art.ink(c, d + 'Z', ['#FFC184', '#F0793A'], 14, 186, 8);
      K.art.eyes(c, 100, 98, 34, 13, 15, { look: [0.2, 0.2] }); K.art.mouth(c, 100, 124, 26, 9, 'smile');
    },
    shell(c) {
      K.art.ink(c, 'M100 178 L78 164 Q22 134 24 88 Q30 34 100 28 Q170 34 176 88 Q178 134 122 164 Z', ['#FFE3EC', '#F191B4'], 28, 178, 8);
      K.art.line(c, 'M100 164 L100 48 M88 160 Q60 110 62 58 M112 160 Q140 110 138 58 M80 158 Q38 128 38 88 M120 158 Q162 128 162 88', '#CB5F88', 7, 0.75);
    },
    lemon(c) {
      K.art.oval(c, 100, 100, 80, 80, ['#FFE75E', '#F2B51C'], 8); K.art.oval(c, 100, 100, 63, 63, '#FFFBE2');
      c.fillStyle = '#FFD93B';
      for (let i = 0; i < 8; i++) { const a = i * K.TAU / 8; c.beginPath(); c.moveTo(100 + Math.cos(a) * 9, 100 + Math.sin(a) * 9); c.arc(100, 100, 55, a - 0.31, a + 0.31); c.closePath(); c.fill(); }
    },
    melon(c) {
      K.art.ink(c, 'M14 66 Q100 14 186 66 L112 180 Q100 194 88 180 Z', ['#3FA85A', '#2E7D4A'], 30, 190, 8);
      K.art.ink(c, 'M32 72 Q100 36 168 72 L108 168 Q100 178 92 168 Z', '#EAFBD8');
      K.art.ink(c, 'M42 78 Q100 48 158 78 L106 160 Q100 168 94 160 Z', ['#FF7A7A', '#E8394C'], 56, 164);
      for (const [x, y] of [[78, 86], [122, 86], [100, 102], [100, 134]]) K.art.oval(c, x, y, 6, 9, K.DARK);
    },
    pineapple(c) {
      for (const [a, k] of [[-0.6, '#2E7D4A'], [0.6, '#2E7D4A'], [-0.25, '#4CAF6E'], [0.25, '#4CAF6E'], [0, '#7BD88F']]) { c.save(); c.translate(100, 78); c.rotate(a); K.art.ink(c, 'M-14 0 Q-16 -44 0 -70 Q16 -44 14 0 Z', k, 0, 0, 7); c.restore(); }
      K.art.oval(c, 100, 130, 52, 58, ['#FFD84D', '#E8951C'], 8);
      K.art.line(c, 'M62 104 L128 176 M52 128 L104 184 M84 80 L146 150 M138 104 L72 176 M148 128 L96 184 M116 80 L54 150', '#B56A12', 5, 0.6);
    },
  };
  // Spritz the air freshener. col = can colours, push = button down, wave = arms up (0 to 1), arms: false for the small ones
  function spritz(c, o) {
    o = o || {};
    const { ink, line, oval, box, shine, face } = K.art, col = o.col || SCENTS[3].can, push = o.push || 0, sick = o.mood === 'dizzy';
    if (o.arms !== false) for (const s of [-1, 1]) {
      const up = (s < 0 ? o.left : o.right) != null ? (s < 0 ? o.left : o.right) : o.wave || 0;
      const hx = 100 + s * 72, hy = 136 - up * 72, d = `M${100 + s * 34} 116 Q${100 + s * 64} ${126 - up * 4} ${hx} ${hy}`;
      line(c, d, K.OUT, 18); line(c, d, col[1], 7); oval(c, hx, hy, 13, 13, ['#FFFFFF', '#D9E2EA'], 6);
    }
    box(c, 86, 10 + push * 10, 30, 30, 8, ['#FFFFFF', '#BECBD5'], 7); oval(c, 90, 24 + push * 10, 4, 5.5, K.DARK);
    ink(c, 'M64 66 Q64 36 88 34 L112 34 Q136 36 136 66 Z', K.TONES.steel, 34, 66);
    const side = c.createLinearGradient(60, 0, 140, 0);
    col.forEach((k, i) => side.addColorStop([0, 0.55, 1][i], k));
    box(c, 60, 54, 80, 132, 18, side, 7);
    c.fillStyle = '#FFF8EC'; c.fillRect(63.5, 144, 73, 29); line(c, 'M62 143 L138 143 M62 174 L138 174', K.OUT, 4.5);
    c.save(); c.translate(100, 158.5); c.scale(0.135, 0.135); c.translate(-100, -100); BLOOMS[o.bloom || 'daisy'](c); c.restore();
    shine(c, 72, 98, 4, 28, 0.5);
    for (const s of [-1, 1]) oval(c, 100 + s * 28, 116, 8, 5, sick ? '#9BD24A' : '#FF8FB0');
    face(c, 100, 92, 0.94, { mood: o.mood || 'happy', look: o.look, shut: o.shut, skin: col[0], gap: 35 });
  }
  // The culprits. wear = what makes each one different
  const WHO = [
    { tone: ['#D8F383', '#7FB737'], mood: 'cheeky' },
    { tone: ['#F1E56F', '#B0981F'], mood: 'smug', wear: 'shades' },
    { tone: ['#B9EA74', '#5A9C36'], mood: 'smile', wear: 'tache' },
    { tone: ['#DDF7A4', '#8DBE45'], mood: 'glee', wear: 'hat' },
    { tone: ['#CBDD55', '#7F931C'], mood: 'happy', wear: 'bow' },
  ];
  const NINJA = { tone: ['#C2DE96', '#6F9447'], mood: 'angry', wear: 'ninja' }, UNIT = { tone: ['#C0D44F', '#62751A'], mood: 'cheeky', wear: 'brow' };
  const PUFFS = [[100, 46, 34], [148, 72, 33], [146, 122, 32], [102, 148, 34], [54, 126, 32], [50, 74, 33], [100, 98, 46]];
  // o: who, mood, look, shut, t (makes the puffs breathe), eyes (draw only those: a sneaky one in the dark)
  function cloud(c, o) {
    o = o || {};
    const { ink, line, oval, box, shine, face, puffs } = K.art, who = o.who || WHO[0], mood = o.mood || who.mood, t = o.t || 0, look = o.look || [0.2, 0.1];
    const f = { mood, look, shut: o.shut, skin: who.tone[0] };
    if (o.eyes) { face(c, 100, 90, 1.02, Object.assign(f, { mouth: false, skin: '#5B4488' })); return; }
    if (who.wear === 'ninja') for (const k of [0, 1]) { const w = Math.sin(t * 9 + k) * 9, s = look[0] > 0 ? -1 : 1; ink(c, `M${100 + s * 66} 86 Q${100 + s * 92} ${70 + k * 26 + w} ${100 + s * 112} ${82 + k * 30 - w} L${100 + s * 104} ${98 + k * 30 - w} Q${100 + s * 88} ${88 + k * 22} ${100 + s * 66} 100 Z`, ['#6D52A6', '#3E2A6B'], 70, 130, 6); }
    if (who.wear === 'hat') { ink(c, 'M104 -26 L70 38 Q100 54 132 36 Z', ['#FF9CC8', '#D1437F'], -26, 46); line(c, 'M90 4 L118 14 M80 24 L124 34', '#FFE98A', 7); oval(c, 104, -26, 11, 11, ['#FFE98A', '#E3A200'], 6); }
    puffs(c, PUFFS.map(([x, y, r], n) => [x, y, r * (1 + 0.055 * Math.sin(t * 5.6 + n * 1.7))]), who.tone, 12, 182);
    shine(c, 78, 40, 18, 7, 0.65, -0.4);
    if (who.wear === 'ninja') {
      ink(c, 'M24 72 Q100 56 176 72 L178 112 Q100 128 22 112 Z', ['#6D52A6', '#3E2A6B'], 60, 124, 6);
      face(c, 100, 90, 1.02, Object.assign(f, { mouth: false, skin: '#5B4488' }));
      return;
    }
    face(c, 100, 88, 1.04, f);
    if (who.wear === 'shades' && mood !== 'wow') {
      line(c, 'M40 76 L160 76', K.OUT, 8);
      for (const s of [-1, 1]) { ink(c, `M${100 + s * 4} 72 L${100 + s * 48} 72 Q${100 + s * 48} 108 ${100 + s * 28} 108 Q${100 + s * 6} 108 ${100 + s * 4} 72 Z`, ['#4B4B58', '#17171C'], 72, 108, 5); line(c, `M${100 + s * 26 - 8} 80 l9 14`, '#fff', 5, 0.55); }
    } else if (who.wear === 'tache') ink(c, 'M100 110 Q84 96 64 112 Q52 120 44 110 Q50 136 78 128 Q94 124 100 116 Q106 124 122 128 Q150 136 156 110 Q148 120 136 112 Q116 96 100 110 Z', ['#8A5327', '#4E2A10'], 98, 132, 5);
    else if (who.wear === 'bow') { for (const s of [-1, 1]) ink(c, `M100 162 L${100 + s * 36} 144 Q${100 + s * 44} 162 ${100 + s * 36} 182 Z`, K.TONES.red, 144, 182, 6); oval(c, 100, 163, 10, 11, K.TONES.red, 6); }
    else if (who.wear === 'brow') { line(c, 'M52 68 Q76 50 100 66 Q124 50 148 68', K.OUT, 15); for (const s of [-1, 1]) box(c, 100 + s * 15 - 6, 114, 12, 14, 3, '#FFFDF2', 4); for (const [x, y] of [[70, 140], [86, 148], [114, 148], [130, 140], [100, 154]]) oval(c, x, y, 2.6, 2.6, '#4E5E14'); }
  }
  // The bathroom. gas = how much of it is still hanging about (0 to 1)
  function windowPane(c, o) {
    const { box, line, oval, face, puffs } = K.art;
    c.save(); box(c, 26, 22, 148, 138, 12, ['#8AD6F9', '#DDF6FF'], 0); c.fill(); c.clip();
    c.save(); c.globalAlpha = 1 - o.gas; oval(c, 132, 66, 30, 30, ['#FFF0A0', '#FFC63A'], 6); face(c, 132, 62, 0.42, { mood: 'smile', skin: '#FFE27A' }); c.restore();
    oval(c, 60, 172, 70, 44, ['#8EDB70', '#4FA94B']); oval(c, 150, 178, 66, 40, ['#7BD06A', '#459C45']);
    if (o.gas > 0.02) { c.globalAlpha = o.gas; const g = Math.sin(o.t || 0) * 6; puffs(c, [[40, 150, 44], [92 + g, 158, 48], [150, 148, 46], [52 - g, 92, 46], [112, 96, 50], [168, 84, 40], [84, 44, 44], [140 + g, 36, 42], [34, 34, 34]], ['#C9E070', '#86A83A'], 0, 180, 4); }
    c.restore();
    line(c, 'M100 24 L100 158 M28 92 L172 92', K.OUT, 17); line(c, 'M100 24 L100 158 M28 92 L172 92', '#FFFFFF', 7);
    box(c, 26, 22, 148, 138, 12, null, 18); c.strokeStyle = '#fff'; c.lineWidth = 8; box(c, 26, 22, 148, 138, 12); c.stroke();
    box(c, 12, 160, 176, 22, 8, ['#FFFFFF', '#CDD9E2'], 7);
  }
  function fan(c, o) {
    const { box, oval, line, shine } = K.art;
    box(c, 18, 18, 164, 164, 26, K.TONES.steel, 8); oval(c, 100, 100, 66, 66, ['#2C3338', '#4B565E'], 7);
    c.save(); c.translate(100, 100); c.rotate(o.a || 0);
    for (let i = 0; i < 4; i++) { c.rotate(K.TAU / 4); K.art.ink(c, 'M0 -8 Q30 -34 54 -14 Q58 6 40 12 Q18 12 0 8 Z', ['#DCE6ED', '#9DB0BE'], -30, 12, 5); }
    c.restore();
    line(c, 'M100 34 L100 166 M34 100 L166 100 M53 53 L147 147 M147 53 L53 147', '#6D7C88', 4, 0.8);
    oval(c, 100, 100, 17, 17, K.TONES.gold, 6); shine(c, 40, 34, 14, 5, 0.8, -0.3);
  }
  // Rubber duck, a candle and a spare roll. Every dunny has them.
  function shelf(c) {
    const { box, oval, ink, eyes } = K.art;
    box(c, 6, 158, 188, 20, 8, K.TONES.wood, 7);
    box(c, 22, 104, 30, 54, 6, ['#FFF8EC', '#E8D3AE'], 6); ink(c, 'M37 62 Q56 88 37 102 Q18 88 37 62 Z', ['#FFE98A', '#F0803C'], 62, 102, 5);
    ink(c, 'M66 126 Q60 158 104 158 Q140 158 138 126 Q128 136 112 124 Q90 112 66 126 Z', ['#FFE25A', '#F0A81E'], 112, 158, 6); oval(c, 86, 104, 24, 23, ['#FFEC7A', '#F5BE2C'], 6);
    ink(c, 'M62 106 Q46 104 44 112 Q52 120 66 116 Z', ['#FF9A4A', '#E0662B'], 104, 118, 5); eyes(c, 80, 98, 0, 8, 9, { one: 1, look: [-0.4, 0] });
    c.save(); c.translate(148, 110); c.scale(0.42, 0.52); c.translate(-100, -100); K.art.roll(c, { plain: 1 }); c.restore();
  }
  // Pictures for the instructions
  function demo(c, o) {
    const { box, line } = K.art, S = SCENTS[3];
    const floor = (x, y, w, h, cols) => { for (let r = 0; r * 28 < h; r++) for (let k = 0; k * 28 < w; k++) { c.fillStyle = cols[(r + k) % 2]; c.fillRect(x + k * 28, y + r * 28, Math.min(28, w - k * 28), Math.min(28, h - r * 28)); } };
    const foam = (x0, x1, y) => K.art.puffs(c, Array.from({ length: Math.round((x1 - x0) / 13) }, (_, i) => [x0 + i * 13, y + (i % 2 ? 3 : -3), 11]), ['#FFFFFF', '#FFC4DE'], y - 14, y + 14, 6);
    c.save(); box(c, 16, 16, 168, 168, 18); c.clip(); floor(16, 16, 168, 168, S.murk);
    if (o.k === 1) floor(16, 100, 168, 84, S.clean);
    c.restore();
    box(c, 16, 16, 168, 168, 18, null, 8);
    if (o.k === 0) { foam(34, 172, 84); K.at(c, 30, 84, 66, x => spritz(x, { arms: false, mood: 'strain' }), { rot: Math.PI / 2 }); K.at(c, 172, 84, 66, x => spritz(x, { arms: false, mood: 'strain' }), { rot: -Math.PI / 2 }); box(c, 90, 84, 25, 58, 12, ['#FFFFFF', '#D3DDE6'], 7); box(c, 82, 124, 62, 54, 22, ['#FFFFFF', '#C6D2DC'], 7); }
    else if (o.k === 1) { line(c, 'M18 100 L182 100', K.OUT, 9); for (const [x, y, b] of [[48, 128, 'blossom'], [100, 158, 'daisy'], [150, 130, 'blossom']]) K.at(c, x, y, 34, BLOOMS[b], { bold: 1.3 }); K.at(c, 104, 56, 82, x => cloud(x, { mood: 'scared' }), { bold: 1.2 }); }
    else { foam(26, 92, 104); K.at(c, 126, 92, 112, x => cloud(x, { mood: 'glee' }), { bold: 1.1 }); for (const a of [2.6, 3.2, 3.8]) line(c, `M${126 + Math.cos(a) * 62} ${92 + Math.sin(a) * 62} L${126 + Math.cos(a) * 82} ${92 + Math.sin(a) * 82}`, '#FFE25A', 9); }
  }

  const CSS = `
  .gt { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .gt-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .gt-stat { flex: 1; min-width: 0; }
  .gt-stat.wide { flex: 1.7; }
  .gt-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .gt-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; white-space: nowrap; }
  .gt-val.green { color: var(--green, #4caf6e); }
  .gt-cans { display: flex; height: 25px; margin-left: -9px; }
  .gt-cans img { margin: -3px -5px -3px 0; }
  .gt-cans img { transition: opacity 0.3s, filter 0.3s; }
  .gt-cans img.out { opacity: 0.35; filter: grayscale(1); animation: gtOut 0.5s; }
  @keyframes gtOut { 0% { transform: scale(1.7) rotate(0); } 40% { transform: scale(1.4) rotate(-30deg); } 70% { transform: scale(1.1) rotate(22deg); } }
  .gt-mute { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px;
    padding: 0; cursor: pointer; flex-shrink: 0; }
  .gt-fresh { display: flex; align-items: center; gap: 8px; margin: 0 2px 6px; flex-shrink: 0; }
  .gt-fresh .gt-lbl { min-width: 104px; }
  .gt-fresh-bar { position: relative; flex: 1; height: 15px; border-radius: 8px; background: #120c05; border: 2px solid ${OUT}; box-shadow: 0 0 0 1px rgba(224,123,0,0.3); }
  .gt-fresh-fill { position: relative; height: 100%; width: 0; border-radius: 6px; background: linear-gradient(var(--gt-a, #ff9cc8), var(--gt-b, #e4508f)); transition: width 0.55s cubic-bezier(.3,1.5,.5,1); overflow: hidden; }
  .gt-fresh-fill::before { content: ''; position: absolute; left: 5px; right: 5px; top: 2px; height: 3px; border-radius: 2px; background: rgba(255,255,255,0.65); }
  .gt-fresh-fill.done { background: linear-gradient(#8ae6a0, #35a85a); }
  /* Where you need to get to */
  .gt-fresh-goal { position: absolute; top: -5px; bottom: -5px; width: 5px; margin-left: -2px; border-radius: 3px; background: var(--gold, #f5c842); border: 1.5px solid ${OUT}; }
  .gt-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; }
  .gt-stage canvas { display: block; touch-action: none; }
  .gt-bar { display: flex; align-items: flex-end; gap: 8px; flex-shrink: 0; padding-top: 4px; min-height: 78px; }
  .gt-spritz { width: 64px; height: 76px; flex-shrink: 0; }
  .gt-say { flex: 1; min-width: 0; align-self: center; position: relative; background: #fff8ec; color: ${OUT}; border: 3px solid ${OUT};
    border-radius: 14px; padding: 8px 11px; font-size: 13px; font-weight: 700; line-height: 1.25; box-shadow: 0 4px 0 rgba(0,0,0,0.3); transform-origin: 0 80%; }
  .gt-say.new { animation: gtSay 0.34s cubic-bezier(.2,1.6,.4,1); }
  @keyframes gtSay { from { transform: scale(0.5) rotate(-4deg); opacity: 0; } }
  .gt-say::before { content: ''; position: absolute; left: -11px; bottom: 12px; border: 6px solid transparent; border-right-color: ${OUT}; border-left-width: 0; border-right-width: 9px; }
  .gt-say::after { content: ''; position: absolute; left: -6px; bottom: 13px; border: 5px solid transparent; border-right-color: #fff8ec; border-left-width: 0; border-right-width: 7px; }
  .gt-dir { flex-shrink: 0; align-self: center; display: flex; flex-direction: column; align-items: center; gap: 2px; border: 1.5px solid rgba(245,200,66,0.6);
    border-radius: 12px; background: transparent; color: var(--gold, #f5c842); cursor: pointer; padding: 8px 10px 6px; min-width: 56px; }
  .gt-dir i { display: block; height: 22px; transition: transform 0.28s cubic-bezier(.3,1.8,.5,1); }
  .gt-dir.down i { transform: rotate(90deg); }
  .gt-dir span { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1px; text-transform: uppercase; color: var(--muted, #a08060); }
  .gt-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .gt-screen > :first-child { margin-top: auto; }
  .gt-screen > :last-child { margin-bottom: auto; }
  .gt-screen[hidden] { display: none; }
  .gt-hero { line-height: 1; flex-shrink: 0; filter: drop-shadow(0 0 24px rgba(228,80,143,0.4)); }
  .gt-title { font-family: 'Bebas Neue', sans-serif; font-size: min(64px, 15.9vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .gt-title.amber { color: #ff9440; }
  .gt-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .gt-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .gt-instr-text { font-size: 14px; line-height: 1.5; margin: 0 0 8px; }
  .gt-demo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 2px 0 10px; text-align: center; }
  .gt-demo img { width: 100%; max-width: 84px; height: auto; margin-bottom: 3px; }
  .gt-demo b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 17px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .gt-demo span { font-family: 'DM Mono', monospace; font-size: 10px; line-height: 1.3; color: var(--muted, #a08060); display: block; }
  .gt-levels { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-bottom: 4px; }
  .gt-level { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; cursor: pointer;
    background: var(--surface, #231a0a); border: 1.5px solid rgba(245,200,66,0.45); border-radius: 16px; padding: 10px 14px; color: inherit; }
  .gt-level:disabled { opacity: 0.4; cursor: default; border-color: rgba(224,123,0,0.25); }
  .gt-level-n { font-family: 'Bebas Neue', sans-serif; font-size: 34px; color: var(--gold, #f5c842); width: 26px; text-align: center; }
  .gt-level-t { flex: 1; min-width: 0; }
  .gt-level-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 21px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .gt-level-t span { font-family: 'DM Mono', monospace; font-size: 10px; color: var(--muted, #a08060); }
  .gt-play { flex-shrink: 0; min-width: 64px; text-align: center; background: var(--gold, #f5c842); color: #1a1208; border-radius: 10px;
    padding: 8px 12px; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 2px; line-height: 1; white-space: nowrap; }
  .gt-play.locked { background: none; color: var(--muted, #a08060); border: 1px solid rgba(224,123,0,0.35); padding: 6px 12px; }
  .gt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .gt-grid .gt-val { font-size: min(32px, 7.6vw); }
  .gt-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 5px 0;
    border-bottom: 1px dashed rgba(160,128,96,0.35); font-size: 14px; }
  .gt-row b { font-family: 'Bebas Neue', sans-serif; font-size: 22px; font-weight: 400; letter-spacing: 1px; }
  .gt-row.total { border-bottom: none; padding-top: 9px; }
  .gt-row.total b { font-size: 30px; color: var(--green, #4caf6e); }
  .gt-quip { font-size: 15px; line-height: 1.4; margin: -4px 0 14px; opacity: 0.9; }
  .gt-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .gt-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 20px; }
  .gt-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 20px; cursor: pointer; }
  .gt-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  @media (max-height: 700px) { .gt-row { padding: 2px 0; } .gt-row.total { padding-top: 5px; } }
  @media (prefers-reduced-motion: reduce) { .gt-say.new, .gt-cans img.out { animation: none; } .gt-dir i { transition: none; } }
  `;

  function injectCss() {
    if (document.getElementById('gt-style')) return;
    const s = document.createElement('style');
    s.id = 'gt-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── ROOM ──
  // The room is a grid: 1 = freshened (or the outside wall), 0 = still stinks.
  function makeRoom(cols, rows) {
    const cells = new Uint8Array(cols * rows);
    for (let c = 0; c < cols; c++) { cells[c] = 1; cells[(rows - 1) * cols + c] = 1; }
    for (let r = 0; r < rows; r++) { cells[r * cols] = 1; cells[r * cols + cols - 1] = 1; }
    return cells;
  }
  // Fill every empty cell that no cloud can reach. Returns how many cells were freshened.
  function capture(cells, cols, rows, clouds) {
    const seen = new Uint8Array(cells.length), stack = [];
    clouds.forEach(k => {
      const i = Math.floor(k.y) * cols + Math.floor(k.x);
      if (!cells[i] && !seen[i]) { seen[i] = 1; stack.push(i); }
    });
    while (stack.length) {
      const i = stack.pop(), c = i % cols;
      const next = [i - cols, i + cols, c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1];
      for (const j of next) if (j >= 0 && j < cells.length && !cells[j] && !seen[j]) { seen[j] = 1; stack.push(j); }
    }
    let got = 0;
    for (let i = 0; i < cells.length; i++) if (!cells[i] && !seen[i]) { cells[i] = 2; got++; }
    return got;
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, clock, pick, rnd, TAU } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="gt">
        <div class="gt-hud">
          <div class="gt-stat"><div class="gt-lbl">Room</div><div class="gt-val" data-room>1</div></div>
          <div class="gt-stat wide"><div class="gt-lbl">Cans</div><div class="gt-val gt-cans" data-cans></div></div>
          <div class="gt-stat"><div class="gt-lbl">Paid to play</div><div class="gt-val green" data-paid>$0.00</div></div>
          <button type="button" class="gt-mute" data-mute aria-label="Sound"></button>
        </div>
        <div class="gt-fresh"><div class="gt-lbl" data-freshlbl>Fresh 0%</div><div class="gt-fresh-bar"><div class="gt-fresh-fill" data-fresh></div><div class="gt-fresh-goal" data-goal></div></div></div>
        <div class="gt-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="gt-bar">
          <canvas class="gt-spritz" data-spritz width="2" height="2"></canvas>
          <div class="gt-say" data-say aria-live="polite"></div>
          <button type="button" class="gt-dir" data-dir aria-label="Spray direction"><i>${ARROW}</i><span></span></button>
        </div>
        <div class="gt-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      wrap: $('.gt'), stage: $('.gt-stage'), canvas: $('.gt-stage canvas'), screen: $('[data-screen]'), msg: $('[data-msg]'),
      room: $('[data-room]'), cans: $('[data-cans]'), paid: $('[data-paid]'),
      fresh: $('[data-fresh]'), freshLbl: $('[data-freshlbl]'), goal: $('[data-goal]'),
      spritz: $('[data-spritz]'), say: $('[data-say]'), dir: $('[data-dir]'),
    };
    sound.prime(['start', 'spray', 'toot', 'fart', 'squeaker', 'ripper', 'boing', 'pop', 'sparkle', 'ding', 'clonk', 'whoosh', 'nope', 'win', 'lose', 'tap']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d'), sctx = el.spritz.getContext('2d');
    const fx = K.fx(20);

    let T = 20, W = 0, H = 0, SW = 0, SH = 0, ox = 0, oy = 0, dpr = 1, bg = null, clean = null, haze = null, mist = null, mctx = null, murk = null, mistT = 0, spr = null;
    const g = {
      state: 'title', lv: 0, L: LEVELS[0], S: SCENTS[0], cols: COLS, rows: 22, cells: null, clouds: [], wall: null,
      dir: 'h', cans: 3, lost: 0, secs: 0, pct: 0, inner: 1, t: 0, ready: 0, end: 0, streak: 0,
      show: null, at: null, flips: [], blooms: [], stinks: [], mood: '', moodT: 0, push: 0, spin: 0, look: [0, 0],
    };
    let alive = true, frame = null, last = 0, endTimer = 0, hud = {}, touch = null, path = null, bounced = 0;
    // The same cell always gets the same bit of dirt or the same flower
    const hash = i => { let h = Math.imul(i + 1 + g.lv * 977, 0x9E3779B1); h = Math.imul(h ^ h >>> 15, 0x85EBCA6B); h = Math.imul(h ^ h >>> 13, 0xC2B2AE35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

    // ── LAYOUT ──
    // The room keeps 16 columns; how many rows depends on the shape of the screen. Anything left over
    // is the back wall of the bathroom.
    function roomRows() {
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return 22;
      return clamp(Math.floor(r.height / (r.width / COLS) - 2.7), 16, 26);
    }
    function layout() {
      if (!g.cells) return;
      const r = el.stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      SW = Math.floor(r.width); SH = Math.floor(r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      T = Math.max(10, Math.floor(Math.min(SW / g.cols, SH / g.rows) * dpr) / dpr);
      W = T * g.cols; H = T * g.rows;
      ox = Math.round((SW - W) / 2 * dpr) / dpr; oy = SH - H;
      el.canvas.width = Math.floor(SW * dpr); el.canvas.height = Math.floor(SH * dpr);
      el.canvas.style.width = SW + 'px'; el.canvas.style.height = SH + 'px';
      el.spritz.width = 64 * dpr; el.spritz.height = 76 * dpr;
      fx.unit = T;
      const k = T * dpr, can = mood => K.spr(k * 1.7, c => spritz(c, { arms: false, mood, col: g.S.can, bloom: g.S.bloom[0] }), { bold: 1.3 });
      spr = { can: can('strain'), eek: can('wow'), out: can('dizzy'), bloom: g.S.bloom.map(b => K.spr(k * 1.06, BLOOMS[b], { bold: 1.35 })) };
      paintRoom();
      build();
      draw();
    }
    // Everything that stays put, drawn once: the back wall, the tiles round the edge, the stinky floor,
    // and a whole clean floor to show bits of as it's freshened
    function paintRoom() {
      const { cols, rows, S } = g, layer = () => { const k = document.createElement('canvas'); k.width = Math.ceil(SW * dpr); k.height = Math.ceil(SH * dpr); const c = k.getContext('2d'); c.scale(dpr, dpr); return [k, c]; };
      let c; [bg, c] = layer();
      K.tiles(c, SW, SH, T * 1.5, S.wall[0], S.wall[0], S.wall[1]);
      c.fillStyle = art.shade(c, ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0)', 'rgba(30,10,40,0.28)'], 0, oy + T); c.fillRect(0, 0, SW, oy + T);
      if (oy > T * 1.7) {
        K.at(c, SW * 0.315, oy + T * 0.16, Math.min(oy * 0.92, 78), shelf, { foot: true, bold: 1.2 });
        // A towel nobody's washed
        K.at(c, SW * 0.695, oy * 0.52, Math.min(oy * 0.98, 78), x => { art.line(x, 'M30 44 L170 44', K.OUT, 18); art.line(x, 'M30 44 L170 44', '#C9D8E2', 8); art.ink(x, 'M54 36 L146 36 L146 166 Q134 174 122 166 Q110 158 100 166 Q88 174 78 166 Q66 160 54 166 Z', ['#FFFFFF', '#DDE6EE'], 36, 170); art.box(x, 54, 116, 92, 16, 0, S.can[1], 4); art.shine(x, 72, 74, 5, 20, 0.9); }, { bold: 1.2 });
      }
      // Tiles round the edge
      art.box(c, ox, oy, W, H, T * 0.7, S.wall[1], 0);
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        if (r && k && r < rows - 1 && k < cols - 1) continue;
        const x = ox + k * T, y = oy + r * T;
        c.save(); c.translate(x, y);
        art.box(c, T * 0.04, T * 0.04, T * 0.92, T * 0.92, T * 0.2, null, 0); c.fillStyle = art.shade(c, S.wall, 0, T * 1.25); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.55)'; art.box(c, T * 0.16, T * 0.13, T * 0.42, T * 0.13, T * 0.06, null, 0); c.fill();
        c.restore();
      }
      const ix = ox + T, iy = oy + T, iw = W - 2 * T, ih = H - 2 * T;
      c.save();
      c.beginPath(); c.rect(ix, iy, iw, ih); c.clip();
      const floor = (k, a, b, gloss) => {
        for (let r = 1; r < rows - 1; r++) for (let q = 1; q < cols - 1; q++) {
          const x = ox + q * T, y = oy + r * T, e = 1 / dpr;
          k.fillStyle = (r + q) % 2 ? a : b; k.fillRect(x, y, T, T);
          k.fillStyle = `rgba(255,255,255,${gloss})`; k.fillRect(x + e, y + e, T - 2 * e, T * 0.09); k.fillRect(x + e, y + e, T * 0.07, T - 2 * e);
        }
      };
      c.fillStyle = S.murk[2]; c.fillRect(ix, iy, iw, ih);
      floor(c, S.murk[0], S.murk[1], 0.07);
      c.strokeStyle = S.murk[2]; c.lineWidth = Math.max(1, T * 0.06); c.beginPath();
      for (let k = 1; k < cols; k++) { c.moveTo(ox + k * T, iy); c.lineTo(ox + k * T, iy + ih); }
      for (let r = 1; r < rows; r++) { c.moveTo(ix, oy + r * T); c.lineTo(ix + iw, oy + r * T); }
      c.stroke();
      // Years of neglect
      const spot = i => [ix + hash(i) * iw, iy + hash(i + 1) * ih];
      for (let i = 0; i < 15; i++) { const [x, y] = spot(i * 3 + 500), r = T * (0.4 + hash(i + 640) * 1.1); c.fillStyle = 'rgba(20,24,8,0.17)'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, hash(i + 660) * 3, 0, TAU); c.ellipse(x + r * 0.8, y + r * 0.3, r * 0.5, r * 0.4, 0, 0, TAU); c.fill(); }
      for (let i = 0; i < 3; i++) { const [x, y] = spot(i * 3 + 700), r = T * (0.55 + hash(i + 740) * 0.5); art.oval(c, x, y, r * 1.3, r * 0.8, 'rgba(214,200,70,0.42)'); art.oval(c, x + r * 0.9, y + r * 0.5, r * 0.45, r * 0.3, 'rgba(214,200,70,0.42)'); art.shine(c, x - r * 0.4, y - r * 0.3, r * 0.35, r * 0.1, 0.45, -0.3); }
      c.lineCap = c.lineJoin = 'round';
      for (let i = 0; i < 6; i++) { const q = 1 + Math.floor(hash(i + 800) * (cols - 2)), r = 1 + Math.floor(hash(i + 820) * (rows - 2)), x = ox + q * T, y = oy + r * T; c.strokeStyle = 'rgba(16,18,6,0.6)'; c.lineWidth = T * 0.06; c.beginPath(); c.moveTo(x + T * 0.1, y + T * 0.05); c.lineTo(x + T * 0.42, y + T * 0.4); c.lineTo(x + T * 0.36, y + T * 0.62); c.lineTo(x + T * 0.7, y + T * 0.95); c.moveTo(x + T * 0.42, y + T * 0.4); c.lineTo(x + T * 0.8, y + T * 0.34); c.stroke(); }
      for (let i = 0; i < 5; i++) { const [x, y] = spot(i * 3 + 860); c.strokeStyle = 'rgba(24,14,6,0.75)'; c.lineWidth = T * 0.05; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + T * 0.5, y - T * 0.4, x + T * 0.6, y + T * 0.4, x + T * 0.2, y + T * 0.2); c.bezierCurveTo(x - T * 0.1, y, x + T * 0.3, y - T * 0.5, x + T * 0.8, y - T * 0.3); c.stroke(); }
      for (let i = 0; i < 4; i++) { const [x, y] = spot(i * 3 + 900); c.save(); c.translate(x, y); c.rotate(hash(i + 930) * 3); art.ink(c, new Path2D(`M${-T * 0.36} ${-T * 0.2} L${T * 0.3} ${-T * 0.26} L${T * 0.36} ${T * 0.12} L${T * 0.12} ${T * 0.22} L${T * 0.02} ${T * 0.14} L${-T * 0.32} ${T * 0.24} Z`), '#E9DFC6', 0, 0, T * 0.07); c.restore(); }
      const v = c.createRadialGradient(ix + iw / 2, iy + ih / 2, iw * 0.3, ix + iw / 2, iy + ih / 2, ih * 0.72); v.addColorStop(0, 'rgba(10,12,2,0)'); v.addColorStop(1, 'rgba(10,12,2,0.42)'); c.fillStyle = v; c.fillRect(ix, iy, iw, ih);
      c.fillStyle = 'rgba(10,8,2,0.34)'; c.fillRect(ix, iy, iw, T * 0.24); c.fillRect(ix, iy, T * 0.12, ih);
      c.restore();
      let k; [clean, k] = layer();
      floor(k, S.clean[0], S.clean[1], 0.75);
      k.fillStyle = 'rgba(80,30,80,0.13)'; k.fillRect(ix, iy, iw, T * 0.2); k.fillRect(ix, iy, T * 0.1, ih);
      // One soft green swirl, drifted about for the haze
      haze = document.createElement('canvas'); haze.width = haze.height = 128;
      const z = haze.getContext('2d');
      mist = document.createElement('canvas'); mist.width = Math.ceil(iw / 5); mist.height = Math.ceil(ih / 5); mctx = mist.getContext('2d');
      murk = document.createElement('canvas'); murk.width = bg.width; murk.height = bg.height;
      for (const [x, y, r] of [[64, 64, 60], [44, 52, 34], [84, 78, 36]]) { const q = z.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(190,226,90,0.27)'); q.addColorStop(1, 'rgba(190,226,90,0)'); z.fillStyle = q; z.fillRect(0, 0, 128, 128); }
      stir(still ? 0 : g.t);
    }
    const filled = (c, r) => c < 0 || r < 0 || c >= g.cols || r >= g.rows || g.cells[r * g.cols + c] > 0;

    // Works out the shape of the clean floor, and the line where it meets the stink
    function build() {
      const { cols, rows, show } = g, up = (c, r) => show[r * cols + c] === 2;
      path = { clean: new Path2D(), edge: new Path2D(), dark: new Path2D() };
      for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
        const x = ox + c * T, y = oy + r * T;
        if (up(c, r)) { let n = 1; while (c + n < cols - 1 && up(c + n, r)) n++; path.clean.rect(x, y, T * n, T); c += n - 1; }
      }
      for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
        if (up(c, r)) continue;
        const x = ox + c * T, y = oy + r * T;
        if (r > 1 && up(c, r - 1)) { path.dark.rect(x, y, T, T * 0.24); path.edge.moveTo(x, y); path.edge.lineTo(x + T, y); }
        if (r < rows - 2 && up(c, r + 1)) { path.edge.moveTo(x, y + T); path.edge.lineTo(x + T, y + T); }
        if (c > 1 && up(c - 1, r)) { path.dark.rect(x, y, T * 0.12, T); path.edge.moveTo(x, y); path.edge.lineTo(x, y + T); }
        if (c < cols - 2 && up(c + 1, r)) { path.edge.moveTo(x + T, y); path.edge.lineTo(x + T, y + T); }
      }
    }
    // Turns tiles over: any cell the room says is filled but the floor doesn't show yet.
    // when(c, r) = how long to wait, so it sweeps out from the wall that did it
    function freshen(when) {
      const { cols, rows } = g;
      for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
        const i = r * cols + c;
        if (!g.cells[i] || g.show[i]) continue;
        g.at[i] = still ? 0 : g.t + when(c, r);
        g.show[i] = still ? 2 : 1;
        if (!still) g.flips.push(i);
        if (hash(i) < 0.17) g.blooms.push(i);
      }
      if (still) build();
    }

    // The room with its haze drifted along a bit. It moves so slowly that ten times a second is plenty.
    // Mixed small, then blown up: it's a blur either way.
    function stir(t) {
      const mw = mist.width, mh = mist.height, c = murk.getContext('2d');
      mistT = t;
      mctx.clearRect(0, 0, mw, mh);
      for (let i = 0; i < 4; i++) { const a = t * (0.1 + i * 0.03) + i * 1.9, s = mw * (0.75 + i * 0.12); mctx.drawImage(haze, mw * (0.5 + Math.sin(a) * 0.42) - s / 2, mh * (0.5 + Math.cos(a * 0.8 + i) * 0.42) - s / 2, s, s); }
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.drawImage(mist, ox + T, oy + T, W - 2 * T, H - 2 * T);
    }

    // ── DRAW ──
    function draw() {
      if (!alive || !g.cells || !bg) return;
      const { cols, rows, S, t } = g, ix = ox + T, iy = oy + T, iw = W - 2 * T, ih = H - 2 * T, gas = clamp(1 - g.pct / g.L.target, 0, 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      if (!still && Math.abs(t - mistT) > 0.1) stir(t);
      K.blit(ctx, murk, 0, 0);
      drawWallThings(t, gas);
      // Stink lines, only over the dirty part
      ctx.save();
      ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
      drawStinks(t);
      ctx.restore();
      // Clean floor
      ctx.save(); ctx.clip(path.clean); ctx.drawImage(clean, 0, 0, SW, SH);
      if (!still) { const q = (t % 5.5) / 1.5; if (q < 1) { const x = ix - iw * 0.4 + q * iw * 1.9; ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.moveTo(x, iy); ctx.lineTo(x + T * 1.6, iy); ctx.lineTo(x + T * 1.6 - ih * 0.4, iy + ih); ctx.lineTo(x - ih * 0.4, iy + ih); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + T * 2.2, iy); ctx.lineTo(x + T * 2.7, iy); ctx.lineTo(x + T * 2.7 - ih * 0.4, iy + ih); ctx.lineTo(x + T * 2.2 - ih * 0.4, iy + ih); ctx.fill(); } }
      ctx.restore();
      ctx.fillStyle = 'rgba(16,14,2,0.4)'; ctx.fill(path.dark);
      ctx.strokeStyle = OUT; ctx.lineWidth = Math.max(2, T * 0.16); ctx.lineCap = 'round'; ctx.stroke(path.edge);
      for (const i of g.flips) {
        const q = (t - g.at[i]) / FLIP;
        if (q <= 0) continue;
        const c = i % cols, r = Math.floor(i / cols), s = ease.back(Math.min(1, q)), w = T * Math.abs(s);
        ctx.fillStyle = q < 0.5 ? '#FFFFFF' : (r + c) % 2 ? S.clean[0] : S.clean[1];
        ctx.fillRect(ox + (c + 0.5) * T - w / 2, oy + (r + 0.5) * T - T / 2, w, T);
      }
      art.box(ctx, ix, iy, iw, ih, T * 0.12, null, 0); ctx.strokeStyle = OUT; ctx.lineWidth = Math.max(2, T * 0.15); ctx.stroke();
      art.box(ctx, ox, oy, W, H, T * 0.7, null, 0); ctx.stroke();
      for (const i of g.blooms) {
        if (g.show[i] !== 2) continue;
        const q = still ? 1 : clamp((t - g.at[i] - FLIP) / 0.36, 0, 1), s = q < 1 ? ease.back(q) : 1;
        if (q > 0) K.stamp(ctx, spr.bloom[hash(i + 40) < 0.68 ? 0 : 1], ox + (i % cols + 0.5) * T, oy + (Math.floor(i / cols) + 0.5) * T, T * 0.98, { sx: s, sy: s, rot: (hash(i + 50) - 0.5) * 0.7 + (still ? 0 : Math.sin(t * 1.8 + i) * 0.1) });
      }
      drawAim();
      drawSpray(t);
      g.clouds.forEach((k, n) => drawCloud(k, n, t));
      fx.draw(ctx);
      ctx.restore();
      drawSpritz(t);
    }
    // The back wall: a window that clears, the one who did it, and a fan that's trying its best
    function drawWallThings(t, gas) {
      if (oy <= T * 1.7) return;
      const s = Math.min(oy * 0.9, 74);
      K.at(ctx, SW * 0.13, oy * 0.5, s, c => windowPane(c, { gas: g.state === 'won' ? Math.max(0, gas - (t - g.end)) : g.state === 'lost' ? 1 : 0.15 + gas * 0.85, t: still ? 0 : t }), { bold: 1.15 });
      K.at(ctx, SW * 0.875, oy * 0.5, s, c => fan(c, { a: g.spin }), { bold: 1.15 });
      const toot = still || t >= g.ready ? 0 : Math.abs(Math.sin(t * 13)), mood = g.state === 'won' ? 'glee' : g.state === 'lost' ? 'dizzy' : t < g.ready ? 'strain' : g.moodT > t ? g.mood : 'smug';
      K.at(ctx, SW * 0.505, oy + T * 0.66, Math.min(oy * 1.42, 112), c => art.toilet(c, { mood, look: g.look, shut: art.blink(t, 1.3), gape: 0.5 + toot * 0.5 }), { foot: true, sx: 1 + toot * 0.06, sy: 1 - toot * 0.08 });
    }
    function drawStinks(t) {
      ctx.lineCap = 'round';
      for (const s of g.stinks) {
        const q = still ? 0.5 : (t - s.t) / 2.2;
        if (q < 0 || q > 1 || g.show[s.i]) continue;
        const x = ox + (s.i % g.cols + 0.5) * T, y = oy + (Math.floor(s.i / g.cols) + 0.9) * T - q * T * 0.7;
        ctx.strokeStyle = `rgba(205,235,120,${0.5 * Math.sin(q * Math.PI)})`; ctx.lineWidth = T * 0.13;
        for (const k of [-1, 0, 1]) { ctx.beginPath(); for (let j = 0; j <= 8; j++) { const v = j / 8, px = x + k * T * 0.42 + Math.sin(v * 7 + t * 4 + k) * T * 0.13, py = y - v * T * (k ? 0.9 : 1.25); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
      }
    }
    // Finger down but not swiped yet: shows where a tap would spray
    function drawAim() {
      if (!touch || touch.used || g.state !== 'play' || g.wall || g.t < g.ready) return;
      const [c, r] = cellAt(touch.x, touch.y);
      if (filled(c, r)) return;
      let a = 0, b = 0; const at = k => g.dir === 'h' ? filled(c + k, r) : filled(c, r + k);
      while (!at(a - 1)) a--; while (!at(b + 1)) b++;
      ctx.save(); ctx.globalAlpha = 0.6; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = T * 0.2; ctx.lineCap = 'round'; ctx.setLineDash([T * 0.01, T * 0.5]);
      ctx.beginPath();
      if (g.dir === 'h') { ctx.moveTo(ox + (c + a + 0.3) * T, oy + (r + 0.5) * T); ctx.lineTo(ox + (c + b + 0.7) * T, oy + (r + 0.5) * T); } else { ctx.moveTo(ox + (c + 0.5) * T, oy + (r + a + 0.3) * T); ctx.lineTo(ox + (c + 0.5) * T, oy + (r + b + 0.7) * T); }
      ctx.stroke(); ctx.restore();
    }
    // A wall still spraying: foam behind, and a can at each end going for its life
    function drawSpray(t) {
      const w = g.wall;
      if (!w) return;
      const flat = w.dir === 'h', pts = [], xy = (a, b) => flat ? [ox + a * T, oy + (w.r + 0.5 + b) * T] : [ox + (w.c + 0.5 + b) * T, oy + a * T];
      for (const h of w.halves) {
        if (h.dead || h.done || h.len <= 0) continue;
        for (let d = 0, k = 0; d < h.len; d += 0.4, k++) {
          const s = Math.min(1, (h.len - d) / 1.2 + 0.25) * (0.4 + hash(k * 7 + (h.sign > 0 ? 3 : 1)) * 0.13);
          const [x, y] = xy(h.from + h.sign * d, (k % 2 ? 0.1 : -0.1) + (still ? 0 : Math.sin(t * 9 + k * 1.3) * 0.05));
          pts.push([x, y, s * T]);
        }
      }
      ctx.fillStyle = OUT; ctx.beginPath(); for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r + T * 0.08, 0, TAU); } ctx.fill();
      ctx.fillStyle = g.S.wall[0]; ctx.beginPath(); for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r - T * 0.02, 0, TAU); } ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x - r * 0.1, y - r * 0.18, r * 0.72, 0, TAU); } ctx.fill();
      for (const h of w.halves) {
        if (h.dead || h.done) continue;
        const [x, y] = xy(h.from + h.sign * Math.max(0.2, h.len - 0.2), 0), near = g.clouds.some(k => Math.hypot(ox + k.x * T - x, oy + k.y * T - y) < (k.r + 2) * T);
        K.stamp(ctx, near ? spr.eek : spr.can, x, y, T * 1.7, { rot: (flat ? -h.sign * TAU / 4 : h.sign > 0 ? 0 : TAU / 2) + (still ? 0 : Math.sin(t * 34) * 0.1) });
      }
    }
    // Where a cloud is drawn: on its way out of the bowl, bouncing about, or going off like a balloon
    function place(k, n, t) {
      if (t < k.land) {
        const q = clamp((t - k.born) / (k.land - k.born), 0, 1), e = ease.out(q), x0 = SW * 0.505, y0 = oy + (oy > T * 1.7 ? 0 : T);
        return [K.lerp(x0, ox + k.x * T, e), K.lerp(y0, oy + k.y * T, e) - Math.sin(q * Math.PI) * T * 2, q <= 0 ? 0 : 0.25 + 0.75 * ease.back(q), 0];
      }
      if (g.state === 'won' && !still) {
        const q = clamp((t - g.end - n * 0.13) / 0.95, 0, 1), a = q * 13 + k.phase, w = q * 3.2;
        return [ox + clamp(k.x + Math.sin(a) * w, 1.5, g.cols - 1.5) * T, oy + clamp(k.y + Math.cos(a * 0.8) * w - q * 2, 1.5, g.rows - 1.5) * T, 1 - q * q, a * 0.7];
      }
      return [ox + k.x * T, oy + k.y * T, g.state === 'lost' && !still ? 1 + Math.min(0.35, (t - g.end) * 0.4) : 1, 0];
    }
    function drawCloud(k, n, t) {
      if (k.gone) return;
      const [x, y, big, rot] = place(k, n, t);
      if (big <= 0.02) return;
      const a = k.sbd && g.state === 'play' && t >= k.land ? 0.12 + 0.88 * Math.max(0, Math.sin((t - k.land) / 0.9 + k.phase)) ** 2 : 1;
      const sp = Math.hypot(k.vx, k.vy) || 1, size = k.r * 3.25 * T * big, since = t - k.hit;
      // Squashes against whatever it hit, then wobbles back
      const sq = still || since > 0.5 ? 0 : Math.cos(since * 21) * Math.exp(-since * 8) * 0.26, sx = k.side ? 1 + sq : 1 - sq, sy = k.side ? 1 - sq : 1 + sq;
      const tight = k.space < 34, mood = g.state === 'won' ? 'dizzy' : g.state === 'lost' ? 'glee' : tight ? 'scared' : k.moodT > t ? k.mood : '';
      const o = { who: k.who, mood, look: tight ? [Math.sin(t * 7) * 0.9, 0] : [k.vx / sp, k.vy / sp], shut: art.blink(t, k.phase), t: still ? 0 : t + k.phase * 3 };
      art.oval(ctx, x, y + k.r * T * 1.02 * big, k.r * T * 0.95 * big, k.r * T * 0.3 * big, `rgba(14,16,2,${0.34 * a})`);
      if (!still && a > 0.4 && g.state === 'play') for (let j = 1; j <= 3; j++) { ctx.fillStyle = `rgba(200,230,110,${0.17 * a * (4 - j) / 3})`; ctx.beginPath(); ctx.arc(x - k.vx / sp * j * T * 0.62 * k.r, y - k.vy / sp * j * T * 0.62 * k.r, k.r * T * (1.02 - j * 0.17), 0, TAU); ctx.fill(); }
      const put = { sx, sy, rot, alpha: a, bold: k.big ? 0.75 : 1.15 };
      K.at(ctx, x, y, size, c => cloud(c, o), put);
      // Sneaky ones fade right out, all but the eyes
      if (a < 0.42) { put.alpha = 0.42 - a * 0.6; K.at(ctx, x, y, size, c => cloud(c, Object.assign({ eyes: 1 }, o)), put); }
      if (tight && g.state === 'play' && !still) for (const s of [-1, 1]) { const q = (t * 1.7 + (s > 0 ? 0.5 : 0) + k.phase) % 1; ctx.save(); ctx.globalAlpha = 1 - q; art.oval(ctx, x + s * size * (0.34 + q * 0.16), y - size * (0.26 + Math.sin(q * 3) * 0.12), T * 0.15, T * 0.21, '#8FD6FF', Math.max(1.2, T * 0.08)); ctx.restore(); }
    }
    function drawSpritz(t) {
      const c = sctx, w = el.spritz.width, h = el.spritz.height, on = g.wall && g.state === 'play', mood = g.state === 'lost' ? 'dizzy' : g.state === 'won' ? 'glee' : on ? 'strain' : g.moodT > t ? (g.mood === 'glee' ? 'glee' : 'sad') : 'happy';
      const hop = g.state === 'won' && !still ? Math.abs(Math.sin(t * 9)) * 9 : 0, br = still ? 0 : Math.sin(t * 3.2) * 0.018, jolt = still ? 0 : g.talk > t ? Math.sin((g.talk - t) * 30) * 0.1 * (g.talk - t) / 0.4 : 0;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
      K.at(c, w / 2, h * 0.985 - hop * dpr, w * 1.12, x => spritz(x, { mood, col: g.S.can, bloom: g.S.bloom[0], shut: art.blink(t, 0.4), push: on ? 1 : 0, look: [0.35, on ? -0.9 : -0.25], left: mood === 'glee' ? 1 : mood === 'sad' || mood === 'dizzy' ? -0.1 : 0.12, right: mood === 'glee' ? 1 : on ? 0.95 : mood === 'happy' ? 0.35 + (still ? 0 : Math.sin(t * 2.4) * 0.12) : -0.1 }), { foot: true, sx: 1 - br - jolt, sy: 1 + br + jolt, rot: g.state === 'lost' ? 0.12 : 0, bold: 1.15 });
      if (on && !still) for (let i = 0; i < 4; i++) { const q = (t * 3 + i / 4) % 1; c.globalAlpha = 0.9 * (1 - q); c.fillStyle = '#fff'; c.beginPath(); c.arc(w * (0.42 - q * 0.42), h * (0.17 - Math.sin(i * 2.4) * 0.1 * q), w * (0.03 + q * 0.06), 0, TAU); c.fill(); } c.globalAlpha = 1;
    }

    function renderHud() {
      const room = String(g.lv + 1), paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      if (hud.room !== room) el.room.textContent = hud.room = room;
      if (hud.cans !== g.cans) {
        if (hud.cans == null) el.cans.innerHTML = K.pic(spritz, 31, { col: g.S.can, arms: false, bloom: g.S.bloom[0] }, 'gt-can').repeat(g.L.cans);
        [...el.cans.children].forEach((im, i) => im.classList.toggle('out', i >= g.cans));
        hud.cans = g.cans;
      }
      if (hud.paid !== paid) el.paid.textContent = hud.paid = paid;
      const pct = Math.floor(g.pct);
      if (hud.pct !== pct) {
        el.freshLbl.textContent = 'Fresh ' + pct + '% / ' + g.L.target + '%';
        hud.pct = pct;
        el.fresh.style.width = Math.min(100, pct) + '%';
        el.fresh.classList.toggle('done', pct >= g.L.target);
      }
      if (hud.goal !== g.L.target) { el.goal.style.left = g.L.target + '%'; hud.goal = g.L.target; }
    }
    function renderDir() {
      el.dir.classList.toggle('down', g.dir === 'v');
      el.dir.querySelector('span').textContent = g.dir === 'h' ? 'Across' : 'Down';
    }
    function say(key) {
      el.say.textContent = SAY[key] ? pick(SAY[key]) : key;
      el.say.classList.remove('new'); void el.say.offsetWidth; el.say.classList.add('new');
      g.talk = g.t + 0.4;
    }
    function react(mood, secs) { g.mood = mood; g.moodT = g.t + secs; }

    // ── GAME ──
    function freshPct() {
      let n = 0;
      for (let r = 1; r < g.rows - 1; r++) for (let c = 1; c < g.cols - 1; c++) if (g.cells[r * g.cols + c]) n++;
      return n / g.inner * 100;
    }
    function spawnClouds(L) {
      const list = [];
      const total = L.clouds + (L.big || 0);
      let plain = 0;
      for (let n = 0; n < total; n++) {
        const big = n >= L.clouds, sbd = n < (L.sbd || 0);
        const r = big ? R * 2 : R;
        let x, y, tries = 0;
        do {
          x = 1 + r + Math.random() * (g.cols - 2 - 2 * r);
          y = 1 + r + Math.random() * (g.rows - 2 - 2 * r);
          tries++;
        } while (tries < 50 && list.some(k => Math.hypot(k.x - x, k.y - y) < k.r + r + 1.5));
        // Always on a diagonal so nobody gets a cloud that only bounces up and down
        const a = (Math.PI / 180) * (25 + Math.random() * 40) + rnd(4) * Math.PI / 2;
        const v = L.speed * (big ? 0.6 : 1) * (0.9 + Math.random() * 0.2);
        // Out of the bowl one at a time
        const born = still ? 0 : 0.35 + n * 0.24;
        list.push({ x, y, r, hb: r * 0.85, vx: Math.cos(a) * v, vy: Math.sin(a) * v, sbd, phase: Math.random() * 6.28, big,
          who: big ? UNIT : sbd ? NINJA : WHO[(g.lv + plain++) % WHO.length], born, land: still ? 0 : born + 0.6, hit: -9, side: 0, space: 999, mood: '', moodT: 0 });
      }
      return list;
    }

    function startLevel(i) {
      sound.init();
      clearTimeout(endTimer);
      g.lv = i; g.L = LEVELS[i]; g.S = SCENTS[i % SCENTS.length];
      g.cols = COLS; g.rows = roomRows();
      g.cells = makeRoom(g.cols, g.rows);
      g.inner = (g.cols - 2) * (g.rows - 2);
      g.t = 0; g.clouds = spawnClouds(g.L); g.ready = Math.max(...g.clouds.map(k => k.land));
      g.wall = null; g.cans = g.L.cans; g.lost = 0; g.secs = 0; g.pct = 0; g.streak = 0; g.moodT = 0; g.talk = 0; g.look = [0, 0.4];
      g.show = new Uint8Array(g.cells.length); g.at = new Float32Array(g.cells.length); g.flips = []; g.blooms = [];
      g.stinks = Array.from({ length: 6 }, (_, n) => ({ i: rnd(g.cells.length), t: n * 0.4 - 1 }));
      fx.clear();
      el.wrap.style.setProperty('--gt-a', g.S.can[0]); el.wrap.style.setProperty('--gt-b', g.S.can[1]); el.wrap.style.setProperty('--gt-c', g.S.can[2]);
      el.screen.hidden = el.msg.hidden = true;
      g.state = 'play';
      hud = {};
      renderHud();
      layout();
      sound.play('start', { vol: 0.8 });
      // The silent ones really are
      g.clouds.forEach((k, n) => { if (!k.sbd && !still) sound.play(k.big ? 'ripper' : ['toot', 'fart', 'squeaker'][n % 3], { delay: k.born, vol: 0.7, rate: k.big ? 0.75 : 1 + n * 0.08 }); });
      say(g.L.sbd ? 'sbd' : g.L.big ? 'big' : g.L.clouds >= 5 ? 'hotbox' : 'start');
      startLoop();
    }

    // Start spraying from cell (c, r). Both halves grow out from the middle of that cell.
    function spray(c, r, dir) {
      if (g.state !== 'play' || g.t < g.ready) return;
      if (g.wall) { sound.play('nope', { vol: 0.6 }); say('busy'); return; }
      if (filled(c, r)) { sound.play('nope', { vol: 0.6 }); return; }
      const along = dir === 'h' ? c : r;
      g.wall = {
        dir, c, r, close: 9,
        halves: [
          { sign: -1, from: along + 0.5, len: 0, done: false, dead: false },
          { sign: 1, from: along + 0.5, len: 0, done: false, dead: false },
        ],
      };
      sound.play('spray', { pan: c / g.cols - 0.5 }); buzz(10);
      fx.burst('puff', ox + (c + 0.5) * T, oy + (r + 0.5) * T, 5, { speed: 4, size: 0.34, life: 0.45, grav: 0, drag: 3, col: '#FFFFFF' });
    }
    // The cells a half covers right now (whole cells only once they're finished)
    function halfCells(w, h, whole) {
      const out = [], a = h.from, b = h.from + h.sign * h.len;
      const lo = Math.floor(Math.min(a, b) + (whole ? 0 : 1e-6)), hi = Math.ceil(Math.max(a, b) - 1e-6);
      for (let k = lo; k < hi; k++) out.push(w.dir === 'h' ? [k, w.r] : [w.c, k]);
      return out;
    }
    function hitsHalf(k, w, h) {
      if (h.dead || h.done || h.len <= 0) return false;
      // The whole starting cell counts, because it gets filled by whichever half finishes
      const a = h.from, b = h.from + h.sign * h.len, start = Math.floor(h.from);
      const lo = Math.min(a, b, start), hi = Math.max(a, b, start + 1);
      const s = k.hb;
      if (w.dir === 'h') return k.x + s > lo && k.x - s < hi && k.y + s > w.r && k.y - s < w.r + 1;
      return k.y + s > lo && k.y - s < hi && k.x + s > w.c && k.x - s < w.c + 1;
    }
    function fizzle(w, h, by) {
      h.dead = true;
      g.cans--; g.lost++; g.streak = 0;
      sound.play('ripper'); sound.play('splat', { delay: 0.05, vol: 0.5 }); buzz([60, 30, 60]);
      const at = d => w.dir === 'h' ? [ox + (h.from + h.sign * d) * T, oy + (w.r + 0.5) * T] : [ox + (w.c + 0.5) * T, oy + (h.from + h.sign * d) * T];
      for (let d = 0; d < h.len; d += 0.6) fx.burst('puff', ...at(d), 1, { speed: 3, size: 0.42, life: 0.75, grav: -3, drag: 2, col: pick(['#CBE77A', '#A5CF4D', '#E6F6B0']) });
      const [x, y] = at(h.len);
      fx.burst('blob', x, y, 9, { col: '#A5CF4D', speed: 11, size: 0.2, life: 0.7 });
      fx.burst('pic', x, y, 1, { img: spr.out, size: 0.95, speed: 13, arc: 1, spin: 16, life: 1.2, grav: 20 });
      fx.kick(7); fx.freeze(0.06);
      by.mood = 'glee'; by.moodT = g.t + 1.3; react('wow', 1.4);
      renderHud();
      if (g.cans <= 0) { lose(w, h); return; }
      fx.say('Fizzled!', clamp(x, T * 4, SW - T * 4), clamp(y - T * 1.5, oy + T * 3, SH - T * 3), { size: 1.9, col: '#C6E86C', rot: -0.06, life: 1.1 });
      say(g.cans === 1 ? 'last' : 'fizzle');
    }
    function finishHalf(w, h) {
      h.done = true;
      const tip = h.from + h.sign * h.len, [tx, ty] = w.dir === 'h' ? [ox + tip * T, oy + (w.r + 0.5) * T] : [ox + (w.c + 0.5) * T, oy + tip * T];
      halfCells(w, h, true).forEach(([c, r]) => { if (!filled(c, r)) g.cells[r * g.cols + c] = 1; });
      const before = g.pct;
      const got = capture(g.cells, g.cols, g.rows, g.clouds);
      g.pct = freshPct();
      sound.play('clonk', { vol: 0.5, rate: 1.3, pan: tx / SW - 0.5 });
      fx.burst('star', tx, ty, 5, { speed: 9, size: 0.24, life: 0.5, col: '#FFE25A' });
      fx.burst('puff', tx, ty, 3, { speed: 4, size: 0.34, life: 0.45, grav: 0, drag: 3, col: '#FFFFFF' });
      // Where the clean floor came up, for the words and the flowers
      let sx = 0, sy = 0, n = 0; const spots = [];
      for (let i = 0; i < g.cells.length; i++) if (g.cells[i] === 2 && !g.show[i]) { sx += i % g.cols; sy += Math.floor(i / g.cols); n++; if (hash(i + 9) < 0.09) spots.push(i); }
      const mid = Math.floor(h.from);
      freshen((c, r) => w.dir === 'h' ? (r === w.r ? Math.abs(c - mid) * 0.012 : 0.1 + Math.abs(r - w.r) * 0.042) : (c === w.c ? Math.abs(r - mid) * 0.012 : 0.1 + Math.abs(c - w.c) * 0.052));
      crowd();
      if (got > 0) {
        const gain = Math.round(g.pct - before), x = ox + (sx / n + 0.5) * T, y = oy + (sy / n + 0.5) * T;
        sound.play('whoosh', { vol: 0.5 }); sound.climb('ding', Math.min(9, g.streak * 2), { delay: 0.12, vol: 0.8 }); sound.climb('ding', Math.min(10, g.streak * 2 + 2), { delay: 0.22, vol: 0.6 }); buzz(15);
        if (gain >= 12) sound.play('sparkle', { delay: 0.25, vol: 0.7 });
        g.streak++;
        const big = clamp(1.3 + gain / 22, 1.3, 2.9);
        if (gain >= 1) fx.say('+' + gain + '%', clamp(x, T * 3, SW - T * 3), clamp(y, oy + T * 2.5, SH - T * 2.5), { size: big, col: gain >= 25 ? '#FFE25A' : '#FFFFFF', life: 1.25, rot: -0.05 });
        if (gain >= 30) fx.say(gain >= 45 ? 'Massive!' : 'Lovely!', clamp(x, T * 4, SW - T * 4), clamp(y + big * T, oy + T * 4, SH - T * 1.5), { size: 1.4, col: g.S.can[0], life: 1.25, rot: 0.04 });
        spots.slice(0, 16).forEach(i => fx.burst('pic', ox + (i % g.cols + 0.5) * T, oy + (Math.floor(i / g.cols) + 0.5) * T, 1, { img: spr.bloom[i % 2], size: 0.5, speed: 7, arc: 1.6, life: 0.9, grav: 12, spin: 5 }));
        fx.kick(Math.min(5, gain / 8));
        react('glee', 1.3);
        say(g.clouds.some(k => k.space < 34 && !k.told && (k.told = 1)) ? 'small' : 'trap');
      } else if (w.close < 0.5 && g.pct < g.L.target) fx.say('Phew!', clamp(tx, T * 3, SW - T * 3), clamp(ty, oy + T * 3, SH - T * 3), { size: 1.4, col: '#FFFFFF' });
    }
    // How much room each cloud has left. They don't like it when it's not much.
    function crowd() {
      const { cols, cells } = g;
      for (const k of g.clouds) {
        const seen = new Set([Math.floor(k.y) * cols + Math.floor(k.x)]), todo = [...seen];
        while (todo.length && seen.size < (k.big ? 130 : 50)) { const i = todo.pop(); for (const j of [i - 1, i + 1, i - cols, i + cols]) if (!cells[j] && !seen.has(j)) { seen.add(j); todo.push(j); } }
        k.space = seen.size / (k.big ? 3 : 1);
      }
    }

    function moveCloud(k, dt) {
      const blocked = (x, y) => {
        const c0 = Math.floor(x - k.hb), c1 = Math.floor(x + k.hb - 1e-6), r0 = Math.floor(y - k.hb), r1 = Math.floor(y + k.hb - 1e-6);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (filled(c, r)) return true;
        return false;
      };
      const steps = Math.max(1, Math.ceil(Math.hypot(k.vx, k.vy) * dt / 0.25));
      const sdt = dt / steps;
      let bump = 0;
      for (let s = 0; s < steps; s++) {
        const nx = k.x + k.vx * sdt;
        if (blocked(nx, k.y)) { k.vx = -k.vx; bump = 1; } else k.x = nx;
        const ny = k.y + k.vy * sdt;
        if (blocked(k.x, ny)) { k.vy = -k.vy; bump = 2; } else k.y = ny;
      }
      if (!bump) return;
      if (g.t - k.hit > 0.3) {
        k.hit = g.t; k.side = bump === 2 ? 1 : 0;
        const a = k.sbd ? 0 : 1, x = ox + (k.x - (bump === 1 ? Math.sign(k.vx) * k.r : 0)) * T, y = oy + (k.y - (bump === 2 ? Math.sign(k.vy) * k.r : 0)) * T;
        if (a) fx.burst('puff', x, y, 2, { speed: 4, size: 0.2 * (k.big ? 1.6 : 1), life: 0.4, grav: 0, drag: 3, col: '#D8F089' });
        // Only now and then, or five of them would drive you up the wall
        if (a && g.t - bounced > 0.28) { bounced = g.t; sound.play('boing', { vol: k.big ? 0.2 : 0.11, rate: (k.big ? 0.6 : 1.15) + k.phase * 0.08, pan: k.x / g.cols * 1.4 - 0.7 }); }
      }
    }

    function tick(dt) {
      g.t += dt;
      const t = g.t;
      if (g.flips.length) {
        const left = g.flips.filter(i => { if (t < g.at[i] + FLIP) return true; g.show[i] = 2; return false; });
        if (left.length !== g.flips.length) { g.flips = left; build(); }
      }
      for (const s of g.stinks) if (t - s.t > 2.2) { s.t = t + Math.random() * 0.8; s.i = Math.floor(Math.random() * g.cells.length); }
      // The fan gets going as the air clears
      g.spin += dt * (still ? 0 : g.state === 'lost' ? 0.6 : g.state === 'won' ? 26 : 2 + g.pct * 0.2 + (g.pct < 12 ? Math.sin(t * 5) * 1.6 : 0));
      if (g.state === 'play') {
        if (t >= g.ready) g.secs += dt;
        g.clouds.forEach(k => { if (t >= k.land) moveCloud(k, dt); });
        const near = g.clouds.reduce((a, b) => a.y < b.y ? a : b), lx = clamp((near.x / g.cols - 0.5) * 2.4, -1, 1);
        g.look[0] += (lx - g.look[0]) * Math.min(1, dt * 6); g.look[1] += (0.8 - g.look[1]) * Math.min(1, dt * 6);
        const w = g.wall;
        if (w) {
          for (const h of w.halves) {
            if (h.done || h.dead) continue;
            // Grow until the next cell along is already fresh
            h.len += GROW * dt;
            const tip = h.from + h.sign * h.len;
            const k = h.sign > 0 ? Math.floor(tip - 1e-6) : Math.floor(tip);
            const startCell = Math.floor(h.from);
            const cc = w.dir === 'h' ? [k, w.r] : [w.c, k];
            if (k !== startCell && filled(cc[0], cc[1])) {
              h.len = h.sign > 0 ? k - h.from : h.from - (k + 1);
            }
            // Did a cloud get there first?
            const hit = g.clouds.find(cl => hitsHalf(cl, w, h));
            if (hit) { fizzle(w, h, hit); if (g.state !== 'play') return; continue; }
            for (const cl of g.clouds) w.close = Math.min(w.close, (w.dir === 'h' ? Math.abs(cl.y - w.r - 0.5) : Math.abs(cl.x - w.c - 0.5)) - 0.5 - cl.hb);
            if (k !== startCell && filled(cc[0], cc[1])) finishHalf(w, h);
          }
          if (w.halves.every(h => h.done || h.dead)) g.wall = null;
          if (g.pct >= g.L.target) { win(w); return; }
        }
      } else if (g.state === 'won') g.clouds.forEach((k, n) => {
        const q = still ? 1 : (t - g.end - n * 0.13) / 0.95;
        if (q > 0 && !k.blown) { k.blown = 1; if (!still) sound.play('squeaker', { rate: 1.15 + n * 0.14, vol: 0.55 }); }
        if (q < 1 || k.gone) return;
        const [x, y] = place(k, n, t);
        k.gone = 1; sound.climb('pop', n); fx.ring(x, y, 2.4, '#FFFFFF', 0.4);
        fx.burst('pic', x, y, 7, { img: spr.bloom[n % 2], size: 0.55, speed: 11, life: 1, grav: 14, spin: 6 });
      });
      else if (g.state === 'lost' && !still) {
        // The stink takes the floor back
        const far = (t - g.end) * 26; let back = false;
        for (let i = 0; i < g.show.length; i++) if (g.show[i] === 2 && Math.hypot(i % g.cols - g.from[0], Math.floor(i / g.cols) - g.from[1]) < far) { g.show[i] = 0; back = true; if (hash(i + 3) < 0.05) fx.burst('puff', ox + (i % g.cols + 0.5) * T, oy + (Math.floor(i / g.cols) + 0.5) * T, 1, { speed: 2, size: 0.6, life: 0.7, grav: -3, col: '#A5CF4D' }); }
        if (back) build();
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
      if (g.state !== 'title' && !(g.state !== 'play' && !el.screen.hidden)) frame = requestAnimationFrame(loop);
    }
    function startLoop() {
      last = performance.now();
      if (!frame) frame = requestAnimationFrame(loop);
    }

    // ── SCREENS ──
    const starsFor = lost => Math.max(1, 3 - lost);
    const progress = () => {
      const p = K.load(PROGRESS_KEY, null) || {};
      return { unlocked: p.unlocked || 0, stars: p.stars || [], best: p.best || [] };
    };
    const endButtons = (again, ghost) => `
        <button type="button" class="gt-btn ${ghost ? 'ghost' : 'gik-chunk'}" data-again>${K.ui.icon('again')} ${again}</button>
        <button type="button" class="gt-link" data-levels>${K.ui.icon('levels')}All rooms</button>
        <button type="button" class="gt-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`;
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
      if (frame) { cancelAnimationFrame(frame); frame = null; }
      const p = progress();
      const open = i => preview || i <= p.unlocked;
      const pic = (k, name, desc) => `<div>${K.pic(demo, 84, { k }, 'gt-demo')}<b>${name}</b><span>${desc}</span></div>`;
      K.ui.show(el.screen, `
        <div class="gt-hero"><img class="game-hero-art gik-idle" src="icons/games/gas-trap.svg" alt="" width="112" height="112"></div>
        <div class="gt-title gik-title">Gas Trap</div>
        <div class="gt-sub">Box in the farts. Freshen the room.</div>
        <div class="gt-levels">
          ${LEVELS.map((L, i) => `<button type="button" class="gt-level" data-lv="${i}" ${open(i) ? '' : 'disabled'}>
            <div class="gt-level-n gik-num">${i + 1}</div>
            <div class="gt-level-t"><b>${L.name}</b><span>${open(i) ? L.sub + (p.best[i] ? ' · best ' + clock(p.best[i]) : '') : 'Clear room ' + i + ' first'}</span></div>
            ${p.stars[i] ? K.ui.stars(p.stars[i]) : ''}
            ${open(i) ? `<div class="gt-play gik-chip">Play ${K.ui.icon('play')}</div>` : `<div class="gt-play locked" aria-label="Locked">${K.pic('lock', 20)}</div>`}
          </button>`).join('')}
        </div>
        <div class="gt-box" style="margin-top:8px">
          <div class="gt-lbl" style="margin-bottom:6px">Instructions</div>
          <div class="gt-demo">${pic(0, 'Swipe', 'to spray a wall both ways')}${pic(1, 'Box them in', 'no cloud, clean floor')}${pic(2, 'Watch out', "don't let them touch it")}</div>
          <div class="gt-instr-text">When a wall closes, any floor with no fart cloud in it gets freshened. Freshen enough of the room to clear it.</div>
          <div class="gt-instr-text">If a cloud touches a wall while it's still spraying, it fizzles and you lose a can. Lose them all and you're gassed out.</div>
        </div>`);
      el.screen.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => startLevel(+b.dataset.lv); });
    }

    function win(w) {
      g.state = 'won';
      g.wall = null; g.end = g.t;
      const total = Math.max(1, Math.round(g.secs));
      const stars = starsFor(g.lost);
      const p = progress();
      p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars);
      const record = !p.best[g.lv] || total < p.best[g.lv];
      if (record) p.best[g.lv] = total;
      p.unlocked = Math.max(p.unlocked, Math.min(g.lv + 1, LEVELS.length - 1));
      K.save(PROGRESS_KEY, p);
      buzz([30, 60, 30]);
      say(rnd(2) ? 'win' : `Smells like ${g.S.name.toLowerCase()} in here.`);
      const more = g.lv + 1 < LEVELS.length;
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      const pct = Math.floor(g.pct);
      // The rest of the floor comes up on its own
      for (let i = 0; i < g.cells.length; i++) if (!g.cells[i]) g.cells[i] = 2;
      freshen((c, r) => 0.35 + Math.hypot(c - w.c, r - w.r) * 0.04);
      sound.play('sparkle', { delay: 0.3 }); sound.play('whoosh', { delay: 0.35, vol: 0.6 });
      fx.burst('conf', SW / 2, SH * 0.55, 44, { speed: 27, size: 0.3, life: 1.7, grav: 13, drag: 1, cols: K.PARTY });
      K.ui.flash(el.msg, 'Freshened!', 'good', 1800, '45%');
      endTimer = setTimeout(() => {
        if (!alive) return;
        sound.play('win');
        K.ui.show(el.screen, `
          <div class="gt-hero" data-hero></div>
          <div class="gt-title gik-title">Freshened!</div>
          <div class="gt-sub">Room ${g.lv + 1} · ${g.L.name}</div>
          ${K.ui.bigStars(stars)}
          <div class="gt-box">
            <div class="gt-lbl" style="margin-bottom:4px">Scent report · ${g.S.name}</div>
            <div class="gt-row"><span>Room freshened</span><b>${pct}%</b></div>
            <div class="gt-row"><span>Clouds trapped</span><b>${g.clouds.length}</b></div>
            <div class="gt-row"><span>Cans fizzled</span><b>${g.lost}</b></div>
            <div class="gt-row"><span>Time</span><b>${clock(total)}${record ? ' · record' : ''}</b></div>
            <div class="gt-row total"><span>Paid to play</span><b>${paid}</b></div>
          </div>
          ${more ? `<button type="button" class="gt-btn gik-chunk" data-next>${K.ui.icon('play')} Next room</button>` : ''}
          ${endButtons(more ? 'Do it again' : 'Play again', more)}`);
        // Spritz has a little dance
        const S = g.S;
        K.ui.hero(el.screen.querySelector('[data-hero]'), window.innerHeight < 700 ? 100 : 132, (c, t) => {
          for (let i = 0; i < 6; i++) { const q = (t * 0.55 + i / 6) % 1, s = i % 2 ? 1 : -1; K.at(c, 100 + s * (24 + q * 74), 52 - Math.sin(q * 3) * 46 + q * 96, 38 * Math.min(1, q * 4) * (1 - q * 0.3), BLOOMS[S.bloom[i % 2]], { rot: q * 5 * s, alpha: 1 - q * q * q, bold: 1.3 }); }
          const b = Math.sin(t * 8);
          K.at(c, 100 + b * 7, 192, 176, x => spritz(x, { mood: 'glee', col: S.can, bloom: S.bloom[0], push: b > 0 ? 1 : 0, left: 0.5 + b * 0.5, right: 0.5 - b * 0.5 }), { foot: true, rot: b * 0.1, sy: 1 - Math.abs(b) * 0.05 });
        });
        K.ui.party(el.screen);
        wireEnd(on => { if (more) on('[data-next]', () => startLevel(g.lv + 1)); });
      }, 1900);
    }

    function lose(w, h) {
      g.state = 'lost';
      g.wall = null; g.end = g.t;
      const tip = h.from + h.sign * h.len;
      g.from = w.dir === 'h' ? [tip, w.r] : [w.c, tip];
      g.flips.forEach(i => { g.show[i] = 2; }); g.flips = [];
      buzz([80, 40, 160]);
      [0.15, 0.4, 0.62].forEach((d, i) => sound.play(['fart', 'toot', 'fart'][i], { delay: d, rate: 0.8 + i * 0.15 }));
      fx.kick(12);
      K.ui.flash(el.msg, 'Gassed out!', 'bad', 1600, '45%');
      const quip = pick(GASSED);
      say(quip);
      const paid = '$' + (hourly() * g.secs / 3600).toFixed(2);
      endTimer = setTimeout(() => {
        if (!alive) return;
        sound.play('lose');
        K.ui.show(el.screen, `
          <div class="gt-hero" data-hero style="filter:drop-shadow(0 0 24px rgba(150,200,70,0.45))"></div>
          <div class="gt-title gik-title amber">Gassed Out</div>
          <div class="gt-sub">Room ${g.lv + 1} · ${g.L.name}</div>
          <div class="gt-quip">${quip}</div>
          <div class="gt-box gt-grid">
            <div><div class="gt-lbl">Freshened</div><div class="gt-val">${Math.floor(g.pct)}%</div></div>
            <div><div class="gt-lbl">Paid to play</div><div class="gt-val green">${paid}</div></div>
            <div><div class="gt-lbl">Time</div><div class="gt-val">${clock(g.secs)}</div></div>
            <div><div class="gt-lbl">Needed</div><div class="gt-val">${g.L.target}%</div></div>
          </div>
          ${endButtons('Have another go')}`);
        // Spritz sees stars while the clouds do laps
        const S = g.S, who = g.clouds.slice(-3).map(k => k.who);
        K.ui.hero(el.screen.querySelector('[data-hero]'), 132, (c, t) => {
          const ring = who.map((o, i) => ({ o, a: t * 2.2 + i * TAU / who.length })), one = q => K.at(c, 100 + Math.cos(q.a) * 78, 92 + Math.sin(q.a) * 26, 62 + Math.sin(q.a) * 12, x => cloud(x, { who: q.o, mood: 'glee', t, look: [-Math.sin(q.a), 0] }), { bold: 1.2 });
          ring.filter(q => Math.sin(q.a) < 0).forEach(one);
          K.at(c, 100, 192, 168, x => spritz(x, { mood: 'dizzy', col: S.can, bloom: S.bloom[0], left: -0.1, right: -0.1 }), { foot: true, rot: Math.sin(t * 2) * 0.07 });
          ring.filter(q => Math.sin(q.a) >= 0).forEach(one);
        });
        wireEnd();
      }, 1700);
    }

    // ── INPUT ──
    // Swipe sets the direction and sprays from where the finger went down. A plain tap sprays
    // in the direction shown on the button.
    function cellAt(x, y) {
      const r = el.canvas.getBoundingClientRect();
      return [Math.floor((x - r.left - ox) / T), Math.floor((y - r.top - oy) / T)];
    }
    function onDown(e) {
      if (g.state !== 'play') return;
      e.preventDefault();
      sound.init();
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false };
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function onMove(e) {
      if (!touch || touch.used || e.pointerId !== touch.id) return;
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
      if (Math.hypot(dx, dy) < Math.max(12, T * 0.7)) return;
      touch.used = true;
      g.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      renderDir();
      const [c, r] = cellAt(touch.x, touch.y);
      spray(c, r, g.dir);
    }
    function onUp(e) {
      if (!touch || e.pointerId !== touch.id) return;
      const t = touch;
      touch = null;
      if (t.used || g.state !== 'play') return;
      const [c, r] = cellAt(t.x, t.y);
      spray(c, r, g.dir);
    }
    function onCancel() { touch = null; }
    function flip() { g.dir = g.dir === 'h' ? 'v' : 'h'; sound.init(); sound.play('tap'); renderDir(); }
    function onKey(e) {
      if (e.key === 'Escape' && opts.onExit) opts.onExit();
      else if (e.key === ' ' && g.state === 'play') { e.preventDefault(); flip(); }
    }
    // Phone locked or app switched mid-room: stop, then wait for a tap so nobody comes back to a fizzled can
    function onVisible() {
      if (g.state !== 'play') return;
      if (document.visibilityState === 'hidden') { if (frame) cancelAnimationFrame(frame); frame = null; return; }
      const go = () => { if (alive) { sound.init(); startLoop(); } };
      if (window.GIPause) window.GIPause(root, go); else go();
    }

    el.dir.onclick = flip;
    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', onCancel);
    el.canvas.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    renderDir();
    titleScreen();

    return {
      destroy() {
        alive = false;
        sound.rest(); // lets the phone power the audio down; the next tap on Play wakes it
        if (frame) cancelAnimationFrame(frame);
        clearTimeout(endTimer);
        clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, spray, tick, start: i => startLevel(i), capture, pos: (c, r) => { const b = el.canvas.getBoundingClientRect(); return [b.left + ox + (c + 0.5) * T, b.top + oy + (r + 0.5) * T]; } },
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

  window.GasTrap = { mount, LEVELS, _capture: capture, _makeRoom: makeRoom };
})();
