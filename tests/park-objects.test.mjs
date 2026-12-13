import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,OrthographicCamera,Vector3} from 'three';
import {catalog,kinds,dimensions} from '../src/game/park/catalog.ts';
import {createParkObjects,parkModel,pickLand,workFrame} from '../src/game/render3d/park-objects.ts';
import {toScene} from '../src/game/world/scene-coordinates.ts';

const map={width:24,height:26};
test('park models have finite indexed colours and stay inside the designed local plot',()=>{
    const looks=new Set();
    for(const kind of kinds){
        const g=parkModel(kind),b=g.boundingBox,design=catalog[kind];
        assert.ok(g.attributes.position.count>0&&g.attributes.position.count===g.attributes.color.count,kind);
        for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite),kind);
        assert.ok(b.min.x>=-design.width/2-.02&&b.max.x<=design.width/2+.02,kind+' x');
        assert.ok(b.min.z>=-design.depth/2-.02&&b.max.z<=design.depth/2+.02,kind+' z');
        assert.ok(b.max.y>.04);
        looks.add(JSON.stringify([g.attributes.position.array,g.attributes.color.array]));
        g.dispose();
    }
    assert.equal(looks.size,kinds.length);
});

test('orthographic taps and parcel seams select the same world cell with odd or even camera rotations',()=>{
    for(const point of [{x:-6,z:7},{x:-24,z:-26},{x:0,z:7}]){
        const frame=workFrame(point,map),p=toScene(point,map);
        const centre=frame.bounds.getCenter(new Vector3());
        assert.equal(centre.x,p.x);assert.equal(centre.z,p.z);
        const camera=new OrthographicCamera(-12,12,8,-8,.1,120);
        const canvas={getBoundingClientRect:()=>({width:900,height:600,left:40,top:70})};
        for(const n of [0,1,2,3,4,5,6,7]){
            camera.position.set(p.x+10*Math.sin(n*Math.PI/4),12,p.z+10*Math.cos(n*Math.PI/4));
            camera.lookAt(centre);camera.updateMatrixWorld();
            const pt=new Vector3(p.x,.03,p.z).project(camera);
            assert.deepEqual(pickLand({x:40+450*(1+pt.x),y:70+300*(1-pt.y)},canvas,camera,map),point);
            assert.equal(pickLand({x:0,y:300},canvas,camera,map),undefined);
        }
    }
});

test('park instances reuse batches and cached shapes, keep previews separate and dispose replaced matrices',()=>{
    const view=createParkObjects(map);
    const lots=Array.from({length:40},(_,i)=>({kind:i%2?'bench':'border',turn:i%4,x:-12,z:5,id:i+1}));
    const read=()=>lots;
    view.sync(2,read,null);
    const [world,preview]=view.group.children;
    assert.equal(world.children.length,2);
    const bench=world.children.find(c=>c.name==='bench');
    assert.equal(bench.count,20);
    let released=0;
    bench.addEventListener('dispose',()=>released++);
    bench.geometry.addEventListener('dispose',()=>released++);
    bench.material.addEventListener('dispose',()=>released++);
    const m=new Matrix4(),first=lots[1],at=toScene(first,map,0),{width,depth}=dimensions(first);
    bench.getMatrixAt(0,m);
    assert.deepEqual(new Vector3().setFromMatrixPosition(m).toArray(),[at.x+width/2,0,at.z+depth/2]);
    const ghost={target:first,lots:[first],danger:false,showModel:true};
    const fail=()=>assert.fail('stale scene rebuild');
    view.sync(2,fail,ghost);
    assert.equal(preview.children.length,3);
    const plate=preview.children[0];
    view.sync(2,fail,ghost);
    assert.equal(preview.children[0],plate);
    view.sync(2,fail,{...ghost,danger:true});
    assert.notEqual(preview.children[0].material.color.getHex(),plate.material.color.getHex());
    assert.equal(released,0);
    view.sync(3,()=>[],null);
    assert.equal(released,1);assert.equal(preview.children.length,0);assert.equal(world.children.length,0);
    view.dispose();
    assert.equal(released,3);assert.equal(view.group.children.length,0);
});

test('nursery portraits remove the obstructing roof from just one lot and restore it on exit',()=>{
    const lots=[{x:-23,z:8,kind:'nursery',turn:2,id:25},{x:-14,z:8,kind:'nursery',turn:2,id:26}];
    const models=createParkObjects(map);
    const layers=()=>{
        const list=[];
        models.group.traverse(o=>{if(o.isInstancedMesh&&o.name==='nursery')list.push([o.count,o.geometry.boundingBox.max.y])});
        return list;
    };
    try{
        models.sync(10,()=>lots,null);
        const initial=layers();assert.equal(initial.length,1);assert.equal(initial[0][0],2);assert.ok(initial[0][1]>2.5);
        models.sync(10,()=>lots,null,26);
        const split=layers();assert.equal(split.length,2);
        assert.deepEqual(split[0],[1,initial[0][1]]);
        assert.equal(split[1][0],1);assert.ok(split[1][1]<.46);
        models.sync(10,()=>lots,null,25);assert.deepEqual(layers(),[split[1],split[0]]);
        models.sync(10,()=>lots,null);assert.deepEqual(layers(),initial);
    }finally{models.dispose()}
});
