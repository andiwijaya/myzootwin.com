import test from 'node:test';
import {createYoungResidents} from '../src/game/render3d/young-residents.ts';
import {life} from '../src/game/park/life.ts';
import {route} from '../src/game/park/nursery-path.ts';
import {bindFace} from '../src/game/render3d/glb/expressions.ts';
import {boneContact} from '../src/game/render3d/glb/articulation.ts';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {Bone,BufferAttribute,BufferGeometry,MeshStandardMaterial,Skeleton,SkinnedMesh} from 'three';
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


function examine(){
 const models=[],events=[];let released=0;
 const lib={ensure:()=>true,modelId:(k,v)=>k+'-'+v+'-low-v01',instantiate:id=>{
    const filename=readdirSync(dir).find(n=>n.startsWith(id+'-'));
    assert.ok(filename,id);
    const mesh=glb(filename);
    const species=id.split('-')[0];if(species!=='macaw')bindFace(mesh,species);
    const bones=new Map(mesh.skeleton.bones.map(b=>[b.name,b]));
    models.push({filename,species,mesh,bones});return {mesh,bones};
 },release:({mesh})=>{released++;mesh.geometry.dispose();mesh.material.dispose();mesh.skeleton.dispose()}};
 for(const [kind,l] of Object.entries(life)){
   for(const t0 of [0,l.young,l.juvenile,l.adult,l.senior]){
     const view=createYoungResidents({width:24,height:26},lib);
     try{
        const len=l.space===3?196:l.space===2?160:120;
        for(const stop of [0,2]){
          const ticks=Math.ceil((t0-len*stop)/(len*4))*len*4+Math.round(len*(stop+.21));
          const rt=route(kind,ticks,0);
          const actor={id:'young-1',kind,sex:'female',x:-14,z:8,turn:2,ticks,lane:0};
          for(const dt of [-6,0])view.update([{...actor,ticks:ticks+dt}],0,(ticks+dt)*100,false);
          const {mesh,bones,species}=models.at(-1);
          const point=mesh.localToWorld(boneContact(mesh,bones,species));
          const cup=view.group.children.filter(o=>o.type==='Mesh'&&o.material.vertexColors)[stop/2];
          const radius=cup.geometry.boundingBox.max.x*cup.scale.x;
          const dy=point.y-(cup.position.y+cup.scale.y*({macaw:.14,elephant:.36,zebra:.235,giraffe:stop?1.96:.61,lion:.19}[species]));
          const dz=Math.hypot(point.x-cup.position.x,point.z-cup.position.z);
          const anchor=mesh.position.distanceTo(cup.position)-radius;
          const label=[species,rt.stage,rt.action].join(' ');
          assert.ok(anchor>0,label+' clear of feet');
          assert.ok(dz<radius*.85,label+' reaches feeder '+dz+'/'+radius);
          assert.ok(Math.abs(dy)<rt.scale*.067+.002,label+' height '+dy);
          const box=view.bounds.get('young-1');
          const camera=view.portrait('young-1',actor.turn,actor.lane);
          assert.ok(!box.isEmpty()&&camera.bounds.containsPoint(mesh.position),label+' portrait');
          const at=camera.follow();
          assert.ok(at.offset.length()<1e-6&&at.zoom===1);
          view.update([{...actor,ticks:ticks+Math.round(len*.65)}],0,(ticks+len)*100,false);
          const moved=camera.follow();
          assert.ok(moved.offset.length()>.1&&moved.zoom<=1,label+' camera follows movement');
          events.push({species,stage:rt.stage,action:rt.action,ticks,scale:rt.scale,radius,dz,dy,anchor});
        }
     }finally{view.dispose()}
   }
 }
 assert.equal(released,models.length);
 return {models:models.map(m=>m.filename),released,events};
}
test('shipped offspring rigs reach the food and water surface with room for their feet at every size',()=>{
    const r=examine();
    assert.equal(r.events.length,50);
    assert.equal(r.released,25);
    assert.equal(new Set(r.models).size,5);
    assert.equal(new Set(r.events.map(e=>e.stage)).size,5);
});
