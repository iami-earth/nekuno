// The translator: a worker of its own, so the page never stutters. The engine and the models come once from our website, are checked against their fingerprints
// and stay on the device. What it reads and what it writes never leaves the device. GLUE is vendor/bergamot/engine.js, put in front of this file by tools/translator.mjs.
import { decompress } from 'fzstd'; import MODELS from './models.json';
const HOST = 'https://nek.uno/words/', BOX = 'nek-words-1', hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''), box = () => caches.open(BOX).catch(() => null);
async function file([size, sha], got) {
  const u = HOST + sha.slice(0, 16) + '.zst', c = await box(), old = c && await c.match(u).catch(() => null); if (old) { const b = new Uint8Array(await old.arrayBuffer()); if (b.length === size) { got(size); return decompress(b); } }
  const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('far'); const b = new Uint8Array(size), rd = r.body.getReader(); let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; if (n + value.length > size) throw new Error('size'); b.set(value, n); n += value.length; got(value.length); }
  if (n !== size || hex(await crypto.subtle.digest('SHA-256', b)) !== sha) throw new Error('not the same'); if (c) await c.put(u, new Response(b.slice())).catch(() => { }); return decompress(b);
}
const FALL = { int8_prepare_a: 'int8PrepareAFallback', int8_prepare_b: 'int8PrepareBFallback', int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback', int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback', int8_prepare_bias: 'int8PrepareBiasFallback', int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback', int8_select_columns_of_b: 'int8SelectColumnsOfBFallback' };
let M = null, service = null; const loaded = new Map();
async function engine(got) {
  if (M) return; const wasm = await file(MODELS.engine, got); await new Promise((ok, no) => { const m = { instantiateWasm: (info, go) => { WebAssembly.instantiate(wasm, { ...info, wasm_gemm: Object.fromEntries(Object.entries(FALL).map(([k, n]) => [k, (...a) => m.asm[n](...a)])) }).then(x => go(x.instance), no); return {}; }, onRuntimeInitialized: () => { M = m; ok(); }, onAbort: () => no(new Error('stopped')) }; GLUE(m); });
  service = new M.BlockingService({ cacheSize: 0 });
}
const memory = (b, k) => { const m = new M.AlignedMemory(b.length, k); m.getByteArrayView().set(b); return m; };
const HOW = `beam-size: 1\nnormalize: 1.0\nword-penalty: 0\ncpu-threads: 0\ngemm-precision: int8shiftAlphaAll\nskip-cost: true\nalignment: soft\nquiet: true\nquiet-translation: true\nmax-length-break: 128\nmini-batch-words: 1024\nworkspace: 128\nmax-length-factor: 2.0\n`;
async function model(k, got) {
  if (loaded.has(k)) return loaded.get(k); const F = MODELS[k], m = await file(F.m, got), l = await file(F.l, got), v = []; for (const x of F.v) v.push(await file(x, got)); if (loaded.size > 1) { const [o, x] = loaded.entries().next().value; loaded.delete(o); x.delete(); }
  const list = new M.AlignedMemoryList(); for (const x of v) list.push_back(memory(x, 64)); const t = new M.TranslationModel(HOW, memory(m, 256), memory(l, 64), list, null); loaded.set(k, t); return t;
}
// One sentence at a time: the Chinese models drop a sentence when they get two at once. Emoji at the edges stay as they are, and a line stays a line.
const PIECE = /[^.!?。！？…]+(?:[.!?。！？…]+["'”’»」』)）]*|$)|[.!?。！？…]+/g, CORE = /^([^\p{L}\p{N}¿¡"'“«「(]*)([\s\S]*?)([\p{Extended_Pictographic}\uFE0F\u200D\s]*)$/u;
const cut = t => t.split('\n').map(line => (line.match(PIECE) || []).reduce((a, x) => { const p = a[a.length - 1]; if (p !== undefined && (!/\p{L}/u.test(x) || /(^|\s)\p{L}{1,2}\.$/u.test(p) || /\d\.$/.test(p) && /^\d/.test(x))) a[a.length - 1] = p + x; else a.push(x); return a; }, []));
async function run(m, texts) { if (!texts.length) return []; const i = new M.VectorString(), o = new M.VectorResponseOptions(); for (const t of texts) { i.push_back(t); o.push_back({ alignment: false, html: false, qualityScores: false }); } const r = service.translate(m, i, o), out = []; for (let k = 0; k < r.size(); k++) out.push(r.get(k).getTranslatedText()); i.delete(); o.delete(); r.delete(); return out; }
async function work({ way, texts }, say) {
  const all = [MODELS.engine, ...way.flatMap(k => loaded.has(k) ? [] : [MODELS[k].m, MODELS[k].l, ...MODELS[k].v])], sum = all.reduce((a, x) => a + x[0], 0); let n = M ? MODELS.engine[0] : 0, last = 0; const got = x => { n += x; const p = Math.floor(100 * n / sum); if (p !== last) say(last = p); };
  await engine(got); const T = []; for (const k of way) T.push(await model(k, got));
  const lines = texts.map(cut), bits = lines.flat(2).map(x => { const m = CORE.exec(x) || ['', '', x, '']; return { a: m[1], x: m[2].trim(), z: m[3], w: /\p{L}/u.test(m[2]) }; }), todo = bits.filter(b => b.w); for (const t of T) { const r = await run(t, todo.map(b => b.x)); todo.forEach((b, i) => { b.x = r[i].trim(); }); }
  const zh = way[way.length - 1].endsWith('zh'); let k = 0; return lines.map(l => l.map(s => s.map(() => { const b = bits[k++]; return (b.a + b.x + b.z).trim(); }).filter(Boolean).join(zh ? '' : ' ')).join('\n'));
}
let turn = Promise.resolve();
self.onmessage = ({ data: d }) => { turn = turn.then(() => work(d, p => self.postMessage({ id: d.id, p }))).then(out => self.postMessage({ id: d.id, out }), e => { self.postMessage({ id: d.id, err: String(e && e.message || e).slice(0, 120) }); }); };
