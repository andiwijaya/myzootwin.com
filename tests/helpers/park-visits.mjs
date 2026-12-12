import assert from 'node:assert/strict';
import { acquire } from './park-land.mjs';
import { createSimulation } from '../../src/game/core/simulation.ts';
import { parkCodec } from '../../src/game/persistence/save-v6.ts';
import { readBaselineStates } from '../../scripts/qa/zebra/baseline-fixtures.mjs';
import { brush } from '../../src/game/park/planner.ts';
import { catalog } from '../../src/game/park/catalog.ts';

export const career=parkCodec('career');
export const seed=()=>acquire(career.prepare(readBaselineStates().find(v=>v.id==='v1-midQ02').state),[1]);
export function construct(sim,draft){
    const result=sim.previewEdit(draft);
    assert.equal(result.reason,null,JSON.stringify(draft)+' '+result.reason);
    const prepared=sim.prepareParkEdit(result.quote);
    assert.ok(prepared.ok,prepared.reason);
    assert.ok(sim.acceptCommittedParkEdit(prepared.state,result.quote));
}
export function amenitiesZoo(items){
    const sim=createSimulation(seed());
    const width=items.reduce((n,k)=>n+catalog[k].width,1);
    construct(sim,{...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-width});
    let x=-1;
    for(const k of items){
        x-=catalog[k].width;
        construct(sim,brush(k,{x,z:7-catalog[k].depth}));
    }
    sim.visitors(true);
    return sim;
}
export function until(sim,predicate,limit=2400){
    for(let n=0;n<limit;n++){
        const view=sim.parkVisitView();
        if(predicate(view))return view;
        sim.advance(100);
    }
    assert.fail('Service deadline '+limit+' ticks');
}
