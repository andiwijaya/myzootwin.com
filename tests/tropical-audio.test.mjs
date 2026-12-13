import test from 'node:test';
import assert from 'node:assert/strict';
import {createAmbience} from '../src/game/audio/ambience.ts';
import {createNatureSignals} from '../src/game/audio/nature.ts';
import {SOUND_RATE,notes,soundBuffer,heard,careSound} from '../src/game/audio/signals.ts';
import {VOLUME_SETTINGS_KEY,readVolume,saveVolume} from '../src/game/core/audio-settings.ts';
import {createSimulation} from '../src/game/core/simulation.ts';

function mixer(){
    const nodes=[],gains=[],buffers=[];
    const node=()=>({connected:false,connect(){this.connected=true;},disconnect(){this.connected=false;}});
    return {nodes,gains,buffers,state:'suspended',currentTime:0,destination:{},
        createBufferSource(){
            const source={...node(),start(){this.started=true;},stop(){this.stopped=true;}};
            nodes.push(source);return source;
        },
        createBuffer(ch,count,rate){
            assert.equal(ch,1);assert.equal(rate,SOUND_RATE);
            const buffer={copyToChannel(data){assert.equal(data.length,count);this.samples=data;}};
            buffers.push(buffer);return buffer;
        },
        createAnalyser(){return {...node(),getFloatTimeDomainData(arr){arr.fill(0);}};},
        createGain(){const g={...node(),gain:{value:0}};gains.push(g);return g;},
        addEventListener(){},removeEventListener(){},
        async suspend(){this.state='suspended';},async resume(){this.state='running';},async close(){this.state='closed';}
    };
}
const frame={habitat:'a',time:0,speed:1,listener:{x:2,z:2},active:true,locale:'id'};
const animal=(id,name,phase='idle',home='a')=>({id,name,habitatId:home,position:{x:2,z:2},motion:{phase}});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const note=(id,key='wing',gain=.9)=>({actor:'macaw-1',id,note:key,gain,name:'Makaw 1'});

test('Each original mono sound is bounded, deterministic, finite, audible and quiet at its edges',()=>{
    for(const key of Object.keys(notes)){
        const a=soundBuffer(key);
        assert.deepEqual(a,soundBuffer(key));
        assert.equal(a.length,Math.round(SOUND_RATE*notes[key][0]));
        assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<.9),key);
        assert.ok(a.some(x=>Math.abs(x)>.017),key);
        assert.ok(Math.abs(a[0])<.001&&Math.abs(a.at(-1))<.018,key);
    }
    assert.ok(heard(0,true,false)>heard(0,false,false));
    assert.ok(heard(1,true,false)>heard(10,true,false));
    for(const d of [-1,Infinity,NaN])assert.equal(heard(d,true,false),0);
    assert.equal(heard(1,true,true),0);
});
test('Volume is a local menu preference. A rejected store cannot mutate a save or mute preference',()=>{
    let stored;
    const store={getItem(k){assert.equal(k,VOLUME_SETTINGS_KEY);return stored;},setItem(k,v){assert.equal(k,VOLUME_SETTINGS_KEY);stored=v;}};
    for(const v of [undefined,null,NaN,false,-1,2.5,101,'50']){
        stored=JSON.stringify(v);assert.equal(readVolume(store),100);assert.equal(saveVolume(store,v),false);
    }
    for(const v of [0,1,50,100]){assert.ok(saveVolume(store,v));assert.equal(readVolume(store),v);}
    assert.equal(saveVolume({setItem(){throw Error('quota');}},70),false);
    assert.equal(readVolume({getItem(){throw Error('private');}}),100);
});
test('Trusted gesture, master volume, cooldowns, voice cap, buffer reuse, pause and dispose share a single parent context',async()=>{
    const c=mixer(),bus=createAmbience({factory:()=>c});
    bus.setPlaying(true);bus.gesture();bus.setVolume(50);
    assert.ok(!bus.cue(note('a')));assert.equal(c.nodes.length,0);
    bus.setMuted(false);assert.ok(!bus.cue(note('a')));
    assert.equal(bus.inspect().liveContexts,0);
    bus.gesture();await flush();
    assert.equal(bus.inspect().gain,.09);assert.equal(bus.inspect().liveContexts,1);
    assert.ok(bus.cue(note('a')));assert.equal(c.nodes.length,2);
    assert.ok(!bus.cue(note('a')));assert.ok(!bus.cue(note('b')));
    for(let i=0;i<100;i++)assert.ok(!bus.cue(note('burst'+i,'splash')));
    assert.equal(bus.inspect().played,1);assert.equal(bus.inspect().limited,101);
    c.nodes[1].onended();assert.equal(bus.inspect().voices,0);assert.equal(c.nodes[1].connected,false);
    c.currentTime=1;
    assert.ok(bus.cue(note('after')));assert.equal(c.buffers.length,2);
    for(const name of ['hoof','rustle','bite']){c.currentTime+=.2;assert.ok(bus.cue(note('x'+name,name)));}
    assert.equal(bus.inspect().voices,4);c.currentTime+=.2;assert.ok(!bus.cue(note('fifth','roar')));
    bus.setPlaying(false);assert.equal(bus.inspect().gain,0);assert.equal(bus.inspect().voices,0);
    assert.ok(!bus.cue(note('paused','drink')));
    await flush();bus.setPlaying(true);await flush();
    assert.ok(bus.cue(note('wet','splash')));
    bus.setVolume(0);assert.equal(bus.inspect().voices,0);assert.equal(bus.inspect().gain,0);await flush();
    assert.ok(!bus.cue(note('zero')));bus.setVolume(40);await flush();
    assert.ok(bus.cue(note('another')));bus.setMuted(true);assert.equal(bus.inspect().voices,0);await flush();
    assert.ok(!bus.cue(note('silent')));bus.stopSession();bus.dispose();await flush();
    assert.ok(c.nodes.every(n=>!n.connected)&&c.gains.every(g=>!g.connected));
    assert.equal(bus.inspect().liveNodes,0);assert.equal(bus.inspect().contextsClosed,1);
});

