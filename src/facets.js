// 24 hidden dials. Every answer in the bank nudges a few of them.
// [key, low pole, high pole, low adjective, high adjective, low noun, high noun, low latin, high latin]
export const FACETS = [
 ['crw','Hearth','Crowd','Quiet','Open-door','Lighthouse','Bonfire','solitaria','gregaria'],
 ['wan','Familiar','Unknown','Homegrown','Restless','Homebird','Compass','domestica','vagans'],
 ['ord','Improviser','Planner','Improvised','Meticulous','Jazz Solo','Clockmaker','fortuita','ordinata'],
 ['ten','Thick skin','Soft heart','Prickly','Tender','Cactus','Soft Landing','aculeata','tenera'],
 ['sto','Calm water','Weather','Unshakeable','Stormy','Still Lake','Thunderstorm','tranquilla','tempestiva'],
 ['blu','Diplomat','Straight-talker','Tactful','Blunt','Diplomat','Arrow','suavis','directa'],
 ['mer','Own space','Intertwined','Independent','Devoted','Island','Ivy','insularis','hederacea'],
 ['tru','Guarded','Open','Guarded','Trusting','Locked Garden','Open Window','clausa','aperta'],
 ['mys','Skeptic','Mystic','Skeptical','Moonstruck','Microscope','Moon-reader','empirica','arcana'],
 ['roo','Rule-breaker','Tradition','Unruly','Deep-rooted','Loose Cannon','Old Tree','rebellis','antiqua'],
 ['dri','Content','Driven','Unhurried','Relentless','Hammock','Engine','lenta','ardens'],
 ['sil','Earnest','Silly','Earnest','Ridiculous','Straight Face','Court Jester','sincera','ridicula'],
 ['drk','Sunny humour','Dark humour','Sunny','Wicked','Daisy','Raven','solaris','tenebrosa'],
 ['abs','Hands-on','Head in ideas','Down-to-earth','Dreaming','Toolbox','Daydreamer','terrestris','nubivaga'],
 ['sen','Restrained','Sensual','Austere','Velvet','Monk','Feast','austera','mellita'],
 ['spe','Saver','Spender','Thrifty','Lavish','Squirrel','Fountain','parca','prodiga'],
 ['nes','Free','Nesting','Untethered','Nesting','Kite','Nest-builder','libera','familiaris'],
 ['cau','Pragmatist','Idealist','Pragmatic','Hopeful','Realist','World-fixer','pragmatica','utopica'],
 ['ris','Careful','Daring','Careful','Daring','Seatbelt','Cliff-diver','cauta','audax'],
 ['owl','Lark','Night owl','Sunrise','Midnight','Rooster','Night Owl','matutina','noctivaga'],
 ['lea','Co-pilot','Captain','Easygoing','Commanding','Co-pilot','Captain','comitans','regalis'],
 ['wil','City','Wild','Neon','Wild','Street Lamp','River','urbana','silvestris'],
 ['fig','Peacekeeper','Sparring','Peaceful','Fiery','White Flag','Sparring Partner','pacifica','pugnax'],
 ['scr','Offline','Online','Offline','Electric','Paper Letter','Satellite','analogica','electrica'],
];
export const K = FACETS.length;
export const FI = Object.fromEntries(FACETS.map((f, i) => [f[0], i]));

// What people come here to find, and how much each dial matters for it.
// Starting assumptions, not laws: private feedback after real conversations moves them.
export const SEEK = {
  love:  { name: 'Someone to love', short: 'Love', tag: 'Love', w: { nes:2, mer:1.6, roo:1.2, mys:1.1, cau:1.1, sen:1.2, spe:.9, tru:1, fig:.9, sil:1, wan:.9, ord:.7, owl:.5, dri:.7 } },
  light: { name: 'Something light', short: 'Light', tag: 'Something light', w: { sen:2, sil:1.4, ris:1, mer:1.2, blu:1, owl:.6, roo:.8, nes:.3, dri:.3, spe:.4 } },
  friend:{ name: 'A real friend', short: 'Friend', tag: 'Friends', w: { sil:1.6, drk:1.4, abs:1.2, crw:1.1, blu:1, ten:1.1, tru:1.1, wan:.9, cau:.9, nes:.3, sen:.4, spe:.5 } },
  talk:  { name: 'Talk until 4 a.m.', short: 'Talk', tag: 'Long talks', w: { abs:2, owl:1.2, tru:1.4, mys:1.1, drk:1, blu:1, sto:1, fig:.9, nes:.2, spe:.2, ord:.3, wil:.5 } },
  make:  { name: 'Make something together', short: 'Make', tag: 'Making things', w: { dri:2, abs:1.3, ord:1.2, ris:1.1, lea:1.3, fig:1, blu:1.1, scr:.9, spe:.7, nes:.2, sen:.2, owl:.6 } },
  roam:  { name: 'Go places', short: 'Roam', tag: 'Going places', w: { wan:2, ris:1.6, wil:1.4, spe:1.3, ord:1.2, crw:1, owl:.8, sen:.7, sto:.8, nes:.2, roo:.4, scr:.6 } },
};
export const SEEK_KEYS = Object.keys(SEEK);
