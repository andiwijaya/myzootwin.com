import{passedScenario}from'./browser/scenario-result.mjs';
import test from 'node:test';
import { tutorialCopy } from '../src/tutorial/content.ts';
import assert from 'node:assert/strict';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { assessRun, parseTap, childPath, within, runNode, browserVerdict, BROWSER_CASES, PRODUCT_ROUTES, STATIC_PAGE_COUNT, pageMetadata, fixtureIdentityMatches } from '../scripts/qa/tooling.mjs';

const tap='TAP version 13\n'+Array.from({length:36},(_,i)=>`ok ${i+1} - example`).join('\n')+'\n1..36\n# tests 36\n# pass 36\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n';
test('QA cannot pass from failed process, truncated/capped TAP, duplicate summary or skipped tests',()=>{
  assert.equal(parseTap(tap).tests,36);
  for(const result of [{exitCode:1,stdout:tap},{exitCode:0,stdout:tap,overflow:true},{exitCode:0,stdout:tap,timedOut:true},{exitCode:0,stdout:tap.slice(0,-15)},{exitCode:0,stdout:tap+'# pass 36\n'},{exitCode:0,stdout:tap.replace('# skipped 0','# skipped 1')}])assert.throws(()=>assessRun(result,'unit'));
});
test('QA requires completed check/build receipts; successful compile text alone is insufficient',()=>{
  assert.throws(()=>assessRun({exitCode:0,stdout:'built in 10ms'},'build'));
  assert.throws(()=>assessRun({exitCode:0,stdout:'0 errors\n0 warnings'},'check'));
  assert.throws(()=>assessRun({exitCode:2,stdout:'9 page(s) built\n[build] Complete!'},'build'));
  assert.throws(()=>assessRun({exitCode:0,stdout:'9 page(s) built\n[build] Complete!'},'build'));
  assert.equal(assessRun({exitCode:0,stdout:STATIC_PAGE_COUNT+' page(s) built\n[build] Complete!'},'build'),null);
  assert.throws(()=>assessRun({exitCode:0,stdout:PRODUCT_ROUTES.length+' page(s) built\n[build] Complete!'},'build'),/Incomplete product build/);
});
test('QA capture actually marks overflowing or timed-out child output as failure',async()=>{
  const overflow=await runNode(['-e',"process.stdout.write('x'.repeat(65536))"],{limit:1000});assert.equal(overflow.overflow,true);assert.throws(()=>assessRun(overflow,'fixture'));
  const timeout=await runNode(['-e','setInterval(()=>{},1000)'],{timeoutMs:80});assert.equal(timeout.timedOut,true);assert.throws(()=>assessRun(timeout,'fixture'));
});
test('QA paths cannot escape a named output directory or point to its root',()=>{
  const root=resolve(tmpdir(),'myzootwin-qa-test-root');assert.equal(within(root,join(root,'run','shot.jpg')),true);
  for(const path of ['..',join('..','outside'),root])assert.throws(()=>childPath(root,path));
});
function records() {
  const time=new Date().toISOString(),report={runId:'run-1',build:{id:'build-1'},source:{id:'source-1'},startedAt:time,entryScript:'/_astro/entry.js'};
  const receipt={runId:'run-1',buildId:'build-1',sourceId:'source-1',method:'approved-cua-isolated-browser',physicalDevice:false,startedAt:time,finishedAt:time,ownedTabsClosed:true,viewportReset:true,console:{entries:[],limit:200,capped:false},cases:BROWSER_CASES.map(id=>({id,status:'UNRUN',observedAt:time}))};
  return {time,report,receipt};
}
test('browser checks remain UNRUN until all approved-runtime cases are recorded',()=>{
  const {report,receipt}=records();assert.equal(browserVerdict(null,report).status,'UNRUN');assert.equal(browserVerdict(receipt,report).status,'UNRUN');
});
test('stale identity/time, capped console and missing cleanup can never produce browser PASS',()=>{
  for(const mutate of [r=>r.buildId='old',r=>r.sourceId='old',r=>r.startedAt='2000-01-01',r=>r.console.capped=true,r=>r.console.limit=undefined,r=>r.ownedTabsClosed=false,r=>r.physicalDevice=true]) {
    const {report,receipt}=records();mutate(receipt);assert.equal(browserVerdict(receipt,report).status,'FAIL');
  }
});
test('a claimed mobile PASS must match the measured viewport, rendered canvas and built script',()=>{
  const {report,receipt,time}=records();const row=receipt.cases.find(x=>x.id==='portrait-native-id');
  row.status='PASS';row.screenshot='screens/portrait-native-id.jpg';row.observedAt=time;
  row.data={width:1366,height:768,documentWidth:1366,state:'ready',canvas:1,visualReviewed:true,lang:'id',entryScript:report.entryScript};
  assert.equal(browserVerdict(receipt,report).status,'FAIL');
});

