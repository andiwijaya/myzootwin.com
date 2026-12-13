import test from 'node:test';
import assert from 'node:assert/strict';
import { createParkLandscape,parcelFrame } from '../src/game/render3d/park-landscape.ts';
import { toScene } from '../src/game/world/scene-coordinates.ts';
import { boundsOf } from '../src/game/park/land.ts';

test('combined park scenery uses one mesh for all 15 plots, includes both corners, releases buffers on change and on close',()=>{
    const map={width:24,height:26,gate:{x:1,z:8}};
    const meadow=createParkLandscape(map);
    meadow.update([0],null);
    assert.equal(meadow.expanded(),false);
    meadow.update([0],1);
    assert.equal(meadow.expanded(),true);
    const first=meadow.group.children[0];
    let freed=0;
    first.geometry.addEventListener('dispose',()=>freed++);
    first.material.addEventListener('dispose',()=>freed++);
    meadow.update([0],1);
    assert.equal(first,meadow.group.children[0]);
    assert.equal(freed,0);
    meadow.update([0],null);
    assert.equal(freed,1);
    assert.equal(meadow.group.children.length,0);
    const owned=Array.from({length:16},(_,i)=>i);
    for(const id of owned){
        const {area,bounds}=parcelFrame(id,map),b=boundsOf(id);
        const here=toScene(b,map,0);
        assert.deepEqual(area,{...here,width:24,depth:26});
        assert.equal(bounds.min.x,here.x);
        assert.equal(bounds.min.z,here.z);
        assert.equal(bounds.max.x,here.x+24);
        assert.equal(bounds.max.z,here.z+26);
    }
    meadow.update(owned,15);
    assert.equal(meadow.group.children.length,1);
    const all=meadow.group.children[0].geometry;
    all.addEventListener('dispose',()=>freed++);
    assert.ok(all.attributes.position.count/3<4000);
    for(const attribute of Object.values(all.attributes))assert.ok(attribute.array.every(Number.isFinite));
    meadow.dispose();
    assert.equal(meadow.group.children.length,0);
    assert.equal(freed,3);
});
