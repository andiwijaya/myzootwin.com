import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, OrthographicCamera } from 'three';
import { createPlacementPreview } from '../src/game/render3d/placement-preview.ts';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { gateRoutes, starterSites } from '../src/game/world/starter-route.ts';
import { prepareSpeciesHabitat, validateSpeciesHabitatPlacement } from '../src/game/world/species-habitat.ts';
import { analyzePaths, validatePathPlacement } from '../src/game/world/paths.ts';
import { firstMissionGuide } from '../src/game/missions/onboarding.ts';
import { macawRuntimeView } from '../src/game/core/runtime-state.ts';

const fresh=()=>parkCodec('career').prepare(createInitialState());
const cell=(world,p)=>world.tiles.find(t=>t.cell.x===p.x&&t.cell.z===p.z);
const at=(site,x,z)=>site.anchor.x===x&&site.anchor.z===z;

test('new and expanded maps recommend a five-tile clearing that keeps the elephant grove open',()=>{
    for(const state of [createInitialState(),fresh()]){
        const sim=createSimulation(state);
        const before=sim.snapshot();
        try{
            assert.deepEqual(sim.onboardingView().target,{x:4,z:4});
            const {sites}=starterSites(state.world);
            const site=sites[0];
            assert.ok(at(site,4,4));
            assert.equal(site.missing.length,5);
            assert.equal(site.route.length,6);
            assert.deepEqual(site.route[0],state.world.gate);
            assert.ok(site.route.every(c=>c.z<10));
            if(state.schemaVersion===5){
                const central=sites.find(s=>at(s,10,12));
                assert.equal(central.missing.length,12);
                const built=prepareSpeciesHabitat(state.world,site.anchor,'habitat-grove','macaw-aviary');
                assert.ok(built.ok);
                for(const tile of site.missing)cell(built.world,tile).path=true;
                assert.equal(validateSpeciesHabitatPlacement(built.world,{x:3,z:11},'elephant-grove').reason,'ready');
            }
            assert.deepEqual(sim.snapshot(),before);
        }finally{sim.dispose()}
    }
});

test('every proposed site has a legal, connected and reproducible path without scenery or diagonals',()=>{
    const s=fresh();
    const plan=starterSites(s.world);
    assert.deepEqual(starterSites(structuredClone(s.world)),plan);
    assert.ok(plan.sites.length>21);
    for(const site of plan.sites){
        const built=prepareSpeciesHabitat(s.world,site.anchor,'habitat-test-route','macaw-aviary');
        assert.equal(built.ok,true);
        const copy=built.world;
        assert.deepEqual(gateRoutes(copy)(site.cells),{route:site.route,missing:site.missing});
        for(const target of site.missing){
            assert.equal(validatePathPlacement(copy,target).reason,'ready');
            cell(copy,target).path=true;
            assert.ok(analyzePaths(copy).reachable.some(p=>p.x===target.x&&p.z===target.z));
        }
        assert.equal(analyzePaths(copy).habitats[0].connected,true);
    }
});

test('reroutes around an occupied approach, reuses existing paths and falls back from a blocked footprint',()=>{
    const s=fresh(),world=s.world;
    const first=starterSites(world).sites[0];
    cell(world,first.missing.at(-1)).occupantId='future-boundary';
    const next=gateRoutes(world)(first.cells);
    assert.ok(next);
    assert.ok(!next.missing.some(p=>cell(world,p).occupantId));
    for(const p of next.missing)cell(world,p).path=true;
    assert.equal(gateRoutes(world)(first.cells).missing.length,0);
    cell(world,first.anchor).path=true;
    const alternate=starterSites(world).sites[0];
    assert.ok(alternate&&!at(alternate,4,4));
    assert.equal(validateSpeciesHabitatPlacement(world,alternate.anchor,'macaw-aviary').reason,'ready');
});

test('a longer owned path beats a short paid path, but the gate must remain connected',()=>{
    const s=fresh(),world=s.world;
    const site=starterSites(world).sites[0];
    for(const [x,z] of [[1,9],[2,9],[3,9],[4,9],[4,8],[4,7],[4,6]])cell(world,{x,z}).path=true;
    const owned=gateRoutes(world)(site.cells);
    assert.equal(owned.missing.length,0);
    assert.ok(owned.route.length>site.route.length);
    for(const t of world.tiles){
        if(Math.abs(t.cell.x-world.gate.x)+Math.abs(t.cell.z-world.gate.z)===1){
            t.path=false;t.occupantId='blocked';
        }
    }
    const inaccessible=starterSites(world);
    assert.equal(inaccessible.buildable,true);
    assert.equal(inaccessible.sites.length,0);
    const guide=firstMissionGuide(macawRuntimeView(s));
    assert.equal(guide.stage,'blocked');
    assert.equal(guide.reason,'access');
    cell(world,{x:1,z:7}).occupantId=null;
    assert.equal(firstMissionGuide(macawRuntimeView(s)).stage,'habitat');
});

test('guide overlays reuse one instanced draw, show only new cells, and release exactly once',()=>{
    const sim=createSimulation(fresh());
    const preview=createPlacementPreview(()=>sim.snapshot().world,
        {identities:new Map(),bounds:new Map(),batches:[]},new OrthographicCamera(),
        ()=>({left:0,top:0,width:390,height:300}),()=>{});
    try{
        assert.equal(preview.group.getObjectByName('Starter route'),undefined);
        assert.equal(preview.materials.length,3);
        const quote=sim.starterQuote();
        preview.showStarter(quote);
        const layer=preview.group.getObjectByName('Starter route');
        assert.equal(layer.isInstancedMesh,true);
        assert.equal(layer.count,9);
        const tint=new Color();
        layer.getColorAt(0,tint);assert.equal(tint.getHexString(),'ffc342');
        layer.getColorAt(8,tint);assert.equal(tint.getHexString(),'24bea4');
        preview.showStarter(null);
        assert.equal(layer.visible,false);
        assert.equal(layer.count,0);
        assert.equal(sim.buildPath(quote.missing[0],sim.commandRevision()).ok,true);
        preview.showStarter(sim.starterQuote(quote.anchor));
        assert.equal(preview.group.getObjectByName('Starter route'),layer);
        assert.equal(layer.visible,true);
        assert.equal(layer.count,8);
        assert.equal(layer.geometry,preview.geometries[1]);
        let disposed=0;
        layer.addEventListener('dispose',()=>disposed++);
        layer.material.addEventListener('dispose',()=>disposed++);
        preview.dispose();preview.dispose();
        assert.equal(disposed,2);
        assert.equal(preview.group.getObjectByName('Starter route'),undefined);
    }finally{
        preview.dispose();
        for(const resource of [...preview.materials,...preview.geometries])resource.dispose();
        sim.dispose();
    }
});
