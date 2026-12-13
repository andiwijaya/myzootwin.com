import {zooOverview} from '../src/game/core/zoo-overview.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {expedition,manifest,provision,submit,west} from './helpers/park-zones.mjs';
import {advance,checkSave,badSave} from './helpers/park-train.mjs';
import {career,construct,seed,until} from './helpers/park-visits.mjs';
import {manage} from './helpers/park-staff.mjs';
import {createSimulation} from '../src/game/core/simulation.ts';
import {debit} from '../src/game/economy/spending.ts';
import {regions,animals,wildlife,wildlifeId,habitatId,companionId,hasPair} from '../src/game/park/regions.ts';
import {supply,stepWildlife,welfare,CAPACITY} from '../src/game/park/wildlife.ts';
import {brush} from '../src/game/park/planner.ts';
import {catalog} from '../src/game/park/catalog.ts';
import {age,cycles,partnerId,stages,subjectId} from '../src/game/park/life.ts';
import {actionText,fieldGuide} from '../src/game/park/field-notes.ts';
import {facts} from '../src/game/park/species-facts.ts';
import {path,mealPose,aquatic} from '../src/game/park/zone-route.ts';
import {servicePose} from '../src/game/render3d/park-people.ts';

test('approved range list, first access and bilingual labels match the planner and journal',()=>{
    const sim=createSimulation(seed());
    try{
        assert.deepEqual([...wildlife].sort(),Object.values(manifest).flat().sort());
        for(const [zone,keys] of Object.entries(manifest))for(const k of keys){
            const a=animals[k],r=regions[zone],c=catalog[k];
            assert.equal(zone,a.zone);
            assert.ok(r.level>=11&&r.level<=18);
            assert.equal(sim.previewEdit(west(k)).reason,'locked');
            assert.deepEqual([c.width,c.depth,c.price],[8,8,a.price]);
            assert.equal(fieldGuide[k].kind,a.kind);
            assert.ok(a.latin.split(' ').length>1&&a.price>0);
            assert.match(facts[k].url,/^https:\/\//);
            for(const [i,l] of ['id','en'].entries()){
                assert.ok(c[l].includes(r[l])&&c[l].includes(a.kind[i]));
                assert.ok(a.trait[i]&&a.meal[i]&&facts[k].text[i].length>24);
                for(const action of fieldGuide[k].actions)assert.ok(actionText[action][i]);
            }
        }
        assert.equal(new Set(wildlife.map(k=>animals[k].latin)).size,wildlife.length);
    }finally{sim.dispose()}
});

const person=(sim,k)=>sim.parkResidents().find(a=>a.id===wildlifeId(k));
const lot=sim=>sim.parkHabitats()[0].lot;
for(const k of wildlife){
    const spec=animals[k],t=spec.ticks,subject=wildlifeId(k);
    test(k+' · space, quiet perimeter, care costs, behaviour, identity, journal and return from reserve',()=>{
        let sim=expedition();
        try{
            assert.equal(sim.previewEdit(west(k,-58)).reason,'unowned');
            assert.ok(sim.previewEdit(brush(k,{x:-23,z:13})).reason);
            const cash=sim.landView().balance;
            const total=zooOverview(sim.snapshot()).animals;
            construct(sim,west(k));
            assert.equal(zooOverview(sim.snapshot()).animals,total+(hasPair(k)?2:1));
            assert.equal(sim.landView().balance,cash-spec.price);
            assert.equal(sim.previewEdit(west(k,-23)).reason,'oneHabitat');
            assert.equal(sim.previewEdit(brush('playground',{x:-19,z:8},2)).reason,'noise');
            assert.equal(sim.parkExhibits().length,hasPair(k)?2:1);
            if(hasPair(k)){
                const b=sim.parkExhibits()[1],mate=sim.parkResidents().find(a=>a.id===companionId(k));
                assert.equal(b.id,mate.id);assert.equal(mate.sex,'male');
                for(let n=0;n<t*4;n+=5){
                    const first=path(k,n,b.supply),other=path(k,n,b.supply,1,b.lane);
                    assert.ok(Math.hypot(first.x-other.x,first.z-other.z)>2.55);
                    assert.ok(fieldGuide[k].actions.includes(other.action));
                }
            }
            const entry=sim.parkExhibits()[0];
            assert.equal(entry.id,subject);assert.equal(entry.kind,k);
            assert.equal(person(sim,k).home,habitatId(k));
            assert.equal(provision(sim,'food').issue,'full');
            assert.equal(sim.prepareParkEdit(provision(sim,'food').q).reason,'unchanged');
            assert.equal(provision(sim,'greet').issue,spec.zone==='petting'?null:'habitat');
            if(spec.zone!=='petting')assert.equal(sim.prepareParkEdit(provision(sim,'greet').q).reason,'locked');
            const seen=new Set();
            for(let i=0;i<4*t;i++){
                const a=path(k,i,entry.supply);
                assert.ok(fieldGuide[k].actions.includes(a.action),a.action);
                seen.add(a.action);
            }
            for(const act of [mealPose(k),aquatic(k)?'checkWater':'drink','rest',spec.gesture,aquatic(k)?'swim':'wander'])
                assert.ok(seen.has(act),act);
            advance(sim,Math.floor(t/4));
            assert.equal(person(sim,k).action,mealPose(k));
            advance(sim,t);
            assert.equal(person(sim,k).action,spec.gesture);
            assert.equal(person(sim,k).gain,12);
            submit(sim,{resident:subject,label:'Lembayung',action:'rename'});
            submit(sim,{resident:subject,label:'',action:'observe'});
            submit(sim,{subject,action:spec.gesture,tick:sim.parkJournal().tick,picture:null});
            assert.equal(sim.parkJournal().entries.at(-1).subject,subject);
            const start=person(sim,k).welfare;
            submit(sim,provision(sim,'play').q);
            assert.equal(person(sim,k).welfare,Math.min(100,start+6));
            assert.equal(sim.prepareParkEdit(provision(sim,'play').q).reason,'locked');
            assert.equal(sim.parkExhibits()[0].supply.play,true);
            advance(sim,t);
            assert.equal(person(sim,k).action,aquatic(k)?'checkWater':'drink');
            advance(sim,t);
            assert.equal(person(sim,k).action,'rest');
            const before=sim.landView().balance;
            for(const [action,price] of [['food',5],['water',3]]){
                const v=provision(sim,action);assert.equal(v.issue,null);
                assert.equal(v.q.revision,CAPACITY-(hasPair(k)?2:1));assert.equal(v.q.price,price);
                assert.equal(sim.prepareParkEdit({...v.q,price:0}).reason,'stale');
                submit(sim,v.q);
                assert.equal(provision(sim,action).issue,'full');
            }
            assert.equal(sim.landView().balance,before-8);
            const source=lot(sim);
            construct(sim,{...west(k,-23),source,tool:'move'});
            assert.equal(sim.parkExhibits()[0].x,-23);
            const ticks=sim.parkExhibits()[0].ticks;
            construct(sim,{...west(k,-23),source,tool:'remove'});
            assert.equal(sim.parkExhibits().length,0);
            assert.equal(person(sim,k).home,null);
            assert.equal(zooOverview(sim.snapshot()).animals,total);
            assert.equal(provision(sim,'play').issue,'reserve');
            advance(sim,t);
            assert.equal(checkSave(sim).park.wildlife[0].ticks,ticks);
            construct(sim,{...west(k),tool:'undo'});
            const saved=checkSave(sim);
            sim.dispose();sim=createSimulation(saved);
            assert.equal(person(sim,k).label,'Lembayung');
            assert.equal(person(sim,k).visits,1);
            assert.equal(person(sim,k).action,'rest');
            assert.equal(sim.parkJournal().entries[0].action,spec.gesture);
            assert.equal(provision(sim,'food').issue,'full');
            badSave(saved,p=>p.wildlife[0].food.used++);
            badSave(saved,(p,s)=>p.wildlife[0].ticks=s.tick+1);
            badSave(saved,p=>p.wildlife[0].lot++);
            badSave(saved,p=>p.wildlife.push(p.wildlife[0]));
        }finally{sim.dispose()}
    });
    test(k+' · one paid guest walks to the viewing edge and benefits once',()=>{
        const sim=expedition(k);
        try{
            assert.ok(sim.visitors(true));
            const at=until(sim,v=>v.actors.some(g=>g.site?.kind===k&&g.phase==='serve'));
            const guest=at.actors.find(g=>g.site?.kind===k&&g.phase==='serve');
            const pose=servicePose({...guest,use:.5},50);
            assert.ok(Math.abs(pose.x-guest.site.x)<.01&&Math.abs(pose.z-guest.site.z)>3.7);
            const save=checkSave(sim),ticket=save.admissions.find(a=>a.visitorId===guest.id);
            assert.ok(ticket&&save.ledger.filter(a=>a.relatedId===ticket.id).length===1);
            assert.equal(sim.previewEdit({...west(k),source:lot(sim),tool:'remove'}).reason,'busy');
            until(sim,v=>v.usage.some(u=>u.kind===k),80);
            const a=sim.parkHabitats()[0];
            assert.equal(a.visits,1);assert.ok(a.benefit>0&&a.benefit<=30);
            checkSave(sim);
        }finally{sim.dispose()}
    });
    test(k+' · unrelated partner, nursery deadline, singular birth and growth',()=>{
        let sim=expedition(k);
        try{
            construct(sim,west('nursery',-23));
            const q=sim.parkFamily(subject,'',0);
            assert.equal(q.issue,null);assert.equal(q.q.father,hasPair(k)?companionId(k):partnerId(k));
            submit(sim,q.q);
            const life=cycles[k];
            advance(sim,life.arrival-1);
            const pre=checkSave(sim);
            sim.dispose();sim=createSimulation(pre);advance(sim,1);
            const disk=checkSave(sim),baby=subjectId(disk.park.family[0]);
            sim.dispose();sim=createSimulation(disk);advance(sim,1);
            assert.equal(sim.parkNests().length,0);
            const actors=sim.parkExhibits();
            assert.equal(actors.length,hasPair(k)?3:2);assert.equal(actors.at(-1).lane,0);
            assert.equal(actors.at(-1).id,baby);assert.equal(actors.at(-1).kind,k);
            assert.equal(sim.parkResidents().find(a=>a.id===baby).stage,'baby');
            assert.deepEqual([0,life.young,life.juvenile,life.adult,life.senior].map(n=>age(k,n)),stages);
            assert.equal(sim.parkFamily(subject,'',0).issue,'pending');
            checkSave(sim);
        }finally{sim.dispose()}
    });
}

test('a 25% reserve, strict keeper threshold, dispatch and manual relief after welfare loss',()=>{
    let sim=expedition('orangutan');
    try{
        manage(sim,'keeper','hire',{zone:1});
        manage(sim,'keeper','budget',{cap:60});
        const t=animals.orangutan.ticks;
        advance(sim,24*t);
        assert.equal(sim.parkStaff('keeper').row.count,0);
        assert.deepEqual(sim.parkExhibits()[0].supply,{food:2,water:2,play:false,greet:false});
        advance(sim,t);
        const after=sim.parkStaff('keeper').row;
        assert.equal(after.count,1);assert.equal(after.refills,5);
        assert.equal(after.last.subject,'zone-food-orangutan');
        const paid=checkSave(sim);
        badSave(paid,p=>p.staff.team[0].last.subject='zone-water-orangutan');
        advance(sim,t*2);
        assert.equal(sim.parkStaff('keeper').row.refills,8);
        manage(sim,'keeper','stop');
        advance(sim,52*t);
        const empty=checkSave(sim),poor=empty.park.wildlife[0],low=welfare(poor).welfare;
        assert.ok(low<45);assert.equal(supply(poor).food,0);assert.equal(supply(poor).water,0);
        const now=sim.landView(),balance=now.reserve;
        // A separate low-funds control consumes discretionary cash via the normal ledger.
        assert.equal(debit(empty,now.balance-balance,'supplies','','care-relief-test'),null);
        empty.economy.nextCommand++;
        const restored=career.parse(career.serialize(empty));
        assert.ok(restored.ok,restored.path);
        sim.dispose();sim=createSimulation(restored.value);
        for(const key of ['food','water']){
            const one=provision(sim,key);
            assert.ok(one.aid);assert.equal(one.price,0);
            submit(sim,one.q);
            assert.equal(provision(sim,key).issue,'funds');
            assert.equal(checkSave(sim).currency,balance);
        }
        advance(sim,4*t);
        const well=checkSave(sim).park.wildlife[0];
        assert.ok(welfare(well).welfare>low+30);
        for(const key of ['food','water'])assert.equal(well[key].aid,1);
    }finally{sim.dispose()}
});
test('empty food, water, attention and rest evolve independently for every zone',()=>{
    for(const k of wildlife){
        const sim=expedition(k);
        try{
            const s=sim.snapshot(),r=s.park.wildlife[0];
            for(let i=0;i<animals[k].ticks*52;i++)stepWildlife(s);
            assert.equal(welfare(r).food,0);assert.equal(welfare(r).water,0);
            assert.ok(welfare(r).rest>=78);
            assert.equal(r.food.used,CAPACITY);assert.equal(r.water.used,CAPACITY);
            assert.equal(path(k,animals[k].ticks*.25,supply(r)).action,'idle');
        }finally{sim.dispose()}
    }
});

test('the full catalogue has 28 entries across nine regions',()=>{
    assert.deepEqual(Object.keys(manifest).sort(),Object.keys(regions).sort());
    assert.equal(wildlife.length,28);
    assert.equal(wildlife.filter(hasPair).length,10);
    assert.equal(Object.keys(regions).length,9);
});

for(const k of manifest.petting)test(k+' · greetings require a healthy animal, respect the cooldown and never replace feeding or rest',()=>{
    let sim=expedition(k);
    try{
        const t=animals[k].ticks,span=4*t,choice=()=>provision(sim,'greet');
        const cash=sim.landView().balance;
        submit(sim,choice().q);
        assert.equal(sim.landView().balance,cash);
        assert.equal(choice().issue,'wait');
        assert.equal(choice().remaining,3*span);
        advance(sim,Math.floor(t*.25));
        assert.equal(person(sim,k).action,mealPose(k));
        advance(sim,t);
        assert.equal(person(sim,k).action,'greet');
        assert.equal(sim.parkResidents().find(p=>p.id===companionId(k)).action,'rest');
        const greeting=checkSave(sim);
        sim.dispose();sim=createSimulation(greeting);
        assert.equal(person(sim,k).action,'greet');
        assert.equal(sim.prepareParkEdit(choice().q).reason,'locked');
        advance(sim,span);
        assert.equal(person(sim,k).action,animals[k].gesture);
        advance(sim,choice().remaining-1);
        assert.equal(choice().remaining,1);assert.equal(choice().issue,'wait');
        advance(sim,1);assert.equal(choice().issue,null);
        advance(sim,span*4);
        assert.equal(choice().issue,'care');
        assert.equal(sim.prepareParkEdit(choice().q).reason,'locked');
        for(const action of ['food','water'])submit(sim,provision(sim,action).q);
        assert.ok(person(sim,k).welfare<80);
        assert.equal(choice().issue,'care');
        advance(sim,span);
        assert.ok(person(sim,k).welfare>=80);
        assert.equal(choice().issue,null);
        const data=checkSave(sim);
        const r=data.park.wildlife[0];
        r.contact=r.ticks;r.ticks+=Math.floor(t*1.25);
        assert.equal(supply(r,true).greet,false);
        assert.equal(supply(r,false).greet,true);
        r.water.remaining=0;
        assert.equal(supply(r,false).greet,false);
    }finally{sim.dispose()}
});

for(const k of manifest.ocean)test(k+' · food and filter, swimming and current, proper debit and recovery',()=>{
    let sim=expedition(k);
    try{
        const t=animals[k].ticks;
        const left=()=>sim.parkHabitats()[0].waterLeft;
        advance(sim,Math.floor(.74*t));
        assert.equal(person(sim,k).action,'swim');
        advance(sim,Math.round(1.5*t));
        assert.equal(person(sim,k).action,'checkWater');
        advance(sim,Math.round(.35*t));
        assert.equal(left(),hasPair(k)?6:7);
        advance(sim,4*12*t);
        assert.equal(left(),0);
        const low=person(sim,k).welfare;
        assert.ok(low<50);
        const cash=sim.landView().balance;
        submit(sim,provision(sim,'water').q);
        assert.equal(left(),CAPACITY);
        assert.equal(sim.landView().balance,cash-3);
        submit(sim,provision(sim,'food').q);
        const saved=checkSave(sim);
        sim.dispose();sim=createSimulation(saved);
        advance(sim,4*t);
        assert.equal(left(),hasPair(k)?6:7);
        assert.ok(person(sim,k).welfare>low+25);
        checkSave(sim);
    }finally{sim.dispose()}
});
