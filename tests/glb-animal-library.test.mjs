import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Group,SkinnedMesh,BoxGeometry,MeshStandardMaterial,Bone,Skeleton,Texture,Float32BufferAttribute,Uint16BufferAttribute} from 'three';
import {createAnimalLibrary} from '../src/game/render3d/glb/animal-library.ts';
globalThis.location=new URL('https://zoo.test/play/');
const sha=b=>createHash('sha256').update(b).digest('hex'),raw=Buffer.from('model fixture'),image=Buffer.from('verified original image fixture'),imageHash=sha(image);
function fixture(){const made=[],catalogue={schemaVersion:1,models:['zaki','zuri'].map(v=>({id:'zebra-'+v+'-low-v01',species:'zebra',variant:v,detail:'low',url:'models/zebra-'+v+'-low-v01-abc.glb.br',bytes:8,rawBytes:raw.length,rawSha256:sha(raw),textures:[imageHash],animations:[]})),textures:[{url:'textures/'+imageHash+'.webp',sha256:imageHash,bytes:image.length}]};
 const fetcher=async url=>String(url).endsWith('manifest.json')?Response.json(catalogue):new Response(String(url).endsWith('.webp')?image:raw);
 const parse=async()=>{const geometry=new BoxGeometry(),count=geometry.getAttribute('position').count;geometry.setAttribute('skinIndex',new Uint16BufferAttribute(Array(count*4).fill(0),4));geometry.setAttribute('skinWeight',new Float32BufferAttribute(Array.from({length:count},()=>[1,0,0,0]).flat(),4));const texture=new Texture({width:2,height:2,close(){record.imageClosed++;}}),material=new MeshStandardMaterial({map:texture}),mesh=new SkinnedMesh(geometry,material),bone=new Bone();bone.name='root';mesh.add(bone);mesh.bind(new Skeleton([bone]));const scene=new Group();scene.add(mesh);const record={geometry,material,texture,imageClosed:0,geometryDisposed:0,textureDisposed:0,materialDisposed:0};geometry.addEventListener('dispose',()=>record.geometryDisposed++);material.addEventListener('dispose',()=>record.materialDisposed++);texture.addEventListener('dispose',()=>record.textureDisposed++);made.push(record);return{scene,scenes:[scene],animations:[],parser:{json:{textures:[{source:0}],images:[{uri:'../textures/'+imageHash+'.webp'}]},associations:new Map([[texture,{textures:0}]]),getDependencies:async()=>[texture]}};};
 return{fetcher,parse,made,catalogue};}

test('runtime variants share verified textures while retaining independently owned skeletons',async()=>{const f=fixture(),library=createAnimalLibrary({baseURL:'https://zoo.test/zoo-assets/v01/',fetcher:f.fetcher,parse:f.parse});await Promise.all(['zaki','zuri'].map(v=>library.load('zebra-'+v+'-low-v01')));const a=library.instantiate('zebra-zaki-low-v01','zebra-zaki'),b=library.instantiate('zebra-zuri-low-v01','zebra-zuri');assert.notEqual(a.bones.get('root'),b.bones.get('root'));assert.equal(a.mesh.material.map,b.mesh.material.map);a.bones.get('root').rotation.x=.8;assert.ok(Math.abs(b.bones.get('root').rotation.x)<1e-12);library.release(a);assert.equal(f.made[0].textureDisposed,0);assert.equal(library.inspect().animalSharedTextures,1);library.release(b);assert.equal(library.inspect().animalTemplates,0);assert.equal(library.inspect().animalSharedTextures,0);library.dispose();for(const r of f.made){assert.equal(r.imageClosed,1);assert.equal(r.textureDisposed,1);assert.equal(r.geometryDisposed,1);assert.equal(r.materialDisposed,1);}assert.equal(library.inspect().animalVerifiedImages,0);});

test('late parse after library close releases its decoded resources exactly once',async()=>{const f=fixture();let release,entered;const started=new Promise(r=>entered=r),gate=new Promise(r=>release=r),library=createAnimalLibrary({fetcher:f.fetcher,parse:async(...args)=>{const gltf=await f.parse(...args);entered();await gate;return gltf;}}),task=library.load('zebra-zaki-low-v01');await started;library.dispose();release();await assert.rejects(task,{name:'AbortError'});assert.equal(library.inspect().animalPending,0);assert.equal(library.inspect().animalTemplates,0);assert.equal(f.made[0].geometryDisposed,1);assert.equal(f.made[0].textureDisposed,1);assert.equal(f.made[0].imageClosed,1);});

test('runtime identity failure cannot enter the cache and a clean retry succeeds',async()=>{const f=fixture();let bad=true;const library=createAnimalLibrary({fetcher:async url=>String(url).endsWith('.br')&&bad?new Response('corrupt'):f.fetcher(url),parse:f.parse});await assert.rejects(library.load('zebra-zaki-low-v01'),/identity/);assert.equal(f.made.length,0);bad=false;await library.load('zebra-zaki-low-v01');assert.equal(library.inspect().animalTemplates,1);library.dispose();assert.equal(library.inspect().animalSharedTextures,0);assert.throws(()=>createAnimalLibrary({baseURL:'https://foreign.test/zoo-assets/v01/'}),/current site/);});

