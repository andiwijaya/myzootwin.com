import assert from 'node:assert/strict';
import test from 'node:test';
import {readBaselineStates} from '../scripts/qa/zebra/baseline-fixtures.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {career,seed,construct} from './helpers/park-visits.mjs';
import {careerLevel,careerView,REVIEW_INTERVAL,STEP,TOP} from '../src/game/park/progress.ts';
import {careerText} from '../src/game-entry/park-career.ts';
import {collections} from '../src/game/park/collections.ts';
import {brush} from '../src/game/park/planner.ts';
import {catalog} from '../src/game/park/catalog.ts';
import {gardenLights} from '../src/game/render3d/park-garden-effects.ts';
import {Matrix4,Vector3} from 'three';

test('migrations recover each mission milestone without awarding coins or duplicating achievement records',()=>{
    const expected={
        'v1-new':[1,0],'v1-zeroCash':[1,0],'v1-q01':[2,5],'v1-midQ02':[2,5],'v1-midVisitor':[2,8],
        'v1-longLedger':[3,10],'v1-q04Ready':[3,10],'v1-q04Claimed':[4,15],'v1-indonesian':[4,15],
        'v2-earned':[6,25],'v3-earned':[8,35],'v4-earned':[10,45]
    };
    for(const {id,state} of readBaselineStates()){
        const base=structuredClone(state);
        let current=career.prepare(state);
        const first=careerView(current);
        assert.deepEqual([first.level,first.xp],expected[id],id);
        assert.equal(first.level,careerLevel(current));
        for(let n=0;n<2;n++){
            const sim=createSimulation(current);
            try{
                const view=sim.parkCareer();
                assert.deepEqual(view,first);
                view.achievements[0].push('forged');
                assert.deepEqual(sim.parkCareer(),first);
                const result=career.parse(career.serialize(sim.snapshot()));
                assert.equal(result.ok,true,result.path);
                current=result.value;
                assert.equal(current.currency,base.currency);
                assert.deepEqual(current.ledger,base.ledger);
                assert.deepEqual(current.missions.rewards,base.missions.rewards);
            }finally{sim.dispose()}
        }
        assert.deepEqual(state,base);
    }
});

// Isolate the level calculation from the validated command run. These
// threshold probes are intentionally never serialized as real saves.
test('career score retains old access, uses proof only and never wraps past level thirty',()=>{
    const s=career.prepare(readBaselineStates().find(v=>v.id==='v4-earned').state);
    for(const [index,stage] of [s.giraffePlains,s.lionSavanna,s.elephantGrove].entries()){
        const floor=8-index*2;
        while(stage.missions.rewards.length>1){
            stage.missions.rewards.pop();
            assert.equal(careerLevel(s),floor+1);
        }
        stage.missions.rewards.pop();
        assert.equal(careerLevel(s),floor);
    }
    const a=career.prepare(readBaselineStates().find(v=>v.id==='v4-earned').state);
    const f=a.visitorFlow.feedback;
    f.scored=30;f.positive=29;
    assert.equal(careerView(a).credit,59);
    assert.equal(careerLevel(a),10);
    f.positive=30;
    a.tick+=REVIEW_INTERVAL*110;
    for(let n=0;n<=110;n++){
        f.scored=30+n;
        const v=careerView(a);
        assert.equal(v.level,Math.min(30,10+Math.floor(n/5)));
        assert.equal(v.remaining,v.level===30?0:5-n%5);
        assert.equal(v.xp,45+n);
        assert.equal(careerLevel(a),v.level);
    }
    f.scored=32;
    assert.equal(careerLevel(a),10);
    for(let n=1;n<=4;n++){
        a.zebraGrasslands.missions.rewards.push({missionId:'ZQ0'+n});
        assert.equal(careerView(a).level,10+n);
        assert.equal(careerView(a).xp,47+STEP*n);
    }
});

test('early positive reviews enter the career one at a time after GQ04, without dropping or paying them twice',()=>{
    const s=career.prepare(readBaselineStates().find(v=>v.id==='v4-earned').state);
    const finish=s.giraffePlains.missions.rewards.at(-1).tick;
    const f=s.visitorFlow.feedback;
    f.scored=54;f.positive=54;
    s.tick=finish;
    const first=careerView(s);
    assert.equal(first.level,10);
    assert.equal(first.xp,45);
    assert.equal(first.pending,48);
    assert.match(careerText(first,'id').task,/48 XP/);
    assert.match(careerText(first,'en').task,/48 XP/);
    for(let i=1;i<=48;i++){
        s.tick=finish+REVIEW_INTERVAL*i-1;
        assert.equal(careerView(s).xp,45+i-1);
        s.tick++;
        const v=careerView(s);
        assert.equal(v.xp,45+i);
        assert.equal(v.pending,48-i);
        assert.equal(careerLevel(s),Math.min(30,1+Math.floor((45+i)/STEP)));
        assert.deepEqual(careerView(structuredClone(s)),v);
    }
    s.tick+=12000;
    assert.equal(careerView(s).xp,93);
    f.scored++;f.positive++;
    assert.equal(careerView(s).xp,95);
    assert.equal(careerView(s).pending,0);
});

