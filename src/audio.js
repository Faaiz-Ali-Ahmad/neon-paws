// Synthesized SFX + a small generative synthwave loop. No audio files needed.
const store = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const Sound = {
  ac: null, sfxGain: null, musicGain: null,
  sfxVol: store('np_sfx', .6), musicVol: store('np_music', .45),
  _last: {}, _music: null,

  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = this.ac.createDynamicsCompressor(); comp.connect(this.ac.destination);
      this.sfxGain = this.ac.createGain(); this.sfxGain.gain.value = this.sfxVol * .5; this.sfxGain.connect(comp);
      this.musicGain = this.ac.createGain(); this.musicGain.gain.value = this.musicVol * .3; this.musicGain.connect(comp);
    } catch { this.ac = null; }
  },
  setSfx(v) { this.sfxVol = v; save('np_sfx', v); if (this.sfxGain) this.sfxGain.gain.value = v * .5; },
  setMusic(v) { this.musicVol = v; save('np_music', v); if (this.musicGain) this.musicGain.gain.value = v * .3; },

  _throttle(name, ms) { const now = performance.now(); if (now - (this._last[name] || 0) < ms) return false; this._last[name] = now; return true; },
  tone(type, f0, f1, dur, vol, delay = 0, out = this.sfxGain) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .03);
  },
  noise(dur, vol, freq = 1000, type = 'highpass', delay = 0, out = this.sfxGain) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ac.sampleRate * dur)), b = this.ac.createBuffer(1, len, this.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.buffer = b; s.connect(f); f.connect(g); g.connect(out); s.start(t);
  },
  play(name) {
    if (!this.ac) return;
    switch (name) {
      case 'laser': if (this._throttle(name, 60)) this.tone('square', 1200, 400, .07, .05); break;
      case 'hit': if (this._throttle(name, 45)) { this.noise(.05, .12, 2500); this.tone('square', 240, 120, .05, .04); } break;
      case 'kill': if (this._throttle(name, 40)) { this.noise(.12, .18, 900); this.tone('triangle', 520, 90, .12, .08); } break;
      case 'gem': if (this._throttle(name, 35)) this.tone('sine', 1300 + Math.random() * 500, 1900, .06, .06); break;
      case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('square', f, f, .12, .08, i * .07)); break;
      case 'pick': [784, 1175].forEach((f, i) => this.tone('triangle', f, f, .1, .12, i * .07)); break;
      case 'hurt': if (this._throttle(name, 150)) { this.noise(.2, .3, 400, 'lowpass'); this.tone('sawtooth', 220, 60, .25, .12); } break;
      case 'nova': this.tone('sawtooth', 300, 1200, .18, .06); this.noise(.15, .1, 3000); break;
      case 'zap': if (this._throttle(name, 80)) { this.noise(.12, .14, 4000); this.tone('square', 1800, 300, .1, .05); } break;
      case 'claw': if (this._throttle(name, 90)) this.noise(.12, .2, 1800, 'bandpass'); break;
      case 'boom': if (this._throttle(name, 70)) { this.noise(.4, .35, 300, 'lowpass'); this.tone('sine', 140, 40, .35, .25); } break;
      case 'heal': [660, 880, 1100].forEach((f, i) => this.tone('sine', f, f, .12, .1, i * .06)); break;
      case 'boss': [110, 104, 98, 92].forEach((f, i) => this.tone('sawtooth', f, f * .98, .5, .14, i * .35)); this.noise(1.4, .2, 200, 'lowpass'); break;
      case 'chest': [523, 784, 1047, 1568, 2093].forEach((f, i) => this.tone('triangle', f, f, .2, .12, i * .09)); break;
      case 'ui': this.tone('square', 900, 900, .04, .05); break;
      case 'buy': [700, 1050].forEach((f, i) => this.tone('square', f, f, .07, .08, i * .05)); break;
      case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f * .97, .35, .16, i * .25)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone('square', f, f, .16, .1, i * .12)); break;
    }
  },

  // --- music: 16-step sequencer, A-minor synthwave
  startMusic(intensity = 0) {
    if (!this.ac || this._music) return;
    const bpm = 112, step = 60 / bpm / 4;
    const bass = [45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 43, 43, 55, 47];
    const chords = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [55, 59, 62]];
    const lead = [69, 0, 72, 0, 76, 0, 74, 72, 71, 0, 67, 0, 69, 0, 0, 0, 72, 0, 76, 0, 79, 0, 77, 76, 74, 0, 71, 0, 72, 0, 0, 0];
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
    let i = 0, next = this.ac.currentTime + .05;
    const m = { intensity, timer: null };
    const tick = () => {
      while (next < this.ac.currentTime + .15) {
        const s = i % 16, bar = Math.floor(i / 16) % 4;
        this.tone('sawtooth', mtof(bass[(bar * 4 + Math.floor(s / 4)) % 16]), mtof(bass[(bar * 4 + Math.floor(s / 4)) % 16]), step * .9, s % 2 ? .05 : .09, next - this.ac.currentTime, this.musicGain);
        if (s % 4 === 0) { this.tone('sine', 150, 40, .18, .35, next - this.ac.currentTime, this.musicGain); }
        if (s % 8 === 4) this.noise(.12, .12, 1500, 'highpass', next - this.ac.currentTime, this.musicGain);
        if (s % 2 === 1) this.noise(.03, .04, 8000, 'highpass', next - this.ac.currentTime, this.musicGain);
        if (s === 0) chords[bar].forEach(n => this.tone('triangle', mtof(n), mtof(n), step * 14, .025, next - this.ac.currentTime, this.musicGain));
        if (m.intensity > 0) { const n = lead[i % 32]; if (n) this.tone('square', mtof(n), mtof(n), step * 1.6, .03 * m.intensity, next - this.ac.currentTime, this.musicGain); }
        next += step; i++;
      }
    };
    m.timer = setInterval(tick, 40); tick();
    this._music = m;
  },
  setIntensity(v) { if (this._music) this._music.intensity = v; },
  stopMusic() { if (this._music) { clearInterval(this._music.timer); this._music = null; } },
};
