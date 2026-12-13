import assert from 'node:assert/strict';
import test from 'node:test';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createGLBResidentRig} from '../src/game/render3d/glb/resident-rig.ts';
import {applyAnimalPose,boneContact} from '../src/game/render3d/glb/articulation.ts';
import {bindFace,blinkAt} from '../src/game/render3d/glb/expressions.ts';
import {prideMotion} from '../src/game/render3d/lion/pride-motion.ts';
import {lionPose} from '../src/game/render3d/lion/residents-scene.ts';
import {readFileSync,readdirSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {Bone,BufferAttribute,BufferGeometry,MeshStandardMaterial,Skeleton,SkinnedMesh,Vector3} from 'three';
const dir='public/zoo-assets/v01/models';
function glb(name){
 const bytes=brotliDecompressSync(readFileSync(dir+'/'+name)),json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12))),bin=bytes.subarray(28+bytes.readUInt32LE(12)),attr=json.meshes[0].primitives[0].attributes;
 const g=new BufferGeometry(),mesh=new SkinnedMesh(g,new MeshStandardMaterial());
 for(const [key,semantic] of [['position','POSITION'],['skinIndex','JOINTS_0'],['skinWeight','WEIGHTS_0']]){
    const a=json.accessors[attr[semantic]],v=json.bufferViews[a.bufferView],from=(v.byteOffset??0)+(a.byteOffset??0);
    const size=key==='position'?3:4;
    const C=key==='skinIndex'?Uint16Array:Float32Array;
    g.setAttribute(key,new BufferAttribute(new C(bin.buffer,bin.byteOffset+from,a.count*size),size));
 }
 const data=json.accessors[json.meshes[0].primitives[0].indices],view=json.bufferViews[data.bufferView];
 const It=data.componentType===5125?Uint32Array:Uint16Array;
 g.setIndex(new BufferAttribute(new It(bin.buffer,bin.byteOffset+(view.byteOffset??0)+(data.byteOffset??0),data.count),1));
 const bones=json.nodes.slice(1).map(n=>{const b=new Bone();b.name=n.name;b.position.fromArray(n.translation);return b;});
 for(const [i,n] of json.nodes.entries())for(const j of n.children??[])(i?bones[i-1]:mesh).add(bones[j-1]);
 mesh.updateMatrixWorld(true);mesh.bind(new Skeleton(bones));return mesh;
}

test('Both shipped levels of every mammal bind their own eyes. Lion ears articulate independently without affecting a foot or muzzle',t=>{
 const report=[];
 for(const name of readdirSync(dir).filter(v=>/^(lion|zebra|giraffe|elephant)-.*\.glb\.br$/.test(v))){
    const species=name.split('-')[0],mesh=glb(name);
    const source=mesh.geometry.attributes.skinIndex.array.slice(),before=mesh.skeleton.bones.length;
    bindFace(mesh,species);bindFace(mesh,species);
    const copy=clone(mesh);
    try{
        const bones=new Map(copy.skeleton.bones.map(b=>[b.name,b]));
        assert.equal(bones.size,before+(species==='lion'?3:1),name);
        assert.equal(copy.geometry,mesh.geometry);assert.notEqual(copy.skeleton,mesh.skeleton);
        const index=copy.geometry.attributes.skinIndex;
        const counts=Array.from({length:bones.size-before},()=>0);
        let ear=-1,eye=-1;
        for(let i=0;i<index.count;i++){
            const n=index.getX(i);
            if(n<before)assert.equal(n,source[i*4]);
            else{
                counts[n-before]++;
                assert.equal(mesh.skeleton.bones[source[i*4]].name,'head');
                if(n===before)eye=i;
                if(n===before+1)ear=i;
            }
        }
        const faces=copy.geometry.getIndex().array;
        let mixed=0;
        for(let i=0;i<faces.length;i+=3){
            const a=index.getX(faces[i]),b=index.getX(faces[i+1]),c=index.getX(faces[i+2]);
            if(Math.max(a,b,c)>=before&&(a!==b||b!==c))mixed++;
        }
        assert.equal(mixed,0,name+' detached face triangles');
        assert.ok(counts.every(c=>c>230),[name,counts]);
        const paw=()=>bones.get(species==='elephant'?'foreLeftFoot':species==='lion'?'foreLeftPaw':'foreLeftHoof').getWorldPosition(new Vector3());
        const vertex=i=>copy.getVertexPosition(i,new Vector3());
        applyAnimalPose(species,copy,bones,{});
        const still=paw(),mouth=boneContact(copy,bones,species),open=vertex(eye),neutral=ear>=0?vertex(ear):null;
        applyAnimalPose(species,copy,bones,{earLeft:.84,blink:1});
        assert.ok(mouth.distanceTo(boneContact(copy,bones,species))<1e-7);
        assert.ok(paw().distanceTo(still)<1e-7);
        assert.equal(bones.get('eyeline').scale.y<.07,true);
        assert.equal(mesh.skeleton.getBoneByName('eyeline').scale.y,1);
        if(neutral){
            assert.ok(vertex(ear).distanceTo(neutral)>.001);
            assert.equal(bones.get('earRight').rotation.y,0);
            applyAnimalPose(species,copy,bones,{});
            assert.ok(vertex(ear).distanceTo(neutral)<1e-6);
            assert.ok(vertex(eye).distanceTo(open)<1e-6);
        }
        report.push([name.split('-v01-')[0],counts]);
    }finally{
        copy.skeleton.dispose();mesh.skeleton.dispose();mesh.geometry.dispose();mesh.material.dispose();
    }
 }
 assert.equal(report.length,24);t.diagnostic(JSON.stringify(report));
});
const lion=(id,x,z,behavior='idle')=>({id,habitatId:'pride',position:{x,z},currentBehavior:behavior,
    motion:{elevation:0,distanceWalked:1,heading:0,ticksLeft:30,lastStep:{x:0,z:0}}});
