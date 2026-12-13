import {jobs,professions,interval,type Profession} from '../game/park/roles.ts';
import type {StaffView} from '../game/park/work.ts';
import type {StaffCommand} from '../game/park/staffing.ts';
import type {Reason} from '../game/park/planner.ts';

type Hooks={
    staff:(role:Profession)=>StaffView;
    submit:(q:StaffCommand)=>Promise<Reason|'ok'>;
    blocked:()=>'storage'|'paused'|null;
};
const stateText={
    idle:['Belum ada tugas di zona ini','No work in this zone yet'],
    access:['Jalan terputus','No path from the gate'],
    funds:['Dana cadangan dilindungi','Reserve protected'],
    limit:['Batas belanja tercapai','Spending limit reached'],
    off:['Tidak bertugas','Off duty'],ready:['Siap','Ready'],waiting:['Bersiap','Preparing']
} as const;
const results={
    ...stateText,
    ok:['Tersimpan','Saved'],unchanged:['Tidak ada perubahan','No change'],locked:['Level belum cukup','Level required'],
    stale:['Kondisi berubah. Ulangi.','Conditions changed. Try again.'],
    storage:['Penyimpanan belum siap','Storage unavailable'],paused:['Lanjutkan untuk mengatur petugas','Resume to manage staff'],
    invalid:['Periksa zona dan anggaran','Check zone and budget']
} as const;
export function mountStaff(host:HTMLElement,h:Hooks,signal:AbortSignal,parcelName:(n:number)=>string){
    const el=<T extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:T)=>{
        const node=document.createElement(tag);parent.append(node);return node;
    };
    const panel=el(host,'details'),summary=el(panel,'summary');
    panel.dataset.parkStaff='';
    const pick=el(panel,'select'),options=professions.map(k=>{
        const option=el(pick,'option');option.value=k;return option;
    });
    pick.dataset.staffRole='';
    const info=el(panel,'p'),zone=el(panel,'select'),tools=el(panel,'div');
    zone.dataset.staffZone='';tools.className='park-tools';
    const message=el(panel,'p'),tasks=el(panel,'p'),work=el(panel,'p'),balance=el(panel,'p');
    message.setAttribute('role','status');tasks.dataset.staffTasks='';work.dataset.staffDone='';
    const limits=el(panel,'div');
    limits.className='staff-limits';
    function spinner(name:string){
        const label=el(limits,'label'),text=el(label,'span'),input=el(label,'input');
        input.dataset.staffMoney=name;input.type='number';input.min='0';input.max='9999';input.required=true;
        return {text,input};
    }
    const cap=spinner('cap'),reserve=spinner('reserve');
    const note=el(panel,'p'),change=el(panel,'div');change.className='park-tools';
    let last='',busy=false,role:Profession='keeper',index=0;
    let status:keyof typeof results|null=null;
    const action=(name:StaffCommand['action'])=>{
        const button=el(name==='budget'?change:tools,'button');
        button.type='button';button.dataset.staffAction=name;
        button.addEventListener('click',async e=>{
            if(busy||h.blocked()||e.detail>1)return;
            if(name==='budget'&&(!cap.input.reportValidity()||!reserve.input.reportValidity()))return;
            const current=h.staff(role);
            const q:StaffCommand={command:current.command,operation:current.operation,role,action:name,
                zone:Number(zone.value),cap:name==='budget'?cap.input.valueAsNumber:current.cap,
                reserve:name==='budget'?reserve.input.valueAsNumber:current.reserve};
            busy=true;refresh();
            try{
                const result=await h.submit(q);
                status=result in results?result as keyof typeof results:'invalid';
                if(result==='ok')last='';
            }finally{busy=false;if(!signal.aborted)refresh()}
        },{signal});
        return button;
    };
    const hire=action('hire'),stop=action('stop'),start=action('start'),assign=action('assign'),
        train=action('train'),save=action('budget');
    const write=(node:HTMLElement,text:string)=>{if(node.textContent!==text)node.textContent=text};
    function refresh(){
        const id=index===0,blocked=h.blocked();
        write(summary,id?'Petugas dan anggaran':'Staff and budget');
        if(!panel.open||signal.aborted)return;
        const view=h.staff(role),{level,row,reason,queue,until}=view,spec=jobs[role];
        const disabled=busy||!!blocked,locked=level<spec.level;
        pick.disabled=busy;zone.disabled=disabled||locked;
        pick.setAttribute('aria-label',id?'Profesi':'Profession');
        zone.setAttribute('aria-label',id?'Zona tugas':'Work zone');
        const key=[index,role,view.owned.join(),level,row?.zone??-1,view.reserve,view.cap].join('/');
        const lang=id?'id':'en';
        if(key!==last){
            last=key;
            options.forEach((o,i)=>{
                const def=jobs[professions[i]];
                o.textContent=def[lang]+' · Lv '+def.level;
            });
            zone.replaceChildren();
            for(const n of [-1,...view.owned]){
                const opt=el(zone,'option');
                opt.value=String(n);
                opt.textContent=n===-1?(id?'Semua zona':'All zones'):n===0?(id?'Kebun inti':'Main zoo'):
                    (id?'Lahan ':'Plot ')+parcelName(n);
            }
            zone.value=String(row?.zone??-1);
            cap.input.value=String(view.cap);reserve.input.value=String(view.reserve);
        }
        const wait=(row?interval(row):spec.interval)/10;
        write(info,(id?spec.task:spec.action)+' · '+spec.wage+(id?' ZC per tugas':' ZC per job')+
            ' · '+wait+(id?' dtk':' s')+(locked?' · Lv '+level+' / '+spec.level:''));
        for(const b of [hire,stop,start,assign,train])b.disabled=disabled||locked;
        hire.hidden=!!row;stop.hidden=!row?.active;start.hidden=!row||row.active;
        assign.hidden=!row;train.hidden=!row||row.trained;
        train.disabled=disabled||level<spec.training;
        save.disabled=disabled||level<5;
        write(hire,id?'Rekrut':'Hire');write(start,id?'Mulai tugas':'Start shift');
        write(stop,id?'Hentikan tugas':'Stop shift');write(assign,id?'Ubah zona':'Assign zone');
        write(train,(id?'Latih 2× lebih cepat':'Train for 2× speed')+' · '+spec.tuition+' ZC'+(level<spec.training?' · Lv '+spec.training:''));
        write(message,busy?(id?'Menyimpan…':'Saving…'):blocked?results[blocked][index]:status?results[status][index]:'');
        message.hidden=!message.textContent;
        write(tasks,stateText[reason][index]+(reason==='waiting'?' '+until+' s':'')+' · '+(id?'Antrean ':'In queue ')+queue+
            (view.next?' · '+view.next.subject+' ('+view.next.x+', '+view.next.z+')':''));
        const unit=role==='vet'?(id?'energi':'energy'):role==='guide'?(id?'hiburan':'fun'):role==='cleaner'?
            (id?'kebersihan':'hygiene'):role==='gardener'?(id?'bahagia':'joy'):(id?'unit':'units');
        write(work,(id?'Selesai ':'Completed ')+(row?.count??0)+' · +'+(row?.gain??0)+' '+unit+
            (row?.trained?(id?' · Terlatih':' · Trained'):'')+(row?.last?' · '+row.last.subject+' −'+row.last.amount+' ZC':''));
        write(balance,(id?'Aktif ':'Active ')+view.active+' · '+(id?'Upah ':'Wages ')+view.wages+' · '+
            (id?'Pelatihan ':'Training ')+view.training+' · '+(id?'Isi ulang satwa ':'Animal refills ')+view.refills+
            ' ZC · '+(id?'Menit ini ':'This minute ')+view.spent+'/'+view.cap+' ZC');
        write(cap.text,id?'Batas ZC/menit':'ZC limit/min');
        write(reserve.text,id?'Cadangan ekstra':'Extra reserve');
        write(note,(id?'Jaga minimal ':'Keep at least ')+view.floor+' ZC. '+(id?
            'Isi jika stok di bawah 25%. Perawatan satwa didahulukan. Atur batas 0 untuk menghentikan belanja petugas.':
            'Refill below 25%. Animal care first. Set limit to 0 to stop staff spending.'));
        write(save,id?'Simpan anggaran':'Save budget');
    }
    pick.addEventListener('change',()=>{role=pick.value as Profession;status=null;refresh()},{signal});
    panel.addEventListener('toggle',refresh,{signal});
    return (lang:'id'|'en')=>{index=lang==='id'?0:1;refresh()};
}
