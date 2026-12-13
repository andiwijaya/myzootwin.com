import type { ZooOverview } from '../game/core/zoo-overview.ts';
import type { HabitatKind } from '../game/core/species.ts';
import type { ElephantCareSceneView } from '../game/render3d/elephant-care-preview.ts';
import type { ElephantMissionSceneView } from './elephant-mission-panel.ts';
import type { ZebraCareSceneView } from './zebra-care-panel.ts';
import type { ZebraMissionSceneView } from './zebra-mission-panel.ts';
import type { GiraffeSceneView } from './giraffe-panel.ts';
import type { LionSceneView } from './lion-panel.ts';
import type { FoodView } from '../game/animals/feeding.ts';
import type { MissionView } from '../game/missions/engine.ts';
import type { EconomyView } from '../game/economy/spending.ts';
import type { EntryLocale } from './locale.ts';
import { PRICES } from '../game/economy/prices.ts';
import { zooUiCopy, zooDestinations } from './zoo-ui-copy.ts';
import { lockReason, priority, supplyType, urgent, type Supply, type Choice } from './priority.ts';
import { scrollHudTarget } from './hud-layout.ts';
import { formatNumber } from './i18n-format.ts';

type Actions={
    elephant:(q:{id:string;revision:number;command:number})=>void;
    reward:(q:{id:NonNullable<ElephantMissionSceneView['currentId']>;command:number})=>void;
    mission:(q:{id:NonNullable<MissionView['currentId']>;command:number})=>void;
    macaw:(resource:'food'|'water',revision:number)=>void;
};
type Missions={command:number;completed:number;rows:readonly {id:string;status:string;coins?:number}[]};
const copy={
    id:{
        water:'Air minum',food:'Pakan',pond:'Kolam mandi',scent:'Aroma',enrichment:'Pengayaan',
        urgent:'Perlu perhatian',supplies:'Persediaan',ready:'Hadiah siap',guide:'Tujuan aktif',
        care:'Lanjut rawat',build:'Bangun',watch:'Lihat satwa',exit:'Kembali ke peta',
        fill:'Isi ulang',claim:'Klaim',details:'Buka misi',full:'Stok penuh',left:'tersisa',
        paused:'Sedang dijeda. Lanjut bermain untuk merawat atau mengambil hadiah.',
        wait:'Tunggu sampai tindakan sebelumnya tersimpan.',funds:'Koin belum cukup untuk isi ulang ini.',
        log:'Riwayat',complete:'misi selesai',empty:'Habis',habitat:'Kunjungi',scope:'Sambut satwa pertama untuk membuka mode ini.',
        goals:['Hubungkan habitat ke gerbang','Pastikan semua satwa makan dan minum','Amati perilaku satwa','Jaga kesejahteraan dan sambut tamu'],
        macaw:['Hubungkan aviari ke gerbang','Rawat kedua makaw','Sambut pengunjung pertama','Buat suaka berkembang']
    },
    en:{
        water:'Drinking water',food:'Food',pond:'Bathing pool',scent:'Scent',enrichment:'Enrichment',
        urgent:'Needs attention',supplies:'Supplies',ready:'Reward ready',guide:'Current goal',
        care:'Resume care',build:'Build',watch:'See animals',exit:'Back to map',
        fill:'Refill',claim:'Claim',details:'View mission',full:'Full',left:'left',
        paused:'Paused. Resume to care for animals or claim rewards.',
        wait:'Wait until your previous action is saved.',funds:'Not enough coins for this refill.',
        log:'History',complete:'missions completed',empty:'Empty',habitat:'Visit',scope:'Welcome your first animals to open this view.',
        goals:['Connect the habitat to the gate','Feed and water every resident','Observe animal behaviour','Keep the animals thriving and welcome guests'],
        macaw:['Connect the aviary to the gate','Care for both macaws','Welcome your first guests','Grow your sanctuary']
    }
} as const;

