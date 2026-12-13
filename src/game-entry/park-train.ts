import {newView} from '../game/park/rail-sightings.ts';
import {railDesigner} from './park-rail-design.ts';
import type {ParkUI} from './park-panel.ts';
import type {RailDraft,RailQuote} from '../game/park/rail-editor.ts';
import {alignment,circuit,forestLoop,stopNames,type Route} from '../game/park/railway.ts';
import {railLine,stopAt,nextStation,journey,SEATS,TARIFF,UPKEEP,INSPECTION,REPAIRS,liveries,themes} from '../game/park/train.ts';
import {departure} from '../game/park/transit-view.ts';
import type {VisitView} from '../game/park/guests.ts';

const messages={
    ok:['Tersimpan','Saved'],invalid:['Periksa pilihan atau nama.','Check your choice or name.'],
    storage:['Belum tersimpan. Coba lagi.','Not saved. Try again.'],
    paused:['Lanjutkan permainan.','Resume play.'],
    stale:['Peta berubah. Periksa kembali.','Park changed. Review your plan.'],
    level:['Perlu level 9 dan penghuni Savana.','Requires level 9 and Savanna residents.'],
    clearance:['Sisakan jalur rel dan peron di lahan milikmu. Mulai di B1.','Clear the tracks and platforms on your land. Start on B1.'],
    unowned:['Beli lahan B1 di sebelah kebun terlebih dulu.','Buy the neighbouring B1 lot first.'],
    road:['Hubungkan pintu setiap peron ke gerbang.','Connect every platform to the gate.'],
    access:['Sambungkan jalan pejalan kaki ke gerbang.','Connect paths to the gate.'],
    occupied:['Pindahkan benda atau buat jalan memutar.','Move a structure or build a detour.'],
    funds:['Jaga cadangan biaya perawatan.','Protect your care reserve.'],
    busy:['Tutup layanan lalu tunggu semua tamu turun dan meninggalkan peron.','Close service and wait for guests to leave the platforms.'],
    unchanged:['Sudah sesuai.','Already set.'],
    station:['Buka satu peron untuk naik.','Open a boarding platform.'],
    mechanic:['Perbaiki kereta sebelum berangkat.','Repair the train before departure.'],
    safari:['Tunggu satwa lain terlihat.','Wait for another animal.'],
    track:['Hubungkan titik dengan garis lurus.','Join points with straight sections.'],
    turn:['Belok 90° dengan panjang minimal lima petak.','Use 90° turns and at least five tiles per section.'],
    crossing:['Beri jarak antarrel. Hindari persilangan.','Leave clearance. Avoid crossings.'],
    grade:['Jembatan atau terowongan perlu 16 petak lurus.','A bridge or tunnel needs 16 straight tiles.'],
    range:['Pendekkan lintasan.','Shorten the track.'],
    platform:['Sediakan ruas datar lurus di semua stasiun.','Keep all platforms on straight level track.'],
    limit:['Buat jalan bertahap atau periksa batas objek.','Build paths in stages or check your lot limit.']
} as const;
const animalNames:Record<string,[string,string]>={
    'macaw-aviary':['Makaw','Macaw'],'elephant-grove':['Gajah','Elephant'],
    'lion-savanna':['Singa','Lion'],'giraffe-plains':['Jerapah','Giraffe'],'zebra-grasslands':['Zebra','Zebra']
};
const write=(node:HTMLElement,text:string)=>{if(node.textContent!==text)node.textContent=text};
function add<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K){
    const a=document.createElement(tag);parent.append(a);return a;
}
export function mountRail(host:HTMLElement,h:ParkUI,signal:AbortSignal){
    const panel=add(host,'details'),head=add(panel,'summary'),body=add(panel,'div');
    panel.dataset.parkTrain='';
    const guide=add(body,'p'),select=add(body,'select'),routes=Array.from({length:5},()=>add(select,'option'));
    select.dataset.trainRoute='';routes.forEach((r,i)=>r.value=String(i));
    const chart=add(body,'canvas');
    chart.width=416;chart.height=196;chart.setAttribute('role','img');
    const editor=railDesigner(body,signal,()=>route,r=>{
        chosen=true;route=r;select.value='4';message=last=stamp='';refresh();
    },()=>h.train()?.route??null);
    const quote=add(body,'p'),tools=add(body,'div'),response=add(body,'p');
    tools.className='park-tools';response.setAttribute('role','status');response.dataset.railResult='';
    const live=add(body,'section'),schedule=add(live,'strong'),passengers=add(live,'p');
    schedule.dataset.railSchedule='';passengers.dataset.railSeats='';
    const controls=add(live,'div'),platforms=add(live,'div');controls.className=platforms.className='park-tools';
    const mission=add(live,'p'),name=add(live,'input'),styles=add(live,'div');
    name.dataset.railName='';name.maxLength=21;styles.className='park-tools';
    const finances=add(live,'p'),service=add(live,'div');
    service.className='park-tools';
    const overlay=add(h.viewport,'div');overlay.dataset.railWindow='';overlay.hidden=true;
    const glass=add(overlay,'span');
    let lang:'en'|'id'='id',busy=false,inCab=false,visitors:VisitView|undefined;
    let message='',last='',suggestion:ReturnType<ParkUI['sightings']>[number]|undefined;
    let stamp='',route:Route=circuit(false),build:RailQuote,roads:RailQuote;
    const label=(a:string,b:string)=>lang==='id'?a:b;
    const translate=(key:string)=>(messages[key as keyof typeof messages]??messages.invalid)[Number(lang==='en')];
    function button(parent:HTMLElement,key:string,fn:()=>void){
        const b=add(parent,'button');b.type='button';
        b.disabled=key==='build'||key==='roads';b.dataset.railAction=key;
        b.addEventListener('click',e=>{if(e.detail<2)fn()},{signal});return b;
    }
    function camera(on:boolean){
        if(inCab===on)return;
        inCab=on;overlay.hidden=!on;
        h.ride(on);last='';refresh();
        if(on){h.viewport.scrollIntoView({block:'nearest'});exit.focus({preventScroll:true})}
    }
    async function run(d:RailDraft){
        if(busy||h.blocked())return;
        const plan=h.railQuote(d);
        if(!plan.quote){message=plan.reason??'invalid';refresh();return}
        if(d.rail==='remove')camera(false);
        busy=true;message='';refresh();
        try{
            message=await h.submit(plan.quote);
            if(message==='ok'&&d.rail==='name')name.value='';
        }finally{busy=false;last=stamp='';if(!signal.aborted)refresh()}
    }
    const connect=button(tools,'roads',()=>run({rail:'roads',route}));
    const buildTrack=button(tools,'build',()=>run({rail:'build',route}));
    const enter=button(controls,'ride',()=>camera(!inCab));
    const near=button(controls,'near',()=>{
        const t=h.train(),line=railLine(t??undefined);
        if(!t||!line)return;
        if(inCab)camera(false);
        const {x,z}=line.steps[t.step];h.frame({x:x-.5,z:z-.5});
    });
    const start=button(controls,'open',()=>run({rail:'open'}));
    const stop=button(controls,'close',()=>run({rail:'close'}));
    let mark:'spot'|'revisit'='spot';
    const observe=button(overlay,'spot',()=>{if(suggestion)void run({rail:mark,label:suggestion.habitat})});
    const exit=button(overlay,'exit',()=>{camera(false);enter.focus({preventScroll:true})});
    const boarding=stopNames.map((_,index)=>button(platforms,'platform-'+index,()=>run({rail:'platform',index})));
    const paint=button(styles,'paint',()=>run({rail:'paint'})),theme=button(styles,'theme',()=>run({rail:'theme'}));
    const rename=button(styles,'name',()=>run({rail:'name',label:name.value.trim().normalize('NFC')}));
    const overhaul=button(service,'repair',()=>run({rail:'repair'}));
    const emergency=button(service,'fault',()=>run({rail:'fault'}));
    const remove=button(service,'remove',()=>run({rail:'remove'}));
    function draw(){
        const pen=chart.getContext('2d'),a=alignment(route);
        if(!pen)return;
        pen.fillStyle='#e5efcf';pen.fillRect(0,0,chart.width,chart.height);
        const {steps,stops}=a.ok?a.line:{steps:route.nodes.map(v=>({x:v.x+.5,z:v.z+.5})),stops:[]};
        const x=Math.min(...steps.map(p=>p.x)),z=Math.min(...steps.map(p=>p.z));
        const w=Math.max(...steps.map(p=>p.x))-x,d=Math.max(...steps.map(p=>p.z))-z;
        const scale=Math.min((chart.width-62)/Math.max(w,1),(chart.height-46)/Math.max(d,1));
        const X=(u:number)=>(u-x-w/2)*scale+chart.width/2,Z=(v:number)=>(v-z-d/2)*scale+chart.height/2;
        pen.lineJoin='round';pen.beginPath();
        for(const p of steps)pen.lineTo(X(p.x),Z(p.z));
        pen.closePath();pen.lineWidth=9;pen.strokeStyle=a.ok?'#325849':'#a03f31';pen.stroke();
        pen.lineWidth=3;pen.setLineDash([6,5]);pen.strokeStyle='#ffefb4';pen.stroke();pen.setLineDash([]);
        route.nodes.forEach((node,i)=>{
            const p=route.nodes[(i+1)%route.nodes.length];
            if(a.ok&&node.span){
                pen.beginPath();pen.setLineDash(node.span===1?[]:[8,4]);
                pen.moveTo(X(.5+.66*node.x+.34*p.x),Z(.5+.66*node.z+.34*p.z));
                pen.lineTo(X(.5+.34*node.x+.66*p.x),Z(.5+.34*node.z+.66*p.z));
                pen.strokeStyle=node.span===1?'#2678bd':'#5e3a2e';pen.lineWidth=10;pen.stroke();pen.setLineDash([]);
            }
            if(select.value==='4'||!a.ok){
                pen.fillStyle='#42271b';pen.font='bold 16px system-ui';pen.textAlign='center';
                pen.fillText(String.fromCharCode(65+i),X(.5+node.x),Z(.5+node.z)+4);
            }
        });
        stops.forEach(({at},i)=>{
            const u=X(at.x+.5),v=Z(at.z+.5);
            pen.fillStyle='#ad462b';pen.beginPath();pen.arc(u,v,15,0,Math.PI*2);pen.fill();
            pen.fillStyle='white';pen.textAlign='center';pen.font='bold 20px system-ui';pen.fillText(String(i+1),u,v+7);
        });
    }
    let chosen=false;
    function refresh(){
        if(signal.aborted)return;
        const t=h.train(),id=lang==='id',i=Number(!id);
        const stationName=(j:number)=>stopNames[j][i];
        write(head,'Safari Train · '+(t?.route?t.name:label('Level 9','Level 9')));
        if(!panel.open)return;
        if(!chosen&&t?.route){
            chosen=true;route=t.route;
            const choice=[circuit(false),circuit(true),{...circuit(true),third:true},forestLoop()].findIndex(r=>JSON.stringify(r)===JSON.stringify(route));
            select.value=String(choice<0?4:choice);
        }
        const v=h.view(),blocked=busy||!!h.blocked();
        editor.refresh(lang);
        const key=[lang,v.operation,v.command,v.balance,v.reserve,select.value,t?.run,t?.fault,t?.wear,blocked].join('/');
        if(key!==stamp){
            stamp=key;
            write(guide,label('Rel menghubungkan 1 Gerbang dan 2 Savana di B1. Bangun akses, pasang kereta lalu buka keberangkatan.',
                'Link 1 Gate and 2 Savanna on B1. Build access, install the train, then start service.'));
            select.setAttribute('aria-label',label('Pilih lintasan','Choose a circuit'));
            write(routes[0],label('Lingkar pendek','Short circuit'));write(routes[1],label('Lingkar panjang','Long circuit'));
            write(routes[2],label('Rimba · Tiga stasiun · Lv 19','Forest · Three stations · Lv 19'));
            write(routes[3],label('B1 + C1 · Jembatan dan terowongan · Lv 23','B1 + C1 · Bridge and tunnel · Lv 23'));
            write(routes[4],label('Rancangan sendiri','Custom circuit'));
            chart.setAttribute('aria-label',label('Rencana rel dan nomor peron','Track plan and platform numbers'));
            build=h.railQuote({rail:'build',route});roads=h.railQuote({rail:'roads',route});
            const issue=build.reason==='road'?roads.reason??build.reason:build.reason;
            const cost=(n:number)=>(n<0?label('Refund ','Refund '):'')+Math.abs(n)+' ZC';
            const level=route.nodes.some(n=>n.span)?23:route.third?19:9;
            write(quote,issue==='level'&&level>9?label('Perlu level ','Requires level ')+level:
                issue?translate(issue):label('Siap dibangun.','Ready to build.'));
            write(connect,label('Akses ','Access ')+roads.roads+label(' petak · ',' tiles · ')+cost(roads.price));
            write(buildTrack,(t?.route?label('Ganti rel','Replace track'):label('Bangun kereta','Build railway'))+' · '+cost(build.price));
            connect.hidden=roads.reason==='unchanged'||!!t?.route&&roads.reason==='busy';
            connect.disabled=blocked||!roads.quote;buildTrack.disabled=blocked||!build.quote;
            draw();
        }
        write(response,busy?label('Menyimpan…','Saving…'):message?translate(message):'');
        live.hidden=!t?.route;
        if(!t?.route)return;
        const line=railLine(t);if(!line)return;
        const notes=inCab?h.sightings():[];
        const first=t.seen.length<3?notes.find(n=>!t.seen.includes(n.habitat)):undefined;
        const repeat=notes.find(n=>newView(t,n.habitat));
        const stops=t.trek?.visits.length??0;
        mark=first?'spot':'revisit';
        suggestion=first??repeat??notes[0];
        const actors=visitors?.actors??[],aboard=actors.filter(a=>a.phase==='aboard'&&a.trip?.mode==='train');
        const loads=actors.filter(a=>a.phase==='platform'&&a.trip?.mode==='train');
        const key2=[lang,t.step,t.left,t.run,t.name,t.theme,t.paint,t.seen.length,stops,mark,!!repeat,t.wear,t.fault,t.open,
            aboard.map(a=>a.serial),loads.map(a=>a.serial),blocked,suggestion?.habitat,t.paid,inCab].join('/');
        if(key2===last)return;
        last=key2;
        const sec=(ticks:number)=>(Math.ceil(ticks/10))+label(' dtk',' s');
        const here=stopAt(line,t.step),next=nextStation(line,t.step);
        const moving=t.run!=='closed';
        const info=t.run==='finish'?label('Turun aman · ','Safe stop · ')+stationName(next):
            t.fault?translate('mechanic'):!moving?label('Layanan tutup','Service closed'):
            here>=0?stationName(here)+label(' · berangkat ',' · leaves in ')+sec(t.left):
            label('Tiba di ','Arriving at ')+stationName(next)+' · '+sec(journey(line,t.step,next));
        write(schedule,info+label(' · Ruas ',' · Block ')+String.fromCharCode(65+line.steps[t.step].block));
        write(passengers,label('Kursi tersisa ','Seats left ')+(SEATS-aboard.length)+'/'+SEATS+' · '+TARIFF+' ZC'+
            (aboard.length?' · '+aboard.map(a=>'#'+a.serial+' → '+((a.trip?.seat??0)+1)).join('  '):''));
        write(start,label('Berangkat','Start service'));start.hidden=moving;
        write(stop,label('Tutup aman','Close safely'));stop.hidden=!moving;
        start.disabled=blocked||t.fault||!t.open.some(Boolean);stop.disabled=blocked||t.run!=='open';
        write(enter,inCab?label('Kembali ke peta','Back to map'):label('Kamera penumpang','Passenger view'));
        write(near,label('Lihat dekat','Zoom in'));
        write(exit,label('Keluar','Exit'));
        write(glass,t.name+' · '+info+' · '+t.seen.length+'/3 · '+stops+'/2');
        write(observe,suggestion?label('Catat ','Spot ')+(animalNames[suggestion.kind??'']?.[i]??label('satwa','wildlife')):'');
        observe.hidden=!first&&!repeat;
        observe.disabled=blocked;
        boarding.forEach((b,j)=>{
            b.hidden=j>=t.open.length;if(b.hidden)return;
            const n=loads.filter(v=>v.trip!.place===j).length;
            write(b,(j+1)+' '+stationName(j)+' · '+(t.open[j]?n+label(' antre',' waiting')+
                (t.run==='open'?' · '+sec(departure(line,t,j)):'')+label(' · Tutup',' · Close'):label('Buka peron','Open platform')));
            b.disabled=blocked;
        });
        const trek=label('Dua habitat dalam satu putaran','Two habitats in one circuit')+' · '+stops+'/2';
        write(mission,trek+' · '+(t.seen.length===3?label('3/3 · Mahkota emas terpasang!','3/3 · Gold crown fitted!'):
            label('Cari tiga spesies dari jendela. Tekan Catat saat satwa terlihat.','Find three species from your window. Tap Spot when one is visible.')+' '+t.seen.length+'/3'));
        name.placeholder=t.name;name.setAttribute('aria-label',label('Nama kereta','Train name'));
        paint.style.setProperty('--rail-colour',liveries[t.paint]);
        write(paint,label('Warna','Colour'));write(theme,themes[t.theme][i]);write(rename,label('Ganti nama','Rename'));
        write(finances,label('Penumpang ','Passengers ')+t.paid+' · '+label('Pendapatan ','Income ')+t.paid*TARIFF+' ZC · '+
            label('Biaya ','Costs ')+(t.starts*UPKEEP+t.repairs*REPAIRS)+' ZC · '+UPKEEP+label(' ZC per putaran · Servis ',' ZC per circuit · Service ')+t.wear+'/'+INSPECTION);
        write(overhaul,label('Servis','Service')+' · '+REPAIRS+' ZC');
        write(emergency,label('Henti darurat','Emergency stop'));
        write(remove,label('Bongkar','Remove')+' · +'+(h.view().free?0:line.cost)+' ZC');
        for(const b of [paint,theme,rename])b.disabled=blocked;
        overhaul.disabled=blocked||moving||!t.wear&&!t.fault;
        emergency.disabled=blocked||t.run!=='open';remove.disabled=blocked||moving;
    }
    select.addEventListener('change',()=>{
        chosen=true;
        const plans=[circuit(false),circuit(true),{...circuit(true),third:true},forestLoop()];
        route=plans[Number(select.value)]??structuredClone(route);
        message=last=stamp='';editor.reset(select.value==='4');refresh();
    },{signal});
    panel.addEventListener('toggle',()=>{if(!panel.open)camera(false);else{last=stamp='';refresh()}},{signal});
    document.addEventListener('keydown',ev=>{
        if(inCab&&ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();camera(false);enter.focus({preventScroll:true})}
    },{signal,capture:true});
    signal.addEventListener('abort',()=>overlay.remove(),{once:true});
    return {
        update(next:'id'|'en',v?:VisitView){
            lang=next;if(v)visitors=v;
            refresh();
        },
        leave:()=>camera(false),
        target:()=>suggestion
    };
}