test('the visible play area grows along the panel axis on desktop and both mobile layouts',()=>{
  const profiles=[
    ['desktop-native',1366,768,920,682,1330,626,true],
    ['portrait-native-id',360,780,340,562,340,600,false],
    ['landscape-native-id',780,360,760,259,760,274,false],
  ];
  for(const [id,width,height,originalWidth,originalHeight,collapsedWidth,collapsedHeight,beside] of profiles){
    const {report,receipt}=records();
    const row=receipt.cases.find(c=>c.id===id);
    row.status='PASS';row.screenshot='screens/'+id+'.jpg';
    const originalArea=(originalWidth-2)*(originalHeight-2);
    const collapsedArea=(collapsedWidth-2)*(collapsedHeight-2);
    const panel={originalWidth,originalHeight,collapsedWidth,collapsedHeight,beside,originalArea,collapsedArea};
    row.data={width,height,documentWidth:width,state:'ready',canvas:1,visualReviewed:true,lang:'id',
      entryScript:report.entryScript,bottomPanel:panel};
    const verdict=()=>browserVerdict(receipt,report);
    assert.deepEqual(verdict().errors,[]);
    for(const patch of [
      {beside:!beside}, {collapsedArea:originalArea}, {collapsedWidth:width+1},
      {collapsedHeight:0}, {originalArea:NaN}, {collapsedArea:undefined},
      beside?{collapsedWidth:originalWidth,collapsedHeight:height,collapsedArea:originalArea+1}:
        {collapsedWidth:width,collapsedHeight:originalHeight,collapsedArea:originalArea+1},
    ]){
      row.data.bottomPanel={...panel,...patch};
      assert.equal(verdict().status,'FAIL');
      assert.ok(verdict().errors.some(m=>m.includes('map expansion')));
      row.data.bottomPanel=panel;
      assert.deepEqual(verdict().errors,[]);
    }
  }
});

test('both tutorial receipts require the released chapters in order, including every park topic',()=>{
  const {report,receipt}=records();
  const row=receipt.cases.find(c=>c.id==='tutorial-home');
  row.status='PASS';
  const pages=['id','en'].map(lang=>{
    const id=lang==='id', home=id?'/':'/en/', guide=home+'tutorial/';
    const chapterIds=tutorialCopy[lang].sections.map(section=>section.id);
    return {lang,home,guide,width:id?1366:360,height:id?768:780,play:'/play/',canonical:'https://myzootwin.com'+guide,
      chapters:chapterIds.length,chapterIds,mobileScreens:6,desktopScreens:6,homeOverflow:false,guideOverflow:false};
  });
  row.data={pages};
  assert.deepEqual(browserVerdict(receipt,report).errors,[]);
  for(const page of pages){
    const good=structuredClone(page);
    assert.equal(good.chapters,13);
    for(const invalidate of [
      p=>{p.chapters=8;p.chapterIds=p.chapterIds.slice(0,8)},
      p=>{delete p.chapterIds},
      p=>{p.chapterIds[4]='pengunjung'},
      p=>{p.chapterIds.reverse()},
      p=>{p.chapters=14},
      p=>{p.mobileScreens=5},
      p=>{p.guideOverflow=true},
    ]){
      invalidate(page);
      const result=browserVerdict(receipt,report);
      assert.equal(result.status,'FAIL');
      assert.ok(result.errors.some(message=>message.includes('Tutorial')&&message.includes(page.lang)));
      Object.assign(page,structuredClone(good));
      assert.deepEqual(browserVerdict(receipt,report).errors,[]);
    }
  }
});

