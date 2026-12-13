import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Vector3} from 'three';
import {alignment,circuit} from '../src/game/park/railway.ts';
import {railway,advance,operate,checkSave,badSave} from './helpers/park-train.mjs';
import {carriage,rolling,departureBell,SEAT_HEIGHT} from '../src/game/park/transit-view.ts';
import {vehicle} from '../src/game/park/train.ts';
import {createParkTrain} from '../src/game/render3d/park-train.ts';
import {servicePose} from '../src/game/render3d/park-people.ts';

const map={width:24,height:26};
function assets(group){
    const result=new Set();
    group.traverse(o=>{if(o.geometry)result.add(o.geometry)});
    return result;
}
test('model follows tangent with one set of spinning wheels, reusable frames and a reversible perspective window',()=>{
    const art=createParkTrain(map),route=circuit(false),line=alignment(route).line;
    const t={...vehicle(),route,run:'open',open:[true,true],step:line.stops[0].stop,left:2};
    const disposed=new Set();
    try{
        art.update(t,0);
        const old=assets(art.group);
        assert.equal(old.size,4);
        for(const geom of old){
            geom.addEventListener('dispose',()=>disposed.add(geom));
            assert.ok(geom.boundingSphere.radius>0);
            assert.ok(geom.getAttribute('position').array.every(Number.isFinite));
        }
        const engine=art.group.getObjectByName('Safari locomotive'),wheels=art.group.getObjectByName('Safari wheels');
        assert.equal(wheels.count,12);
        const initial=new Matrix4(),now=new Matrix4();
        wheels.getMatrixAt(0,initial);
        const start={...t};
        t.step++;t.left=0;
        assert.equal(departureBell(start,t,2),true);assert.equal(departureBell(t,t,1),false);
        assert.equal(departureBell(start,t,0),false);
        let previous;
        for(let i=0;i<line.length;i++){
            t.step=i;
            art.update(t,.5);
            const target=carriage(line,rolling(line,t,.5),0);
            assert.ok(engine.position.distanceTo(new Vector3(target.x,target.y,target.z))<1e-6);
            assert.ok(Math.abs(engine.rotation.y-target.angle)<1e-6);
            if(previous)assert.ok(previous.distanceTo(engine.position)<.14);
            previous=engine.position.clone();
        }
        wheels.getMatrixAt(0,now);assert.notDeepEqual(now,initial);
        assert.deepEqual(assets(art.group),old);
        const camera=art.windowView(t,0,.5,{x:4,z:5});
        assert.ok(camera.isPerspectiveCamera);
        assert.equal(camera.aspect,.5);
        assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
        t.paint=1;t.theme=2;
        art.update(t,0);assert.equal(disposed.size,3);
        art.update(null,0);assert.equal(disposed.size,4);
        assert.equal(art.group.children.length,0);
    }finally{art.dispose()}
});

test('wild planting clears for player construction, restores after removal and never changes the lots',()=>{
    const art=createParkTrain(map),t={...vehicle(),route:circuit(false),open:[true,true]};
    try{
        const read=()=>[];
        art.update(t,0,1,read);
        const vegetation=art.group.getObjectByName('Wild palms and lily pool');
        assert.ok(vegetation.geometry.getAttribute('position').count>300);
        const taken=Array.from({length:24*26},(_,i)=>({kind:'dirt',id:i+1,x:-(i%24)-1,z:Math.floor(i/24),turn:0}));
        const before=structuredClone(taken);
        art.update(t,0,2,()=>taken);
        assert.equal(art.group.getObjectByName('Wild palms and lily pool'),undefined);
        assert.deepEqual(taken,before);
        art.update(t,0,3,read);
        assert.ok(art.group.getObjectByName('Wild palms and lily pool'));
        art.update(null,0);assert.equal(art.group.children.length,0);
    }finally{art.dispose()}
});
test('find three different animal areas, reject a replay and apply the gold crown to the named engine',()=>{
    const sim=railway();
    try{
        assert.equal(sim.railQuote({rail:'name',label:'   '}).reason,'invalid');
        operate(sim,'name',{label:'Taman Ayu'});
        operate(sim,'paint');operate(sim,'theme');
        assert.equal(sim.railQuote({rail:'spot',label:'missing'}).reason,'safari');
        for(let i=0;i<440&&sim.parkTrain().seen.length<3;i++){
            const t=sim.parkTrain();
            const subject=sim.trainNotes().find(n=>!t.seen.includes(n.habitat));
            if(subject){
                operate(sim,'spot',{label:subject.habitat});
                assert.equal(sim.railQuote({rail:'spot',label:subject.habitat}).reason,'safari');
            }
            advance(sim,1);
        }
        const state=checkSave(sim),t=state.park.train;
        assert.equal(t.name,'Taman Ayu');assert.equal(t.paint,1);assert.equal(t.theme,1);
        assert.equal(new Set(t.seen).size,3);
        badSave(state,p=>p.train.seen[0]=p.train.seen[1]);
        badSave(state,p=>p.train.seen[1]='missing');
        badSave(state,p=>p.train.theme=3);
        const art=createParkTrain(map);
        try{
            const count=()=>art.group.getObjectByName('Safari locomotive').geometry.attributes.position.count;
            art.update({...t,seen:[]},0);const plain=count();
            art.update(t,0);assert.ok(count()>plain);
        }finally{art.dispose()}
    }finally{sim.dispose()}
});

test('real passengers stay in contact with the moving seats and stand clear of the walking lane',()=>{
    const sim=railway(circuit(true)),art=createParkTrain(map);
    try{
        operate(sim,'platform',{index:1});sim.visitors(true);
        let sat=0,lineup=false,stood=false;
        for(let i=1;i<=802;i++){
            advance(sim,1);
            const v=sim.parkVisitView(),t=sim.parkTrain();
            const queue=v.actors.filter(a=>a.phase==='platform');
            if(queue.length===4){
                lineup=true;assert.ok(queue.every(a=>a.at.z>10&&a.at.z<11));
                assert.equal(new Set(queue.map(a=>a.at.x)).size,4);
            }
            const aboard=v.actors.filter(a=>a.phase==='aboard');
            if(aboard.length===4&&!t.left){
                art.update(t,0);
                for(const a of aboard){
                    const seat=a.trip.seat,car=art.group.getObjectByName('Safari coach '+(1+Math.floor(seat/2)));
                    const pose=servicePose(a,i*100,false);
                    const hips=new Vector3(0,SEAT_HEIGHT,seat%2?-.347:.265).applyMatrix4(car.matrix);
                    assert.ok(hips.distanceTo(new Vector3(pose.x,pose.hips,pose.z))<1e-5);
                    assert.equal(pose.sit,1);assert.equal(pose.angle,car.rotation.y);
                    sat++;
                }
            }
            if(v.actors.filter(a=>a.phase==='alight').length===4){
                for(const a of v.actors.filter(a=>a.phase==='alight'))if(a.travel.end.sit===0)stood=true;
            }
        }
        assert.ok(lineup&&stood&&sat>300);
    }finally{art.dispose();sim.dispose()}
});
