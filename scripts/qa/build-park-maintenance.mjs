import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, cp, mkdir, readdir } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import assert from 'node:assert/strict';

// Build next to an already verified normal product. Never rewrite dist or deploy from here.
const root=process.cwd(),dist=resolve('dist'),run=process.argv[2];
assert.match(run??'',/^[a-z0-9][a-z0-9-]{2,54}$/);
const base=resolve('.qa/park-maintenance',run),site=join(base,'site');
const entry=resolve('src/maintenance/park-entry.ts');
const normal=await readFile(join(dist,'play/index.html'),'utf8');
assert.match(normal,/PlayEntry/);
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
await mkdir(resolve('.qa/park-maintenance'),{recursive:true});
await mkdir(base);
const result=await build({root,configFile:false,publicDir:false,build:{write:false,rollupOptions:{
    input:entry,output:{entryFileNames:'park-maintenance-[hash].js',inlineDynamicImports:true}
}}});
const output=Array.isArray(result)?result.flatMap(x=>x.output):result.output;
assert.equal(output.length,1);
const bundle=output[0];
assert.equal(bundle.type,'chunk');
assert.equal(bundle.imports.length+bundle.dynamicImports.length,0);
const modules=Object.entries(bundle.modules).filter(([,info])=>info.renderedLength>0)
    .map(([file])=>relative(root,file).replaceAll('\\','/'));
for(const file of modules){
    assert.doesNotMatch(file,/game-entry\/|\/render3d\/|\/three\/|core\/simulation\.ts|core\/common-engine|\/autosave\.ts|\/park-backend\.ts|\/zebra-backend\.ts/);
}
assert.doesNotMatch(bundle.code,/\.createObjectStore\(|\.deleteDatabase\(|['"]readwrite['"]|\.put\(|requestAnimationFrame\(/);
const html=(await readFile('src/maintenance/zebra.html','utf8'))
    .replace('/src/maintenance/zebra-entry.ts','/_park-maintenance/'+bundle.fileName);
assert.ok(!html.includes('/src/')&&html.includes('noindex')&&html.includes(bundle.fileName));
await cp(dist,site,{recursive:true,force:false,errorOnExist:true});
await mkdir(join(site,'_park-maintenance'));
await writeFile(join(site,'_park-maintenance',bundle.fileName),bundle.code);
await writeFile(join(site,'play/index.html'),html);
const hash=value=>createHash('sha256').update(value).digest('hex');
const files=await readdir(dist,{recursive:true,withFileTypes:true});
const manifest=[];
for(const file of files.filter(f=>f.isFile())){
    const src=join(file.parentPath,file.name),path=relative(dist,src).replaceAll('\\','/');
    const before=hash(await readFile(src)),after=hash(await readFile(join(site,path)));
    if(path==='play/index.html')assert.notEqual(before,after);else assert.equal(before,after,path);
    manifest.push({path,before,after});
}
manifest.push({path:'_park-maintenance/'+bundle.fileName,after:hash(bundle.code)});
const record={sha,utc:new Date().toISOString(),modules,manifest};
await writeFile(join(base,'verification.json'),JSON.stringify(record,null,2));
console.log(JSON.stringify({sha,site,paths:manifest.length,script:bundle.fileName,modules:modules.length}));