test('Movement, flock calls, interleaved species, shared event keys, pause, locale and hidden habitats have separate semantics',()=>{
    const a=animal('macaw-1'),b=animal('zebra-kira','Kira'),other=animal('lion-raka','Raka','idle','b');
    const cast=[a,b,other],sent=[],text=[];
    const s=createNatureSignals(mark=>sent.push(mark),line=>text.push(line));
    s.update(frame,cast);
    a.motion.phase='ascend';s.update({...frame,time:100},cast);
    assert.equal(sent[0].note,'wing');
    b.position.x+=.49;s.update({...frame,time:600},cast);assert.equal(sent[1].note,'hoof');
    b.position.x+=.49;s.update({...frame,time:600,active:false},cast);assert.equal(sent.length,2);
    const e={type:'animal-fed',animalId:b.id,gameTimeMs:700,tick:7,resourceId:'grass'};
    for(const x of [e,e,{...e,type:'zebra-grazed'},{...e,type:'lion-roared',animalId:other.id},{...e,animalId:a.id}])s.accept(x);
    s.update({...frame,time:700},cast);
    assert.deepEqual(sent.slice(2).map(e=>e.note),['rustle','bite']);
    assert.match(text.at(-1),/Kira makan.*Makaw 1 makan/);
    s.accept(e);s.update({...frame,time:700,active:false},cast);assert.equal(text.length,1);assert.equal(sent.length,4);
    s.update({...frame,time:3400},cast);assert.equal(text.at(-1),'');
    s.update({...frame,time:5600},cast);assert.equal(sent.at(-1).note,'call');
    const before=sent.length;
    s.update({...frame,habitat:'b',locale:'en',time:5700},cast);
    s.accept({...e,type:'lion-roared',animalId:other.id,tick:58});
    s.update({...frame,habitat:'b',locale:'en',time:5800},cast);
    assert.equal(sent.length,before+1);assert.equal(text.at(-1),'Raka roared');
    for(const [type,note] of [['elephant-bathed','splash'],['animal-drank','drink'],['giraffe-enriched','rustle'],['zebra-groomed','rustle'],['zebra-drank',undefined],['giraffe-browsed',undefined]])assert.equal(careSound({...e,type}),note);
    s.dispose();s.accept(e);s.update(frame,cast);assert.equal(s.inspect().pendingCues,0);
    assert.equal(s.inspect().signalListeners,0);assert.equal(text.at(-1),'');
});

for(const speed of [1,10])for(const amount of [0,1,2]){
    test('Two active macaws with '+amount+' portion(s) at '+speed+'x emit exactly the paid bites, no extra cue during pause or reload',()=>{
        const base=createSimulation();
        assert.ok(base.buildHabitat({x:4,z:4},'habitat-one').ok);
        assert.ok(base.birds('welcome'));base.food('place',0);
        const initial=base.snapshot(),r=initial.world.resources[0];
        base.dispose();r.stock=amount;r.portions=[amount?1:0,amount>1?1:0];
        const sim=createSimulation(initial);
        sim.setSpeed(speed);
        const sent=[],notice=[],events=[];
        const s=createNatureSignals(mark=>sent.push(mark),t=>notice.push(t));
        sim.subscribe(e=>{s.accept(e);if(e.type==='animal-fed')events.push(e);});
        const draw=(source=sim)=>{
            const {gameTimeMs,animals}=source.snapshot();
            s.update({...frame,habitat:'habitat-one',time:gameTimeMs,speed},animals);
        };
        try{
            draw();for(let i=0;i<100/speed;i++){sim.advance(100);draw();}
            sim.setPaused(true);
            for(let i=0;i<5;i++){sim.advance(100);draw();}
            assert.equal(sim.foodView().stock,0);
            assert.equal(events.length,amount);
            const bites=sent.filter(e=>e.note==='bite');
            assert.deepEqual(bites.map(e=>e.actor),events.map(e=>e.animalId));
            assert.equal(new Set(bites.map(e=>e.id)).size,amount);
            assert.equal(notice.some(t=>t.includes('makan')),amount!==0);
            const cold=createSimulation(sim.snapshot()),count=sent.length;
            cold.subscribe(s.accept);cold.setPaused(true);cold.advance(100);draw(cold);
            assert.equal(sent.length,count);
            cold.setPaused(false);cold.advance(100);draw(cold);
            assert.equal(sent.filter(e=>e.note==='bite').length,amount);cold.dispose();
        }finally{s.dispose();sim.dispose();}
    });
}
