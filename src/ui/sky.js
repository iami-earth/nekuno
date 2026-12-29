// The living night. Up to ten thousand fireflies, each with its own rhythm. They listen to one another a little, so left alone they
// slowly fall into step, as real ones do in the mangroves. Drawn by the graphics chip; without one, a smaller swarm is painted by hand.
import { rng } from '../engine.js'; import { glowStamp } from '../art.js';
const TAU = Math.PI * 2, FLASH = Float32Array.from({ length: 256 }, (_, i) => { const p = i / 256; return p < .06 ? p / .06 : p < .5 ? Math.pow(1 - (p - .06) / .44, 2.4) : 0; });
const VS = `attribute vec4 a;attribute vec3 b;uniform vec2 r;uniform vec3 p;uniform float t,d,q;varying vec3 c;varying float g;
void main(){vec2 o=a.xy*r+vec2(sin(t*.31+a.z*39.),cos(t*.27+a.z*71.))*(5.+a.w*1.3)*b.z;vec2 e=p.xy-o;float f=p.z*exp(-dot(e,e)/22000.);o+=e*f*.42;float l=b.x*(1.+f*1.4);
if(l<.012){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=0.;g=0.;c=vec3(0.);return;}
g=min(l,1.6);c=mix(vec3(1.,.95,.42),vec3(1.,.42,.18),b.y);gl_Position=vec4(o.x/r.x*2.-1.,1.-o.y/r.y*2.,0.,1.);gl_PointSize=a.w*q*d*(.72+.5*min(l,1.2));}`;
const FS = `precision mediump float;varying vec3 c;varying float g;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float h=1.-d,k=smoothstep(.72,1.,h);vec3 w=c*(h*h*h*.62)+mix(c,vec3(1.,1.,.94),k)*k*1.1;gl_FragColor=vec4(w*g,h*h*h*.3*g);}`;

