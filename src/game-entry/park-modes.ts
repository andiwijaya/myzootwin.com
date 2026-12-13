import {isParkSlot,PARK_SLOTS,type ParkSlot} from '../game/core/park-state.ts';
import {modeNames,startingCapital,challengeTicks,type ModeView} from '../game/park/modes.ts';
import {scrollHudTarget} from './hud-layout.ts';

type Language='id'|'en';
export function selectedMode(search:string):ParkSlot{
    const modes=new URLSearchParams(search).getAll('mode');
    return modes.length===1&&isParkSlot(modes[0])?modes[0]:'career';
}
export function channelFor(slot:ParkSlot){
    return 'myzootwin-progress-v1'+(slot==='career'?'':'-'+slot);
}
export function modeLink(href:string,slot:ParkSlot){
    const next=new URL(href);
    next.searchParams.delete('mode');
    if(slot!=='career')next.searchParams.set('mode',slot);
    return next.href;
}
const minutes=challengeTicks/600;
const details={
    career:['Rawat makaw pertamamu. Bangun kebun, sambut tamu dan buka Safari Malam di level 30.',
        'Care for your first macaws, welcome guests and unlock Night Safari at level 30.'],
    sandbox:['Bangun bebas di 16 lahan lewat Tata taman. Semua koleksi gratis. Biaya operasional dan misi awal tetap berlaku.',
        'Build freely on 16 plots with Plan park. All collections are free. Operations and starter missions still use coins.'],
    challenge:[startingCapital+' ZC · Klaim Q03 sebelum '+minutes+' menit simulasi habis. Selesaikan Q01 dan Q02, terima tiga tamu dan tunggu satu pengamatan. Jeda menghentikan waktu. Kecepatan 10× juga mempercepat batas waktu.',
        startingCapital+' ZC · Claim Q03 within '+minutes+' simulation minutes. Finish Q01 and Q02, admit three guests and wait for a viewing. Pausing stops the clock. Playing at 10× speeds it up.'],
    explorer:['Jelajahi 9 zona dan potret 28 jenis satwa untuk album. Tim kebun mengurus pakan dan air.',
        'Tour 9 zones and photograph 28 species for your album. The park team handles food and water.']
};
export function roundText(round:NonNullable<ModeView['round']>,lang:Language){
    const id=lang==='id',pad=(n:number)=>String(n).padStart(2,'0');
    const title=round.result==='won'?(id?'Berhasil':'Won'):round.result==='expired'?(id?'Waktu habis':'Time up'):
        pad(Math.floor(round.left/60))+':'+pad(round.left%60);
    const score=(id?'Tamu ':'Guests ')+Math.min(3,round.admissions)+'/3 · '+(id?'Pengamatan ':'Viewing ')+Number(round.watched)+'/1';
    return {title,body:title+' · '+score+(round.result==='playing'?' · '+(id?'Klaim Q03':'Claim Q03'):
        (id?' · Tetap bermain atau ulangi tantangan di sini.':' · Keep playing or replay the challenge here.'))};
}

