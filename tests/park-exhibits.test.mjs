import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {MeshLambertMaterial,Vector3} from 'three';
import {animals,wildlife,hasPair} from '../src/game/park/regions.ts';
import {path,STATION} from '../src/game/park/zone-route.ts';
import {createExhibits} from '../src/game/render3d/park-exhibits.ts';
import {buildPuppet,forms} from '../src/game/render3d/wildlife-shapes.ts';
import {animate} from '../src/game/render3d/wildlife-motion.ts';
import {createParkObjects} from '../src/game/render3d/park-objects.ts';
import {habitatModel} from '../src/game/render3d/park-habitats.ts';

const supply={food:1,water:8,play:true,greet:false};
const point=new Vector3(),meshHash=g=>createHash('sha256')
    .update(g.attributes.position.array).update(g.attributes.color.array).digest('hex');

test('original range skins and terrain do not reuse one another, both detail levels have a working jaw and head',()=>{
    const seen=new Set(),habitats=new Set();
    const paint=new MeshLambertMaterial();
    for(const k of wildlife){
        const g=habitatModel(k);
        habitats.add(meshHash(g));g.dispose();
        const low=buildPuppet(k,false,paint),high=buildPuppet(k,true,paint);
        for(const r of [low,high]){
            const g=r.mesh.geometry;
            for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),k);
            assert.ok(r.mesh.isSkinnedMesh);
            for(const node of ['root','body','eyes','jaw','head'])assert.ok(r.get(node).isBone);
            for(const i of g.index.array)assert.ok(i<g.attributes.position.count);
            seen.add(meshHash(g));
        }
        assert.ok(high.mesh.geometry.index.count>low.mesh.geometry.index.count*2);
        low.dispose();high.dispose();
    }
    paint.dispose();
    assert.equal(seen.size,2*wildlife.length);assert.equal(habitats.size,wildlife.length);
});

for(const k of wildlife)test(k+' · actual skinned vertices, animated signature, meals and nursery pose',()=>{
    const a=animals[k],f=forms[k],paint=new MeshLambertMaterial(),rig=buildPuppet(k,false,paint);
    const {mesh}=rig;
    function contact(){
        if(a.body==='elephant')point.set(0,-.124,0).applyMatrix4(rig.get('trunk8').matrixWorld);
        else point.set(0,f.lip,f.nose).applyMatrix4(rig.get('head').matrixWorld);
    }
    const joints=()=>Array.from(rig.bones.values()).map(b=>b.matrixWorld.elements.slice());
    const sample=(time,size=1,lane=-1,reduced=false,t=time*2)=>{
        const p=path(k,a.ticks*time,supply,size,lane);
        animate(rig,p,t,reduced);
        mesh.position.set(p.x,0,p.z);mesh.rotation.y=p.yaw;mesh.scale.setScalar(size);
        mesh.updateMatrixWorld(true);rig.skeleton.update();
        assert.ok(rig.skeleton.boneMatrices.every(Number.isFinite));
        return p;
    };
    try{
        sample(.23);
        const eat=joints();
        sample(1.23);const action=joints();assert.notDeepEqual(action,eat);
        sample(1.32);assert.notDeepEqual(joints(),action);
        sample(3.23);assert.notDeepEqual(joints(),action);
        sample(.65);const walk=joints();sample(.69);assert.notDeepEqual(joints(),walk);
        sample(1.23,1,-1,true);const held=joints();
        sample(1.23,1,-1,true,7);assert.deepEqual(joints(),held);
        for(const u of [0,.23,.475,.65,.76,.91,1.08,1.231,1.353,1.48,1.77,2.23,2.75,3.27,3.67,3.91]){
            sample(u);
            const g=mesh.geometry;
            let min=Infinity,max=-Infinity,radius=0;
            for(let j=0;j<g.attributes.position.count;j++){
                mesh.getVertexPosition(j,point).applyMatrix4(mesh.matrixWorld);
                radius=Math.max(radius,Math.abs(point.x),Math.abs(point.z));
                min=Math.min(min,point.y);max=Math.max(max,point.y);
            }
            assert.ok(radius<3.78&&max>.15&&max<3.9,k+' '+JSON.stringify({u,radius,min,max}));
            if(u===.23||u===2.23){
                contact();
                assert.ok(Math.abs(point.x)<.001&&Math.abs(Math.abs(point.z)-STATION)<.001);
                assert.ok(point.y>=f.dish&&point.y<f.dish+.041);
            }
            if(u===.76&&f.rear){
                for(const side of [-1,1]){
                    const foot=rig.get('rear'+side+'Foot');
                    assert.ok(foot.position.y>=f.rear.foot);
                }
            }
            if(!f.rear&&u===.76){
                for(const side of [-1,1]){
                    const fin=rig.get('fin'+side+(k==='ray'?'_0':''));
                    assert.ok(fin.isBone&&fin.position.length()>0);
                    assert.ok(Math.abs(fin.rotation.z)+Math.abs(fin.rotation.y)>0);
                }
                if(a.zone==='ocean')assert.ok(max>.5&&min>-.025);
            }
            if(a.body==='ape'&&u===1.231){
                for(const i of [-1,1]){
                    const hand=rig.get('front'+i+'Foot');
                    point.setFromMatrixPosition(hand.matrixWorld);
                    assert.ok(Math.abs(point.x-1.918)<.004&&Math.abs(point.y-2.214)<.004);
                }
            }
        }
        const small=sample(.22,.41,0);
        contact();
        assert.ok(Math.abs(point.x-small.baseX)<.001&&Math.abs(point.z-STATION)<.001);
    }finally{rig.dispose();paint.dispose()}
});

