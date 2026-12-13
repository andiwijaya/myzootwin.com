import assert from 'node:assert/strict';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {rides} from '../../src/game/park/rides.ts';
import {brush} from '../../src/game/park/planner.ts';
import {front} from '../../src/game/park/catalog.ts';
import {returnDoor} from '../../src/game/park/ride-layout.ts';
import {checkSave} from './park-train.mjs';
import {construct} from './park-visits.mjs';

export const plot=(kind,x=-17)=>brush(kind,{x,z:8},2);
export const entrance=(kind,x=-17)=>front(plot(kind,x));
export function street(sim,x,z,toX,toZ){
    construct(sim,{...brush('dirt',{x,z}),tool:'sweep',toX,toZ});
}
export function buildRide(sim,kind){
    const v=plot(kind),exit=returnDoor(v);
    street(sim,0,7,-21,7);
    street(sim,0,9,-6,9);
    const quiet=brush(kind,{x:-rides[kind].width,z:10},2);
    const before=sim.snapshot();
    assert.equal(sim.previewEdit(quiet).reason,'noise');
    assert.deepEqual(sim.snapshot(),before);
    construct(sim,{...quiet,tool:'undo'});
    if(rides[kind].through){
        assert.equal(sim.previewEdit(v).reason,'returnPath');
        street(sim,-20,8,-20,exit.z);
        street(sim,-19,exit.z,exit.x,exit.z);
    }
    assert.equal(sim.previewEdit(v).reason,null);
    const cash=sim.economyView().balance;
    construct(sim,v);
    const q=sim.parkLots().at(-1);
    assert.equal(q.kind,kind);
    assert.equal(sim.economyView().balance,cash-rides[kind].price);
    checkSave(sim);
    return q;
}
export function withRide(seed,kind){
    const sim=createSimulation(seed);
    try{
        const lot=buildRide(sim,kind);
        return {sim,lot};
    }catch(e){sim.dispose();throw e}
}
export function rideCommand(sim,id,action){
    const v=sim.driveView(id);
    return {ride:id,action,cycle:v.starts,command:v.command,operation:v.operation};
}
export function service(sim,id,action){
    const q=rideCommand(sim,id,action);
    const r=sim.prepareParkEdit(q);
    assert.ok(r.ok,action+' '+r.reason);
    assert.ok(sim.acceptCommittedParkEdit(r.state,q));
    assert.equal(sim.prepareParkEdit(q).reason,'stale');
    return checkSave(sim);
}
export function lotCommand(sim,lot,tool){
    const d={...brush(lot.kind,lot,lot.turn),source:lot.id,tool};
    construct(sim,d);
    return checkSave(sim);
}
