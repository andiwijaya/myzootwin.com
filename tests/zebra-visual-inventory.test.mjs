import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {discoverVisualInventory} from '../scripts/qa/zebra/visual-inventory.mjs';
const frozen=JSON.parse(readFileSync(new URL('../docs/qa/zebra/z0-03/inventory.json',import.meta.url),'utf8'));
const extension=JSON.parse(readFileSync(new URL('./fixtures/zebra-visual-v5-extension.json',import.meta.url),'utf8'));
const releaseExtension=JSON.parse(readFileSync(new URL('./fixtures/zebra-release-public-extension.json',import.meta.url),'utf8'));
const glbExtension=JSON.parse(readFileSync(new URL('./fixtures/glb-visual-extension.json',import.meta.url),'utf8'));
const focusExtension=JSON.parse(readFileSync(new URL('./fixtures/habitat-focus-visual-extension.json',import.meta.url),'utf8'));
const uiExtension=JSON.parse(readFileSync(new URL('./fixtures/farm-ui-visual-extension.json',import.meta.url),'utf8'));
const gestureExtension=JSON.parse(readFileSync(new URL('./fixtures/mobile-gesture-visual-extension.json',import.meta.url),'utf8'));
const directTouchExtension=JSON.parse(readFileSync(new URL('./fixtures/direct-touch-visual-extension.json',import.meta.url),'utf8'));
const smoothExtension=JSON.parse(readFileSync(new URL('./fixtures/camera-smooth-visual-extension.json',import.meta.url),'utf8'));
const touchPickingExtension=JSON.parse(readFileSync(new URL('./fixtures/mobile-tap-visual-extension.json',import.meta.url),'utf8'));
const landscapeExtension=JSON.parse(readFileSync(new URL('./fixtures/tropical-creek-visual-extension.json',import.meta.url),'utf8'));
const polishExtension=JSON.parse(readFileSync(new URL('./fixtures/habitat-polish-visual-extension.json',import.meta.url),'utf8'));
const orbitExtension=JSON.parse(readFileSync(new URL('./fixtures/camera-orbit-visual-extension.json',import.meta.url),'utf8'));
const tutorialExtension=JSON.parse(readFileSync(new URL('./fixtures/tutorial-visual-extension.json',import.meta.url),'utf8'));
const articleExtension=JSON.parse(readFileSync(new URL('./fixtures/article-visual-extension.json',import.meta.url),'utf8'));
const parkExtension=JSON.parse(readFileSync(new URL('./fixtures/tropical-park-visual-extension.json',import.meta.url),'utf8'));
const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const withoutLine=({line,...record})=>record;
// Keep the immutable Z0-03 receipt. H1 found Box3Helper and spray's Object3D transform helper omitted by the original regex.
// Compare its original source inventory after projecting out that explicit scanner correction.
const addedType=t=>t?.endsWith('Helper')||t==='Object3D'||t==='LOD';
const normalize=r=>({...r,modules:r.modules.map(m=>({...m,constructors:m.constructors.filter(c=>!addedType(c.type))})),assets:r.assets.filter(a=>!addedType(a.type)).map(({assetId,...a})=>a),publicAssets:r.publicAssets.map(({builtReferences,...asset})=>asset)});
test('all production-reachable visual sources and nested geometry/part sites remain registered without needing QA build artifacts',()=>{
 const actual=discoverVisualInventory(),current=normalize(actual),historical=normalize(frozen);
 // Z2 adds a species data module to the runtime closure. Keep historical visual factories,
 // assets and media exact; core contract changes are covered by the V1-V4 golden projections.
 // Do not rewrite the immutable Z0 receipt or reject an intentional nonvisual schema extension.
 // Z2-03 adds one original Zebra fence factory and three reviewed integration modules.
 // The explicit GLB extension binds the reviewed migration to exact source and
 // public hashes. All other original render modules remain exact. Never rewrite Z0.
 const integration=new Set(['src/game/render3d/foundation-scene.ts','src/game/render3d/placement-preview.ts','src/game/render3d/preview-controller.ts']),newFactory='src/game/render3d/zebra/world-scene.ts';
 const protectedModule=m=>m.path.startsWith('src/game/render3d/')&&!integration.has(m.path)&&!m.path.startsWith('src/game/render3d/zebra/')&&m.path!=='src/game/render3d/scene-selection.ts';
 const migrated=new Set(glbExtension.changedPaths),retiredModules=new Set(glbExtension.retiredModules.map(m=>m.path)),ordered=(a,b)=>(a.path??a.sourcePath).localeCompare(b.path??b.sourcePath);
 assert.deepEqual([...retiredModules],['src/game/render3d/visitor-scene.ts']);
 for(const m of glbExtension.retiredModules){assert.deepEqual(m,historical.modules.find(h=>h.path===m.path));assert.equal(createHash('sha256').update(readFileSync(new URL('../'+m.path,import.meta.url),'utf8').replace(/\r\n/g,'\n')).digest('hex'),m.sha256,'Legacy visitor source remains exact but is no longer reached by the product');}
 assert.deepEqual([...migrated].filter(p=>!p.startsWith('src/game/render3d/glb/')).sort(),['src/game/render3d/elephant-residents-scene.ts','src/game/render3d/macaw/autonomous-birds.ts','src/game/render3d/macaw/macaw-studio.ts']);
 // Reviewed habitat zoom changes camera framing/picking and adds a reversible view mask.
 // Keep all animal, scenery and lighting factories pinned to their original receipts.
 const focusPaths=new Set(focusExtension.changedPaths);
 assert.deepEqual([...focusPaths].sort(),['src/game/render3d/camera-controls.ts','src/game/render3d/camera-navigation.ts','src/game/render3d/habitat-focus.ts','src/game/render3d/scene-picking.ts']);
 for(const predecessor of focusExtension.predecessors)assert.equal(historical.modules.find(m=>m.path===predecessor.path)?.sha256,predecessor.sha256);
 const uiPaths=new Set(uiExtension.changedPaths);assert.deepEqual([...uiPaths],['src/game/render3d/camera-navigation.ts']);
 for(const predecessor of uiExtension.predecessors)assert.deepEqual(predecessor,focusExtension.modules.find(m=>m.path===predecessor.path),'Exact reviewed camera predecessor');
 const priorModules=[...historical.modules.filter(m=>protectedModule(m)&&!migrated.has(m.path)&&!retiredModules.has(m.path)),...glbExtension.modules.filter(protectedModule)];
 const gesturePaths=new Set(gestureExtension.changedPaths);assert.deepEqual([...gesturePaths].sort(),['src/game/render3d/camera-controls.ts','src/game/render3d/camera-gestures.ts','src/game/render3d/camera-navigation.ts']);
 const beforePublishedTap=[...priorModules.filter(m=>!focusPaths.has(m.path)),...focusExtension.modules.filter(m=>!uiPaths.has(m.path)),...uiExtension.modules];
 const publishedTap=gestureExtension.publishedHabitatTap;assert.equal(publishedTap.module.path,'src/game/render3d/scene-picking.ts');assert.match(publishedTap.commit,/^8918db4[a-f0-9]{33}$/);
 assert.deepEqual(publishedTap.predecessor,beforePublishedTap.find(m=>m.path===publishedTap.module.path),'Exact predecessor of the already-published direct habitat-tap handler');
 const beforeGestures=beforePublishedTap.map(m=>m.path===publishedTap.module.path?publishedTap.module:m);
 for(const predecessor of gestureExtension.predecessors)assert.deepEqual(predecessor,beforeGestures.find(m=>m.path===predecessor.path),'Exact reviewed pre-gesture camera source');
 const beforeDirectTouch=[...beforeGestures.filter(m=>!gesturePaths.has(m.path)),...gestureExtension.modules],directTouchPaths=new Set(directTouchExtension.changedPaths);
 assert.deepEqual([...directTouchPaths].sort(),['src/game/render3d/camera-controls.ts','src/game/render3d/camera-gestures.ts']);
 for(const predecessor of directTouchExtension.predecessors)assert.deepEqual(predecessor,beforeDirectTouch.find(m=>m.path===predecessor.path),'Exact predecessor for direct one-finger rotation');
 const beforeSmooth=[...beforeDirectTouch.filter(m=>!directTouchPaths.has(m.path)),...directTouchExtension.modules],smoothPaths=new Set(smoothExtension.changedPaths);
 assert.deepEqual([...smoothPaths].sort(),['src/game/render3d/camera-controls.ts','src/game/render3d/camera-gestures.ts','src/game/render3d/camera-navigation.ts','src/game/render3d/frame-loop.ts']);
 for(const predecessor of smoothExtension.predecessors)assert.deepEqual(predecessor,beforeSmooth.find(m=>m.path===predecessor.path),'Exact predecessor for camera batching and strict tap ownership');
 const beforeTouchPicking=[...beforeSmooth.filter(m=>!smoothPaths.has(m.path)),...smoothExtension.modules],touchPickingPaths=new Set(touchPickingExtension.changedPaths);
 assert.deepEqual([...touchPickingPaths].sort(),['src/game/render3d/camera-gestures.ts','src/game/render3d/scene-picking.ts']);
 for(const predecessor of touchPickingExtension.predecessors)assert.deepEqual(predecessor,beforeTouchPicking.find(m=>m.path===predecessor.path),'Exact predecessor for visible mobile animal tap ownership');
 const beforeLandscape=[...beforeTouchPicking.filter(m=>!touchPickingPaths.has(m.path)),...touchPickingExtension.modules];
 const landscapePaths=new Set(landscapeExtension.modules.map(m=>m.path));
 assert.deepEqual([...landscapePaths],['src/game/render3d/isometric-camera.ts','src/game/render3d/macaw/autonomous-birds.ts','src/game/render3d/tropical-surroundings.ts']);
 assert.deepEqual(landscapeExtension.predecessors,beforeLandscape.filter(m=>landscapePaths.has(m.path)).sort(ordered));
 const beforePolish=[...beforeLandscape.filter(m=>!landscapePaths.has(m.path)),...landscapeExtension.modules];
 const polishPaths=new Set(polishExtension.modules.map(m=>m.path));
 assert.deepEqual([...polishPaths],['src/game/render3d/camera-controls.ts','src/game/render3d/camera-gestures.ts','src/game/render3d/habitat-focus.ts','src/game/render3d/tropical-surroundings.ts']);
 assert.deepEqual(polishExtension.predecessors,beforePolish.filter(m=>polishPaths.has(m.path)).sort(ordered));
 const beforeOrbit=[...beforePolish.filter(m=>!polishPaths.has(m.path)),...polishExtension.modules];
 const orbitPaths=new Set(orbitExtension.modules.map(m=>m.path));
 assert.deepEqual([...orbitPaths],['src/game/render3d/camera-controls.ts','src/game/render3d/camera-gestures.ts','src/game/render3d/isometric-camera.ts']);
 assert.deepEqual(orbitExtension.predecessors,beforeOrbit.filter(m=>orbitPaths.has(m.path)).sort(ordered));
 const beforePark=[...beforeOrbit.filter(m=>!orbitPaths.has(m.path)),...orbitExtension.modules];
 // Each reviewed edit pins its entire unprojected source and AST inventory.
 // This also covers helper constructors and integration files previously checked by parts alone.
 assert.equal(parkExtension.base,'2ae3371b71228c58765919dbaf1feeb392b36a08');
 const parkPaths=new Set(parkExtension.modules.map(m=>m.path));
 assert.equal(parkPaths.size,parkExtension.modules.length);
 for(const row of parkExtension.modules){
  const path=row.path, predecessor=beforePark.find(m=>m.path===path);
  assert.match(path,/^src\/game\/render3d\/[\w/-]+\.ts$/);
  assert.ok(row.review.trim().length>20,path);
  if(protectedModule(row))assert.equal(row.predecessor,predecessor?.sha256??null,'Original renderer receipt for '+path);
  const currentSource=actual.modules.find(m=>m.path===path);
  assert.equal(currentSource?.sha256,row.sha256,path);
  assert.equal(fingerprint(currentSource),row.moduleDigest,'Renderer module inventory '+path);
  const sites=actual.assets.filter(a=>a.sourcePath===path);
  assert.equal(fingerprint(sites),row.assetsDigest,'All visual asset records '+path);
  assert.deepEqual(sites.map(a=>a.type??null),row.sites,path);
 }
 const priorModule=m=>protectedModule(m)&&!parkPaths.has(m.path);
 assert.deepEqual(current.modules.filter(priorModule),beforePark.filter(priorModule).sort(ordered),'Reviewed renderer source extensions only');
 const protectedAsset=a=>!integration.has(a.sourcePath)&&!a.sourcePath.startsWith('src/game/render3d/zebra/')&&a.sourcePath!=='src/game/render3d/scene-selection.ts';
 const priorAssets=[...historical.assets.filter(a=>protectedAsset(a)&&!migrated.has(a.sourcePath)&&!retiredModules.has(a.sourcePath)),...glbExtension.assets.filter(protectedAsset)];
 const beforeGestureAssets=[...priorAssets.filter(a=>!focusPaths.has(a.sourcePath)),...focusExtension.assets.filter(a=>!uiPaths.has(a.sourcePath)),...uiExtension.assets];
 const beforeDirectTouchAssets=[...beforeGestureAssets.filter(a=>!gesturePaths.has(a.sourcePath)),...gestureExtension.assets];
 const beforeSmoothAssets=[...beforeDirectTouchAssets.filter(a=>!directTouchPaths.has(a.sourcePath)),...directTouchExtension.assets];
 const beforeTouchPickingAssets=[...beforeSmoothAssets.filter(a=>!smoothPaths.has(a.sourcePath)),...smoothExtension.assets];
 const beforeLandscapeAssets=[...beforeTouchPickingAssets.filter(a=>!touchPickingPaths.has(a.sourcePath)),...touchPickingExtension.assets];
 const beforePolishAssets=[...beforeLandscapeAssets.filter(a=>!landscapePaths.has(a.sourcePath)),...landscapeExtension.assets];
 const beforeOrbitAssets=[...beforePolishAssets.filter(a=>!polishPaths.has(a.sourcePath)),...polishExtension.assets];
 const priorAsset=a=>protectedAsset(a)&&!parkPaths.has(a.sourcePath);
 assert.deepEqual(current.assets.filter(priorAsset),[...beforeOrbitAssets.filter(a=>!orbitPaths.has(a.sourcePath)),...orbitExtension.assets].filter(priorAsset).sort(ordered),'Original parts remain exact outside reviewed renderer source extensions');
 const starterPath='src/game/render3d/placement-preview.ts';
 assert.ok(parkPaths.has(starterPath));
 assert.deepEqual(current.assets.filter(a=>a.owner==='showStarter').map(a=>[a.sourcePath,a.type??a.label]),
  ['MeshBasicMaterial','InstancedMesh','Starter route'].map(label=>[starterPath,label]));
 for(const path of integration)assert.deepEqual(current.assets.filter(a=>a.sourcePath===path&&a.owner!=='showStarter').map(({line,...a})=>a),(path==='src/game/render3d/foundation-scene.ts'?glbExtension.assets:historical.assets).filter(a=>a.sourcePath===path).map(({line,...a})=>a),'Reviewed integration constructors/parts: '+path);
 // HP6 adds one reviewed preview image and five exact original capture derivatives.
 // Keep original media bytes/provenance exact; only two retired source references change.
 const originalStatic=new Set(historical.staticVisuals.map(a=>a.assetId));
 assert.deepEqual(current.staticVisuals.filter(a=>originalStatic.has(a.assetId)).map(withoutLine),historical.staticVisuals.map(withoutLine));
 assert.deepEqual(uiExtension.staticSources.map(s=>s.path),['src/components/ZooUiIcon.astro']);
 for(const s of uiExtension.staticSources)assert.equal(createHash('sha256').update(readFileSync(s.path,'utf8').replace(/\r\n/g,'\n')).digest('hex'),s.sha256,'Exact original toolbar SVG source');
 assert.deepEqual(current.staticVisuals.filter(a=>!originalStatic.has(a.assetId)).map(withoutLine),[...extension.staticAdditions,tutorialExtension.staticAdditions[0],
  {assetId:'src/components/ZooParkTour.astro:inline-visual:0',sourcePath:'src/components/ZooParkTour.astro',tag:'img',status:'NOT_RUN'},
  ...tutorialExtension.staticAdditions.slice(1),...uiExtension.staticAdditions,...articleExtension.staticAdditions]);
 for(const [directory,count,pattern,images] of [
  ['tutorial',12,/^[a-z]+-(desktop|mobile)\.webp$/,tutorialExtension.screenshots],
  ['articles',5,/^(gajah|jerapah|makaw|singa|zebra)\.webp$/,articleExtension.photos],
 ]){
  const location=new URL('../src/assets/'+directory+'/',import.meta.url);
  assert.equal(images.length,count);
  assert.deepEqual(readdirSync(location).sort(),images.map(image=>image.file));
  for(const {file,bytes,sha256} of images){
   assert.match(file,pattern);
   const media=readFileSync(new URL(file,location));
   assert.equal(media.length,bytes);
   assert.equal(createHash('sha256').update(media).digest('hex'),sha256,'Reviewed '+directory+' image '+file);
  }
 }
 assert.ok(current.staticVisuals.every(a=>Number.isSafeInteger(a.line)&&a.line>0));
 assert.deepEqual(current.generatedResources,historical.generatedResources);
 const retired=new Map(extension.retiredSourceReferences.map(a=>[a.path,a.sourceStringReferences]));
 const reviewed=readFileSync(new URL('../'+releaseExtension.evidence.path,import.meta.url));
 assert.equal(createHash('sha256').update(reviewed).digest('hex'),releaseExtension.evidence.sha256);
 const audit=JSON.parse(gunzipSync(reviewed));assert.equal(audit.source,releaseExtension.reviewedSource);
 const accepted=new Map([...historical.publicAssets.map(a=>retired.has(a.path)?{...a,sourceStringReferences:retired.get(a.path)}:a),...extension.publicAdditions].map(a=>[a.path,a]));
 const metadataOnly=new Set(['giraffes-480.webp','giraffes-800.webp','zoo-640.webp','zoo-960.webp','zoo-social.jpg'].map(n=>'public/images/home/'+n));
 assert.equal(releaseExtension.changes.length,6);assert.equal(releaseExtension.additions.length,1);
 for(const {before,after}of releaseExtension.changes){
  assert.deepEqual(accepted.get(before.path),before,'Exact historical predecessor '+before.path);assert.equal(after.path,before.path);
  if(metadataOnly.has(before.path)){const {provenance:_old,...old}=before,{provenance:_new,...next}=after;assert.deepEqual(next,old,'Existing media bytes/references unchanged '+before.path);}
  else assert.equal(before.path,'public/licenses/third-party-notices.txt','Only reviewed vendor notice may change bytes');
  accepted.set(after.path,after);
 }
 for(const added of releaseExtension.additions){assert.equal(added.path,'public/licenses/vite-MIT.txt');assert.ok(!accepted.has(added.path));accepted.set(added.path,added);}
 for(const record of [...releaseExtension.changes.map(r=>r.after),...releaseExtension.additions]){
  const audited=audit.publicAssets.find(a=>a.path===record.path);assert.ok(audited,'Actual reviewed R7-06 distribution '+record.path);
  assert.equal(record.sha256,audited.sha256);assert.equal(record.bytes,audited.bytes);
  assert.deepEqual(record.provenance,[{id:audited.record,rights:audited.rights,origin:audited.origin}]);
 }
 const glbEvidence=readFileSync(new URL('../'+glbExtension.evidence.path,import.meta.url));
 assert.equal(createHash('sha256').update(glbEvidence).digest('hex'),glbExtension.evidence.sha256);
 const glbAudit=normalize(JSON.parse(gunzipSync(glbEvidence)));
 assert.deepEqual(glbAudit.modules.filter(m=>migrated.has(m.path)),glbExtension.modules.filter(m=>migrated.has(m.path)));
 assert.equal(glbExtension.publicAdditions.length,123);
 for(const added of glbExtension.publicAdditions){
  assert.match(added.path,/^public\/(?:_headers$|zoo-(?:assets|environment|fixtures)\/v01\/)/);
  assert.ok(!accepted.has(added.path));assert.deepEqual(added,glbAudit.publicAssets.find(a=>a.path===added.path));
  assert.ok(Array.isArray(added.provenance)&&added.provenance.length===1,'Content-hash-bound GLB provenance '+added.path);
  accepted.set(added.path,added);
 }
 // Reconstruct the previous shared layout references including the legacy alias.
 for(const name of ['v5-zoo-social.jpg','zoo-social.jpg']){
  const path='public/images/home/'+name,record=accepted.get(path);assert.ok(record,path);
  accepted.set(path,{...record,sourceStringReferences:[...record.sourceStringReferences,'src/layouts/BaseLayout.astro'].sort()});
 }
 // New content-addressed park views replace these references only. Keep
 // validating every public file, its original bytes and its original rights.
 for(const name of ['v5-zoo-480.webp','v5-zoo-770.webp','v5-zoo-social.jpg','zoo-social.jpg']){
  const path='public/images/home/'+name,record=accepted.get(path);assert.ok(record,path);
  const expected=['src/components/ZooHome.astro'];
  if(name.endsWith('.jpg'))expected.push('src/layouts/BaseLayout.astro');
  assert.deepEqual(record.sourceStringReferences,expected);
  accepted.set(path,{...record,sourceStringReferences:[]});
 }
 const noticePath='public/licenses/third-party-notices.txt',previous=accepted.get(noticePath);
 const noticeBytes=readFileSync(noticePath);
 assert.equal(createHash('sha256').update(noticeBytes.subarray(0,previous.bytes)).digest('hex'),previous.sha256);
 accepted.set(noticePath,{...previous,bytes:3946,sha256:'6ab84547ef7e92fc7d92b7658d1e7fc38204f015e5e6149dc6e5ed1aee974437',
  provenance:[{id:'browser-software-notices-park',rights:'MIT notices for bundled software and runtime helpers',
   origin:'Extends the exact Three.js and Vite notices with the installed Rolldown license for the generated scene helper.'}]
 });
 const siteIcon={
  path:'public/favicon.ico',url:'/favicon.ico',bytes:2398,
  sha256:'42375dfa1c41ee06efac3177b592f1f664e3e3ada97cb8a68707d5036e6ee046',
  sourceStringReferences:[],
  provenance:[{id:'macaw-favicon-binary',rights:'original_project_work_no_external_art_inputs',
   origin:'Default browser icon generated from the project macaw SVG for direct media views.'}],
  distribution:'Copied from public by static build; reference absence does not prevent distribution'
 };
 assert.ok(!accepted.has(siteIcon.path));accepted.set(siteIcon.path,siteIcon);
 assert.deepEqual(current.publicAssets,[...accepted.values()].sort((a,b)=>a.path.localeCompare(b.path)),'All copied assets remain exactly reviewed; no unregistered addition/deletion/content/provenance drift');
 assert.equal(createHash('sha256').update(readFileSync(new URL('../'+extension.evidence.path,import.meta.url))).digest('hex'),extension.evidence.sha256);
 assert.equal(extension.staticAdditions.length,1);assert.equal(extension.publicAdditions.length,5);
 assert.ok(extension.publicAdditions.every(a=>Array.isArray(a.provenance)&&a.provenance.length===1&&a.provenance[0].rights==='original_project_work_no_external_art_inputs'));
 assert.ok(actual.modules.some(m=>m.path===newFactory&&m.family==='zebra'));
 assert.deepEqual(actual.unresolved,[]);assert.equal(new Set(actual.assets.map(a=>a.assetId)).size,actual.assets.length);
 for(const family of ['macaw','elephant','lion','giraffe','zebra','environment','visitors','lighting','camera-picking'])assert.ok(actual.assets.some(a=>a.family===family),family);
 for(const m of actual.modules)for(const target of m.imports)assert.ok(actual.modules.some(x=>x.path===target),target+' missing from runtime closure');
 for(const m of actual.modules.filter(m=>m.path.startsWith('src/game/render3d/')))for(const c of m.constructors)assert.ok(actual.assets.some(a=>a.sourcePath===m.path&&a.type===c.type&&a.line===c.line),m.path+':'+c.line+' omitted');
 assert.ok(actual.assets.some(a=>a.type==='Box3Helper'&&a.sourcePath.endsWith('scene-picking.ts')),'H1 runtime-discovered real helper stays registered');
 assert.ok(actual.assets.some(a=>a.type==='Object3D'&&a.sourcePath.endsWith('elephant-spray.ts')),'real spray instance transform helper stays registered');
});
test('absence/provenance records distinguish actual spray, generated textures/audio and replaced historical media',()=>{
 assert.ok(frozen.assets.some(a=>a.sourcePath.endsWith('elephant-spray.ts')&&a.type==='InstancedMesh'));
 assert.ok(frozen.generatedResources.some(a=>a.category==='renderer-textures'));
 assert.ok(frozen.generatedResources.some(a=>a.category==='audio'));
 assert.ok(frozen.staticVisuals.some(a=>a.sourcePath==='src/components/PlayEntry.astro'&&a.tag==='svg'));
 assert.equal(frozen.notApplicable.find(a=>a.category==='Three.Sprite / SpriteMaterial').status,'NA');
 const png=frozen.publicAssets.find(a=>a.path==='public/images/myzootwin-beranda.png');assert.ok(Array.isArray(png.provenance)&&png.provenance.some(p=>p.id==='journal_hero_png_compat'&&p.rights==='original_project_work_no_external_art_inputs'));
 assert.ok(frozen.assets.every(a=>a.visualStatus==='NOT_RUN'),'Initial source inventory is not a rendered asset acceptance claim');
});