test('the ID and EN itinerary exposes every level, its XP, permanent designs and the next actionable task',()=>{
    const s=seed(),v=careerView(s);
    const fixture=new Map([[1,'Macaw'],[2,'gardens'],[3,'Fruit Cart'],[4,'Elephants'],[5,'Keepers'],
        [6,'Lions'],[7,'Playground'],[8,'Giraffes'],[9,'Safari Train'],[10,'Zebras'],
        [15,'Ocean World'],[20,'Ferris wheel'],[25,'Cable car'],[30,'Night Safari']]);
    for(const lang of ['id','en']){
        const text=careerText(v,lang);
        assert.ok(text.task.includes('Q03')&&text.task.includes('Q02'));
        assert.ok(text.next.includes('5 XP'));
        assert.equal(text.rows.length,TOP);
        assert.equal(text.rows.filter(r=>r.earned).length,2);
        assert.equal(new Set(text.rows.map(r=>r.title)).size,TOP);
        for(const [i,r] of text.rows.entries()){
            assert.equal(r.xp,i*STEP);assert.equal(r.level,i+1);
            if(lang==='en'&&fixture.has(r.level))assert.ok(r.title.includes(fixture.get(r.level)));
        }
        for(const reward of Object.values(collections)){
            const label=text.rows[reward.level-1];
            assert.ok(label.title.includes(reward[lang]));
        }
        const max=careerText({...v,level:30,xp:145,remaining:0},lang);
        assert.equal(max.next,'');assert.equal(max.rows.filter(r=>!r.earned).length,0);
    }
});
test('early saves can preview but cannot buy or inject late designs at matching prices',()=>{
    const sim=createSimulation(seed());
    try{
        const p={x:-11,z:3},before=sim.snapshot();
        for(const k of Object.keys(collections)){
            const plan=sim.previewEdit(brush(k,p));
            assert.equal(plan.reason,'locked',k);
            assert.equal(plan.quote,null);
            assert.equal(plan.ghost[0].kind,k);
        }
        assert.deepEqual(sim.snapshot(),before);
        assert.equal(catalog.statue.price,catalog.gum.price);
        construct(sim,brush('statue',p));
        const saved=career.serialize(sim.snapshot());
        const doc=JSON.parse(saved);
        doc.park.layout.lots[0].kind='gum';
        assert.equal(career.parse(JSON.stringify(doc)).ok,false);
        assert.equal(career.parse(saved).ok,true);
        construct(sim,{...brush('statue',p),source:1,tool:'remove'});
        const removed=career.serialize(sim.snapshot()),q=JSON.parse(removed);
        q.park.layout.undo.restore[0].kind='gum';
        assert.equal(career.parse(JSON.stringify(q)).ok,false);
        assert.equal(career.parse(removed).ok,true);
    }finally{sim.dispose()}
});
test('lantern tree sockets rotate with their parent, moon garden and lamp share a single night draw, no leftovers',()=>{
    const lights=gardenLights({width:24,height:26});
    try{
        const tree={kind:'fireflies',id:1,turn:0,x:-6,z:0};
        lights.reset([tree,{...tree,kind:'lantern',x:-4,id:2},{...tree,kind:'moonGarden',x:-3,id:3}]);
        const [batch]=lights.group.children;
        assert.equal(batch.count,11);
        lights.animate(0,0,false,false);assert.equal(batch.visible,false);
        lights.animate(1,.8,true,true);assert.equal(batch.visible,true);
        const matrix=new Matrix4();
        batch.getMatrixAt(0,matrix);const a=new Vector3().setFromMatrixPosition(matrix);
        lights.reset([{...tree,turn:1}]);
        assert.equal(lights.group.children.length,1);
        lights.group.children[0].getMatrixAt(0,matrix);const b=new Vector3().setFromMatrixPosition(matrix);
        assert.ok(Math.abs(a.x-b.x-.59)<.001&&Math.abs(b.z-a.z-.59)<.001);
        lights.reset([]);assert.equal(lights.group.children.length,0);
    }finally{lights.dispose()}
});
