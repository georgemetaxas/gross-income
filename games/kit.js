// ══ GAME KIT ══
// Shared by every game in the arcade: the sounds, the cartoon art, the particles and a few
// screen bits (stars, confetti, the mute button). app.js loads it once, just before the first
// game. Nothing here runs on the home screen.
//
// If you change something the games rely on, bump v here, GAME_KIT in app.js and NEED in the
// games that use it, so nobody runs a new game with an old kit out of their phone's cache.
(function () {
  const V = 2;
  if (window.GIKit && window.GIKit.v >= V) return;

  const TAU = Math.PI * 2;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = n => Math.floor(Math.random() * n);
  const rand = () => Math.random() * 2 - 1;
  const pick = a => a[rnd(a.length)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  function load(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  // p runs 0 to 1
  const ease = {
    out: p => 1 - (1 - p) * (1 - p),
    in: p => p * p,
    io: p => p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p),
    // Overshoots a touch, then settles: the cartoon pop
    back: p => { const q = p - 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; },
    bounce: p => {
      const n = 7.5625, d = 2.75;
      if (p < 1 / d) return n * p * p;
      if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
      if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
      return n * (p -= 2.625 / d) * p + 0.984375;
    },
  };

  // ══ SOUND ══
  // Every sound is worked out from scratch in code (no sound files), once, and kept in memory.
  // All games share one audio engine and one mute switch.
  const SR = 44100;
  // Fills dur seconds by asking fn for every sample. t = seconds in, p = 0 to 1.
  function synth(dur, fn) {
    const n = Math.ceil(SR * dur), d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = fn(i / SR, i / n);
    return d;
  }
  // A filter that can sweep while it runs. damp: low = ringy, high = dull.
  function filter() {
    const f = (x, hz, damp) => {
      const g = 2 * Math.sin(Math.PI * Math.min(hz, SR / 6.6) / SR);
      f.lo += g * f.band; f.hi = x - f.lo - damp * f.band; f.band += g * f.hi;
      return f;
    };
    f.lo = f.band = f.hi = 0;
    return f;
  }
  function add(d, src, at, vol) {
    const s = Math.floor(at * SR), v = vol == null ? 1 : vol;
    for (let i = 0; i < src.length && s + i < d.length; i++) d[s + i] += src[i] * v;
    return d;
  }
  const silence = dur => new Float32Array(Math.ceil(SR * dur));
  // Sets how loud a sound is by its loudest 50 ms, tames the peaks and fades the very ends
  // so nothing clicks. Phone speakers can't do deep bass, so bass only counts for a little.
  function level(d, target) {
    const w = Math.floor(SR * 0.05), loud = new Float32Array(d.length);
    let sum = 0, top = 1e-9, low = 0;
    for (let i = 0; i < d.length; i++) {
      low += (d[i] - low) * 0.028;
      const v = d[i] - low * 0.75;
      loud[i] = v * v;
      sum += loud[i];
      if (i >= w) sum -= loud[i - w];
      if (sum > top) top = sum;
    }
    const k = target / Math.sqrt(top / Math.min(w, d.length)), n = d.length, f = Math.min(200, n >> 2);
    for (let i = 0; i < n; i++) {
      let v = d[i] * k;
      if (v > 0.7 || v < -0.7) v = Math.sign(v) * (0.7 + 0.3 * Math.tanh((Math.abs(v) - 0.7) / 0.3));
      if (i < 40) v *= i / 40;
      if (n - i < f) v *= (n - i) / f;
      d[i] = v;
    }
    return d;
  }
  // Water going "bloop": a tone that slides up as it dies
  function bubble(d, at, hz, up, dur, vol) {
    let ph = 0;
    const n = Math.floor(dur * SR), s = Math.floor(at * SR);
    for (let i = 0; i < n && s + i < d.length; i++) {
      const p = i / n;
      ph += hz * (1 + up * p * p) / SR;
      d[s + i] += Math.sin(TAU * ph) * Math.min(1, i / 70) * Math.pow(1 - p, 2.2) * vol;
    }
    return d;
  }
  // The star of the show. Two cheeks flapping: a train of uneven puffs (f0 to f1 a second),
  // pushed through a hollow body, with some air leaking round the sides.
  //   wander = how far the note drifts, rough = how uneven the flaps are,
  //   sputter = how much it breaks up towards the end, wet = leaking air, body = size of the hollow
  function fart(o) {
    const a = filter(), b = filter(), c = filter(), size = o.body || 1;
    let ph = 0, amp = 1, per = 1, bend = 1, aim = 1, next = 0, low = 0;
    return synth(o.dur + 0.05, t => {
      const p = Math.min(1, t / o.dur);
      if (t > next) { aim = 1 + rand() * o.wander; next = t + 0.035 + Math.random() * 0.09; }
      bend += (aim - bend) * 0.0016;
      ph += lerp(o.f0, o.f1, p) * bend * per / SR;
      if (ph >= 1) {
        ph -= 1;
        per = 1 + rand() * o.rough;
        amp = Math.random() < o.sputter * p ? 0.08 : 0.7 + Math.random() * 0.3;
      }
      const flap = ph < 0.2 ? Math.sin(Math.PI * ph / 0.2) : -0.32 * Math.exp(-(ph - 0.2) * 8);
      const x = (flap + rand() * o.wet * (ph < 0.3 ? 1 : 0.18)) * amp;
      const y = a(x, 250 * size, 0.42).band * 0.85 + b(x, 640 * size, 0.3).band + c(x, 1500 * size, 0.42).band * 0.7;
      low += (y - low) * 0.013;
      return Math.tanh((y - low) * 2.4) * Math.min(1, t / 0.008) * Math.pow(Math.max(0, 1 - p), 0.45);
    });
  }
  // A struck bell (or tile, or pipe): a handful of tones that die at different speeds
  function struck(hz, dur, parts) {
    return synth(dur, t => {
      let v = 0;
      for (const [ratio, vol, die] of parts) v += Math.sin(TAU * hz * ratio * t) * vol * Math.exp(-t * die);
      return v;
    });
  }
  const BELL = [[1, 1, 5], [2.01, 0.5, 7], [3.02, 0.28, 10], [4.23, 0.16, 14], [5.43, 0.08, 18]];
  const note = n => 440 * Math.pow(2, (n - 69) / 12); // piano key number to pitch
  // Kazoo: a buzzy, nasal hum
  function kazoo(n, dur) {
    const a = filter(), b = filter(), hz = note(n);
    let ph = 0;
    return synth(dur, (t, p) => {
      ph = (ph + hz * (1 + 0.012 * Math.sin(TAU * 5.6 * t) * Math.min(1, t * 5) - 0.05 * Math.exp(-t * 40)) / SR) % 1;
      const s = (ph < 0.5 ? 1 : -1) * 0.5 + (ph * 2 - 1) * 0.5, x = s + rand() * 0.25 * Math.abs(s);
      return (a(x, 950, 0.5).band + b(x, 2300, 0.4).band * 0.7 + x * 0.14) * Math.min(1, t / 0.012) * Math.min(1, (1 - p) * dur / 0.04);
    });
  }
  // Trombone that's had some bad news. wail = how much it wobbles at the end.
  function trombone(n, dur, wail) {
    const a = filter(), hz = note(n);
    let ph = 0;
    return synth(dur, (t, p) => {
      const sag = 1 - 0.05 * p * (wail ? 1 : 0.4), vib = 1 + wail * 0.028 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 3);
      ph = (ph + hz * sag * vib / SR) % 1;
      const open = 420 + 1500 * Math.min(1, t / 0.07) * (0.55 + 0.45 * Math.cos(TAU * (wail ? 2.6 * t : 0.5 * p)));
      return a(ph * 2 - 1, open, 0.5).lo * Math.min(1, t / 0.03) * Math.min(1, (1 - p) * dur / 0.07);
    });
  }
  // A fart in tune, for the bass line
  const parp = (n, dur) => fart({ dur, f0: note(n), f1: note(n) * 0.97, wander: 0.02, rough: 0.05, sputter: 0.05, wet: 0.3, body: 1.1 });
  const hiss = (dur, die, vol) => { let was = 0; return synth(dur, t => { const n = rand(), v = (n - was) * 0.5; was = n; return v * Math.exp(-t * die) * vol; }); };
  // Something with vowels: a buzzy throat through two mouth shapes. Used by the monkey and the dog.
  function throat(dur, hz, vowel, rough) {
    const a = filter(), b = filter();
    let ph = 0;
    return synth(dur, (t, p) => {
      ph = (ph + hz(p) * (1 + rand() * rough) / SR) % 1;
      const x = (1 - ph) * (1 - ph) * 2 - 0.66 + rand() * 0.12, [f1, f2] = vowel(p);
      return (a(x, f1, 0.22).band + b(x, f2, 0.2).band * 0.7) * Math.sin(Math.PI * Math.pow(p, 0.6));
    });
  }

  // n = how many versions to make (one is picked each time), vol = loudness,
  // wet = how much bathroom echo it gets
  const SOUNDS = {
    // ── Farts ──
    fart: { n: 5, vol: 0.2, wet: 0.35, make: () => fart({ dur: 0.34 + Math.random() * 0.24, f0: 82 + Math.random() * 40, f1: 58 + Math.random() * 40, wander: 0.22, rough: 0.16, sputter: 0.35, wet: 0.5 }) },
    toot: { n: 5, vol: 0.15, wet: 0.3, make: () => fart({ dur: 0.12 + Math.random() * 0.08, f0: 130 + Math.random() * 60, f1: 100 + Math.random() * 90, wander: 0.15, rough: 0.12, sputter: 0.15, wet: 0.4, body: 1.25 }) },
    squeaker: { n: 3, vol: 0.12, wet: 0.35, make: () => fart({ dur: 0.35 + Math.random() * 0.2, f0: 230 + Math.random() * 60, f1: 420 + Math.random() * 160, wander: 0.2, rough: 0.05, sputter: 0.1, wet: 0.2, body: 1.9 }) },
    ripper: { n: 3, vol: 0.24, wet: 0.45, make: () => fart({ dur: 1 + Math.random() * 0.35, f0: 74 + Math.random() * 16, f1: 42 + Math.random() * 12, wander: 0.3, rough: 0.24, sputter: 0.6, wet: 0.75, body: 0.85 }) },
    // ── Water ──
    plop: { n: 4, vol: 0.2, wet: 0.5, make() {
      const d = silence(0.5), lp = filter(), k = 0.85 + Math.random() * 0.35;
      add(d, synth(0.05, t => lp(rand(), 1500, 0.8).lo * Math.exp(-t * 90)), 0, 1.1);
      bubble(d, 0.025, 210 * k, 2.4, 0.16, 1);
      bubble(d, 0.17 + Math.random() * 0.03, 620 * k, 1.1, 0.07, 0.3);
      return bubble(d, 0.26 + Math.random() * 0.06, 880 * k, 0.9, 0.05, 0.18);
    } },
    drip: { n: 3, vol: 0.1, wet: 0.6, make: () => bubble(silence(0.12), 0, 700 + Math.random() * 500, 1.3, 0.09, 1) },
    glug: { n: 4, vol: 0.13, wet: 0.35, make: () => { const k = 0.8 + Math.random() * 0.5; return bubble(bubble(silence(0.24), 0, 150 * k, 1.5, 0.15, 1), 0.1, 240 * k, 1.2, 0.1, 0.5); } },
    splash: { n: 3, vol: 0.18, wet: 0.45, make() {
      const f = filter(), d = synth(0.7, t => f(rand(), 500 + 2600 * Math.exp(-t * 9), 0.7).band * Math.min(1, t / 0.006) * Math.exp(-t * 9) * 1.4);
      for (let i = 0; i < 7; i++) bubble(d, 0.04 + Math.random() * 0.42, 420 + Math.random() * 900, 1, 0.05 + Math.random() * 0.05, 0.12 + Math.random() * 0.2);
      return d;
    } },
    flush: { n: 1, vol: 0.2, wet: 0.4, make() {
      const f = filter(), g = filter();
      const d = synth(2.3, (t, p) => {
        const swirl = 1 + 0.35 * Math.sin(TAU * (4 * t + 2.2 * t * t));
        const env = Math.min(1, t / 0.12) * (p < 0.55 ? 1 : Math.pow(1 - (p - 0.55) / 0.45, 1.8));
        const hz = 500 + 1300 * Math.sin(Math.PI * Math.min(1, p * 1.25));
        return (f(rand(), hz * swirl, 0.9).band + g(rand(), 260, 0.6).band * 0.9) * env * (0.75 + 0.25 * swirl);
      });
      add(d, struck(420, 0.09, [[1, 1, 60], [2.7, 0.6, 80]]), 0, 0.8);
      for (let i = 0; i < 9; i++) bubble(d, 1.15 + i * 0.12 + Math.random() * 0.05, 120 + Math.random() * 130, 1.3, 0.13, 0.5 * (1 - i / 14));
      return d;
    } },
    // ── Muck ──
    splat: { n: 4, vol: 0.22, wet: 0.25, make() {
      const f = filter(), k = 0.8 + Math.random() * 0.5, flaps = 38 + Math.random() * 22;
      const d = synth(0.36, t => {
        const flap = t < 0.2 ? 0.55 + 0.45 * Math.sin(TAU * flaps * t) : 0.6;
        return f(rand(), (260 + 2700 * Math.exp(-t * 20)) * k, 0.55).lo * Math.min(1, t / 0.003) * Math.exp(-t * 13) * flap * 1.6;
      });
      let ph = 0;
      return add(d, synth(0.16, t => { ph += (60 + 150 * Math.exp(-t * 26)) / SR; return Math.tanh(2.6 * Math.sin(TAU * ph)) * Math.exp(-t * 20); }), 0, 0.7);
    } },
    squelch: { n: 4, vol: 0.17, wet: 0.2, make() {
      const f = filter(), k = 0.85 + Math.random() * 0.4;
      let g = 0;
      return synth(0.3, (t, p) => {
        if (Math.random() < 260 / SR) g = 1;
        g *= 0.997;
        const hz = (t < 0.1 ? 380 + 1100 * t / 0.1 : 1480 * Math.exp(-(t - 0.1) * 9)) * k;
        return f(rand() * (0.25 + g), hz, 0.16).band * Math.sin(Math.PI * Math.pow(p, 0.7));
      });
    } },
    boom: { n: 2, vol: 0.3, wet: 0.5, make() {
      const f = filter();
      let ph = 0;
      const d = synth(1.1, t => {
        ph += (30 + 95 * Math.exp(-t * 7)) / SR;
        return Math.tanh(3 * Math.sin(TAU * ph)) * Math.exp(-t * 4.5) * 0.9 + f(rand(), 120 + 2400 * Math.exp(-t * 7), 0.7).lo * Math.exp(-t * 4) * 1.2;
      });
      return add(d, SOUNDS.splat.make(), 0.05, 0.9);
    } },
    // ── Pops, hits and bounces ──
    pop: { n: 1, vol: 0.13, wet: 0.2, make() { let ph = 0; return synth(0.12, t => { ph += (360 + 950 * Math.min(1, t / 0.045)) / SR; return Math.sin(TAU * ph) * Math.min(1, t / 0.002) * Math.exp(-t * 34); }); } },
    tap: { n: 1, vol: 0.05, wet: 0.1, make: () => struck(780, 0.05, [[1, 1, 90], [2.4, 0.4, 140]]) },
    thud: { n: 2, vol: 0.18, wet: 0.2, make() { let ph = 0; const f = filter(); return synth(0.2, t => { ph += (64 + 130 * Math.exp(-t * 30)) / SR; return Math.tanh(2.6 * Math.sin(TAU * ph)) * Math.exp(-t * 19) * 0.8 + f(rand(), 500, 1).lo * Math.exp(-t * 60) * 0.7; }); } },
    boing: { n: 2, vol: 0.13, wet: 0.2, make() {
      let ph = 0; const f = filter(), base = 135 + Math.random() * 35;
      return synth(0.6, t => {
        const w = Math.sin(TAU * (9 * t + 9 * t * t)) * Math.exp(-t * 3.4);
        ph = (ph + base * (1.25 + 0.75 * w) / SR) % 1;
        const tri = 4 * Math.abs(ph - 0.5) - 1;
        return (f(tri, 700 + 900 * (w + 1), 0.3).band * 0.7 + tri * 0.6) * Math.min(1, t / 0.004) * Math.exp(-t * 5.5);
      });
    } },
    clack: { n: 3, vol: 0.14, wet: 0.2, make() {
      const k = 0.92 + Math.random() * 0.16, tick = [[1, 1, 95], [1.61, 0.8, 130], [2.43, 0.5, 180], [3.9, 0.3, 240]];
      return add(add(silence(0.12), struck(1850 * k, 0.07, tick), 0, 1), struck(1500 * k, 0.07, tick), 0.026, 0.55);
    } },
    thunk: { n: 3, vol: 0.2, wet: 0.2, make() {
      let ph = 0; const k = 0.92 + Math.random() * 0.16;
      const d = synth(0.18, t => { ph += (105 + 150 * Math.exp(-t * 55)) * k / SR; return Math.sin(TAU * ph) * Math.exp(-t * 30) + Math.sin(TAU * 510 * k * t) * Math.exp(-t * 60) * 0.4; });
      return add(d, hiss(0.02, 220, 1.4), 0);
    } },
    clang: { n: 2, vol: 0.12, wet: 0.45, make: () => add(struck(330 + Math.random() * 40, 0.5, [[1, 0.7, 11], [2.26, 1, 13], [3.61, 0.7, 17], [5.9, 0.5, 24], [8.7, 0.3, 34]]), hiss(0.015, 260, 1), 0) },
    clonk: { n: 2, vol: 0.14, wet: 0.2, make: () => struck(210 + Math.random() * 30, 0.16, [[1, 1, 34], [2.31, 0.8, 48], [3.7, 0.4, 70]]) },
    ratchet: { n: 2, vol: 0.09, wet: 0.2, make() {
      const d = silence(0.16);
      for (let i = 0; i < 4; i++) add(d, struck(1150 + i * 110, 0.03, [[1, 1, 150], [2.7, 0.7, 210]]), i * 0.024, 0.7 + i * 0.1);
      return add(d, struck(640, 0.08, [[1, 1, 60], [2.26, 0.6, 80]]), 0.096, 0.9);
    } },
    snap: { n: 2, vol: 0.16, wet: 0.2, make() { let ph = 0; return add(synth(0.1, t => { ph += (230 + 260 * Math.exp(-t * 80)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 44); }), hiss(0.03, 160, 1.6), 0.002); } },
    // ── Air ──
    whoosh: { n: 2, vol: 0.1, wet: 0.2, make() { const f = filter(); return synth(0.3, (t, p) => f(rand(), 320 + 1900 * Math.sin(Math.PI * p), 0.45).band * Math.pow(Math.sin(Math.PI * p), 1.6)); } },
    thoomp: { n: 3, vol: 0.12, wet: 0.2, make() { let ph = 0; const f = filter(); return synth(0.16, t => { ph += (130 + 420 * Math.exp(-t * 26)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 24) + f(rand(), 1300, 0.8).lo * Math.exp(-t * 40) * 0.8; }); } },
    plunge: { n: 2, vol: 0.2, wet: 0.35, make() {
      let ph = 0; const f = filter();
      const d = synth(0.34, t => f(rand(), 240 + 900 * t / 0.34, 0.35).band * Math.min(1, t / 0.12) * (t < 0.2 ? 0.5 : 0.5 * Math.exp(-(t - 0.2) * 30)));
      return add(d, synth(0.13, t => { ph += (85 + 420 * Math.min(1, t / 0.06)) / SR; return Math.sin(TAU * ph) * Math.min(1, t / 0.004) * Math.exp(-t * 24); }), 0.19, 1.5);
    } },
    spray: { n: 2, vol: 0.06, wet: 0.15, make() { let was = 0, w = 1; const f = filter(); return synth(0.55, (t, p) => { const n = rand(); w += (0.8 + Math.random() * 0.4 - w) * 0.004; const v = (n - was) * 0.22 + f(n, 4300, 0.6).band * 0.9; was = n; return v * w * Math.min(1, t / 0.02) * Math.min(1, (1 - p) * 5); }); } },
    // ── Paper and pen ──
    tear: { n: 3, vol: 0.12, wet: 0.1, make() {
      const f = filter(); let g = 0;
      return synth(0.24, (t, p) => { if (Math.random() < (90 + 420 * p) / SR) g = 0.5 + Math.random() * 0.5; g *= 0.996; return f(rand(), 2300 + 1900 * p, 0.7).band * (0.15 + g) * Math.min(1, t / 0.01) * Math.pow(1 - p, 0.4); });
    } },
    swish: { n: 2, vol: 0.06, wet: 0.1, make() { const f = filter(); return synth(0.13, (t, p) => f(rand(), 2100 + 1500 * p, 0.6).band * Math.sin(Math.PI * p)); } },
    pen: { n: 3, vol: 0.07, wet: 0.05, make() { const f = filter(), sq = filter(); return synth(0.22, (t, p) => { const x = rand(); return (f(x, 3000 + 900 * Math.sin(p * 9), 0.5).band + sq(x, 1150 + 260 * p, 0.05).band * 0.35) * Math.sin(Math.PI * Math.pow(p, 0.7)); }); } },
    // ── Eating ──
    crunch: { n: 4, vol: 0.13, wet: 0.1, make() {
      const f = filter(); let g = 0;
      return synth(0.2, t => { const bite = t < 0.08 ? t / 0.08 : (t - 0.08) / 0.12; if (Math.random() < 700 * (1 - bite) / SR) g = 0.6 + Math.random() * 0.4; g *= 0.988; return f(rand(), 1500, 0.5).band * g * (t < 0.08 ? 1 : 0.7); });
    } },
    gulp: { n: 3, vol: 0.18, wet: 0.2, make() { let ph = 0; const k = 0.9 + Math.random() * 0.25; return synth(0.2, (t, p) => { ph += (p < 0.45 ? 420 - 270 * p / 0.45 : 150 + 260 * (p - 0.45) / 0.55) * k / SR; return Math.sin(TAU * ph) * Math.sin(Math.PI * Math.pow(p, 0.55)); }); } },
    // ── Shiny ──
    ding: { n: 1, vol: 0.09, wet: 0.35, make: () => struck(note(84), 0.7, BELL) },
    sparkle: { n: 2, vol: 0.07, wet: 0.5, make() { const d = silence(0.6); [91, 95, 98, 103, 107].forEach((n, i) => add(d, struck(note(n + rnd(2)), 0.3, BELL), i * 0.045, 1 - i * 0.12)); return d; } },
    kaching: { n: 1, vol: 0.1, wet: 0.3, make: () => add(add(add(silence(0.8), hiss(0.09, 45, 1.2), 0), struck(1864, 0.6, BELL), 0.06, 0.9), struck(2489, 0.65, BELL), 0.13, 1) },
    power: { n: 1, vol: 0.12, wet: 0.35, make() { const d = silence(0.75); [60, 64, 67, 72, 76, 79].forEach((n, i) => add(d, kazoo(n, i === 5 ? 0.3 : 0.075), i * 0.06, 1)); return add(d, struck(note(91), 0.4, BELL), 0.32, 0.6); } },
    // ── Silly voices ──
    slideup: { n: 1, vol: 0.09, wet: 0.3, make() { let ph = 0; return synth(0.42, (t, p) => { ph += (420 + 1050 * p * p) * (1 + 0.02 * Math.sin(TAU * 7 * t)) / SR; return (Math.sin(TAU * ph) + 0.16 * Math.sin(TAU * 2 * ph) + rand() * 0.05) * Math.min(1, t / 0.02) * Math.min(1, (1 - p) * 8); }); } },
    slidedown: { n: 1, vol: 0.09, wet: 0.3, make() { let ph = 0; return synth(0.6, (t, p) => { ph += (1350 - 1000 * Math.pow(p, 0.8)) * (1 + 0.02 * Math.sin(TAU * 7 * t)) / SR; return (Math.sin(TAU * ph) + 0.16 * Math.sin(TAU * 2 * ph) + rand() * 0.05) * Math.min(1, t / 0.02) * Math.min(1, (1 - p) * 8); }); } },
    eek: { n: 3, vol: 0.08, wet: 0.3, make() { let ph = 0; const k = 0.9 + Math.random() * 0.4; return synth(0.17, (t, p) => { ph += (900 + 700 * Math.sin(Math.PI * p)) * k * (1 + 0.05 * Math.sin(TAU * 38 * t)) / SR; return (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * 2 * ph)) * Math.sin(Math.PI * Math.pow(p, 0.6)); }); } },
    squeak: { n: 3, vol: 0.06, wet: 0.2, make() { let ph = 0; const k = 0.9 + Math.random() * 0.3; return synth(0.1, (t, p) => { ph += (1000 + 620 * Math.sin(p * 4.2)) * k / SR; return (Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * 3 * ph)) * Math.sin(Math.PI * p); }); } },
    monkey: { n: 2, vol: 0.13, wet: 0.35, make() {
      const d = silence(0.95);
      const ooh = k => throat(0.13, p => (330 + 130 * Math.sin(Math.PI * p)) * k, () => [370, 820], 0.02);
      const ahh = k => throat(0.17, p => (560 + 190 * Math.sin(Math.PI * p)) * k, p => [780 + 120 * p, 1350], 0.06);
      add(d, ooh(1), 0); add(d, ooh(1.08), 0.17); add(d, ooh(1.16), 0.33);
      return add(add(d, ahh(1), 0.52, 1.2), ahh(1.12), 0.72, 1.2);
    } },
    woof: { n: 2, vol: 0.18, wet: 0.25, make: () => throat(0.2, p => 170 + 190 * Math.sin(Math.PI * Math.min(1, p * 1.4)), p => [420 + 420 * Math.sin(Math.PI * p), 1250], 0.16) },
    squawk: { n: 3, vol: 0.12, wet: 0.25, make: () => throat(0.26, p => (820 - 330 * p) * (1 + 0.12 * Math.sin(p * 60)), () => [1150, 2400], 0.14) },
    // ── Ups and downs ──
    nope: { n: 1, vol: 0.12, wet: 0.15, make: () => add(add(silence(0.3), parp(45, 0.09), 0), parp(41, 0.13), 0.12) },
    alarm: { n: 1, vol: 0.07, wet: 0.2, make() { let ph = 0; return synth(0.3, t => { ph = (ph + (t < 0.14 ? 880 : 660) / SR) % 1; return (ph < 0.5 ? 1 : -1) * 0.4 + Math.sin(TAU * ph) * 0.6; }); } },
    // ── Tunes ──
    start: { n: 1, vol: 0.13, wet: 0.35, make() {
      const d = silence(0.75);
      [[67, 0, 0.09], [71, 0.11, 0.09], [74, 0.22, 0.09], [79, 0.33, 0.26]].forEach(([n, at, dur]) => add(d, kazoo(n, dur), at));
      return add(add(d, parp(43, 0.1), 0, 0.8), parp(43, 0.24), 0.33, 0.9);
    } },
    win: { n: 1, vol: 0.16, wet: 0.45, make() {
      const d = silence(2.1);
      [[67, 0, 0.1], [67, 0.13, 0.1], [72, 0.26, 0.2], [71, 0.5, 0.1], [72, 0.63, 0.1], [76, 0.76, 0.2], [74, 1, 0.1], [76, 1.12, 0.1], [79, 1.25, 0.62]].forEach(([n, at, dur]) => add(d, kazoo(n, dur), at));
      [[72, 1.25, 0.62], [76, 1.25, 0.62]].forEach(([n, at, dur]) => add(d, kazoo(n, dur), at, 0.5));
      [[48, 0, 0.12], [43, 0.26, 0.16], [48, 0.5, 0.12], [43, 0.76, 0.16], [47, 1, 0.12], [36, 1.25, 0.5]].forEach(([n, at, dur]) => add(d, parp(n, dur), at, 0.85));
      return add(d, hiss(0.8, 5, 0.9), 1.25);
    } },
    lose: { n: 1, vol: 0.17, wet: 0.45, make() {
      const d = silence(2.3);
      [[58, 0, 0.26, 0], [57, 0.3, 0.26, 0], [56, 0.6, 0.26, 0], [55, 0.9, 0.95, 1]].forEach(([n, at, dur, w]) => add(d, trombone(n, dur, w), at));
      return add(d, fart({ dur: 0.36, f0: 96, f1: 58, wander: 0.2, rough: 0.2, sputter: 0.6, wet: 0.6 }), 1.88, 0.9);
    } },
    record: { n: 1, vol: 0.1, wet: 0.5, make() { const d = silence(1.1); [79, 83, 86, 91, 95, 98].forEach((n, i) => add(d, struck(note(n), 0.55, BELL), i * 0.07)); return d; } },
    // ── Loops (seamless: whole cycles fit the length exactly) ──
    ufo: { n: 1, vol: 0.05, wet: 0.3, make: () => synth(1, t => Math.sin(TAU * 560 * t - 9 * Math.cos(TAU * 7 * t)) * (0.8 + 0.2 * Math.sin(TAU * 7 * t))), loop: true },
    sludge: { n: 1, vol: 0.09, wet: 0.3, loop: true, make() {
      const d = silence(2), one = silence(2.4);
      for (let i = 0; i < 26; i++) bubble(one, i / 26 * 2 + Math.random() * 0.05, 90 + Math.random() * 190, 1.2, 0.1 + Math.random() * 0.1, 0.4 + Math.random() * 0.6);
      for (let i = 0; i < one.length; i++) d[i % d.length] += one[i];
      return d;
    } },
  };

  const OLD_MUTES = ['dungrun', 'turdsnake', 'stoolswap', 'fling', 'wrapup', 'turdle', 'turdinvaders', 'mahdung', 'stepinit', 'gastrap', 'sharts', 'backedup'];
  const MUTE_KEY = 'gi.games.muted';
  const sound = {
    ac: null, out: null, room: null, raw: {}, bank: {}, last: {}, loops: new Set(), napTimer: 0,
    // Each game used to have its own mute. If any of them was muted, stay quiet.
    muted: load(MUTE_KEY, null) == null ? OLD_MUTES.some(k => load('gi.' + k + '.muted', false)) : load(MUTE_KEY, false),
    // Web Audio only starts after a tap (iOS rule), so games call this from their taps. It also
    // wakes the audio up again after a phone call or a locked phone.
    init() {
      clearTimeout(this.napTimer);
      if (!this.ac) {
        try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
        const ac = this.ac, lim = ac.createDynamicsCompressor();
        lim.threshold.value = -12; lim.knee.value = 10; lim.ratio.value = 7; lim.attack.value = 0.003; lim.release.value = 0.16;
        this.out = ac.createGain();
        this.out.gain.value = this.muted ? 0 : 1;
        this.out.connect(lim); lim.connect(ac.destination);
        // The echo of a small tiled room
        const n = Math.floor(ac.sampleRate * 0.5), ir = ac.createBuffer(2, n, ac.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const d = ir.getChannelData(ch);
          let lp = 0;
          for (let i = 0; i < n; i++) { lp += (rand() - lp) * (0.75 - 0.5 * i / n); d[i] = lp * Math.pow(1 - i / n, 3.4) * (i < 420 ? i / 420 : 1); }
        }
        this.room = ac.createConvolver();
        this.room.buffer = ir;
        const back = ac.createGain();
        back.gain.value = 0.9;
        this.room.connect(back); back.connect(this.out);
      }
      if (this.ac.state !== 'running') { const p = this.ac.resume(); if (p && p.catch) p.catch(() => {}); }
    },
    // Works the sounds out ahead of time, one per breath, so nothing stutters mid-game
    prime(names) {
      const list = names.filter(n => SOUNDS[n] && !this.raw[n]);
      const next = () => { const n = list.shift(); if (!n) return; this.render(n); setTimeout(next, 12); };
      setTimeout(next, 60);
    },
    render(name) {
      const s = SOUNDS[name];
      if (!this.raw[name]) this.raw[name] = Array.from({ length: s.n }, () => level(s.make(), s.vol));
      return this.raw[name];
    },
    buffer(name) {
      if (!this.bank[name]) {
        this.bank[name] = this.render(name).map(d => {
          const b = this.ac.createBuffer(1, d.length, SR);
          b.getChannelData(0).set(d);
          return b;
        });
      }
      return pick(this.bank[name]);
    },
    // o: rate = speed and pitch, vol = 0 to 1 and up, delay in seconds, pan = -1 left to 1 right,
    // loose = how much the pitch varies each time
    play(name, o) {
      const s = SOUNDS[name];
      if (!s || this.muted || !this.ac) return;
      o = o || {};
      const ac = this.ac, at = ac.currentTime + (o.delay || 0);
      if (Math.abs(at - (this.last[name] || -1)) < 0.028) return;
      this.last[name] = at;
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = this.buffer(name);
      src.playbackRate.value = (o.rate || 1) * (1 + rand() * (o.loose == null ? 0.03 : o.loose));
      g.gain.value = o.vol == null ? 1 : o.vol;
      src.connect(g);
      let end = g;
      if (o.pan && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = clamp(o.pan, -1, 1); g.connect(end); }
      end.connect(this.out);
      if (s.wet) { const w = ac.createGain(); w.gain.value = s.wet; end.connect(w); w.connect(this.room); }
      src.start(at);
    },
    // Up the scale: step 0, 1, 2… Each one sounds a bit happier than the last.
    climb(name, step, o) {
      const notes = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
      this.play(name, Object.assign({ loose: 0 }, o, { rate: Math.pow(2, notes[Math.min(step, notes.length - 1)] / 12) }));
    },
    // Keeps going until you stop() it. set(rate, vol) changes it on the way.
    loop(name, vol) {
      const none = { stop() {}, set() {} };
      if (!this.ac) return none;
      const ac = this.ac, src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = this.buffer(name); src.loop = true;
      g.gain.value = 0; g.gain.setTargetAtTime(vol == null ? 1 : vol, ac.currentTime, 0.06);
      src.connect(g); g.connect(this.out);
      src.start();
      const h = {
        set(rate, v) { src.playbackRate.setTargetAtTime(rate, ac.currentTime, 0.05); if (v != null) g.gain.setTargetAtTime(v, ac.currentTime, 0.05); },
        stop: () => { if (!this.loops.delete(h)) return; g.gain.setTargetAtTime(0, ac.currentTime, 0.05); src.stop(ac.currentTime + 0.3); },
      };
      this.loops.add(h);
      return h;
    },
    hush() { [...this.loops].forEach(h => h.stop()); },
    setMuted(v) {
      this.muted = v;
      save(MUTE_KEY, v);
      if (this.out) this.out.gain.setTargetAtTime(v ? 0 : 1, this.ac.currentTime, 0.02);
    },
    // Game closed: let the last sound ring out, then let the phone power the audio down
    rest() {
      this.hush();
      clearTimeout(this.napTimer);
      this.napTimer = setTimeout(() => { if (this.ac && this.ac.state === 'running') this.ac.suspend().catch(() => {}); }, 1500);
    },
  };

  // ══ ART ══
  // Same style as the arcade tiles (icons/games): a 200 × 200 box, a thick brown outline, soft
  // top-to-bottom shading, a white shine and googly eyes.
  const OUT = '#3F230C', DARK = '#1A1208';
  const TONES = {
    poo: ['#B97038', '#6E3E1A'], gold: ['#FFE98A', '#E3A200'], por: ['#FFFFFF', '#C9D8E2'], corn: ['#FFDE5C', '#E8A100'],
    leaf: ['#7BD88F', '#2E7D4A'], red: ['#FF7A6B', '#C4302B'], sick: ['#C6D654', '#71851F'], gas: ['#D4F07A', '#7DB536'],
    blue: ['#8FD6FF', '#2F7FC0'], pink: ['#FF9CC8', '#C93A7C'], purple: ['#C7A5F0', '#6C43A8'], paper: ['#FFF8EC', '#E3D3B8'],
    roll: ['#FFFFFF', '#E3D6C2'], wood: ['#E2AE74', '#A8703A'], steel: ['#EEF4F8', '#9DB0BE'], cheese: ['#FFE27A', '#F2A92B'],
    ghost: ['#F2FAFF', '#A9C9DA'], copper: ['#F6B273', '#B8642A'], skin: ['#F9D0A8', '#E2A77C'],
  };
  const paths = new Map();
  const P = d => {
    if (typeof d !== 'string') return d;
    let p = paths.get(d);
    if (!p) {
      if (paths.size > 900) paths.clear(); // moving shapes make a new one every frame
      paths.set(d, p = new Path2D(d));
    }
    return p;
  };
  // Small pictures need a chunkier outline to read. at() sets this while it draws.
  let bold = 1;
  function shade(c, fill, y0, y1) {
    if (!Array.isArray(fill)) return fill;
    const g = c.createLinearGradient(0, y0, 0, y1);
    fill.forEach((k, i) => g.addColorStop(i / (fill.length - 1), k));
    return g;
  }
  // One outlined shape. fill can be a colour or [top, bottom] shaded from y0 to y1.
  function ink(c, d, fill, y0, y1, lw) {
    const p = P(d);
    if (fill) { c.fillStyle = shade(c, fill, y0, y1); c.fill(p); }
    if (lw !== 0) { c.strokeStyle = OUT; c.lineWidth = (lw || 7) * bold; c.lineJoin = c.lineCap = 'round'; c.stroke(p); }
  }
  function line(c, d, colour, w, alpha) {
    c.save();
    if (alpha != null) c.globalAlpha *= alpha;
    c.strokeStyle = colour; c.lineWidth = w; c.lineJoin = c.lineCap = 'round';
    c.stroke(P(d));
    c.restore();
  }
  function oval(c, x, y, rx, ry, fill, lw, rot) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (fill) { c.fillStyle = shade(c, fill, y - ry, y + ry); c.fill(); }
    if (lw) { c.strokeStyle = OUT; c.lineWidth = lw * bold; c.stroke(); }
  }
  function box(c, x, y, w, h, r, fill, lw) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = shade(c, fill, y, y + h); c.fill(); }
    if (lw) { c.strokeStyle = OUT; c.lineWidth = lw * bold; c.lineJoin = 'round'; c.stroke(); }
  }
  function shine(c, x, y, rx, ry, a, rot) {
    c.save(); c.globalAlpha *= a == null ? 0.35 : a; oval(c, x, y, rx, ry, '#fff', 0, rot || 0); c.restore();
  }
  // Lots of circles sharing one outline: clouds, broccoli, wool
  function puffs(c, list, fill, y0, y1, lw) {
    const w = (lw == null ? 7 : lw) * bold / 2; // 0 = no outline
    c.fillStyle = OUT;
    if (w) list.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r + w, 0, TAU); c.fill(); });
    c.fillStyle = shade(c, fill, y0, y1);
    list.forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r - w * 0.6, 0, TAU); c.fill(); });
  }
  // o.look = [x, y] where they're looking (-1 to 1), o.shut = 0 open to 1 closed,
  // o.lid = heavy eyelids 0 to 1, o.tilt = angry (+) or worried (-) eyelids, o.skin = eyelid colour
  function eyes(c, x, y, gap, rx, ry, o) {
    o = o || {};
    const lw = o.lw || 5, look = o.look || [0.15, 0.1], lid = Math.max(o.lid || 0, o.shut || 0);
    for (const s of o.one ? [0] : [-1, 1]) {
      const ex = x + s * gap / 2;
      if (o.happy || lid > 0.86) {
        c.beginPath();
        c.moveTo(ex - rx * 0.8, y + (o.happy ? ry * 0.3 : 0)); c.quadraticCurveTo(ex, y + (o.happy ? -ry * 0.85 : ry * 0.7), ex + rx * 0.8, y + (o.happy ? ry * 0.3 : 0));
        c.strokeStyle = DARK; c.lineWidth = lw * 1.3 * bold; c.lineCap = 'round'; c.stroke();
        continue;
      }
      oval(c, ex, y, rx, ry, '#fff', lw);
      if (o.dizzy) {
        c.beginPath();
        for (let a = 0; a < 11; a += 0.5) { const r = rx * 0.07 * a; c.lineTo(ex + Math.cos(a * s) * r, y + Math.sin(a * s) * r); }
        c.strokeStyle = DARK; c.lineWidth = lw * 0.6 * bold; c.stroke();
        continue;
      }
      const pr = rx * (o.pupil || 0.5), px = ex + look[0] * rx * 0.42, py = y + look[1] * ry * 0.42;
      oval(c, px, py, pr, pr, DARK);
      oval(c, px + pr * 0.35, py - pr * 0.4, pr * 0.34, pr * 0.34, '#fff');
      if (lid > 0.02 || o.tilt) {
        const f = Math.asin(clamp(2 * (lid || 0.24) - 1, -1, 1));
        c.save();
        c.translate(ex, y); c.rotate((o.tilt || 0) * -s);
        c.beginPath(); c.ellipse(0, 0, rx, ry, 0, Math.PI - f, TAU + f); c.closePath();
        c.fillStyle = o.skin || '#8A4F22'; c.fill();
        c.strokeStyle = OUT; c.lineWidth = lw * bold; c.lineJoin = 'round'; c.stroke();
        c.restore();
      }
    }
  }
  function mouth(c, x, y, w, h, kind) {
    const a = x - w / 2, b = x + w / 2;
    c.lineJoin = c.lineCap = 'round';
    c.beginPath();
    if (kind === 'grin' || kind === 'tongue' || kind === 'laugh') {
      const deep = kind === 'grin' ? 1.6 : 2.5;
      c.moveTo(a, y); c.quadraticCurveTo(x, y + h * 0.35, b, y); c.quadraticCurveTo(x, y + h * deep * 1.12, a, y); c.closePath();
      c.fillStyle = DARK; c.fill();
      if (kind !== 'grin') { c.save(); c.clip(); oval(c, x + w * 0.04, y + h * deep * 0.64, w * 0.24, h * 0.52, '#E4606A'); c.restore(); }
      c.beginPath(); c.moveTo(a, y); c.quadraticCurveTo(x, y + h * 0.35, b, y); c.quadraticCurveTo(x, y + h * deep * 1.12, a, y); c.closePath();
      c.strokeStyle = OUT; c.lineWidth = 5 * bold; c.stroke();
      c.beginPath();
      c.moveTo(a + w * 0.14, y + h * 0.3); c.quadraticCurveTo(x, y + h * 0.56, b - w * 0.14, y + h * 0.3); c.lineTo(b - w * 0.2, y + h * 0.6);
      c.quadraticCurveTo(x, y + h * 0.84, a + w * 0.2, y + h * 0.6); c.closePath();
      c.fillStyle = '#fff'; c.fill();
      return;
    }
    if (kind === 'o') { oval(c, x, y + h * 0.5, w * 0.24, h * 0.8, DARK, 5); return; }
    if (kind === 'grit') {
      box(c, a + w * 0.08, y - h * 0.1, w * 0.84, h * 0.95, h * 0.4, '#fff', 5);
      c.beginPath();
      for (let i = 1; i < 4; i++) { const gx = a + w * (0.08 + 0.21 * i); c.moveTo(gx, y - h * 0.05); c.lineTo(gx, y + h * 0.8); }
      c.moveTo(a + w * 0.12, y + h * 0.38); c.lineTo(b - w * 0.12, y + h * 0.38);
      c.strokeStyle = OUT; c.lineWidth = 2.5 * bold; c.stroke();
      return;
    }
    if (kind === 'sad') { c.moveTo(a + w * 0.12, y + h * 0.8); c.quadraticCurveTo(x, y - h * 0.4, b - w * 0.12, y + h * 0.8); }
    else if (kind === 'wobble') { c.moveTo(a + w * 0.08, y + h * 0.5); c.bezierCurveTo(a + w * 0.3, y - h * 0.3, a + w * 0.4, y + h * 1.1, x, y + h * 0.4); c.bezierCurveTo(b - w * 0.4, y - h * 0.3, b - w * 0.3, y + h * 1.1, b - w * 0.08, y + h * 0.4); }
    else if (kind === 'smirk') { c.moveTo(a + w * 0.2, y + h * 0.4); c.quadraticCurveTo(x + w * 0.1, y + h * 0.9, b - w * 0.05, y); }
    else if (kind === 'flat') { c.moveTo(a + w * 0.2, y + h * 0.4); c.lineTo(b - w * 0.2, y + h * 0.4); }
    else { c.moveTo(a + w * 0.08, y); c.quadraticCurveTo(x, y + h * 1.25, b - w * 0.08, y); }
    c.strokeStyle = DARK; c.lineWidth = 5.5 * bold; c.stroke();
  }
  // A whole face in one go. s = size (1 = the logo poo's face).
  const MOODS = {
    happy: { m: 'grin' }, smile: { m: 'smile' }, glee: { m: 'laugh', happy: true }, cheeky: { m: 'tongue' },
    sad: { m: 'sad', lid: 0.3, tilt: -0.32 }, scared: { m: 'wobble', big: 1.14, pupil: 0.3 }, wow: { m: 'o', big: 1.1, pupil: 0.42 },
    angry: { m: 'grit', lid: 0.34, tilt: 0.36 }, dizzy: { m: 'wobble', dizzy: true }, smug: { m: 'smirk', lid: 0.46 },
    sleepy: { m: 'flat', lid: 0.62 }, strain: { m: 'grit', shut: 1 },
  };
  function face(c, x, y, s, o) {
    o = o || {};
    const m = MOODS[o.mood || 'happy'], big = m.big || 1, gap = o.gap || 36;
    eyes(c, x, y, gap * s, 15 * s * big, 17 * s * big, {
      look: o.look, shut: Math.max(o.shut || 0, m.shut || 0), lid: m.lid, tilt: m.tilt, pupil: m.pupil,
      dizzy: m.dizzy, happy: m.happy, skin: o.skin, lw: 5 * Math.max(0.7, Math.min(1, s)),
    });
    if (o.mouth !== false) mouth(c, x, y + 33 * s, 46 * s, 14 * s, o.m || m.m);
  }
  // Blinks now and then. seed keeps a crowd from blinking together.
  const blink = (t, seed) => { const p = (t + (seed || 0) * 1.7) % 3.4; return p < 0.13 ? Math.sin(p / 0.13 * Math.PI) : 0; };

  const art = {
    ink, line, oval, box, shine, puffs, eyes, mouth, face, shade, blink,
    // o: tone, mood, look, shut, sway (tip leans), plain (no face)
    poo(c, o) {
      o = o || {};
      const tone = TONES[o.tone] || o.tone || TONES.poo, sw = o.sway || 0;
      [['M112 22 Q128 50 120 76 L116 92 L80 92 Q86 56 108 42 Q112 34 112 22 Z', 22, 92, 3], ['M58 118 Q52 84 82 80 L118 80 Q148 84 142 118 Z', 80, 118, 1.6],
        ['M40 152 Q30 112 66 112 L134 112 Q170 112 160 152 Z', 112, 152, 0.7], ['M30 186 Q14 144 56 142 L144 142 Q186 144 170 186 Z', 142, 186, 0]]
        .forEach(([d, y0, y1, k]) => { if (sw) { c.save(); c.translate(sw * k, 0); } ink(c, d, tone, y0, y1); if (sw) c.restore(); });
      shine(c, 80 + sw * 1.6, 90, 14, 4); shine(c, 58 + sw * 0.7, 122, 12, 4); shine(c, 52, 152, 16, 5);
      if (!o.plain) face(c, 100 + sw, 124, 1, Object.assign({ skin: tone[0] }, o));
    },
    // o.gape = how far the bowl opens (0 to 1). The bowl is its mouth.
    toilet(c, o) {
      o = o || {};
      const tone = TONES[o.tone] || TONES.por, g = o.gape == null ? 0.6 : o.gape;
      ink(c, 'M66 40 L134 40 Q142 40 142 50 L142 104 L58 104 L58 50 Q58 40 66 40 Z', tone, 40, 104);
      box(c, 52, 28, 96, 17, 8, tone, 7);
      if (!o.plain) face(c, 100, 74, 0.88, Object.assign({ mouth: false, skin: '#A9BECB', gap: 38, look: [0.25, -0.3] }, o));
      ink(c, 'M30 112 Q30 100 44 100 L156 100 Q170 100 170 112 Q170 150 132 160 L136 184 L64 184 L68 160 Q30 150 30 112 Z', tone, 100, 184);
      oval(c, 100, 112 + g * 5, 57, 5 + g * 12, DARK, 5);
      if (g > 0.25) {
        c.save();
        c.beginPath(); c.ellipse(100, 112 + g * 5, 54, 3 + g * 11, 0, 0, TAU); c.clip();
        oval(c, 100, 126 + g * 8, 34, 12, '#59B7DF');
        shine(c, 92, 122 + g * 8, 12, 2.5, 0.6);
        c.restore();
      }
      shine(c, 48, 130, 5, 12, 0.7, 0.35);
      shine(c, 74, 60, 4, 12, 0.7);
    },
    roll(c, o) {
      o = o || {};
      ink(c, 'M136 120 L136 180 Q126 190 116 181 Q106 172 97 181 Q88 190 78 181 Q68 172 58 180 L58 120 Z', TONES.paper, 120, 188);
      ink(c, 'M44 46 L44 130 Q44 156 100 156 Q156 156 156 130 L156 46 Z', TONES.roll, 46, 156);
      oval(c, 100, 46, 56, 20, '#fff', 7);
      oval(c, 100, 46, 18, 7, '#A0652F', 4);
      if (!o.plain) face(c, 100, 92, 1, Object.assign({ skin: '#E9DDCB' }, o));
      shine(c, 57, 100, 5, 22, 0.8);
    },
    // o.cup and o.rim change the rubber's colour
    plunger(c, o) {
      o = o || {};
      box(c, 90, 6, 20, 74, 10, TONES.wood, 7);
      shine(c, 96, 36, 2.5, 18, 0.5);
      ink(c, 'M44 146 Q40 62 100 60 Q160 62 156 146 Z', o.cup || TONES.red, 60, 146);
      box(c, 28, 138, 144, 28, 14, o.rim || ['#E0483F', '#9E211E'], 7);
      shine(c, 66, 92, 7, 16, 0.5, 0.5);
      if (!o.plain) face(c, 100, 98, 0.86, Object.assign({ skin: '#D9483F' }, o));
    },
    star(c, o) {
      o = o || {};
      ink(c, 'M100 18 Q106 18 109 25 L127 63 Q129 67 134 68 L174 74 Q188 77 178 88 L149 117 Q145 121 146 126 L153 167 Q154 182 141 176 L104 156 Q100 154 96 156 L59 176 Q46 182 47 167 L54 126 Q55 121 51 117 L22 88 Q12 77 26 74 L66 68 Q71 67 73 63 L91 25 Q94 18 100 18 Z', TONES[o.tone] || TONES.gold, 18, 176);
      shine(c, 78, 80, 14, 5, 0.65, -0.5);
      if (o.face) face(c, 100, 98, 0.8, o);
    },
    coin(c) {
      oval(c, 100, 104, 84, 84, '#B8790A', 7);
      oval(c, 100, 98, 84, 84, TONES.gold, 7);
      c.beginPath(); c.arc(100, 98, 64, 0, TAU); c.strokeStyle = 'rgba(160,96,0,0.55)'; c.lineWidth = 6; c.stroke();
      c.font = "104px 'Bebas Neue', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#9A5F00'; c.fillText('$', 100, 106);
      shine(c, 62, 58, 18, 7, 0.75, -0.7);
    },
    // o.flap = -1 to 1
    fly(c, o) {
      o = o || {};
      const f = o.flap || 0;
      for (const s of [-1, 1]) {
        c.save(); c.translate(100 + s * 14, 96); c.rotate(s * (-0.35 + f * 0.5));
        oval(c, s * 42, -8, 42, 21, 'rgba(214,238,255,0.92)', 6);
        line(c, s > 0 ? 'M14 -4 L66 -12' : 'M-14 -4 L-66 -12', '#8FB4CC', 3);
        c.restore();
      }
      ink(c, 'M100 84 Q134 90 130 132 Q124 170 100 176 Q76 170 70 132 Q66 90 100 84 Z', ['#6B7192', '#2C304A'], 84, 176);
      line(c, 'M76 126 Q100 136 124 126 M80 148 Q100 158 120 148', '#1E2136', 5, 0.7);
      oval(c, 100, 72, 32, 28, ['#7C83A6', '#3B4060'], 7);
      eyes(c, 100, 66, 34, 17, 18, Object.assign({ lw: 5 }, o));
      mouth(c, 100, 86, 20, 7, 'smile');
    },
    corn(c, o) {
      o = o || {};
      const cob = 'M100 20 C140 20 146 70 142 110 C138 150 124 170 100 170 C76 170 62 150 58 110 C54 70 60 20 100 20 Z';
      ink(c, cob, TONES.corn, 20, 170);
      c.save(); c.clip(P(cob));
      line(c, 'M82 20 Q77 95 82 170 M100 20 L100 170 M118 20 Q123 95 118 170 M56 46 Q100 56 144 46 M56 68 Q100 78 144 68 M54 140 Q100 150 146 140 M54 118 Q100 128 146 118', '#C98600', 3.5, 0.45);
      c.restore();
      c.strokeStyle = OUT; c.lineWidth = 7 * bold; c.stroke(P(cob));
      if (!o.plain) face(c, 100, 88, 1, Object.assign({ skin: '#F2B92A', gap: 40 }, o));
      shine(c, 76, 44, 5, 12, 0.6, 0.35);
      ink(c, 'M100 186 C70 176 44 150 40 104 C62 122 80 142 100 186 Z', TONES.leaf, 104, 186);
      ink(c, 'M100 186 C130 176 156 150 160 104 C138 122 120 142 100 186 Z', TONES.leaf, 104, 186);
      shine(c, 60, 140, 4, 14, 0.4, -0.35);
    },
    broccoli(c, o) {
      o = o || {};
      ink(c, 'M82 112 L78 172 Q100 188 122 172 L118 112 Z', ['#D8F0A6', '#8FC25A'], 112, 184);
      puffs(c, [[54, 98, 30], [146, 98, 30], [72, 62, 32], [128, 62, 32], [100, 44, 28], [100, 96, 38]], ['#7ED76E', '#2F8A3C'], 20, 132);
      [[58, 78], [92, 40], [132, 48], [150, 88], [44, 104]].forEach(([x, y]) => shine(c, x, y, 7, 4, 0.4, -0.5));
      if (!o.plain) face(c, 100, 92, 0.92, Object.assign({ skin: '#5DBB52' }, o));
    },
    beans(c, o) {
      o = o || {};
      ink(c, 'M46 58 L46 160 Q46 184 100 184 Q154 184 154 160 L154 58 Z', TONES.steel, 58, 184);
      ink(c, 'M46 80 L46 146 Q48 168 100 168 Q152 168 154 146 L154 80 Q152 100 100 100 Q48 100 46 80 Z', ['#43B7C7', '#1F7384'], 80, 168, 5);
      oval(c, 100, 58, 54, 19, '#EEF4F8', 7);
      oval(c, 100, 60, 43, 13, '#B4461F', 4);
      [[78, 58, 0.4], [98, 63, -0.3], [118, 57, 0.6], [94, 53, 0], [112, 65, 0.2]].forEach(([x, y, r]) => { oval(c, x, y, 10, 6, ['#F2935A', '#C85F2C'], 3, r); });
      if (o.plain) { oval(c, 102, 132, 34, 22, ['#FFF8EC', '#EAD9BB'], 5); [[88, 134, -0.5], [104, 126, 0.3], [115, 138, -0.2]].forEach(([x, y, r]) => oval(c, x, y, 10, 6.5, ['#F2935A', '#C85F2C'], 3.5, r)); }
      else face(c, 100, 124, 0.86, Object.assign({ skin: '#36A0B0' }, o));
      shine(c, 58, 128, 4, 20, 0.6);
    },
    taco(c, o) {
      o = o || {};
      ink(c, 'M30 140 Q26 62 108 42 Q178 56 184 134 Z', ['#D98F2C', '#A9651A'], 42, 140);
      puffs(c, [[38, 104, 15], [52, 80, 16], [74, 62, 16], [100, 52, 17], [126, 54, 16], [150, 70, 16], [166, 94, 15]], ['#A6E66B', '#4FA83A'], 36, 110, 6);
      [[66, 76, '#E5484D'], [114, 62, '#E5484D'], [150, 88, '#E5484D']].forEach(([x, y, k]) => oval(c, x, y, 9, 8, k, 4));
      ink(c, 'M16 148 Q18 80 98 66 Q166 76 174 142 Q176 158 160 158 L32 162 Q16 162 16 148 Z', ['#FFDB7D', '#E99A2C'], 66, 162);
      [[40, 138], [62, 104], [136, 104], [152, 134], [88, 150], [122, 146]].forEach(([x, y]) => oval(c, x, y, 3.4, 3, '#C9781C'));
      if (!o.plain) face(c, 97, 112, 0.86, Object.assign({ skin: '#F5BE58' }, o));
      shine(c, 52, 98, 14, 4, 0.55, -0.7);
    },
    pizza(c, o) {
      o = o || {};
      ink(c, 'M34 58 Q100 28 166 58 L138 116 Q136 134 128 134 L108 180 Q100 192 92 180 L74 142 Q66 146 64 130 Z', TONES.cheese, 40, 186);
      [[72, 82, 14], [132, 80, 13], [100, 158, 10]].forEach(([x, y, r]) => { oval(c, x, y, r, r, ['#F06A4E', '#B22F24'], 4); shine(c, x - r * 0.3, y - r * 0.4, r * 0.3, r * 0.16, 0.6); });
      ink(c, 'M20 56 Q18 34 44 28 Q100 10 156 28 Q182 34 180 56 Q180 70 164 66 Q100 44 36 66 Q20 70 20 56 Z', ['#F0B468', '#B66A2C'], 16, 68);
      shine(c, 62, 34, 20, 4, 0.5, -0.2);
      if (!o.plain) face(c, 100, 104, 0.8, Object.assign({ skin: '#F6C043' }, o));
    },
    chilli(c, o) {
      o = o || {};
      ink(c, 'M122 44 Q166 48 164 98 Q158 162 66 184 Q42 188 38 176 Q36 166 54 160 Q92 144 90 92 Q88 46 122 44 Z', TONES.red, 44, 186);
      ink(c, 'M92 62 Q98 36 128 36 Q160 38 164 70 Q148 56 128 66 Q108 54 92 62 Z', TONES.leaf, 36, 70);
      line(c, 'M128 38 Q124 20 142 12', OUT, 19 * Math.min(1.2, bold)); line(c, 'M128 38 Q124 20 142 12', '#4FAE66', 8);
      if (!o.plain) face(c, 124, 96, 0.74, Object.assign({ skin: '#E8544A' }, o));
      shine(c, 106, 150, 14, 4, 0.5, -0.55);
    },
    coffee(c, o) {
      o = o || {};
      c.beginPath(); c.ellipse(150, 112, 26, 28, 0, 0, TAU); c.strokeStyle = OUT; c.lineWidth = 22 + 4 * (bold - 1); c.stroke(); c.strokeStyle = '#EDE3D2'; c.lineWidth = 10; c.stroke();
      ink(c, 'M40 74 L46 158 Q48 178 70 178 L122 178 Q144 178 146 158 L152 74 Z', TONES.roll, 74, 178);
      oval(c, 96, 74, 56, 17, '#fff', 7); oval(c, 96, 76, 45, 11, '#5A3114', 4); shine(c, 82, 73, 14, 3, 0.4);
      line(c, 'M74 50 Q62 38 74 26 Q84 16 76 6 M104 50 Q92 38 104 26 Q114 16 106 6', '#fff', 7, 0.55);
      if (o.plain) { oval(c, 98, 134, 16, 23, ['#A8632F', '#6B3A17'], 6, 0.5); line(c, 'M107 116 Q92 128 100 136 Q106 144 89 152', '#3F1F0B', 5); }
      else face(c, 96, 116, 0.92, Object.assign({ skin: '#E9DDCB' }, o));
      shine(c, 56, 126, 4, 20, 0.8, -0.06);
    },
    curry(c, o) {
      o = o || {};
      line(c, 'M66 40 Q56 28 66 16 M136 44 Q126 32 136 20', '#fff', 7, 0.5);
      ink(c, 'M56 98 Q58 48 100 44 Q146 48 146 98 Z', ['#FFFFFF', '#E6DCC6'], 44, 98);
      [[82, 66], [104, 58], [124, 72], [96, 78], [72, 84], [114, 88]].forEach(([x, y], i) => oval(c, x, y, 7, 3.4, '#D8CBB0', 0, i));
      ink(c, 'M20 96 Q60 78 96 90 Q136 76 180 96 Q150 118 100 118 Q50 118 20 96 Z', ['#F7A233', '#CF6512'], 80, 118, 6);
      oval(c, 58, 98, 11, 8, '#E5484D', 4); oval(c, 142, 98, 11, 7, '#7BD88F', 4);
      ink(c, 'M18 98 Q100 126 182 98 Q178 160 128 176 L72 176 Q22 160 18 98 Z', ['#59AEE0', '#2B6CA3'], 98, 176);
      if (!o.plain) face(c, 100, 132, 0.8, Object.assign({ skin: '#4C9BCB' }, o));
      shine(c, 42, 134, 5, 16, 0.6, -0.4);
    },
    // A fart cloud with a face
    gas(c, o) {
      o = o || {};
      puffs(c, [[100, 46, 34], [148, 72, 33], [146, 122, 32], [102, 148, 34], [54, 126, 32], [50, 74, 33], [100, 98, 46]], TONES[o.tone] || TONES.gas, 16, 180);
      shine(c, 78, 40, 18, 7, 0.6, -0.4);
      if (!o.plain) face(c, 100, 88, 1.02, Object.assign({ skin: '#A9D155' }, o));
    },
    flower(c, o) {
      o = o || {};
      for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - TAU / 4; oval(c, 100 + Math.cos(a) * 46, 100 + Math.sin(a) * 46, 38, 38, o.petal || '#fff', 7); }
      for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - TAU / 4; oval(c, 100 + Math.cos(a) * 40, 100 + Math.sin(a) * 40, 32, 32, o.petal || '#fff'); }
      oval(c, 100, 100, 28, 28, o.mid || TONES.gold, 7);
    },
    // A white glove, pointing up. The fingertip is at 95, 16.
    hand(c) {
      box(c, 72, 156, 72, 32, 9, TONES.red, 7); line(c, 'M78 170 L138 170', '#fff', 5, 0.5);
      ink(c, 'M78 104 L78 34 Q78 16 95 16 Q112 16 112 34 L112 82 Q122 74 132 82 Q146 78 150 90 Q160 96 158 112 L156 134 Q152 164 122 164 L94 164 Q74 162 62 142 L42 116 Q34 102 46 96 Q56 92 66 102 Z', ['#FFFFFF', '#D3DEE8'], 16, 164, 8);
      line(c, 'M112 84 L112 108 M133 84 L132 108', OUT, 6); shine(c, 88, 40, 4, 12, 0.9);
    },
    // A picture in a rounded frame, for instructions and level lists. paint(c) fills the inside; gap = space around it.
    frame(c, paint, gap) {
      const k = gap == null ? 16 : gap, w = 200 - k * 2;
      c.save(); box(c, k, k, w, w, 20, null, 0); c.clip(); paint(c); c.restore();
      box(c, k, k, w, w, 20, null, 8);
    },
    lock(c) {
      line(c, 'M64 96 L64 66 Q64 28 100 28 Q136 28 136 66 L136 96', OUT, 34); line(c, 'M64 96 L64 66 Q64 28 100 28 Q136 28 136 66 L136 96', '#C9D8E2', 19);
      box(c, 34, 88, 132, 98, 22, TONES.gold, 8);
      oval(c, 100, 126, 15, 15, DARK); box(c, 93, 130, 14, 32, 6, DARK);
      shine(c, 58, 106, 14, 5, 0.7, -0.3);
    },
    bubble(c) {
      oval(c, 100, 100, 82, 82, 'rgba(170,225,255,0.28)');
      c.beginPath(); c.arc(100, 100, 82, 0, TAU); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 9; c.stroke();
      shine(c, 68, 62, 20, 11, 0.95, -0.7); shine(c, 134, 138, 9, 6, 0.6, -0.7);
    },
  };

  // Draws a picture from a 200 box onto a canvas, centred on x, y and size wide.
  // o: rot, sx and sy (squash), bold (thicker outline), foot (y is the ground it stands on), alpha
  function at(c, x, y, size, draw, o) {
    o = o || {};
    c.save();
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    c.scale(size / 200 * (o.sx || 1), size / 200 * (o.sy || 1));
    c.translate(-100, o.foot ? -186 : -100);
    const was = bold;
    bold = o.bold || 1;
    draw(c);
    bold = was;
    c.restore();
  }
  // Same, drawn once and kept as a little canvas to stamp quickly every frame. px = real pixels.
  function spr(px, draw, o) {
    const k = document.createElement('canvas');
    k.width = k.height = Math.max(2, Math.ceil(px));
    at(k.getContext('2d'), k.width / 2, k.height / 2, k.width, draw, o);
    return k;
  }
  // Draws a picture already made at screen size, on whole pixels. Landing a big one between pixels
  // makes the phone blend every single one of them, which costs several times as much.
  function blit(c, img, x, y) {
    const m = c.getTransform();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(img, Math.round(m.a * x + m.e), Math.round(m.d * y + m.f));
    c.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  }
  // Stamps a spr centred on x, y
  function stamp(c, s, x, y, size, o) {
    if (!o) { c.drawImage(s, x - size / 2, y - size / 2, size, size); return; }
    c.save();
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    if (o.sx || o.sy) c.scale(o.sx || 1, o.sy || 1);
    c.drawImage(s, -size / 2, o.foot ? -size * 0.93 : -size / 2, size, size);
    c.restore();
  }
  // A picture as a data: address, drawn once and kept. draw = a name from art, or a function (give it a key).
  const pics = new Map();
  function src(draw, size, o, key) {
    const id = (typeof draw === 'string' ? draw : key || draw.name) + size + JSON.stringify(o || 0);
    let url = pics.get(id);
    if (!url) {
      const fn = typeof draw === 'string' ? c => art[draw](c, o) : c => draw(c, o);
      url = spr(size * Math.min(3, Math.max(2, window.devicePixelRatio || 1)), fn, { bold: size < 40 ? 1.35 : 1 }).toDataURL();
      pics.set(id, url);
    }
    return url;
  }
  // The same as an <img> tag, for buttons, labels and screens
  const pic = (draw, size, o, key) => `<img class="gik-i" src="${src(draw, size, o, key)}" width="${size}" height="${size}" alt="">`;
  // Chunky outlined lettering
  function words(c, text, x, y, size, fill, o) {
    o = o || {};
    c.font = `${size}px 'Bebas Neue', sans-serif`;
    c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = o.line || OUT; c.lineWidth = o.lw || size * 0.24;
    c.strokeText(text, x, y); c.fillStyle = fill || '#F5C842'; c.fillText(text, x, y);
  }
  // Shiny bathroom tiles, one shade or two, for walls and floors
  function tiles(c, w, h, size, a, b, grout) {
    c.fillStyle = grout; c.fillRect(0, 0, w, h);
    const g = Math.max(1, size * 0.05), n = size - g;
    for (let y = 0, r = 0; y < h; y += size, r++) for (let x = 0, k = 0; x < w; x += size, k++) {
      c.fillStyle = (r + k) % 2 ? a : b; c.fillRect(x, y, n, n);
      c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x, y, n, n * 0.1); c.fillRect(x, y, n * 0.1, n);
      c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(x, y + n * 0.92, n, n * 0.08); c.fillRect(x + n * 0.92, y, n * 0.08, n);
    }
  }
  function vignette(c, w, h, a) {
    const g = c.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.hypot(w, h) * 0.6);
    g.addColorStop(0, 'rgba(10,5,0,0)'); g.addColorStop(1, `rgba(10,5,0,${a})`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }

  // ══ EFFECTS ══
  // One per game: K.fx(unit), where unit is a rough "one tile" in whatever the game measures in.
  // Calm (reduced motion) keeps the words and drops the flying bits and the shaking.
  const PARTY = ['#F5C842', '#E07B00', '#4CAF6E', '#FF7AA8', '#59AEE0', '#F5EAD6'];
  function makeFx(unit) {
    let bits = [], shake = 0, stop = 0;
    const fx = {
      unit: unit || 20,
      get busy() { return bits.length > 0 || shake > 0.05 || stop > 0; },
      clear() { bits = []; shake = stop = 0; },
      // kind: blob, drop, puff, star, conf, spark, bubble, bit, or pic (o.img = a spr). All numbers are in units.
      burst(kind, x, y, n, o) {
        if (still) return;
        o = o || {};
        const u = fx.unit, sp = o.speed == null ? 6 : o.speed, arc = o.arc == null ? TAU : o.arc, dir = o.dir == null ? -TAU / 4 : o.dir;
        if (bits.length > 260) n = Math.ceil(n / 3);
        for (let i = 0; i < n; i++) {
          const a = dir + (Math.random() - 0.5) * arc, v = sp * u * (0.35 + Math.random() * 0.65), life = (o.life || 0.7) * (0.65 + Math.random() * 0.5);
          bits.push({
            kind, x: x + rand() * (o.spread || 0) * u, y: y + rand() * (o.spread || 0) * u,
            vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0) * u, g: (o.grav == null ? 16 : o.grav) * u, drag: o.drag || 0,
            r: (o.size || 0.2) * u * (0.6 + Math.random() * 0.8), life, max: life, col: o.cols ? pick(o.cols) : o.col || '#8A4F22',
            rot: Math.random() * TAU, spin: rand() * (o.spin == null ? 9 : o.spin), ph: Math.random() * TAU, line: o.line !== false, img: o.img,
          });
        }
      },
      ring(x, y, r, col, life) { if (!still) bits.push({ kind: 'ring', x, y, vx: 0, vy: 0, g: 0, drag: 0, r: r * fx.unit, life: life || 0.4, max: life || 0.4, col: col || '#fff', rot: 0, spin: 0 }); },
      // Words that pop up and float away
      say(text, x, y, o) {
        o = o || {};
        const life = o.life || 0.95;
        bits.push({ kind: 'say', text: String(text), x, y, vx: 0, vy: still ? 0 : -(o.rise == null ? 1.3 : o.rise) * fx.unit, g: 0, drag: 0, r: (o.size || 0.9) * fx.unit, life, max: life, col: o.col || '#F5C842', rot: o.rot || 0, spin: 0 });
      },
      kick(px) { if (!still) shake = Math.max(shake, px); },
      freeze(s) { if (!still) stop = Math.max(stop, s); },
      // Moves everything on. Returns how much time the game itself should use (none during a freeze).
      step(dt) {
        dt = Math.max(0, dt); // the first frame can be stamped a hair before the loop was started
        if (shake > 0) shake = shake < 0.1 ? 0 : shake * Math.pow(0.0009, dt);
        for (const b of bits) {
          b.life -= dt;
          b.vy += b.g * dt;
          if (b.drag) { const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; }
          b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt;
        }
        bits = bits.filter(b => b.life > 0);
        if (stop > 0) { stop -= dt; return 0; }
        return dt;
      },
      // Call inside save()/restore() before drawing the world
      shove(c) { if (shake) c.translate(rand() * shake, rand() * shake); },
      draw(c) {
        for (const b of bits) {
          const p = Math.max(0, 1 - b.life / b.max), fade = Math.min(1, b.life / b.max * 3), r = b.r;
          c.save();
          c.globalAlpha *= fade;
          c.translate(b.x, b.y);
          c.lineJoin = c.lineCap = 'round';
          c.strokeStyle = OUT; c.fillStyle = b.col; c.lineWidth = r * 0.36;
          if (b.kind === 'say') {
            // Pops in, then shrinks away: fading would show the outlines through each other
            const k = still ? 1 : p < 0.16 ? ease.back(p / 0.16) : Math.min(1, b.life / 0.14);
            c.globalAlpha /= fade || 1;
            if (b.rot) c.rotate(b.rot);
            c.scale(k, k);
            words(c, b.text, 0, 0, r, b.col);
          } else if (b.kind === 'blob' || b.kind === 'drop') {
            const v = Math.hypot(b.vx, b.vy), long = 1 + Math.min(b.kind === 'drop' ? 1.3 : 0.6, v / (fx.unit * 14));
            c.rotate(Math.atan2(b.vy, b.vx)); c.scale(long, 1 / Math.sqrt(long));
            c.beginPath(); c.arc(0, 0, r, 0, TAU); if (b.line) c.stroke(); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(-r * 0.2, -r * 0.35, r * 0.25, 0, TAU); c.fill();
          } else if (b.kind === 'puff') {
            // Solid little clouds: they swell up, then shrink away to nothing
            const k = r * (p < 0.5 ? 0.7 + 0.8 * ease.out(p * 2) : 1.5 * (1 - ease.in(p * 2 - 1)));
            c.globalAlpha /= fade || 1; c.rotate(b.rot);
            c.beginPath(); c.arc(0, 0, k, 0, TAU); c.moveTo(k * 1.46, k * 0.2); c.arc(k * 0.8, k * 0.2, k * 0.66, 0, TAU); c.moveTo(-k * 0.1, k * 0.3); c.arc(-k * 0.7, k * 0.3, k * 0.6, 0, TAU);
            if (b.line) { c.lineWidth = Math.min(k * 0.26, fx.unit * 0.16); c.stroke(); }
            c.fill();
          } else if (b.kind === 'star') {
            c.rotate(b.rot);
            c.beginPath();
            for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, k = i % 2 ? r * 0.48 : r; c.lineTo(Math.sin(a) * k, -Math.cos(a) * k); }
            c.closePath(); if (b.line) c.stroke(); c.fill();
          } else if (b.kind === 'conf') {
            c.rotate(b.rot); c.scale(1, Math.cos(b.ph + p * 14));
            c.fillRect(-r, -r * 0.6, r * 2, r * 1.2);
          } else if (b.kind === 'spark') {
            const v = Math.hypot(b.vx, b.vy) || 1;
            c.strokeStyle = b.col; c.lineWidth = r * 0.5;
            c.beginPath(); c.moveTo(0, 0); c.lineTo(-b.vx / v * r * 3 * fade, -b.vy / v * r * 3 * fade); c.stroke();
          } else if (b.kind === 'bubble') {
            c.translate(Math.sin(b.ph + p * 9) * r * 0.7, 0);
            c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = Math.max(1, r * 0.18); c.fillStyle = 'rgba(180,230,255,0.35)';
            c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
            c.fillStyle = '#fff'; c.beginPath(); c.arc(-r * 0.35, -r * 0.35, r * 0.2, 0, TAU); c.fill();
          } else if (b.kind === 'pic') {
            c.rotate(b.rot); c.drawImage(b.img, -r, -r, r * 2, r * 2);
          } else if (b.kind === 'bit') {
            c.rotate(b.rot);
            c.beginPath(); c.rect(-r * 0.7, -r * 0.6, r * 1.4, r * 1.2); if (b.line) c.stroke(); c.fill();
          } else if (b.kind === 'ring') {
            c.strokeStyle = b.col; c.lineWidth = Math.min(r * 0.14, fx.unit * 0.24) * (1 - p);
            c.beginPath(); c.arc(0, 0, r * ease.out(p), 0, TAU); c.stroke();
          }
          c.restore();
        }
      },
    };
    return fx;
  }

  // ══ SCREENS ══
  // Test builds only: add ?alllevels to the address to open every level
  const ALL_LEVELS = /\.pages\.dev$|^localhost$|^127\./.test(location.hostname) && /[?&]alllevels\b/.test(location.search);

  const CSS = `
  .gik-i { display: inline-block; vertical-align: middle; pointer-events: none; -webkit-user-drag: none; }
  .gik-stars { display: inline-flex; gap: 1px; vertical-align: middle; }
  .gik-stars svg { display: block; overflow: visible; }
  .gik-stars .off { opacity: 0.28; filter: grayscale(1); }
  .gik-big { gap: 4px; margin: 2px 0 12px; }
  .gik-big svg:nth-child(2) { transform: translateY(-9px); }
  .gik-big .on { animation: gikStar 0.55s cubic-bezier(.2,1.5,.4,1) backwards; }
  @keyframes gikStar { from { transform: translateY(30px) scale(0) rotate(-140deg); } }
  .gik-hero { display: block; margin: 0 auto; pointer-events: none; flex-shrink: 0; }
  .gik-party { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 4; pointer-events: none; }
  .gik-in > * { animation: gikIn 0.38s cubic-bezier(.2,1.25,.4,1) backwards; }
  .gik-in > :nth-child(2) { animation-delay: 0.05s; } .gik-in > :nth-child(3) { animation-delay: 0.09s; }
  .gik-in > :nth-child(4) { animation-delay: 0.13s; } .gik-in > :nth-child(5) { animation-delay: 0.17s; }
  .gik-in > :nth-child(n+6) { animation-delay: 0.21s; }
  @keyframes gikIn { from { opacity: 0; transform: translateY(18px) scale(0.96); } }
  .gik-idle { animation: gikIdle 2.6s ease-in-out infinite; transform-origin: 50% 92%; }
  @keyframes gikIdle { 0%,100% { transform: scale(1,1) rotate(-2.5deg); } 25% { transform: scale(1.04,0.95); } 50% { transform: scale(1,1) rotate(2.5deg); } 75% { transform: scale(0.97,1.04); } }
  .game-root button { transition: transform 0.09s ease-out, box-shadow 0.09s ease-out; }
  .game-root button:not(:disabled):active { transform: scale(0.96); }
  .gik-chunk { box-shadow: 0 4px 0 #A87808, 0 8px 16px rgba(0,0,0,0.3); }
  .gik-chunk:not(:disabled):active { transform: translateY(3px) !important; box-shadow: 0 1px 0 #A87808; }
  .gik-num { -webkit-text-stroke: 5px ${OUT}; paint-order: stroke fill; filter: drop-shadow(0 2px 0 rgba(0,0,0,0.35)); }
  .gik-chip { box-shadow: 0 3px 0 #A87808; }
  .gik-title { -webkit-text-stroke: 7px ${OUT}; paint-order: stroke fill; letter-spacing: 2px; filter: drop-shadow(0 4px 0 rgba(0,0,0,0.35)); }
  /* Score bar labels stay on one line, however small the phone */
  .game-root [class$="-hud"] [class$="-lbl"] { white-space: nowrap; letter-spacing: 1px; }
  @media (max-width: 359px) { .game-root [class$="-hud"] [class$="-lbl"] { font-size: 8px; letter-spacing: 0.2px; } }
  /* Short phones: a smaller heading, so the instructions get a look in */
  @media (max-height: 640px) {
    .game-root .gik-title { font-size: 56px; }
    .game-root .gik-idle { width: 80px; height: 80px; }
  }
  /* The title screen of a game with levels: how to play, then one Play button */
  .gik-top { position: relative; flex-shrink: 0; line-height: 1; }
  .gik-name { font-family: 'Bebas Neue', sans-serif; font-size: min(64px, 15.9vw); line-height: 0.95; color: var(--gold, #f5c842); margin-top: 6px; }
  .gik-tag { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; opacity: 0.85; margin: 8px 0 14px; }
  .gik-box { width: 100%; background: var(--surface, #231a0a); border: 1px solid rgba(224,123,0,0.25); border-radius: 20px; padding: 12px 14px; text-align: left; margin-bottom: 10px; }
  .gik-lbl { font-family: 'DM Mono', monospace; font-size: 9px; letter-spacing: 1.5px; color: var(--muted, #a08060); text-transform: uppercase; }
  .gik-how { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 6px 0 0; text-align: center; }
  .gik-how img { width: 100%; max-width: 84px; height: auto; margin-bottom: 3px; }
  .gik-how b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 18px; font-weight: 400; letter-spacing: 1px; line-height: 1.1; }
  .gik-how span { display: block; font-family: 'DM Mono', monospace; font-size: 10px; line-height: 1.3; text-wrap: balance; color: var(--muted, #a08060); }
  .gik-line { font-size: 14px; line-height: 1.4; text-align: center; margin: 9px 0 0; }
  .gik-line span { display: inline-block; text-wrap: balance; }
  .gik-lv { border: 1.5px solid rgba(245,200,66,0.45); }
  .gik-lv-now { display: flex; align-items: center; gap: 12px; min-height: 72px; }
  .gik-lv-now > img { flex-shrink: 0; }
  .gik-lv-t { flex: 1; min-width: 0; }
  .gik-lv-t .gik-lbl { display: flex; justify-content: space-between; }
  .gik-lv-t .gik-lbl span { color: var(--green, #4caf6e); }
  .gik-lv-t b { display: block; font-family: 'Bebas Neue', sans-serif; font-size: 27px; font-weight: 400; letter-spacing: 1px; line-height: 1.05; margin: 3px 0 2px; }
  .gik-lv-t p { font-family: 'DM Mono', monospace; font-size: 11px; line-height: 1.35; color: var(--muted, #a08060); margin: 0; }
  .gik-lv-go { width: 100%; border: none; border-radius: 12px; background: var(--gold, #f5c842); color: #1a1208; font-family: 'Bebas Neue', sans-serif;
    font-size: 24px; letter-spacing: 3px; line-height: 1.15; padding: 11px 14px; margin: 10px 0 0; cursor: pointer; }
  .gik-lv-go.shut { background: transparent; color: var(--muted, #a08060); box-shadow: inset 0 0 0 1.5px rgba(224,123,0,0.35); letter-spacing: 2px; }
  .gik-lv-go.shut img { margin: -4px 5px 0 0; }
  .gik-lv-row { display: flex; justify-content: center; gap: 7px; margin: 16px 0 0; }
  .gik-lv-n { flex: 1 1 0; min-width: 0; max-width: 58px; height: 50px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 0; cursor: pointer;
    border: 1.5px solid rgba(245,200,66,0.45); border-radius: 12px; background: #3a2a12; color: var(--gold, #f5c842); font-family: 'Bebas Neue', sans-serif; font-size: 24px; line-height: 1; }
  .gik-lv-n.shut { background: transparent; border-color: rgba(224,123,0,0.25); color: var(--muted, #a08060); font-size: 19px; }
  .gik-lv-n.on { border-color: var(--gold, #f5c842); box-shadow: 0 0 0 1.5px var(--gold, #f5c842); }
  .gik-lv-n .gik-stars { gap: 0; }
  .gik-lv-n small { font-size: 13px; letter-spacing: 0.5px; color: var(--green, #4caf6e); }
  .gik-lv-next { font-family: 'DM Mono', monospace; font-size: 11px; line-height: 1.35; color: var(--muted, #a08060); text-align: center; margin: 10px 0 0; }
  .gik-lv-next b { font-weight: 500; color: var(--cream, #f5ead6); }
  /* All of it on one screen, or at least the Play button, however short the phone */
  @media (max-height: 800px) {
    .gik-top .gik-idle { width: 76px; height: 76px; }
    .gik-name.gik-title { font-size: min(56px, 14.5vw); margin-top: 4px; }
    .gik-tag { font-size: 10px; margin: 6px 0 9px; }
    .gik-box { padding: 10px 14px; margin-bottom: 8px; }
    .gik-how { margin-top: 4px; }
    .gik-how img { max-width: 66px; }
    .gik-line { font-size: 13px; margin-top: 7px; }
    .gik-lv-now { min-height: 60px; }
    .gik-lv-now > img { width: 60px; height: 60px; }
    .gik-lv-row { margin-top: 13px; }
    .gik-lv-n { height: 46px; }
    .gik-lv-next { margin-top: 8px; }
  }
  @media (max-height: 690px) {
    .gik-top .gik-idle { width: 56px; height: 56px; }
    .gik-name.gik-title { font-size: 46px; margin-top: 2px; -webkit-text-stroke-width: 6px; }
    .gik-tag { margin: 4px 0 7px; }
    .gik-how img { max-width: 56px; }
    .gik-lv-go { padding: 8px 14px; margin-top: 8px; }
  }
  @media (max-height: 600px) { .gik-top { display: none; } }
  @media (max-width: 359px) { .gik-lv-row { gap: 4px; } .gik-lv-n .gik-stars svg { width: 9.5px; height: 9.5px; } }
  .gik-swap { animation: gikSwap 0.28s cubic-bezier(.2,1.5,.4,1); }
  @keyframes gikSwap { from { opacity: 0; transform: translateX(14px) scale(0.96); } }
  .gik-msg { position: absolute; left: 50%; top: 50%; z-index: 1; width: max-content; max-width: 96%; transform: translate(-50%,-50%) rotate(-3deg); pointer-events: none;
    font-family: 'Bebas Neue', sans-serif; font-size: 46px; line-height: 1; letter-spacing: 3px; text-align: center; color: #F5C842;
    -webkit-text-stroke: 8px ${OUT}; paint-order: stroke fill; filter: drop-shadow(0 5px 0 rgba(0,0,0,0.35)); animation: gikMsg 0.42s cubic-bezier(.2,1.7,.4,1); }
  .gik-msg.long { font-size: 34px; -webkit-text-stroke-width: 7px; letter-spacing: 2px; }
  .gik-msg.good { color: #8BE39D; } .gik-msg.bad { color: #FF9440; }
  .gik-msg[hidden] { display: none; }
  @keyframes gikMsg { from { transform: translate(-50%,-50%) rotate(9deg) scale(0.2); opacity: 0; } }
  .gik-hudpop { animation: gikHud 0.3s cubic-bezier(.2,1.6,.4,1); }
  @keyframes gikHud { 0% { transform: scale(1); } 45% { transform: scale(1.28); } 100% { transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) {
    .gik-big .on, .gik-in > *, .gik-idle, .gik-msg, .gik-hudpop, .gik-swap { animation: none; }
    .game-root button, .game-root button:active { transition: none; }
  }`;
  // An app left open through an update may still have an older kit's styles, so these take their place
  const style = document.getElementById('gik-style') || document.head.appendChild(document.createElement('style'));
  style.id = 'gik-style';
  style.textContent = CSS;

  const SPEAKER = '<path d="M4 9.5v5h3.4L12 18.8V5.2L7.4 9.5z" fill="currentColor" stroke-linejoin="round"/>';
  const starSvg = (on, px, delay) => `<svg class="${on ? 'on' : 'off'}" width="${px}" height="${px}" viewBox="6 8 188 180" aria-hidden="true"${delay ? ` style="animation-delay:${delay}s"` : ''}>`
    + `<path d="M100 18 Q106 18 109 25 L127 63 Q129 67 134 68 L174 74 Q188 77 178 88 L149 117 Q145 121 146 126 L153 167 Q154 182 141 176 L104 156 Q100 154 96 156 L59 176 Q46 182 47 167 L54 126 Q55 121 51 117 L22 88 Q12 77 26 74 L66 68 Q71 67 73 63 L91 25 Q94 18 100 18 Z" fill="#F5C842" stroke="${OUT}" stroke-width="${px < 24 ? 15 : 10}" stroke-linejoin="round"/>`
    + `<path d="M100 34 L118 72 Q121 77 127 78 L160 83 Q128 96 100 92 Q72 96 40 83 L73 78 Q79 77 82 72 Z" fill="#FFE98A"/></svg>`;

  const svg = (px, attrs, d) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true" ${attrs}>${d}</svg>`;
  const STROKE = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  const ICONS = {
    play: svg('0.8em', 'fill="currentColor" style="vertical-align:-0.05em"', '<path d="M7 4.8v14.4a1.2 1.2 0 0 0 1.8 1l11.6-7.2a1.2 1.2 0 0 0 0-2L8.8 3.8A1.2 1.2 0 0 0 7 4.8z"/>'),
    again: svg('0.85em', STROKE + ' stroke-width="3" style="vertical-align:-0.08em"', '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M7.6 2.6L6.6 7l4.4.9"/>'),
    levels: svg(16, STROKE + ' stroke-width="2.2"', '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
    back: svg(18, STROKE + ' stroke-width="2.4"', '<path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/>'),
  };

  const ui = {
    // Line icons for buttons: play, again, levels, back
    icon: name => ICONS[name],
    // Small stars for level lists
    stars: (n, of) => `<span class="gik-stars" role="img" aria-label="${n} of ${of || 3} stars">${Array.from({ length: of || 3 }, (_, i) => starSvg(i < n, 15)).join('')}</span>`,
    // Big stars for the end of a level: they spin in one at a time, each with a ding
    bigStars(n, of) {
      for (let i = 0; i < n; i++) sound.climb('ding', i * 2, { delay: 0.35 + i * 0.24 });
      return `<div class="gik-stars gik-big" role="img" aria-label="${n} of ${of || 3} stars">${Array.from({ length: of || 3 }, (_, i) => starSvg(i < n, 52, i < n ? 0.3 + i * 0.24 : 0)).join('')}</div>`;
    },
    // Wires up a mute button: draws the speaker, and flips the one mute switch every game shares
    mute(btn) {
      const show = () => {
        btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="display:block;margin:auto">${SPEAKER}${sound.muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2"/>'}</svg>`;
        btn.style.color = sound.muted ? 'var(--muted, #a08060)' : 'var(--gold, #f5c842)';
        btn.setAttribute('aria-label', sound.muted ? 'Sound off' : 'Sound on');
        btn.setAttribute('aria-pressed', String(!sound.muted));
      };
      btn.onclick = () => { sound.init(); sound.setMuted(!sound.muted); show(); sound.play('toot'); };
      show();
    },
    // A little animated character on a screen. draw(c, t) paints a 200 box. Stops itself when it's gone.
    hero(host, size, draw) {
      const k = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), pad = 1.25;
      k.className = 'gik-hero';
      k.width = k.height = Math.round(size * pad * dpr);
      k.style.width = k.style.height = size * pad + 'px';
      k.style.margin = `${-size * (pad - 1) / 2}px auto`;
      host.appendChild(k);
      const c = k.getContext('2d'), t0 = performance.now();
      const paint = now => {
        c.clearRect(0, 0, k.width, k.height);
        at(c, k.width / 2, k.height / 2, size * dpr, x => draw(x, still ? 0.6 : (now - t0) / 1000));
      };
      paint(t0);
      if (still) return;
      const loop = now => { if (!k.isConnected || !k.offsetParent) return; paint(now); requestAnimationFrame(loop); }; // stops once the screen is put away
      requestAnimationFrame(loop);
    },
    // Paper, stars and corn raining over a win
    party(host) {
      if (still) return;
      const k = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
      k.className = 'gik-party';
      host.appendChild(k);
      const w = k.clientWidth, h = k.clientHeight, c = k.getContext('2d'), fx = makeFx(20);
      k.width = w * dpr; k.height = h * dpr;
      const pop = (x, dir) => {
        fx.burst('conf', x, h * 0.7, 34, { speed: 46, arc: 0.9, dir, size: 0.3, life: 2.4, grav: 24, drag: 1.5, cols: PARTY });
        fx.burst('star', x, h * 0.7, 7, { speed: 42, arc: 0.8, dir, size: 0.42, life: 2.2, grav: 24, drag: 1.5, col: '#F5C842' });
      };
      pop(-6, -1.12); pop(w + 6, -Math.PI + 1.12);
      let was = performance.now();
      const loop = now => {
        if (!k.isConnected) return;
        fx.step(Math.min(0.05, (now - was) / 1000)); was = now;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        fx.draw(c);
        if (fx.busy) requestAnimationFrame(loop); else k.remove();
      };
      requestAnimationFrame(loop);
    },
    // Fills a screen with html and brings it in with a bounce
    show(screen, html) {
      screen.innerHTML = html;
      screen.classList.remove('gik-in'); void screen.offsetWidth; screen.classList.add('gik-in');
      screen.hidden = false;
      screen.scrollTop = 0;
    },
    // Three pictures and a couple of short sentences: how to play, at a glance.
    // pics: [[what draw needs, name, what it means], ...], line: [a sentence, another]
    how: h => `<div class="gik-box"><div class="gik-lbl">Instructions</div>
      <div class="gik-how">${h.pics.map(([p, name, text]) => `<div>${pic(h.draw, 84, p, h.key)}<b>${name}</b><span>${text}</span></div>`).join('')}</div>
      <p class="gik-line">${[].concat(h.line).map(t => `<span>${t}</span>`).join(' ')}</p></div>`,
    // The title screen of every game with levels: what it is, how to play, then one Play button for the level you're up to.
    // A level opens once the one before it is beaten. Tap any number to see what's in it, locked or not.
    // (Saves also hold an "unlocked" number. Nothing here reads it, but the first version of the games did.)
    //   id, name, sub, glow   the art and words up top. hero(host, size) can draw something livelier instead.
    //   how                   see above, for the games that need explaining
    //   levels, stars         [{ name, sub }] and how many stars you've got on each
    //   pic(c, { i })         a little picture of each level
    //   best(i)               your record on a level, in words, if you've got one
    //   mark(i)               what goes under a beaten level's number in a game without stars
    //   word, beat            'Level' and 'Beat' unless told
    //   play(i), more         starts a level, and anything else to show underneath
    title(screen, o) {
      const L = o.levels, stars = o.stars || [], word = o.word || 'Level', low = word.toLowerCase(), last = L.length - 1;
      const done = i => !!stars[i], open = i => ALL_LEVELS || !i || done(i) || done(i - 1);
      const upTo = L.findIndex((_, i) => open(i) && !done(i)), more = L.findIndex((_, i) => stars[i] < 3);
      const tile = (l, i) => `<button type="button" class="gik-lv-n${open(i) ? '' : ' shut'}" data-lv="${i}" aria-label="${word} ${i + 1}, ${l.name}${done(i) ? `, ${o.mark ? 'best ' + o.mark(i) : stars[i] + ' of 3 stars'}` : open(i) ? '' : ', locked'}">
        ${i + 1}${done(i) ? o.mark ? `<small>${o.mark(i)}</small>` : `<span class="gik-stars">${[0, 1, 2].map(k => starSvg(k < stars[i], 12)).join('')}</span>` : open(i) ? '' : pic('lock', 14)}</button>`;
      ui.show(screen, `
        <div class="gik-top" data-hero${o.glow ? ` style="filter:drop-shadow(0 0 24px ${o.glow})"` : ''}>${o.hero ? '' : `<img class="game-hero-art gik-idle" src="icons/games/${o.id}.svg" alt="" width="112" height="112">`}</div>
        <div class="gik-name gik-title">${o.name}</div>
        <div class="gik-tag">${o.sub}</div>
        ${o.how ? ui.how(o.how) : ''}
        <div class="gik-box gik-lv">
          <div data-now aria-live="polite"></div>
          <div class="gik-lv-row" role="group" aria-label="${word}s">${L.map(tile).join('')}</div>
          <div class="gik-lv-next"></div>
        </div>
        ${o.more || ''}`);
      const now = screen.querySelector('[data-now]'), next = screen.querySelector('.gik-lv-next'), tiles = [...screen.querySelectorAll('[data-lv]')];
      const look = (i, tapped) => {
        const l = L[i], can = open(i), best = o.best && o.best(i);
        tiles.forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-pressed', String(k === i)); });
        now.innerHTML = `<div class="gik-lv-now${tapped ? ' gik-swap' : ''}">${o.pic ? pic(o.pic, 72, { i }, o.id + '-lv') : ''}
            <div class="gik-lv-t"><div class="gik-lbl">${word} ${i + 1} of ${L.length}${best ? `<span>Best ${best}</span>` : ''}</div><b>${l.name}</b><p>${l.sub}</p></div></div>
          <button type="button" class="gik-lv-go ${can ? 'gik-chunk' : 'shut'}">${can ? ui.icon(done(i) ? 'again' : 'play') + (done(i) ? ' Play again' : ' Play') : `${pic('lock', 20)}${o.beat || 'Beat'} ${low} ${i} first`}</button>`;
        now.querySelector('button').onclick = can ? () => o.play(i) : () => { sound.init(); sound.play('pop'); look(upTo, true); };
        next.innerHTML = i < last ? `Up next: <b>${L[i + 1].name}</b>` : upTo >= 0 ? 'The last one' : o.mark ? 'All beaten. Now beat your best.' : more >= 0 ? 'All beaten. Now get every star.' : 'All beaten, every star. Legend.';
      };
      tiles.forEach((t, i) => { t.onclick = () => { sound.init(); sound.play(open(i) ? 'pop' : 'clonk', { vol: 0.7 }); look(i, true); }; });
      look(upTo >= 0 ? upTo : more >= 0 ? more : last);
      const h = window.innerHeight; // see the short phone styles above
      if (o.hero && h > 600) o.hero(screen.querySelector('[data-hero]'), h > 840 ? 132 : h > 800 ? 112 : h > 690 ? 86 : 62);
    },
    // Big cartoon words over the game. tone: 'good', 'bad' or nothing for gold. ms = how long (0 = until told).
    // top = how far down (middle unless told), so words mid-play can stay out of the way.
    flash(el, text, tone, ms, top) {
      el.style.top = top || '';
      clearTimeout(el.gikTimer);
      el.className = 'gik-msg' + (tone ? ' ' + tone : '') + (text.length > 16 ? ' long' : '');
      el.textContent = text;
      el.hidden = false;
      el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      if (ms) el.gikTimer = setTimeout(() => { el.hidden = true; }, ms);
    },
    // A number on the score bar gives a little jump
    bump(el) { el.classList.remove('gik-hudpop'); void el.offsetWidth; el.classList.add('gik-hudpop'); },
  };

  window.GIKit = {
    v: V, still, TAU, rnd, rand, pick, clamp, lerp, ease, clock, load, save, buzz,
    OUT, DARK, TONES, PARTY, sound, art, at, spr, stamp, blit, src, pic, words, tiles, vignette, fx: makeFx, ui,
    _sounds: SOUNDS, _level: level,
  };
})();