test('navigation opens one paused canvas with the same checkpoint after Back and reload',()=>{
  const {report,receipt}=records();
  const row=receipt.cases.find(c=>c.id==='navigation-reload');
  row.status='PASS';
  row.data={journalPath:'/animals/',returnPath:'/play/',returnCanvas:1,reloadCanvas:1,canonical:'https://myzootwin.com/play/',
    checkpoints:Array.from({length:3},()=>({paused:true,tick:12,revision:3,currency:1500}))};
  assert.deepEqual(browserVerdict(receipt,report).errors,[]);
  row.data.checkpoints[2].tick++;
  assert.match(browserVerdict(receipt,report).errors[0],/checkpoint/);
});

test('route comparison decodes actual journal HTML entities before checking the browser baseline',()=>{
  const html='<title>Field notes &amp; adventures — MyZooTwin</title><link rel="canonical" href="https://myzootwin.com/adventures/"><h1>Field notes &amp; <span>adventures</span></h1>';
  assert.equal(pageMetadata(html).title,'Field notes & adventures — MyZooTwin');
  assert.equal(pageMetadata(html).h1,'Field notes & adventures');
  assert.throws(()=>pageMetadata('<h1>incomplete fallback</h1>'));
});

test('generated fixture must carry exact visible run/build/source IDs before browser work starts',()=>{
  const report={runId:'run-1',build:{id:'build-1'},source:{id:'source-1'}};
  const html='<code id="qa-run-id">run-1</code><code id="qa-build-id">build-1</code><code id="qa-source-id">source-1</code>';
  assert.equal(fixtureIdentityMatches(html,report),true);
  assert.equal(fixtureIdentityMatches('<strong>LOCAL QA</strong>',report),false);
  assert.equal(fixtureIdentityMatches(html.replace('source-1','old-source'),report),false);
});

test('resumed simulation receipts account for initial tick without accepting missing or fabricated events',()=>{
 const {report,receipt}=records(),row=receipt.cases.find(c=>c.id==='native-lifecycle');row.status='PASS';
 const sample=(name,tick,events,paused=false)=>({name,maxActiveSessions:1,maxPendingRAFs:1,canvasCount:1,pendingRAFs:paused?0:1,session:{simulationStartTick:20,simulationTick:tick,simulationEvents:events,simulationSubscribers:1,simulationGameTimeMs:tick*100,visualGameTimeMs:tick*100,pendingFrames:paused?0:1}});
 row.data={harnessRunId:report.runId,harnessBuildId:report.build.id,harnessSourceId:report.source.id,samples:[sample('ready',21,1),sample('paused',22,2,true),sample('still-paused',22,2,true),sample('resumed',23,3),{name:'closed',maxActiveSessions:1,maxPendingRAFs:1,canvasCount:0,pendingRAFs:0,lastDisposed:{simulationDisposed:true,simulationSubscribers:0}}]};
 assert.deepEqual(browserVerdict(receipt,report).errors,[]);row.data.samples[1].session.simulationEvents=0;assert.ok(browserVerdict(receipt,report).errors.some(e=>e.includes('integration mismatch')));
});

test('scenario recorder owns verdict/ID even when observed UI contains a status field',()=>{assert.deepEqual(passedScenario('bridge',{status:'Disconnected',id:'UI-id',accessStatus:'Connected'}),{status:'PASS',id:'bridge',accessStatus:'Connected'});});
