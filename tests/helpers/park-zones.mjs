import assert from 'node:assert/strict';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {brush} from '../../src/game/park/planner.ts';
import {career,construct} from './park-visits.mjs';
import {expansionSeed} from './park-expansion.mjs';

export const manifest={
    rainforest:['orangutan','proboscis','tapir','sunBear'],
    komodoIsland:['komodo','rusa'],
    papua:['paradise','cassowary','cockatoo'],
    sumatra:['sumatranTiger','sumatranElephant'],
    safari:['rhino','hippo','cheetah','meerkat'],
    outback:['kangaroo','koala','emu'],
    polar:['penguin','seal','polarBear'],
    ocean:['turtle','ray','clownfish'],
    petting:['rabbit','goat','sheep','pony']
};
export const west=(kind,x=-14)=>brush(kind,{x,z:8},2);
let base;
export function expedition(kind){
    if(!base){
        const sim=createSimulation(expansionSeed());
        try{
            construct(sim,{...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-22});
            const disk=career.parse(career.serialize(sim.snapshot()));
            assert.ok(disk.ok,disk.path);base=disk.value;
        }finally{sim.dispose()}
    }
    const sim=createSimulation(structuredClone(base));
    sim.setSpeed(1);
    try{
        if(kind)construct(sim,west(kind));
        return sim;
    }catch(e){sim.dispose();throw e}
}
export const request=(sim,args)=>{
    const {command,operation}=sim.landView();
    return {command,operation,...args};
};
export function submit(sim,args){
    const q=request(sim,args);
    const r=sim.prepareParkEdit(q);
    assert.ok(r.ok,JSON.stringify([q,r.reason]));
    const disk=career.parse(career.serialize(r.state));
    assert.ok(disk.ok,disk.path);
    assert.ok(sim.acceptCommittedParkEdit(disk.value,q));
    assert.equal(sim.acceptCommittedParkEdit(disk.value,q),false);
    assert.equal(sim.prepareParkEdit(q).reason,'stale');
}
export function provision(sim,action,kind){
    return sim.parkHabitats().find(r=>!kind||r.kind===kind).choices.find(c=>c.q.action===action);
}
