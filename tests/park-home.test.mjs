import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {landingLocale} from '../src/game-entry/locale.ts';
import {chooseGameLocale} from '../src/game-entry/i18n-format.ts';
import {parkTour} from '../src/home-park.ts';
import {catalog, kinds} from '../src/game/park/catalog.ts';
import {wildlife, regions} from '../src/game/park/regions.ts';
import {shops} from '../src/game/park/menu.ts';
import {rideKinds} from '../src/game/park/rides.ts';
import {TOP} from '../src/game/park/progress.ts';

const manifest = JSON.parse(readFileSync(new URL('./fixtures/park-home-gallery.json', import.meta.url),'utf8'));
const media = new URL('../src/assets/tour/', import.meta.url);
const id = parkTour('id', file => file);
const en = parkTour('en', file => file);
const home = readFileSync(new URL('../src/components/ZooHome.astro', import.meta.url),'utf8');
const tour = readFileSync(new URL('../src/components/ZooParkTour.astro', import.meta.url),'utf8');

test('first visit follows a local English landing page, preserving direct ID and every saved choice', () => {
    const origin='https://myzootwin.com';
    for (const r of ['', '/en/', 'broken', 'https://example.org/en/', origin+'/enough/', origin+'/tutorial/?next=/en/',
                     origin+'/', origin+'/play/', origin+':433/en/', 'http://myzootwin.com/en/']) {
        assert.equal(landingLocale(r,origin),'id',r);
    }
    for (const r of [origin+'/en/',origin+'/en/?from=page',origin+'/en/tutorial/#safari']) {
        const preferred=landingLocale(r,origin);
        assert.equal(preferred,'en');
        assert.equal(chooseGameLocale(preferred,false,undefined),'en');
        assert.equal(chooseGameLocale(preferred,false,'id'),'id');
        assert.equal(chooseGameLocale('id',true,preferred),'id');
    }
    assert.equal(chooseGameLocale(landingLocale('',origin),false,'en'),'en');
    assert.equal(chooseGameLocale('en',true,'id'),'en');
});

test('fully developed example covers every current catalog item including all rides, shops and wildlife', () => {
    assert.equal(manifest.sha,'46bffa156b9229e5396edd2e79d277d76c4cf2f8');
    assert.equal(manifest.entry,'d4153ec36567b62b77a56df075fb4cb87ac2e183235631a029c569119fcae72f');
    assert.equal(manifest.rights,'original_project_work_no_external_art_inputs');
    assert.match(manifest.layout,/^[a-f\d]{64}$/);
    assert.equal(kinds.length,102);
    assert.deepEqual(new Set(Object.keys(manifest.counts)),new Set(kinds));
    assert.equal(Object.values(manifest.counts).reduce((a,b)=>a+b,0),1706);
    for (const k of kinds) assert.ok(Number.isSafeInteger(manifest.counts[k]) && manifest.counts[k]>0, k);
    for (const k of [...wildlife, ...shops, ...rideKinds]) assert.equal(manifest.counts[k],1,k);
    assert.deepEqual([wildlife.length, Object.keys(regions).length, shops.length, rideKinds.length, TOP],[28,9,9,15,30]);
    assert.equal(kinds.filter(k=>catalog[k].family==='garden').length,26);
    assert.equal(kinds.filter(k=>catalog[k].family==='path').length,10);
    assert.equal(manifest.captures.length,19);
    assert.deepEqual(manifest.captures.filter(c=>c.period==='night').map(c=>c.key),['guided','moon']);
    assert.equal(new Set(manifest.captures.map(c=>c.sha256)).size,19);
    assert.match(home,/\['33','jenis satwa'\],\['15','wahana'\],\['9','gerai'\]/);
    assert.match(home,/\['33','species'\],\['15','rides'\],\['9','shops'\]/);
});

test('both galleries offer the same reachable stops, localized alt text and distinct captions', () => {
    const keys = manifest.captures.slice(0,-1).map(c=>c.key);
    assert.equal(keys[0],'island');
    for (const stops of [id,en]) {
        assert.deepEqual(stops.map(s=>s.key),keys);
        for (const field of ['alt','caption','label']) assert.equal(new Set(stops.map(s=>s[field])).size,18);
        for (const [i, s] of stops.entries()) {
            assert.ok(s.label.trim() && s.alt.length>35 && s.caption.length>35);
            assert.notEqual(id[i].alt,en[i].alt);
            assert.notEqual(id[i].caption,en[i].caption);
            const [thumb, small, medium, full] = manifest.captures[i].files.map(f=>f.file);
            assert.deepEqual([s.thumb,s.small,s.full],[thumb,small,full]);
            assert.equal(s.srcset,small+' 640w, '+medium+' 1024w, '+full+' 1536w');
        }
    }
    assert.match(id.find(s=>s.key==='guided').caption,/19\.30/);
    assert.match(en.find(s=>s.key==='guided').caption,/7\.30 pm/);
    assert.match(tour,/Sandbox level 30/);
    assert.match(tour,/level 30 Sandbox/);
    assert.match(tour,/Karier dimulai/);
    assert.match(tour,/Career starts/);
    assert.match(home,/href="\/play\/" data-site-source="home"/);
    const strings = readFileSync(new URL('../src/home-park.ts',import.meta.url),'utf8');
    assert.doesNotMatch(strings+'\n'+tour,/localStorage|sessionStorage|indexedDB|fetch\(|common-engine|\.glb|\.\/game|PlayEntry|document\.cookie/i);
    assert.match(tour,/src=\{shot.thumb\}[^>]*loading="lazy"/);
    assert.match(tour,/href=\{shot.full\}/);
    assert.match(home,/srcset=\{first.srcset\}[^>]*fetchpriority="high"/);
});

test('reviewed views and social image retain exact bytes, dimensions, aspect ratio and no extra metadata', async () => {
    const files = manifest.captures.flatMap(c=>c.files.map(f=>f.file));
    assert.deepEqual(readdirSync(media).sort(),files.sort());
    assert.equal(files.length,73);
    for (const c of manifest.captures) {
        const social = c.key==='lake';
        assert.match(c.sha256,/^[a-f\d]{64}$/);
        assert.deepEqual([c.width,c.height],social?[1680,882]:[1536,960]);
        assert.deepEqual(c.files.map(f=>f.width),social?[1200]:[144,640,1024,1536]);
        for (const f of c.files) {
            assert.equal(f.file,social?'skyline.jpg':c.key+'-'+f.width+'.webp');
            const buf=readFileSync(new URL(f.file,media));
            assert.equal(createHash('sha256').update(buf).digest('hex'),f.sha256,f.file);
            assert.equal(buf.length,f.bytes,f.file);
            assert.ok(buf.length < ({144:6000,640:90000,1024:190000,1200:230000,1536:380000})[f.width],f.file);
            const m=await sharp(buf).metadata();
            assert.deepEqual([m.format,m.width,m.height],[social?'jpeg':'webp',f.width,f.height]);
            assert.equal(m.width*c.height,m.height*c.width);
            assert.ok(!m.exif && !m.xmp && !m.iptc && !m.icc);
        }
    }
});
