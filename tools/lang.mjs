// One app, several languages. The source stays readable English; everything a person can read is found here while building
// and looked up in lang/<code>.txt. What isn't translated yet simply stays English.
//
//   node tools/lang.mjs              how complete each language is
//   node tools/lang.mjs missing zh   what is still missing, ready to be filled in
//   node tools/lang.mjs strays       texts in lang/*.txt that no longer exist in the source
//
// How a text looks in lang/zh.txt: the English on one line, the translation on the next. {0} {1} are filled in while the app
// runs, <2>...</2> is a piece with its own look. A translation may put them in any order, or leave a number out.
// {0|person|people} picks the first word when number 0 is exactly 1.
import fs from 'node:fs'; import path from 'node:path'; import * as acorn from 'acorn'; import jsx from 'acorn-jsx'; import { deflateSync } from 'fflate';
export const LANGS = ['en', 'es', 'zh']; const Parser = acorn.Parser.extend(jsx()), root = new URL('..', import.meta.url).pathname;

/* ---------- which strings are words for people ---------- */
const INLINE = new Set(['b', 'i', 'em', 'strong', 'span', 'a', 'button', 'u', 'small']), SAFE = new Set(['class', 'style', 'type', 'role', 'name', 'id', 'key', 'href', 'viewBox', 'fill', 'stroke', 'cls', 'n', 'rel', 'target', 'mood', 'k', 'transform', 'preserveAspectRatio', 'step', 'min', 'max', 'autoComplete', 'autocapitalize', 'inputMode', 'src', 'seek', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'accept', 'offset', 'stop-color', 'aria-live', 'enterkeyhint', 'spellcheck']);
const WORDY = new Set(['t', 'd', 'ph', 'area', 'label', 'title', 'placeholder', 'alt', 'aria-label', 'sub', 'hint', 'send', 'words']); // attributes whose value is always read by people
const letters = s => /\p{L}{2,}/u.test(s) || /\bI\b/.test(s);
const lines = f => fs.existsSync(root + f) ? fs.readFileSync(root + f, 'utf8').split('\n').map(x => x.replace(/\r$/, '')) : [];
const ALL = new Set(['find.jsx', 'kid.js', 'omen.js', 'decks.js']); // sentences without a capital, and the words people may search with
// lang/words.txt: single words and other short texts that look like code but are shown. A line "- text" is the opposite: looks like a text, but is code. "file.js: text" counts only there.
const LIST = { yes: new Set(), no: new Set() }; for (const l of lines('lang/words.txt')) { if (!l || l.startsWith('#')) continue; if (l.startsWith('- ')) LIST.no.add(unesc(l.slice(2))); else LIST.yes.add(unesc(l)); }
function unesc(s) { return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); } export const esc = s => s.replace(/\n/g, '\\n').replace(/\t/g, '\\t');
const codey = s => /[{};]\s*$|^\s*[.#][a-z][\w-]*|:\/\/|var\(|<svg|<path|<\/?\w+[ >]|="|^[\w-]+:\s?[\w#(-]+;|^[MmLlCcHhVvQqAaZz]?\s?-?\d*\.?\d+[\s,-]\s?-?\d[\d\s.,A-Za-z-]*$|^[a-z]+\/[a-z0-9.+*-]+|\b\d+px\b|^(rgb|rgba|hsl|url|scale|translate|rotate|linear-gradient|radial-gradient)\(|^data:|^[A-Z][A-Z0-9_]+$|^[a-z\d]+[-_]\w+[-_\w]*$|^[a-z]+[A-Z]\w*$/.test(s.trim());
function shown(s, file) { const t = s.trim(); if (!letters(t)) return false; const n = path.basename(file); if (LIST.no.has(t) || LIST.no.has(n + ': ' + t)) return false; if (LIST.yes.has(t) || LIST.yes.has(n + ': ' + t)) return true; if (codey(t) || /^[^;]+ [A-Z]{2} [\d.-]+ [\d.-]+;/.test(t)) return false; return /\s/.test(t) ? /^[^\p{L}]*\p{Lu}|[.!?…]["']?$|,\s/u.test(t) || ALL.has(n) : /^\p{Lu}[\p{Ll}-]+(\|\p{Lu}[\p{Ll}-]+)?[.!?…,:]*$/u.test(t); }

/* ---------- reading one file ---------- */
const kids = n => { const o = []; for (const k in n) { if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) o.push(...v.filter(x => x && typeof x.type === 'string')); else if (v && typeof v.type === 'string') o.push(v); } return o.sort((a, b) => a.start - b.start || b.end - a.end).filter((x, i, l) => !i || x.start >= l[i - 1].end); };
const flat = t => { if (!/\n/.test(t)) return t; const l = t.split('\n'); return l.map((x, i) => (i ? x.replace(/^\s+/, '') : x)).map((x, i) => (i < l.length - 1 ? x.replace(/\s+$/, '') : x)).filter(Boolean).join(' '); };
const isStr = n => n.type === 'Literal' && typeof n.value === 'string', MUTE = new Set(['querySelector', 'querySelectorAll', 'closest', 'getItem', 'setItem', 'removeItem', 'addEventListener', 'removeEventListener', 'createElement', 'getContext', 'setProperty', 'removeProperty', 'getPropertyValue', 'add', 'remove', 'toggle', 'contains', 'on', 'fire', 'persist', 'topic', 'startsWith', 'endsWith', 'has', 'dispatchEvent', 'encode', 'warn', 'error', 'log', 'Error', 'test', 'matchMedia', 'draft', 'useDraft', 'drop', 'emit', 'derive', 'H', 'kdf']);

// Goes through a file and replaces every text for people. say(text, file) gives back its number, or nothing to leave it alone.
export function translate(src, file, say) {
  const tree = Parser.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); let used = new Set();
  const F = f => { used.add(f); return f; }, J = JSON.stringify;
  const plain = n => { let o = '', p = n.start; for (const c of kids(n)) { o += src.slice(p, c.start) + gen(c, n); p = c.end; } return o + src.slice(p, n.end); };
  // A text with its outer spaces kept apart: other languages may not want them.
  const text = (s, forced) => { const t = s.trim(); if (!letters(t) || (!forced && !shown(t, file))) { if (process.env.REJECT && letters(t)) console.error(file + '\t' + esc(t)); return null; } const i = say(t, file); if (i === undefined) return null; const a = s.slice(0, s.indexOf(t)), b = s.slice(a.length + t.length); return a || b ? `${F('__w')}(${i},${J(a)},${J(b)})` : `${F('__t')}(${i})`; };
  const args = l => l.map(a => a.join ? a.join('') : a);
  // `...${x}...` and '...' + x + '...'
  const pieces = (list, forced, n) => { let m = '', a = []; for (const p of list) if (typeof p === 'string') m += p.replace(/[{}<>\\]/g, c => c === '<' || c === '>' ? c : '\\' + c); else { m += `{${a.length}}`; a.push(gen(p, n, forced)); } const bare = m.replace(/\{\d+\}/g, ' '), t = m.trim(); if (LIST.no.has(t) || /^Shanghai CN /.test(t)) return null; if (!letters(bare) || (!forced && !shown(bare.trim() || t, file) && !shown(t, file) && !(/\p{Ll}{2,} \p{Ll}{2,}/u.test(bare) && !codey(t) && !codey(bare)))) { if (process.env.REJECT && letters(bare)) console.error(file + '\t' + esc(t)); return null; } const i = say(t, file); if (i === undefined) return null; const x = m.slice(0, m.indexOf(t)), y = m.slice(x.length + t.length); return `${F('__f')}(${i},[${a.join(',')}]${x || y ? `,${J(x)},${J(y)}` : ''})`; };
  const chain = n => { const o = [], go = x => { if (x.type === 'BinaryExpression' && x.operator === '+' && hasStr(x)) { go(x.left); const r = x.right; r.type === 'BinaryExpression' && r.operator === '+' && src[r.start - 1] === '(' && hasStr(r) ? go(r) : leaf(r); } else leaf(x); }, leaf = x => { if (isStr(x)) o.push(x.value); else if (x.type === 'TemplateLiteral') x.quasis.forEach((q, i) => { o.push(q.value.cooked); if (x.expressions[i]) o.push(x.expressions[i]); }); else o.push(x); }; go(n); const r = []; for (const x of o) typeof x === 'string' && typeof r[r.length - 1] === 'string' ? r[r.length - 1] += x : r.push(x); return r; };
  const hasStr = n => n.type === 'BinaryExpression' && n.operator === '+' ? hasStr(n.left) || hasStr(n.right) : isStr(n) || n.type === 'TemplateLiteral';
  const wrap = (n, code) => { const a = src[n.start - 1], b = src[n.end]; return (/[\w$]/.test(a || '') ? ' ' : '') + code + (/[\w$]/.test(b || '') ? ' ' : ''); };
  function gen(n, parent, forced = false) {
    switch (n.type) {
      case 'ImportDeclaration': case 'ExportAllDeclaration': case 'TaggedTemplateExpression': return src.slice(n.start, n.end);
      case 'JSXElement': case 'JSXFragment': return element(n);
      case 'JSXAttribute': { const k = n.name.name && n.name.name.name ? n.name.name.name : n.name.name; if (SAFE.has(k) || !n.value) return n.value && n.value.type === 'JSXExpressionContainer' && k !== 'class' && k !== 'style' ? src.slice(n.start, n.value.start) + plain(n.value) : n.value && n.value.type === 'JSXExpressionContainer' ? src.slice(n.start, n.value.start) + quiet(n.value) : src.slice(n.start, n.end); if (isStr(n.value)) { const c = text(n.value.value, WORDY.has(k) && letters(n.value.value) && !codey(n.value.value)); return c ? src.slice(n.start, n.value.start) + `{${c}}` : src.slice(n.start, n.end); } return src.slice(n.start, n.value.start) + `{${gen(n.value.expression, n, WORDY.has(k))}}`; }
      case 'Literal': { if (typeof n.value !== 'string') return src.slice(n.start, n.end); const c = text(n.value, forced && !codey(n.value)); return c ? wrap(n, c) : src.slice(n.start, n.end); }
      case 'TemplateLiteral': { const c = pieces(chain(n), forced && !codey(n.quasis.map(q => q.value.cooked).join('0')), n); return c ? wrap(n, c) : plain(n); }
      case 'BinaryExpression': if (n.operator === '+' && hasStr(n)) { const c = pieces(chain(n), forced, n); if (c) return wrap(n, c); return plainF(n, forced); } if (['===', '!==', '==', '!=', 'in'].includes(n.operator)) return quiet(n); return plain(n);
      case 'SwitchCase': return src.slice(n.start, n.end).startsWith('default') ? plain(n) : src.slice(n.start, n.test.end) + rest(n, n.test.end);
      case 'ConditionalExpression': return src.slice(n.start, n.test.start) + gen(n.test, n) + src.slice(n.test.end, n.consequent.start) + gen(n.consequent, n, forced) + src.slice(n.consequent.end, n.alternate.start) + gen(n.alternate, n, forced) + src.slice(n.alternate.end, n.end);
      case 'LogicalExpression': return src.slice(n.start, n.left.start) + gen(n.left, n, forced && n.operator !== '&&') + src.slice(n.left.end, n.right.start) + gen(n.right, n, forced) + src.slice(n.right.end, n.end);
      case 'Property': case 'PropertyDefinition': case 'MethodDefinition': if (n.shorthand) return n.value && n.value.type === 'AssignmentPattern' ? src.slice(n.start, n.value.right.start) + gen(n.value.right, n.value) : src.slice(n.start, n.end); /* { label = 'Next' } */ return src.slice(n.start, n.value ? n.key.end : n.end) + (n.computed ? '' : '') + (n.value ? src.slice(n.key.end, n.value.start) + gen(n.value, n) + src.slice(n.value.end, n.end) : '');
      case 'MemberExpression': return n.computed && isStr(n.property) ? src.slice(n.start, n.object.start) + gen(n.object, n) + src.slice(n.object.end, n.end) : plain(n);
      case 'CallExpression': case 'NewExpression': { const c = n.callee, name = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? c.property.name : ''; if (!MUTE.has(name)) return plain(n); let o = src.slice(n.start, c.start) + gen(c, n), p = c.end; for (const a of n.arguments) { o += src.slice(p, a.start) + (isStr(a) || a.type === 'TemplateLiteral' || a.type === 'BinaryExpression' ? quiet(a) : gen(a, n)); p = a.end; } return o + src.slice(p, n.end); }
      default: return plain(n);
    }
  }
  const plainF = (n, forced) => src.slice(n.start, n.left.start) + gen(n.left, n, forced) + src.slice(n.left.end, n.right.start) + gen(n.right, n, forced) + src.slice(n.right.end, n.end);
  const rest = (n, from) => { let o = '', p = from; for (const c of n.consequent) { o += src.slice(p, c.start) + gen(c, n); p = c.end; } return o + src.slice(p, n.end); };
  // Same place, but its own strings are code. What lies deeper (a function, a piece of page) is looked at again.
  const quiet = n => { if (isStr(n)) return src.slice(n.start, n.end); if (n.type === 'JSXElement' || n.type === 'JSXFragment' || n.type === 'ArrowFunctionExpression') return gen(n, null); let o = '', p = n.start; for (const c of kids(n)) { o += src.slice(p, c.start) + quiet(c); p = c.end; } return o + src.slice(p, n.end); };

  /* ----- a piece of page ----- */
  function element(n) {
    const o = n.openingElement || n.openingFragment, c = n.closingElement || n.closingFragment, head = o.type === 'JSXOpeningElement' ? plain(o) : src.slice(o.start, o.end); if (!c) return head; const tag = o.name && o.name.name; if (tag === 'style' || tag === 'script') return src.slice(n.start, n.end);
    const m = message(n.children); if (m) return head + `{${m}}` + src.slice(c.start, c.end); let s = head; for (const k of n.children) s += child(k); return s + src.slice(c.start, c.end);
  }
  const child = k => k.type === 'JSXText' ? src.slice(k.start, k.end) : k.type === 'JSXExpressionContainer' ? k.expression.type === 'JSXEmptyExpression' ? '' : `{${gen(k.expression, k, true)}}` : gen(k, null);
  const direct = list => list.some(k => (k.type === 'JSXText' && letters(k.value)) || (k.type === 'JSXExpressionContainer' && isStr(k.expression) && letters(k.expression.value)));
  function message(list) {
    if (!direct(list)) return null; const a = []; let m = ''; const put = s => { m += s.replace(/[{}\\]/g, c => '\\' + c); };
    const run = l => { for (const k of l) { if (k.type === 'JSXText') put(flat(k.value)); else if (k.type === 'JSXExpressionContainer') { const e = k.expression; if (e.type === 'JSXEmptyExpression') continue; if (isStr(e)) { put(e.value); continue; } m += `{${a.length}}`; a.push(gen(e, k, true)); } else { const o = k.openingElement, t = o && o.name.name, i = a.length; if (o && INLINE.has(t) && k.closingElement && direct(k.children) && !k.children.some(x => x.type === 'JSXElement' && !INLINE.has(x.openingElement.name.name) && direct(x.children))) { a.push(''); m += `<${i}>`; run(k.children); m += `</${i}>`; a[i] = `c=>${plain(o)}{c}${src.slice(k.closingElement.start, k.closingElement.end)}`; } else { m += `{${i}}`; a.push(gen(k, null)); } } } };
    run(list); const t = m.trim(); if (LIST.no.has(t)) return null; const i = say(t, file); if (i === undefined) return null; const x = m.slice(0, m.indexOf(t)), y = m.slice(x.length + t.length); return a.length ? `${F('__x')}(${i},[${a.join(',')}]${x || y ? `,${J(x)},${J(y)}` : ''})` : x || y ? `${F('__w')}(${i},${J(x)},${J(y)})` : `${F('__t')}(${i})`;
  }
  const body = plain(tree); return { code: body, used: [...used] };
}

/* ---------- the whole source ---------- */
const files = () => { const o = []; for (const d of ['src', 'src/ui']) for (const f of fs.readdirSync(root + d).sort()) if (/\.jsx?$/.test(f) && !/^(lang|which|shell|crypto|bytes|gossip|ratchet|board|rtc|db|veil|phrase)\.js$/.test(f)) o.push(d + '/' + f); return o; };
const own = () => { const o = new Set(); for (const c of LANGS.slice(1)) for (const k of read(c).keys()) if (/^[\w-]+\.jsx?: /.test(k)) o.add(k); return o; };
export function scan() { const at = new Map(), all = [], where = new Map(), two = own(); const say = f => t => { const o = path.basename(f) + ': ' + t; if (two.has(o)) t = o; if (!at.has(t)) { at.set(t, all.length); all.push(t); where.set(t, []); } const w = where.get(t); if (!w.includes(f)) w.push(f); return at.get(t); }; for (const f of files()) translate(fs.readFileSync(root + f, 'utf8'), f, say(f)); return { at, all, where, say }; }
export function read(code) { const m = new Map(), l = lines(`lang/${code}.txt`); for (let i = 0; i < l.length; i++) { if (!l[i] || l[i].startsWith('#')) continue; m.set(unesc(l[i]), unesc(l[i + 1] || '')); i++; } return m; }
// The questions and flowers keep their own files, because a line there is more than a text.
export const data = () => { const b = JSON.parse(fs.readFileSync(root + 'src/bank.json', 'utf8')), f = JSON.parse(fs.readFileSync(root + 'src/flowers.json', 'utf8')); const cut = (f, a, b) => { const s = fs.readFileSync(root + f, 'utf8'), i = s.indexOf(a) + a.length; return s.slice(i, s.indexOf(b, i)); }; return { q: b.q.flatMap(q => [q[0], ...q[3].map(a => a[0])]), f: f.f.map(x => x[0]), c: cut('src/cities.js', 'RAW = `', '`').split(';').map(x => x.replace(/ [A-Z]{2} -?[\d.]+ -?[\d.]+$/, '')), w: cut('src/hotel.js', "WORDS = '", "'").split(' ') }; };

const nth = i => `q${Math.floor(i / 5) + 1}: `; // "q31: Yes" is the Yes of question 31 only, for languages that say it differently there

const own1 = x => x.replace(/^[\w-]+\.jsx?: /, ''), pick = (m, x) => m.get(x) || m.get(own1(x)); // one language may need its own word in one file while another doesn't

/* ---------- into the page ---------- */
const small = s => Buffer.from(deflateSync(Buffer.from(s), { level: 9 })).toString('base64');
// apart: where the tables go if they shouldn't be inside the script (the web page keeps each language in a block of its own).
export function lang(apart) {
  const S = scan(), D = data(), packs = {}; for (const c of LANGS.slice(1)) { const m = read(c); packs[c] = { t: S.all.map(x => pick(m, x) || 0), q: D.q.map((x, i) => m.get(nth(i) + x) || m.get(x) || 0), f: D.f.map(x => m.get(x) || 0), c: D.c.map(x => m.get('city: ' + x) || 0), w: D.w.map(x => m.get('draw: ' + x) || 0) }; }
  const P = Object.fromEntries(Object.entries(packs).map(([c, p]) => [c, small(JSON.stringify(p))])); if (apart) Object.assign(apart, P);
  return { name: 'lang', setup(b) {
    b.onLoad({ filter: /src[\\/]lang\.js$/ }, a => ({ resolveDir: root + 'src', loader: 'js', contents: fs.readFileSync(a.path, 'utf8').replace(/\/\* tables \*\/.*\/\* end \*\//s, () => `const EN = ${JSON.stringify(S.all.map(t => t.replace(/^[\w-]+\.jsx?: /, '')))}, PACK = ${apart ? '{}' : JSON.stringify(P)};`) }));
    b.onLoad({ filter: /src[\\/](ui[\\/])?[\w-]+\.jsx?$/ }, a => { const f = path.relative(root, a.path).replace(/\\/g, '/'); if (!files().includes(f)) return; const r = translate(fs.readFileSync(a.path, 'utf8'), f, S.say(f)); return { loader: f.endsWith('x') ? 'jsx' : 'js', resolveDir: path.dirname(a.path), contents: (r.used.length ? `import { ${r.used.join(', ')} } from '${f.startsWith('src/ui/') ? '../' : './'}lang.js';` : '') + r.code }; });
  } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const [, , cmd, code] = process.argv, S = scan(), D = data(), want = [...S.all, ...D.q, ...D.f, ...D.c.map(x => 'city: ' + x), ...D.w.map(x => 'draw: ' + x)];
  if (cmd === 'missing') { const m = read(code); for (const t of new Set(want)) if (!m.has(t) && !m.has(own1(t))) console.log(esc(t) + '\n'); }
  else if (cmd === 'list') for (const t of S.all) console.log(`${S.where.get(t).map(f => path.basename(f)).join()}\t${esc(t)}`);
  else if (cmd === 'strays') for (const c of LANGS.slice(1)) { const s = new Set([...want, ...want.map(own1), ...D.q.map((x, i) => nth(i) + x)]); for (const t of read(c).keys()) if (!s.has(t)) console.log(c, esc(t)); }
  else for (const c of LANGS.slice(1)) { const m = read(c), u = [...new Set(want)], n = u.filter(t => pick(m, t)).length; console.log(`${c}: ${n} of ${u.length} texts`); }
}
