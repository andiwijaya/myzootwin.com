import assert from 'node:assert/strict';
import {readBaselineStates} from '../../scripts/qa/zebra/baseline-fixtures.mjs';
import {acquire} from './park-land.mjs';
import {career,construct,until} from './park-visits.mjs';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {brush} from '../../src/game/park/planner.ts';
import {catalog} from '../../src/game/park/catalog.ts';

export const starterPark=(id='v1-longLedger')=>acquire(career.prepare(readBaselineStates().find(v=>v.id===id).state),[1]);
export function stallSite({layout='gate',cart='fruit',seed=starterPark()}={}){
    const sim=createSimulation(seed);
    const length=layout==='long'?16:10;
    const x=layout==='long'?-12:layout==='deck'?-6:-4;
    construct(sim,{...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-length});
    if(layout==='deck')construct(sim,brush('deck',{x:-3,z:5}));
    if(cart)construct(sim,brush(cart,{x,z:7-catalog[cart].depth}));
    return sim;
}
export function operation(sim,action,shop='fruit'){
    const {command,operation}=sim.landView();
    return {shop,action,command,operation};
}
export function run(sim,action,k){
    const q=operation(sim,action,k);
    const result=sim.prepareParkEdit(q);
    assert.ok(result.ok,result.reason);
    assert.ok(sim.acceptCommittedParkEdit(result.state,q));
    return q;
}
export function atCounter(sim,time=0,limit=1700){
    const matches=v=>v.phase==='serve'&&v.merchant?.elapsed===time;
    return until(sim,v=>v.actors.some(matches),limit).actors.find(matches);
}
export function verifyBalance(sim){
    const a=sim.economyView();
    assert.equal(a.balance,a.grants+a.ticketIncome+a.refunds+(a.shopIncome??0)-
        a.construction-a.supplies-a.upkeep-a.undo-(a.inventory??0)-(a.moving??0));
    const saved=career.serialize(sim.snapshot());
    assert.deepEqual(career.parse(saved).value,sim.snapshot());
}
