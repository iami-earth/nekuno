// Never losing your light: the two sentences, the picture, moving to another phone, and coming back.
import * as L10 from '../lang.js'; import { useS, useState, useEffect, useRef, useMemo, Top, Icon, Qr, Bug, Potoo, go, swap, back, N, toast, snd, buzz, call, native, ask, nf, ago, device } from './kit.jsx';
import * as K from '../core.js'; import { E, b64 } from '../core.js'; import { read, sentences, mend } from '../phrase.js'; import { keepsake } from './cards.js'; import { species } from '../art.js'; import jsQR from 'jsqr';
const WHAT = { num: 'a number', adj: 'a word like "sleepy"', who: 'who it is about', verb: 'what they do', thing: 'a thing', place: 'where or when' };

/* ---------- pictures and files ---------- */
const mimeOf = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : b[0] === 0x52 && b[1] === 0x49 ? 'image/webp' : 'image/jpeg';
async function bytesOf(f) {
  if (f instanceof Uint8Array) return f;
  if (f.arrayBuffer) try { return new Uint8Array(await f.arrayBuffer()); } catch { }
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(new Uint8Array(r.result)); r.onerror = () => no(r.error); r.readAsArrayBuffer(f); });
}
async function loadImg(blob) {
  if (typeof createImageBitmap === 'function') try { const bm = await createImageBitmap(blob); if (bm && bm.width > 0 && bm.height > 0) return bm; } catch { }
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = r.result; };
    r.onerror = no; r.readAsDataURL(blob);
  });
}
// Finds the square in a photo or a saved picture (both full frame and the bottom-left keepsake corner).
export async function squareIn(blobOrBytes) {
  const blob = blobOrBytes instanceof Blob && blobOrBytes.type ? blobOrBytes : new Blob([blobOrBytes], { type: blobOrBytes instanceof Uint8Array ? mimeOf(blobOrBytes) : 'image/jpeg' });
  const i = await loadImg(blob), W = i.naturalWidth || i.width, H = i.naturalHeight || i.height;
  const tryDraw = (sx, sy, sw, sh, max) => {
    const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    const x = c.getContext('2d'); x.drawImage(i, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
    return r && r.data || null;
  };
  for (const max of [1200, 1800, 720]) { const d = tryDraw(0, 0, W, H, max); if (d) return d; }
  const d = tryDraw(0, Math.floor(H * .55), Math.ceil(W * .6), Math.ceil(H * .45), 900);
  if (i.close) try { i.close(); } catch { }
  return d;
}
// A picture made here carries everything behind its last pixel. If an app has squeezed it on the way, the square is still there.
export async function openBytes(b, blobHint) {
  const f = K.readFile(b); if (f) { goSeek({ ent: f.ent, file: f }); return true; }
  try {
    const s = await squareIn(blobHint instanceof Blob && blobHint.type ? blobHint : new Blob([b], { type: mimeOf(b) })), r = s && (K.readCode(s) || (K.lettersIn(s) && { kind: 'short' }));
    if (r && r.kind === 'me') { goSeek({ ent: r.ent }); return true; }
    if (r && r.kind === 'seed') { for (const [q, a, acc, w] of r.a || []) if (q < E.NQ && !K.S.me.ans[q]) K.answer(q, a, w, acc); toast('Those answers are part of your light now.'); return true; }
    if (s && window.__open && r) { window.__open('code', s); return true; }
  } catch (e) { console.error('openBytes', e); }
  toast('There is no Nek.uno light in that file.'); return false;
}
export async function openChosenFile(f) {
  if (!f) return false;
  toast('Reading your picture...');
  try { const b = await bytesOf(f); return await openBytes(b, f); }
  catch (e) { console.error('pickFile', e); toast('That picture could not be read.'); return false; }
}
const goSeek = a => { const t = N.stack[N.stack.length - 1]; t && (t.p === 'scan' || t.p === 'seek') ? swap('seek', a) : go('seek', a); };
let keptInput = null;
export function pickFile() {
  if (native) return call('openFile');
  if (!keptInput) {
    keptInput = document.createElement('input'); keptInput.type = 'file'; keptInput.accept = 'image/*';
    keptInput.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0'; document.body.appendChild(keptInput);
    keptInput.addEventListener('change', () => { const f = keptInput.files && keptInput.files[0]; keptInput.value = ''; if (f) openChosenFile(f); });
  }
  keptInput.value = ''; keptInput.click();
}
export async function savePicture() {
  try {
    const c = await keepsake(), jpg = new Uint8Array(await (await new Promise(f => c.toBlob(f, 'image/jpeg', .9))).arrayBuffer()), all = K.picture(jpg), name = 'Nek.uno my light.jpg'; if (native) { const uri = call('savePicture', name, b64(all)); if (uri) { K.pictureSaved(jpg, uri); toast('Saved in your gallery. It keeps itself up to date.'); } else { call('saveFile', name, b64(all), 'image/jpeg'); K.pictureSaved(jpg, null); } return true; }
    const f = new File([all], name, { type: 'image/jpeg' }); if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Picture saved with your downloads.'); } K.pictureSaved(jpg, null); return true;
  } catch (e) { if (e && e.name === 'AbortError') return false; console.error('picture', e); toast("That picture couldn't be made. Write the sentences down instead."); return false; }
}

/* ---------- the two sentences ---------- */
export const Lines = () => <div class="lines2">{K.mySentences().map(s => <p>{s}</p>)}</div>;
export const saved = () => !!(K.S.flags.pic || K.S.flags.learned);
// The last step of the beginning.
export function Last({ done }) {
  useS(); const [busy, setBusy] = useState(false), ok = saved(); return <div class="page full"><div class="col tall" style="gap:16px;padding-top:10px"><h1 style="font-size:36px">These two sentences are you.</h1><Lines /><p>If this {device} breaks, or you just want another one, type them there and your light comes back, with your answers, your letters and the people you met.</p><p class="dim small">Keep them to yourself. Whoever has them is you, and nobody can give you new ones.</p><div class="grow" />
    {ok ? <button class="btn wide" onClick={done}>Go in</button> : <><button class="btn wide" disabled={busy} onClick={async () => { setBusy(true); await savePicture(); setBusy(false); }}>{busy ? 'Drawing...' : 'Save them as a picture'}</button><div class="row gap8"><button class="btn ghost sm grow" onClick={() => { K.S.flags.learned = Date.now(); K.persist('flags'); K.earn(81); done(); }}>I wrote them down</button><button class="btn ghost sm grow" onClick={done}>Later</button></div></>}</div></div>;
}
// You, never lost: where the copies are, the sentences, and the way to another phone.
export function Safe() {
  const S = useS(), [show, setShow] = useState(false), [busy, setBusy] = useState(false), s = S.safe, w = [s.boards && `${s.boards} notice ${s.boards === 1 ? 'board' : 'boards'}`, s.friends && `${s.friends} ${s.friends === 1 ? 'phone' : 'phones'} you met`, S.flags.pic && 'a picture you saved'].filter(Boolean), say = L10.list(w);
  return <div class="page"><Top t="" /><div class="col" style="gap:20px"><h1 style="font-size:36px">Never lose your light</h1>
    <div class="panel lit"><h3>{w.length ? `Copies are on ${say}.` : S.boards || S.peers ? 'Writing the first copy...' : "No copy anywhere yet. You're offline."}</h3><p class="dim small" style="margin-top:5px">{w.length ? `Last written down ${ago(s.at)}. They are sealed: whoever holds one sees only noise, and only your two sentences open it.` : 'As soon as there is a connection, Nek.uno leaves sealed copies with volunteers and with the phones you meet.'}</p></div>
    <div class="col gap8"><h2>Two sentences open everything</h2><p class="dim small">Delete the app, drop the {device} in a lake, change to another one: say these there and you're back.</p>{show ? <Lines /> : <button class="lines2 shut" onClick={() => { setShow(true); snd.tap(); }}><b>Tap to see them</b><span class="dim small">Make sure nobody is looking over your shoulder.</span></button>}
      <div class="row gap8 wrap"><button class="btn sm" disabled={busy} onClick={async () => { setBusy(true); await savePicture(); setBusy(false); }}>{busy ? 'Drawing...' : S.flags.pic ? 'Save the picture again' : 'Save as a picture'}</button>{!S.flags.pic && !S.flags.learned && <button class="btn ghost sm" onClick={() => { S.flags.learned = Date.now(); K.persist('flags'); K.earn(81); K.bump(); toast('Good. Keep the paper somewhere safe.'); }}>I wrote them down</button>}</div><p class="dim small">The picture carries your whole light inside, letters too, so it even works with no internet{native && S.flags.pic ? '. In your gallery it keeps itself up to date' : ''}. Don't send it to anyone.</p></div>
    <button class="item" onClick={() => go('move')}><div class="grow"><b>Move to another phone</b><p class="dim small">Both phones in your hands? Scan and it's there.</p></div><Icon n="chev" /></button>
    <button class="item" onClick={() => go('return')}><div class="grow"><b>Bring in a light from elsewhere</b><p class="dim small">Replaces the one on this {device}.</p></div><Icon n="chev" /></button>
    <p class="dim small">Most boards are run by volunteers and may clean up. That's why there are several, and why the picture is worth having.</p></div></div>;
}
export function Move() { const S = useS(), q = useMemo(() => { const c = K.myCode(); return K.webBase() ? K.linkTo(c) : c; }, []); useEffect(() => { K.hurryUp(); }, []); return <div class="page full"><Top t="" /><div class="col mid" style="gap:14px"><h2>Move to another phone</h2><ol class="steps"><li>Open Nek.uno on the other phone.{K.webBase() ? ' Or point its camera at the square.' : ''}</li><li>Tap <b>I already have a light</b>, then <b>Scan</b>.</li><li>Keep this page open until it's there.</li></ol><Qr text={q} size={270} /><p class="small" style="max-width:320px">Only for your own other phone. Whoever scans this is you.</p><p class="dim small">{S.peers ? `Connected to ${S.peers} ${S.peers === 1 ? 'phone' : 'phones'}.` : S.boards ? 'Ready.' : 'No internet? Put both phones on the same Wi-Fi or hotspot.'}</p></div></div>; }

/* ---------- coming back ---------- */
function Type({ onEnt }) {
  const [t, setT] = useState(''), r = useMemo(() => read(t), [t]), put = w => { setT(mend(t, r, w)); snd.tap(); };
  return <div class="col gap8"><textarea rows={4} value={t} placeholder="Six talkative pigeons blame a sandy spoon at the picnic. ..." ref={e => e && e.setAttribute('autocorrect', 'off')} autocapitalize="sentences" autocomplete="off" spellcheck={false} onInput={e => setT(e.currentTarget.value)} style="font-size:18px" /><div class="beads" aria-hidden="true">{Array.from({ length: r.of }, (_, i) => <i class={i < r.got ? 'on' : ''} />)}</div>
    {r.ent ? <button class="btn wide" onClick={() => onEnt(r.ent)}>Look for my light</button> : r.hints.length ? <div class="col gap6"><p class="dim small">Did you mean</p><div class="chips">{r.hints.map(w => <button class="chip" onClick={() => put(w)}>{w}</button>)}</div></div> : r.got === r.of ? <p class="mango small">One word isn't right.{r.wrong.length ? ` Look again at: ${r.wrong.join(L10.comma)}.` : ' Compare them with your note, word by word.'}</p> : r.stuck ? <p class="mango small">I don't know "{r.stuck}". Here goes {WHAT[r.kind]}.</p> : t ? <p class="dim small">{r.of - r.got} words to go. Next: {WHAT[r.kind]}.</p> : null}</div>;
}
export function Return({ onSeed }) {
  useS(); const [reading, setReading] = useState(false);
  const onFile = async f => { if (!f || reading) return; setReading(true); try { await openChosenFile(f); } finally { setReading(false); } };
  useEffect(() => {
    const onPaste = e => { const it = e.clipboardData && e.clipboardData.files && e.clipboardData.files[0]; if (it) { e.preventDefault(); onFile(it); } };
    addEventListener('paste', onPaste); return () => removeEventListener('paste', onPaste);
  }, []);
  return <div class="page" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) onFile(f); }}><Top t="" /><div class="col" style="gap:20px"><h1 style="font-size:36px">I already have a light</h1><p>Any one of these brings it here.</p>
    <button class="way" onClick={() => go('scan', { mine: 1, onSeed })}><Icon n="scan" s={34} /><span><b>Scan the square</b><small>On your old phone: Me, then Never lose your light, then Move. Or on the picture you saved.</small></span></button>
    {native ? <button class="way" onClick={pickFile}><Icon n="pic" s={34} /><span><b>Open the picture</b><small>It has everything inside and needs no internet.</small></span></button>
      : <label class="way" style="position:relative;cursor:pointer"><Icon n="pic" s={34} /><span><b>{reading ? 'Reading your picture...' : 'Open the picture'}</b><small>It has everything inside and needs no internet.</small></span><input type="file" accept="image/*" onChange={e => { const f = e.currentTarget.files && e.currentTarget.files[0]; e.currentTarget.value = ''; if (f) onFile(f); }} style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer" /></label>}
    <div class="col gap8"><h3>Or type your two sentences</h3><Type onEnt={ent => goSeek({ ent })} /></div>{onSeed && <p class="dim small">Played at a campfire? The scanner takes that square too.</p>}</div></div>;
}
export function Seek({ ent, file }) {
  const S = useS(), [r, setR] = useState(null), [t, setT] = useState(0), [busy, setBusy] = useState(false), same = K.isMe(ent) && !S.moved; useEffect(() => { if (same) return; const off = K.look(ent, setR, file), c = setInterval(() => setT(x => x + 1), 1000); return () => { off(); clearInterval(c); }; }, []);
  if (same) return <div class="page full"><Top t="" /><div class="col mid" style="padding-top:60px;gap:16px"><Potoo mood="smug" size={130} /><h2>That's the light you already have here.</h2><button class="btn" onClick={() => { back(); }}>Good</button></div></div>;
  const f = r && r.found, u = r && r.light, old = !!S.me.name && !!S.flags.on && !S.moved, near = r && (r.found && r.found.full || !r.hits), wait = f && !file && !f.full && t < 6 && near !== true, bring = async () => { const go_ = async () => { setBusy(true); snd.grow(); buzz([20, 60, 20, 60, 120]); const ok = await K.bring(r).catch(e => { console.error('bring', e); return false; }); if (ok) location.reload(); else { setBusy(false); toast('That did not work. Try once more.'); } }; old ? ask('Replace the light on this ' + device + '?', `${S.me.name}'s answers and letters here will be gone, unless you saved their sentences.`, 'Replace it', go_) : go_(); };
  if (busy) return <div class="page full"><div class="col mid" style="padding-top:120px;gap:18px"><div class="ember2" /><h2>Bringing you back...</h2></div></div>;
  if (f) { const v = E.infer(K.engine(), f.ans, { kept: f.kept }).mu; return <div class="page full"><Top t="" /><div class="col mid tall" style="gap:14px"><h2>There you are.</h2><Bug v={v} id={f.id} n={f.answers} size={190} live /><h1 class="mango">{f.name || species(v).name}</h1><p>{nf(f.answers)} answers{f.talks ? `, ${nf(f.talks)} ${f.talks === 1 ? 'conversation' : 'conversations'}` : ''}. Written down {ago(f.when)}{f.on ? ` on a ${f.on}` : ''}.</p><p class="dim small">{f.full ? file ? 'Everything is in your picture. If somebody holds something newer, it will be added.' : 'Straight from your other phone, with every letter.' : `Found in ${r.hits} ${r.hits === 1 ? 'place' : 'places'}.`}</p><div class="grow" /><button class="btn wide" disabled={wait} onClick={bring}>{wait ? 'Checking for something newer...' : 'Bring it here'}</button><p class="dim small">If it still lives on another device, that one lets go of it.</p></div></div>; }
  const late = t > 14; return <div class="page full"><Top t="" /><div class="col mid" style="padding-top:20px;gap:16px"><Potoo mood={late ? 'sulk' : 'think'} size={130} cls={late ? '' : 'bob'} /><h2>{late ? 'Nobody has it at hand yet.' : 'Looking for your light...'}</h2><p class="dim">{r ? `Asked ${r.asked} notice ${r.asked === 1 ? 'board' : 'boards'} and ${r.peers} ${r.peers === 1 ? 'phone' : 'phones'} so far.` : ''}</p>
    {u && !u.gone && <div class="panel lit"><h3>But people remember you, {u.name}.</h3><p class="small" style="margin:5px 0 12px">Your public side is back: {Object.keys(u.ans).length} answers, your flowers and your words. Letters and private answers may still turn up if you wait.</p><button class="btn sm" onClick={bring}>Come back as people knew you</button></div>}
    {late && <div class="col gap8" style="text-align:left"><p>{r && !r.asked && !r.peers ? `This ${device} isn't connected to anyone. Check the internet, or join the same Wi-Fi as your old phone.` : 'Is the old phone still working? Open Nek.uno there and leave it on.'}</p><p class="dim">Leave this page open: friends who hold a copy may be asleep, and this keeps asking.</p>{native ? <button class="btn soft" onClick={pickFile}>Open my picture instead</button> : <label class="btn soft" style="position:relative;text-align:center">Open my picture instead<input type="file" accept="image/*" onChange={e => { const f = e.currentTarget.files && e.currentTarget.files[0]; e.currentTarget.value = ''; if (f) openChosenFile(f); }} style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer" /></label>}</div>}</div></div>;
}
// Another device has the light now.
export function Moved() {
  const S = useS(), m = S.moved || {}; return <div class="page full"><div class="col mid tall" style="padding-top:50px;gap:16px"><Potoo mood="sleepy" size={150} /><h1>Your light is on another {m.on === 'computer' ? 'computer' : 'phone'} now.</h1><p>It was opened there {ago(m.when || Date.now())}. One light, one place at a time.</p><p class="dim small">What you wrote here is still here and comes along if you bring it back.</p><div class="grow" /><button class="btn wide" onClick={() => go('seek', { ent: K.myEnt() })}>Bring it back here</button><button class="btn ghost wide" onClick={() => ask('Start with a new light here?', `This ${device} forgets the old one. It goes on living on the other device.`, 'Start new', async () => { await K.startOver(); location.reload(); })}>Start a new light on this {device}</button></div></div>;
}
