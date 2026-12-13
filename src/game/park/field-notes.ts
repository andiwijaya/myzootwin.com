import {mealPose} from './zone-route.ts';
import {byKind,animals,gestures,type Gesture,type ResidentKind} from './regions.ts';
import type {ZooAnimal} from '../core/species.ts';

export type Wording=readonly [id:string,en:string];
export type Activity=ZooAnimal['currentBehavior']|Gesture;
export const actionText:Record<Activity,Wording>={
    ...gestures,
    idle:['mengamati sekitar','looking around'],wander:['menjelajah','exploring'],
    'seek-food':['mencari makan','seeking food'],eat:['makan','eating'],
    'seek-water':['mendekati air','approaching water'],drink:['minum','drinking'],
    'seek-shade':['mencari tempat teduh','finding shade'],rest:['beristirahat','resting'],
    'seek-rest':['mencari tempat istirahat','settling down'],perch:['bertengger','perching'],
    'seek-log':['menghampiri batang kayu','approaching a log'],enrich:['bermain','playing'],
    'seek-enrichment':['mencari mainan','looking for a toy'],
    'seek-bath':['ke kolam','heading to the pool'],bathe:['mandi','bathing'],spray:['menyemprot air','spraying water'],
    'approach-companion':['mendekati teman','approaching a friend'],
    'trunk-touch':['menyapa dengan belalai','touching trunks'],
    'seek-kopje':['menuju bukit batu','heading to the rocks'],'climb-ramp':['mendaki','climbing'],
    lookout:['mengawasi dari bukit','keeping watch'],roar:['mengaum','roaring'],descend:['turun dari bukit','climbing down'],
    'seek-scent':['melacak aroma','tracking a scent'],sniff:['mengendus','sniffing'],
    scratch:['menggaruk batang','scratching a log'],nuzzle:['mengusap pipi teman','nuzzling'],
    'seek-browse':['menggapai daun','reaching for leaves'],browse:['memetik daun','browsing'],
    ruminate:['memamah biak','chewing cud'],social:['berkumpul','socialising'],
    'seek-graze':['mencari rumput','seeking grass'],graze:['merumput','grazing'],
    'follow-herd':['mengikuti kawanan','following the herd'],trot:['berlari kecil','trotting'],
    groom:['merawat bulu teman','grooming a friend']
};

const basics:Activity[]=['idle','wander','drink','seek-water','rest'];
const meals:Activity[]=['seek-food','eat'];
const company:Activity[]=['seek-shade','approach-companion'];
const games:Activity[]=['seek-enrichment','enrich'];
export const fieldGuide:Record<ResidentKind,{kind:Wording;actions:Activity[]}>={
    ...byKind(k=>{
        const a=animals[k],actions:Activity[]=['idle','wander','rest',a.gesture,mealPose(k)];
        if(a.zone==='ocean')actions.push('checkWater','swim');else actions.push('drink');
        if(a.zone==='petting')actions.push('greet');
        if(k==='paradise')actions.push('display');
        return {kind:a.kind,actions};
    }),
    'ara-ararauna':{kind:['Makaw','Macaw'],actions:[...basics,...meals,'seek-rest','perch','enrich']},
    'elephas-maximus':{kind:['Gajah','Elephant'],actions:[...basics,...meals,...company,'seek-bath','bathe','spray','seek-log','enrich','trunk-touch']},
    'panthera-leo':{kind:['Singa','Lion'],actions:[...basics,...meals,...company,'seek-kopje','climb-ramp','lookout','roar','descend','seek-scent','sniff','seek-log','scratch','nuzzle']},
    'giraffa-sp':{kind:['Jerapah','Giraffe'],actions:[...basics,...company,...games,'seek-browse','browse','ruminate','social']},
    'equus-quagga':{kind:['Zebra','Zebra'],actions:[...basics,...company,...games,'seek-graze','graze','follow-herd','trot','groom']}
};

const personalities:Record<string,[string,Activity,string,string]>={
    'macaw-1':['Biru','perch','Pengamat dari dahan tinggi','Treetop lookout'],
    'macaw-2':['Kuning','enrich','Penasaran dengan mainan','Curious about toys'],
    'elephant-ayu':['Ayu','bathe','Betah berendam','Loves a long soak'],
    'elephant-nara':['Nara','trunk-touch','Ramah pada kawanan','Welcomes company'],
    'lion-raka':['Raka','roar','Vokal dari bukit batu','Calls from the rocks'],
    'lion-sena':['Sena','sniff','Pelacak jejak','Scent tracker'],
    'lion-tala':['Tala','lookout','Pengamat cakrawala','Scans the horizon'],
    'giraffe-dira':['Dira','browse','Penggemar pucuk muda','Loves fresh shoots'],
    'giraffe-sora':['Sora','social','Senang bersama teman','Seeks company'],
    'giraffe-lila':['Lila','ruminate','Santai selepas makan','Unwinds after meals'],
    'zebra-zaki':['Zaki','trot','Pelari padang rumput','Grassland runner'],
    'zebra-zuri':['Zuri','groom','Perhatian pada teman','Cares for companions'],
    'zebra-mira':['Mira','graze','Penikmat rumput segar','Fresh grass fan'],
    'zebra-kira':['Kira','enrich','Suka tantangan','Puzzle fan']
};

export function profile(a:ZooAnimal){
    const known=Object.hasOwn(personalities,a.id)?personalities[a.id]:null;
    const kind=fieldGuide[a.speciesId];
    if(known&&kind.actions.includes(known[1])){
        const [name,favourite,id,en]=known;
        return {name,favourite,trait:[id,en] as Wording,kind:kind.kind};
    }
    return {name:'name' in a?a.name:a.id,favourite:'wander' as const,
        trait:['Penjelajah','Explorer'] as Wording,kind:kind.kind};
}

export function careName(animal:{name:string}){
    return 'nickname'in animal&&typeof animal.nickname==='string'?
        animal.nickname+' ('+animal.name+')':animal.name;
}
