import assert from 'node:assert/strict';
import test from 'node:test';
import {createSimulation} from '../src/game/core/simulation.ts';
import {network,findWay} from '../src/game/park/paths.ts';
import {alignment,circuit,corner,forestLoop,railPoint} from '../src/game/park/railway.ts';
import {vehicle} from '../src/game/park/train.ts';
import {railQuote} from '../src/game/park/rail-editor.ts';
import {createParkTrain} from '../src/game/render3d/park-train.ts';
import {brush} from '../src/game/park/planner.ts';
import {construct} from './helpers/park-visits.mjs';
import {shoppingPark} from './helpers/park-market.mjs';
import {expansionSeed,playToExpansion} from './helpers/park-expansion.mjs';
import {railwaySeed,operate,badSave,checkSave,advance} from './helpers/park-train.mjs';

function moved(){
    const r=forestLoop();
    r.nodes[3].x--;r.nodes[4].x--;return r;
}
function approach(sim,route){
    let count=0;
    for(let i=0;i<4;i++){
        const q=sim.railQuote({rail:'roads',route});
        if(q.reason==='unchanged')break;
        assert.ok(q.quote,q.reason);assert.ok(q.roads>0&&q.roads<=48);
        const total=sim.economyView().balance;
        assert.equal(operate(sim,'roads',{route}).price,q.roads*2);
        assert.equal(checkSave(sim).currency,total-q.roads*2);
        count+=q.roads;
    }
    assert.equal(sim.railQuote({rail:'roads',route}).reason,'unchanged');
    return count;
}
test('three stops without a change in grade require the forest unlock, bridge and tunnel a later one',()=>{
    const route={...circuit(true),third:true},s=shoppingPark();
    assert.equal(railQuote(railwaySeed(),{rail:'build',route}).reason,'level');
    assert.equal(railQuote(s,{rail:'build',route:forestLoop()}).reason,'level');
    assert.equal(railQuote(s,{rail:'build',route}).reason,'road');
    const sim=createSimulation(s);
    try{
        approach(sim,route);
        assert.equal(operate(sim,'build',{route}).price,495);
        const state=checkSave(sim);
        assert.deepEqual(state.park.train.open,[true,true,true]);
        assert.equal(sim.railQuote({rail:'platform',index:3}).reason,'invalid');
        operate(sim,'platform',{index:2});
        assert.deepEqual(checkSave(sim).park.train.open,[true,true,false]);
        assert.equal(operate(sim,'build',{route:circuit(true)}).price,-45);
        assert.deepEqual(checkSave(sim).park.train.open,[true,true]);
    }finally{sim.dispose()}
});

test('crossings, invalid sections, missing platforms and bad bridge runs fail independently',()=>{
    const route=forestLoop();
    const bad=[
        ['crossing',r=>r.nodes=[[-20,11],[-3,11],[-3,24],[-12,24],[-12,5],[-20,5]].map(([x,z])=>corner(x,z))],
        ['turn',r=>{r.nodes[4].z=r.nodes[5].z=7}],
        ['grade',r=>{r.nodes[4].x=r.nodes[3].x=-28}],
        ['track',r=>r.nodes.splice(1,1)],
        ['track',r=>r.nodes.splice(2,0,corner(-3,24))],
        ['track',r=>r.nodes[0].span=2],
        ['platform',r=>r.nodes[3].span=1],
        ['platform',r=>{r.nodes[1].x=r.nodes[2].x=-4}]
    ];
    for(const [reason,change] of bad){
        const next=structuredClone(route);change(next);
        assert.equal(alignment(next).reason,reason,JSON.stringify(next));
        assert.ok(alignment(route).ok);
    }
});

test('three-dimensional train climbs the bridge and returns through a flat covered section on a custom circuit',()=>{
    const route=moved(),line=alignment(route).line;
    const art=createParkTrain({width:24,height:26}),t={...vehicle(),route,run:'open',open:[true,true,true]};
    try{
        assert.equal(line.blocks.length,6);
        const covered=[],high=[],ramp=[];
        art.update(t,0);
        const rails=art.group.getObjectByName('Safari track and platforms');
        const model=art.group.getObjectByName('Safari locomotive');
        assert.ok(rails.geometry.attributes.position.array.every(Number.isFinite));
        rails.geometry.computeBoundingBox();
        assert.ok(rails.geometry.boundingBox.max.y>3.5);
        const seen=new Set();
        for(let i=0;i<line.length;i++){
            const p=railPoint(line,i),q=railPoint(line,i+1);
            assert.ok(Math.abs(p.y-q.y)<.05);
            assert.ok(Math.abs(p.grade-q.grade)<.04);
            assert.ok(Math.cos(p.angle-q.angle)>.998);
            assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.101);
            t.step=i;art.update(t,.5);
            seen.add(p.block);
            if(p.y>1.54){high.push(p);assert.equal(p.block,2)}
            if(p.grade)ramp.push(p);
            if(p.block===4){covered.push(p);assert.equal(p.y,0)}
            assert.ok(model.matrix.elements.every(Number.isFinite));
            assert.ok(art.windowView(t,.5,1).matrixWorld.elements.every(Number.isFinite));
        }
        assert.equal(seen.size,6);
        assert.ok(covered.length>120&&high.length>100);
        assert.ok(ramp.some(p=>p.grade>.35)&&ramp.some(p=>p.grade<-.35));
        assert.equal(art.group.getObjectByName('Safari track and platforms'),rails);
    }finally{art.dispose()}
});

