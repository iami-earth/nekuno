// Simple OkCupid-inspired compatibility circle and omnipresent 252-questions unlock door.
import { useS, Icon, go, snd, buzz, nf } from './kit.jsx';
import * as K from '../core.js'; import { E } from '../core.js';

// Two-arc compatibility circle: solid arc = current compatibility %, pale arc + tick = max reachable with shared answers so far, full ring = 100%.
export function CompatRing({ f, n, hero = false, onClick, capOnly = false }) {
  const { cur, cap } = capOnly ? { cur: null, cap: E.ceiling(n || 0) } : E.ringOf(f, n), r = 41, C = 2 * Math.PI * r, sw = hero ? 7.5 : 9.5, px = hero ? 120 : 58;
  const a = (cap / 100) * 2 * Math.PI - Math.PI / 2, fill = cur != null && cur >= 85 ? 'var(--glow)' : 'var(--mango)';
  const inner = <svg width={px} height={px} viewBox="0 0 100 100" class="cring-svg" aria-hidden="true">
    <g transform="rotate(-90 50 50)" fill="none" stroke-width={sw}>
      <circle cx="50" cy="50" r={r} stroke="rgba(255,242,216,.08)" />
      {cap > 0 && <circle cx="50" cy="50" r={r} stroke="rgba(241,255,140,.42)" stroke-dasharray={`${(cap / 100) * C} ${C}`} />}
      {!capOnly && cur > 0 && <circle cx="50" cy="50" r={r} stroke={fill} stroke-linecap="round" stroke-dasharray={`${(cur / 100) * C} ${C}`} />}
    </g>
    {!capOnly && cur == null && <circle cx="50" cy="50" r="5" fill="var(--glow)" opacity=".8" />}
    {cap > 0 && cap < 100 && <line x1={50 + (r - (hero ? 6 : 5)) * Math.cos(a)} y1={50 + (r - (hero ? 6 : 5)) * Math.sin(a)} x2={50 + (r + (hero ? 6 : 5)) * Math.cos(a)} y2={50 + (r + (hero ? 6 : 5)) * Math.sin(a)} stroke="var(--glow)" stroke-width={hero ? '2.6' : '2.2'} stroke-linecap="round" />}
    <text x="50" y={hero && cap > 0 ? 48 : 56} text-anchor="middle" fill="var(--coco)" font-family="'Sansita',system-ui" font-weight="700" font-size={hero ? 27 : 26}>{capOnly ? `${cap}%` : cur == null ? '?' : `${cur}%`}</text>
    {hero && cap > 0 && <text x="50" y="66" text-anchor="middle" fill="var(--glow)" font-family="'Aleg',system-ui" font-weight="700" font-size="11.5">{capOnly ? 'max cap' : cap < 100 ? `max ${cap}%` : 'full'}</text>}
  </svg>;
  const body = <div class={'cring' + (hero ? ' hero' : '')} data-testid="compat-ring" data-score={cur == null ? '' : cur} data-max={cap} data-common={n || 0}>
    {inner}
    {!hero && <span class="cring-sub">{capOnly ? 'max' : cur == null ? 'open' : cap < 100 ? `max ${cap}%` : 'full'}</span>}
  </div>;
  return onClick ? <button class="cring-btn" onClick={onClick} aria-label={capOnly ? `Match circles cap at ${cap}%` : cur == null ? 'Open your compatibility circle' : `${cur}% fit, max ${cap}% with ${n} shared answers`}>{body}</button> : body;
}

// Mini cap ring used consistently across Home and People AnswerDoor (same pale-unlocked / dark-locked visual language as CompatRing).
function CapMini({ cap, size = 56 }) {
  const r = 41, C = 2 * Math.PI * r, a = (cap / 100) * 2 * Math.PI - Math.PI / 2;
  return <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <g transform="rotate(-90 50 50)" fill="none" stroke-width="10">
      <circle cx="50" cy="50" r={r} stroke="rgba(255,242,216,.08)" />
      {cap > 0 && <circle cx="50" cy="50" r={r} stroke="rgba(241,255,140,.44)" stroke-dasharray={`${(cap / 100) * C} ${C}`} />}
    </g>
    {cap > 0 && cap < 100 && <line x1={50 + (r - 5) * Math.cos(a)} y1={50 + (r - 5) * Math.sin(a)} x2={50 + (r + 5) * Math.cos(a)} y2={50 + (r + 5) * Math.sin(a)} stroke="var(--glow)" stroke-width="2.4" stroke-linecap="round" />}
    <text x="50" y="49" text-anchor="middle" fill="var(--coco)" font-family="'Sansita',system-ui" font-weight="700" font-size="26">{cap}%</text>
    <text x="50" y="66" text-anchor="middle" fill="var(--glow)" font-family="'Aleg',system-ui" font-weight="700" font-size="11.5">max</text>
  </svg>;
}

