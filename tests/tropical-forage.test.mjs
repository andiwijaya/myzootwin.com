import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,MeshStandardMaterial,Vector3} from 'three';
import {contract} from '../art/animals/v01/mammals.mjs';
import {createForage,portPriority} from '../src/game/render3d/glb/forage.ts';
import {giraffePose} from '../src/game/render3d/giraffe/residents-scene.ts';
import {zebraPose} from '../src/game/render3d/zebra/residents-scene.ts';
import {boneContact} from '../src/game/render3d/glb/articulation.ts';
import {ZEBRA_GROUND} from '../src/game/animals/zebras/rules.ts';
const from=(id,action,position={x:2,z:3})=>({
    id,name:id.split('-')[1],currentBehavior:action,position,habitatId:'home',targetResourceId:'c',target:position,
    motion:{phase:action,ticksLeft:18,heading:0,lastStep:{x:0,z:0},distanceWalked:0,sequence:0}
});
for(const high of [true,false]){
 const species=high?'giraffe':'zebra',action=high?'browse':'graze',id=high?'giraffe-sora':'zebra-mira';
 const sampling=high?giraffePose:zebraPose;
 const counts=high?'activeBrowsers':'activeGrazers',bend=high?'branchBend':'grassBend';
 test(species+' bends only living stock at a real lip contact, gives the branch time to relax and releases the port',t=>{
    const scene=createForage(),c=contract(species),port=new Group(),a=from(id,action);
    const lip=high?2.55:.2,reach=high?.8:.7;
    port.position.set(0,0,reach);port.updateMatrixWorld(true);
    const before=structuredClone(a),observed=[],actor={current:a,rig:c.rig};
    try{
        scene.attach(port,high,false,actor);
        assert.equal(scene.inspect().liveSprigs,0);
        scene.attach(port,high,true,actor);
        assert.equal(port.children.length,1);
        const paint=port.children[0].material;
        assert.ok(paint instanceof MeshStandardMaterial);
        c.rig.apply({});
        scene.update(10,false);assert.equal(scene.inspect()[counts],0);
        for(let i=0;i<10;i++){
            const ms=1000+90*i;
            const pose=sampling(a,a,.5,ms);
            if(!high){
                for(const reduce of [false,true]){
                    const target=sampling(a,a,.5,ms,reduce).mouth;
                    assert.ok(Math.abs(target.y-lip)<1e-7,'Pinned muzzle while the jaw moves');
                    assert.ok(Math.abs(target.z-reach)<1e-7);
                }
            }
            c.rig.apply(pose);scene.update(ms,false);
            const p=boneContact(c.rig.mesh,c.rig.bones,species);
            assert.ok(p.distanceTo(new Vector3(0,lip,reach))<=.026,JSON.stringify(p));
            const report=scene.inspect();assert.equal(report[counts],1);assert.ok(report[bend]>.1);
            scene.update(ms,false);assert.deepEqual(scene.inspect(),report);
            observed.push([p.y,p.z,pose.jaw,report[bend]]);
        }
        assert.ok(new Set(observed.map(row=>row[2])).size>6);
        scene.attach(port,high,true,undefined);scene.update(2000,false);
        assert.ok(scene.inspect()[bend]>0);
        scene.update(2450,false);assert.equal(scene.inspect()[bend],0);
        scene.attach(port,high,true,actor);scene.update(2500,true);
        assert.equal(scene.inspect()[counts],1);assert.equal(scene.inspect()[bend],0);
        scene.update(2600,false);assert.ok(scene.inspect()[bend]>.1);
        scene.attach(port,high,false,actor);scene.update(2650,false);
        assert.ok(!port.children[0].visible);assert.equal(scene.inspect()[counts],0);
        assert.equal(scene.inspect()[bend],0);
        scene.release([port]);assert.equal(port.children.length,0);assert.equal(scene.inspect().liveSprigs,0);
        assert.deepEqual(a,before);
        t.diagnostic(JSON.stringify(observed));
    }finally{scene.dispose();scene.dispose();c.dispose();}
 });
 test(species+' last portion follows the occupied side. Competing visitors have distinct priorities. Wrong resource, home, action or approach cannot claim it',()=>{
    const a=from(id,action),b=from(high?'giraffe-lila':'zebra-zuri',action,{x:1,z:2});
    const r={kind:high?'giraffe-browse':'zebra-graze',habitatId:'home',id:'c',stock:1,approaches:[b.position,a.position]};
    const order=(...animals)=>portPriority(r,animals.map(current=>({current})));
    for(const changed of [{currentBehavior:'idle'},{targetResourceId:'x'},{habitatId:'x'},{position:{x:5,z:3}}]){
        assert.ok(order({...a,...changed}).every(v=>!v.actor));
        assert.equal(order(a)[0].slot,1);
    }
    const both=order(a,b);
    assert.deepEqual(both.map(v=>v.slot),[0,1]);
    assert.equal(both.filter((v,i)=>i<r.stock&&v.actor).length,1);
    assert.equal(both[0].actor.current.id,b.id);
    assert.equal(both[1].actor.current.id,a.id);
    assert.equal(r.stock,1);
 });
}
test('Following zebras show staggered gaze and flicks with no displacement or contact override',()=>{
    const herd=['zaki','zuri','mira','kira'].map((name,i)=>from('zebra-'+name,'follow-herd',{x:i*1.5,z:2}));
    const before=structuredClone(herd);
    const turns=new Set(),peaks=new Set();
    for(const a of herd){
        const p=structuredClone(a);p.motion.heading=-.14;
        const head=zebraPose(p,a,.2,370);
        turns.add(head.headYaw);assert.ok(head.headYaw<0);
        assert.ok(Math.abs(zebraPose(p,a,1,370).headYaw)<Math.abs(head.headYaw));
        const tail=Array.from({length:260},(_,i)=>Math.abs(zebraPose(p,a,.2,i*20).tail));
        assert.ok(Math.max(...tail)>.19);
        peaks.add(tail.indexOf(Math.max(...tail)));
        const reduced=zebraPose(p,a,.2,370,true);
        assert.equal(reduced.headYaw,0);assert.equal(reduced.tail,0);
        const drink=from(a.id,'drink');
        assert.equal(zebraPose(drink,drink,.5,370).headYaw,0);
    }
    assert.equal(turns.size,4);assert.equal(peaks.size,4);
    assert.deepEqual(herd,before);
    for(const a of herd)for(const b of herd)if(a!==b)assert.ok(Math.abs(a.position.x-b.position.x)>=ZEBRA_GROUND.separation);
});
