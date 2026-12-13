import {animals,byKind,type ResidentKind} from './regions.ts';
import type {SpeciesId} from '../core/species.ts';

export const stages=['baby','young','juvenile','adult','senior'] as const;
export type Stage=typeof stages[number];
export type Sex='female'|'male';
export const stageLabels={
    baby:['Bayi','Baby'],young:['Anak','Young'],juvenile:['Remaja','Juvenile'],
    adult:['Dewasa','Adult'],senior:['Lanjut usia','Senior']
} as const;
export interface Life {
    arrival:number;young:number;juvenile:number;adult:number;senior:number;
    hatch:boolean;room:number;space:number;first:string;second:string;partner:string;
}
/** Fictional play-clock timing and floor units. These are not estimates
 * of biological age or a real husbandry schedule. */
export function cycle(seconds:number,pace:number,space:number,hatch:boolean,first:string,second:string,partner:string):Life{
    return {arrival:seconds*10,young:30*pace,juvenile:90*pace,adult:180*pace,senior:1200*pace,
        hatch,room:space===3?1:2,space,first,second,partner};
}
export const life:Record<SpeciesId,Life>={
    'ara-ararauna':cycle(35,6,1,true,'Nila','Baja','Rio'),
    'elephas-maximus':cycle(90,18,3,false,'Kirana','Bayu','Bima'),
    'panthera-leo':cycle(54,10,2,false,'Surya','Aluna','Jati'),
    'giraffa-sp':cycle(76,15,3,false,'Luna','Seno','Wira'),
    'equus-quagga':cycle(60,9,2,false,'Awan','Kila','Pandu')
};
export const cycles:Record<ResidentKind,Life>={...life,...byKind(k=>{
    const g=animals[k].growth;
    return cycle(g.seconds,g.pace,g.space,g.hatch,g.first,g.second,g.partner);
})};
export interface Birth {
    command:number;operation:number;lot:number;
    mother:string;father:string;
    conceived:number;born:number|null;
}
export type Family=Birth[];
export const subjectId=(b:Birth)=>'young-'+b.operation;
export const partnerId=(species:ResidentKind)=>'partner-'+species;
export const age=(kind:ResidentKind,ticks:number):Stage=>{
    const l=cycles[kind];
    return ticks>=l.senior?'senior':ticks>=l.adult?'adult':ticks>=l.juvenile?'juvenile':ticks>=l.young?'young':'baby';
};
export function sizeAt(kind:ResidentKind,ticks:number){
    const l=cycles[kind];
    return ticks<l.young ? .4+.13*ticks/l.young:
        ticks<l.juvenile ? .53+.18*(ticks-l.young)/(l.juvenile-l.young):
        ticks<l.adult ? .71+.29*(ticks-l.juvenile)/(l.adult-l.juvenile):1;
}
/** Reject direct lineage, siblings and any shared recorded ancestor.
 * Iterative traversal is bounded even if a rejected input has a cycle. */
export function relatives(a:string,b:string,records:Family){
    const byChild=new Map(records.map(r=>[subjectId(r),r]));
    function ancestry(id:string){
        const seen=new Set([id]);
        for(const key of seen){
            const r=byChild.get(key);
            if(r){seen.add(r.mother);seen.add(r.father)}
        }
        return seen;
    }
    const left=ancestry(a);
    for(const id of ancestry(b))if(left.has(id))return true;
    return false;
}
