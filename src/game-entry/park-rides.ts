import {isRide,rides,SERVICE_INTERVAL,BOARDING_WINDOW,type RideKind} from '../game/park/rides.ts';
import {venue,returnDoor} from '../game/park/ride-layout.ts';
import {front,type Lot,type Kind} from '../game/park/catalog.ts';
import type {RideCommand} from '../game/park/ride-operations.ts';
import type {EditUI} from './park-editor.ts';

function append<K extends keyof HTMLElementTagNameMap>(p:HTMLElement,name:K){
    const node=document.createElement(name);p.append(node);return node;
}
function write(n:HTMLElement,s:string){if(n.textContent!==s)n.textContent=s}
export function ridePanel(host:HTMLElement,h:EditUI,signal:AbortSignal,send:(q:RideCommand)=>void,
    find:(k:RideKind)=>boolean){
    const card=append(host,'section'),name=append(card,'strong'),guide=append(card,'p'),location=append(card,'p');
    card.dataset.parkRide='';card.hidden=true;
    const tips=append(card,'p'),findSpot=append(card,'button');
    findSpot.type='button';findSpot.dataset.rideFind='';
    const detail=append(card,'div'),run=append(detail,'strong'),line=append(detail,'p'),ticket=append(detail,'p');
    const condition=append(detail,'p'),actions=append(detail,'div');actions.className='park-tools';
    const inspect=append(actions,'button'),fault=append(actions,'button'),fix=append(actions,'button');
    inspect.type=fault.type=fix.type='button';
    inspect.dataset.rideZoom='';fault.dataset.rideAction='fault';fix.dataset.rideAction='repair';
    run.dataset.rideState='';line.dataset.rideLine='';ticket.dataset.rideTicket='';
    let selected:Lot|undefined,next:Omit<RideCommand,'action'>|null=null,active:RideKind|null=null;
    let locale:'id'|'en'='id';
    const text=(a:string,b:string)=>locale==='id'?a:b;
    inspect.addEventListener('click',()=>{
        if(!selected||!venue(selected))return;
        const l=selected,r=rides[l.kind];
        h.frame({x:l.x+((l.turn%2?r.depth:r.width)-1)/2,z:l.z+((l.turn%2?r.width:r.depth)-1)/2},l);
    },{signal});
    fault.addEventListener('click',()=>{if(next)send({...next,action:'fault'})},{signal});
    fix.addEventListener('click',()=>{if(next)send({...next,action:'repair'})},{signal});
    findSpot.addEventListener('click',()=>{
        if(active&&!find(active))tips.textContent=text('Perpanjang jalan atau pilih bidang lain.','Extend the path or choose another plot.');
    },{signal});
    return function update(kind:Kind,lot:Lot|undefined,ghost:Lot|undefined,lang:'id'|'en',placing:boolean,busy:boolean){
        card.hidden=!isRide(kind);
        if(!isRide(kind))return;
        const changed=kind!==active||locale!==lang;
        locale=lang;active=kind;selected=lot;
        if(changed)tips.textContent='';
        const r=rides[kind],unit=lot?h.drive(lot.id):null;
        const sec=(n:number)=>String(n/10).replace('.',text(',','.'))+text(' dtk',' s');
        const price=(n:number)=>n+' ZC';
        write(name,r[lang]+' · Lv '+r.level);
        write(guide,r.seats+text(' orang',' riders')+' · '+sec(r.duration)+' · '+price(r.fare)+text(' per orang',' each')+
            text(' · Operasi ',' · Running cost ')+price(r.operating)+text(' per putaran',' per cycle'));
        const l=ghost??lot;
        const points=l&&venue(l)?[front(l),...(r.through?[returnDoor(l)]:[])].map(a=>'('+a.x+', '+a.z+')').join(' → '):'';
        write(location,text('Batas bising ','Noise buffer ')+r.noise+text(' petak',' tiles')+' · '+
            (r.through?text('Masuk dan keluar ','Entry and exit '):text('Akses ','Access '))+points);
        findSpot.hidden=!placing;findSpot.disabled=busy;
        write(findSpot,text('Cari tempat dekat jalan','Find a spot by a path'));
        detail.hidden=!unit;
        if(!unit){next=null;return}
        next={ride:unit.lot,command:unit.command,operation:unit.operation,cycle:unit.starts};
        const clearing=unit.fault||unit.closed;
        const state=unit.left?(clearing?text('Turun aman','Safe landing'):text('Berjalan','In motion'))+' · '+sec(unit.left):
            unit.returning?text('Menyiapkan lagi','Resetting')+' · '+sec(unit.returning):
            unit.fault?text('Perlu servis','Service due'):unit.closed?text('Tutup','Closed'):
            !unit.running?text('Dana operasi kurang','Low operating funds'):unit.line?
            text('Berangkat dalam ≤ ','Starts in ≤ ')+sec(BOARDING_WINDOW-unit.waiting):text('Siap','Ready');
        write(run,state);
        card.dataset.alert=String(unit.fault||!unit.running);
        write(line,text('Menuju ','Walking ')+unit.walk+text(' · Antre ',' · Waiting ')+unit.line+'/'+r.seats+
            text(' · Naik ',' · On board ')+unit.onboard.length+'/'+r.seats+
            (unit.onboard.length?' · '+unit.onboard.map(v=>'#'+v.id+' → '+(v.seat+1)).join('  '):''));
        write(ticket,unit.paid+text(' tiket',' tickets')+' · '+text('Masuk ','Income ')+price(unit.earnings)+
            ' · '+text('Keluar ','Costs ')+price(unit.spent));
        write(condition,(unit.active?text('Teknisi bertugas','Technician assigned'):text('Servis manual','Manual service'))+
            ' · '+unit.wear+'/'+SERVICE_INTERVAL+text(' putaran',' cycles'));
        write(inspect,text('Lihat dekat','Zoom in'));
        write(fault,text('Henti aman','Safety stop'));
        write(fix,text('Servis','Service')+' · '+price(r.service));
        inspect.disabled=busy;
        fault.disabled=busy||!!h.blocked()||!unit.left||unit.fault;
        fix.disabled=busy||!!h.blocked()||!!unit.left||!!unit.returning||!unit.wear;
    };
}
