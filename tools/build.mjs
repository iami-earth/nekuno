import { build } from 'esbuild'; import path from 'node:path';
const [,, inp, out, fmt = 'esm'] = process.argv; await build({ entryPoints: [inp], outfile: out, bundle: true, format: fmt, platform: 'node', loader: { '.json': 'json' }, logLevel: 'warning', external: ['node:*'] });