// Omnipresent, calm, live-state entry point to the 252 questions (unlocking compatibility circles + dew for bug clothes & room furniture).
export function AnswerDoor({ variant = 'home' }) {
  const S = useS(), n = K.answered(), total = E.NQ, left = Math.max(0, total - n), cap = E.ceiling(n), { has, of } = K.dewLeft(), coc = K.cocoons(), rem = Math.max(1, of - has), bite = n < 12 ? Math.min(6, 12 - n) : Math.min(6, left);
  if (!left && !coc) return null;
  const openDeck = () => { snd.tap(); buzz(6); go('deck'); }, openCoc = () => { snd.tap(); buzz(8); go('cocoon'); };
  if (variant === 'people') {
    return <div class="panel adoor-slim col gap8" data-testid="answer-door">
      <div class="row gap10" style="align-items:center">
        <button class="adoor-ring" onClick={openDeck} aria-label={`Match circles cap at ${cap}%`}><CapMini cap={cap} size={46} /></button>
        <div class="grow" style="min-width:0">
          <b style="font:700 17px/1.15 'Sansita';display:block">{`Match circles cap at ${cap}%`}</b>
          <p class="dim small" style="line-height:1.28;margin-top:2px">{`${nf(n)} of ${total} answered. ${coc ? 'A cocoon is ready for clothes or room furniture.' : `${rem} more ${rem === 1 ? 'answer unlocks' : 'answers unlock'} clothes or furniture.`}`}</p>
        </div>
      </div>
      <div class="row gap8">
        {left > 0 && <button class="btn sm grow" onClick={openDeck}>{`Answer ${bite} more`}</button>}
        {coc > 0 && <button class="btn soft sm" onClick={openCoc}>Open cocoon</button>}
      </div>
    </div>;
  }
  if (variant === 'play') {
    return <div class="panel lit adoor" data-testid="answer-door" style="margin-bottom:14px">
      <div class="row gap12" style="align-items:center">
        <button class="adoor-ring" onClick={openDeck} aria-label={`Match circles cap at ${cap}%`}><CapMini cap={cap} size={58} /></button>
        <div class="grow">
          <p class="small mango" style="font-weight:800">{`${nf(n)} of ${total} questions`}</p>
          <h2 style="margin-top:2px;font-size:21px;line-height:1.15">Unlock matches, clothes & furniture</h2>
          <p class="dim small" style="margin-top:4px">{`Raises match circles past ${cap}% and unlocks bug clothes and room furniture (${coc ? 'cocoon ready now' : `${rem} to next cocoon`}).`}</p>
        </div>
      </div>
      <div class="row gap8 wrap" style="margin-top:12px">
        {left > 0 && <button class="btn sm grow" onClick={openDeck}>{`Answer ${bite} more`}</button>}
        {coc > 0 && <button class="btn soft sm" onClick={openCoc}>{coc === 1 ? 'Open cocoon' : `Open cocoons (${coc})`}</button>}
      </div>
    </div>;
  }
  // Home hero card (slot 1 right after Waiting)
  return <div class="panel lit adoor" data-testid="answer-door">
    <div class="row gap12" style="align-items:center">
      <button class="adoor-ring" onClick={openDeck} aria-label={`Match circles cap at ${cap}%`}><CapMini cap={cap} size={62} /></button>
      <div class="grow">
        <p class="small mango" style="font-weight:800">{`${nf(n)} of ${total} questions`}</p>
        <h2 style="margin-top:2px;font-size:21px;line-height:1.15">Open your match circles</h2>
        <p class="dim small" style="margin-top:4px">{`Your circles cap at ${cap}% right now. Answer more to unlock higher matches, bug clothes and room furniture.`}</p>
      </div>
    </div>
    <div class="row gap8 wrap" style="margin-top:12px">
      {left > 0 && <button class="btn sm grow" onClick={openDeck}>{`Answer ${bite} more`}</button>}
      {coc > 0 && <button class="btn soft sm" onClick={openCoc}>{coc === 1 ? 'Open cocoon' : `Open cocoons (${coc})`}</button>}
    </div>
  </div>;
}
