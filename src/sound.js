// A tiny kalimba and a sad bird, synthesised on the spot.
import { K } from './facets.js';
let ctx = null, out = null, on = true; export const setSound = v => { on = v; };
function ac() { if (!on) return null; if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); out = ctx.createGain(); out.gain.value = .5; const n = ctx.sampleRate * 1.3 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } const cv = ctx.createConvolver(), wet = ctx.createGain(); cv.buffer = ir; wet.gain.value = .16; out.connect(ctx.destination); out.connect(cv); cv.connect(wet); wet.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function pluck(f, t = 0, v = .3, len = .9) { const c = ac(); if (!c) return; const at = c.currentTime + t; for (const [m, g, l] of [[1, 1, len], [3.93, .22, len * .3], [9.2, .06, len * .12]]) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(v * g, at + .006); a.gain.exponentialRampToValueAtTime(.0004, at + l); o.connect(a); a.connect(out); o.start(at); o.stop(at + l + .02); } }
function whistle(f0, f1, t, len, v = .2) { const c = ac(); if (!c) return; const at = c.currentTime + t, o = c.createOscillator(), a = c.createGain(), w = c.createOscillator(), wg = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len); w.frequency.value = 6; wg.gain.value = 5; w.connect(wg); wg.connect(o.frequency); a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(v, at + .05); a.gain.linearRampToValueAtTime(0, at + len); o.connect(a); a.connect(out); o.start(at); w.start(at); o.stop(at + len); w.stop(at + len); }
const N = n => 220 * Math.pow(2, n / 12);
export const tap = () => pluck(N(12), 0, .14, .3);
export const charge = l => pluck(N([12, 15, 19, 24, 27][l]), 0, .16 + l * .03, .5);
export const hit = () => { pluck(N(15), 0, .2, .4); pluck(N(10), .13, .22, .7); };
// The real potoo sings a falling line of sad notes. In Guaraní stories it mourns a lost love. Here it mourns a wrong guess.
export const miss = () => [0, 1, 2, 3].forEach(i => whistle(700 - i * 110, 610 - i * 115, i * .26, .24, .13 - i * .018));
export const grow = () => [0, 3, 7, 10, 12, 15, 19].forEach((n, i) => pluck(N(n + 12), i * .08, .2, 1.1));
export const ping = () => { pluck(N(24), 0, .18, .8); pluck(N(31), .1, .14, 1); };
export const hum = f => pluck(N(f), 0, .2, 1.6);
// Everyone has a tune made from their dials. Two tunes played together show the fit: close people stay in key.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16]; const notes = v => { const o = Array.from(v, (x, k) => [Math.abs(x), k, x]).sort((a, b) => b[0] - a[0]).slice(0, 7); return o.map(([, k, x]) => PENTA[(k + (x > 0 ? 3 : 0)) % 8]); };
export function tune(v, { at = 0, shift = 0, oct = 12, vol = .24 } = {}) { notes(v).forEach((n, i) => pluck(N(n + oct + shift), at + i * .22 + (i % 2) * .04, vol, 1)); return at + 7 * .22; }
export function duet(a, b, fit) { const off = fit > 80 ? 0 : fit > 62 ? 5 : fit > 45 ? 2 : 1; let t = tune(a); t = tune(b, { at: t + .15, shift: off, oct: 24, vol: .16 }); tune(a, { at: t + .25 }); tune(b, { at: t + .25 + (100 - fit) * .0016, shift: off, oct: 24, vol: .15 }); if (fit > 80) [0, 4, 7, 12].forEach((n, i) => pluck(N(n + 12), t + 2 + i * .05, .2, 2)); return (t + 3.2) * 1000; }
export const petal = (k, big) => { const n = [12, 15, 19, 10, 17, 22, 14, 24][k % 8]; pluck(N(n), 0, .2, 1); pluck(N(n + 7), .07, .13, 1.2); if (big) { pluck(N(n + 12), .16, .16, 1.6); pluck(N(n + 19), .26, .1, 1.8); } };
export const step = i => pluck(N([0, 3, 7, 5, 10][i % 5]), 0, .07, .35);
export const warm = t => pluck(N([-5, -2, 0, 3, 7, 10, 12, 15, 19][Math.max(0, Math.min(8, t * 9 | 0))]), 0, .1 + t * .12, .4 + t * .5);
export const flash = () => { pluck(N(27), 0, .1, .5); pluck(N(34), .03, .05, .6); };
export const answer = (v, far, loud) => notes(v).slice(0, 3).forEach((n, i) => pluck(N(n + 24), .1 + far * .5 + i * .09, loud, .7));
// A thread pulled taut: a rising bowed tone for as long as two people hold. Returns a function that lets go.
export function pull(sec = 1.5) { const c = ac(); if (!c) return () => { }; const at = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, at); f.frequency.exponentialRampToValueAtTime(3200, at + sec); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.13, at + sec); f.connect(g); g.connect(out); const os = [[146.8, 0], [220, 4], [220, -4], [293.7, 2]].map(([h, d]) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.setValueAtTime(h, at); o.frequency.linearRampToValueAtTime(h * 1.012, at + sec); o.connect(f); o.start(at); return o; }); let over = false; return () => { if (over) return; over = true; const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .06); os.forEach(o => o.stop(t + .4)); }; }
export const open = () => { [12, 19, 24, 28, 31, 36].forEach((n, i) => pluck(N(n), i * .055, .22 - i * .02, 2)); pluck(N(0), 0, .3, 2.4); };
