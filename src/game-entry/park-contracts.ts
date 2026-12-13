import {contracts,type Contract,type ContractView,type Choice} from '../game/park/contracts.ts';
import type {ParkUI} from './park-panel.ts';

type Lang='id'|'en';
export const briefs={
    photo:{
        name:['Mata jeli','Sharp eye'],
        task:['Buka Rawat, lihat satwa dari dekat dan foto tiga perilaku berbeda.',
            'In Care, find an animal and photograph three different behaviours.'],
        prize:['Bingkai emas di album','Gold album frame'],
        path:'M3 8H7L9 5H15L17 8H21V20H3Z M16 14A4 4 0 1 1 8 14A4 4 0 1 1 16 14Z'
    },
    fruit:{
        name:['Langganan pertama','First customers'],
        task:['Layani tiga tamu berbeda di Warung Buah Tropis. Siapkan stok dan buka gerbang.',
            'Serve three different guests at the Tropical Fruit Cart. Stock up and open the gate.'],
        prize:['Kanopi dan meja piknik','Canopy and picnic table'],
        path:'M4 10H20L18 21H6Z M6 15H18 M12 10C12 5 16 3 20 4C19 7 17 10 12 10C7 10 5 7 4 4C9 3 12 5 12 10Z'
    },
    tour:{
        name:['Dari jendela','Window seat'],
        task:['Naik Safari Train. Tekan Catat di dua habitat berbeda sebelum kereta kembali ke Gerbang. Jika kereta berhenti beroperasi, mulai lagi.',
            'In Safari Train passenger view, spot two habitats before returning to Gate. Restart if service stops.'],
        prize:['Warna ungu untuk kereta','Violet train paint'],
        path:'M5 4H19V17H5Z M5 11H19 M12 4V11 M8 14H9 M15 14H16 M8 17L5 21 M16 17L19 21'
    },
    atlas:{
        name:['Lintas zona','Across the park'],
        task:['Foto satwa dari tiga zona berbeda. Tiap habitat inti dihitung satu zona.',
            'Photograph wildlife from three different zones. Each original animal area counts as one zone.'],
        prize:['Bingkai senja di album','Sunset album frame'],
        path:'M3 6L9 3L15 6L21 3V18L15 21L9 18L3 21Z M9 3V18 M15 6V21'
    }
} as const;
const copy={
    storage:['Belum tersimpan. Cek ruang lalu ulangi.','Not saved. Check storage and retry.'],
    stale:['Data berubah, periksa lagi.','Progress changed. Check again.'],
    pin:['Pilihan tersimpan.','Choice saved.'],
    collect:['Lencana dan hadiah tersimpan.','Badge and reward saved.'],
    paused:['Lanjutkan permainan untuk memilih atau mengambil hadiah.','Resume to track a goal or collect a reward.']
};

function insignia(parent:HTMLElement,key:Contract){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',briefs[key].path);
    svg.append(path);parent.append(svg);
}

