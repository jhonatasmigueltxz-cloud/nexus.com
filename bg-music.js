/* Música relaxante de fundo — ambiente gerado via WebAudio (sem arquivo externo).
   Botão 🎵 liga/desliga. A preferência fica salva; o som começa no primeiro
   clique/toque na página (regra dos navegadores contra autoplay com som). */
(function () {
  'use strict';
  const KEY = 'bf_music_on_v1';
  const btn = document.getElementById('musicBtn');
  if (!btn) return;

  let ctx = null, master = null, filter = null, delaySend = null;
  let chordTimer = null, melodyTimer = null, playing = false, stepIdx = 0;

  // Progressão calma: Am7 → Fmaj7 → Cmaj7 → Em7 (frequências em Hz)
  const CHORDS = [
    { root: 110.00, notes: [220.00, 261.63, 329.63, 392.00] },
    { root: 87.31, notes: [174.61, 220.00, 261.63, 329.63] },
    { root: 98.00, notes: [196.00, 246.94, 293.66, 329.63] },
    { root: 82.41, notes: [164.81, 196.00, 246.94, 293.66] },
  ];
  const PENTA = [440.00, 523.25, 587.33, 659.25, 783.99, 880.00];
  const CHORD_MS = 7000, PAD_MS = 9000;

  function ensureCtx() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 750; filter.Q.value = 0.4;
    master = ctx.createGain(); master.gain.value = 0;
    filter.connect(master); master.connect(ctx.destination);
    // Eco suave pra melodia (clima chill)
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    delaySend = ctx.createGain(); delaySend.gain.value = 1;
    delaySend.connect(delay); delay.connect(fb); fb.connect(delay);
    delay.connect(wet); wet.connect(filter);
  }

  function playChord(idx) {
    if (!ctx || !playing) return;
    const t = ctx.currentTime;
    const ch = CHORDS[idx % CHORDS.length];
    // Baixo suave
    const bass = ctx.createOscillator(); bass.type = 'sine'; bass.frequency.value = ch.root;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0, t);
    bg.gain.linearRampToValueAtTime(0.055, t + 2.2);
    bg.gain.setValueAtTime(0.055, t + PAD_MS / 1000 - 2.5);
    bg.gain.linearRampToValueAtTime(0, t + PAD_MS / 1000);
    bass.connect(bg); bg.connect(filter);
    bass.start(t); bass.stop(t + PAD_MS / 1000 + 0.1);
    // Pad (notas do acorde, com ataque lento)
    ch.notes.forEach((f, i) => {
      [-4, 4].forEach(det => {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
        const g = ctx.createGain();
        const peak = 0.026 - i * 0.002;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 2.8);
        g.gain.setValueAtTime(peak, t + PAD_MS / 1000 - 3);
        g.gain.linearRampToValueAtTime(0, t + PAD_MS / 1000);
        o.connect(g); g.connect(filter);
        o.start(t); o.stop(t + PAD_MS / 1000 + 0.1);
      });
    });
  }

  function playMelodyNote() {
    if (!ctx || !playing) return;
    if (Math.random() > 0.55) return; // silêncios fazem parte do relax
    const t = ctx.currentTime;
    const f = PENTA[Math.floor(Math.random() * PENTA.length)];
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 1.9);
    o.connect(g); g.connect(filter); g.connect(delaySend);
    o.start(t); o.stop(t + 2);
  }

  function setBtnUI() {
    const on = localStorage.getItem(KEY) === '1';
    btn.textContent = on ? '🎵 Música ON' : '🔇 Música OFF';
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function start() {
    ensureCtx();
    if (!ctx) return;
    ctx.resume();
    playing = true;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 2);
    playChord(stepIdx);
    clearInterval(chordTimer); clearInterval(melodyTimer);
    chordTimer = setInterval(() => { stepIdx++; playChord(stepIdx); }, CHORD_MS);
    melodyTimer = setInterval(playMelodyNote, 2300);
    setBtnUI();
  }

  function stop() {
    playing = false;
    clearInterval(chordTimer); clearInterval(melodyTimer);
    chordTimer = melodyTimer = null;
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
    }
    setBtnUI();
  }

  function toggle() {
    const on = localStorage.getItem(KEY) === '1';
    localStorage.setItem(KEY, on ? '0' : '1');
    if (on) stop(); else start();
  }

  btn.addEventListener('click', toggle);

  // Se estava ligada, começa no primeiro toque/clique (política de autoplay)
  if (localStorage.getItem(KEY) === '1') {
    const kick = () => { if (localStorage.getItem(KEY) === '1' && !playing) start(); };
    window.addEventListener('pointerdown', kick, { once: true });
    window.addEventListener('keydown', kick, { once: true });
  }
  setBtnUI();
  window.bgMusic = { toggle, start, stop, isPlaying: () => playing };
})();
