import {paintRound} from './park-modes.ts';
import {REVIEW_INTERVAL,STEP,TOP,type CareerView} from '../game/park/progress.ts';
import {collections} from '../game/park/collections.ts';

type Language='id'|'en';
const route=[
    ['Aviari makaw dan perawatan','Macaw aviary and care'],
    ['Lahan, bangku dan dekorasi','Land, benches and gardens'],
    ['Warung Buah Tropis','Tropical Fruit Cart'],
    ['Gajah dan kios es krim','Elephants and ice cream'],
    ['Penjaga satwa dan gerai burger','Keepers and burgers'],
    ['Singa dan kedai kopi','Lions and coffee'],
    ['Taman bermain dan suvenir','Playground and souvenirs'],
    ['Jerapah dan ayunan','Giraffes and swings'],
    ['Safari Train','Safari Train'],
    ['Zebra dan komidi putar','Zebras and carousel'],
    ['Hutan hujan Indonesia','Indonesian Rainforest'],
    ['Satwa Sumatra dan kereta mini','Sumatra Wildlife and mini railway'],
    ['Surga Burung Papua','Papua Bird Paradise'],
    ['Kebun interaksi dan mobil senggol','Petting Zoo and bumper cars'],
    ['Pulau Komodo dan Dunia Laut','Komodo Island and Ocean World'],
    ['Safari Afrika','African Safari'],
    ['Pedalaman Australia','Australian Outback'],
    ['Dunia Kutub','Polar World'],
    ['Stasiun Rimba','Forest station'],
    ['Bianglala dan taman air','Ferris wheel and water park'],
    ['Pujasera Nusantara','Island Food Court'],
    ['Jalur petualangan dan rumah pohon','Adventure trail and tree house'],
    ['Jembatan dan terowongan kereta','Rail bridges and tunnels'],
    ['Pelatihan pemandu dan teknisi','Guide and technician training'],
    ['Kereta gantung','Cable car'],
    ['Flying fox dan taman percikan','Zip line and splash pad'],
    ['Roller coaster mini','Mini roller coaster'],
    ['Kontrak foto lintas zona','Cross-zone photo contract'],
    ['Lampu malam','Night lighting'],
    ['Safari malam','Night Safari']
] as const;
const title=(level:number,lang:Language)=>{
    const item=Object.values(collections).find(d=>d.level===level);
    return route[level-1][lang==='id'?0:1]+(item?' · '+item[lang]:'');
};
export function careerText(v:CareerView,lang:Language){
    const id=lang==='id',n=v.level;
    const places=id?['Makaw','Gajah','Singa','Jerapah','Zebra']:['Macaws','Elephants','Lions','Giraffes','Zebras'];
    const targets=['Q01','Q03','Q04','EH01','EH04','LQ01','LQ04','GQ01','GQ04'];
    const task=n<10?(id?'Klaim ':'Claim ')+targets[n-1]+(v.current&&v.current!==targets[n-1]?
        (id?' · Mulai dari ':' · Start with ')+v.current:''):
        n===TOP?(id?'Semua level tercapai':'All levels reached'):
        (id?'Sambut tamu. Tiap pengamatan memberi 1 XP, ditambah 1 XP jika tamu puas.':'Welcome guests. Each viewing earns 1 XP and a positive review adds 1 XP.')+
        (v.credit<60?(id?' Lengkapi poin awal kunjungan dulu. ':' Finish the visit introduction first. ')+v.credit+'/60.':'')+
        (v.pending?(id?' '+v.pending+' XP dari kunjungan masuk bertahap, 1 XP tiap '+REVIEW_INTERVAL/10+' detik permainan.':
            ' '+v.pending+' XP from visits is queued. You receive 1 XP per '+REVIEW_INTERVAL/10+' seconds of play.'):'')+
        (v.achievements[4].length<4?(id?' Tiap misi zebra memberi 5 XP.':' Each zebra mission earns 5 XP.'):'');
    return {heading:(id?'Karier':'Career')+' · Lv '+n+'/'+TOP+' · '+v.xp+' XP',
        reward:title(n,lang),task,
        next:n<TOP?(id?'Berikutnya':'Next')+' · '+title(n+1,lang)+(id?' · Perlu ':' · Need ')+v.remaining+' XP':'',
        record:places.map((p,i)=>p+' '+v.achievements[i].length+'/4').join(' · '),
        visits:(id?'Pengamatan ':'Viewings ')+v.visits+(id?' · Positif ':' · Positive ')+v.positive,
        rows:route.map((_,i)=>({earned:i<n,title:title(i+1,lang),level:i+1,xp:i*STEP}))};
}
export function mountCareer(root:HTMLElement){
    const pane=root.querySelector<HTMLElement>('[data-hud-pane="missions"]');
    const card=document.createElement('details');
    card.dataset.career='';
    function node<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement=card){
        const element=document.createElement(tag);parent.append(element);return element;
    }
    const heading=node('summary'),label=node('strong',heading),next=node('span',heading);
    const meter=node('progress'),task=node('p'),reward=node('p'),tally=node('p'),visits=node('p'),hint=node('p');
    const gallery=node('details'),browse=node('summary',gallery),list=node('ol',gallery);
    const rows=route.map(()=>{
        const holder=node('li',list);
        return {holder,number:node('b',holder),name:node('span',holder),status:node('small',holder)};
    });
    let key='';
    pane?.append(card);
    return {
        update(v:CareerView,lang:Language){
            paintRound(root,v.mode,lang);
            if(v.mode.slot==='sandbox'||v.mode.slot==='explorer')return;
            const tick=[lang,v.level,v.xp,v.visits,v.positive,v.current,...v.achievements.map(a=>a.length)].join('/');
            if(tick===key)return;
            key=tick;
            if(v.level>1&&pane&&card!==pane.firstElementChild)pane.prepend(card);
            const text=careerText(v,lang),id=lang==='id';
            card.dataset.career=String(v.level);
            label.textContent=v.mode.round?text.heading.replace(id?'Karier':'Career',id?'Tantangan':'Challenge'):text.heading;next.textContent=text.next||text.task;
            meter.max=(TOP-1)*STEP;meter.value=Math.min(v.xp,meter.max);
            meter.setAttribute('aria-label',id?'XP karier':'Career XP');
            task.textContent=text.task;task.hidden=!text.next;
            reward.textContent=(id?'Tersedia · ':'Available · ')+text.reward;
            tally.textContent=text.record;visits.textContent=text.visits;
            hint.textContent=id?'Buka Bangun → Tata taman untuk mengatur perluasan. Siapkan lahan, akses dan biaya untuk tiap proyek.':
                'Open Build → Plan park to expand. Set aside land, access and funds for each project.';
            browse.textContent=id?'Hadiah setiap level':'All level rewards';
            text.rows.forEach((r,i)=>{
                const row=rows[i];
                row.holder.dataset.earned=String(r.earned);
                if(r.level===v.level)row.holder.setAttribute('aria-current','step');
                else row.holder.removeAttribute('aria-current');
                row.number.textContent=String(r.level);row.name.textContent=r.title;
                row.status.textContent=r.earned?(id?'Terbuka':'Unlocked'):r.xp+' XP';
            });
        },
        dispose:()=>card.remove()
    };
}
