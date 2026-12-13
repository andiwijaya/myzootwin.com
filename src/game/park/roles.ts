import {CAPACITY,costs,resources} from './wildlife.ts';
import {REPAIRS} from './train.ts';
import {rides,isRide} from './rides.ts';
import type {Point,RuntimeState} from '../core/state.ts';
import type {ParkState} from '../core/park-state.ts';
import type {ZooSaveV5} from '../core/zebra-state.ts';
import {isShop,PACK,termsFor} from './menu.ts';
import {safe,shape} from './catalog.ts';
import {funds} from './accounts.ts';
import {landReserve,parcelAt} from './land.ts';
import {careerLevel} from './progress.ts';

function job(id:string,en:string,task:string,action:string,level:number,wage:number,interval:number,tint:string,training=level){
    return {id,en,task,action,level,wage,interval,tint,training,tuition:wage*12};
}
// Dispatch welfare and equipment before optional services even if hired last.
export const jobs={
    keeper:job('Penjaga satwa','Keeper','Isi pakan dan air','Refill food and water',5,1,20,'#3a9057'),
    vet:job('Dokter hewan','Vet','Pulihkan energi satwa lelah','Help tired animals recover energy',6,3,180,'#30a5a5'),
    mechanic:job('Teknisi','Technician','Servis kereta, wahana, kolam dan pengayaan','Service trains, rides, pools and enrichment',8,2,60,'#4559b0',24),
    manager:job('Manajer','Manager','Tangani sisa antrean perawatan dan toko','Cover outstanding care and supply requests',10,3,70,'#984781'),
    cleaner:job('Petugas kebersihan','Cleaner','Bersihkan jalan di sekitar tamu','Clean paths near visitors',5,1,80,'#1f94bf'),
    gardener:job('Tukang kebun','Gardener','Rawat tanaman dekat tamu','Tend greenery near guests',5,1,70,'#91a829'),
    guide:job('Pemandu','Guide','Temani tamu mengamati satwa','Help guests spot wildlife',7,1,30,'#dc6332',24),
    vendor:job('Penjual','Vendor','Pasok kios dengan restok manual','Supply stalls set to manual restocking',5,1,50,'#ca465a')
} as const;
export type Profession=keyof typeof jobs;
export const professions=Object.keys(jobs) as Profession[];
export const isProfession=(k:unknown):k is Profession=>typeof k==='string'&&Object.hasOwn(jobs,k);
export const zoneOK=(p:ParkState,area:number)=>area===-1||p.parcels.includes(area);
export const MINUTE=600;
export const belowQuarter=(stock:number,capacity:number)=>stock>=0&&capacity>0&&stock*4<capacity;
export const shift=(tick:number)=>Math.floor(tick/MINUTE);
export interface Service extends Point {
    tick:number;post:number;amount:number;benefit:number;subject:string;
}
export interface Worker {
    role:Profession;active:boolean;zone:number;trained:boolean;since:number;
    servicing?:number;count:number;gain:number;refills:number;goods:number;last:Service|null;
}
export interface Roster {
    cap:number;reserve:number;period:number;outlay:number;team:Worker[];
}
export const roster=():Roster=>({cap:90,reserve:30,period:0,outlay:0,team:[]});
export const spent=(r:Roster,tick:number)=>shift(tick)===r.period?r.outlay:0;
export const budgetFloor=(s:RuntimeState,r:Roster)=>landReserve(s)+r.reserve;
export function budget(s:RuntimeState,r:Roster,amount:number){
    if(spent(r,s.tick)+amount>r.cap)return 'limit';
    if(s.currency-amount<budgetFloor(s,r))return 'funds';
    return null;
}
export function recordCost(r:Roster,tick:number,amount:number){
    r.outlay=spent(r,tick)+amount;
    r.period=shift(tick);
}
export function interval(row:Worker){
    return jobs[row.role].interval/(row.trained?2:1);
}
export const nextTurn=(row:Worker)=>Math.max(row.since,row.last?.tick??0)+interval(row);
export const worker=(r:Roster,k:Profession)=>r.team.find(w=>w.role===k);
export const access=(s:RuntimeState,k:Profession)=>careerLevel(s)>=jobs[k].level;
export const paymentCode=(k:Profession)=>professions.indexOf(k)+1;
export const totalPay=(r:Roster)=>r.team.reduce((n,w)=>n+w.count*jobs[w.role].wage,0);
export const totalTuition=(r:Roster)=>r.team.reduce((n,w)=>n+(w.trained?jobs[w.role].tuition:0),0);

