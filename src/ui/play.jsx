import { useS, go, Potoo, Icon, snd } from './kit.jsx'; import * as K from '../core.js'; import { Flower } from './walk.jsx';
// Small scenes, one per game.
const Eyes = () => <svg viewBox="0 0 120 90" width="120" height="90" aria-hidden="true"><path d="M0 90V50C20 20 34 58 52 34S96 30 120 52V90Z" fill="#0C2C29" />{[[26, 58, 5], [38, 58, 5], [84, 46, 6], [98, 46, 6], [60, 70, 3.4], [68, 70, 3.4]].map(([x, y, r], i) => <circle cx={x} cy={y} r={r} fill={i < 2 ? '#A0E1D7' : i < 4 ? '#FFB078' : '#94A4E6'} class="wink" style={{ animationDelay: (i >> 1) * .9 + 's' }} />)}</svg>;
const Cards = () => <svg viewBox="0 0 110 90" width="110" height="90" aria-hidden="true"><g transform="rotate(-14 40 60)"><rect x="18" y="20" width="44" height="60" rx="9" fill="#C9516A" /></g><g transform="rotate(4 60 60)"><rect x="38" y="14" width="44" height="60" rx="9" fill="#FFF2D8" /><path d="M60 34c-9-10-20 2 0 17c20-15 9-27 0-17z" fill="#FF5F6D" /></g></svg>;
const Fire = () => <svg viewBox="0 0 100 90" width="100" height="90" aria-hidden="true"><path d="M50 78C22 76 22 50 36 36c0 10 8 11 9 4C46 24 56 20 56 8c16 14 28 32 22 50-4 14-14 20-28 20z" fill="#FF7A3A" /><path d="M50 78c-14-1-14-15-6-23c0 6 5 6 6 1c1-7 6-9 6-15c9 9 13 18 9 26c-2 8-8 11-15 11z" fill="#FFD24A" /><path d="M22 74l58 9 1-7-57-9zM80 74l-58 9-1-7 57-9z" fill="#8A5C43" /></svg>;
const Sync = () => <svg viewBox="0 0 110 80" width="110" height="80" aria-hidden="true">{[[20, 54], [50, 30], [84, 50]].map(([x, y], i) => <g><rect x={x - 11} y={y - 18} width="22" height="36" rx="5" fill="#123F38" stroke="#2E8B6A" stroke-width="2.500" /><circle cx={x} cy={y} r="7" fill="#F1FF8C" class="wink" /></g>)}</svg>;
const Leafs = () => <svg viewBox="0 0 100 80" width="100" height="80" aria-hidden="true"><path d="M14 12h60q14 0 14 14v18q0 14-14 14H40L22 72l3-14h-1Q14 58 14 46z" fill="#2E8B6A" /><path d="M42 30q1-10 11-10t10 9q0 7-9 10v4M54 51v1" stroke="#FFF2D8" stroke-width="6" stroke-linecap="round" fill="none" /></svg>;
const T = ({ t, d, a, to, args, big, cls = '' }) => <button class={'tile ' + (big ? 'hero ' : '') + cls} onClick={() => { snd.tap(); go(to, args); }}><div class="ta">{a}</div><h3>{t}</h3><p class="dim small">{d}</p></button>;
export function Play() {
  const S = useS(), n = K.nightNo(), did = (S.nights[n] || []).length, w = S.walk.n === n ? S.walk.rounds || 0 : 0, H = S.hunt.n === n ? S.hunt : { found: [] };
  return <div class="page"><h1 style="margin-bottom:14px">Play</h1><div class="tiles">
    <T big cls="lit" t="The night walk" d={w ? 'You walked tonight. Your garden is growing.' : 'A scroll that ends. Pick what feels like yours.'} to={w >= 2 ? 'garden' : 'walk'} a={<div class="row" style="gap:0">{[66, 25, 105].map((i, k) => <div style={{ margin: k === 1 ? '0 -14px 12px' : '16px 0 0', zIndex: k === 1 ? 1 : 0 }}><Flower id={(i + n * 7) % 160} size={k === 1 ? 88 : 62} /></div>)}</div>} />
    <T t="Potoo's questions" d={K.potooKnows() ? `It reads you right ${K.readable()}% of the time.` : 'It writes down your answer before you give it.'} to="deck" a={<Potoo mood="smug" size={66} />} />
    <T t="The hunt" d={H.found.length ? `${H.found.length} found tonight.` : 'Find people by warmth, in the dark.'} to="hunt" a={<Eyes />} />
    <T t="Secret cards" d="For two. Only shared yeses open." to="decks" args={{}} a={<Cards />} />
    <T t="Campfire" d="Two to eight people, one phone. The fire tells on you." to="camp" a={<Fire />} />
    <T t="Tonight's five" d={did >= 5 ? 'Done. New ones after midnight.' : 'The same five for everyone on Earth.'} to="night" a={<div class="row gap6">{[0, 1, 2, 3, 4].map(i => <i style={{ width: 19, height: 42, borderRadius: '10px 3px', background: i < did ? S.nights[n][i] ? 'var(--mango)' : 'var(--glow)' : 'var(--leaf)' }} />)}</div>} />
    <T t="Lights out" d="Phones on a table, falling into step." to="lights" a={<Sync />} />
    <T t="Questions from people" d="Answer strangers. Release your own." to="forge" a={<Leafs />} />
    <T t="Give" d="Hand Nek.uno to someone, with something sealed inside." to="give" a={<svg viewBox="0 0 90 80" width="90" height="80" aria-hidden="true"><rect x="14" y="26" width="62" height="48" rx="8" fill="#B9A1FF" /><path d="M39 26h12v48H39z" fill="#FFF2D8" /><path d="M45 26C28 4 14 18 30 26h30C76 18 62 4 45 26z" fill="#FF6B76" /></svg>} />
  </div></div>;
}
