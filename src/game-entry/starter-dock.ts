import type { EntryLocale } from './locale.ts';
import type { StarterCommand, StarterView } from '../game/missions/starter-view.ts';
import { formatNumber } from './i18n-format.ts';

type Action=StarterCommand|'manual'|'claim'|'welcome'|'stay'|'claim-care'|'choose'|'look'|'names';
const copy={
    id:{
        basics:'Pakan dan air',together:'Paket',choose:'Pilih satuan',back:'Kembali',meal:'Pakan',drink:'Air',perch:'Tenggeran',
        fed:'makan',watered:'minum',soFar:'Kesejahteraan',watch:'Lihat makaw',name:'Beri nama',full:'Stok masih penuh.',
        busy:'Tunggu hingga makaw menjauh dari titik pemasangan.',wait:'Biarkan makaw makan dan minum.',ok:'Kedua makaw terawat',
        track:'MAKAW',home:'Aviari pertama',path:'Jalan ke aviari',claim:'Aviari siap dihuni',
        welcome:'Menunggu kedatangan',welcomeHint:'Aviari siap menyambut dua makaw.',
        claimHint:'Jalan dari gerbang sudah tersambung. Dua makaw menunggu.',
        funds:'Koin belum cukup. Pilih lokasi lain atau bangun sedikit demi sedikit.',
        stale:'Peta berubah. Periksa rute baru sebelum membangun.',
        access:'Belum ada jalan yang bisa dibangun dari gerbang.',
        capacity:'Batas pembangunan tercapai. Periksa bangunan yang bisa dipindah.',
        storage:'Belum tersimpan. Periksa detail simpanan lalu coba lagi.',
        saving:'Menyimpan…',paused:'Sedang dijeda. Lanjutkan untuk membangun atau merawat.',
        homeLabel:'Aviari',tiles:'petak baru',balance:'Sisa',now:'Saldo',route:'jalan',
        review:'Tinjau',cancel:'Batal',another:'Ubah',manual:'Pilih sendiri',confirm:'Bangun',
        collect:'Klaim',arrive:'Sambut 2 makaw',stay:'Tanpa zoom',accessTitle:'Buka akses',mark:'Emas menandai jalan baru. Hijau menandai aviari.'
    },
    en:{
        basics:'Food and water',together:'Kit',choose:'Buy separately',back:'Back',meal:'Food',drink:'Water',perch:'Perch',
        fed:'fed',watered:'drank',soFar:'Welfare',watch:'See macaws',name:'Name birds',full:'The container is full.',
        busy:'Wait for the macaws to move away from the installation point.',wait:'Give your macaws time to eat and drink.',ok:'Both macaws are thriving',
        track:'MACAWS',home:'Your first aviary',path:'Path to the aviary',claim:'The aviary is ready',
        welcome:'Waiting for arrival',welcomeHint:'Your aviary has room for two macaws.',
        claimHint:'The gate and aviary are connected. Two macaws are waiting.',
        funds:'You need more coins. Choose another spot or build one tile at a time.',
        stale:'The map changed. Check the new route before building.',
        access:'There is no clear path from the entrance.',
        capacity:'Building limit reached. Check which objects you can move.',
        storage:'Could not save. Check save details and try again.',
        saving:'Saving…',paused:'Paused. Resume to build or care for your animals.',
        homeLabel:'Aviary',tiles:'new tiles',balance:'Left',now:'Balance',route:'path',
        review:'Preview',cancel:'Cancel',another:'Change',manual:'Place manually',confirm:'Build',
        collect:'Claim',arrive:'Welcome 2 macaws',stay:'Skip zoom',accessTitle:'Make a path',mark:'Gold marks new paths. Green marks the aviary.'
    }
} as const;

