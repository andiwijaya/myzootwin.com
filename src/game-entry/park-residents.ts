import {mountSafari} from './night-safari.ts';
import {mountZones} from './park-zones.ts';
import {mountJournal} from './park-journal.ts';
import {stageLabels} from '../game/park/life.ts';
import {actionText} from '../game/park/field-notes.ts';
import type {ResidentView} from '../game/park/residents.ts';
import {validAnimalNames} from '../game/core/park-state.ts';
import type {ParkUI} from './park-panel.ts';

type Language='id'|'en';
const status={
    named:['Nama tersimpan.','Name saved.'],
    visit:['Ikatan bertambah','Bond grew'],
    invalid:['Pakai 1–24 karakter. Mulai dengan huruf atau angka. Kosongkan untuk nama asal.',
        'Use 1–24 characters starting with a letter or number. Clear to restore the original name.'],
    paused:['Lanjutkan permainan untuk menyimpan.','Resume play to save.'],
    storage:['Gagal menyimpan. Cek penyimpanan lalu coba lagi.','Save failed. Check storage and retry.'],
    stale:['Keadaan berubah. Silakan coba lagi.','Things changed. Try again.']
};

export function mountResidents(root:HTMLElement,hooks:ParkUI,signal:AbortSignal){
    const pane=root.querySelector<HTMLElement>('[data-hud-pane="care"]');
    const panel=document.createElement('details');
    panel.dataset.residents='';
    panel.hidden=true;
    pane?.prepend(panel);
    function appendControl<K extends keyof HTMLElementTagNameMap>(type:K,parent:HTMLElement=panel){
        const node=document.createElement(type);parent.append(node);return node;
    }
    function button(key:string,parent:HTMLElement=panel){
        const el=appendControl('button',parent);el.type='button';el.dataset.residentAction=key;return el;
    }
    const summary=appendControl('summary'),title=appendControl('strong',summary),tag=appendControl('span',summary);
    const select=appendControl('select'),trait=appendControl('b'),preference=appendControl('p'),state=appendControl('p');
    const family=appendControl('p');
    const bar=appendControl('div'),level=appendControl('span',bar),health=appendControl('span',bar);
    const score=appendControl('progress'),group=appendControl('section'),show=button('show',group),visit=button('observe',group);
    const edit=appendControl('details'),toggle=appendControl('summary',edit),caption=appendControl('label',edit),prompt=appendControl('span',caption),input=appendControl('input',caption);
    const apply=button('rename',edit),notice=appendControl('p'),rules=appendControl('p');
    const marker=appendControl('span',hooks.viewport);
    const back=button('whole',hooks.viewport);back.dataset.backZoo='';back.hidden=true;
    back.addEventListener('click',()=>{pinned='';hooks.spotlight('')},{signal});
    marker.hidden=true;marker.dataset.subject='';marker.setAttribute('aria-hidden','true');
    notice.setAttribute('role','status');
    input.maxLength=48;input.autocomplete='off';input.spellcheck=false;
    score.max=100;
    rules.className='resident-terms';
    const events={signal};
    let picked='',pinned='',previous='',options='',signature='',busy=false,dirty=false;
    let result:keyof typeof status|null=null,credit=0;
    let current:ResidentView|undefined;
    function findResident(id:string){
        if(busy)return;
        select.value=picked=id;
        pinned='';dirty=false;previous='';result=null;panel.open=true;
        update();spotlight();
    }
    const journal=mountJournal(root,panel,group,hooks,signal,findResident);
    const zones=mountZones(panel,hooks,signal,findResident,()=>!back.hidden);
    const safari=mountSafari(root,pane,hooks,signal,findResident);
    const locale=()=>root.lang==='en'?'en':'id';
    function update(lang:Language=locale()){
        if(signal.aborted)return;
        const id=lang==='id',i=id?0:1,all=hooks.residents();
        const a=all.find(r=>r.id===picked)??all.find(r=>r.home)??all[0];
        panel.hidden=!a||!all.some(r=>r.home||r.label||r.visits);
        current=a;
        journal.update(lang,all,a);
        if(!a){pinned='';return}
        if(picked!==a.id){dirty=false;result=null;picked=a.id;pinned='';previous=''}
        const next=lang+JSON.stringify(all.map(r=>[r.id,r.label,r.home]));
        if(next!==options){
            options=next;select.replaceChildren();
            select.setAttribute('aria-label',id?'Pilih satwa':'Choose an animal');
            for(const r of all){
                const choice=appendControl('option',select);
                choice.value=r.id;
                choice.textContent=r.kind[i]+' · '+(r.label?r.label+' ('+r.name+')':r.name)+
                    (!r.home?(id?' · Cadangan':' · Reserve'):'');
            }
            select.value=picked;
        }
        const label=a.label||a.name;
        if(!dirty&&previous!==picked+'/'+a.label){input.value=a.label;previous=picked+'/'+a.label}
        const block=hooks.blocked(),seconds=Math.ceil(a.remaining/10);
        const key=[options,panel.open,picked,a.stage,a.mother,a.father,a.action,a.welfare,a.value,seconds,busy,block,result,credit,dirty,input.value].join('|');
        if(key===signature)return;
        signature=key;
        marker.textContent=label;
        title.textContent=(id?'Kenali satwa':'Meet the animals')+' · '+all.length;
        tag.textContent=label+' · '+(a.home?actionText[a.action][i]:id?'di cadangan':'in reserve');
        trait.textContent=a.name+' · '+a.trait[i];
        preference.textContent=(id?'Kesukaan':'Favourite')+' · '+actionText[a.favourite][i];
        state.textContent=a.home?label+' · '+actionText[a.action][i]+(a.action===a.favourite?'  ★':''):
            (id?'Sambut kembali untuk melanjutkan.':'Welcome back to continue.');
        state.dataset.match=String(!!a.home&&a.action===a.favourite);
        family.textContent=stageLabels[a.stage][i]+' · '+(a.sex==='female'?(id?'Betina':'Female'):(id?'Jantan':'Male'))+
            (a.mother?' · '+(id?'Induk ':'Parents ')+a.mother+' × '+a.father:'');
        const bond=id?'Ikatan':'Bond';
        level.textContent=bond+' '+a.value+'/100';
        health.textContent=(id?'Kesejahteraan ':'Welfare ')+a.welfare;
        score.setAttribute('aria-label',bond);score.value=a.value;
        select.disabled=busy;
        show.disabled=busy||!a.home;
        show.textContent=id?'Lihat dekat':'Find in habitat';
        visit.disabled=!!block||busy||!a.gain;
        visit.textContent=a.value===100?(id?'Sahabat':'Best friends'):
            (id?'Amati':'Observe')+(a.gain?' +'+a.gain:seconds?' · '+seconds+' '+(id?'dtk':'s'):'');
        toggle.textContent=id?'Beri nama panggilan':'Give a nickname';
        prompt.textContent=id?'Nama baru · kosongkan untuk nama asal':'New name · clear to reset';
        input.placeholder=a.name;input.disabled=busy;
        apply.textContent=id?'Simpan nama':'Save name';
        apply.disabled=!!block||busy||a.label===input.value.trim().normalize('NFC');
        const message=result??block;
        notice.textContent=busy?(id?'Menyimpan…':'Saving…'):
            message?status[message][i]+(message==='visit'?' +'+credit:''):'';
        notice.dataset.outcome=busy?'saving':message??'';
        rules.textContent=id?'Amati tiap 30 detik waktu game untuk +5. Dapatkan +5 saat aktivitas favorit dan +2 jika kesejahteraan 70 atau lebih.':
            'Observe every 30 seconds of play for +5. A favourite activity adds 5, and welfare of 70 or more adds 2.';
    }
    async function save(action:'observe'|'rename'){
        const a=current;
        if(!a||busy||hooks.blocked())return;
        const label=action==='rename'?input.value.trim().normalize('NFC'):'';
        if(label&&!validAnimalNames([{id:a.id,label}])){
            result='invalid';update();input.focus();return;
        }
        const {command,operation}=hooks.view();
        busy=true;result=null;update();
        try{
            const r=await hooks.submit({resident:a.id,label,action,operation,command});
            if(signal.aborted)return;
            if(r==='ok'){
                if(action==='rename'){dirty=false;previous='';result='named'}
                else{
                    credit=(hooks.residents().find(r=>r.id===a.id)?.value??a.value)-a.value;
                    result='visit';spotlightAfterSave(a);
                }
            }else result=r==='storage'||r==='paused'?r:'stale';
        }catch{result='storage'}
        finally{busy=false;update()}
    }
    function spotlightAfterSave(a:ResidentView){
        if(a.home&&a.id!==pinned&&root.dataset.hudTab==='care'){
            pinned=a.id;
            hooks.spotlight(a.home,a.id);
        }
    }
    function spotlight(){
        if(!current?.home||busy)return;
        pinned=current.id;
        hooks.spotlight(current.home,current.id);
    }
    select.addEventListener('change',()=>{
        const next=select.value;
        pinned='';dirty=false;previous='';result=null;picked=next;update();hooks.redraw();
    },events);
    input.addEventListener('input',()=>{dirty=true;result=null;update()},events);
    input.addEventListener('keydown',e=>{
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!apply.disabled)void save('rename')}
    },events);
    visit.addEventListener('click',()=>void save('observe'),events);
    show.addEventListener('click',spotlight,events);
    apply.addEventListener('click',()=>void save('rename'),events);
    panel.addEventListener('toggle',()=>update(),events);
    return {
        refresh(lang:Language,level:number){
            safari.refresh(lang,level);
            if(root.dataset.hudTab==='care')zones.refresh(lang);
            if(root.dataset.hudTab==='care'||pinned)update(lang);
        },
        subject(home:string|null){
            const show=!!home&&(home.startsWith('nursery-')||home.startsWith('range-'));
            if(back.hidden===show)back.hidden=!show;
            if(show){
                const title=locale()==='id'?'← Kembali ke kebun':'← Return to zoo';
                if(back.textContent!==title)back.textContent=title;
            }
            return current?.home&&current.id===pinned&&home===current.home?pinned:null;
        },
        project(point:{x:number;y:number}|null){
            safari.project(point?pinned:'');
            journal.project(point);
            if(!point){if(!marker.hidden)marker.hidden=true;return}
            if(marker.hidden)marker.hidden=false;
            marker.style.left=point.x*100+'%';
            marker.style.top=point.y*100+'%';
        },
        dispose(){safari.dispose();zones.dispose();panel.remove();marker.remove();back.remove()}
    };
}
