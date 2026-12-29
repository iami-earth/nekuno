// The QR reader brings a table of 7,000 Japanese characters for a kind of code Nek.uno never makes. Without it the page is a tenth lighter.
import fs from 'node:fs';
export const slim = { name: 'slim', setup(b) { b.onLoad({ filter: /jsQR\.js$/ }, a => { const s = fs.readFileSync(a.path, 'utf8'), t = s.replace(/exports\.shiftJISTable = \{[^}]*\};/, 'exports.shiftJISTable = {};'); if (t.length > s.length - 50000) throw new Error('jsQR has changed: the table was not found'); return { contents: t, loader: 'js' }; }); } };