export class Sky {
  constructor(cv, { n = 4000, seed = 4, still = false, top = 0, floor = 1, big = .012 } = {}) {
    Object.assign(this, { cv, n, still, top, floor, big, seed }); this.t = 0; this.sync = .25; this.dim = 1; this.low = .1; this.waves = []; this.pull = [0, 0, 0]; this.want = 0; this.moving = 0; this.slow = 0; this.q = 1; this.alive = true;
    const gl = this.gl = this.start(); if (!gl) { this.n = n = Math.min(n, 900); this.x2 = cv.getContext('2d'); }
    const r = rng(seed); this.A = new Float32Array(n * 4); this.B = new Float32Array(n * 3); for (const k of ['ph', 'w', 'on', 'cur', 'at', 'hot', 'tx', 'ty', 'gx']) this[k] = new Float32Array(n);
    for (let i = 0; i < n; i++) { const o = i * 4, z = r(); this.A[o] = r(); this.A[o + 1] = top + (floor - top) * Math.pow(r(), .86); this.A[o + 2] = r(); this.A[o + 3] = z < big ? 40 + r() * 46 : 9 + 15 * Math.pow(r(), 4) + (z > .9 ? 9 : 0); this.ph[i] = r(); this.w[i] = .24 + r() * .22; this.on[i] = 1; this.B[i * 3 + 1] = Math.pow(r(), 3) * .8; this.B[i * 3 + 2] = 1; }
    if (gl) this.upload(this.ba, this.A); this.size(); this.loop = this.loop.bind(this); if (still) this.frame(0); else this.raf = requestAnimationFrame(this.loop);
    this.lost = e => { e.preventDefault(); this.gone = true; }; this.back = () => { this.gone = false; this.gl = this.start(); if (this.gl) { this.upload(this.ba, this.A); this.size(true); } }; cv.addEventListener('webglcontextlost', this.lost); cv.addEventListener('webglcontextrestored', this.back);
  }
  start() {
    let gl; try { gl = this.cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); } catch { } if (!gl) return null; const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); this.u = {}; for (const k of 'rptdq') this.u[k] = gl.getUniformLocation(p, k); const la = gl.getAttribLocation(p, 'a'), lb = gl.getAttribLocation(p, 'b'); this.ba = gl.createBuffer(); this.bb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ba); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.bb); gl.enableVertexAttribArray(lb); gl.vertexAttribPointer(lb, 3, gl.FLOAT, false, 0, 0); return gl;
  }
  upload(b, d) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); }
  size(force) { const c = this.cv, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1) * (this.slow > 1 ? .5 : this.slow ? .7 : 1), W = Math.round(w * d), H = Math.round(h * d); this.w_ = w; this.h_ = h; this.d = d; if (force || c.width !== W || c.height !== H) { c.width = W; c.height = H; if (this.gl) this.gl.viewport(0, 0, W, H); } }
  loop(ms) { if (!this.alive) return; this.raf = requestAnimationFrame(this.loop); if (this.paused || document.hidden) { this.last = 0; return; } const dt = this.last ? Math.min(.05, (ms - this.last) / 1000) : .016; if (this.last) { this.avg = (this.avg || 16) * .97 + (ms - this.last) * .03; if (this.slow < 2 && this.t > 1.5 && this.avg > 34) { this.slow++; this.avg = 16; this.size(); } } this.last = ms; this.frame(dt); }
  frame(dt) {
    const { n, A, B, ph, w, on, cur, at, hot, tx, ty, gx } = this; this.t += dt; const t = this.t; if ((this.tick = (this.tick || 0) + 1) % 20 === 0) this.size(); let sx = 0, sy = 0, m = 0; for (let i = 0; i < n; i += 3) if (cur[i] > .05) { const a = ph[i] * TAU; sx += Math.cos(a); sy += Math.sin(a); m++; } const R = m ? Math.hypot(sx, sy) / m : 0, psi = Math.atan2(sy, sx), K = this.sync * (.35 + R) * .5, wx = this.w_ || 1, hy = this.h_ || 1; this.order = R; this.beat = ((psi / TAU) % 1 + 1) % 1;
    const W = this.waves = this.waves.filter(q => t - q.t < 2.6); this.pull[2] += (this.want - this.pull[2]) * Math.min(1, dt * 5); let mv = 0; const mean = .33, tight = Math.min(1, this.sync * 1.1);
    for (let i = 0; i < n; i++) {
      const o = i * 4; if (t >= at[i]) { const g = on[i]; cur[i] += (g - cur[i]) * Math.min(1, dt * (g > cur[i] ? 3 : 4.5)); } else if (on[i] < cur[i] && at[i] - t < .16) hot[i] = 1; let p = ph[i] + dt * (w[i] + (mean - w[i]) * tight); if (K > .01) p += dt * K * Math.sin(psi - ph[i] * TAU);
      for (const q of W) { const r = (t - q.t) * q.v, dx = A[o] * wx - q.x, dy = A[o + 1] * hy - q.y, d = Math.sqrt(dx * dx + dy * dy); if (d < r && d > r - q.v * dt - 1) { p = .03; hot[i] = q.k; } } ph[i] = p -= Math.floor(p); hot[i] *= 1 - Math.min(1, dt * 2.6);
      if (gx[i]) { mv = 1; const k = Math.min(1, dt * gx[i]); A[o] += (tx[i] - A[o]) * k; A[o + 1] += (ty[i] - A[o + 1]) * k; } B[i * 3] = cur[i] * this.dim * (this.low + FLASH[p * 256 | 0] * .95 + hot[i] * .8);
    }
    if (this.gone) return; const gl = this.gl; if (gl) { if (mv || this.dirty) { this.dirty = 0; this.upload(this.ba, A); } this.upload(this.bb, B); const u = this.u; gl.uniform2f(u.r, wx, hy); gl.uniform3f(u.p, ...this.pull); gl.uniform1f(u.t, t); gl.uniform1f(u.d, this.d || 1); gl.uniform1f(u.q, this.q); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, n); }
    else { const x = this.x2, s = glowStamp(), d = this.d || 1; if (!x) return; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, wx, hy); for (let i = 0; i < n; i++) { const g = B[i * 3]; if (g < .03) continue; const o = i * 4, z = A[o + 3] * this.q * .8; x.globalAlpha = Math.min(1, g); x.drawImage(s, A[o] * wx + Math.sin(t * .31 + A[o + 2] * 39) * 8 - z / 2, A[o + 1] * hy + Math.cos(t * .27 + A[o + 2] * 71) * 8 - z / 2, z, z); } }
  }
  // Only those for whom test(i) is true stay lit. The dark spreads out from a point.
  keep(test, x = .5, y = .8, slow = .9) { const { A, on, at, t } = this; for (let i = 0; i < this.n; i++) { const k = test(i) ? 1 : 0; if (k === on[i]) continue; on[i] = k; at[i] = t + Math.hypot(A[i * 4] - x, (A[i * 4 + 1] - y) * 1.6) * slow + (i * 7919 % 97) / 97 * .3; } if (this.still) { for (let i = 0; i < this.n; i++) this.cur[i] = on[i]; this.frame(0); } }
  wave(x, y, k = 1, v = 620) { this.waves.push({ x, y, k, v, t: this.t }); if (this.waves.length > 5) this.waves.shift(); }
  touch(x, y, on) { this.pull[0] = x; this.pull[1] = y; this.want = on ? 1 : 0; }
  send(i, x, y, speed = 1.6, size = 0, hue = -1) { this.tx[i] = x; this.ty[i] = y; this.gx[i] = speed; if (size) this.A[i * 4 + 3] = size; if (hue >= 0) this.B[i * 3 + 1] = hue; this.dirty = 1; }
  stop() { this.alive = false; cancelAnimationFrame(this.raf); this.cv.removeEventListener('webglcontextlost', this.lost); this.cv.removeEventListener('webglcontextrestored', this.back); const gl = this.gl; if (gl) { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } }
}
