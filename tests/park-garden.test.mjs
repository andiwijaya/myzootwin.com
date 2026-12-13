import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { catalog,kinds,footprint } from '../src/game/park/catalog.ts';
import { brush } from '../src/game/park/planner.ts';
import { gardenLights } from '../src/game/render3d/park-garden-effects.ts';
import { acquire } from './helpers/park-land.mjs';

import {expansionSeed} from './helpers/park-expansion.mjs';
import {isReward} from '../src/game/park/collections.ts';

const gardens=kinds.filter(k=>catalog[k].family==='garden');
const codec=parkCodec('career');
const base=acquire(codec.prepare(createInitialState()),[1]);

const opening=['river','border','palm','tree','bush','rocks','waterfall','fountain',
    'statue','arch','sign','lantern','gazebo','pergola'];
const rewards=['banyan','rafflesia','pandan','sunflowers','seaFan','baobab',
    'gum','fir','pavilion','photoFrame','fireflies','moonGarden'];

test('each of the decorative families charges once, blocks overlap, survives a reload and leaves the guest graph intact',()=>{
    assert.deepEqual(new Set(gardens.filter(k=>!isReward(k))),new Set(opening));
    verifyGarden(base,opening);
});
test('the complete level thirty garden includes all original decorations and the twelve earned designs',()=>{
    assert.deepEqual(new Set(gardens.filter(isReward)),new Set(rewards));
    assert.deepEqual(new Set(gardens),new Set([...opening,...rewards]));
    verifyGarden(expansionSeed(),gardens);
});
function verifyGarden(start,available){
    const sim=createSimulation(start);
    try{
        const paths=sim.parkRoads().paths;
        let cost=0;
        for(const [i,kind] of available.entries()){
            const draft=brush(kind,{x:-22+(i%5)*3,z:1+Math.floor(i/5)*3},i%4);
            const {price,reason,quote}=sim.previewEdit(draft);
            assert.equal(reason,null,kind);
            assert.equal(price,catalog[kind].price);
            cost+=price;
            const prepared=sim.prepareParkEdit(quote);
            assert.ok(prepared.ok);
            const decoded=codec.parse(codec.serialize(prepared.state));
            assert.ok(decoded.ok);
            assert.ok(sim.acceptCommittedParkEdit(decoded.value,quote));
            assert.equal(sim.acceptCommittedParkEdit(decoded.value,quote),false);
            assert.equal(sim.snapshot().currency,start.currency-cost);
            assert.equal(sim.previewEdit(draft).reason,'occupied');
            assert.equal(footprint(sim.parkLots().at(-1)).length,catalog[kind].width*catalog[kind].depth);
            assert.deepEqual(sim.parkRoads().paths,paths);
            assert.equal(sim.previewEdit(brush(kind,{x:0,z:9})).reason,'reserved');
        }
        assert.equal(sim.parkLots().length,available.length);
        const before=sim.snapshot();
        const cold=createSimulation(codec.parse(codec.serialize(before)).value);
        try{
            assert.deepEqual(cold.parkLots(),sim.parkLots());
            assert.deepEqual(cold.snapshot(),before);
        }finally{cold.dispose()}
    }finally{sim.dispose()}
}

test('garden highlights respond to night, reduced motion, simulation time, low quality and removal',()=>{
    const fx=gardenLights(base.world);
    const items=['lantern','waterfall','fountain'].map((kind,i)=>({kind,id:i+1,x:-21+3*i,z:3,turn:i}));
    fx.reset(items);
    fx.animate(0,0,false,false);
    const [lamp,spray]=fx.group.children;
    assert.equal(lamp.visible,false);
    assert.equal(spray.count,20);
    const matrices=()=>Array.from(spray.instanceMatrix.array);
    const a=matrices();
    assert.ok(a.every(Number.isFinite));
    fx.animate(0,1,false,false);assert.deepEqual(matrices(),a);
    assert.equal(lamp.visible,true);
    fx.animate(270,1,false,false);assert.notDeepEqual(matrices(),a);
    fx.animate(270,1,true,false);assert.deepEqual(matrices(),a);
    fx.animate(790,0,true,true);assert.equal(spray.count,8);
    assert.equal(lamp.visible,false);
    let disposed=0;
    for(const object of [lamp,spray,lamp.material,spray.material,lamp.geometry])object.addEventListener('dispose',()=>disposed++);
    fx.reset([]);assert.equal(fx.group.children.length,0);assert.equal(disposed,2);
    fx.dispose();assert.equal(disposed,5);
});