export function mountPriorityDock(root:HTMLElement,host:HTMLElement,signal:AbortSignal,actions:Actions){
    const dock=root.querySelector<HTMLElement>('[data-priority-dock]');
    if(!dock||root.dataset.mapFirst!=='true')return {sync(_ready:boolean,_locale:EntryLocale){}};
    const button=dock.querySelector<HTMLButtonElement>('[data-priority-action]')!;
    const name=dock.querySelector<HTMLElement>('[data-starter-tag]')!;
    const headline=dock.querySelector<HTMLElement>('[data-starter-title]')!;
    const status=dock.querySelector<HTMLElement>('[data-starter-info]')!;
    const note=dock.querySelector<HTMLElement>('[data-starter-note]')!;
    const care=root.querySelector<HTMLButtonElement>('[data-intent-care]')!;
    const see=root.querySelector<HTMLButtonElement>('[data-intent-see]')!;
    const exit=root.querySelector<HTMLButtonElement>('[data-watch-exit]')!;
    const history=root.querySelector<HTMLDetailsElement>('[data-zoo-history]')!;
    const log=history.querySelector('ol')!;
    const text=(node:Element,value:string)=>{if(node.textContent!==value)node.textContent=value;};
    const home='macaw-aviary',grove='elephant-grove',savanna='lion-savanna',plains='giraffe-plains',herd='zebra-grasslands';
    const stocks=new Map<HabitatKind,{command:number;resources:readonly Supply[]}>();
    const goals=new Map<HabitatKind,Missions>();
    const pending=new Set<string>(),editing=new Set<string>();
    let food:FoodView|undefined,water:FoodView|undefined;
    let occupied:HabitatKind[]=[];
    const prompt=document.createElement('p');
    prompt.hidden=true;prompt.dataset.watchPrompt='';prompt.setAttribute('role','status');
    see.after(prompt);
    let elephant:ElephantMissionSceneView|undefined,birds:MissionView|undefined;
    let ready=false,locale:EntryLocale='id',balance=0,scheduled=false,watch=false;
    let selected:Choice|null=null,historyKey='',lastPointer='',lastTime=-Infinity;
    const scope=()=>zooDestinations.find(k=>k===root.dataset.zooScope)??null;
    const focus=(kind:HabitatKind|'zoo')=>root.querySelector<HTMLButtonElement>('[data-zoo-destination="'+kind+'"]')?.click();
    const paused=()=>root.dataset.sessionPaused!=='false';
    const set=(s:Set<string>,k:string,active?:boolean)=>{if(active)s.add(k);else s.delete(k);};
    function choices(){
        const items:Choice[]=[];
        for(const kind of zooDestinations){
            const store=stocks.get(kind);
            if(store)for(const r of store.resources)items.push({...r,home:kind,action:'refill',command:store.command});
            const group=goals.get(kind);
            const active=group?.rows.find(r=>r.status==='ready'||r.status==='active');
            if(active&&group)items.push({home:kind,id:active.id,command:group.command,coins:active.coins??0,
                action:active.status==='ready'?'claim':'guide'});
        }
        for(const kind of ['food','water'] as const){
            const v=kind==='food'?food:water;
            if(v?.exists&&birds)items.push({...v,kind,home,id:kind,action:'refill',command:birds.command,
                refillPrice:kind==='food'?PRICES.foodRefill:PRICES.waterRefill});
        }
        return items;
    }
    function updateHistory(){
        const entries=zooDestinations.flatMap(k=>(goals.get(k)?.rows??[]).filter(x=>x.status==='claimed')
            .map(x=>x.id+' · '+zooUiCopy[locale].names[k]+(x.coins?' · +'+x.coins+' ZC':'')));
        const key=locale+entries.join('/');
        if(historyKey===key)return;
        historyKey=key;
        history.hidden=entries.length===0;
        const c=copy[locale];
        text(history.querySelector('summary')!,c.log+' · '+entries.length+' '+c.complete);
        log.replaceChildren(...entries.map(x=>{const li=document.createElement('li');li.textContent=x;return li;}));
    }
    function render(){
        if(signal.aborted)return;
        const c=copy[locale];
        text(care,c.care);text(see,c.watch);text(exit,c.exit);
        if(!prompt.hidden){
            if(occupied.length)prompt.hidden=true;
            else text(prompt,c.scope);
        }
        updateHistory();
        const item=priority(choices(),scope());
        const urgentNeed=item?.action==='refill'&&urgent(item);
        const starter=root.dataset.starterOpen==='true';
        const inGuide=starter&&(!urgentNeed||item.home===home);
        const enabled=ready&&!watch&&!inGuide&&!editing.size&&
            (root.dataset.sessionPaused==='false'||root.querySelector('[data-map-control]')?.hasAttribute('aria-pressed'));
        const active=enabled&&Boolean(item);
        selected=active?item:null;
        dock!.hidden=!active;
        root.dataset.priorityOpen=String(active);
        root.dataset.watching=String(watch);
        exit.hidden=!watch;
        if(!item||!active)return;
        const habitat=zooUiCopy[locale].names[item.home];
        if(dock!.dataset.home!==item.home){
            dock!.dataset.home=item.home;
            const icon=root.querySelector('[data-zoo-destination="'+item.home+'"] svg');
            if(icon)dock!.querySelector('.creek-medallion')?.replaceChildren(icon.cloneNode(true));
        }
        const n=(v:number)=>formatNumber(v,locale);
        const reason=lockReason(item,paused(),pending.size>0,balance);
        dock!.dataset.urgency=urgentNeed?'high':'normal';
        dock!.dataset.source=item.id;
        button.dataset.priorityAction=item.action;
        button.disabled=Boolean(reason);
        if(item.action==='refill'){
            text(name,habitat+' · '+(urgentNeed?c.urgent:c.supplies));
            const queue=stocks.get(item.home)?.resources.filter(v=>v.kind===item.kind)??[];
            const index=queue.length>1?' '+(queue.findIndex(v=>v.id===item.id)+1):'';
            text(headline,c[supplyType(item)]+index+' · '+n(item.stock)+'/'+n(item.capacity));
            text(status,(item.stock===0?c.empty+' · ':'')+n(balance)+' ZC');
            text(button,c.fill+' '+n(item.refillPrice)+' ZC');
        }else{
            const reward=item.action==='claim';
            const step=Number(item.id.slice(-1))-1;
            text(name,habitat+' · '+item.id);
            text(headline,(item.home===home?c.macaw:c.goals)[step]??item.id);
            text(status,reward?c.ready:c.guide);
            text(button,reward?c.claim+(item.coins?' +'+n(item.coins)+' ZC':''):c.details);
        }
        text(note,reason?c[reason]:'');
        note.hidden=!reason;
    }
    function request(){
        if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;render();});}
    }
    function listen<T>(event:string,receive:(v:T)=>void){
        host.addEventListener('scene-'+event+'-change',e=>{receive((e as CustomEvent<T>).detail);request();},{signal});
    }
    listen<ZooOverview>('zoo-overview',v=>{occupied=v.habitats.filter(h=>h.animals>0).map(h=>h.kind);});
    listen<EconomyView>('economy',v=>balance=v.balance);
    listen<FoodView>('food',v=>{food=v;set(editing,'food',v.preview);});
    listen<FoodView>('water',v=>{water=v;set(editing,'water',v.preview);});
    listen<{preview:boolean}>('perch',v=>set(editing,'perch',v.preview));
    listen<{active:boolean}>('placement',v=>set(editing,'placement',v.active));
    listen<MissionView>('missions',v=>{birds=v;goals.set(home,v);});
    listen<ElephantCareSceneView>('elephant-care',v=>{
        stocks.set(grove,{command:v.command,resources:[...v.feeders,...(v.water?[v.water]:[]),...(v.pond?[v.pond]:[])]});
        set(editing,grove,v.preview.active);
    });
    listen<ElephantMissionSceneView>('elephant-missions',v=>{
        elephant=v;goals.set(grove,v);set(pending,'elephant-missions',v.busy);
    });
    listen<ZebraCareSceneView>('zebra-care',v=>{
        stocks.set(herd,v);set(pending,herd,v.busy);set(editing,herd,v.preview?.active);
    });
    listen<ZebraMissionSceneView>('zebra-mission',v=>{
        goals.set(herd,v);set(pending,'zebra-mission',v.busy);
    });
    listen<LionSceneView>('lion',v=>{
        stocks.set(savanna,v.care);goals.set(savanna,v.missions);
        set(pending,savanna,v.busy);set(editing,savanna,v.preview?.active);
    });
    listen<GiraffeSceneView>('giraffe',v=>{
        stocks.set(plains,v.care);goals.set(plains,v.missions);
        set(pending,plains,v.busy);set(editing,plains,v.preview?.active);
    });
    function showPanel(tab:'missions'|'care',kind:HabitatKind|null){
        root.dispatchEvent(new CustomEvent('hud-reveal',{detail:tab}));
        const section=root.querySelector<HTMLElement>('[data-hud-pane="'+tab+'"]');
        const target=section?.querySelector<HTMLElement>('[data-focus-kind="'+kind+'"]:not([hidden])')??section;
        if(!target)return;
        target.tabIndex=-1;target.focus({preventScroll:true});
        scrollHudTarget(target,'start');
    }
    const signature=(item:Choice|null)=>item?[item.action,item.home,item.id,item.command,item.action==='refill'?item.revision:''].join('/'):'';
    const emit=(event:string,detail:object)=>host.dispatchEvent(new CustomEvent('scene-'+event+'-command',{detail}));
    button.addEventListener('pointerdown',()=>{lastPointer=signature(selected);},{signal});
    button.addEventListener('pointercancel',()=>{lastPointer='';},{signal});
    button.addEventListener('keydown',event=>{
        lastPointer='';
        if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault();
    },{signal});
    button.addEventListener('click',event=>{
        const prior=lastPointer||signature(selected);
        lastPointer='';
        render();
        const item=selected;
        if(!item||prior!==signature(item)||button.disabled||event.detail>1||root.querySelector('dialog[open]'))return;
        if(item.action==='guide'){showPanel('missions',item.home);return;}
        const now=performance.now();
        if(now-lastTime<450)return;
        lastTime=now;
        const {id,command}=item;
        if(item.action==='refill'){
            const q={id,command,revision:item.revision};
            if(item.home===home)actions.macaw(item.kind==='water'?'water':'food',item.revision);
            else if(item.home===grove)actions.elephant(q);
            else emit(item.home===herd?'zebra-care':item.home===savanna?'lion':'giraffe',{action:'refill',...q});
        }else if(item.home===home){
            if(birds?.currentId&&birds.currentId===id)actions.mission({id:birds.currentId,command});
        }else if(item.home===grove){
            if(elephant?.currentId&&elephant.currentId===id)actions.reward({id:elephant.currentId,command});
        }else if(item.home===herd)emit('zebra-mission',{id,command});
        else emit(item.home===plains?'giraffe':'lion',{action:'mission',id,command});
        request();
    },{signal});
    care.addEventListener('click',()=>{
        const global=priority(choices().filter(c=>c.action==='refill'),null);
        const target=scope()??global?.home??null;
        if(!scope()&&target)focus(target);
        render();
        const action=root.querySelector<HTMLElement>('[data-priority-dock]:not([hidden]) [data-priority-action="refill"]:enabled, [data-starter-dock][data-step="care"]:not([hidden]) button[data-main="true"]:not([hidden]):enabled');
        if(action){action.focus({preventScroll:true});scrollHudTarget(host);}
        else showPanel('care',target);
    },{signal});
    function finishWatch(){
        if(!watch)return;
        watch=false;render();host.focus({preventScroll:true});
    }
    see.addEventListener('click',()=>{
        if(!occupied.length){
            text(prompt,copy[locale].scope);prompt.hidden=false;
            return;
        }
        const current=scope();
        if(!current||!occupied.includes(current))focus(occupied[0]);
        root.dispatchEvent(new Event('hud-input-cancel'));
        watch=true;render();scrollHudTarget(host);host.focus({preventScroll:true});
    },{signal});
    exit.addEventListener('click',finishWatch,{signal});
    root.addEventListener('keydown',event=>{
        if(event.key==='Escape'&&watch&&!root.querySelector('dialog[open]')){
            event.preventDefault();event.stopPropagation();finishWatch();
        }
    },{signal,capture:true});
    const monitor=new MutationObserver(request);
    monitor.observe(root,{attributes:true,attributeFilter:['data-session-paused','data-zoo-scope','data-starter-open']});
    signal.addEventListener('abort',()=>{
        monitor.disconnect();exit.hidden=true;dock.hidden=true;prompt.remove();
        delete root.dataset.priorityOpen;delete root.dataset.watching;
    },{once:true});
    return {sync(active:boolean,language:EntryLocale){
        ready=active;locale=language;
        if(!active)watch=false;
        request();
    }};
}
