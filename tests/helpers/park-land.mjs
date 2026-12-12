import assert from 'node:assert/strict';
import { createSimulation } from '../../src/game/core/simulation.ts';
import { survey } from '../../src/game/park/land.ts';

export function buy(sim,ids){
    for(const id of ids){
        const {reason,offer}=survey(sim.landView(),id);
        assert.equal(reason,null);
        const result=sim.prepareLand(offer);
        assert.ok(result.ok,result.reason);
        assert.ok(sim.acceptCommittedLand(result.state,offer));
    }
    return sim.snapshot();
}

export function acquire(seed,ids){
    const sim=createSimulation(seed);
    try{
        if(!sim.landView().open){
            assert.ok(sim.buildHabitat({x:4,z:4},'habitat-park-roundtrip',sim.commandRevision()).ok);
            for(let i=0;i<5;i++)assert.ok(sim.buildPath(sim.onboardingView().target,sim.commandRevision()).ok);
            assert.ok(sim.claimMission({id:'Q01',command:sim.commandRevision()}).ok);
        }
        return buy(sim,ids);
    }finally{sim.dispose()}
}
