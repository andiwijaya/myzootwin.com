import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import ts from 'typescript';
import {entryMessages} from '../src/game-entry/locale.ts';
import {formatNumber,chooseGameLocale} from '../src/game-entry/i18n-format.ts';
const params=s=>[...s.matchAll(/\{([a-zA-Z][\w]*)\}/g)].map(x=>x[1]).sort();
test('all entry translations keep required parameters and only neutral identical labels',()=>{const neutral=new Set(['visitorScore','visitorFeedbackLine','visitorRecent','visitorsPerson','careHabitatPart','careAnnouncement']);for(const[k,en]of Object.entries(entryMessages.en)){const id=entryMessages.id[k];assert.ok(id?.trim(),k);assert.deepEqual(params(id),params(en),k);if(en===id)assert.ok(neutral.has(k),k);}});
// Preserve the reviewed dictionaries by name. Replacing a complete panel with
// another one must fail even when the total number of dictionaries stays fixed.
const dictionarySizes = {
  'care-mission-panel.ts': [21],
  'elephant-care-info.ts': [25, 24],
  'elephant-care-panel.ts': [67],
  'elephant-catalog.ts': [33],
  'elephant-mission-panel.ts': [26],
  'elephant-onboarding-panel.ts': [22],
  'elephant-recovery-panel.ts': [18],
  'game-entry.ts': [15],
  'giraffe-copy.ts': [61, 19],
  'habitat-focus-panel.ts': [7],
  'hud-layout.ts': [24],
  'lion-copy.ts': [59, 4],
  'lion-panel.ts': [21],
  'mission-panel.ts': [19],
  'onboarding-panel.ts': [38],
  'park-editor.ts': [19],
  'park-panel.ts': [21],
  'priority-dock.ts': [26],
  'recovery-panel.ts': [18],
  'restart-panel.ts': [15],
  'speed-panel.ts': [7],
  'starter-dock.ts': [45],
  'thriving-mission-panel.ts': [20],
  'visitor-mission-panel.ts': [21],
  'visual-settings-panel.ts': [21],
  'zebra-access-panel.ts': [14],
  'zebra-behavior-copy.ts': [14],
  'zebra-care-panel.ts': [31, 13],
  'zebra-copy.ts': [11],
  'zebra-edit-copy.ts': [12],
  'zebra-grant-panel.ts': [12],
  'zebra-guide.ts': [2],
  'zebra-mission-panel.ts': [18],
  'zebra-recovery-panel.ts': [15],
  'zebra-welfare-copy.ts': [19],
  'zoo-ui-copy.ts': [38],
};
test('every paired game panel dictionary has matching keys and placeholder contracts',()=>{
  const dir=new URL('../src/game-entry/',import.meta.url);
  const seen={};
  for(const file of readdirSync(dir).filter(x=>x.endsWith('.ts')&&x!=='locale.ts')){
    const tree=ts.createSourceFile(file,readFileSync(new URL(file,dir),'utf8'),ts.ScriptTarget.Latest,true);
    const name=p=>p.name.getText(tree).replace(/^['"]|['"]$/g,'');
    function inspectPair(obj){
      const langs={};
      for(const p of obj.properties){
        if(!ts.isPropertyAssignment(p)||!['en','id'].includes(name(p))||!ts.isObjectLiteralExpression(p.initializer))continue;
        const entries=p.initializer.properties.filter(x=>ts.isPropertyAssignment(x)&&ts.isStringLiteralLike(x.initializer));
        langs[name(p)]=Object.fromEntries(entries.map(x=>[name(x),x.initializer.text]));
        assert.equal(Object.keys(langs[name(p)]).length,entries.length,file+' duplicated key');
      }
      if(!langs.en||!langs.id)return;
      const keys=Object.keys(langs.en);
      if(file==='visual-settings-panel.ts'){
        assert.equal(langs.id.volume,'Volume permainan');
        assert.equal(langs.en.volume,'Game volume');
      }
      (seen[file]??=[]).push(keys.length);
      assert.deepEqual(keys.sort(),Object.keys(langs.id).sort(),file);
      for(const k of keys){
        const label=file+':'+k;
        assert.ok(langs.en[k].trim()&&langs.id[k].trim(),label);
        assert.deepEqual(params(langs.en[k]),params(langs.id[k]),label);
        assert.doesNotMatch(langs.id[k].replace(/\{[^}]+\}/g,''),/\b(welfare|achievement|badge|streak|checkpoint|preview|refund|autosave)\b/i,label);
      }
    }
    function visit(node){
      if(ts.isObjectLiteralExpression(node))inspectPair(node);
      ts.forEachChild(node,visit);
    }
    visit(tree);
  }
  assert.deepEqual(seen,dictionarySizes,'Review additions or removals for each game panel');
});
test('localized numbers and exact one-decimal simulation-time displays never affect numeric inputs',()=>{assert.equal(formatNumber(1500,'en'),'1,500');assert.equal(formatNumber(1500,'id'),'1.500');assert.equal(formatNumber(5.5,'en',1,1),'5.5');assert.equal(formatNumber(5.5,'id',1,1),'5,5');assert.equal(formatNumber(-1234.25,'id'),'-1.234,25');assert.equal(formatNumber(NaN,'en'),'—');assert.equal(formatNumber(null,'id'),'—');assert.equal(formatNumber('macaw-1','id'),'macaw-1');});
test('latest explicit language choice survives old saved locale while browser fallback can use saved preference',()=>{assert.equal(chooseGameLocale('id',true,'en'),'id');assert.equal(chooseGameLocale('en',true,'id'),'en');assert.equal(chooseGameLocale('en',false,'id'),'id');assert.equal(chooseGameLocale('id',false,undefined),'id');});
test('entry accessibility hooks use translated keys and stale future-game copy is removed',()=>{const markup=readFileSync(new URL('../src/components/PlayEntry.astro',import.meta.url),'utf8');for(const m of markup.matchAll(/data-entry-aria="(\w+)"/g))assert.ok(m[1]in entryMessages.en,m[1]);assert.match(markup,/data-hud-restart[^>]+data-entry-aria="restartControls"/);for(const c of Object.values(entryMessages)){assert.doesNotMatch(c.previewCanvas,/not available yet|belum tersedia/);assert.doesNotMatch(c.previewCaption,/coming|menyusul/);}});
