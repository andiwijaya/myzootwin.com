import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {careerLevel} from '../../src/game/park/progress.ts';
import {shoppingPark} from './park-market.mjs';
import {career} from './park-visits.mjs';
import {buy} from './park-land.mjs';

// Snapshot of a real admission run. The rail editor suite replays the
// entire journey and compares the complete decoded save on every run.
// Each other suite can start from exactly that point in its own process.
let base;
export function expansionSeed(){
    if(!base){
        const input=readFileSync(new URL('../fixtures/park-expansion-v6.json',import.meta.url),'utf8');
        const disk=career.parse(input);
        assert.ok(disk.ok,disk.path);
        assert.equal(careerLevel(disk.value),30);
        base=disk.value;
    }
    return structuredClone(base);
}

export function playToExpansion(){
    const sim=createSimulation(shoppingPark());
    try{
        sim.setSpeed(10);
        assert.ok(sim.visitors(true));
        for(let i=0;i<2600&&careerLevel(sim.snapshot())<30;i++)
            for(let step=0;step<5;step++)sim.advance(100);
        assert.ok(sim.visitors(false));
        for(let i=0;i<500&&sim.visitorView().active;i++)sim.advance(100);
        assert.equal(sim.visitorView().active,0);
        sim.setSpeed(1);
        const s=buy(sim,[2]);
        assert.equal(careerLevel(s),30);
        const parsed=career.parse(career.serialize(s));
        assert.ok(parsed.ok);
        return parsed.value;
    }finally{sim.dispose()}
}