test('verified EXT_texture_webp images retain shared ownership for scenery clones',async()=>{const f=fixture(),library=createAnimalLibrary({fetcher:f.fetcher,parse:async(...args)=>{const result=await f.parse(...args);result.parser.json.textures=[{extensions:{EXT_texture_webp:{source:0}}}];return result;}});await library.load('zebra-zaki-low-v01');const a=library.instantiateScene('zebra-zaki-low-v01','scenery-a'),b=library.instantiateScene('zebra-zaki-low-v01','scenery-b');assert.notEqual(a.bones.get('root'),b.bones.get('root'));library.release(a);assert.equal(library.inspect().animalTemplates,1);library.release(b);assert.equal(library.inspect().animalTemplates,0);assert.equal(f.made[0].imageClosed,1);library.dispose();});

test('an owner redraw cannot automatically restart a failed load, while an explicit retry can recover',async()=>{const f=fixture(),id='zebra-zaki-low-v01';let requests=0,bad=true,library;library=createAnimalLibrary({fetcher:async url=>{if(String(url).endsWith('.br')){requests++;if(bad)return new Response('fault',{status:503});}return f.fetcher(url);},parse:f.parse,changed:()=>library.ensure(id)});await assert.rejects(library.load(id),/HTTP 503/);await Promise.resolve();assert.equal(requests,1);assert.equal(library.inspect().animalPending,0);assert.equal(library.ensure(id),false);bad=false;await library.load(id);assert.equal(requests,2);assert.equal(library.ensure(id),true);library.dispose();});

test('the same verified image keeps distinct UV channels and sampler settings',async()=>{const f=fixture(),library=createAnimalLibrary({fetcher:f.fetcher,parse:async(...args)=>{const result=await f.parse(...args);f.made.at(-1).texture.channel=f.made.length-1;return result;}});await library.load('zebra-zaki-low-v01');await library.load('zebra-zuri-low-v01');assert.equal(library.inspect().animalSharedTextures,2);const a=library.instantiate('zebra-zaki-low-v01','zaki'),b=library.instantiate('zebra-zuri-low-v01','zuri');assert.notEqual(a.mesh.material.map,b.mesh.material.map);assert.equal(a.mesh.material.map.channel,0);assert.equal(b.mesh.material.map.channel,1);library.dispose();assert.equal(library.inspect().animalSharedTextures,0);});

test('The park keeps at most four unused variants after the last sync, without evicting visible models or closing shared images',async()=>{
 const f=fixture();
 for(let i=0;i<5;i++){
  const extra=structuredClone(f.catalogue.models[0]);
  extra.variant='visitor'+i;
  extra.id='zebra-'+extra.variant+'-high-v01';
  extra.detail='high';
  extra.url='models/'+extra.id+'-abc.glb.br';
  f.catalogue.models.push(extra);
 }
 const library=createAnimalLibrary({fetcher:f.fetcher,parse:f.parse,retainVariants:true});
 const ids=f.catalogue.models.map(m=>m.id);
 for(const id of ids)await library.load(id);
 const a=library.instantiate(ids[0],'resident');
 const b=library.instantiate(ids[1],'walking');
 const second=library.instantiate(ids[1],'walking-2');
 library.release(b);
 library.trimVariants();
 assert.equal(library.inspect().animalTemplates,6);
 assert.equal(library.inspect().animalInstances,2);
 assert.equal(f.made[2].geometryDisposed,1);
 assert.equal(f.made[1].geometryDisposed,0);
 library.release(second);
 library.release(second);
 library.trimVariants();
 assert.equal(f.made[3].geometryDisposed,1);
 assert.equal(f.made[1].geometryDisposed,0);
 assert.equal(library.inspect().animalTemplates,5);
 const cached=await library.load(ids[1]);
 assert.ok(cached);assert.equal(f.made.length,7);
 for(let n=0;n<50;n++){
  const fresh=library.instantiate(ids[1],'walking');
  assert.notEqual(fresh.mesh.skeleton,second.mesh.skeleton);
  library.release(fresh);
  library.trimVariants();
  assert.equal(library.inspect().animalInstances,1);
  assert.equal(library.inspect().animalTemplates,5);
 }
 assert.equal(a.released,false);assert.equal(library.inspect().animalSharedTextures,1);
 assert.equal(f.made[0].imageClosed,0);
 library.dispose();library.dispose();library.trimVariants();
 assert.ok(a.released);
 for(const model of f.made){
  assert.equal(model.geometryDisposed,1);
  assert.equal(model.materialDisposed,1);
  assert.equal(model.imageClosed,1);
  assert.equal(model.textureDisposed,1);
 }
 const totals=library.inspect();
 for(const [k,v] of Object.entries(totals))assert.equal(v,k==='animalLibraryDisposed'?true:0,k);
});
