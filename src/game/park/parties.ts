import {HANDOFF_TICK,response} from './menu.ts';
import {amenities,condition,type Amenity,type Vitals} from './amenities.ts';
import type {ParkGuest} from './guests.ts';
import type {RuntimeState} from '../core/state.ts';

const taste=(id:string,en:string,budget:number,favourite:Amenity,base:number,colour:string)=>({id,en,budget,favourite,base,colour});
/** Remaining spending money after entry. The ticket always goes through
 * the gate ledger, never through the optional shopping balance. */
export const profiles={
    photographer:taste('Fotografer','Photographer',24,'deck',46,'#d78d3b'),
    student:taste('Pelajar','Student',9,'info',54,'#5888c2'),
    family:taste('Keluarga','Family',28,'picnic',43,'#42a396'),
    child:taste('Anak','Child',8,'plaza',37,'#ee7467'),
    traveler:taste('Wisatawan','Tourist',35,'tower',49,'#9863b3'),
    naturalist:taste('Pencinta satwa','Wildlife fan',17,'lounge',63,'#79a547')
};
export type Role=keyof typeof profiles;
export const types=Object.keys(profiles) as Role[];
type Identity={serial:number;party:number};
export const profileFor=(serial:number)=>types[(serial-1)%types.length];
export function roleOf(v:Identity){
    const type=profileFor(v.serial);
    // A missing companion (e.g. a legacy arrival or a re-opened gate)
    // becomes a solo student. No child is simulated without a guardian.
    return type==='child'&&!v.party?'student':type;
}
export function guardian(s:RuntimeState,serial:number){
    if(profileFor(serial)==='child')return s.park?.flow?.guests.find(g=>g.serial===serial-1&&!g.party&&g.phase!=='home');
}
export function joinParty(s:RuntimeState,serial:number){
    const parent=guardian(s,serial),party=parent?.serial??0;
    if(parent)parent.party=party;
    const role=roleOf({serial,party}),profile=profiles[role];
    const needs=condition(profile.base);
    if(role==='child')needs.fun=20;
    if(role==='student')needs.satiety=31;
    if(role==='traveler')needs.hydration=28;
    if(role==='naturalist')needs.energy=35;
    if(role==='family')needs.comfort=25;
    return {party,needs,wallet:profile.budget};
}
export function validParty(v:ParkGuest,guests:ParkGuest[]){
    const role=roleOf(v);
    if(!Number.isSafeInteger(v.wallet)||v.wallet<0||v.wallet!==profiles[role].budget-(v.order?.number?v.order.price:0)-(v.trip?.price??0))return false;
    if(v.party===0)return v.phase!=='meet';
    if(!Number.isSafeInteger(v.party)||v.party<1)return false;
    const adult=role==='family';
    if(!adult&&role!=='child'||v.serial!==v.party+(adult?0:1))return false;
    return guests.some(g=>g?.serial===v.party+(adult?1:0)&&g.party===v.party&&
        (g.phase!=='meet'||v.phase!=='meet'));
}
export function needsTick(v:ParkGuest,tick:number){
    if(!v.next||v.phase==='home')return;
    const elapsed=tick-v.paid,n=v.needs;
    if(elapsed%17===0)n.hydration=Math.max(0,n.hydration-1);
    if(elapsed%27===0)n.satiety=Math.max(0,n.satiety-1);
    if(elapsed%39===0)n.energy=Math.max(0,n.energy-1);
    if(elapsed%60===0)n.comfort=Math.max(0,n.comfort-1);
    if(elapsed%90===0)n.fun=Math.max(0,n.fun-1);
    if(elapsed%120===0)n.joy=Math.max(0,n.joy-1);
}
export function appeal(needs:Vitals,role:Role|undefined,k:Amenity){
    const urgency=Math.max(0,35-needs[amenities[k].need]);
    return urgency+(role&&profiles[role].favourite===k?16:0);
}
export const thoughts={
    approaching:['Aku ingin melihat satwa.','I want to see the animals.'],
    watching:['Aku mengamati habitat ini.','I’m watching this habitat.'],
    waiting:['Aku menunggu jalan kosong.','Waiting for a clear path.'],
    favourite:['Ini tempat favoritku.','This is my favourite spot.'],
    queue:['Sebentar lagi giliranku.','Nearly my turn.'],
    family:['Aku menunggu keluargaku di pintu keluar.','Waiting for my family at the exit.'],
    refreshed:['Sudah lebih nyaman. Saatnya pulang.','Feeling better. Time to head home.'],
    noService:['Aku selesai melihat satwa.','I finished watching the animals.'],
    satisfied:['Kebutuhanku sudah terpenuhi.','I already have what I need.'],
    full:['Antrean penuh. Aku pulang dulu.','The queue is full. I’m heading home.'],
    closed:['Sudah tutup. Aku kembali ke gerbang.','Closed now. Heading back to the gate.'],
    expired:['Sudah waktunya pulang.','Time to head home.'],
    lost:['Akses berubah. Aku kembali ke gerbang.','Access changed. Going back to the gate.']
} as const;
export type Thought=keyof typeof thoughts;
export type Reason='refreshed'|'noService'|'satisfied'|'full'|'closed'|'expired'|'lost';
export const homeReasons:Reason[]=['refreshed','noService','satisfied','full','closed','expired','lost'];
export function thought(v:ParkGuest,k: Amenity|undefined):[string,string]|readonly [string,string]{
    if(v.phase==='meet')return thoughts.family;
    if(v.trip&&v.trip.mode!=='train'){
        if(v.phase==='transfer')return ['Aku mau coba wahana!','Off to try a ride!'];
        if(v.phase==='platform')return ['Aku menunggu giliran.','Waiting for my turn.'];
        if(v.phase==='aboard')return ['Seru sekali!','What a ride!'];
    }
    if(v.phase==='transfer')return ['Aku menuju stasiun.','Heading to the station.'];
    if(v.phase==='platform')return ['Aku menunggu kereta.','Waiting for the train.'];
    if(v.phase==='aboard')return ['Lihat savana dari kereta!','Look at the savanna from the train!'];
    if(v.phase==='alight')return ['Sudah sampai.','Here we are.'];
    if(v.order?.number&&(v.phase==='home'||v.elapsed>=HANDOFF_TICK))return response[v.order.shop];
    if(v.reason)return thoughts[v.reason];
    if(v.phase==='line')return thoughts.queue;
    if(v.wait)return thoughts.waiting;
    if(v.phase==='watch')return thoughts.watching;
    if(v.order){
        if(v.phase==='walk')return ['Aku mau mampir ke kios.','I’m heading to the stand.'];
        if(v.order.number)return ['Sudah kubayar.','All paid up.'];
        return ['Aku sedang memesan.','Placing my order.'];
    }
    if(!k)return thoughts.approaching;
    if(v.phase==='walk'&&profiles[roleOf(v)].favourite===k)return thoughts.favourite;
    const spec=amenities[k];
    return [spec.id,spec.en];
}