test('two views of a lot share equipment, replace only its detailed skin and free removed actors',()=>{
    const view=createExhibits({width:8,height:8});
    const a={id:'a',kind:'orangutan',turn:0,lane:-1,ticks:35,supply,x:0,z:0,lot:35};
    const b={...a,id:'b',kind:'penguin',lot:79,turn:2,z:8};
    const update=(list,focus=0)=>view.update(list,.5,1555,false,focus);
    const mesh=id=>view.group.getObjectByName(id);
    try{
        update([a,b]);
        const first=mesh('a'),other=mesh('b'),portrait=view.portrait('a',0,-1);
        let released=0;first.geometry.addEventListener('dispose',()=>released++);
        update([a,b]);assert.equal(mesh('a'),first);
        a.ticks=117;update([a,b],a.lot);
        assert.notEqual(mesh('a'),first);assert.equal(released,1);assert.equal(mesh('b'),other);
        assert.ok(portrait.follow().offset.length()>1);
        assert.equal(portrait.follow().zoom,1);
        update([b]);
        assert.equal(portrait.follow(),undefined);
        assert.equal(view.bounds.size,1);
    }finally{view.dispose();assert.equal(view.group.children.length,0);assert.equal(view.bounds.size,0)}
});

test('a close portrait keeps the neighbouring enclosure out of view and exit restores it',()=>{
    const map={width:8,height:8};
    const view=createExhibits(map),plots=createParkObjects(map);
    const lots=[{id:7,kind:'penguin',x:0,z:0,turn:2},{id:8,kind:'sumatranTiger',x:9,z:0,turn:2}];
    const actors=lots.map(l=>({...l,id:l.kind,lot:l.id,lane:-1,supply,ticks:277}));
    try{
        for(const selected of [0,7,8,0]){
            plots.sync(5,()=>lots,null,selected);
            view.update(actors,0,27700,false,selected);
            for(const l of lots){
                const expected=selected===0||selected===l.id;
                assert.equal(!!plots.group.getObjectByName(l.kind),expected);
                assert.equal(view.group.getObjectByName(l.kind).visible,expected);
                assert.ok(view.portrait(l.kind,l.turn,-1));
            }
        }
    }finally{view.dispose();plots.dispose()}
});

for(const k of wildlife.filter(hasPair))test(k+' · two adults take turns, one shared feeder and two independent portraits',()=>{
    const view=createExhibits({width:8,height:8}),a=animals[k];
    const left={id:'first',kind:k,turn:1,lane:-1,ticks:0,supply:{...supply,play:false},x:0,z:0,lot:31};
    const right={...left,id:'other',male:true,lane:-2};
    const visible=()=>view.group.children.filter(m=>m.visible);
    try{
        view.update([left,right],0,0,false,31);
        assert.equal(visible().length,6); // two shadows, two bodies, a food dish and water
        const m=view.group.getObjectByName('other'),f=view.group.getObjectByName('first');
        assert.notEqual(meshHash(m.geometry),meshHash(f.geometry));
        const p=view.portrait('other',1,-2);
        right.ticks=left.ticks=a.ticks*3.23;
        view.update([left,right],0,3182,false,31);
        assert.ok(p.follow().offset.length()>.5);
        assert.ok(view.portrait('first',1,-1));
        if(k==='paradise'){
            assert.equal(path(k,right.ticks,supply,1,-2).action,'display');
            assert.equal(visible().length,7);
            assert.ok(m.getObjectByName('fan1').rotation.x>1.4);
        }
    }finally{view.dispose()}
});