export function mountStarterDock(root:HTMLElement,host:HTMLElement,signal:AbortSignal,
    run:(action:Exclude<Action,'choose'>,view:StarterView)=>void) {
    const dock=root.querySelector<HTMLElement>('[data-starter-dock]');
    if(!dock)return {sync:(_visible:boolean,_language:EntryLocale)=>{}};
    const title=dock.querySelector<HTMLElement>('[data-starter-title]')!;
    const tag=dock.querySelector<HTMLElement>('[data-starter-tag]')!;
    const info=dock.querySelector<HTMLElement>('[data-starter-info]')!;
    const note=dock.querySelector<HTMLElement>('[data-starter-note]')!;
    const actions=dock.querySelector<HTMLElement>('[data-starter-actions]')!;
    let separate=false,restoreAfterSave=false;
    let current:StarterView|null=null,language:EntryLocale='en',ready=false,started=false;
    const buttons=new Map<Action,HTMLButtonElement>();
    for(const id of ['review','confirm','claim','welcome','stay','another','manual','cancel','essentials','food','water','perch','claim-care','choose','look','names'] as const){
        const button=document.createElement('button');
        button.type='button';button.dataset.starterAction=id;
        button.hidden=true;
        button.addEventListener('keydown',event=>{
            if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault();
        },{signal});
        button.addEventListener('click',event=>{
            if(!current||button.disabled||button.hidden||event.detail>1)return;
            if(id==='choose'){
                separate=!separate;
                render();
                const option=separate?buttons.get('food'):buttons.get('essentials');
                if(option&&!option.hidden&&!option.disabled)option.focus({preventScroll:true});
                return;
            }
            run(id,current);
        },{signal});
        buttons.set(id,button);actions.append(button);
    }
    function render(){
        const paused=root.dataset.sessionPaused!=='false';
        if(ready&&!paused)started=true;
        if(!ready)started=false;
        const view=current;
        const hidden=!started||!ready||!view||view.stage==='care'&&!view.care||view.stage==='done';
        dock!.hidden=hidden;
        root.dataset.starterOpen=String(!hidden);
        if(hidden||!view)return;
        const c=copy[language],q=view.quote;
        const n=(value:number)=>formatNumber(value,language);
        const active=document.activeElement,refocus=dock!.contains(active);
        const lock=paused||view.saving;
        if(view.saving&&refocus)restoreAfterSave=true;
        const stage=view.stage;
        let focusKey:Action=stage==='claim'?'claim':stage==='welcome'?'welcome':view.preview?'confirm':'review';
        const selection:Partial<Record<Action,string>>={};
        let message='',headline:string=c.accessTitle;
        const care=view.care;
        if(stage!=='care')separate=false;
        if(care){
            const {essentials,food,water,perch}=care.offers;
            headline=care.ready?c.ok:c.basics;
            const animals=care.names.filter(Boolean).join(' & ');
            const progress=care.fed+'/2 '+c.fed+' · '+care.watered+'/2 '+c.watered;
            message=animals?animals+' · '+progress:progress;
            if(care.ready){
                selection['claim-care']=language==='id'?'Buka bunga aviari':'Unlock aviary flowers';
                focusKey='claim-care';
            }else if(separate){
                selection.food=c.meal+' '+(food.total?n(food.total)+' ZC':'✓');
                selection.water=c.drink+' '+(water.total?n(water.total)+' ZC':'✓');
                if(perch.total)selection.perch=c.perch+' '+n(perch.total)+' ZC';
                selection.choose=c.back;
                message=c.meal+' '+n(care.food)+' · '+c.drink+' '+n(care.water);
                focusKey=food.total?'food':water.total?'water':'choose';
            }else if(essentials.total){
                selection.essentials=view.saving?c.saving:c.together+' '+n(essentials.total)+' ZC';
                message=essentials.lines.map(item=>{
                    const label=item.kind==='food'?c.meal:c.drink;
                    return (item.action==='place'?(language==='id'?'Wadah ':'Bowl '):'')+label.toLowerCase()+' '+n(item.cost);
                }).join(' + ')+' ZC';
                selection.choose=c.choose;
                focusKey='essentials';
            }else{
                if(perch.total)selection.perch=c.perch+' '+n(perch.total)+' ZC';
                selection.choose=c.choose;
                selection.look=root.dataset.zooScope==='macaw-aviary'?
                    (language==='id'?'Lihat seluruh zoo':'See whole zoo'):c.watch;
                message+=' · '+c.soFar+' ≥'+care.threshold+' · '+care.streak+'/'+care.seconds+' s';
                focusKey=perch.total?'perch':'look';
            }
            if(!separate)selection.names=c.name;
        }else if(stage==='claim'){
            headline=c.claim;message=c.claimHint;
            selection.claim=c.collect+' +'+n(view.reward)+' ZC';
        }else if(stage==='welcome'){
            headline=c.welcome;message=c.welcomeHint;
            selection.welcome=c.arrive;
            selection.stay=c.stay;
        }else if(q){
            headline=q.habitatCost?c.home:c.path;
            const price=n(q.total)+' ZC';
            const parts=q.habitatCost?[c.homeLabel+' '+n(q.habitatCost)]:[];
            if(q.missing.length)parts.push(n(q.missing.length)+' '+c.tiles+' × '+n(q.pathCost/q.missing.length));
            message=parts.join(' + ')+' · '+(q.after<0?c.now+' '+n(q.before):c.balance+' '+n(q.after))+' ZC';
            if(view.preview){
                selection.confirm=view.saving?c.saving:c.confirm+' '+price;
                if(q.alternatives)selection.another=c.another;
                selection.cancel=c.cancel;
            }else{
                selection.review=c.review+' '+price;
                selection.manual=c.manual;
            }
        }else{
            message=c.access;
            selection.manual=c.manual;
        }
        const offer=care?.offers.essentials;
        const warning=paused?c.paused:view.error?c[view.error]:q&&q.after<0?c.funds:
            offer?.total&&!separate&&!care?.ready?(offer.blocked?c.busy:offer.after<0?c.funds:''):'';
        const step=stage==='claim'?2:stage==='welcome'?3:1;
        dock!.dataset.step=stage;dock!.dataset.preview=String(view.preview);
        tag.textContent=care?c.track+' · Q02':c.track+' · '+step+'/3';
        title.textContent=headline;info.textContent=message;
        note.textContent=warning;note.hidden=!warning;
        for(const [id,button] of buttons){
            const label=selection[id];
            button.hidden=!label;
            if(!label)continue;
            button.textContent=label;
            button.dataset.main=String(id===focusKey);
            const item=care&&(id==='essentials'||id==='food'||id==='water'||id==='perch')?care.offers[id]:null;
            button.disabled=view.saving||paused&&id!=='look'&&id!=='choose'||Boolean(id==='confirm'&&q&&q.after<0)||Boolean(item&&(!item.total||item.after<0||item.blocked));
            if(id==='confirm'&&q?.habitatCost)button.title=c.mark;else button.removeAttribute('title');
        }
        if(!lock){
            const shouldRestore=restoreAfterSave&&active===document.body||refocus&&active instanceof HTMLButtonElement&&(active.hidden||active.disabled);
            restoreAfterSave=false;
            if(shouldRestore){
                const next=buttons.get(focusKey);
                const first=next&&!next.hidden&&!next.disabled?next:[...buttons.values()].find(b=>!b.hidden&&!b.disabled);
                first?.focus({preventScroll:true});
            }
        }
    }
    host.addEventListener('scene-starter-change',event=>{
        current=(event as CustomEvent<StarterView|null>).detail;
        render();
    },{signal});
    const watch=new MutationObserver(render);
    watch.observe(root,{attributes:true,attributeFilter:['data-session-paused','data-zoo-scope']});
    root.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||!current?.preview||current.saving||dock.hidden||root.querySelector('dialog[open]'))return;
        event.preventDefault();
        run('cancel',current);
    },{signal});
    signal.addEventListener('abort',()=>{watch.disconnect();dock.hidden=true;delete root.dataset.starterOpen;},{once:true});
    return {sync(visible:boolean,locale:EntryLocale){ready=visible;language=locale;render();}};
}
