import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {macawContract} from '../art/animals/v01/macaw.mjs';
import {MACAW_SCALE} from '../src/game/render3d/macaw/macaw-geometry.ts';
import {createFruitCrumbs,welcomeLanding} from '../src/game/render3d/macaw/landing.ts';
import {sampleMacawPose} from '../src/game/render3d/macaw/macaw-animation.ts';
import {autonomousPose,createAutonomousBirds,macawFeedingPose} from '../src/game/render3d/macaw/autonomous-birds.ts';
import {BIRD_PERCH_HEIGHT} from '../src/game/animals/autonomy.ts';
import {createInitialState} from '../src/game/core/initial-state.ts';
import {createSimulation} from '../src/game/core/simulation.ts';

test('Two welcome arcs brake inside the enclosure, land on different beats and return completely to the command position',()=>{
    const pose=sampleMacawPose('perch',136);
    for(const slot of [0,1]){
        let previous=1;
        for(let t=0;t<=1400;t+=10){
            const frame=welcomeLanding(slot,t,pose,false);
            assert.ok(frame.dy<=previous&&frame.dy>=0&&frame.dy<=.41);
            assert.ok(Math.abs(frame.dx)<=.045&&frame.dz>=-.24&&frame.dz<=0);
            assert.deepEqual(welcomeLanding(slot,t,pose,false),frame,'paused sample');
            previous=frame.dy;
        }
        for(const t of [0,350,750,1080])assert.deepEqual(welcomeLanding(slot,t,pose,true),{pose,dx:0,dy:0,dz:0,landed:true});
        assert.deepEqual(welcomeLanding(slot,1300,pose,false).pose,pose);
    }
    assert.ok(welcomeLanding(0,790,pose,false).landed);
    assert.ok(!welcomeLanding(1,790,pose,false).landed);
});
test('A perch arrival curls toes as the lift finishes. The first and second beak share the calibrated contact, with distinct inspection and dip times',t=>{
    const up={id:'macaw-1',motion:{phase:'ascend',ticksLeft:9,elevation:BIRD_PERCH_HEIGHT}};
    const start=autonomousPose(up,300);
    up.motion.ticksLeft=1;
    const end=autonomousPose(up,500,.99);
    assert.ok(start.grip<.01&&end.grip>.99);
    const bodyAt=(slot,left)=>macawFeedingPose(left,0,4,false,slot).bodyPitch;
    assert.ok(Math.abs(bodyAt(0,13)-bodyAt(1,13))>.16);
    const rig=macawContract(),samples=[];
    try{
        for(const slot of [0,1])for(const n of [1,2,3,4]){
            const y=.079+.213*MACAW_SCALE+.04+(n>2?.018:0);
            const trajectory=[];
            for(const left of [20,17,14,12,9,6,4,2,1]){
                rig.rig.apply(macawFeedingPose(left,.5,n,false,slot));
                const p=rig.rig.bones.get('head').localToWorld(new Vector3(0,.029,.23))
                    .multiplyScalar(MACAW_SCALE).add(new Vector3(0,.079,.4));
                trajectory.push([left,p.y,p.z]);
                assert.ok(p.y>=y-.002);
                if(left===1)assert.ok(Math.abs(p.y-y)<.002&&Math.abs(p.z-.7844)<.002);
            }
            samples.push({slot,n,y,trajectory});
        }
    }finally{rig.dispose();}
    t.diagnostic(JSON.stringify(samples));
});
test('Only successful bird consumption produces a bounded burst, with independent slots and no repeated particles after pause or disposal',()=>{
    const group=new Group(),c=createFruitCrumbs(group);
    c.update(100,false);
    assert.equal(c.inspect().allocated,false);
    assert.equal(c.consumed('lion-sena',1,100,0,1,2),false);
    for(const id of ['macaw-1','macaw-2']){
        assert.ok(c.consumed(id,1,100,0,.26,0));
        assert.equal(c.consumed(id,1,100,0,.26,0),false);
    }
    c.update(230,false);
    assert.equal(c.inspect().visible,8);
    const matrix=group.children[0].instanceMatrix.array.slice();
    c.update(230,false);
    assert.deepEqual(group.children[0].instanceMatrix.array,matrix);
    c.update(800,false);
    assert.equal(c.inspect().bursts,0);
    c.consumed('macaw-2',2,810,0,.26,0);
    c.update(820,true);
    c.update(900,false);
    assert.equal(c.inspect().visible,0);
    c.dispose();c.dispose();
    assert.equal(group.children.length,0);
});
test('A cold scene never replays arrival and a real welcome never changes saved care through rendering',()=>{
    const sim=createSimulation(createInitialState());
    const birds=createAutonomousBirds();
    try{
        assert.ok(sim.buildHabitat({x:4,z:4},'habitat-garden',sim.commandRevision()).ok);
        assert.ok(sim.birds('welcome'));
        const first=sim.snapshot();
        const sync=()=>{
            const {animals,habitats,width,height}=sim.birdSnapshot();
            birds.sync(animals,habitats,width,height,0);
        };
        sync();
        assert.equal(birds.inspect().arrivalActive,false);
        birds.welcomed(100);sync();
        birds.update(0,200,false);
        assert.equal(birds.inspect().arrivalActive,true);
        assert.equal(birds.inspect().fruitCrumbs,0);
        birds.update(1,1500,false);
        assert.equal(birds.inspect().arrivalActive,false);
        assert.deepEqual(sim.snapshot(),first);
    }finally{birds.dispose();sim.dispose();}
});
