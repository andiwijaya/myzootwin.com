import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Vector3} from 'three';
import {createRideMotion} from '../src/game/render3d/park-rides.ts';
import {createParkObjects} from '../src/game/render3d/park-objects.ts';
import {servicePose} from '../src/game/render3d/park-people.ts';
import {worldSeat,seatAt,rideProgress,platform} from '../src/game/park/ride-motion.ts';
import {rideKinds,rides,RETURN_TICKS} from '../src/game/park/rides.ts';
import {dimensions} from '../src/game/park/catalog.ts';

const map={width:24,height:26};
const sample=(kind,turn=0)=>({
    x:-17,z:7,id:4,turn,kind,lot:4,wear:1,starts:1,paid:rides[kind].seats,
    repairs:0,left:rides[kind].duration,returning:0,waiting:0,fault:false
});
const seats={swings:'swing',carousel:'mare',miniTrain:'coach',wheel:'cabin',dodgems:'dodgem',
    boats:'skiff',zipline:'zip',cableCar:'sky',coaster:'cart',waterPark:'tube'};
function checkMatrix(art,row,seat,point,turn){
    const k=row.kind,part=k==='carousel'&&seat%2?'zebra':seats[k];
    if(!part)return;
    const index=k==='wheel'||k==='cableCar'?0:k==='carousel'?Math.floor(seat/2):seat;
    const mesh=art.group.getObjectByName('Fair '+part);
    assert.ok(mesh&&mesh.count>index);
    const matrix=new Matrix4();
    mesh.getMatrixAt(index,matrix);
    assert.ok(matrix.elements.every(Number.isFinite));
    const pin=new Vector3();
    if(k==='wheel')pin.z=(seat-1.5)*.631;
    if(k==='cableCar')pin.x=-(seat-1)*.694;
    pin.applyMatrix4(matrix);
    const hips=new Vector3(point.x,point.hips,point.z);
    assert.ok(pin.distanceTo(hips)<.00001,k+' rider '+seat+' turn '+turn);
    if(k==='wheel')assert.ok(new Vector3(0,1,0).transformDirection(matrix).y>.9999);
}
for(const kind of rideKinds)test(kind+' passenger contact and animation under four map rotations',()=>{
    const art=createRideMotion(map),r=rides[kind];
    try{
        for(let turn=0;turn<4;turn++){
            const row=sample(kind,turn),{width,depth}=dimensions(row);
            let stroke=0,previous;
            for(let i=0;i<r.duration;i++){
                row.left=r.duration-i;
                const frame=i%2 ? .375:0,progress=rideProgress(row,frame);
                art.update([row],frame,false);
                const cohort=[];
                for(let j=0;j<r.seats;j++){
                    const point=worldSeat(row,seatAt(kind,j,progress));
                    const {x,z,hips}=point;
                    assert.ok(x>row.x&&x<row.x+width&&z>row.z&&z<row.z+depth);
                    assert.ok(hips>.16&&Number.isFinite(point.grade)&&Number.isFinite(point.angle));
                    for(const other of cohort)assert.ok(Math.hypot(x-other.x,z-other.z)>.39);
                    cohort.push(point);
                    const actor={serial:1,at:{x,z},phase:'aboard',trip:{mode:kind},
                        heading:0,height:0,travel:{start:point,end:point,mode:kind}};
                    const body=servicePose(actor,i*100+frame*100,false);
                    assert.equal(body.hips,hips);assert.ok(body.grade===point.grade); // Signed zero has the same physical slope.
                    checkMatrix(art,row,j,point,turn);
                }
                if(previous){
                    const distance=Math.hypot(cohort[0].x-previous.x,cohort[0].z-previous.z,cohort[0].hips-previous.hips);
                    assert.ok(distance<.96,'discontinuous movement '+distance);
                    stroke+=distance;
                }
                previous=cohort[0];
            }
            assert.ok(stroke>3);
            const a=platform(row,0,false),b=platform(row,0,true);
            assert.equal(Math.hypot(b.x-a.x,b.z-a.z)>1,r.through);
            row.left=0;row.returning=RETURN_TICKS;
            art.update([row],0,true);
            if(r.through)assert.equal(rideProgress(row),1);
            row.returning=0;assert.equal(rideProgress(row),0);
        }
    }finally{art.dispose()}
});

test('one batch per moving part, held while stationary, resized for crowds, and disposed after the fair closes',()=>{
    const art=createRideMotion(map),park=createParkObjects(map);
    const all=rideKinds.map((k,i)=>({...sample(k),x:-53+8*(i%5),z:-34+11*Math.floor(i/5)}));
    const set=()=>new Set(art.group.children.map(c=>c.geometry));
    const disposed=new Set();
    try{
        art.update(all,0);
        const original=set();
        assert.ok(original.size>=15&&original.size<=20);
        for(const g of original){
            assert.ok(g.getAttribute('position').array.every(Number.isFinite));
            assert.ok(g.boundingSphere.radius>0);
            g.addEventListener('dispose',()=>disposed.add(g));
        }
        const scene=all.flatMap(v=>[v,v,v]);
        for(let i=0;i<10;i++)art.update(scene,.33);
        assert.deepEqual(set(),original);
        assert.equal(art.group.getObjectByName('Fair cabin').count,24);
        art.update([],0);
        assert.ok(art.group.children.every(m=>!m.visible&&!m.count));
        const lot=sample('cableCar');
        park.sync(1,()=>[],{lots:[lot],target:lot,showModel:true,danger:false});
        const overlay=park.group.children[1];
        assert.ok(overlay.children.some(m=>m.count===2));
        assert.ok(overlay.children.some(m=>m.count>100));
        park.sync(1,()=>[],null);
        assert.equal(overlay.children.length,0);
    }finally{park.dispose();art.dispose()}
    assert.ok(disposed.size>=15&&art.group.children.length===0);
});
