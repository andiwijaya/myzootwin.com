import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildZeroCashGrove,serviceRealSupplies} from './fixtures/elephant-economy.ts';
import {createSimulation} from '../src/game/core/simulation.ts';
import {totals} from '../src/game/economy/journal.ts';
import {career} from './helpers/park-visits.mjs';

test('the V6 park repeatedly recovers both elephants after depletion with timed admissions and no new grant',()=>{
    const source=JSON.parse(readFileSync(new URL('./fixtures/elephant-legacy-v1.json',import.meta.url),'utf8')).entries.q04Claimed.state;
    const sim=createSimulation(career.prepare(buildZeroCashGrove(source).state));
    try{
        sim.setSpeed(1);
        for(let i=0;i<10200;i++)sim.advance(100);
        const distressed=sim.snapshot(),before=totals(distressed);
        assert.equal(distressed.currency,0);
        assert.ok(sim.elephantSnapshot().animals.every(a=>a.hunger===100&&a.thirst===100&&a.welfare<30));
        assert.ok(sim.visitors(true));
        let rations=0,first=0,healthy=0,peak=0;
        const bothWell=()=>sim.elephantSnapshot().animals.every(a=>a.hunger<40&&a.thirst<40&&a.welfare>=70);
        for(let i=0;i<10500;i++){
            if(i%10===0){
                const r=sim.recoveryView();
                if(r.low&&r.available&&r.kind==='rations'&&sim.recover({command:r.command,key:r.key}))rations++;
                serviceRealSupplies(sim,false);
            }
            sim.advance(100);
            if(i%10===9){
                if(bothWell()){healthy++;first||=i+1}
                peak=Math.max(peak,sim.parkVisitView().actors.length);
                assert.ok(sim.inspect().currency>=0);
            }
        }
        assert.ok(peak>=2);
        assert.ok(first&&first<=8000);
        assert.ok(healthy>=100);
        assert.ok(bothWell());
        assert.equal(sim.elephantRecoveryView().kind,'steady');
        assert.equal(sim.economyView().maintenanceDue,0);
        assert.equal(rations,2);
        const end=sim.snapshot(),after=totals(end);
        assert.equal(after.amounts.reward,before.amounts.reward);
        assert.equal(after.amounts.ticket-before.amounts.ticket,(after.counts.ticket-before.counts.ticket)*10);
        assert.equal(end.currency,Object.values(after.amounts).reduce((sum,n)=>sum+n,0));
        assert.ok(career.parse(career.serialize(end)).ok);
    }finally{sim.dispose()}
});
