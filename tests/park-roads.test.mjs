import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState } from '../src/game/core/initial-state.ts';
import { createSimulation } from '../src/game/core/simulation.ts';
import { parkCodec } from '../src/game/persistence/save-v6.ts';
import { brush,lotAt } from '../src/game/park/planner.ts';
import { kinds,catalog,street,broad,tag } from '../src/game/park/catalog.ts';
import { network,findWay,topology,pathMask,lanes } from '../src/game/park/paths.ts';
import { roadModel } from '../src/game/render3d/park-road-art.ts';
import { acquire } from './helpers/park-land.mjs';

const codec=parkCodec('career');
const before=acquire(codec.prepare(createInitialState()),[1]);
const start={...brush('dirt',{x:0,z:7}),tool:'sweep',toX:-6};
const apply=(sim,draft)=>{
    const {reason,quote}=sim.previewEdit(draft);
    assert.equal(reason,null,JSON.stringify(draft)+' '+reason);
    const out=sim.prepareParkEdit(quote);
    assert.ok(out.ok,out.reason);
    const saved=codec.parse(codec.serialize(out.state));
    assert.ok(saved.ok);
    assert.ok(sim.acceptCommittedParkEdit(saved.value,quote));
};
const remove=lot=>({...brush(lot.kind,lot,lot.turn),tool:'remove',source:lot.id});

test('every surface offers one and two lanes, valid paths both ways, independent cost, real elbows, T and cross junctions',()=>{
    const variants=kinds.filter(street);
    assert.equal(variants.length,8);
    for(const kind of variants){
        const sim=createSimulation(before);
        try{
            apply(sim,{...start,kind,toX:-7,toZ:4});
            assert.equal(sim.snapshot().currency,before.currency-11*catalog[kind].price);
            const corner={x:-7,z:7},end={x:-7,z:4};
            const nav=sim.parkRoads();
            assert.equal(lanes(nav,corner),broad(kind)?2:1);
            assert.equal(topology(pathMask(corner,nav)),'bend');
            assert.equal(topology(pathMask({x:-3,z:7},nav)),'straight');
            assert.equal(topology(pathMask(end,nav)),'end');
            const outbound=findWay(nav,nav.gate,end);
            assert.equal(outbound.length,13);
            assert.deepEqual(findWay(nav,end,nav.gate),outbound.toReversed());
            apply(sim,brush(kind,{x:-8,z:7}));
            assert.equal(topology(pathMask(corner,sim.parkRoads())),'tee');
            apply(sim,brush(kind,{x:-7,z:8}));
            assert.equal(topology(pathMask(corner,sim.parkRoads())),'cross');
            const bad=remove(lotAt(sim.parkLots(),corner));
            assert.equal(sim.previewEdit(bad).reason,'access');
            const fresh=network(codec.parse(codec.serialize(sim.snapshot())).value);
            assert.equal(findWay(fresh,{x:-8,z:7},{x:-7,z:8}).length,3);
            assert.equal(topology(pathMask({x:20,z:-70},fresh)),'isolated');
        }finally{sim.dispose()}
    }
});

test('128 road shapes have finite, upward normals, fit their bounds and extend only to their joined edges',()=>{
    for(const kind of kinds.filter(street))for(let mask=0;mask<16;mask++){
        const g=roadModel(kind,mask),a=g.attributes,b=g.boundingBox;
        for(const attr of Object.values(a))assert.ok(attr.array.every(Number.isFinite),kind+' '+mask);
        for(let i=0;i<a.normal.count;i++)assert.ok(a.normal.getY(i)>.99,kind+' '+mask+' at '+i);
        [-b.min.z,b.max.x,b.max.z,-b.min.x].forEach((edge,index)=>{
            assert.ok(edge<=.501);
            assert.equal(edge>.495,!!(mask&(1<<index)),kind+' '+mask+' edge '+index);
        });
        g.dispose();
    }
});

test('only a correctly oriented deck can join a river and carry a route over its two landing cells, even after reload',()=>{
    for(const kind of ['bridge','rope']){
        const sim=createSimulation(before);
        const point={x:-7,z:7},base=brush(kind,point);
        try{
            apply(sim,start);
            assert.equal(sim.previewEdit(base).reason,'water');
            apply(sim,{...brush('river',{x:-7,z:5}),tool:'sweep',toZ:9});
            assert.equal(sim.previewEdit(brush('dirt',point)).reason,'occupied');
            assert.equal(sim.previewEdit({...base,turn:1}).reason,'bank');
            assert.equal(sim.previewEdit(brush('timber',{x:-8,z:7})).reason,'access');
            const prior=sim.snapshot();
            apply(sim,base);
            assert.equal(sim.snapshot().currency,prior.currency-catalog[kind].price);
            const surface=lotAt(sim.parkLots(),point);
            assert.equal(surface.kind,kind);
            assert.equal(sim.previewEdit(brush(kind,point)).reason,'occupied');
            assert.equal(sim.previewEdit(brush('bench',{x:-8,z:7},3)).reason,'bank');
            apply(sim,brush('timber',{x:-8,z:7}));
            const endpoint={x:-8,z:7},s=sim.snapshot(),paths=network(s);
            const trip=findWay(paths,paths.gate,endpoint);
            assert.deepEqual(trip.slice(-3),[{x:-6,z:7},point,endpoint]);
            assert.deepEqual(findWay(paths,endpoint,paths.gate),trip.toReversed());
            assert.equal(pathMask(point,paths),10);
            assert.equal(sim.previewEdit(remove(surface)).reason,'access');
            const river=s.park.layout.lots.find(l=>l.kind==='river'&&tag(l)===tag(point));
            assert.equal(sim.previewEdit(remove(river)).reason,'water');
            const wire=JSON.parse(codec.serialize(s));
            wire.park.layout.lots.find(l=>l.kind===kind).turn=1;
            assert.equal(codec.parse(JSON.stringify(wire)).ok,false);
            assert.deepEqual(codec.parse(codec.serialize(s)).value,s);
            apply(sim,remove(lotAt(sim.parkLots(),endpoint)));
            apply(sim,remove(surface));
            assert.equal(lotAt(sim.parkLots(),point).kind,'river');
        }finally{sim.dispose()}
    }
});

test('an isolated span never creates a sideways connection through the rails',()=>{
    const sim=createSimulation(before);
    try{
        apply(sim,start);
        apply(sim,brush('river',{x:-7,z:7}));
        assert.equal(sim.previewEdit(brush('rope',{x:-7,z:7},1)).reason,'access');
        apply(sim,brush('rope',{x:-7,z:7}));
        assert.equal(sim.previewEdit(brush('stone',{x:-7,z:6})).reason,'access');
        apply(sim,brush('stone',{x:-6,z:6}));
        apply(sim,brush('stone',{x:-7,z:6}));
        const nav=sim.parkRoads();
        const path=findWay(nav,{x:-7,z:6},{x:-7,z:7});
        assert.equal(path.length,4);
        assert.equal(pathMask({x:-7,z:7},nav),2);
    }finally{sim.dispose()}
});
