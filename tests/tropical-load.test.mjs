import test from 'node:test';
import assert from 'node:assert/strict';
import {assetsSettled} from '../src/game/render3d/glb/animal-library.ts';

test('Template notifications do not release the scene until all owners finish, fail closed on incomplete loads and reopen after retry',()=>{
    let ready=false,draws=0;
    const owners=[14,7,16].map(count=>({count,failed:false,settled(){return !this.failed&&this.count===0;}}));
    const update=()=>{if(assetsSettled(ready,...owners))draws++;};
    assert.ok(!assetsSettled(true));
    update();ready=true;update();
    for(const owner of owners){
        while(owner.count){
            update();assert.equal(draws,0);
            owner.count--;update();
        }
    }
    assert.equal(draws,1);
    assert.equal(assetsSettled(false,...owners),false);
    assert.equal(assetsSettled(true,...owners,undefined),false);
    for(const owner of owners){
        owner.failed=true;update();owner.failed=false;
        owner.count++;update();owner.count--;assert.ok(assetsSettled(true,...owners));
    }
    assert.equal(draws,1);
    update();assert.equal(draws,2);
});
