import {createTropicalDiorama} from '../src/game/render3d/tropical-diorama.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,OrthographicCamera} from 'three';
import {PARK_DAY_MS,parkTime,skyAt} from '../src/game/core/park-time.ts';
import {createCreekWeather} from '../src/game/render3d/weather.ts';
import {createSanctuaryLighting} from '../src/game/render3d/sanctuary-lighting.ts';
import {createInitialState} from '../src/game/core/initial-state.ts';
import {createSimulation} from '../src/game/core/simulation.ts';
import {validateSaveV6,serializeSaveV6,migrateToV6} from '../src/game/persistence/save-v6.ts';

test('Clock, daylight and fronts use no wall clock, hidden-tab advance or random samples',()=>{
    const phases=new Set(),weather=new Set();
    assert.equal(PARK_DAY_MS,1200000);
    for(let t=0;t<=2*PARK_DAY_MS;t+=100){
        const s=skyAt(t);
        assert.ok(s.minute>=0&&s.minute<1440);
        for(const n of [s.cloud,s.rain,s.night,s.warmth])assert.ok(Number.isFinite(n)&&n>=0&&n<=1);
        assert.ok(s.rain===0||s.weather==='rain');
        if(t){
            const before=skyAt(t-100);
            for(const n of ['cloud','rain','night','warmth'])assert.ok(Math.abs(s[n]-before[n])<.043);
        }
        phases.add(s.phase);weather.add(s.weather);
    }
    assert.deepEqual([...phases],['morning','day','sunset','night']);
    assert.deepEqual([...weather],['clear','overcast','rain']);
    for(const value of [-1,NaN,Infinity])assert.throws(()=>skyAt(value));
    assert.equal(parkTime(skyAt(0),'id').label,'Hari 1 · 07:00 · Pagi · Cerah');
    assert.equal(parkTime(skyAt(849900),'en').time,'23:59');
    assert.equal(parkTime(skyAt(850000),'en').label,'Day 2 · 00:00 · Night · Clear');
    for(const n of [1,2,30,4000]){
        assert.equal(skyAt(n*PARK_DAY_MS).day,n+1);
        assert.equal(parkTime(skyAt(n*PARK_DAY_MS),'id').time,'07:00');
    }
});
test('Both speeds keep midnight and the first tick after cold resume continuous',()=>{
    // Real fixed steps through a whole day in the new empty zoo.
    const save=migrateToV6(createInitialState());assert.ok(save.ok);
    const s=createSimulation(save.value);
    try{
        s.setSpeed(10);
        for(let i=0;i<849;i++)s.advance(100);
        s.setSpeed(1);for(let i=0;i<9;i++)s.advance(100);
        assert.equal(s.inspect().gameTimeMs,849900);
        const prior=s.snapshot();
        s.setPaused(true);s.advance(60000);
        assert.deepEqual(s.snapshot(),prior);
        const stored=validateSaveV6(JSON.parse(serializeSaveV6(prior,'career')),'career');
        assert.ok(stored.ok);
        const next=createSimulation(stored.value);
        try{
            s.setPaused(false);s.advance(100);next.advance(100);
            assert.equal(next.inspect().gameTimeMs,850000);
            assert.deepEqual(skyAt(s.inspect().gameTimeMs),skyAt(next.inspect().gameTimeMs));
            assert.equal(skyAt(next.inspect().gameTimeMs).day,2);
            next.setSpeed(10);
            for(let i=0;i<350;i++)next.advance(100);
            assert.equal(next.inspect().gameTimeMs,PARK_DAY_MS);
            assert.equal(skyAt(next.inspect().gameTimeMs).minute,420);
        }finally{next.dispose();}
    }finally{s.dispose();}
});
test('Day reference, night contrast and neutral studio use one light pair. No new shadow pass for changes of tint',()=>{
    const scene=new Scene(),renderer={shadowMap:{}};
    const lights=createSanctuaryLighting(scene,renderer);
    const original=[lights.sky.color.getHex(),lights.sun.color.getHex(),lights.sun.intensity];
    try{
        lights.setLowGraphics(false);
        const passes=lights.inspect().staticShadowRefreshRequests;
        lights.illuminate(skyAt(1385400));
        assert.deepEqual([lights.sky.color.getHex(),lights.sun.color.getHex(),lights.sun.intensity],original);
        lights.illuminate(skyAt(760000));
        assert.ok(lights.sun.color.b>lights.sun.color.r);
        assert.ok(lights.sun.intensity>=1&&lights.sky.intensity>=1.65);
        // A deep blue key alone obscures ears and the tip of grey trunks.
        const red=lights.sky.color.r*lights.sky.intensity+lights.sun.color.r*lights.sun.intensity;
        const green=lights.sky.color.g*lights.sky.intensity+lights.sun.color.g*lights.sun.intensity;
        assert.ok(red>1.30&&red<2);
        assert.ok(green>1.9&&green<3.2);
        assert.ok(lights.sky.color.b>lights.sky.color.g&&lights.sky.color.g>lights.sky.color.r);
        assert.ok(renderer.toneMappingExposure>=.85&&renderer.toneMappingExposure<1);
        lights.illuminate(skyAt(760000),false);
        assert.deepEqual([lights.sky.color.getHex(),lights.sun.color.getHex(),lights.sun.intensity],original);
        assert.equal(lights.inspect().staticShadowRefreshRequests,passes);
    }finally{lights.dispose();}
});
test('Rain stays attached to the view. Pause replays identical vertices. Low caps, reduce removes and disposal frees geometry.',()=>{
    const scene=new Scene(),camera=new OrthographicCamera(-5,5,4,-4,.1,100);
    const rain=createCreekWeather(scene);
    const time=491300;
    const cast=(time,low=false,reduce=false,visible=true,focus=false)=>rain.update(camera,skyAt(time),time,low,reduce,visible,focus);
    let disposed=0;
    scene.traverse(o=>{if(o.geometry)o.geometry.addEventListener('dispose',()=>disposed++);});
    const world=createInitialState().world;
    world.tiles.forEach(t=>{if(t.terrain==='land')t.path=true;});
    rain.sync(world);
    const geometry=scene.getObjectByName('Drizzle').geometry;
    const current=()=>geometry.attributes.position.array.slice();
    cast(0);assert.equal(rain.inspect().rainStreaks,0);
    cast(time);assert.equal(rain.inspect().rainStreaks,96);const a=current();
    cast(time);assert.deepEqual(current(),a);
    cast(time+100);assert.notDeepEqual(current(),a);
    cast(time);assert.deepEqual(current(),a);
    cast(time,true);assert.equal(rain.inspect().rainStreaks,18);
    cast(time,true,true);assert.equal(rain.inspect().rainStreaks,0);
    cast(time,false,false,false);assert.equal(rain.inspect().rainStreaks,0);
    cast(760000);assert.ok(rain.inspect().pathLights>0&&rain.inspect().pathLights<=64);
    cast(760000,false,false,true,true);assert.equal(rain.inspect().pathLights,0);
    rain.dispose();rain.dispose();
    assert.equal(scene.children.length,0);assert.equal(disposed,2);
});

test('Only terrain changes tint, with no rebuild or additive changes after a day',()=>{
    const park=createTropicalDiorama(createInitialState().world);
    try{
        const terrain=park.group.getObjectByName('land and creek banks');
        const count=park.materials.length,vertices=terrain.geometry;
        const colours=park.materials.map(m=>m.color.clone());
        park.setNight(1);
        assert.ok(terrain.material.color.b>terrain.material.color.g);
        assert.ok(terrain.material.color.g>terrain.material.color.r);
        const cool=terrain.material.color.clone();
        for(let i=0;i<1200;i++)park.setNight(i%13/12);
        park.setNight(1);assert.deepEqual(terrain.material.color,cool);
        park.setNight(0);
        assert.deepEqual(park.materials.map(m=>m.color),colours);
        assert.equal(terrain.geometry,vertices);
        assert.equal(park.materials.length,count);
    }finally{
        for(const g of park.geometries)g.dispose();
        for(const m of park.materials)m.dispose();
    }
});
