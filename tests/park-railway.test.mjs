import assert from 'node:assert/strict';
import test from 'node:test';
import {createSimulation} from '../src/game/core/simulation.ts';
import {network,findWay} from '../src/game/park/paths.ts';
import {alignment,circuit,railPoint} from '../src/game/park/railway.ts';
import {brush} from '../src/game/park/planner.ts';
import {construct} from './helpers/park-visits.mjs';
import {staffBase} from './helpers/park-staff.mjs';
import {railwaySeed,operate,badSave,checkSave} from './helpers/park-train.mjs';
import {railQuote} from '../src/game/park/rail-editor.ts';
import {landReserve} from '../src/game/park/land.ts';

for(const large of [false,true])test('loop '+(large?'long':'short')+' uses two smooth tangents, two accessible platforms and reversible costs',()=>{
    const sim=createSimulation(railwaySeed());
    try{
        const route=circuit(large),a=alignment(route),amount=large?450:386;
        assert.ok(a.ok);
        const line=a.line;
        assert.equal(line.length,large?568:408);
        assert.deepEqual(line.stops.map(q=>q.door),[{x:-8,z:9},{x:-1,z:17}]);
        assert.equal(line.cost,amount);
        for(let i=0;i<line.length;i++){
            const v=railPoint(line,i),w=railPoint(line,i+1);
            const step=Math.hypot(v.x-w.x,v.z-w.z);
            assert.ok(step>.098&&step<.101);
            assert.ok(Math.cos(w.angle-v.angle)>.998);
            assert.deepEqual(railPoint(line,i-line.length),v);
            assert.equal(v.y,0);
        }
        const before=sim.economyView().balance;
        assert.equal(sim.railQuote({rail:'build',route}).reason,'road');
        const q=operate(sim,'roads',{route});
        assert.equal(q.price,34);
        assert.equal(sim.prepareParkEdit(q).reason,'stale');
        const state=checkSave(sim),nav=network(state);
        for(const stop of line.stops){
            assert.ok(findWay(nav,nav.gate,stop.door).length);
            assert.deepEqual(findWay(nav,stop.door,nav.gate).at(-1),nav.gate);
        }
        const budget=structuredClone(state);
        budget.currency=landReserve(budget)+amount;
        assert.equal(railQuote(budget,{rail:'build',route}).price,amount);
        budget.currency--;
        assert.equal(railQuote(budget,{rail:'build',route}).reason,'funds');
        budget.currency++;
        assert.ok(railQuote(budget,{rail:'build',route}).quote);
        const quote=sim.railQuote({rail:'build',route}).quote;
        assert.equal(sim.prepareParkEdit({...quote,price:1}).reason,'stale');
        assert.deepEqual(sim.snapshot(),state);
        assert.equal(operate(sim,'build',{route}).price,amount);
        assert.equal(sim.economyView().balance,before-34-amount);
        assert.equal(sim.railQuote({rail:'build',route}).reason,'unchanged');
        const built=checkSave(sim);
        const road=built.park.layout.lots.find(l=>l.x===-1&&l.z===17);
        assert.equal(sim.previewEdit({...brush('dirt',road),source:road.id,tool:'remove'}).reason,'access');
        assert.equal(sim.previewEdit({...brush('dirt',road),tool:'undo'}).reason,'access');
        for(const p of [{x:-8,z:11},{x:-8,z:10},{x:-3,z:17},{x:-2,z:17}])
            assert.equal(sim.previewEdit(brush('palm',p)).reason,'occupied');
        for(const f of [
            p=>p.train.route.nodes[1].x=-4,p=>p.train.route.nodes.pop(),
            p=>p.train.open.push(true),p=>p.train.route.nodes[0].span=5,
            p=>p.train.step++,p=>p.train.route=null,p=>p.train.route.third=true,
            p=>p.train.route.nodes[0].x=-74,p=>p.train.name='\n',
            p=>p.accounts.amounts.construction++,p=>p.train.open[0]=1
        ])badSave(built,f);
        assert.equal(operate(sim,'remove').price,-amount);
        assert.equal(sim.economyView().balance,before-34);
        assert.equal(sim.railQuote({rail:'remove'}).reason,'missing');
        construct(sim,{...brush('dirt',road),tool:'undo'});
        assert.equal(sim.economyView().balance,before);
        checkSave(sim);
    }finally{sim.dispose()}
});

test('survey rejects a disconnected loop, tight turn, missing or sloped station and occupied tracks individually',()=>{
    const s=railwaySeed(),route=circuit(false);
    assert.equal(railQuote(staffBase('v2-earned'),{rail:'roads',route}).reason,'level');
    for(const [reason,edit] of [
        ['track',r=>r.nodes[0].z--],
        ['turn',r=>r.nodes.forEach(v=>{if(v.x===-14)v.x=-7})],
        ['platform',r=>r.nodes.forEach(v=>{if(v.z===11)v.z=10})],
        ['grade',r=>r.nodes[0].span=-1],
        ['track',r=>r.nodes[1].span=2]
    ]){
        const bad=structuredClone(route);edit(bad);
        assert.equal(alignment(bad).reason,reason);
        assert.ok(alignment(route).ok);
    }
    const sim=createSimulation(s);
    try{
        construct(sim,brush('palm',{x:-8,z:11}));
        assert.equal(sim.railQuote({rail:'roads',route}).reason,'clearance');
        construct(sim,{...brush('palm',{x:-8,z:11}),tool:'undo'});
        assert.ok(sim.railQuote({rail:'roads',route}).quote);
    }finally{sim.dispose()}
});
