import test from 'node:test';
import {watchBirdNames} from '../src/game-entry/animal-info.ts';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/game/core/simulation.ts';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';

const names=[{id:'macaw-2',label:'Nara'},{id:'macaw-1',label:'Ayu'}];
const codec=parkCodec('career');
test('personal names follow the stable bird IDs; reserved, malformed, foreign, paused and duplicate labels are safe',()=>{
    const sim=createSimulation(codec.prepare(createInitialState()));
    try{
        const q=sim.starterQuote(),plan=sim.prepareStarter(q);
        assert.ok(plan.ok&&sim.acceptCommittedStarter(plan.state,q));
        assert.equal(sim.renameMacaws(names),false);
        assert.equal(sim.claimMission({id:'Q01',command:sim.commandRevision()}).ok,true);
        assert.ok(sim.birds('welcome'));
        assert.equal(sim.birds('welcome'),false);
        const before=sim.snapshot();
        assert.notDeepEqual(before.animals[0].position,before.animals[1].position);
        for(const input of [
            [names[0],names[0]],[{id:'missing',label:'Ayu'}],
            [{id:'macaw-1',label:'x'.repeat(25)}],[{id:'macaw-1',label:'<b>'}],
            [{id:'macaw-2',label:' Nara'}],[{id:'macaw-1',label:'Apa\nItu'}],
            [{...names[1],id2:'foreign'}]
        ]){
            assert.equal(sim.renameMacaws(input),false);
            assert.deepEqual(sim.snapshot(),before);
        }
        sim.setPaused(true);assert.equal(sim.renameMacaws(names),false);
        sim.setPaused(false);assert.equal(sim.renameMacaws(names),true);
        const after=sim.snapshot();
        assert.deepEqual(after.animals,before.animals);
        assert.equal(after.currency,before.currency);
        assert.deepEqual(after.missions,before.missions);
        const wire=codec.serialize(after);
        const foreign=JSON.parse(wire);
        foreign.park.names[0].id='foreign';
        assert.equal(codec.parse(JSON.stringify(foreign)).ok,false);
        const reopened=codec.parse(wire);
        assert.equal(reopened.ok,true);
        const cold=createSimulation(reopened.value);
        try{
            const birdNames=cold.birdsView().birds.map(b=>[b.id,b.nickname]);
            assert.deepEqual(birdNames,[['macaw-1','Ayu'],['macaw-2','Nara']]);
            assert.ok(cold.renameMacaws([]));
            assert.equal(cold.birdsView().birds.some(b=>b.nickname),false);
        }finally{cold.dispose()}
    }finally{sim.dispose()}
});

test('opening macaw names restores once before input and a late toggle cannot replace typed or pasted text',async()=>{
    const previous=globalThis.MutationObserver;
    const events=new AbortController(),editor=new EventTarget();
    const fields=[{value:'old draft'},{value:'old draft'}],result={textContent:'old message'};
    let change,disconnected=false,reads=0;
    let birds=[{nickname:'Ayu'},{}];
    globalThis.MutationObserver=class {
        constructor(fn){change=fn}
        observe(target,options){
            assert.equal(target,editor);
            assert.deepEqual(options,{attributes:true,attributeFilter:['open']});
        }
        disconnect(){disconnected=true}
    };
    const open=async value=>{
        editor.open=value;
        queueMicrotask(change);
        await Promise.resolve();
    };
    try{
        editor.open=false;
        watchBirdNames(editor,fields,result,()=>{reads++;return birds},events.signal);
        assert.equal(reads,0);
        await open(true);
        assert.deepEqual(fields.map(f=>f.value),['Ayu','']);
        assert.equal(result.textContent,'');
        fields[0].value='Kelana';
        fields[1].value='Surya';
        result.textContent='Name validation';
        editor.dispatchEvent(new Event('toggle'));
        assert.deepEqual(fields.map(f=>f.value),['Kelana','Surya']);
        assert.equal(result.textContent,'Name validation');
        await open(false);
        assert.equal(reads,1);
        birds=[{}, {nickname:'Biru'}];
        await open(true);
        assert.deepEqual(fields.map(f=>f.value),['','Biru']);
        assert.equal(reads,2);
        events.abort();
        assert.ok(disconnected);
        await open(true);
        assert.equal(reads,2);
    }finally{
        events.abort();
        if(previous===undefined)delete globalThis.MutationObserver;
        else globalThis.MutationObserver=previous;
    }
});
