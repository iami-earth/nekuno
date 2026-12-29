// node tools/test.mjs [name ...]  Runs the unit tests: each one is bundled first, because the app imports its question bank as JSON.
import { build } from 'esbuild'; import { spawnSync } from 'node:child_process'; import fs from 'node:fs';
const root = new URL('..', import.meta.url).pathname, names = process.argv.slice(2).length ? process.argv.slice(2) : ['net1', 'net2', 'keep', 'veil', 'seat', 'shelf', 'duet', 'page']; let bad = 0; fs.mkdirSync(root + 'build/test', { recursive: true });
for (const n of names) { const out = root + `build/test/${n}.mjs`; await build({ entryPoints: [root + `test/${n}.mjs`], bundle: true, platform: 'node', format: 'esm', outfile: out, loader: { '.json': 'json' }, logLevel: 'warning' }); console.log('\n' + n); const r = spawnSync(process.execPath, [out], { cwd: root, stdio: 'inherit' }); if (r.status) { bad++; console.log('FAILED', n); } }
console.log(bad ? `\n${bad} of ${names.length} failed` : `\nall ${names.length} passed`); process.exit(bad ? 1 : 0);
