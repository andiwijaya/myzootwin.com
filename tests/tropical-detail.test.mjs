import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,SkinnedMesh,Object3D} from 'three';
import {activeDetail,economical,renderScale} from '../src/game/render3d/detail.ts';

test('Automatic close-ups borrow the nearest visible group with spatial and zoom hysteresis',()=>{
    const layers={macaw:new Group(),giraffe:new Group(),lion:new Group()};
    const bird=new SkinnedMesh(),sora=new SkinnedMesh(),invisible=new SkinnedMesh();
    bird.position.set(2,0,-1);layers.macaw.add(bird);
    sora.position.set(-2,0,-1);layers.giraffe.add(sora);
    invisible.visible=false;layers.lion.add(invisible,new Object3D());
    const nearest=(x,zoom,old=null,low=false,high=false,focus=null)=>activeDetail(low,high,focus,
        {cameraZoom:zoom,cameraFocusX:x,cameraFocusZ:-1},layers,old);
    assert.equal(activeDetail(false,false,null,undefined,layers,null),null);
    assert.equal(nearest(1,1.84),null);
    const birdKind=nearest(1,1.85);
    assert.equal(birdKind,'macaw-aviary');
    assert.equal(nearest(-.5,1.48,birdKind),birdKind);
    const next=nearest(-1,1.6,birdKind);
    assert.equal(next,'giraffe-plains');
    assert.equal(nearest(-2,1.47,next),null);
    assert.equal(nearest(-2,8,next,true,false,next),null);
    assert.equal(nearest(-2,1,null,false,true),'all');
    assert.equal(nearest(-2,1,null,false,false,'lion-savanna'),'lion-savanna');
    assert.equal(nearest(22,4,next),null);
    assert.equal(economical(next,'giraffe-plains'),false);
    assert.equal(economical(next,'macaw-aviary'),true);
    assert.equal(economical(null,'macaw-aviary'),true);
    assert.equal(economical('all','macaw-aviary'),false);
    for(const obj of [bird,sora,invisible]){obj.geometry.dispose();obj.material.dispose();}
});

test('Bound the backing store in phone studio and map, landscape, HiDPI and wide cinema without upscaling',()=>{
    for(const [w,h,low,high,close,n] of [
        [375,810,true,false,true,96000],[390,844,true,false,false,125000],
        [914,412,true,false,true,280000],[4096,2160,false,false,false,495000],
        [2560,1440,false,true,true,1540000],[880,544,true,true,false,280000]
    ]){
        const scale=renderScale(w,h,3,low,high,close);
        assert.ok(Math.abs(w*h*scale*scale-n)<1);
        assert.ok(scale>0&&scale<=3);
    }
    assert.equal(renderScale(200,160,1,false,true,false),1);
    assert.equal(renderScale(0,160,1.5,true,true,true),1);
    assert.equal(renderScale(390,844,NaN,false,true,false),1);
});
