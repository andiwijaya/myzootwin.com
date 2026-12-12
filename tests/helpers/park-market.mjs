import assert from 'node:assert/strict';
import {readBaselineStates} from '../../scripts/qa/zebra/baseline-fixtures.mjs';
import {acquire} from './park-land.mjs';
import {career,construct,until} from './park-visits.mjs';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {careerLevel} from '../../src/game/park/progress.ts';
import {fiveSeed} from './park-density.mjs';
import {brush} from '../../src/game/park/planner.ts';
import {catalog} from '../../src/game/park/catalog.ts';

export const starterPark=(id='v1-longLedger')=>acquire(career.prepare(readBaselineStates().find(v=>v.id===id).state),[1]);
// Advanced five-habitat validation fixture. Play forward with ordinary
// admissions to earn late shop access. Do not set XP or ticket counters.
let unlocked;
export function shoppingPark(){
    if(!unlocked){
        const sim=createSimulation(acquire(career.prepare(fiveSeed()),[1]));
        try{
            assert.ok(sim.visitors(true));
            for(let i=0;i<2000&&careerLevel(sim.snapshot())<21;i++){
                for(let j=0;j<20;j++)sim.advance(100);
            }
            assert.ok(sim.visitors(false));
            for(let i=0;i<3000&&sim.visitorView().active;i++)sim.advance(100);
            assert.equal(sim.visitorView().active,0);
            const s=sim.snapshot();
            assert.ok(careerLevel(s)>=21);
            const result=career.parse(career.serialize(s));
            assert.ok(result.ok);
            unlocked=result.value;
        }finally{sim.dispose()}
    }
    return structuredClone(unlocked);
}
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
    assert.equal(a.balance,a.grants+a.ticketIncome+a.refunds+(a.shopIncome??0)+(a.fares??0)-(a.railcost??0)-(a.ridecost??0)-
        a.construction-a.supplies-a.upkeep-a.undo-(a.inventory??0)-(a.moving??0)-(a.wages??0)-(a.training??0));
    const saved=career.serialize(sim.snapshot());
    assert.deepEqual(career.parse(saved).value,sim.snapshot());
}