type Controls={save:()=>Promise<boolean>;pause:()=>void;signal:AbortSignal};
export function mountModes(root:HTMLElement,slot:ParkSlot,{save,pause,signal}:Controls){
    root.dataset.parkMode=slot;
    const opener=root.querySelector<HTMLButtonElement>('[data-mode-open]')!;
    const label=opener.querySelector('strong')!,timer=opener.querySelector('span')!;
    const dialog=root.querySelector<HTMLDialogElement>('[data-park-modes]')!;
    const shortcut=root.querySelector<HTMLButtonElement>('[data-mode-action]')!;
    const heading=dialog.querySelector('h2')!,info=dialog.querySelector('p')!;
    const replay=dialog.querySelector<HTMLButtonElement>('[data-mode-replay]')!;
    const note=dialog.querySelector<HTMLElement>('[role=status]')!;
    const close=dialog.querySelector<HTMLButtonElement>('[data-mode-close]')!;
    let busy=false,index=0;
    const options=PARK_SLOTS.map(mode=>{
        const card=document.createElement('button'),title=document.createElement('strong'),body=document.createElement('span');
        card.type='button';card.dataset.modeChoice=mode;card.append(title,body);
        dialog.querySelector('section')!.append(card);
        if(mode===slot)card.setAttribute('aria-current','true');
        card.addEventListener('click',()=>void change(mode),{signal});
        return {mode,card,title,body};
    });
    async function change(mode:ParkSlot){
        if(busy)return;
        if(mode===slot){dialog.close();return}
        busy=true;
        note.textContent=index?'Checking save…':'Memeriksa simpanan…';
        const safe=await save().catch(()=>false);
        busy=false;
        if(signal.aborted||!dialog.open)return;
        if(!safe){
            note.textContent=index?'Finish saving this park or resolve its save warning before switching.':
                'Selesaikan penyimpanan atau atasi peringatan simpan sebelum pindah mode.';
            return;
        }
        window.location.assign(modeLink(window.location.href,mode));
    }
    opener.hidden=false;
    opener.addEventListener('click',()=>{
        if(dialog.open||busy)return;
        note.textContent='';
        root.dispatchEvent(new Event('hud-input-cancel'));
        dialog.showModal();pause();
        heading.focus({preventScroll:true});
        dialog.scrollTop=0;
    },{signal});
    close.addEventListener('click',()=>dialog.close(),{signal});
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()},{signal});
    dialog.addEventListener('close',()=>{pause();opener.focus({preventScroll:true})},{signal});
    replay.addEventListener('click',()=>{
        const reset=root.querySelector<HTMLButtonElement>('[data-reset-review]');
        if(!reset||reset.hidden||reset.disabled||busy){
            note.textContent=index?'Check save status first.':'Periksa status simpan dahulu.';
            return;
        }
        dialog.close();reset.click();
    },{signal});
    shortcut.addEventListener('click',()=>openModeTools(root,slot),{signal});
    return {
        update(lang:Language){
            const id=lang==='id',i=index=id?0:1;
            heading.textContent=id?'Pilih mode bermain':'Choose a game mode';
            label.textContent=modeNames[slot][i];
            opener.title=heading.textContent;
            opener.setAttribute('aria-label',heading.textContent+' · '+label.textContent);
            info.textContent=id?'Setiap mode punya simpanan dan album sendiri di browser ini. Kembali kapan saja untuk melanjutkan.':
                'Each mode has its own save and album in this browser. Come back any time to continue.';
            close.textContent=id?'Tutup':'Close';
            replay.textContent=id?'Ulangi tantangan':'Replay challenge';
            shortcut.hidden=slot!=='sandbox'&&slot!=='explorer';
            shortcut.textContent=slot==='sandbox'?(id?'Tata taman':'Plan park'):(id?'Zona satwa':'Wildlife zones');
            for(const {mode,title,body} of options){
                title.textContent=modeNames[mode][i]+(mode===slot?(id?' · Aktif':' · Current'):'');
                body.textContent=details[mode][i];
            }
            if(slot!=='challenge')timer.hidden=true;
        },
        dispose(){
            if(dialog.open)dialog.close();
            for(const {card} of options)card.remove();
            opener.hidden=shortcut.hidden=true;
            delete root.dataset.parkMode;
        }
    };
}
export function openModeTools(root:HTMLElement,slot:ParkSlot){
    const tour=slot==='explorer';
    root.dispatchEvent(new CustomEvent('hud-reveal',{detail:tour?'care':'build'}));
    const panel=root.querySelector<HTMLDetailsElement>('[data-zones]');
    const toggle=root.querySelector<HTMLButtonElement>('[data-park-toggle]');
    if(tour&&panel)panel.open=true;
    if(!tour&&toggle?.getAttribute('aria-expanded')==='false')toggle.click();
    const first=tour?panel?.querySelector('select'):root.querySelector<HTMLElement>('[data-park-editor]:not([hidden]) select')??toggle;
    requestAnimationFrame(()=>{
        first?.focus({preventScroll:true});
        scrollHudTarget(tour?panel:toggle);
    });
}
export function paintRound(root:HTMLElement,mode:ModeView,lang:Language){
    if(!mode.round)return;
    const timer=root.querySelector<HTMLElement>('[data-mode-open] span');
    const result=root.querySelector<HTMLElement>('[data-mode-result]');
    const replay=root.querySelector<HTMLElement>('[data-mode-replay]');
    const {title,body}=roundText(mode.round,lang);
    if(timer&&timer.textContent!==title){timer.hidden=false;timer.textContent=title;timer.dataset.finish=mode.round.result}
    if(result&&result.textContent!==body){result.hidden=false;result.textContent=body}
    if(replay)replay.hidden=mode.round.result==='playing';
}
