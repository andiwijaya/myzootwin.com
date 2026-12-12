/** Exercise product → read-only maintenance → product on one new, in-memory browser origin. */
import { readFile, writeFile } from 'node:fs/promises';
import { brotliDecompressSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { resolve, join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { SAVE_DATABASE, SAVE_STORE } from '../../src/game/persistence/durable-backend.ts';
import { childPath } from '../../scripts/qa/tooling.mjs';

const id=process.argv[2];
assert.match(id??'',/^[a-z0-9][a-z0-9-]{2,54}$/);
const run=resolve('.qa/park-maintenance',id);
const product=resolve('dist'),maintenance=join(run,'site');
const manifest=JSON.parse(await readFile(join(run,'verification.json'),'utf8'));
const output=join(run,'browser.json');
const modulePath=process.env.MYZOO_QA_PLAYWRIGHT_MODULE;
const {chromium}=await import(modulePath?pathToFileURL(modulePath).href:'playwright');
const browser=await chromium.launch({
    executablePath:process.env.MYZOO_QA_CHROME||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
const origin='http://127.0.0.1:4399', errors=[], visited=[];
const hash=data=>createHash('sha256').update(data).digest('hex');
const byPath=new Map(manifest.manifest.map(row=>['/'+row.path,row]));
const types={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.jpeg':'image/jpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.json':'application/json','.glb':'model/gltf-binary','.br':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const control='[data-map-control]',ready='[data-preview-stage][data-landscape-ready="true"] canvas';
const saved='[data-save-panel][data-save-phase="saved"]';

async function state(page) {
    return page.evaluate(async ({database,store})=>{
        const databases=await indexedDB.databases();
        if(!databases.length)return null;
        if(databases.length!==1||databases[0].name!==database)throw Error('Unexpected database');
        return new Promise((ok,no)=>{
            const q=indexedDB.open(database);
            q.onupgradeneeded=()=>q.transaction.abort();
            q.onerror=()=>no(q.error);
            q.onsuccess=()=>{
                const db=q.result,tx=db.transaction(store,'readonly'),os=tx.objectStore(store);
                const keys=os.getAllKeys(),values=os.getAll();
                tx.onabort=()=>no(tx.error);
                tx.oncomplete=()=>{db.close();ok({version:db.version,rows:Object.fromEntries(keys.result.map((key,i)=>[key,values.result[i]]))})};
            };
        });
    },{database:SAVE_DATABASE,store:SAVE_STORE});
}

try {
    const ctx=await browser.newContext({locale:'id-ID',serviceWorkers:'block',viewport:{width:1366,height:768}});
    let incident=true;
    await ctx.route('**/*',async route=>{
        const request=route.request(),url=new URL(request.url());
        if(url.origin!==origin)return route.abort();
        try{
            assert.equal(request.method(),'GET');
            let name=decodeURIComponent(url.pathname);
            if(name.endsWith('/'))name+='index.html';
            const file=childPath(incident?maintenance:product,'.'+name);
            const data=await readFile(file);
            const expected=byPath.get(name);
            assert.ok(expected,'Unmanifested local response '+name);
            assert.equal(hash(data),incident?expected.after:expected.before);
            if(incident){
                visited.push(name);
                assert.ok(name==='/play/index.html'||name.startsWith('/_park-maintenance/')||!name.endsWith('.js'));
            }
            await route.fulfill({status:200,contentType:types[extname(name)]??'application/octet-stream',
                body:name.endsWith('.glb.br')?brotliDecompressSync(data):data});
        }catch(error){
            errors.push([url.pathname,error.message]);
            await route.abort().catch(()=>{});
        }
    });
    async function open(path='/play/'){
        const page=await ctx.newPage();
        page.setDefaultTimeout(60_000);
        page.on('pageerror',e=>errors.push(['page',e.message]));
        await page.goto(origin+path,{waitUntil:'domcontentloaded'});
        return page;
    }
    async function inspect(page,kind) {
        const status=page.locator('[data-maintenance-state="'+kind+'"]');
        await status.waitFor();
        assert.equal(await page.locator('canvas,[data-play-entry]').count(),0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await page.locator('[data-maintenance-language]').selectOption('en');
        assert.equal(await page.locator('html').getAttribute('lang'),'en');
        await page.locator('[data-maintenance-retry]').click();
        await status.waitFor();
        assert.ok((await page.locator('[data-maintenance-note]').innerText()).includes('tabs'));
    }
    let page=await open();
    await inspect(page,'empty');
    assert.equal(await state(page),null);
    await page.close();

    incident=false;
    page=await open();
    await page.locator(ready).waitFor();
    await page.locator(control).click();
    await page.locator('[data-play-entry][data-session-paused="false"]').waitFor();
    await page.locator(control).click();
    await page.locator('[data-play-entry][data-session-paused="true"]').waitFor();
    await page.locator(saved).waitFor();
    const before=await state(page);
    assert.equal(before.version,6);
    assert.equal(JSON.parse(before.rows.primary.payload).schemaVersion,6);
    assert.equal(JSON.parse(before.rows['park-v5-backup'].payload).schemaVersion,5);
    await page.close();
    incident=true;
    for(const viewport of [{width:1366,height:768},{width:360,height:780}]){
        page=await open();
        await page.setViewportSize(viewport);
        await inspect(page,'ready');
        assert.deepEqual(await state(page),before);
        await page.screenshot({path:join(run,'read-only-'+viewport.width+'.jpg'),quality:86});
        await page.close();
    }
    incident=false;
    for(const path of ['/play/','/play/?engine=native']){
        page=await open(path);
        await page.locator(ready).waitFor();
        await page.locator('[data-save-panel][data-resume-pending="true"]').waitFor();
        await page.locator(saved).waitFor();
        assert.deepEqual(await state(page),before);
        await page.close();
    }
    assert.deepEqual(errors,[]);
    await ctx.close();
    const result={sha:manifest.sha,utc:new Date().toISOString(),status:'PASS',browser:browser.version(),
        transport:'local intercepted HTTP from hashed product and maintenance trees, isolated profile',
        incomingVersion:before.version,stored:hash(JSON.stringify(before)),keys:Object.keys(before.rows),
        maintenanceResources:[...new Set(visited)],emptyUnchanged:true,occupiedUnchanged:true,
        reopens:['common-engine','native'],errors};
    await writeFile(output,JSON.stringify(result,null,2));
    console.log(JSON.stringify(result));
}finally{await browser.close()}
