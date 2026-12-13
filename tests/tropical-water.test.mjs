import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,MeshStandardMaterial,SkinnedMesh,Vector3} from 'three';
import {elephantHome,elephantHerd,elephantProps} from './fixtures/elephant-home.mjs';
import {stepElephantCare} from '../src/game/animals/elephants/care-simulation.ts';
import {createElephantResidentsScene} from '../src/game/render3d/elephant-residents-scene.ts';
import {waterContact,createWaterEffects,wetAmount} from '../src/game/render3d/elephant/water-effects.ts';
import {sceneOrigin} from '../src/game/world/scene-coordinates.ts';

const tick=s=>{s.tick++;s.gameTimeMs=s.tick*100;stepElephantCare(s);};
test('Both animals make physical contact, lift water, spray only at the pond, and naturally dry',t=>{
    const s=elephantHome({pond:true}),scene=createElephantResidentsScene({identities:new Map(),bounds:new Map(),batches:[]});
    const {x,z}=sceneOrigin(s.world),seen=new Map(),peaks={rings:0,drops:0,wet:0};
    try{
        let dryTime=Infinity;
        for(let i=0;i<1800;i++){
            tick(s);
            const actors=elephantHerd(s),props=elephantProps(s);
            const working=actors.filter(a=>['bathe','drink','spray'].includes(a.currentBehavior));
            if(!working.length&&dryTime===Infinity)continue;
            const previous=JSON.stringify(actors);
            scene.sync(actors,s.world.width,s.world.height,props);
            scene.update(1,s.gameTimeMs,false);
            assert.equal(previous,JSON.stringify(actors));
            const {waterRings,liftingDrops,wetSkins}=scene.inspect();
            peaks.rings=Math.max(peaks.rings,waterRings);
            peaks.drops=Math.max(peaks.drops,liftingDrops);
            peaks.wet=Math.max(peaks.wet,wetSkins);
            assert.ok(waterRings<=4&&liftingDrops<=8&&wetSkins<=2);
            for(const a of working){
                const mesh=scene.group.getObjectByName(a.id);
                const b=mesh.skeleton.bones.find(b=>b.name==='trunk7');
                const tip=b.localToWorld(new Vector3(0,.015,.06));
                const resource=props.find(r=>r.id===a.targetResourceId);
                const contact=waterContact(a,resource,tip,x,z),id=a.id+'-'+a.currentBehavior;
                if(contact&&waterRings&&!seen.has(id)&&a.currentBehavior!=='spray'){
                    seen.set(id,{y:tip.y,surface:contact.y-.004,left:a.motion.ticksLeft});
                }
                if(a.currentBehavior==='spray'&&scene.inspect().elephantSprayCount>0&&wetSkins){
                    dryTime=s.gameTimeMs+7300;
                    seen.set(id,{time:s.gameTimeMs});
                }
            }
            if(seen.size===6&&s.gameTimeMs>=dryTime){assert.equal(wetSkins,0);break;}
        }
        t.diagnostic(JSON.stringify({peaks,actions:Object.fromEntries(seen),dryTime,actual:s.gameTimeMs}));
        assert.equal(seen.size,6);assert.ok(s.gameTimeMs>=dryTime);
        assert.ok(peaks.drops>0&&peaks.rings>0&&peaks.wet>0);
        scene.sync([],12,18,[]);scene.update(1,s.gameTimeMs,false);
        assert.equal(scene.inspect().wetSkins,0);
    }finally{scene.dispose();scene.dispose();}
});
test('A dry source, missed approach, wrong identity or airborne tip never starts a wave. A single portion does',()=>{
    const s=elephantHome({pond:true});
    for(let i=0;i<1800&&!elephantHerd(s).some(a=>a.currentBehavior==='drink');i++)tick(s);
    const a=elephantHerd(s).find(a=>a.currentBehavior==='drink');
    const r={...elephantProps(s).find(r=>r.id===a.targetResourceId),stock:1};
    const tip=new Vector3(r.cell.x+.5,.079+.15+.12/r.capacity,r.cell.z+.5);
    for(const [actor,source,p] of [[a,undefined,tip],[a,{...r,stock:0},tip],[a,{...r,kind:'elephant-pond'},tip],
        [a,{...r,habitatId:'other'},tip],[a,{...r,id:'other'},tip],[a,{...r,capacity:0},tip],
        [a,{...r,approaches:[]},tip],[{...a,currentBehavior:'rest'},r,tip],[{...a,target:null},r,tip],
        [a,r,tip.clone().setY(.9)],[a,r,tip.clone().setX(64)],[a,r,tip.clone().setZ(NaN)]]){
        assert.equal(waterContact(actor,source,p,0,0),null);
        assert.ok(waterContact(a,r,tip,0,0));
    }
});
test('Paused waves, low detail, reduced motion, per-resident drying, LOD handoff and idempotent release',()=>{
    const group=new Group(),water=createWaterEffects(group);
    const base=new MeshStandardMaterial({roughness:.94}),mesh=new SkinnedMesh(undefined,base);
    const a={id:'elephant-nara',currentBehavior:'bathe',targetResourceId:'p',target:{x:1,z:2},position:{x:1,z:2},habitatId:'home'};
    const r={kind:'elephant-pond',cell:{x:2,z:3},id:'p',capacity:8,stock:1,approaches:[a.position],habitatId:'home'};
    const tip=new Vector3(2.5,.166,3.5);
    function paint(ms,verified=true,spraying=false,reduced=false,low=false){
        water.begin();water.sample(a,r,mesh,tip,0,0,ms,verified,spraying,reduced,low);water.end();return water.inspect();
    }
    assert.equal(paint(0,false).waterRings,0);
    assert.equal(paint(0).waterRings,1);
    assert.equal(paint(300).waterRings,2);
    const matrix=group.children[0].instanceMatrix.array.slice();
    assert.equal(paint(300).waterRings,2);
    assert.deepEqual(group.children[0].instanceMatrix.array,matrix);
    assert.equal(paint(300,true,false,false,true).waterRings,1);
    assert.equal(paint(1300).waterRings,0);
    a.currentBehavior='spray';tip.y=1;
    assert.equal(paint(1500).liftingDrops,1);
    assert.equal(paint(1600,true,true,true).liftingDrops,0);
    const wet=mesh.material;
    assert.notEqual(wet,base);assert.equal(base.roughness,.94);
    assert.ok(wet.roughness<.4);
    let released=0;wet.addEventListener('dispose',()=>released++);
    water.remove(a.id,true);
    assert.equal(mesh.material,base);assert.equal(released,1);
    assert.equal(paint(5200).wetSkins,1);assert.equal(wetAmount(5200,1600),.5);
    assert.ok(mesh.material.roughness>.5&&mesh.material.roughness<.94);
    assert.equal(paint(8800).wetSkins,0);assert.equal(mesh.material,base);
    water.dispose();water.dispose();assert.equal(released,1);
    assert.equal(group.children.length,0);
    mesh.geometry.dispose();base.dispose();
});
