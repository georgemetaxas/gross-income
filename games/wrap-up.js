// ══ WRAP UP ══
// Jigsaw puzzle of a toilet roll wrapper. Drag the pieces into the frame; when the last one
// clicks in, the wrapper strains, wobbles and lets one rip. Loaded only when someone opens it.
// The wrapper art is our own, drawn in code (no outside artwork).
//
// window.WrapUp.mount(el, { hourly: () => number, onExit: () => void })
// draws the game into el and returns { destroy() }.
(function () {
  const NEED = 1; // the kit version this game was written for
  let K; // games/kit.js: sounds, cartoon art, effects

  // Add a wrapper by adding a line. pattern is one of PATTERNS, hero and bits are from PICS,
  // mat is the bath mat the loose pieces lie on.
  const WRAPPERS = [
    { name: 'Golden Throne', bg: ['#FFDC63', '#F2A91F'], alt: '#E07B00', pattern: 'rays', hero: 'king', mood: 'smug', bits: ['note', 'coin', 'poo'],
      label: ['#4A3517', '#1A1208'], small: '#F5C842', ribbon: ['#FF7A6B', '#C4302B'], badge: ['#6FC3F2', '#2B6CA3'], mat: ['#5FB2E4', '#3A7FB0'],
      line1: 'GROSS INCOME', line2: '3-PLY · 100% EARNED', tag: 'NEW LOOK', foot: '4 ROLLS · PAID TO GO' },
    { name: 'Mint Condition', bg: ['#7FE3C4', '#35AE90'], alt: '#1F7A68', pattern: 'dots', hero: 'minty', mood: 'happy', bits: ['mint', 'bubble', 'soap'],
      label: ['#FFFDF4', '#E8DCC0'], small: '#1F7A68', ribbon: ['#4FC98F', '#1F7A55'], badge: ['#FFE98A', '#E3A200'], mat: ['#FF9A7A', '#D0603F'],
      line1: 'MINT CONDITION', line2: 'FRESH AS A DAISY', tag: 'EXTRA SOFT', foot: '6 ROLLS · BREEZY' },
    { name: 'Cheeky Pink', bg: ['#FFB0CB', '#F0659A'], alt: '#C2185B', pattern: 'zigzag', hero: 'peach', mood: 'cheeky', bits: ['heart', 'sparkle', 'daisy'],
      label: ['#FFF9DC', '#FFE3A8'], small: '#A3124B', ribbon: ['#F0568F', '#A3124B'], badge: ['#8FD6FF', '#2F7FC0'], mat: ['#5CCDBE', '#2C8C80'],
      line1: 'CHEEKY PINK', line2: 'GENTLE ON THE GOODS', tag: '2X LONGER', foot: '9 ROLLS · BUM APPROVED' },
    { name: 'Night Shift', bg: ['#1C2460', '#5A47A6'], alt: '#4A5BBF', pattern: 'night', hero: 'moon', mood: 'sleepy', bits: ['owl', 'mug', 'star'],
      label: ['#3B4FA8', '#1B2352'], small: '#F5C842', ribbon: ['#FFE98A', '#E3A200'], badge: ['#7BD88F', '#2E7D4A'], mat: ['#F2B24C', '#C47A1C'],
      line1: 'NIGHT SHIFT', line2: 'OVERTIME RATES APPLY', tag: 'DOUBLE ROLL', foot: '12 ROLLS · 3AM READY' },
    { name: 'Curry Night', bg: ['#FFB347', '#E5482F'], alt: '#B3261E', pattern: 'heat', hero: 'hot', mood: 'scared', bits: ['flame', 'curry', 'chilli'],
      label: ['#FFF3D6', '#FFD79A'], small: '#8E1D14', ribbon: ['#8FD6FF', '#2F7FC0'], badge: ['#7BD88F', '#2E7D4A'], mat: ['#7BC98A', '#3F8A54'],
      line1: 'CURRY NIGHT', line2: 'KEEP IN THE FRIDGE', tag: 'EXTRA COOL', foot: '8 ROLLS · NEXT DAY RELIEF' },
    { name: 'Party Pack', bg: ['#9BD8FF', '#6C7BE8'], alt: '#4653C4', pattern: 'confetti', hero: 'host', mood: 'glee', bits: ['balloon', 'present', 'star'],
      label: ['#FFFFFF', '#E3E6FF'], small: '#3A3F9E', ribbon: ['#FF9CC8', '#C93A7C'], badge: ['#FFE98A', '#E3A200'], mat: ['#FFC65C', '#D9902A'],
      line1: 'PARTY PACK', line2: 'FOR A FULL HOUSE', tag: 'BULK BUY', foot: '24 ROLLS · EVERYONE GOES' },
  ];
  const SIZES = [
    { n: 3, name: 'Quick one', tone: 'leaf' },
    { n: 4, name: 'Standard sit', tone: 'blue' },
    { n: 5, name: 'Long haul', tone: 'gold' },
    { n: 6, name: 'Two-flusher', tone: 'pink' },
    { n: 7, name: 'Legs gone numb', tone: 'purple' },
    { n: 8, name: 'Bog marathon', tone: 'red' },
  ];
  const PROGRESS_KEY = 'gi.wrapup.v1';
  const GAP = 12;
  const RIP = 1.3; // seconds after the last piece that the wrapper lets go

  function progress() {
    const p = K.load(PROGRESS_KEY, {});
    return { best: p.best || {}, wrapper: p.wrapper || 0 };
  }

  const CSS = `
  .wu { position: relative; display: flex; flex-direction: column; height: 100%;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; color: var(--cream, #f5ead6); }
  .wu-hud { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; padding: 10px 14px;
    background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 16px; }
  .wu-stat { flex: 1; min-width: 0; }
  .wu-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .wu-val { font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1.05; letter-spacing: 1px; transform-origin: 0 60%; }
  .wu-val.green { color: var(--green, #4caf6e); }
  .wu-round { background: none; border: 1px solid rgba(245,200,66,0.2); border-radius: 50%; width: 36px; height: 36px; padding: 0;
    cursor: pointer; flex-shrink: 0; color: var(--muted, #a08060); }
  .wu-round[aria-pressed="true"] { background: rgba(245,200,66,0.15); border-color: rgba(245,200,66,0.6); color: var(--gold, #f5c842); }
  .wu-stage { flex: 1; min-height: 0; position: relative; overflow: hidden; border-radius: 20px; }
  .wu-stage canvas { position: absolute; left: 0; top: 0; display: block; }
  .wu-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 2px 0; min-height: 40px; box-sizing: border-box;
    font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: var(--muted, #a08060); }
  .wu-foot button { background: transparent; border: 1.5px solid rgba(245,200,66,0.5); border-radius: 12px; padding: 5px 14px 4px; cursor: pointer;
    font-family: 'Bebas Neue', sans-serif; font-size: 16px; letter-spacing: 1.5px; color: var(--gold, #f5c842); white-space: nowrap; }
  .wu-screen { position: absolute; inset: 0; z-index: 2; background: var(--bg, #1a1208); overflow-y: auto; overflow-x: hidden;
    display: flex; flex-direction: column; align-items: center; text-align: center; padding: 8px 4px; }
  .wu-screen > :first-child { margin-top: auto; }
  .wu-screen > :last-child { margin-bottom: auto; }
  .wu-screen[hidden] { display: none; }
  .wu-hero { line-height: 1; filter: drop-shadow(0 0 24px rgba(245,200,66,0.45)); }
  .wu-title { font-family: 'Bebas Neue', sans-serif; font-size: 68px; line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .wu-sub { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; line-height: 1.5; }
  .wu-box { width: 100%; box-sizing: border-box; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px;
    padding: 12px 14px; text-align: left; margin-bottom: 12px; }
  .wu-wraps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
  .wu-wrap { background: none; border: none; padding: 0; cursor: pointer; color: inherit; display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .wu-wrap canvas { width: 100%; aspect-ratio: 1; border-radius: 12px; display: block; box-sizing: border-box; background: #2c200e;
    border: 3px solid #3f230c; box-shadow: 0 3px 0 rgba(0,0,0,0.35); transition: transform 0.18s cubic-bezier(.2,1.8,.4,1); }
  .wu-wrap span { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 0.3px; color: var(--muted, #a08060); line-height: 1.2; }
  .wu-wrap[aria-pressed="true"] canvas { border-color: var(--gold, #f5c842); transform: scale(1.05) rotate(-2deg); }
  .wu-wrap[aria-pressed="true"] span { color: var(--gold, #f5c842); }
  .wu-sizes { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 10px; width: 100%; margin: 0 0 6px; }
  .wu-size { display: flex; align-items: center; gap: 8px; min-width: 0; text-align: left; cursor: pointer; color: inherit; background: var(--surface, #231a0a);
    border: 1.5px solid rgba(245,200,66,0.5); border-radius: 14px; padding: 7px 8px 7px 6px; box-shadow: 0 4px 0 rgba(245,200,66,0.25); }
  .wu-size-n { position: relative; flex: 0 0 auto; width: 50px; height: 50px; }
  .wu-size-n img { position: absolute; left: 0; top: 0; }
  .wu-size-n b { position: absolute; left: 1px; right: 5px; top: 17px; text-align: center; font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 21px; line-height: 1;
    color: #fff; letter-spacing: 0.5px; }
  .wu-size-t { min-width: 0; }
  .wu-size-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 18px; font-weight: 400; letter-spacing: 0.5px; line-height: 1.05; }
  .wu-size-t span { font-family: 'DM Mono', monospace; font-size: 9px; color: var(--muted, #a08060); white-space: nowrap; }
  .wu-size-t .best { color: var(--green, #4caf6e); }
  .wu-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
  .wu-grid .wu-val { font-size: min(32px, 7.6vw); }
  .wu-done { position: relative; width: 150px; height: 150px; margin-bottom: 6px; flex-shrink: 0; }
  .wu-done canvas { width: 100%; height: 100%; box-sizing: border-box; border: 4px solid #3f230c; border-radius: 14px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); display: block; }
  .wu-done.rip canvas { animation: wu-rip 1.3s ease-out; }
  .wu-done i { position: absolute; left: 50%; bottom: 0; width: 44px; height: 44px; margin: 0 0 -10px -22px; opacity: 0; pointer-events: none; }
  .wu-done.rip i { animation: wu-gas 1.5s ease-out calc(var(--k) * 0.06s); }
  @keyframes wu-gas { 0% { opacity: 0; transform: scale(0.3); } 18% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--x), var(--y)) scale(1.7) rotate(40deg); } }
  @keyframes wu-rip {
    0% { transform: scale(1); }
    10% { transform: scale(1.12, 0.86) rotate(-3deg); }
    22% { transform: scale(0.9, 1.1) rotate(3deg); }
    36% { transform: scale(1.07, 0.94) rotate(-2deg); }
    52% { transform: scale(0.96, 1.04) rotate(1deg); }
    70% { transform: scale(1.02, 0.98); }
    100% { transform: scale(1); }
  }
  .wu-btn { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208;
    font-family: 'Bebas Neue', sans-serif; font-size: 24px; letter-spacing: 3px; padding: 14px; cursor: pointer; margin-top: 4px; }
  .wu-btn.ghost { background: transparent; color: var(--gold, #f5c842); border: 1.5px solid rgba(245,200,66,0.6); margin-top: 18px; padding: 10px; font-size: 21px; }
  .wu-link { width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; background: transparent;
    color: var(--cream, #f5ead6); border: none; border-radius: 12px; font-family: 'Bebas Neue', sans-serif;
    font-size: 19px; letter-spacing: 2px; padding: 12px 14px; margin-top: 12px; cursor: pointer; }
  .wu-link svg { color: var(--gold, #f5c842); flex: 0 0 auto; margin-top: -2px; }
  @media (prefers-reduced-motion: reduce) { .wu-wrap canvas { transition: none; } .wu-done.rip canvas, .wu-done.rip i { animation: none; } }
  `;

  function injectCss() {
    if (document.getElementById('wu-style')) return;
    const s = document.createElement('style');
    s.id = 'wu-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  const eye = open => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;margin:auto">
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/>${open ? '<circle cx="12" cy="12" r="3.2" fill="currentColor"/>' : '<path d="M4.5 19.5l15-15"/>'}</svg>`;

  // ── ART ──
  // Everything printed on the wrappers. Each fills a 200 × 200 box.
  function leaf(c, x, y, rot, size) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(size, size);
    K.art.ink(c, 'M0 4 C-34 -14 -34 -62 0 -84 C34 -62 34 -14 0 4 Z', K.TONES.leaf, -84, 4);
    K.art.line(c, 'M0 -8 L0 -62 M0 -24 L-14 -36 M0 -24 L14 -36 M0 -42 L-11 -53 M0 -42 L11 -53', '#1F6B3E', 4, 0.6);
    c.restore();
  }
  const PICS = {
    // The heroes on the label. o.mood changes when the wrapper lets one go.
    king(c, o) {
      K.art.poo(c, o);
      c.save(); c.translate(107, 50); c.rotate(0.13);
      K.art.ink(c, 'M-36 0 L-44 -42 L-21 -20 L0 -54 L21 -20 L44 -42 L36 0 Q0 12 -36 0 Z', K.TONES.gold, -54, 8);
      [[-44, -44, '#FF7A6B'], [0, -56, '#59AEE0'], [44, -44, '#FF7A6B'], [0, -8, '#7BD88F']].forEach(([x, y, k]) => K.art.oval(c, x, y, 7, 7, k, 4));
      c.restore();
    },
    minty(c, o) { leaf(c, 84, 44, -0.75, 0.72); leaf(c, 118, 42, 0.7, 0.72); K.art.roll(c, o); leaf(c, 60, 176, -1.1, 0.5); leaf(c, 142, 176, 1.1, 0.5); },
    peach(c, o) {
      const { ink, line, shine, oval, face } = K.art;
      line(c, 'M100 48 Q102 28 114 16', K.OUT, 15); line(c, 'M100 48 Q102 28 114 16', '#8A5A2E', 6);
      ink(c, 'M100 46 Q146 20 176 66 Q198 122 154 164 Q126 190 100 178 Q74 190 46 164 Q2 122 24 66 Q54 20 100 46 Z', ['#FFCB8E', '#FF6F80'], 40, 184);
      line(c, 'M100 48 Q86 66 90 84', '#D94C63', 6, 0.7);
      leaf(c, 104, 42, 1.25, 0.62);
      for (const x of [50, 150]) { c.save(); c.globalAlpha *= 0.45; oval(c, x, 128, 15, 10, '#F0405F'); c.restore(); }
      face(c, 100, 104, 1.05, Object.assign({ skin: '#FFAE86', gap: 40 }, o));
      shine(c, 50, 78, 12, 18, 0.45, 0.5);
    },
    moon(c, o) {
      const { ink, line, shine, oval, face } = K.art;
      oval(c, 100, 114, 74, 72, ['#FFF6C9', '#EDB93C'], 7);
      [[58, 144, 12], [146, 150, 9], [150, 104, 7], [98, 172, 7]].forEach(([x, y, r]) => { c.save(); c.globalAlpha *= 0.4; oval(c, x, y, r, r * 0.8, '#C98F1E'); c.restore(); });
      face(c, 98, 112, 1.05, Object.assign({ skin: '#F3D06A', gap: 42 }, o));
      ink(c, 'M34 84 Q46 14 110 12 Q172 16 190 92 Q166 62 146 66 Q92 50 34 84 Z', ['#8FA8FF', '#3F4FB8'], 12, 92);
      line(c, 'M66 38 Q86 40 98 60 M112 14 Q130 34 132 64 M150 28 Q164 46 166 70', '#fff', 6, 0.55);
      line(c, 'M32 88 Q88 48 146 70', K.OUT, 29); line(c, 'M32 88 Q88 48 146 70', '#F7F2E6', 16);
      oval(c, 188, 100, 14, 14, '#F7F2E6', 6);
      shine(c, 62, 132, 6, 10, 0.5, 0.4);
    },
    hot(c, o) {
      K.art.ink(c, 'M34 152 Q2 112 26 62 Q40 92 54 84 Q42 34 92 0 Q96 36 124 52 Q136 36 132 14 Q186 56 176 120 Q172 164 142 186 L58 186 Q42 172 34 152 Z', ['#FFC247', '#E8542A'], 0, 186);
      K.art.ink(c, 'M52 158 Q32 124 48 96 Q62 118 74 108 Q66 70 98 46 Q104 76 126 86 Q140 74 138 60 Q164 92 156 132 Q152 162 134 178 L68 178 Q58 172 52 158 Z', ['#FFF2A0', '#FFC247'], 46, 178, 0);
      c.save(); c.translate(6, 16); c.scale(0.92, 0.92); K.art.chilli(c, o); c.restore();
    },
    host(c, o) {
      K.art.toilet(c, Object.assign({ gape: 1 }, o));
      c.save(); c.translate(102, 32); c.rotate(0.1);
      K.art.ink(c, 'M-32 0 L0 -72 L32 0 Q0 12 -32 0 Z', ['#FF9CC8', '#C93A7C'], -72, 8);
      K.art.line(c, 'M-20 -22 Q0 -14 22 -22 M-11 -44 Q0 -39 12 -44', '#FFE98A', 8);
      K.art.oval(c, 0, -74, 11, 11, K.TONES.gold, 5);
      c.restore();
    },
    // The little pictures scattered around it
    poo(c) { K.art.poo(c, { mood: 'happy' }); },
    coin(c) { K.art.coin(c); },
    star(c) { K.art.star(c, { face: true, mood: 'smile' }); },
    mug(c) { K.art.coffee(c, { mood: 'wow' }); },
    bubble(c) { K.art.bubble(c); },
    curry(c) { K.art.curry(c, { mood: 'cheeky' }); },
    chilli(c) { K.art.chilli(c, { mood: 'angry' }); },
    daisy(c) { K.art.flower(c, {}); },
    mint(c) { leaf(c, 84, 176, -0.72, 1.3); leaf(c, 116, 176, 0.72, 1.3); leaf(c, 100, 178, 0, 1.75); },
    note(c) {
      K.art.ink(c, 'M14 62 Q58 42 100 58 Q142 74 186 54 L186 142 Q142 162 100 146 Q58 130 14 150 Z', ['#C6F2B2', '#5FB05C'], 52, 154);
      K.art.line(c, 'M30 76 Q64 62 100 74 Q138 88 170 74 L170 130 Q138 144 100 130 Q64 118 30 134 Z', '#2E7D4A', 5, 0.55);
      K.art.oval(c, 100, 102, 24, 24, K.TONES.gold, 5);
      c.font = "36px 'Bebas Neue', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9A5F00'; c.fillText('$', 100, 105);
    },
    soap(c) {
      K.art.box(c, 18, 72, 164, 88, 34, ['#FFFFFF', '#9FE3CC'], 7);
      K.art.box(c, 46, 94, 108, 42, 20, 'rgba(47,150,116,0.28)');
      K.art.shine(c, 62, 86, 24, 6, 0.9);
      [[52, 50, 17], [92, 34, 23], [132, 54, 14]].forEach(([x, y, r]) => { K.art.oval(c, x, y, r, r, 'rgba(235,252,255,0.85)', 5); K.art.shine(c, x - r * 0.3, y - r * 0.35, r * 0.28, r * 0.2, 1); });
    },
    heart(c) {
      K.art.ink(c, 'M100 178 C36 132 16 98 22 64 C30 30 74 22 100 60 C126 22 170 30 178 64 C184 98 164 132 100 178 Z', ['#FF7FA6', '#D81E5B'], 30, 178);
      K.art.shine(c, 56, 64, 15, 9, 0.75, -0.6);
    },
    sparkle(c) { K.art.ink(c, 'M100 10 Q110 90 190 100 Q110 110 100 190 Q90 110 10 100 Q90 90 100 10 Z', ['#FFFFFF', '#FFE98A'], 10, 190); },
    owl(c) {
      const { ink, oval, eyes } = K.art, coat = ['#C79A6C', '#6E4526'];
      ink(c, 'M46 74 L36 20 L82 46 Z', coat, 20, 90); ink(c, 'M154 74 L164 20 L118 46 Z', coat, 20, 90);
      ink(c, 'M100 34 Q164 34 164 108 Q164 182 100 182 Q36 182 36 108 Q36 34 100 34 Z', coat, 34, 182);
      oval(c, 100, 140, 38, 36, '#F0DAB4');
      K.art.line(c, 'M84 130 L92 138 L100 130 L108 138 L116 130 M88 150 L96 158 L104 150 L112 158', '#A8703A', 5, 0.7);
      ink(c, 'M38 96 Q18 134 46 166 Q64 134 58 100 Z', ['#A8764A', '#5A381E'], 96, 166); ink(c, 'M162 96 Q182 134 154 166 Q136 134 142 100 Z', ['#A8764A', '#5A381E'], 96, 166);
      eyes(c, 100, 82, 54, 26, 27, { look: [0, 0.15], pupil: 0.56 });
      ink(c, 'M88 100 L112 100 L100 120 Z', ['#FFC247', '#E07B00'], 100, 120, 5);
    },
    flame(c) {
      K.art.ink(c, 'M104 10 Q152 60 158 112 Q160 176 100 188 Q40 176 42 116 Q46 88 66 66 Q70 96 86 98 Q110 60 104 10 Z', ['#FFC247', '#E33B22'], 10, 188);
      K.art.ink(c, 'M104 88 Q130 118 128 142 Q124 172 100 174 Q74 172 74 142 Q76 128 84 118 Q92 130 98 126 Q106 110 104 88 Z', ['#FFF7B0', '#FFD34F'], 88, 174, 0);
    },
    balloon(c) {
      K.art.line(c, 'M100 146 Q84 166 102 180 Q112 190 98 198', K.OUT, 5);
      K.art.ink(c, 'M92 138 L108 138 L114 154 L86 154 Z', ['#FF7A6B', '#C4302B'], 138, 154);
      K.art.ink(c, 'M100 10 Q158 10 158 72 Q158 124 100 142 Q42 124 42 72 Q42 10 100 10 Z', ['#FF9388', '#D63A34'], 10, 142);
      K.art.shine(c, 70, 46, 11, 20, 0.7, 0.45);
    },
    present(c) {
      const { ink, box, shine } = K.art;
      box(c, 34, 88, 132, 92, 10, ['#C7A5F0', '#6C43A8'], 7); box(c, 86, 88, 28, 92, 2, ['#FFE98A', '#E3A200'], 5);
      box(c, 24, 66, 152, 34, 10, ['#D9BEFA', '#8458C4'], 7); box(c, 84, 66, 32, 34, 3, ['#FFE98A', '#E3A200'], 5);
      ink(c, 'M100 66 Q60 64 52 40 Q58 18 82 30 Q98 42 100 66 Z', K.TONES.gold, 20, 66); ink(c, 'M100 66 Q140 64 148 40 Q142 18 118 30 Q102 42 100 66 Z', K.TONES.gold, 20, 66);
      shine(c, 48, 78, 12, 4, 0.6);
    },
    // A lone puzzle piece, for the size buttons
    piece(c, o) {
      K.art.ink(c, 'M20 62 L62 62 Q74 62 70 48 Q64 22 88 22 Q112 22 106 48 Q102 62 114 62 L152 62 L152 92 Q152 104 164 100 Q188 96 188 120 Q188 144 164 138 Q152 134 152 146 L152 182 L20 182 Z', K.TONES[o.tone], 22, 182, 9);
      K.art.shine(c, 40, 78, 14, 5, 0.6);
    },
  };

  // What's behind the label. c is a 1000 × 1000 grid.
  const PATTERNS = {
    rays(c, W) {
      c.globalAlpha = 0.42; c.fillStyle = W.alt;
      for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; c.beginPath(); c.moveTo(500, 440); c.arc(500, 440, 900, a, a + Math.PI / 18); c.fill(); }
    },
    dots(c, W) {
      for (let y = 30, row = 0; y < 1030; y += 74, row++) {
        for (let x = row % 2 ? 46 : 0; x < 1040; x += 92) { c.globalAlpha = 0.32; K.art.oval(c, x, y, 19, 19, W.alt); c.globalAlpha = 0.5; K.art.oval(c, x - 5, y - 6, 6, 4, '#fff'); }
      }
    },
    zigzag(c, W) {
      c.lineJoin = 'round';
      for (let y = 10, row = 0; y < 1060; y += 66, row++) {
        c.beginPath();
        for (let x = -40, k = 0; x < 1060; x += 50, k++) c.lineTo(x, y + (k % 2 ? 24 : -24));
        c.globalAlpha = row % 2 ? 0.4 : 0.32; c.strokeStyle = row % 2 ? '#fff' : W.alt; c.lineWidth = 20; c.stroke();
      }
    },
    night(c, W, rand) {
      c.fillStyle = '#fff';
      for (let i = 0; i < 110; i++) { c.globalAlpha = 0.35 + rand() * 0.6; c.beginPath(); c.arc(rand() * 1000, rand() * 1000, 2 + rand() * 4.5, 0, K.TAU); c.fill(); }
      c.globalAlpha = 0.3; c.fillStyle = '#B9A6F5';
      for (const [y, r, step] of [[930, 120, 150], [120, 70, 210]]) for (let x = 0; x < 1100; x += step) { c.beginPath(); c.arc(x, y + (x % (step * 2) ? 20 : -20), r, 0, K.TAU); c.fill(); }
    },
    heat(c, W) {
      c.lineCap = 'round';
      for (let x = -20, k = 0; x < 1060; x += 84, k++) {
        c.beginPath(); c.moveTo(x, -20);
        for (let y = -20; y < 1040; y += 130) c.bezierCurveTo(x + 46, y + 43, x - 46, y + 86, x, y + 130);
        c.globalAlpha = k % 2 ? 0.34 : 0.4; c.strokeStyle = k % 2 ? '#FFE27A' : W.alt; c.lineWidth = 30; c.stroke();
      }
    },
    confetti(c, W, rand) {
      for (let i = 0; i < 150; i++) {
        c.save();
        c.translate(rand() * 1000, rand() * 1000); c.rotate(rand() * 6);
        c.globalAlpha = 0.9; c.fillStyle = c.strokeStyle = K.PARTY[i % 6]; c.lineWidth = 9; c.lineCap = 'round';
        if (i % 3 === 0) { c.beginPath(); c.arc(0, 0, 11, 0, K.TAU); c.fill(); }
        else if (i % 3 === 1) c.fillRect(-16, -8, 32, 16);
        else { c.beginPath(); c.moveTo(-24, 0); c.quadraticCurveTo(-12, -20, 0, 0); c.quadraticCurveTo(12, 20, 24, 0); c.stroke(); }
        c.restore();
      }
    },
  };

  // Same seed for a wrapper every time, so the picture doesn't change on resize.
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const HERO = { x: 500, y: 382, size: 310 }; // where the star of the wrapper sits on the 1000 grid

  // Biggest lettering up to size that fits in room
  function fit(c, text, x, y, size, room, fill, o) {
    c.font = `${size}px 'Bebas Neue', sans-serif`;
    K.words(c, text, x, y, Math.min(size, size * room / c.measureText(text).width), fill, o);
  }

  // Draws a wrapper into a D × D pixel canvas. Laid out on a 1000 × 1000 grid.
  // bare = leave the hero off, for when it's about to move.
  function drawWrapper(c, D, idx, bare) {
    const W = WRAPPERS[idx], rand = rng(1234 + idx * 97), { ink, line, oval, box, shade } = K.art;
    c.save();
    c.scale(D / 1000, D / 1000);
    c.fillStyle = shade(c, W.bg, 0, 1000);
    c.fillRect(0, 0, 1000, 1000);
    c.save(); PATTERNS[W.pattern](c, W, rand); c.restore();
    const glow = c.createRadialGradient(500, 440, 100, 500, 440, 620);
    glow.addColorStop(0, 'rgba(255,255,255,0.5)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow; c.fillRect(0, 0, 1000, 1000);

    // Little pictures around the label, so every piece has something on it
    const placed = [];
    for (let tries = 0; placed.length < 17 && tries < 900; tries++) {
      const x = 74 + rand() * 852, y = 150 + rand() * 640, s = 112 + rand() * 44;
      if (Math.hypot(x - 500, y - 500) < 262 + s / 2) continue; // the label
      if (Math.abs(y - 602) < 56 + s / 2 && Math.abs(x - 500) < 385 + s / 2) continue; // its ribbon
      if (Math.hypot(x - 822, y - 210) < 120 + s / 2) continue; // the badge
      if (placed.some(p => Math.hypot(p[0] - x, p[1] - y) < (p[2] + s) * 0.52)) continue;
      placed.push([x, y, s]);
      const pic = PICS[W.bits[placed.length % W.bits.length]];
      K.at(c, x, y, s, k => pic(k), { rot: (rand() - 0.5) * 0.9, bold: 1.25 });
    }

    // Crimped plastic ends, top and bottom
    for (const [y, dir] of [[0, 1], [1000, -1]]) {
      let d = `M-20 ${y - dir * 20} L-20 ${y + dir * 62}`;
      for (let x = 0; x < 1000; x += 50) d += ` L${x + 25} ${y + dir * 94} L${x + 50} ${y + dir * 62}`;
      ink(c, d + ` L1020 ${y - dir * 20} Z`, W.alt, 0, 1, 8);
      let folds = '';
      for (let x = 25; x < 1000; x += 50) folds += `M${x} ${y} L${x} ${y + dir * 66} `;
      line(c, folds, '#000', 7, 0.16);
      line(c, `M0 ${y + dir * 26} L1000 ${y + dir * 26}`, '#fff', 8, 0.3);
    }

    // The label
    oval(c, 500, 508, 258, 258, 'rgba(0,0,0,0.22)');
    oval(c, 500, 500, 256, 256, '#fff', 11);
    oval(c, 500, 500, 236, 236, W.label);
    c.save(); c.setLineDash([18, 15]); c.lineWidth = 5; c.strokeStyle = W.small; c.globalAlpha = 0.65; c.beginPath(); c.arc(500, 500, 218, 0, K.TAU); c.stroke(); c.restore();
    if (!bare) K.at(c, HERO.x, HERO.y, HERO.size, k => PICS[W.hero](k, { mood: W.mood }));
    // The ribbon across it
    const dark = [W.ribbon[1], W.ribbon[1]];
    ink(c, 'M118 566 L262 566 L262 676 L118 676 L158 621 Z', dark, 0, 1, 9); ink(c, 'M882 566 L738 566 L738 676 L882 676 L842 621 Z', dark, 0, 1, 9);
    ink(c, 'M196 646 L262 646 L262 676 Z', '#000', 0, 1, 9); ink(c, 'M804 646 L738 646 L738 676 Z', '#000', 0, 1, 9);
    box(c, 192, 542, 616, 110, 16, W.ribbon, 9);
    line(c, 'M212 558 L788 558 M212 636 L788 636', '#fff', 5, 0.45);
    fit(c, W.line1, 500, 600, 98, 540, '#FFF6DF', { lw: 20 });
    c.fillStyle = W.small; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "500 25px 'DM Mono', monospace";
    c.fillText(W.line2, 500, 694);

    // The badge
    c.save();
    c.translate(822, 206); c.rotate(0.2);
    let burst = '';
    for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, r = i % 2 ? 100 : 124; burst += `${i ? 'L' : 'M'}${Math.sin(a) * r} ${-Math.cos(a) * r} `; }
    ink(c, burst + 'Z', W.badge, -120, 120, 9);
    const tag = W.tag.split(' ');
    tag.forEach((w, i) => fit(c, w, 0, (i - (tag.length - 1) / 2) * 54 + 4, 62, 150, '#fff', { lw: 13 }));
    c.restore();

    // Small print and a barcode
    fit(c, W.foot, 40, 866, 50, 640, '#fff', { align: 'left', lw: 12 });
    box(c, 784, 826, 176, 72, 10, '#fff', 6);
    c.fillStyle = '#1A1208';
    for (let x = 798; x < 942;) { const b = 3 + Math.floor(rand() * 3) * 3; c.fillRect(x, 836, b, 38); x += b + 4 + Math.floor(rand() * 2) * 3; }
    c.font = "500 14px 'DM Mono', monospace"; c.textAlign = 'center'; c.fillText('NET WT: 1 BOG', 872, 885);

    // Shiny plastic, round like a roll
    c.fillStyle = 'rgba(255,255,255,0.13)';
    for (const [x, wide] of [[150, 70], [250, 22], [690, 46]]) { c.beginPath(); c.moveTo(x + 90, 0); c.lineTo(x + 90 + wide, 0); c.lineTo(x - 60 + wide, 1000); c.lineTo(x - 60, 1000); c.fill(); }
    const round = c.createLinearGradient(0, 0, 1000, 0);
    [[0, 'rgba(20,8,0,0.34)'], [0.1, 'rgba(20,8,0,0.08)'], [0.2, 'rgba(255,255,255,0.14)'], [0.36, 'rgba(255,255,255,0)'], [0.8, 'rgba(20,8,0,0.03)'], [1, 'rgba(20,8,0,0.36)']].forEach(s => round.addColorStop(...s));
    c.fillStyle = round; c.fillRect(0, 0, 1000, 1000);
    c.restore();
  }

  let fontsReady = null;
  function waitForFonts() {
    if (!fontsReady) {
      const loads = document.fonts && document.fonts.load
        ? Promise.all(["40px 'Bebas Neue'", "20px 'DM Mono'"].map(f => document.fonts.load(f))).catch(() => {})
        : Promise.resolve();
      fontsReady = Promise.race([loads, new Promise(r => setTimeout(r, 1500))]);
    }
    return fontsReady;
  }

  // ── PIECE SHAPES ──
  // One side of a piece from (x0,y0) to (x1,y1). s = 1 tab out, -1 hole in, 0 flat edge.
  function side(p, x0, y0, x1, y1, s) {
    if (!s) { p.lineTo(x1, y1); return; }
    const dx = x1 - x0, dy = y1 - y0, nx = dy * s, ny = -dx * s;
    const P = (t, o) => [x0 + dx * t + nx * o, y0 + dy * t + ny * o];
    p.lineTo(...P(0.36, 0));
    p.bezierCurveTo(...P(0.41, 0), ...P(0.25, 0.22), ...P(0.5, 0.22));
    p.bezierCurveTo(...P(0.75, 0.22), ...P(0.59, 0), ...P(0.64, 0));
    p.lineTo(x1, y1);
  }

  function piecePath(sides, cell, pad) {
    const p = new Path2D(), a = pad, b = pad + cell;
    p.moveTo(a, a);
    side(p, a, a, b, a, sides[0]);
    side(p, b, a, b, b, sides[1]);
    side(p, b, b, a, b, sides[2]);
    side(p, a, b, a, a, sides[3]);
    p.closePath();
    return p;
  }

  function play(root, opts) {
    injectCss();
    const { still, sound, buzz, art, ease, clamp, clock, rand } = K;
    const hourly = opts.hourly || (() => 0);
    root.innerHTML = `
      <div class="wu">
        <div class="wu-hud">
          <div class="wu-stat"><div class="wu-lbl">Time</div><div class="wu-val" data-time>0:00</div></div>
          <div class="wu-stat"><div class="wu-lbl">Pieces</div><div class="wu-val" data-placed>0/0</div></div>
          <div class="wu-stat"><div class="wu-lbl">Paid to play</div><div class="wu-val green" data-paid>$0.00</div></div>
          <button type="button" class="wu-round" data-peek aria-label="Show the picture underneath" aria-pressed="true"></button>
          <button type="button" class="wu-round" data-mute aria-label="Sound"></button>
        </div>
        <div class="wu-stage"><canvas></canvas><div class="gik-msg" data-msg hidden></div></div>
        <div class="wu-foot"><span>Drag them into the frame</span><button type="button" data-tidy>Spread out</button></div>
        <div class="wu-screen" data-screen></div>
      </div>`;
    const $ = sel => root.querySelector(sel);
    const el = {
      stage: $('.wu-stage'), canvas: $('canvas'), screen: $('[data-screen]'), msg: $('[data-msg]'),
      time: $('[data-time]'), placed: $('[data-placed]'), paid: $('[data-paid]'), peek: $('[data-peek]'), tidy: $('[data-tidy]'),
    };
    sound.prime(['pop', 'tap', 'snap', 'ding', 'swish', 'tear', 'clack', 'thud', 'ripper', 'splat', 'slideup', 'sparkle', 'win', 'record', 'start', 'boing']);
    K.ui.mute($('[data-mute]'));
    const ctx = el.canvas.getContext('2d');
    const hit = document.createElement('canvas').getContext('2d');
    const fx = K.fx(20);
    let alive = true, frame = 0, last = 0, timer = 0, endTimer = 0;
    let dpr = 1, w = 0, h = 0, S = 0, F = 0; // S = the picture, F = the wooden frame around it
    const board = { x: 0, y: 0 }, tray = { x: 0, y: 0, w: 0, h: 0 };
    let whole = null, bare = null, floor = null; // the finished wrapper, the same without its hero, and everything that lies still
    let confetti = [];

    const g = {
      state: 'title', wrapper: progress().wrapper % WRAPPERS.length, n: 3,
      pieces: [], placed: 0, moves: 0, started: 0, secs: 0, peek: true,
      drag: null, wonAt: 0, dealAt: 0, run: 0, touched: 0,
    };

    // ── LAYOUT ──
    // Tall screens: frame on top, the mat with the pieces underneath. Wide screens: mat on the right.
    function layout() {
      if (!alive) return;
      const r = el.stage.getBoundingClientRect();
      const nw = Math.floor(r.width), nh = Math.floor(r.height);
      if (nw <= 0 || nh <= 0) return;
      w = nw; h = nh; dpr = Math.min(window.devicePixelRatio || 1, 3);
      let nS;
      F = Math.round(clamp(Math.min(w, h) * 0.03, 8, 16));
      const edge = F + 3;
      if (h >= w * 0.9) {
        nS = Math.floor(Math.min(w - edge * 2, (h - GAP - edge * 2) / 1.55));
        board.x = Math.floor((w - nS) / 2); board.y = edge;
        Object.assign(tray, { x: 0, y: nS + edge * 2 + GAP, w, h: h - nS - edge * 2 - GAP });
      } else {
        nS = Math.floor(Math.min(h - edge * 2, (w - GAP - edge * 2) / 1.6));
        board.x = edge; board.y = Math.floor((h - nS) / 2);
        Object.assign(tray, { x: nS + edge * 2 + GAP, y: 0, w: w - nS - edge * 2 - GAP, h });
      }
      el.canvas.style.width = w + 'px'; el.canvas.style.height = h + 'px';
      el.canvas.width = Math.round(w * dpr); el.canvas.height = Math.round(h * dpr);
      if (nS !== S) { S = nS; whole = null; }
      fx.unit = S / 14;
      if (g.state === 'title') return; // nothing to show yet
      if (!whole) renderArt();
      g.pieces.forEach(keepIn);
      renderFloor();
      draw(performance.now());
    }

    function canvas(px) { const k = document.createElement('canvas'); k.width = k.height = Math.max(1, Math.ceil(px)); return k; }

    function renderArt() {
      whole = canvas(S * dpr); bare = null;
      drawWrapper(whole.getContext('2d'), whole.width, g.wrapper);
      confetti = WRAPPERS[g.wrapper].bits.map(b => K.spr(S * 0.13 * dpr, c => PICS[b](c), { bold: 1.4 }));
      g.pieces.forEach(renderPiece);
    }

    const cell = () => S / g.n;
    const pad = () => cell() * 0.3;
    const size = () => cell() * 1.6;

    // Two pictures of each piece: loose (thick card with a shadow) and flat (pressed into the frame)
    function renderPiece(p) {
      const c = cell(), pd = pad(), sz = size(), thick = clamp(c * 0.055, 2, 5.5), edge = clamp(c * 0.035, 1.4, 3);
      p.path = piecePath(p.sides, c, pd);
      const make = loose => {
        const k = canvas(sz * dpr), x = k.getContext('2d');
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        x.lineJoin = 'round';
        if (loose) {
          x.save();
          x.translate(0, thick);
          x.shadowColor = 'rgba(20,8,0,0.55)'; x.shadowBlur = thick * 1.6 * dpr; x.shadowOffsetY = thick * 0.5 * dpr;
          x.fillStyle = K.OUT; x.fill(p.path);
          x.shadowColor = 'transparent';
          x.fillStyle = '#B98A5C'; x.fill(p.path);
          x.strokeStyle = K.OUT; x.lineWidth = edge; x.stroke(p.path);
          x.restore();
        }
        x.save();
        x.clip(p.path);
        x.drawImage(whole, pd - p.c * c, pd - p.r * c, S, S);
        // Light catches the top left edge, the bottom right one falls away
        x.lineWidth = edge * (loose ? 3 : 1.6);
        x.translate(edge * 0.6, edge * 0.7); x.strokeStyle = `rgba(255,255,255,${loose ? 0.6 : 0.3})`; x.stroke(p.path);
        x.translate(-edge * 1.2, -edge * 1.4); x.strokeStyle = `rgba(40,16,0,${loose ? 0.28 : 0.16})`; x.stroke(p.path);
        x.restore();
        x.strokeStyle = loose ? K.OUT : 'rgba(63,35,12,0.55)'; x.lineWidth = loose ? edge : Math.max(1, edge * 0.5); x.stroke(p.path);
        return k;
      };
      p.loose = make(true); p.flat = make(false);
    }

    // The bathroom floor, the mat, the frame, the faint picture to copy, and every piece already in
    function renderFloor() {
      if (!w || !whole) return;
      floor = floor || document.createElement('canvas');
      floor.width = el.canvas.width; floor.height = el.canvas.height;
      const c = floor.getContext('2d'), W = WRAPPERS[g.wrapper], on = g.state === 'play' || g.state === 'deal';
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      K.tiles(c, w, h, clamp(Math.min(w, h) / 9, 34, 60), '#5B4A6E', '#514163', '#3B2F4A');
      K.vignette(c, w, h, 0.4);

      // Fluffy bath mat
      const m = { x: tray.x + 9, y: tray.y + 9, w: tray.w - 18, h: tray.h - 18 }, tufts = [];
      const nx = Math.max(4, Math.round(m.w / 13)), ny = Math.max(4, Math.round(m.h / 13));
      for (let i = 0; i <= nx; i++) tufts.push([m.x + m.w * i / nx, m.y, 7.5], [m.x + m.w * i / nx, m.y + m.h, 7.5]);
      for (let i = 1; i < ny; i++) tufts.push([m.x, m.y + m.h * i / ny, 7.5], [m.x + m.w, m.y + m.h * i / ny, 7.5]);
      c.save(); c.shadowColor = 'rgba(10,5,0,0.5)'; c.shadowBlur = 10 * dpr; c.shadowOffsetY = 4 * dpr; art.box(c, m.x - 4, m.y - 4, m.w + 8, m.h + 8, 10, W.mat[1]); c.restore();
      art.puffs(c, tufts, W.mat, m.y, m.y + m.h, 4);
      art.box(c, m.x - 2, m.y - 2, m.w + 4, m.h + 4, 4, W.mat);
      c.save();
      art.box(c, m.x, m.y, m.w, m.h, 4); c.clip();
      c.strokeStyle = 'rgba(255,255,255,0.13)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
      for (let y = m.y + 8, k = 0; y < m.y + m.h; y += 11, k++) for (let x = m.x + (k % 2 ? 4 : 11); x < m.x + m.w; x += 15) { c.moveTo(x, y); c.quadraticCurveTo(x + 3.5, y + 5, x + 7, y); }
      c.stroke();
      c.restore();
      c.setLineDash([7, 6]); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2; art.box(c, m.x + 6, m.y + 6, m.w - 12, m.h - 12, 8); c.stroke(); c.setLineDash([]);

      // Wooden frame
      const { x, y } = board;
      c.save(); c.shadowColor = 'rgba(10,5,0,0.55)'; c.shadowBlur = 12 * dpr; c.shadowOffsetY = 5 * dpr; art.box(c, x - F, y - F, S + F * 2, S + F * 2, F, K.OUT); c.restore();
      art.box(c, x - F, y - F, S + F * 2, S + F * 2, F, ['#E8B87E', '#A8703A'], 3);
      c.save();
      art.box(c, x - F, y - F, S + F * 2, S + F * 2, F); c.clip();
      c.strokeStyle = 'rgba(110,62,26,0.35)'; c.lineWidth = 1.5; c.beginPath();
      for (const k of [0.3, 0.62]) for (const q of [y - F * k, y + S + F * k]) { c.moveTo(x - F, q); for (let i = 0; i <= 12; i++) c.lineTo(x - F + (S + F * 2) * i / 12, q + Math.sin(i * 1.7 + k * 9) * F * 0.07); }
      for (const k of [0.3, 0.62]) for (const q of [x - F * k, x + S + F * k]) { c.moveTo(q, y); for (let i = 0; i <= 12; i++) c.lineTo(q + Math.sin(i * 1.9 + k * 7) * F * 0.07, y + S * i / 12); }
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2; art.box(c, x - F + 2.5, y - F + 2.5, S + F * 2 - 5, S + F * 2 - 5, F * 0.8); c.stroke();
      c.restore();
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) art.oval(c, x - F / 2 + a * (S + F), y - F / 2 + b * (S + F), F * 0.2, F * 0.2, K.TONES.gold, 1.6);
      // Backing card
      c.fillStyle = '#F6EAD0'; c.fillRect(x, y, S, S);
      if (g.peek && on) { c.globalAlpha = 0.3; c.drawImage(whole, x, y, S, S); c.globalAlpha = 1; }
      for (const p of g.pieces) if (p.locked && !p.flash && on) bake(p, c);
      const deep = c.createLinearGradient(0, y, 0, y + S * 0.05);
      deep.addColorStop(0, 'rgba(40,16,0,0.4)'); deep.addColorStop(1, 'rgba(40,16,0,0)');
      c.fillStyle = deep; c.fillRect(x, y, S, S * 0.05);
      c.strokeStyle = K.OUT; c.lineWidth = 3; c.strokeRect(x - 1.5, y - 1.5, S + 3, S + 3);
    }
    function bake(p, c) {
      if (!c) { c = floor.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); }
      const [x, y] = pos(p);
      c.save(); c.beginPath(); c.rect(board.x, board.y, S, S); c.clip(); c.drawImage(p.flat, x, y, size(), size()); c.restore();
    }

    // Where a piece sits. Kept as fractions of the play area so it survives a resize.
    function pos(p) {
      if (p.locked) return [board.x + p.c * cell() - pad(), board.y + p.r * cell() - pad()];
      return [p.fx * w, p.fy * h];
    }
    function keepIn(p) {
      if (p.locked) return;
      const sz = size(), pd = pad();
      p.fx = clamp(p.fx * w, 2 - pd, w - sz + pd - 2) / w;
      p.fy = clamp(p.fy * h, 2 - pd, h - sz + pd - 4) / h;
    }
    // Sends a piece gliding from where it looks to be now to where it belongs
    function glide(p, from, delay, dur, hop) {
      p.tw = still ? null : { x: from[0] / w, y: from[1] / h, t0: performance.now() + delay * 1000, dur: dur * 1000, hop: hop || 0, turn: from[2] == null ? p.rot : from[2] };
    }

    // ── GAME ──
    function newPuzzle(n) {
      g.n = n;
      const H = [], V = [];
      for (let r = 0; r < n; r++) {
        H.push([]); V.push([]);
        for (let c = 0; c < n; c++) { H[r].push(Math.random() < 0.5 ? 1 : -1); V[r].push(Math.random() < 0.5 ? 1 : -1); }
      }
      g.pieces = [];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          g.pieces.push({
            r, c, locked: false, fx: 0, fy: 0, rot: 0, lift: 0, lean: 0, flash: 0, shake: 0, tw: null,
            sides: [r ? -H[r - 1][c] : 0, c < n - 1 ? V[r][c] : 0, r < n - 1 ? H[r][c] : 0, c ? -V[r][c - 1] : 0],
          });
        }
      }
      scatter();
      g.placed = 0; g.moves = 0; g.started = 0; g.secs = 0; g.drag = null; g.run = 0; g.edged = g.ripped = false; bare = null;
    }

    // Lays the loose pieces out over the mat: evenly, but like a person did it
    function scatter() {
      const loose = g.pieces.filter(p => !p.locked), sz = size(), pd = pad();
      for (let i = loose.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [loose[i], loose[j]] = [loose[j], loose[i]]; }
      const wide = Math.max(1, tray.w - cell() - 16), high = Math.max(1, tray.h - cell() - 18);
      const m = loose.length, rows = clamp(Math.round(Math.sqrt(m * high / wide)), 1, m || 1), first = r => Math.ceil(r * m / rows);
      const share = (k, n) => n > 1 ? k / (n - 1) : 0.5;
      loose.forEach((p, i) => {
        const r = Math.floor(i * rows / m), cols = first(r + 1) - first(r);
        p.fx = (tray.x + 8 - pd + wide * clamp(share(i - first(r), cols) + rand() * 0.3 / cols, 0, 1)) / w;
        p.fy = (tray.y + 8 - pd + high * clamp(share(r, rows) + rand() * 0.3 / rows, 0, 1)) / h;
        p.rot = rand() * 0.16;
        keepIn(p);
      });
      // Draw them in the order they were laid down
      g.pieces = g.pieces.filter(p => p.locked).concat(loose);
    }

    async function start(n) {
      sound.init();
      clearTimeout(endTimer);
      el.screen.hidden = true;
      el.msg.hidden = true;
      fx.clear();
      g.state = 'deal';
      g.pieces = [];
      g.dealAt = Infinity;
      await waitForFonts();
      if (!alive) return;
      layout();
      newPuzzle(n);
      g.pieces.forEach(renderPiece);
      hud();
      clearInterval(timer);
      timer = setInterval(tick, 500);
      deal();
    }

    // The finished wrapper gets a moment, then it rips and the pieces fly onto the mat
    function deal() {
      g.dealAt = performance.now();
      if (still) { g.state = 'play'; draw(g.dealAt); return; }
      sound.play('start');
      sound.play('tear', { delay: 0.85 }); sound.play('swish', { delay: 0.95 });
      const spread = 0.35 + g.n * 0.035;
      g.pieces.forEach((p, i) => {
        const wait = 0.9 + spread * i / g.pieces.length;
        glide(p, [board.x + p.c * cell() - pad(), board.y + p.r * cell() - pad(), 0], wait, 0.5, S * 0.16);
        if (i % Math.ceil(g.pieces.length / 9) === 0) sound.play('clack', { delay: wait + 0.46, vol: 0.4, rate: 0.9 + Math.random() * 0.4 });
      });
      loop();
    }

    function tick() {
      if (g.state !== 'play') return;
      if (g.started) { g.secs = (performance.now() - g.started) / 1000; hud(); }
      // Nobody's touched it for a while? A piece gets restless
      if (!still && !g.drag && performance.now() - g.touched > 6000) {
        g.touched = performance.now() - 2500;
        const loose = g.pieces.filter(p => !p.locked);
        if (loose.length) { K.pick(loose).shake = performance.now(); loop(); }
      }
    }

    function hud() {
      el.time.textContent = clock(g.secs);
      el.placed.textContent = g.placed + '/' + g.n * g.n;
      el.paid.textContent = '$' + (hourly() * g.secs / 3600).toFixed(2);
    }

    // A piece clicks into place
    function lock(p, from) {
      p.locked = true; p.lift = p.lean = 0;
      p.flash = still ? 0 : performance.now();
      const [x, y] = pos(p), mid = size() / 2, edges = g.pieces.filter(q => q.r === 0 || q.c === 0 || q.r === g.n - 1 || q.c === g.n - 1);
      if (still) bake(p); else p.tw = { x: from[0] / w, y: from[1] / h, t0: p.flash, dur: 110, hop: 0, turn: from[2] };
      g.placed++; g.run++;
      sound.play('snap'); sound.climb('ding', Math.min(12, g.run - 1), { vol: 0.8, delay: 0.03 }); buzz(12);
      fx.ring(x + mid, y + mid, cell() / fx.unit * 0.85, '#FFF3C4', 0.4);
      fx.burst('star', x + mid, y + mid, 6, { speed: 9, size: 0.26, life: 0.55, grav: 6, col: '#F5C842', spread: cell() / fx.unit * 0.2 });
      hud(); K.ui.bump(el.placed);
      const left = g.n * g.n - g.placed;
      if (!left) return win();
      if (g.n > 3 && !g.edged && edges.every(q => q.locked)) { g.edged = true; cheer('Edges done!'); }
      else if (g.n > 3 && g.placed === Math.ceil(g.n * g.n / 2)) cheer('Halfway!');
      else if (left === 1) cheer('Last one!');
    }
    function cheer(text) { K.ui.flash(el.msg, text, 'good', 950, '16%'); sound.play('sparkle', { delay: 0.1 }); }

    function win() {
      g.state = 'won';
      g.secs = (performance.now() - g.started) / 1000;
      g.wonAt = performance.now() + (still ? 0 : 160);
      clearInterval(timer);
      hud();
      if (still) { renderFloor(); draw(g.wonAt); sound.play('ripper'); buzz([40, 30, 60, 30, 90]); endTimer = setTimeout(endScreen, 700); return; }
      sound.play('sparkle', { delay: 0.2 });
      sound.play('slideup', { delay: 0.72 }); // here it comes...
      loop();
      endTimer = setTimeout(endScreen, (RIP + 2) * 1000);
    }
    // ...there it goes
    function letRip() {
      const cx = board.x + S / 2, cy = board.y + S;
      sound.play('ripper'); sound.play('splat', { delay: 0.05, vol: 0.5 }); buzz([40, 30, 60, 30, 90]);
      fx.kick(9);
      fx.burst('puff', cx, cy - S * 0.04, 26, { speed: 15, arc: Math.PI * 1.15, size: 1, life: 1.7, grav: -3, drag: 2.4, spread: 2, cols: ['#C9EE6C', '#A6D646', '#D9F58E'] });
      for (const img of confetti) fx.burst('pic', cx, cy - S * 0.25, 9, { img, speed: 21, arc: 2.4, size: 1.05, life: 2.1, grav: 17, spin: 6 });
      fx.burst('conf', cx, cy - S * 0.2, 34, { speed: 24, arc: 2.6, size: 0.3, life: 1.9, grav: 14, drag: 0.6, cols: K.PARTY });
      K.ui.flash(el.msg, 'Pfffffft!', 'good', 1500, tray.y ? (tray.y + tray.h * 0.45) / h * 100 + '%' : '80%');
    }

    function endScreen() {
      if (!alive) return;
      g.state = 'over';
      const p = progress(), key = String(g.n);
      const record = !p.best[key] || g.secs < p.best[key];
      if (record) p.best[key] = Math.round(g.secs);
      p.wrapper = g.wrapper;
      K.save(PROGRESS_KEY, p);
      const puffs = [[-120, -40], [-80, -110], [0, -140], [80, -110], [120, -40], [-40, 26], [44, 26]];
      el.msg.hidden = true;
      K.ui.show(el.screen, `
        <div class="wu-done" data-done><canvas></canvas>${puffs.map(([x, y], i) => `<i style="--x:${x}px;--y:${y}px;--k:${i % 4}">${K.pic('gas', 44, { plain: true })}</i>`).join('')}</div>
        <div class="wu-title gik-title">Wiped Clean!</div>
        <div class="wu-sub">${WRAPPERS[g.wrapper].name} · ${g.n}×${g.n}</div>
        <div class="wu-box wu-grid">
          <div><div class="wu-lbl">Time</div><div class="wu-val">${clock(g.secs)}</div></div>
          <div><div class="wu-lbl">Moves</div><div class="wu-val">${g.moves}</div></div>
          <div><div class="wu-lbl">Paid to play</div><div class="wu-val green">$${(hourly() * g.secs / 3600).toFixed(2)}</div></div>
          <div><div class="wu-lbl">Best ${g.n}×${g.n}</div><div class="wu-val" style="color:${record ? '#f5c842' : '#a08060'}">${record ? 'NEW BEST!' : clock(p.best[key])}</div></div>
        </div>
        <button type="button" class="wu-btn gik-chunk" data-rip>Let it rip again</button>
        <button type="button" class="wu-btn ghost" data-next>${K.ui.icon('play')} Next wrapper</button>
        <button type="button" class="wu-link" data-title>${K.ui.icon('levels')}Change size or wrapper</button>
        <button type="button" class="wu-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`);
      const done = el.screen.querySelector('[data-done]'), thumb = done.querySelector('canvas');
      thumb.width = thumb.height = 450;
      thumb.getContext('2d').drawImage(whole, 0, 0, 450, 450);
      const on = (sel, fn) => { el.screen.querySelector(sel).onclick = fn; };
      const rip = () => { done.classList.remove('rip'); void done.offsetWidth; done.classList.add('rip'); };
      on('[data-rip]', () => { sound.init(); sound.play(Math.random() < 0.6 ? 'ripper' : 'fart'); buzz([40, 30, 60]); rip(); });
      on('[data-next]', () => { g.wrapper = (g.wrapper + 1) % WRAPPERS.length; whole = null; start(g.n); });
      on('[data-title]', () => { sound.play('pop'); titleScreen(); });
      on('[data-exit]', () => opts.onExit && opts.onExit());
      sound.play(record ? 'record' : 'win');
      K.ui.party(el.screen);
      rip();
    }

    async function titleScreen() {
      g.state = 'title';
      clearInterval(timer); clearTimeout(endTimer);
      const p = progress();
      K.ui.show(el.screen, `
        <div class="wu-hero"><img class="game-hero-art gik-idle" src="icons/games/wrap-up.svg" alt="" width="104" height="104"></div>
        <div class="wu-title gik-title">Wrap Up</div>
        <div class="wu-sub">Piece the wrapper back together.<br>It lets one rip when you finish</div>
        <div class="wu-box">
          <div class="wu-lbl">Pick a wrapper</div>
          <div class="wu-wraps">
            ${WRAPPERS.map((W, i) => `<button type="button" class="wu-wrap" data-w="${i}" aria-pressed="${i === g.wrapper}"><canvas></canvas><span>${W.name}</span></button>`).join('')}
          </div>
        </div>
        <div class="wu-box" style="background:none;border:none;padding:0 2px">
          <div class="wu-lbl" style="margin:0 0 8px 12px">Pick a size to play</div>
          <div class="wu-sizes">
            ${SIZES.map(s => `<button type="button" class="wu-size" data-n="${s.n}">
              <div class="wu-size-n">${K.pic(PICS.piece, 50, { tone: s.tone }, 'wu-piece')}<b class="gik-num">${s.n}×${s.n}</b></div>
              <div class="wu-size-t"><b>${s.name}</b><span>${s.n * s.n} pieces</span>${p.best[s.n] ? `<br><span class="best">best ${clock(p.best[s.n])}</span>` : ''}</div>
            </button>`).join('')}
          </div>
        </div>
        <button type="button" class="wu-link" data-exit style="margin-top:0">${K.ui.icon('back')}Back to the bog timer</button>`);
      el.screen.querySelectorAll('[data-w]').forEach(b => {
        b.onclick = () => {
          sound.init(); sound.play('pop', { rate: 0.9 + b.dataset.w * 0.08 });
          if (g.wrapper !== +b.dataset.w) { g.wrapper = +b.dataset.w; whole = null; }
          el.screen.querySelectorAll('[data-w]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        };
      });
      el.screen.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => start(+b.dataset.n); });
      el.screen.querySelector('[data-exit]').onclick = () => opts.onExit && opts.onExit();
      await waitForFonts();
      // One wrapper a frame, so opening the game stays smooth
      const thumbs = [...el.screen.querySelectorAll('.wu-wrap canvas')];
      const paint = i => {
        if (!alive || g.state !== 'title' || !thumbs[i] || !thumbs[i].isConnected) return;
        const k = thumbs[i];
        k.width = k.height = Math.round((k.clientWidth || 100) * Math.min(3, window.devicePixelRatio || 1));
        drawWrapper(k.getContext('2d'), k.width, i);
        requestAnimationFrame(() => paint(i + 1));
      };
      paint(0);
    }

    // ── MOVING ──
    // Only draws while something is on the move, so a half-done puzzle doesn't eat the battery.
    function loop() {
      if (frame || !alive) return;
      last = performance.now();
      frame = requestAnimationFrame(turn);
    }
    function turn(now) {
      frame = 0;
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      const busy = step(now, dt);
      draw(now);
      if (busy && alive && !frame) frame = requestAnimationFrame(turn);
    }

    function step(now, dt) {
      let busy = false;
      fx.step(dt);
      for (const p of g.pieces) {
        if (p.tw) { busy = true; if (now >= p.tw.t0 + p.tw.dur) p.tw = null; }
        if (p.flash) { busy = true; if (now - p.flash > 420) { p.flash = 0; if (p.locked && !bare) bake(p); } }
        if (p.shake) { busy = true; if (now - p.shake > 480) p.shake = 0; }
        const held = g.drag && g.drag.p === p, up = held ? 1 : 0, tilt = held ? g.drag.v : 0;
        if (p.lift !== up) { p.lift = still || Math.abs(up - p.lift) < 0.01 ? up : p.lift + (up - p.lift) * (1 - Math.exp(-dt * 20)); busy = true; }
        if (p.lean !== tilt) { p.lean = still || Math.abs(tilt - p.lean) < 0.002 ? tilt : p.lean + (tilt - p.lean) * (1 - Math.exp(-dt * 16)); busy = true; }
      }
      if (g.drag) { g.drag.v *= Math.exp(-dt * 9); follow(); busy = true; }
      if (g.state === 'deal') { busy = true; if (now - g.dealAt > 900 && !g.pieces.some(p => p.tw)) { g.state = 'play'; g.touched = now; } }
      if (g.state === 'won') {
        busy = true;
        if (!bare && now >= g.wonAt) {
          bare = canvas(S * dpr);
          drawWrapper(bare.getContext('2d'), bare.width, g.wrapper, true);
          renderFloor();
        }
        if (!g.ripped && now - g.wonAt > RIP * 1000) { g.ripped = true; letRip(); }
      }
      return busy || fx.busy;
    }

    function draw(now) {
      if (!w || !floor) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(floor, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      fx.shove(ctx);
      if (g.state === 'won' && (bare || still)) drawWin(now);
      else if (g.state === 'deal' && now - g.dealAt < 900) drawIntro(now);
      else if (g.state !== 'over') {
        const held = g.drag && g.drag.p;
        for (const p of g.pieces) if (p.locked && (p.tw || p.flash)) drawPiece(p, now);
        // Pieces still waiting to be dealt go under the ones in the air
        for (const p of g.pieces) if (!p.locked && p.tw && now < p.tw.t0) drawPiece(p, now);
        for (const p of g.pieces) if (!p.locked && p !== held && !(p.tw && now < p.tw.t0)) drawPiece(p, now);
        if (held) drawPiece(held, now);
      }
      fx.draw(ctx);
      ctx.restore();
    }

    function drawPiece(p, now) {
      const sz = size();
      let [x, y] = pos(p), rot = p.locked ? 0 : p.rot * (1 - p.lift), k = 1 + p.lift * 0.07, img = p.locked ? p.flat : p.loose, glow = 0;
      if (p.tw) {
        const q = clamp((now - p.tw.t0) / p.tw.dur, 0, 1), e = ease.out(q), arc = Math.sin(q * Math.PI);
        x = K.lerp(p.tw.x * w, x, e); y = K.lerp(p.tw.y * h, y, e) - arc * p.tw.hop;
        rot = K.lerp(p.tw.turn, rot, e) + (p.tw.hop ? arc * (p.c * 2 < g.n ? -0.6 : 0.6) : 0);
        if (p.tw.hop) k += arc * 0.12;
        img = p.loose;
      } else if (p.flash) {
        // Pressed in: a squeeze and a flash
        const q = clamp((now - p.flash - 110) / 300, 0, 1);
        k = 1 + 0.13 * (1 - q) * Math.cos(q * 9);
        glow = 0.75 * (1 - q);
      }
      if (p.shake) { const q = (now - p.shake) / 480; rot += Math.sin(q * 26) * 0.12 * (1 - q); }
      ctx.save();
      ctx.translate(x + sz / 2, y + sz / 2);
      if (rot || p.lean) ctx.rotate(rot + p.lean);
      if (k !== 1) ctx.scale(k, k);
      if (p.lift > 0.02) { ctx.shadowColor = 'rgba(10,4,0,0.5)'; ctx.shadowBlur = 14 * dpr * p.lift; ctx.shadowOffsetY = 11 * dpr * p.lift; }
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      if (glow) { ctx.translate(-sz / 2, -sz / 2); ctx.fillStyle = `rgba(255,250,225,${glow})`; ctx.fill(p.path); }
      ctx.restore();
    }

    // The whole wrapper bounces in, then rattles, just before it's ripped up
    function drawIntro(now) {
      if (!isFinite(g.dealAt)) return;
      const t = (now - g.dealAt) / 1000, k = t < 0.35 ? 0.7 + 0.3 * ease.back(clamp(t / 0.35, 0, 1)) : 1;
      ctx.save();
      ctx.translate(board.x + S / 2, board.y + S / 2);
      if (t > 0.55) ctx.rotate(Math.sin(t * 75) * 0.014 * (t - 0.55) / 0.35);
      ctx.scale(k, k);
      ctx.drawImage(whole, -S / 2, -S / 2, S, S);
      ctx.restore();
    }

    function drawWin(now) {
      if (still) { ctx.drawImage(whole, board.x, board.y, S, S); return; }
      const t = Math.max(0, (now - g.wonAt) / 1000), W = WRAPPERS[g.wrapper], a = t - RIP;
      let sx = 1, sy = 1, rot = 0, pop = 1, mood = W.mood, look = [0, 0];
      if (t < 0.55) sx = sy = 1 + 0.05 * Math.sin(clamp(t / 0.4, 0, 1) * Math.PI);
      else if (a < 0) {
        // Holding it in, badly
        const q = (t - 0.55) / (RIP - 0.55);
        mood = q < 0.3 ? 'wow' : 'strain'; look = [Math.sin(t * 30) * 0.6, 0.4];
        sx = 1 + 0.05 * q; sy = 1 - 0.07 * q; rot = Math.sin(t * 80) * 0.012 * q; pop = 1 + 0.1 * q;
      } else {
        const k = Math.cos(a * 15) * Math.exp(-a * 2);
        mood = a > 0.12 ? 'glee' : 'wow'; look = [0, -0.4];
        sy = 1 + k * 0.12; sx = 1 - k * 0.08; rot = Math.sin(a * 12) * 0.05 * Math.exp(-a * 1.7); pop = 1.1 + 0.2 * Math.exp(-a * 3) * Math.cos(a * 16);
      }
      ctx.save();
      ctx.translate(board.x + S / 2, board.y + S);
      ctx.rotate(rot); ctx.scale(sx, sy);
      ctx.save();
      ctx.shadowColor = 'rgba(10,4,0,0.5)'; ctx.shadowBlur = 18 * dpr; ctx.shadowOffsetY = 6 * dpr;
      ctx.drawImage(bare, -S / 2, -S, S, S);
      ctx.restore();
      ctx.strokeStyle = K.OUT; ctx.lineWidth = 3; ctx.strokeRect(-S / 2, -S, S, S);
      K.at(ctx, (HERO.x / 1000 - 0.5) * S, (HERO.y / 1000 - 1) * S, HERO.size / 1000 * S * pop, c => PICS[W.hero](c, { mood, look }));
      if (t < 0.6) {
        // A shine runs across the finished job
        const x = K.lerp(-S * 1.1, S * 0.9, t / 0.6);
        ctx.beginPath(); ctx.rect(-S / 2, -S, S, S); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath(); ctx.moveTo(x + S * 0.2, -S); ctx.lineTo(x + S * 0.42, -S); ctx.lineTo(x + S * 0.22, 0); ctx.lineTo(x, 0); ctx.fill();
      }
      ctx.restore();
    }

    // ── INPUT ──
    // Pointer events cover mouse, touch and pen, so one set of handlers works on phones and desktop.
    function local(e) {
      const r = el.canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    }
    function pieceAt(x, y) {
      const mid = size() / 2, loose = g.pieces.filter(p => !p.locked);
      let near = null, best = cell() * 0.5 + 8;
      for (let i = loose.length - 1; i >= 0; i--) {
        const p = loose[i], [px, py] = pos(p), dx = x - px - mid, dy = y - py - mid, c = Math.cos(p.rot), s = Math.sin(p.rot);
        if (hit.isPointInPath(p.path, dx * c + dy * s + mid, dy * c - dx * s + mid)) return p;
        const d = Math.hypot(dx, dy);
        if (d < best) { best = d; near = p; }
      }
      return near; // just missed one: small pieces, big fingers
    }
    // On a touch screen the piece floats a little above the finger, so you can see what you're doing
    function follow() {
      const d = g.drag, p = d.p;
      p.fx = (d.x - d.dx) / w; p.fy = (d.y - d.dy - d.raise * p.lift) / h;
      keepIn(p);
    }
    function onDown(e) {
      if (g.drag || (g.state !== 'play' && !(g.state === 'deal' && isFinite(g.dealAt)))) return;
      if (g.state === 'deal') { g.state = 'play'; g.pieces.forEach(p => { p.tw = null; }); }
      const [x, y] = local(e), p = pieceAt(x, y);
      g.touched = performance.now();
      if (!p) { loop(); return; }
      e.preventDefault();
      sound.init(); sound.play('pop', { vol: 0.6, rate: 0.9 + Math.random() * 0.3 }); buzz(6);
      if (!g.started) g.started = performance.now();
      const [px, py] = pos(p);
      p.tw = null; p.shake = 0;
      g.drag = { p, id: e.pointerId, x, y, dx: x - px, dy: y - py, v: 0, raise: e.pointerType === 'touch' ? clamp(70 - cell() * 0.5, 8, 40) : 0 };
      // Bring it to the top of the pile
      g.pieces.splice(g.pieces.indexOf(p), 1);
      g.pieces.push(p);
      try { el.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      loop();
    }
    function onMove(e) {
      const d = g.drag;
      if (!d || e.pointerId !== d.id) return;
      e.preventDefault();
      const [x, y] = local(e);
      d.v = clamp(d.v + (x - d.x) * 0.011, -0.28, 0.28);
      d.x = x; d.y = y;
      loop();
    }
    function onUp(e) {
      if (!g.drag || e.pointerId !== g.drag.id) return;
      follow();
      const p = g.drag.p, [x, y] = pos(p), tx = board.x + p.c * cell() - pad(), ty = board.y + p.r * cell() - pad();
      g.drag = null;
      g.moves++;
      g.touched = performance.now();
      // Small pieces on the big sizes still get a finger-sized snap zone
      if (Math.hypot(x - tx, y - ty) < Math.max(14, cell() * 0.3)) lock(p, [x, y, p.lean]);
      else {
        const cx = x + size() / 2 - board.x, cy = y + size() / 2 - board.y, onBoard = cx > 0 && cy > 0 && cx < S && cy < S;
        // Wrong spot: it shakes its head. Back on the mat it just flops down.
        if (onBoard) { p.rot = 0; p.shake = still ? 0 : performance.now(); g.run = 0; } else p.rot = rand() * 0.12;
        sound.play(onBoard ? 'boing' : 'tap', { vol: onBoard ? 0.35 : 1, rate: onBoard ? 1.5 : 0.8 });
      }
      loop();
    }
    function onCancel(e) {
      if (g.drag && e.pointerId === g.drag.id) { g.drag = null; loop(); }
    }
    function onKey(e) { if (e.key === 'Escape' && opts.onExit) opts.onExit(); }
    function onVisible() {
      // Don't count time spent in another app
      if (document.visibilityState === 'hidden' && g.state === 'play' && g.started) g.pausedAt = performance.now();
      if (document.visibilityState === 'visible' && g.pausedAt) { g.started += performance.now() - g.pausedAt; g.pausedAt = 0; }
    }

    const showPeek = () => { el.peek.innerHTML = eye(g.peek); el.peek.setAttribute('aria-pressed', String(g.peek)); };
    el.peek.onclick = () => { g.peek = !g.peek; showPeek(); sound.init(); sound.play('pop', { rate: g.peek ? 1.2 : 0.85 }); renderFloor(); loop(); };
    el.tidy.onclick = () => {
      if (g.state !== 'play' || g.drag) return;
      const loose = g.pieces.filter(p => !p.locked), was = new Map(loose.map(p => [p, [...pos(p), p.rot]]));
      sound.init(); sound.play('swish');
      scatter();
      loose.forEach((p, i) => glide(p, was.get(p), i / loose.length * 0.18, 0.36, 16));
      g.touched = performance.now();
      loop();
    };

    el.canvas.style.touchAction = 'none';
    el.canvas.addEventListener('pointerdown', onDown);
    el.canvas.addEventListener('pointermove', onMove);
    el.canvas.addEventListener('pointerup', onUp);
    el.canvas.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el.stage); else window.addEventListener('resize', layout);

    showPeek();
    titleScreen();

    return {
      destroy() {
        alive = false;
        sound.rest(); // lets the phone power the audio down; the next tap on Play wakes it
        if (frame) cancelAnimationFrame(frame);
        clearInterval(timer); clearTimeout(endTimer); clearTimeout(el.msg.gikTimer);
        window.removeEventListener('keydown', onKey);
        document.removeEventListener('visibilitychange', onVisible);
        if (ro) ro.disconnect(); else window.removeEventListener('resize', layout);
        root.innerHTML = '';
      },
      _test: { g, board: () => ({ ...board, S, cell: cell(), pad: pad() }), pos, start, lock, win, endScreen, titleScreen },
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

  window.WrapUp = { mount, WRAPPERS };
})();
