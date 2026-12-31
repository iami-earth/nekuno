// node tools/names.mjs  Finds names that are used but never made: a missing import compiles without a word and breaks the button that needs it.
import { Parser as P } from 'acorn'; import jsx from 'acorn-jsx'; import fs from 'node:fs'; import path from 'node:path';
const Parser = P.extend(jsx()), root = new URL('../src/', import.meta.url).pathname;
const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis), 'undefined', 'arguments', ...`window document navigator location history localStorage sessionStorage indexedDB caches screen self top parent innerWidth innerHeight devicePixelRatio scrollTo scrollX scrollY visualViewport
 addEventListener removeEventListener dispatchEvent requestAnimationFrame cancelAnimationFrame requestIdleCallback matchMedia getComputedStyle getSelection alert confirm prompt open close focus print
 Image Audio Option File FileReader Node Element HTMLElement HTMLCanvasElement SVGElement NodeFilter DOMParser XMLSerializer Path2D OffscreenCanvas ImageData createImageBitmap MediaRecorder MediaStream AudioContext webkitAudioContext OfflineAudioContext BarcodeDetector
 RTCPeerConnection RTCSessionDescription RTCIceCandidate ServiceWorkerRegistration Notification IntersectionObserver ResizeObserver MutationObserver VideoEncoder VideoFrame AudioEncoder AudioData IDBKeyRange DataTransfer ClipboardItem CustomEvent PointerEvent KeyboardEvent CSS SpeechSynthesisUtterance speechSynthesis XMLHttpRequest DecompressionStream CompressionStream React Worker GLUE`.split(/\s+/)]);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : /\.jsx?$/.test(f.name) ? [path.join(d, f.name)] : []);
const bind = (p, s) => { if (!p) return; if (p.type === 'Identifier') s.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(x => bind(x.type === 'RestElement' ? x.argument : x.value, s)); else if (p.type === 'ArrayPattern') p.elements.forEach(x => bind(x, s)); else if (p.type === 'AssignmentPattern') bind(p.left, s); else if (p.type === 'RestElement') bind(p.argument, s); };
let bad = 0;
for (const f of walk(root)) {
  const src = fs.readFileSync(f, 'utf8'), tree = Parser.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }), made = new Set(), used = new Map();
  // One bag of names for the whole file: coarse, and enough to notice what no line of it ever makes.
  const go = (n, up, key) => {
    if (!n || typeof n.type !== 'string') return;
    if (/^Import.*Specifier$/.test(n.type)) return void made.add(n.local.name); if (n.type === 'ExportNamedDeclaration' && n.source) return;
    if (n.type === 'VariableDeclarator') bind(n.id, made); if (/Function|^Class/.test(n.type)) { if (n.id) made.add(n.id.name); (n.params || []).forEach(p => bind(p, made)); } if (n.type === 'CatchClause') bind(n.param, made);
    const use = x => used.has(x) || used.set(x, n.loc.start.line);
    if (n.type === 'Identifier' && !(up.type === 'MemberExpression' && key === 'property' && !up.computed) && !(/^(Property|MethodDefinition|PropertyDefinition)$/.test(up.type) && key === 'key' && !up.computed && !up.shorthand) && !(up.type === 'ExportSpecifier' && key === 'exported') && !/^(LabeledStatement|BreakStatement|ContinueStatement|MetaProperty)$/.test(up.type)) use(n.name);
    if (n.type === 'JSXIdentifier' && (key === 'name' && up.type === 'JSXOpeningElement' && /^[A-Z]/.test(n.name) || up.type === 'JSXMemberExpression' && key === 'object')) use(n.name);
    for (const k in n) { if (k === 'loc') continue; const v = n[k]; Array.isArray(v) ? v.forEach(x => go(x, n, k)) : v && typeof v === 'object' && go(v, n, k); }
  }; go(tree, {}, '');
  for (const [x, l] of used) if (!made.has(x) && !KNOWN.has(x)) { bad++; console.log(`${path.relative(root, f)}:${l}  ${x}`); }
}
console.log(bad ? `${bad} names nobody made` : 'every name is made somewhere'); process.exit(bad ? 1 : 0);
