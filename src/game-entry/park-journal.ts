import {moment,type Stamp} from '../game/park/journal.ts';
import {albumAccess,type Gallery} from '../game/persistence/album.ts';
import {actionText} from '../game/park/field-notes.ts';
import type {ResidentView} from '../game/park/residents.ts';
import type {ParkUI} from './park-panel.ts';
import {takePhoto} from './park-camera.ts';
import {openBook} from './park-album.ts';

type Lang='id'|'en';
const messages={
    saving:['Menyimpan…','Saving…'],
    note:['Masuk jurnal.','Note saved.'],
    success:['Foto & catatan tersimpan.','Photo & note saved.'],
    full:['Catatan tersimpan. Album penuh, hapus satu foto.','Note saved. Album full, delete a photo.'],
    unavailable:['Catatan tersimpan. Periksa ruang album di perangkat.','Note saved. Check storage for photos.'],
    camera:['Catatan tersimpan. Gambar gagal diambil.','Note saved. Could not capture the picture.'],
    storage:['Gagal menyimpan. Cek ruang dan coba lagi.','Save failed. Check storage and retry.'],
    stale:['Momen berubah. Coba lagi.','Moment changed. Try again.'],
    paused:['Lanjutkan untuk mencatat.','Resume to record.']
};

export function mountJournal(root:HTMLElement,people:HTMLDetailsElement,actions:HTMLElement,hooks:ParkUI,
    signal:AbortSignal,jump:(id:string)=>void){
    const panel=document.createElement('details');
    panel.dataset.journal='';panel.hidden=true;people.after(panel);
    const book=openBook(panel,signal);
    const suggest=document.createElement('button'),record=document.createElement('button'),snap=document.createElement('button');
    suggest.type=record.type=snap.type='button';
    suggest.dataset.moment='';record.dataset.record='';snap.dataset.shutter='';
    const toast=document.createElement('span'),result=document.createElement('p');
    toast.dataset.cameraStatus=result.dataset.journalStatus='';
    result.setAttribute('role','status');toast.setAttribute('aria-hidden','true');
    snap.hidden=toast.hidden=true;
    hooks.viewport.append(snap,toast);
    people.before(suggest);suggest.hidden=true;
    actions.after(record,result);
    let featured:ResidentView|null=null,target:ResidentView|undefined;
    let lang:Lang='id',busy=false,message:keyof typeof messages|null=null,notice=0;
    let last='',point:{x:number;y:number}|null=null;
    const name=(a:ResidentView)=>a.label||a.name;
    const language=()=>root.lang==='en'?'en':'id';
    function display(){
        if(signal.aborted)return;
        const i=lang==='id'?0:1,block=hooks.blocked();
        const disabled=busy||!!block||!target?.home;
        if(record.disabled!==disabled)record.disabled=disabled;
        if(snap.disabled!==disabled)snap.disabled=disabled;
        const hint=busy?'saving':message;
        const line=hint?messages[hint][i]:'';
        if(line!==result.textContent){
            toast.textContent=result.textContent=line;
            toast.dataset.result=result.dataset.result=hint??'';
        }
        const hide=!point||!line;
        if(toast.hidden!==hide)toast.hidden=hide;
        if(snap.hidden===!!point)snap.hidden=!point;
    }
    function update(locale:Lang,all:ResidentView[],a:ResidentView|undefined){
        const id=locale==='id',i=id?0:1;
        lang=locale;
        if(a?.id!==target?.id&&!busy)message=null;
        target=a;
        const v=hooks.journal();
        panel.hidden=people.hidden&&!v.entries.length;
        if(!panel.hidden)book.update(v,all,lang);
        const active=moment(all,featured??undefined);
        featured=active??all.find(r=>r.home)??null;
        const key=[lang,featured?.id,featured?.label,featured?.action,!!active,a?.id,a?.label,a?.home,busy].join('/');
        if(last!==key){
            last=key;
            suggest.hidden=!featured;
            if(featured){
                suggest.textContent=(id?'Lihat ':'Watch ')+name(featured)+' '+actionText[featured.action][i]+' →';
                suggest.dataset.moment=featured.id;
                suggest.disabled=busy;
            }
            record.textContent=id?'Catat di jurnal':'Record in journal';
            snap.textContent=id?'Foto':'Photo';
            if(a){
                snap.setAttribute('aria-label',(id?'Foto ':'Photograph ')+name(a));
                snap.dataset.shutter=a.id;
            }
        }
        display();
    }
    async function save(withPicture:boolean){
        if(busy||hooks.blocked()||!target?.home||withPicture&&!point)return;
        const subject=target.id;
        if(withPicture)hooks.redraw();
        if(withPicture&&(!point||target?.id!==subject))return;
        const resident=hooks.residents().find(r=>r.id===subject);
        if(!resident?.home)return;
        const {command,operation}=hooks.view();
        const {tick,slot,album}=hooks.journal();
        const canvas=hooks.viewport.querySelector('canvas');
        const frame=withPicture&&canvas&&point?takePhoto(canvas,point):null;
        const stamp:Stamp={subject,action:resident.action,command,operation,tick,picture:frame?.id??null};
        window.clearTimeout(notice);
        busy=true;message=null;display();
        try{
            const status=await hooks.submit(stamp);
            if(status!=='ok'){message=status==='storage'||status==='paused'?status:'stale';return}
            message=withPicture?'camera':'note';
            let data:Gallery|null=null;
            if(frame){
                data=await albumAccess({slot,album:album??frame.id},{insert:{image:frame.image,stamp}});
                message=data.status==='ready'?'success':data.status;
            }
            if(signal.aborted)return;
            book.update(hooks.journal(),hooks.residents(),language());
            book.saved(data);
        }catch{message='storage'}
        finally{
            busy=false;
            if(!signal.aborted){
                last='';update(language(),hooks.residents(),target);
                notice=window.setTimeout(()=>{message=null;display()},5200);
            }
        }
    }
    suggest.addEventListener('click',()=>{if(featured&&!busy)jump(featured.id)},{signal});
    snap.addEventListener('click',()=>void save(true),{signal});
    record.addEventListener('click',()=>void save(false),{signal});
    signal.addEventListener('abort',()=>{
        window.clearTimeout(notice);suggest.remove();panel.remove();snap.remove();toast.remove();
    },{once:true});
    return {
        update,
        project(next:typeof point){
            if(Boolean(next)===Boolean(point)){point=next;return}
            point=next;display();
        }
    };
}
