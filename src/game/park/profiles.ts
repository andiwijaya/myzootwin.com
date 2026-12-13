import type {RuntimeState} from '../core/state.ts';
import type {SpeciesId} from '../core/species.ts';
import {profile,fieldGuide,type Wording,type Activity} from './field-notes.ts';
import {subjectId,life,partnerId,type Sex,type Stage} from './life.ts';
import {lineage,stage} from './family.ts';
import {route} from './nursery-path.ts';
export interface Portrait {
    id:string;species:SpeciesId;name:string;home:string|null;kind:Wording;trait:Wording;
    favourite:Activity;action:Activity;welfare:number;born:number|null;sex:Sex;
    mother:string|null;father:string|null;stage:Stage;
}

export function profiles(s:RuntimeState):Portrait[]{
    const rows:Portrait[]=s.animals.map(a=>({id:a.id,species:a.speciesId,home:a.habitatId,
        ...profile(a),action:a.currentBehavior,welfare:Math.round(a.welfare),born:null,stage:'adult',
        sex:'sex'in a?a.sex:a.id==='macaw-1'?'female':'male',mother:null,father:null}));
    const family=s.park?.family;
    if(!family?.length)return rows;
    const members=lineage(s),used=new Map<number,number>();
    const resolve=(id:string,species:SpeciesId)=>s.park?.names?.find(n=>n.id===id)?.label??
        (id===partnerId(species)?life[species].partner:members.find(r=>r.id===id)!.name);
    for(const r of family){
        const lane=used.get(r.lot)??0;
        used.set(r.lot,lane+1);
        if(r.born===null)continue;
        const a=members.find(a=>a.id===subjectId(r))!;
        const {action}=route(a.species,s.tick-r.born,lane);
        const lively=a.sex==='female';
        const favourite=lively?'wander':'rest';
        const trait:Wording=lively?['Suka berkeliling','Likes roaming']:['Penyuka keteduhan','Enjoys the shade'];
        rows.push({...a,action,kind:fieldGuide[a.species].kind,stage:stage(a,s.tick),favourite,trait,
            mother:resolve(r.mother,a.species),father:resolve(r.father,a.species)});
    }
    return rows;
}