test('One caller opens its jaw, two individual listeners respond after their own delays. A silent or distant habitat is ignored',()=>{
 const a=lion('lion-sena',0,1),b=lion('lion-tala',-2,1),r=lion('lion-raka',1,2,'roar');
 const herd=[a,b,r];
 const pose=(who,ms=200)=>prideMotion(who,who,herd,0,ms,false);
 assert.equal(pose(a).turn,0);assert.equal(lionPose(r,r,0,100).jaw,0);
 const aResponses=[],bResponses=[];
 for(let n=0;n<=29;n++){
    r.motion.ticksLeft=30-n;
    if(pose(a).earLeft>.2)aResponses.push(n);
    if(pose(b).earLeft>.2)bResponses.push(n);
    if(n===15)assert.ok(lionPose(r,r,0,n*100).jaw>.49);
 }
 assert.ok(aResponses.length>0&&bResponses.length>0);
 assert.notDeepEqual(aResponses,bResponses);
 r.motion.ticksLeft=19;
 assert.ok(pose(a).turn>0);
 assert.equal(pose(r).turn,0);
 a.currentBehavior='drink';assert.equal(pose(a).turn,0);assert.ok(pose(a).earLeft>.2);
 assert.equal(prideMotion(b,b,herd,.2,200,true).earRight,0);
 a.currentBehavior='idle';r.habitatId='other';assert.equal(pose(a).turn,0);
 r.habitatId='pride';r.currentBehavior='lookout';assert.equal(pose(a).turn,0);
 r.currentBehavior='roar';assert.ok(pose(a).turn>0);
});
test('Weight transfers on ascent, returns on level ground, reverses on descent and stays still when paused',()=>{
 const old=lion('lion-tala',0,1),a=structuredClone(old);
 a.motion.elevation=.03;a.motion.distanceWalked=1.2;
 const frame=prideMotion(old,a,[a],.5,930,false);
 assert.ok(frame.shift>0&&Math.abs(frame.roll)>.01);
 assert.deepEqual(frame,prideMotion(old,a,[a],.5,930,false));
 assert.ok(prideMotion(a,old,[],.5,930,false).shift<0);
 assert.equal(prideMotion(old,old,[],.5,930,false).shift,0);
 assert.notEqual(frame.breath,prideMotion(old,a,[],.5,1680,false).breath);
 assert.equal(prideMotion(old,a,[],.5,930,true).shift,0);
 const times=Array.from({length:600},(_,i)=>i*20);
 const samples=id=>times.filter(t=>blinkAt(id,t,false)>.65);
 assert.ok(samples(a.id).length>=4);
 assert.notDeepEqual(samples(a.id),samples('lion-sena'));
 assert.ok(times.every(t=>!blinkAt(a.id,t,true)));
});

test('Peak roar keeps four stationary soles on their own side of the ramp crest while the chest rises',()=>{
 const name=readdirSync(dir).find(f=>f.startsWith('lion-raka-low'));
 const mesh=glb(name);bindFace(mesh,'lion');
 const bones=new Map(mesh.skeleton.bones.map(b=>[b.name,b]));
 const library={modelId:()=>name,ensure:()=>true,instantiate:()=>({mesh,bones}),release:()=>{mesh.geometry.dispose();mesh.skeleton.dispose();mesh.material.dispose();}};
 const rig=createGLBResidentRig(library,'lion','raka','lion-raka',true);
 const groundHeight=(_x,z)=>.729-Math.max(z,0)*.325;
 try{
    const a=lion('lion-raka',0,0,'roar');
    for(const z of [0,.04,-.04]){
        mesh.position.set(0,groundHeight(0,z),z);
        mesh.rotation.set(-Math.atan(.1625),Math.PI,0,'YXZ');
        for(let i=0;i<=30;i++){
            a.motion.ticksLeft=30-i;
            rig.setFrame({behavior:'roar',timeMs:i*100,groundHeight,moving:false});
            rig.apply(lionPose(a,a,0,i*100));
            for(const name of ['foreLeft','foreRight','hindLeft','hindRight']){
                const p=bones.get(name+'Paw').localToWorld(new Vector3(0,-.055,0));
                assert.ok(Math.abs(p.y-groundHeight(p.x,p.z))<.0001,name+' '+[z,i,p.y,groundHeight(p.x,p.z)]);
            }
        }
    }
 }finally{rig.dispose();}
});
