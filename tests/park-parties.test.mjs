import test from 'node:test';
import assert from 'node:assert/strict';
import { seed,career,until } from './helpers/park-visits.mjs';
import { createSimulation } from '../src/game/core/simulation.ts';
import { catalog } from '../src/game/park/catalog.ts';
import { pickStop } from '../src/game/park/guests.ts';
import { amenities,amenityList,benefit,condition } from '../src/game/park/amenities.ts';
import { partyArrival } from './helpers/park-people.mjs';
import { types,profiles,roleOf } from '../src/game/park/parties.ts';
import { attractionView } from '../src/game/visitors/attraction.ts';
import { createParkPeople } from '../src/game/render3d/park-people.ts';

for(const role of types)test(role+' prefers a distinct stop while respecting closure, queue and fulfilled needs at every site',()=>{
    const sites=amenityList.map((kind,i)=>({id:i+1,x:i,z:2,turn:0,kind}));
    const park={layout:{lots:sites}};
    const favorite=profiles[role].favourite;
    assert.equal(pickStop(park,condition(46),role).kind,favorite);
    const blocked=sites.find(l=>l.kind===favorite);
    blocked.closed=true;
    assert.notEqual(pickStop(park,condition(46),role).kind,favorite);
    delete blocked.closed;
    assert.equal(pickStop(park,condition(46),role).kind,favorite);
    for(const l of sites){
        const only={layout:{lots:[l]}},effect=amenities[l.kind];
        assert.equal(catalog[l.kind].family,'facility');
        const needs=condition(100);
        assert.equal(pickStop(only,needs,role),undefined);
        needs[effect.need]=18;
        assert.equal(pickStop(only,needs,role).id,l.id);
        assert.ok(benefit(needs,l.kind)>0);
        only.flow={guests:[{lot:l.id},{lot:l.id}],usage:[]};
        assert.equal(pickStop(only,needs,role),undefined);
        only.flow.guests.pop();
        assert.equal(pickStop(only,needs,role).id,l.id);
    }
});
test('a family links two paid identities, meets away from the exit and goes home together after a cold save',()=>{
    const sim=partyArrival();
    try{
        const view=until(sim,v=>v.actors.some(g=>g.phase==='meet'));
        const pair=view.actors.filter(v=>v.party===3);
        assert.equal(pair.length,2);
        assert.deepEqual(pair.map(g=>g.role),['family','child']);
        assert.equal(pair[0].habitat,pair[1].habitat);
        assert.notEqual(pair[0].wallet,pair[1].wallet);
        assert.equal(pair.find(g=>g.phase==='meet').thought[0].includes('keluargaku'),true);
        assert.ok(pair[0].needs.hydration<profiles.family.base);
        const before=sim.snapshot(),save=career.serialize(before);
        for(const corrupt of [
            v=>v.party=0,v=>v.party++,v=>v.wallet--,v=>v.wallet=999,v=>v.reason='maybe',
            v=>v.needs.fun=101,v=>v.needs.joy=-1,v=>v.serial=2
        ]){
            const wire=JSON.parse(save);
            corrupt(wire.park.flow.guests.find(g=>g.serial===4));
            assert.equal(career.parse(JSON.stringify(wire)).ok,false,String(corrupt));
            assert.ok(career.parse(save).ok);
        }
        const cold=createSimulation(career.parse(save).value);
        try{
            const roles=new Set(view.actors.map(v=>v.role));
            let departed=false;
            for(let n=0;n<600;n++){
                sim.advance(100);cold.advance(100);
                const all=cold.parkVisitView().actors;
                for(const v of all){roles.add(v.role);assert.ok(v.thought.every(t=>t.length>0))}
                const count=all.filter(v=>v.party===3).length;
                assert.ok(count===2||count===0);
                if(!count)departed=true;
            }
            assert.ok(departed);
            assert.ok(roles.has('student')&&roles.has('naturalist')&&roles.has('traveler'));
            assert.deepEqual(cold.snapshot(),sim.snapshot());
            for(const a of pair)assert.equal(cold.snapshot().admissions.filter(x=>x.visitorId===a.id).length,1);
        }finally{cold.dispose()}
    }finally{sim.dispose()}
});

test('opening the gate retains animal welfare and access as the source of demand, with no lone child across a migration gap',()=>{
    const s=seed();
    s.visitorFlow.open=true;
    for(const a of s.animals)a.welfare=90;
    const strong=attractionView(s);assert.ok(strong.ready);
    for(const a of s.animals)a.welfare=20;
    const weak=attractionView(s);assert.ok(weak.ready);
    assert.ok(weak.intervalTicks>strong.intervalTicks);
    const path=s.world.tiles.find(t=>t.path&&t.cell.x===1&&t.cell.z===7);
    path.path=false;
    assert.equal(attractionView(s).ready,false);
    path.path=true;
    assert.equal(attractionView(s).ready,true);
    assert.equal(roleOf({serial:4,party:0}),'student');
    assert.equal(roleOf({serial:4,party:3}),'child');
});

test('dense visitor rendering keeps all one hundred walkers and uses compact bodies after the first twenty-four',()=>{
    const sim=partyArrival(),people=createParkPeople(sim.snapshot().world);
    try{
        const view=until(sim,v=>v.actors.some(g=>g.phase==='approach'));
        const actors=Array.from({length:100},(_,i)=>({...view.actors[0],serial:i+1,role:types[i%6]}));
        people.update({...view,actors},250,false);
        const counts=Object.fromEntries(people.group.children.map(m=>[m.name,m.count]));
        assert.equal(counts['Visitor crowd'],76);
        assert.equal(counts['Visitor body'],24);
        assert.ok(counts['Visitor camera']>0);
        for(const child of people.group.children)assert.ok(child.instanceMatrix.array.every(Number.isFinite));
        people.dispose();
        assert.equal(people.group.children.length,0);
    }finally{sim.dispose()}
});