function validActivity(s:ZooSaveV5,p:ParkState,w:Worker){
    const a=w.last,book=p.accounts;
    if(!w.count)return a===null&&!w.gain&&!w.refills&&!w.goods;
    if(!a||!book||!shape(a,'amount,benefit,post,subject,tick,x,z')||!safe(a.tick,1,s.tick)||!safe(a.post,1,book.serial)||
        !safe(a.x,-72,23)||!safe(a.z,-78,25)||!p.parcels.includes(parcelAt(a))||
        !safe(a.amount,jobs[w.role].wage,999)||!safe(a.benefit,1,100)||a.benefit>w.gain||
        typeof a.subject!=='string'||!/^[-a-zA-Z0-9]{1,80}$/.test(a.subject))return false;
    const charge=a.amount-jobs[w.role].wage;
    if(w.role==='vendor'||w.role==='manager'&&isShop(a.subject)){
        if(!isShop(a.subject)||charge!==PACK*termsFor[a.subject].cost||a.benefit!==PACK||
            !p.market?.chains.some(c=>c.shop===a.subject))return false;
    }else if(w.role==='mechanic'&&(a.subject==='rail-repair'||a.subject.startsWith('ride-'))){
        const key=a.subject.slice(5);
        if(a.benefit!==1||!w.servicing||charge>w.servicing)return false;
        if(a.subject==='rail-repair'){
            if(charge!==REPAIRS||!p.train?.repairs)return false;
        }else if(!isRide(key)||charge!==rides[key].service)return false;
        const receipt=s.ledger.find(e=>e.id==='park-flow-'+(a.post-1));
        if(receipt&&(receipt.amount!==-charge||receipt.tick!==a.tick||
            !receipt.relatedId?.startsWith(a.subject==='rail-repair'?'park-railcost-':'park-ridecost-')))return false;
    }else if(a.subject.startsWith('zone-')){
        if((w.role!=='keeper'&&w.role!=='manager')||charge>w.refills||
            !p.wildlife?.some(r=>r.arrived<a.tick&&resources.some(key=>a.subject==='zone-'+key+'-'+r.kind&&
                charge===costs[key]&&a.benefit>=CAPACITY-1&&a.benefit<=CAPACITY&&r[key].staff>=a.benefit)))return false;
    }else if(w.role==='keeper'||w.role==='mechanic'||w.role==='manager'){
        if(!/^(feeder|water|elephant|lion|giraffe|zebra)-/.test(a.subject)||charge<=0||charge>w.refills)return false;
    }else if(w.role==='vet'){
        if(charge||![12,20].includes(a.benefit)||!s.animals.some(v=>v.id===a.subject))return false;
    }else if(charge||![12,18].includes(a.benefit)||!/^arrival-[1-9][0-9]*$/.test(a.subject)||
        !safe(Number(a.subject.slice(8)),1,s.visitorFlow.nextSerial-1))return false;
    const last=s.ledger.find(e=>e.id==='park-flow-'+a.post);
    if(last)return last.tick===a.tick&&last.amount===-jobs[w.role].wage&&last.relatedId==='park-wages-'+paymentCode(w.role);
    return a.tick<=s.economy.checkpoint.lastTick&&a.post<=book.serial-s.ledger.filter(e=>e.id.startsWith('park-flow-')).length;
}
export function validRoster(s:ZooSaveV5,p:ParkState){
    const r=p.staff,b=funds(p);
    if(!r)return !Object.hasOwn(p,'staff')&&!b.wages&&!b.training&&!b.refills;
    if(!shape(r,'cap,outlay,period,reserve,team')||!safe(r.cap,0,9999)||!safe(r.reserve,0,9999)||
        !safe(r.period,0,shift(s.tick))||!safe(r.outlay,0,9999)||!Array.isArray(r.team)||r.team.length>professions.length||
        careerLevel(s)<5)return false;
    const seen=new Set<Profession>();
    let refills=0,goods=0,servicing=0;
    for(const w of r.team){
        if(!w||!shape(w,'active,count,gain,goods,last,refills,role,'+(w.servicing!==undefined?'servicing,':'')+'since,trained,zone')||
            w.servicing!==undefined&&(w.role!=='mechanic'||!safe(w.servicing,1,10*w.count))||
            !isProfession(w.role)||seen.has(w.role)||!access(s,w.role)||!zoneOK(p,w.zone)||
            typeof w.active!=='boolean'||typeof w.trained!=='boolean'||w.trained&&careerLevel(s)<jobs[w.role].training||
            !safe(w.since,0,s.tick)||!safe(w.count,0,s.tick)||!safe(w.gain,w.count,w.count*100)||
            !safe(w.refills,0,w.count*999)||!safe(w.goods,0,w.count*999)||!validActivity(s,p,w))return false;
        if(w.refills&&!['keeper','manager','mechanic'].includes(w.role)||w.goods&&!['manager','vendor'].includes(w.role))return false;
        seen.add(w.role);refills+=w.refills;goods+=w.goods;servicing+=w.servicing??0;
    }
    if(totalPay(r)!==b.wages||totalTuition(r)!==b.training||refills!==b.refills||goods>b.inventory||
        servicing>b.railcost+b.ridecost||r.outlay>b.wages+b.training+refills+goods+servicing)return false;
    const counts=new Map<Profession,number>(),trained=new Set<Profession>();
    for(const e of s.ledger){
        const match=/^park-(wages|training|refills)-([0-9]+)$/.exec(e.relatedId??'');
        if(!match)continue;
        const k=professions[Number(match[2])-1],row=worker(r,k);
        if(!row)return false;
        if(match[1]==='training'){
            if(!row.trained||trained.has(k)||e.amount!==-jobs[k].tuition)return false;
            trained.add(k);
        }else if(match[1]==='wages'){
            const n=(counts.get(k)??0)+1;
            if(n>row.count||!row.last||e.tick>row.last.tick||e.amount!==-jobs[k].wage)return false;
            counts.set(k,n);
        }else if(row.refills< -e.amount)return false;
    }
    return true;
}