export function mountPassport(root:HTMLElement,hooks:ParkUI,signal:AbortSignal){
    const panel=document.createElement('details');
    panel.hidden=true;panel.dataset.contracts='';
    const career=root.querySelector('[data-career]');
    career?.after(panel);
    function node<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement=panel){
        const el=document.createElement(tag);parent.append(el);return el;
    }
    const head=node('summary'),label=node('strong',head),track=node('span',head);
    const about=node('p');
    const cards=contracts.map(key=>{
        const item=node('article'),title=node('div',item);
        item.dataset.contract=key;insignia(title,key);
        const name=node('strong',title),proof=node('span',title);
        const task=node('p',item),status=node('p',item),gift=node('b',item);
        const button=node('button',item);button.type='button';
        button.addEventListener('click',()=>void submit(key),{signal});
        return {item,name,proof,task,status,gift,button};
    });
    const notice=node('p');notice.setAttribute('role','status');
    let busy=false,lang:Lang='id',last='',result:keyof typeof copy|null=null;
    let current:ContractView|undefined;
    function render(v:ContractView){
        const id=lang==='id',i=id?0:1,block=hooks.blocked();
        const next=JSON.stringify([lang,v,block,busy,result]);
        if(next===last)return;
        current=v;last=next;
        panel.hidden=!v.open;
        if(!v.open)return;
        if(career&&career.nextElementSibling!==panel)career.after(panel);
        const n=v.rows.filter(r=>r.claimed).length;
        const active=v.rows.find(r=>v.pin===r.key&&!r.claimed);
        const ready=v.rows.filter(r=>r.ready&&!r.claimed).length;
        label.textContent=(id?'Lencana':'Badges')+' · '+n+'/'+v.rows.length;
        track.textContent=active?briefs[active.key].name[i]+' · '+active.checked.length+'/'+active.target:
            ready?(id?'Hadiah siap diambil':'Rewards available')+' · '+ready:
            n===v.rows.length?(id?'Koleksi lengkap':'Collection complete'):
            id?'Pilih kontrak':'Choose a contract';
        about.textContent=id?'Pilih satu untuk dipantau. Semua kemajuan tetap dihitung meski kamu berganti pilihan.':
            'Track one goal here. Progress counts for all contracts, even when you switch.';
        v.rows.forEach((row,j)=>{
            const {item,name,proof,task,status,gift,button}=cards[j];
            const brief=briefs[row.key],pinned=row===active;
            item.dataset.state=row.claimed?'done':!row.unlocked?'locked':row.ready?'ready':pinned?'tracking':'open';
            name.textContent=brief.name[i];
            proof.textContent=row.claimed?'✓':!row.unlocked?'Lv '+row.level:row.checked.length+'/'+row.target;
            task.hidden=row.claimed;task.textContent=brief.task[i];
            const clues=row.checked.map(w=>w[i]);
            if(row.key==='tour'&&v.lap)clues.unshift((id?'Putaran ':'Circuit ')+v.lap);
            if(!row.placed&&row.ready&&!row.claimed)clues.push(id?'Pasang kembali warung.':'Rebuild your cart.');
            status.hidden=!clues.length;status.textContent=clues.join(' · ');
            gift.textContent=(row.claimed?(id?'Didapat':'Earned'):(id?'Hadiah':'Reward'))+' · '+brief.prize[i];
            button.hidden=row.claimed||!row.unlocked;
            button.disabled=busy||!!block||row.ready&&!row.placed;
            const text=row.ready?(id?'Ambil hadiah':'Collect reward'):
                pinned?(id?'Berhenti pantau':'Stop tracking'):(id?'Pantau kontrak':'Track contract');
            button.textContent=text;
            button.setAttribute('aria-label',text+' · '+brief.name[i]);
            button.dataset.choice=row.ready?'collect':'pin';
        });
        const message=block??result;
        notice.textContent=busy?(id?'Menyimpan…':'Saving…'):message?copy[message][i]:'';
    }
    async function submit(key:Contract){
        const row=current?.rows.find(r=>r.key===key);
        if(!row||row.claimed||!row.unlocked||busy||hooks.blocked())return;
        const {operation,command}=hooks.view();
        const action:Choice['action']=row.ready?'collect':'pin';
        busy=true;result=null;render(hooks.contracts());
        try{
            const status=await hooks.submit({contract:key,operation,command,action});
            result=status==='ok'?action:status==='paused'||status==='storage'?status:'stale';
        }catch{result='storage'}
        finally{
            busy=false;
            if(!signal.aborted)render(hooks.contracts());
        }
    }
    signal.addEventListener('abort',()=>panel.remove(),{once:true});
    return (locale:Lang)=>{
        if(root.dataset.hudTab!=='missions')return;
        lang=locale;
        render(hooks.contracts());
    };
}
