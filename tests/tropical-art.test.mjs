import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { Scene } from 'three';
import { createSanctuaryLighting } from '../src/game/render3d/sanctuary-lighting.ts';

const register=JSON.parse(readFileSync('art/tropical-creek/manifest.json','utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const original=['project-original','owner-library'];
function checkSource(row) {
    if(!original.includes(row.origin)||!row.use)throw Error('unattributed art');
    for (const key of ['source','delivery']) {
        if(!/^(?:art|public)\/[a-z0-9/-]+\/v01\/manifest\.json$/.test(row[key]) || row[key].includes('//'))throw Error('unapproved manifest path');
        if(digest(readFileSync(row[key])).toUpperCase()!==row[key+'Digest'])throw Error(key+' changed');
    }
}
for(const row of register.collections)test('Tropical Creek delivery and provenance • '+row.kind,()=>{
    checkSource(row);
    const file=JSON.parse(readFileSync(row.delivery,'utf8'));
    assert.equal(file.models.length,row.models);
    assert.equal(file.textures.length,row.images);
    const assets=[...file.models,...file.textures];
    assert.equal(new Set(assets.map(a=>a.url)).size,assets.length);
    let total=0;
    for(const item of assets) {
        assert.match(item.url,/^(?:models\/[a-z0-9_-]+\.glb\.br|textures\/[a-z0-9]+\.webp)$/i);
        const bytes=readFileSync(join(dirname(row.delivery),item.url));
        assert.equal(digest(bytes),item.sha256);
        assert.equal(bytes.length,item.bytes);
        total+=bytes.length;
    }
    assert.equal(total,row.bytes);
    assert.equal(total,file.totalPayloadBytes);
});
test('Tropical Creek comparison rejects unregistered art, a path escape and changed inputs independently',()=>{
    assert.deepEqual(register.allowedOrigins,original);
    const row=register.collections[0];
    for(const [key,value,reason] of [['origin','unknown',/unattributed/],['use','',/unattributed/],
        ['delivery','../library',/path/],['sourceDigest','0'.repeat(64),/source changed/],
        ['deliveryDigest','0'.repeat(64),/delivery changed/]]) {
        assert.throws(()=>checkSource({...row,[key]:value}),reason);
        checkSource(row);
    }
    for(const group of register.generated)assert.equal(group.origin,'project-original');
    assert.deepEqual(register.collections.map(r=>r.kind),['animals','facilities','environment']);
});
test('14 pairs keep the same skeleton hierarchy and animation names within their own triangle and byte budgets',()=>{
    const {models}=JSON.parse(readFileSync('public/zoo-assets/v01/manifest.json','utf8'));
    const skeleton=model=>{
        const data=brotliDecompressSync(readFileSync(join('public/zoo-assets/v01',model.url)));
        const gltf=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
        const ids=gltf.skins[0].joints, name=id=>gltf.nodes[id].name;
        assert.ok(ids.length>5);
        return ids.map(id=>[name(id),...(gltf.nodes[id].children??[]).filter(i=>ids.includes(i)).map(name)]);
    };
    for(const level of ['high','low']){
        const set=models.filter(m=>m.detail===level);
        assert.equal(set.length,14);
        for(const [species,n] of Object.entries(register.species))
            assert.equal(set.filter(m=>m.species===species).length,n);
        for(const key of ['triangles','bytes'])
            assert.equal(set.reduce((s,m)=>s+m[key],0),register.rigs[level][key]);
    }
    for(const hi of models.filter(m=>m.detail==='high')){
        const lo=models.find(m=>m.species===hi.species&&m.variant===hi.variant&&m.detail==='low');
        assert.ok(lo&&lo.triangles<hi.triangles&&lo.bytes<hi.bytes);
        assert.deepEqual(hi.animations,lo.animations);
        assert.deepEqual(skeleton(hi),skeleton(lo));
    }
});
test('Comparison daylight, shadow policy and disposal stay reproducible',()=>{
    const scene=new Scene(),renderer={shadowMap:{}},start=createSanctuaryLighting(scene,renderer);
    const ref=register.comparison;
    assert.deepEqual(start.sun.position.toArray(),ref.direction);
    for(const [actual,[color,level]] of [[start.sun,ref.sun],[start.sky,[ref.sky[0],ref.sky[2]]]]){
        assert.equal('#'+actual.color.getHexString(),color);
        assert.equal(actual.intensity,level);
    }
    assert.equal('#'+start.sky.groundColor.getHexString(),ref.sky[1]);
    assert.equal(renderer.toneMappingExposure,ref.exposure);
    for(const low of [true,false,true]){
        start.setLowGraphics(low);
        assert.equal(renderer.shadowMap.enabled,!low);
    }
    start.dispose();
    assert.equal(scene.children.length,0);
});
