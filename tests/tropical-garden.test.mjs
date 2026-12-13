import assert from 'node:assert/strict';
import test from 'node:test';
import {Bone,BoxGeometry,Group,Mesh,MeshStandardMaterial,OrthographicCamera,Skeleton,SkinnedMesh,Vector3,Vector4} from 'three';
import {zebraCodecFixture} from './helpers/zebra-v5-fixture.mjs';
import {createHabitatLandscape} from '../src/game/render3d/habitat-landscape.ts';
import {createHabitatRenderMask} from '../src/game/render3d/habitat-focus.ts';
import {createSightlines,coverAt} from '../src/game/render3d/sightlines.ts';
import {createContactShade} from '../src/game/render3d/contact-shade.ts';
import {createTropicalDiorama} from '../src/game/render3d/tropical-diorama.ts';
import {createPathScene} from '../src/game/render3d/path-scene.ts';

// The codec fixture supplies cell topology here. Motion and consumption require actual simulation events.
test('Five independent gardens preserve the world, use stable vertex paint and rebuild only affected geometry',()=>{
    const world=zebraCodecFixture().world,before=structuredClone(world);
    const garden=createHabitatLandscape();
    let releases=0;
    garden.sync(world);
    assert.equal(garden.inspect().beds,6);
    const first=[...garden.group.children];
    const triangles=garden.inspect().triangles;
    assert.ok(triangles>5000&&triangles<32000,triangles);
    for(const mesh of first){
        const g=mesh.geometry;
        g.addEventListener('dispose',()=>releases++);
        for(const attr of ['position','normal','color'])assert.ok(g.getAttribute(attr).array.every(Number.isFinite),attr);
        if(mesh.name!=='verge')assert.ok(g.boundingBox.min.y>=.05);
    }
    garden.sync(structuredClone(world));
    assert.equal(garden.inspect().revision,6);
    assert.deepEqual(first,garden.group.children);
    for(const home of world.habitats){
        garden.display(home,false);
        const visible=()=>garden.group.children.filter(o=>o.visible).map(o=>o.name);
        assert.deepEqual(visible(),[home.id,'verge']);
        garden.display(home,true);
        assert.deepEqual(visible(),[home.id]);
        garden.display(null,false);
        assert.equal(visible().length,6);
    }
    assert.deepEqual(world,before);
    const changed=structuredClone(world);
    changed.resources[0].stock++;
    garden.sync(changed);
    assert.equal(releases,0,'stock is not a geometry layout change');
    const home=changed.habitats.pop();
    changed.resources=changed.resources.filter(r=>r.habitatId!==home.id);
    garden.sync(changed);
    assert.equal(releases,2,'removed bed and replaced outer verge');
    garden.sync(world);
    for(const mesh of first){
        const restored=garden.group.getObjectByName(mesh.name);
        for(const attr of ['position','color'])assert.deepEqual(restored.geometry.getAttribute(attr).array,mesh.geometry.getAttribute(attr).array);
    }
    garden.dispose();garden.dispose();garden.sync(world);
    assert.equal(releases,6);
    assert.equal(garden.inspect().beds,0);
});
test('Focused paths are visual context only, with no expanded click ownership',()=>{
    const w=zebraCodecFixture().world,root=new Group(),d=createTropicalDiorama(w);
    const p=createPathScene(d.catalog),mask=createHabitatRenderMask();
    p.sync(w);root.add(d.group,p.group);
    const home=w.habitats[0],path=w.tiles.find(t=>t.path);
    const id=d.catalog.identities.get('tile-'+path.cell.x+'-'+path.cell.z);
    const h=d.catalog.identities.get('tile-'+home.cells[0].x+'-'+home.cells[0].z);
    const keys=[...d.catalog.identities.keys()];
    mask.set(home,w);
    mask.apply(root,d.catalog,w,[],[d.group,p.group]);
    assert.equal(p.group.children[0].visible,true);
    assert.equal(p.material.clippingPlanes,null);
    assert.equal(mask.allows(id,w),false);
    assert.equal(mask.allows(h,w),true);
    assert.equal(mask.allows(h,w,{x:400,z:0}),false);
    mask.set(null,w);
    assert.equal(mask.allows(id,w),true);
    assert.deepEqual([...d.catalog.identities.keys()],keys);
    p.dispose();p.geometry.dispose();p.material.dispose();mask.dispose();
    for(const g of d.geometries)g.dispose();
    for(const m of d.materials)m.dispose();
});

test('Cover applies exclusively in front of a target and inside its projected radius',()=>{
    const target=new Vector4(.4,.2,-52,.5);
    assert.equal(coverAt(new Vector3(.4,.2,-54),target),1,'behind');
    assert.equal(coverAt(new Vector3(.4,.2,-52),target),1,'at contact');
    assert.equal(coverAt(new Vector3(.91,.2,-50),target),1,'beside');
    assert.equal(coverAt(new Vector3(.4,.2,-50),target),.1);
    const soft=coverAt(new Vector3(.84,.2,-50),target);
    assert.ok(soft>.1&&soft<1);
});
test('One shadow pool follows an independent resident. Edit, loss of focus and disposal restore full coverage',()=>{
    const camera=new OrthographicCamera(-5,5,5,-5,.1,200);
    camera.position.set(4,3,2);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const shade=createContactShade(),guard=createSightlines(),layer=new Group();
    const fence=new Mesh(new BoxGeometry(),new MeshStandardMaterial()),before=fence.material.onBeforeCompile;
    const wall=new Group();wall.add(fence);
    const rig=new SkinnedMesh(new BoxGeometry(),new MeshStandardMaterial());
    const bones=['body','head'].map(name=>{const b=new Bone();b.name=name;return b;});
    rig.add(...bones);rig.bind(new Skeleton(bones));rig.position.y=.079;
    layer.add(rig);layer.updateMatrixWorld(true);
    const layers={macaw:layer};
    guard.track(wall);guard.track(wall);
    assert.equal(guard.inspect().materials,1);
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
    fence.material.onBeforeCompile(shader,{});
    assert.match(shader.vertexShader,/vCreekView=mvPosition/);
    assert.match(shader.fragmentShader,/dp.z>/);
    for(const [scope,edit,targets,shadows] of [
        ['macaw-aviary',false,2,1],['macaw-aviary',true,0,1],
        ['lion-savanna',false,0,0],['macaw-aviary',false,2,1],[null,false,0,1]
    ]){
        guard.update(camera,layers,scope,edit);
        shade.update(layers,scope,true);
        assert.equal(shader.uniforms.creekCount.value,targets);
        assert.equal(shade.mesh.count,shadows);
        assert.equal(fence.visible,true);
    }
    guard.dispose();guard.dispose();shade.dispose();shade.dispose();
    assert.equal(guard.inspect().materials,0);
    assert.equal(fence.material.onBeforeCompile,before);
    assert.equal(shade.mesh.count,0);
    for(const m of [fence,rig]){m.geometry.dispose();m.material.dispose();}
    rig.skeleton.dispose();
});
