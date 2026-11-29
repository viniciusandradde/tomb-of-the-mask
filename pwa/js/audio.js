/*
 * audio.js — efeitos sonoros e música chiptune 100% sintetizados com WebAudio.
 * Nenhum arquivo de áudio é carregado: tudo é gerado em tempo real.
 */
(function (root) {
  'use strict';

  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.sfxOn = true;
      this.musicOn = true;
      this.volume = 0.75; // começa em 75% do volume
      this.music = null; // estado do sequenciador
      this.comboPitch = 0;
      this.lastDot = 0;
    }

    // Deve ser chamado a partir de um gesto do usuário (política dos navegadores)
    unlock() {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        // compressor leve para evitar estalos quando muitos sons tocam juntos
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 4;
        this.master.connect(comp).connect(this.ctx.destination);
        this.sfxGain = this.ctx.createGain(); this.sfxGain.connect(this.master);
        this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.55; this.musicGain.connect(this.master);
        this.noiseBuf = this.makeNoise();
      }
      // iOS/Safari e Chrome exigem um gesto do usuário: tentamos retomar o contexto
      // e tocamos um buffer silencioso (truque clássico de destravamento do iOS).
      if (this.ctx.state !== 'running') {
        try { this.ctx.resume(); } catch (e) { /* ignorado */ }
        try {
          const b = this.ctx.createBuffer(1, 1, 22050), src = this.ctx.createBufferSource();
          src.buffer = b; src.connect(this.ctx.destination); src.start(0);
        } catch (e) { /* ignorado */ }
      }
      // No iPhone, o WebAudio fica mudo com a chave lateral no silencioso; tocar um
      // <audio> em loop (silencioso) muda a sessão de áudio e libera o som do jogo.
      if (!this.silentEl && typeof document !== 'undefined') {
        try {
          const el = document.createElement('audio');
          el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', '');
          el.loop = true; el.volume = 0.01; el.preload = 'auto';
          el.src = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
          el.play().catch(() => { this.silentEl = null; });
          this.silentEl = el;
        } catch (e) { this.silentEl = null; }
      } else if (this.silentEl && this.silentEl.paused) {
        this.silentEl.play().catch(() => {});
      }
      if (!this._stateHooked) {
        this._stateHooked = true;
        this.ctx.addEventListener('statechange', () => { if (this.ctx.state === 'running' && this.onReady) this.onReady(); });
      }
      this.applyToggles();
      if (this.ctx.state === 'running' && this.onReady) this.onReady();
    }
    ready() { return !!this.ctx && this.ctx.state === 'running'; }

    applyToggles() {
      if (!this.ctx) return;
      this.sfxGain.gain.value = this.sfxOn ? 1 : 0;
      this.musicGain.gain.value = this.musicOn ? 0.55 : 0;
    }
    setSfx(on) { this.sfxOn = on; this.applyToggles(); }
    setMusic(on) { this.musicOn = on; this.applyToggles(); }

    makeNoise() {
      const len = this.ctx.sampleRate * 1.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return buf;
    }

    // --- primitivas -----------------------------------------------------
    tone({ type = 'square', freq = 440, to = null, dur = 0.1, vol = 0.3, at = 0, dest = null, slide = 'exp', detune = 0 }) {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + at;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0); o.detune.value = detune;
      if (to) {
        if (slide === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
        else o.frequency.linearRampToValueAtTime(to, t0 + dur);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(dest || this.sfxGain);
      o.start(t0); o.stop(t0 + dur + 0.02);
    }
    noise({ dur = 0.2, vol = 0.3, at = 0, hp = 800, lp = 8000, dest = null }) {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + at;
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const f1 = this.ctx.createBiquadFilter(); f1.type = 'highpass'; f1.frequency.value = hp;
      const f2 = this.ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f1).connect(f2).connect(g).connect(dest || this.sfxGain);
      s.start(t0); s.stop(t0 + dur + 0.02);
    }

    // --- efeitos ---------------------------------------------------------
    // "whoosh" ao partir: sopro de ruído com filtro passa-banda subindo + leve tom que sobe
    move() {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime;
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(500, t0); bp.frequency.exponentialRampToValueAtTime(3800, t0 + 0.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.24, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
      s.connect(bp).connect(g).connect(this.sfxGain); s.start(t0); s.stop(t0 + 0.17);
      this.tone({ type: 'triangle', freq: 180, to: 520, dur: 0.08, vol: 0.06 });
    }
    // impacto seco: "thump" grave muito curto + clique agudo de 25 ms
    bump() {
      this.tone({ type: 'sine', freq: 120, to: 38, dur: 0.07, vol: 0.5 });
      this.tone({ type: 'square', freq: 95, to: 45, dur: 0.035, vol: 0.12 });
      this.noise({ dur: 0.025, vol: 0.22, hp: 2500, lp: 9000 });
    }
    // blip dos pontos: sobe em escala pentatônica maior (soa musical, não cromático), janela de 450 ms
    dot() {
      const now = performance.now();
      this.comboPitch = now - this.lastDot < 450 ? Math.min(this.comboPitch + 1, 10) : 0;
      this.lastDot = now;
      const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
      const f = NOTE(74 + PENTA[this.comboPitch]);
      this.tone({ type: 'square', freq: f, to: f * 1.06, dur: 0.06, vol: 0.14, slide: 'lin' });
      this.tone({ type: 'sine', freq: f * 2, dur: 0.045, vol: 0.06, at: 0.005 });
    }
    coin() {
      this.tone({ type: 'square', freq: NOTE(88), dur: 0.09, vol: 0.2 });
      this.tone({ type: 'square', freq: NOTE(95), dur: 0.25, vol: 0.2, at: 0.08 });
      this.tone({ type: 'triangle', freq: NOTE(100), dur: 0.3, vol: 0.12, at: 0.1 });
    }
    powerup() {
      for (let i = 0; i < 6; i++) this.tone({ type: 'square', freq: NOTE(72 + i * 3), dur: 0.08, vol: 0.14, at: i * 0.05 });
    }
    colossal() {
      this.tone({ type: 'sine', freq: 180, to: 48, dur: 0.55, vol: 0.3 });
      for (const [i, note] of [55, 62, 67, 74, 79].entries()) {
        this.tone({ type: 'triangle', freq: NOTE(note), dur: 0.36, vol: 0.14, at: i * 0.065 });
      }
    }
    crackIce() {
      this.noise({ dur: 0.09, vol: 0.18, hp: 2400 });
      this.tone({ type: 'triangle', freq: 1200, to: 580, dur: 0.12, vol: 0.12 });
    }
    portal() {
      this.tone({ type: 'sine', freq: 280, to: 760, dur: 0.12, vol: 0.16 });
      this.tone({ type: 'triangle', freq: 760, to: 420, dur: 0.18, vol: 0.12, at: 0.1 });
    }
    shieldHit() { this.tone({ type: 'sawtooth', freq: 600, to: 150, dur: 0.25, vol: 0.25 }); this.noise({ dur: 0.2, vol: 0.2, hp: 200 }); }
    shoot() { this.tone({ type: 'square', freq: 900, to: 300, dur: 0.12, vol: 0.12 }); }
    death() {
      this.noise({ dur: 0.5, vol: 0.5, hp: 100, lp: 4000 });
      this.tone({ type: 'sawtooth', freq: 400, to: 40, dur: 0.6, vol: 0.35 });
      this.tone({ type: 'square', freq: 200, to: 30, dur: 0.5, vol: 0.25, at: 0.05 });
    }
    win() {
      const seq = [72, 76, 79, 84, 79, 84, 88];
      seq.forEach((n, i) => this.tone({ type: 'square', freq: NOTE(n), dur: i === seq.length - 1 ? 0.6 : 0.12, vol: 0.2, at: i * 0.09 }));
      seq.forEach((n, i) => this.tone({ type: 'triangle', freq: NOTE(n - 12), dur: 0.14, vol: 0.15, at: i * 0.09 }));
    }
    click() { this.tone({ type: 'square', freq: 660, dur: 0.05, vol: 0.12 }); }
    star(i) { this.tone({ type: 'square', freq: NOTE(84 + i * 4), dur: 0.2, vol: 0.2 }); this.noise({ dur: 0.08, vol: 0.08, hp: 3000 }); }
    lavaWarn() { this.tone({ type: 'square', freq: 110, to: 90, dur: 0.3, vol: 0.12 }); }
    buy() { for (let i = 0; i < 4; i++) this.tone({ type: 'triangle', freq: NOTE(60 + i * 5), dur: 0.3, vol: 0.2, at: i * 0.12 }); } // jingle de compra

    // --- música -----------------------------------------------------------
    // Cada "track" é gerada deterministicamente a partir de um seed, então
    // cada mundo tem seu tema próprio e sempre igual.
    startMusic(track) {
      if (!this.ctx) return;
      if (this.music && this.music.track === track) return;
      this.stopMusic();
      const R = root.Maze ? root.Maze.rng(1000 + track * 97) : Math.random;
      const rnd = typeof R === 'function' && R.int ? R : { int: (n) => Math.floor(Math.random() * n), chance: (p) => Math.random() < p, pick: (a) => a[Math.floor(Math.random() * a.length)] };
      const roots = [57, 55, 52, 50, 53, 59, 54, 48]; // A3, G3, E3, D3, F3, B3, F#3, C3
      const rootN = roots[track % roots.length];
      const minorPent = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
      const progression = rnd.pick([[0, -4, -7, -5], [0, -2, -4, -5], [0, 5, -4, -2], [0, -7, -4, -2]]);
      const bpm = 128 + (track % 4) * 8 + rnd.int(8);
      const step = 60 / bpm / 4; // semicolcheia
      // melodia: 4 compassos x 16 passos
      const melody = [];
      let idx = 4;
      for (let i = 0; i < 64; i++) {
        if (rnd.chance(0.3)) { melody.push(null); continue; }
        idx += rnd.pick([-2, -1, -1, 0, 1, 1, 2, 3]);
        idx = Math.max(0, Math.min(minorPent.length - 1, idx));
        melody.push(minorPent[idx]);
      }
      const bassPat = rnd.pick([[1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0]]);
      const arp = rnd.chance(0.6);
      this.music = { track, step, melody, bassPat, progression, rootN, arp, pos: 0, nextTime: this.ctx.currentTime + 0.1, timer: null };
      this.music.timer = setInterval(() => this.schedule(), 40);
    }
    // A chamada de três notas reaparece com outra harmonia em cada mundo.
    chapterMusic(world) {
      if (this.chapterTrack?.world === world) return this.chapterTrack.buffer;
      const rate = 22050;
      const offline = new OfflineAudioContext(1, rate * 10, rate);
      const base = [60, 62, 65, 57, 58, 64, 55, 59, 62][world];
      function note(pitch, at, length, gain, type) {
        const osc = offline.createOscillator(), envelope = offline.createGain();
        osc.type = type; osc.frequency.value = NOTE(pitch);
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.exponentialRampToValueAtTime(gain, at + 0.045);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
        osc.connect(envelope).connect(offline.destination);
        osc.start(at); osc.stop(at + length);
      }
      const third = [1, 3, 6, 7].includes(world) ? 3 : 4;
      for (const [bar, chord] of [0, 5, 7, 0].entries()) {
        const at = bar * 2.5;
        note(base - 12 + chord, at, 2.35, 0.23, 'sine');
        for (const [i, interval] of [0, third, 7].entries()) {
          note(base + chord + interval, at + i * 0.38, 1.25, 0.085, 'triangle');
        }
      }
      for (const [i, interval] of [0, third, 7].entries()) {
        note(base + 12 + interval, 0.25 + 0.52 * i, 1.3, 0.2, 'sine');
        note(base + 12 + interval, 5.25 + 0.52 * i, 1.6, 0.16, 'triangle');
      }
      note(base + 12, 8.1, 1.85, 0.18, 'sine');
      const buffer = offline.startRendering();
      this.chapterTrack = { world, buffer };
      return buffer;
    }
    async startEndingMusic(position, chapterWorld = null) {
      if (!this.ready() || !this.musicOn || this.endingPlayback) return;
      this.stopMusic();
      const playback = {};
      this.endingPlayback = playback;
      try {
        if (chapterWorld === null && !this.endingBuffer) {
          this.endingBuffer = fetch('assets/transformansion-ending.mp3')
            .then(response => {
              if (!response.ok) throw new Error('Trilha indisponível');
              return response.arrayBuffer();
            }).then(bytes => this.ctx.decodeAudioData(bytes));
        }
        const buffer = await (chapterWorld === null ? this.endingBuffer : this.chapterMusic(chapterWorld));
        if (this.endingPlayback !== playback) return;
        const offset = position();
        if (offset >= buffer.duration) return;
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.musicGain);
        playback.source = source;
        source.start(0, offset);
      } catch (error) {
        if (chapterWorld === null) this.endingBuffer = null;
        else if (this.chapterTrack?.world === chapterWorld) this.chapterTrack = null;
        if (this.endingPlayback === playback) this.endingPlayback = null;
      }
    }
    stopMusic() {
      if (this.endingPlayback) {
        const source = this.endingPlayback.source;
        if (source) { source.stop(); source.disconnect(); }
        this.endingPlayback = null;
      }
      if (this.music) { clearInterval(this.music.timer); this.music = null; }
    }
    schedule() {
      const m = this.music; if (!m) return;
      const ahead = this.ctx.currentTime + 0.15;
      while (m.nextTime < ahead) {
        const t = m.nextTime - this.ctx.currentTime;
        const bar = Math.floor(m.pos / 16) % 4, s = m.pos % 16;
        const chordRoot = m.rootN + m.progression[bar];
        // bateria
        if (s % 8 === 0) this.tone({ type: 'sine', freq: 150, to: 40, dur: 0.12, vol: 0.5, at: t, dest: this.musicGain });
        if (s % 8 === 4) this.noise({ dur: 0.12, vol: 0.18, hp: 1500, lp: 9000, at: t, dest: this.musicGain });
        if (s % 2 === 1) this.noise({ dur: 0.03, vol: 0.07, hp: 6000, lp: 14000, at: t, dest: this.musicGain });
        // baixo
        if (m.bassPat[s]) this.tone({ type: 'square', freq: NOTE(chordRoot - 12), dur: m.step * 1.8, vol: 0.16, at: t, dest: this.musicGain });
        // arpejo de acompanhamento
        if (m.arp && s % 2 === 0) {
          const arpN = [0, 3, 7, 12][(s / 2) % 4];
          this.tone({ type: 'triangle', freq: NOTE(chordRoot + arpN), dur: m.step * 1.5, vol: 0.09, at: t, dest: this.musicGain });
        }
        // melodia
        const n = m.melody[m.pos % 64];
        if (n !== null && n !== undefined) {
          const f = NOTE(m.rootN + 12 + n);
          this.tone({ type: 'square', freq: f, dur: m.step * 1.6, vol: 0.11, at: t, dest: this.musicGain, detune: 4 });
          this.tone({ type: 'square', freq: f, dur: m.step * 1.6, vol: 0.06, at: t, dest: this.musicGain, detune: -6 });
        }
        m.nextTime += m.step;
        m.pos++;
      }
    }
  }

  root.AudioEngine = AudioEngine;
})(typeof self !== 'undefined' ? self : this);
