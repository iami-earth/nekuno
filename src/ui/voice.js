// The microphone and the loudspeaker. A recording is small on purpose: it has to fit through other people's notice boards.
export const LONGEST = 60, ROOM = 240000, BARS = 40, KIND = ['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/aac'];
// Every phone can play the first kind. The others are for browsers that can't record it.
const TRY = [['audio/mp4;codecs=mp4a.40.2', 0], ['audio/webm;codecs=opus', 1], ['audio/ogg;codecs=opus', 2], ['audio/mp4', 0], ['audio/webm', 1]];
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && TRY.some(([t]) => MediaRecorder.isTypeSupported(t));

export class Recorder {
  constructor({ longest = LONGEST, onLevel = () => { }, onFull = () => { } } = {}) { Object.assign(this, { longest, onLevel, onFull }); this.levels = []; this.parts = []; this.size = 0; }
  async start() {
    this.mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (this.dead) { this.free(); return; }
    const [type, kind] = TRY.find(([t]) => MediaRecorder.isTypeSupported(t)); this.kind = kind; this.rec = new MediaRecorder(this.mic, { mimeType: type, audioBitsPerSecond: kind ? 16000 : 28000 });
    this.rec.ondataavailable = e => { if (e.data && e.data.size) { this.parts.push(e.data); this.size += e.data.size; if (this.size > ROOM - 9000) this.full(); } }; this.rec.onerror = () => this.full();
    try { const A = window.AudioContext || window.webkitAudioContext; this.cx = new A(); this.cx.resume && this.cx.resume().catch(() => { }); const a = this.an = this.cx.createAnalyser(); a.fftSize = 512; this.cx.createMediaStreamSource(this.mic).connect(a); } catch { this.an = null; }
    const buf = new Uint8Array(512); this.t0 = performance.now(); this.rec.start(400); this.tick = setInterval(() => { let v = 0; if (this.an) { this.an.getByteTimeDomainData(buf); let s = 0; for (const x of buf) s += (x - 128) * (x - 128); v = Math.min(1, Math.sqrt(s / buf.length) / 34); } this.levels.push(v); this.onLevel(v, this.secs()); if (this.secs() >= this.longest) this.full(); }, 70);
  }
  secs() { return this.t0 ? (performance.now() - this.t0) / 1000 : 0; }
  full() { if (!this.told) { this.told = true; this.onFull(); } }
  free() { clearInterval(this.tick); if (this.mic) for (const t of this.mic.getTracks()) t.stop(); if (this.cx) this.cx.close().catch(() => { }); }
  cancel() { this.dead = true; try { if (this.rec && this.rec.state !== 'inactive') { this.rec.ondataavailable = null; this.rec.stop(); } } catch { } this.free(); }
  // { bytes, secs, wave, kind }, or null when there was nothing to hear.
  stop() {
    const secs = this.secs(); return new Promise(ok => {
      const done = async () => { this.free(); const b = new Uint8Array(await new Blob(this.parts).arrayBuffer()); ok(b.length < 300 || secs < .6 ? null : { bytes: b, secs: Math.max(1, Math.min(90, Math.round(secs))), wave: wave(this.levels), kind: this.kind, big: b.length > ROOM + 4000 }); };
      if (!this.rec || this.rec.state === 'inactive') return done(); this.rec.onstop = done; try { this.rec.stop(); } catch { done(); }
    });
  }
}
// What a voice looks like: forty bars, one hex digit each.
export function wave(l) { if (!l.length) return ''; const o = [], top = Math.max(.12, ...l); for (let i = 0; i < BARS; i++) { const a = Math.floor(i * l.length / BARS), b = Math.max(a + 1, Math.floor((i + 1) * l.length / BARS)); o.push(Math.round(15 * Math.min(1, Math.max(...l.slice(a, b)) / top)).toString(16)); } return o.join(''); }

// Only one voice at a time.
let now = null; export const quietAll = () => { if (now) now.pause(); };
export function player(bytes, kind, on) {
  const url = URL.createObjectURL(new Blob([bytes], { type: KIND[kind] || KIND[0] })), a = new Audio(); a.preload = 'auto'; a.src = url; let raf = 0; const tell = () => on({ at: a.currentTime, on: !a.paused && !a.ended, end: a.ended, bad: !!a.error }), step = () => { tell(); if (!a.paused && !a.ended) raf = requestAnimationFrame(step); };
  a.onplay = () => { if (now && now !== a) now.pause(); now = a; step(); }; a.onpause = a.onended = a.onerror = () => { cancelAnimationFrame(raf); tell(); };
  return { play: () => a.play(), pause: () => a.pause(), seek: t => { try { a.currentTime = t; } catch { } }, speed: x => { a.playbackRate = x; }, free: () => { a.pause(); if (now === a) now = null; a.removeAttribute('src'); URL.revokeObjectURL(url); } };
}
