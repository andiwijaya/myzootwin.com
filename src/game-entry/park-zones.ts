import {wildlife,animals,regions,isWild,wildlifeId,type Wild} from '../game/park/regions.ts';
import {actionText} from '../game/park/field-notes.ts';
import {CAPACITY} from '../game/park/wildlife.ts';
import type {HabitatView} from '../game/park/zone-care.ts';
import type {ParkUI} from './park-panel.ts';

type Choice=HabitatView[number]['choices'][number];
const notices={
    saving:['Menyimpan…','Saving…'],ok:['Perawatan tersimpan.','Care saved.'],
    stale:['Kondisi berubah. Periksa kembali.','Conditions changed. Check again.'],
    funds:['Sisihkan dana untuk kebutuhan dasar.','Keep a reserve for basic care.'],
    storage:['Penyimpanan gagal. Coba lagi.','Save failed. Try again.'],
    paused:['Lanjutkan permainan untuk merawat.','Resume to provide care.']
};
export function mountZones(before:HTMLElement,hooks:ParkUI,signal:AbortSignal,visit:(id:string)=>void,following:()=>boolean){
    const panel=document.createElement('details');
    before.before(panel);panel.hidden=true;panel.dataset.zones='';
    function control<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement=panel){
        const node=document.createElement(tag);parent.append(node);return node;
    }
    const summary=control('summary'),heading=control('strong',summary),alerts=control('span',summary);
    const select=control('select'),title=control('b'),hint=control('p'),card=control('article');
    const action=control('p',card),needs=control('section',card);
    const indicators=['food','water','rest'].map(k=>{
        const row=control('label',needs),label=control('span',row),bar=control('progress',row);
        bar.max=100;bar.dataset.need=k;
        return {label,bar};
    });
    const hand=control('section',card),notice=control('p',card),instructions=control('p',card),guests=control('p',card);
    const show=control('button',card);show.type='button';show.dataset.zoneView='';
    const bar=control('section',card),prev=control('button',bar),next=control('button',bar);
    prev.type=next.type='button';
    notice.setAttribute('role','status');
    let lang:'id'|'en'='id',picked:Wild|undefined,options='',last='',busy=false;
    let feedback:keyof typeof notices|null=null;
    let current:HabitatView[number]|undefined;
    const buttons=(['food','water','play','greet'] as const).map((key,index)=>{
        const node=control('button',hand);node.dataset.provide=key;node.type='button';
        node.addEventListener('click',()=>void save(current?.choices[index]),{signal});
        return node;
    });
    async function save(c?:Choice){
        if(!c||c.issue||busy||hooks.blocked())return;
        busy=true;feedback='saving';refresh();
        try{
            const result=await hooks.submit(c.q);
            feedback=result==='ok'||result==='paused'||result==='storage'||result==='funds'?result:'stale';
        }catch{feedback='storage'}
        finally{busy=false;if(!signal.aborted)refresh()}
    }
    function pick(k:Wild){
        if(busy)return;
        picked=k;feedback=null;select.value=k;refresh();
        if(following()&&current?.lot)visit(wildlifeId(k));
    }
    function browse(delta:number){
        const list=hooks.habitats().filter(v=>v.lot).map(v=>v.kind);
        if(picked&&list.length)pick(list[(list.indexOf(picked)+delta+list.length)%list.length]);
    }
    show.addEventListener('click',()=>{if(!busy&&current?.lot)visit(wildlifeId(current.kind))},{signal});
    select.addEventListener('change',()=>{if(isWild(select.value))pick(select.value)},{signal});
    panel.addEventListener('toggle',()=>refresh(),{signal});
    prev.addEventListener('click',()=>browse(-1),{signal});
    next.addEventListener('click',()=>browse(1),{signal});
    function refresh(language=lang){
        lang=language;
        const {level,mode}=hooks.career(),tour=mode.slot==='explorer';
        panel.hidden=level<11;
        if(panel.hidden)return;
        const list=hooks.habitats(),active=list.filter(a=>a.lot);
        const empty=active.filter(a=>!a.foodLeft||!a.waterLeft);
        const id=lang==='id',i=id?0:1;
        const name=(k:Wild)=>animals[k].kind[i];
        const prompt=(id?'Zona satwa':'Wildlife zones')+' · '+active.length+' / '+wildlife.length;
        if(heading.textContent!==prompt)heading.textContent=prompt;
        const alert=tour?(id?'Pilih lalu lihat dekat':'Select and get closer'):empty.length?(id?'Stok habis · ':'Empty · ')+empty.map(r=>name(r.kind)).join(', '):
            active.length?(id?'Pantau pakan dan air':'Check food and water'):(id?'Pilih habitat untuk dibangun':'Choose a habitat to build');
        if(alerts.textContent!==alert)alerts.textContent=alert;
        if(!panel.open)return;
        const k=picked??empty[0]?.kind??active[0]?.kind??wildlife[0];
        picked=k;
        const version=[lang,level,...active.map(v=>v.kind),...empty.map(v=>'-'+v.kind)].join('/');
        if(version!==options){
            options=version;select.replaceChildren();
            select.setAttribute('aria-label',id?'Pilih habitat':'Choose a habitat');
            const zones=new Map<string,HTMLOptGroupElement>();
            for(const key of wildlife){
                const {zone}=animals[key],region=regions[zone];
                if(!zones.has(zone))zones.set(zone,control('optgroup',select));
                const group=zones.get(zone)!;group.label=region[lang];
                const opt=control('option',group);
                opt.value=key;
                opt.textContent=(empty.some(r=>r.kind===key)?'! ':active.some(r=>r.kind===key)?'✓ ':'Lv '+region.level+' · ')+name(key);
            }
            select.value=k;
        }
        const a=current=list.find(r=>r.kind===k),spec=animals[k],region=regions[spec.zone];
        const block=hooks.blocked(),ocean=spec.zone==='ocean';
        const signature=[version,k,a?.lot,a?.action,a?.food,a?.water,a?.rest,a?.welfare,a?.visits,a?.benefit,busy,block,feedback,
            a?.choices.map(v=>[v.issue,v.revision,v.price,Math.ceil(v.remaining/10)].join(':')).join('/')].join('|');
        if(signature===last)return;
        last=signature;
        select.disabled=busy;
        title.textContent=region[lang]+' · '+name(k);
        hint.textContent=a?.lot?spec.latin:'Lv '+region.level+' · '+spec.price+' ZC · 8 × 8 · '+
            (id?'Gunakan Tata taman dan letakkan pintu di tepi jalan.':'Use Plan park and place the entrance beside a path.');
        card.hidden=!a?.lot;
        if(!a?.lot)return;
        const food=spec.meal[i],water=ocean?'Filter':(id?'Air':'Water');
        action.textContent=actionText[a.action][i]+' · '+(id?'Kesejahteraan ':'Welfare ')+a.welfare+'/100';
        action.dataset.match=String(a.welfare>=80);
        const labels=[food+' '+a.foodLeft+'/'+CAPACITY,water+' '+a.waterLeft+'/'+CAPACITY,id?'Istirahat':'Rest'];
        const value=[a.food,a.water,a.rest];
        indicators.forEach(({label,bar},j)=>{bar.value=value[j];label.textContent=labels[j]+' · '+value[j]+'%'});
        a.choices.forEach(({issue,remaining,q,price,aid},j)=>{
            const btn=buttons[j],contact=q.action==='greet';
            btn.hidden=contact&&spec.zone!=='petting';
            btn.disabled=!!issue||!!block||busy;
            const task=q.action==='food'?food:q.action==='water'?water:contact?(id?'Sapa':'Greet'):(id?'Ajak bermain':'Play');
            const status=issue==='quiet'?(id?'Hening ':'Quiet ')+Math.ceil(remaining/10)+(id?' dtk':' s'):remaining?Math.ceil(remaining/10)+(id?' dtk':' s'):issue==='full'?(id?'penuh':'full'):
                issue==='care'?(id?'rawat dulu':'provide care'):issue==='closed'?(id?'tutup':'closed'):
                    aid?(id?'bantuan +1':'aid +1'):price?price+' ZC':'';
            btn.textContent=task+(status?' · '+status:'');
        });
        const result=feedback??block??(a.choices.some(c=>c.issue==='funds')?'funds':null);
        notice.textContent=result?notices[result][i]:'';
        notice.dataset.outcome=result??'';
        guests.textContent=(id?'Pengamatan tamu ':'Guest viewings ')+a.visits+' · '+(id?'Keceriaan +':'Joy +')+a.benefit;
        instructions.className='resident-terms';
        hand.hidden=guests.hidden=notice.hidden=tour;
        instructions.textContent=tour?(id?'Pilih Lihat dekat, lalu gunakan kamera untuk mengisi album.':'Find a resident, then use the camera to fill your album.'):
            spec.zone==='petting'?(id?'Satwa menyapa saat bermain jika stok tersedia dan kesejahteraan minimal 80. Beri jeda tiga putaran.':
            'Greet at playtime with food, water and welfare of at least 80. Wait three laps between greetings.'):
            ocean?(id?'Isi pakan dan rawat filter agar air tetap bersih. Filter berkurang setiap kali satwa melewati arus.':
                'Top up food and service the filter to keep water clean. The filter wears with each pass through the current.'):
            (id?'Isi ulang saat menipis. Bermain menambah kesejahteraan selama satu putaran.':
                'Top up low supplies. Play increases welfare for one lap.');
        show.textContent=id?'Lihat dekat dan amati':'Find and observe';
        show.disabled=busy;
        prev.textContent=id?'‹ Sebelumnya':'‹ Previous';next.textContent=id?'Berikutnya ›':'Next ›';
        prev.disabled=next.disabled=busy||active.length<2;
    }
    return {refresh,dispose:()=>panel.remove()};
}
