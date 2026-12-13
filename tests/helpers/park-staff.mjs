import assert from 'node:assert/strict';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {starterPark} from './park-market.mjs';
import {career} from './park-visits.mjs';
export function staffAction(sim,role,action,changes={}){
    const {command,operation,cap,reserve,row}=sim.parkStaff(role);
    return {command,operation,cap,reserve,zone:row?.zone??-1,role,action,...changes};
}
export function manage(sim,role,action,changes={}){
    const q=staffAction(sim,role,action,changes);
    const p=sim.prepareParkEdit(q);
    assert.ok(p.ok,JSON.stringify(q)+' '+p.reason);
    assert.ok(sim.acceptCommittedParkEdit(p.state,q));
    return q;
}
export function staffBase(id='v2-earned'){
    const sim=createSimulation(starterPark(id));
    try{
        sim.setSpeed(1);
        if(sim.visitorView().open)assert.ok(sim.visitors(false));
        for(let i=0;i<3200&&sim.visitorView().active;i++)sim.advance(100);
        assert.equal(sim.visitorView().active,0);
        const s=sim.snapshot();assert.ok(career.parse(career.serialize(s)).ok);
        return s;
    }finally{sim.dispose()}
}
