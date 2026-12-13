import { seed,construct } from './park-visits.mjs';
import {createSimulation} from '../../src/game/core/simulation.ts';
import {brush} from '../../src/game/park/planner.ts';

export function partyArrival(){
    const sim=createSimulation(seed());
    construct(sim,{...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-14});
    construct(sim,brush('tower',{x:-14,z:5}));
    sim.visitors(true);
    return sim;
}
