import assert from 'node:assert/strict';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {staffBase} from './park-staff.mjs';
import {circuit} from '../../src/game/park/railway.ts';
import {career} from './park-visits.mjs';
import {verifyBalance} from './park-market.mjs';

let base;
export function railwaySeed(){
    base??=staffBase('v4-earned');
    return structuredClone(base);
}
export function operate(sim,rail,args={}){
    const v=sim.railQuote({rail,...args});
    assert.equal(v.reason,null,rail+' '+v.reason);
    const q=v.quote,prep=sim.prepareParkEdit(q);
    assert.ok(prep.ok,rail+' '+prep.reason);
    assert.ok(sim.acceptCommittedParkEdit(prep.state,q));
    return q;
}
export function railway(route=circuit(false),s=railwaySeed()){
    const sim=createSimulation(s);
    try{
        operate(sim,'roads',{route});
        operate(sim,'build',{route});
        operate(sim,'open');
        return sim;
    }catch(e){sim.dispose();throw e}
}
export function advance(sim,count){
    for(let i=0;i<count;i++)assert.equal(sim.advance(100),1);
}
export function checkSave(sim){
    verifyBalance(sim);
    const state=sim.snapshot();
    const saved=career.serialize(state);
    const reopened=career.parse(saved);
    assert.equal(reopened.ok,true,reopened.path);
    return reopened.value;
}
export function badSave(state,edit){
    const text=career.serialize(state),bad=JSON.parse(text);
    edit(bad.park,bad.zoo);
    assert.equal(career.parse(JSON.stringify(bad)).ok,false,String(edit));
    assert.equal(career.parse(text).ok,true);
}
