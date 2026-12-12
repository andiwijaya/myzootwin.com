import assert from 'node:assert/strict';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {careerLevel} from '../../src/game/park/progress.ts';
import {shoppingPark} from './park-market.mjs';
import {career} from './park-visits.mjs';
import {buy} from './park-land.mjs';

let maximum;
export function expansionSeed(){
    if(maximum)return structuredClone(maximum);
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
        maximum=parsed.value;
        return structuredClone(maximum);
    }finally{sim.dispose()}
}
