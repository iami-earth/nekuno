import { offer, reply, agree, run } from '../src/veil.js'; import { hex, rand } from '../src/bytes.js'; import assert from 'node:assert';
const A = hex(rand(32)), B = hex(rand(32)), ctx = 'test'; let t = performance.now();
const a = run(offer(ctx, A, B, { 0: 'y', 3: 'y', 5: 'q141:2', 7: 'q142:1' }, 32)), b = run(offer(ctx, B, A, { 3: 'y', 4: 'y', 5: 'q141:2', 7: 'q142:3' }, 32)); const t1 = performance.now() - t; t = performance.now();
const ra = run(reply(a.k, b.p)), rb = run(reply(b.k, a.p)), t2 = performance.now() - t; assert.deepEqual(run(agree(a.k, b.p, rb)), [3, 5]); assert.deepEqual(run(agree(b.k, a.p, ra)), [3, 5]); console.log('both learn exactly the shared ones: 3 and 5 (0, 4 and the two different answers in 7 stay unknown)');
console.log(`32 slots: making an offer ${(t1 / 2).toFixed(0)} ms, answering one ${(t2 / 2).toFixed(0)} ms, ${a.p.length} bytes each way`);
// an all-decoy hand looks the same and matches nothing, not even itself
const c = run(offer(ctx, A, B, {}, 32)), d = run(offer(ctx, B, A, {}, 32)); assert.deepEqual(run(agree(c.k, d.p, run(reply(d.k, c.p)))), []); assert.equal(c.p.length, a.p.length);
// a third person cannot use someone else's offer, and echoing gives nothing away
const E = hex(rand(32)), e = run(offer(ctx, E, A, { 0: 'y', 3: 'y' }, 32)); assert.deepEqual(run(agree(e.k, a.p, run(reply(a.k, e.p)))), []); assert.deepEqual(run(agree(a.k, a.p, a.p)), []); assert.deepEqual(run(agree(a.k, a.p, run(reply(e.k, a.p)))), []);
assert.throws(() => run(reply(a.k, new Uint8Array(64).fill(255)))); assert.throws(() => run(reply(a.k, new Uint8Array(33)))); console.log('decoys, strangers, echoes and garbage give nothing away');