test('staged access, quote replacement, collision protection, roof clearance, refund and a valid save after each step',()=>{
    const sim=createSimulation(expansionSeed());
    try{
        const route=moved(),g=alignment(route).line,start=sim.economyView().balance;
        assert.equal(sim.railQuote({rail:'build',route}).reason,'road');
        const feet=approach(sim,route);assert.ok(feet>48);
        const ready=checkSave(sim),nav=network(ready);
        for(const {door} of g.stops){
            const out=findWay(nav,nav.gate,door);
            assert.ok(out.length>0);
            assert.deepEqual(findWay(nav,door,nav.gate).at(-1),nav.gate);
        }
        const quote=sim.railQuote({rail:'build',route}).quote;
        const invalid=structuredClone(quote);invalid.railEdit.route.nodes[4].x++;
        assert.equal(sim.prepareParkEdit(invalid).reason,'invalid');
        assert.equal(sim.prepareParkEdit({...quote,price:quote.price+1}).reason,'stale');
        assert.deepEqual(sim.snapshot(),ready);
        const pending=sim.prepareParkEdit(quote);
        assert.ok(pending.ok);
        assert.deepEqual(sim.snapshot(),ready);
        const q=operate(sim,'build',{route});
        assert.equal(q.price,g.cost);
        assert.equal(sim.prepareParkEdit(q).reason,'stale');
        const built=checkSave(sim);
        assert.equal(built.currency,start-feet*2-g.cost);
        assert.equal(built.park.train.open.length,3);
        const door=g.stops[2].door,l=built.park.layout.lots.find(n=>n.x===door.x&&n.z===door.z);
        assert.equal(sim.previewEdit({...brush('dirt',l),source:l.id,tool:'remove'}).reason,'access');
        for(const point of [{x:-15,z:24},{x:-20,z:5},{x:-20,z:4},{x:-20,z:6},{x:-30,z:17},{x:-31,z:17}])
            assert.equal(sim.previewEdit(brush('palm',point)).reason,'occupied');
        assert.ok(g.cells.get('-15,24').cross);
        assert.equal(sim.previewEdit(brush('river',{x:-15,z:24})).reason,null);
        assert.equal(sim.previewEdit(brush('river',{x:-6,z:24})).reason,'occupied');
        assert.equal(sim.previewEdit(brush('river',{x:-21,z:5})).reason,'occupied');
        if(!nav.paths.has('-15,25'))construct(sim,{...brush('dirt',{x:-1,z:18}),tool:'sweep',toZ:25});
        if(!nav.paths.has('-15,25'))construct(sim,{...brush('dirt',{x:-2,z:25}),tool:'sweep',toX:-15});
        construct(sim,brush('dirt',{x:-15,z:24}));
        assert.ok(network(checkSave(sim)).parent.has('-15,24'));
        const total=sim.economyView().balance;
        assert.equal(operate(sim,'remove').price,-g.cost);
        assert.equal(checkSave(sim).currency,total+g.cost);
        for(const change of [p=>p.train.route.nodes[2].span=0,p=>p.train.route.nodes[4].span=2,
            p=>p.train.open.pop(),p=>p.train.route.third=false,p=>p.train.route.nodes[3].x--])
            badSave(built,change);
    }finally{sim.dispose()}
});

test('boarding at Forest, closing the last boarding platform through the tunnel and clearing every occupied block',()=>{
    const sim=createSimulation(expansionSeed());
    try{
        const route=moved(),line=alignment(route).line;
        approach(sim,route);
        operate(sim,'build',{route});
        operate(sim,'platform',{index:0});
        operate(sim,'platform',{index:1});
        operate(sim,'open');
        assert.ok(sim.visitors(true));
        let waiter=false,inside;
        for(let i=0;i<3250;i++){
            advance(sim,1);
            const t=sim.parkTrain(),guests=sim.parkVisitView().actors;
            if(!waiter&&guests.some(v=>v.phase==='platform'&&v.trip.place===2)){
                waiter=true;checkSave(sim);
            }
            if(line.steps[t.step].block===4&&guests.some(v=>v.phase==='aboard')){
                inside=checkSave(sim);break;
            }
        }
        assert.ok(waiter&&inside);
        const aboard=inside.park.flow.guests.filter(v=>v.phase==='aboard');
        assert.ok(aboard.every(v=>v.trip.place===2));
        for(const d of [{rail:'build',route:circuit(false)},{rail:'roads',route},{rail:'remove'}])
            assert.equal(sim.railQuote(d).reason,'busy');
        assert.deepEqual(sim.snapshot(),inside);
        operate(sim,'platform',{index:2});
        assert.ok(sim.visitors(false));
        const final=checkSave(sim);
        assert.equal(final.park.train.run,'finish');
        for(let i=0;i<line.length&&sim.parkTrain().run!=='closed';i++)advance(sim,1);
        const back=checkSave(sim);
        assert.equal(back.park.train.step,line.stops[0].stop);
        assert.equal(sim.railQuote({rail:'remove'}).reason,'busy');
        for(const v of aboard){
            const ticket=back.park.fares.receipts.find(r=>r.number===v.trip.number);
            assert.ok(ticket.end>ticket.tick&&ticket.to===0&&ticket.place===2&&ticket.guest===v.serial);
            assert.equal(back.park.flow.guests.find(g=>g.serial===v.serial).phase,'alight');
        }
        for(let i=0;i<2600&&sim.visitorView().active;i++)advance(sim,1);
        const end=checkSave(sim);
        assert.equal(end.park.flow.entered,end.park.flow.departed);
        assert.equal(end.park.train.paid,inside.park.train.paid);
        operate(sim,'remove');checkSave(sim);
    }finally{sim.dispose()}
});

test('the level thirty checkpoint for rides and zones matches the complete admission replay',()=>{
    assert.deepEqual(expansionSeed(),playToExpansion());
});
