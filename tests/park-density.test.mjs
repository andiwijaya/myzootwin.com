import test from 'node:test';
import assert from 'node:assert/strict';
import {longPath,stress} from './helpers/park-density.mjs';

for(const [wide,size] of [[false,10],[true,25]])test('admit '+size+' paid visitors then close and drain every lane on a '+(wide?'wide':'narrow')+' path',()=>{
    const run=stress(longPath(wide),size);
    assert.equal(run.peak,size);
    assert.equal(run.paidExits,run.paid);
    assert.equal(run.paid*10,run.coins);
    assert.ok(run.minimum>=.18);
    assert.ok(run.drain<run.deadline);
    assert.ok(run.crossed>0);
    assert.equal(run.exited,run.spawned);
    assert.ok(run.phases.includes('watch'));
});
