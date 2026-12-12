import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,BoxGeometry,Group,Mesh,MeshStandardMaterial,OrthographicCamera,Skeleton,SkinnedMesh,Vector3} from 'three';
import {createSightlines} from '../src/game/render3d/sightlines.ts';
import {createHabitatLandscape} from '../src/game/render3d/habitat-landscape.ts';
import {zebraCodecFixture} from './helpers/zebra-v5-fixture.mjs';

test('Focus draws only its own verge and returns to one complete batch. Hidden beds and edit states do not claim another port',()=>{
    const land=createHabitatLandscape(),world=zebraCodecFixture().world;
    try{
        land.sync(world);
        const border=land.group.getObjectByName('verge'),g=border.geometry,all=g.getAttribute('position').count;
        let n=0;
        for(const home of world.habitats){
            land.display(home,false);
            assert.equal(g.drawRange.start,n);
            n+=g.drawRange.count;
            assert.ok(g.drawRange.count>=0&&n<all);assert.equal(n%3,0);
            land.display(home,true);assert.equal(border.visible,false);
            land.display(null,false);assert.ok(border.visible);
            assert.equal(g.drawRange.start,0);assert.equal(g.drawRange.count,Infinity);
        }
        assert.ok(n>0&&n<all);
    }finally{land.dispose();}
});
test('Smooth foreground transparency follows the rendering camera, excludes the feeder and restores opaque and glass surfaces',()=>{
    const root=new Group(),roof=new Group();roof.name='shade-roof';root.add(roof);
    const original=new MeshStandardMaterial(),glass=new MeshStandardMaterial({transparent:true,opacity:.3});
    const wall=new Mesh(new BoxGeometry(),original),gap=new Mesh(new BoxGeometry(),glass);
    const feeder=new Mesh(new BoxGeometry(),new MeshStandardMaterial());
    root.add(feeder);roof.add(wall,gap);
    const rig=new SkinnedMesh(new BoxGeometry(),new MeshStandardMaterial()),layers={lion:new Group()};
    const bones=['body','head'].map(name=>{const b=new Bone();b.name=name;return b;});
    rig.add(...bones);rig.bind(new Skeleton(bones));
    rig.position.set(.95,.7,1.6);layers.lion.add(rig);layers.lion.updateMatrixWorld(true);
    const guard=createSightlines(),old=original.onBeforeCompile;
    try{
        guard.track(root,true);assert.equal(guard.inspect().materials,2);
        const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>\n#include <opaque_fragment>'};
        original.onBeforeCompile(shader,{});
        assert.match(shader.fragmentShader,/gl_FragColor.a \*= creekAlpha/);
        assert.doesNotMatch(shader.fragmentShader,/\bdiscard\b/);
        const a=new OrthographicCamera(-5,5,5,-5,.1,100);
        const b=a.clone();
        a.position.set(4,5,-7);a.lookAt(0,0,0);a.updateMatrixWorld();
        b.position.set(1,2,12);b.lookAt(0,0,0);b.updateMatrixWorld();
        for(let i=0;i<20;i++){
            guard.update(a,layers,'lion-savanna',false);
            assert.equal(original.transparent,true);
            assert.equal(feeder.material.transparent,false);
            assert.equal(glass.opacity,.3);
            for(const camera of [a,b]){
                guard.project(camera);
                const expected=new Vector3(.95,.7,1.6).applyMatrix4(camera.matrixWorldInverse);
                const actual=shader.uniforms.creekSubjects.value[0];
                assert.ok(new Vector3().copy(actual).distanceTo(expected)<1e-7);
            }
            guard.update(a,layers,'lion-savanna',true);
            assert.equal(original.transparent,false);assert.ok(glass.transparent);
            guard.update(a,layers,null,false);
            assert.equal(guard.inspect().subjects,0);
        }
        guard.update(b,layers,'lion-savanna',false);
        guard.dispose();assert.equal(original.transparent,false);assert.equal(original.onBeforeCompile,old);
    }finally{
        guard.dispose();
        for(const m of [rig,wall,gap,feeder]){m.geometry.dispose();m.material.dispose();}
        rig.skeleton.dispose();
    }
});
