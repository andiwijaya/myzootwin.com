import {isParkSlot,type ParkSlot} from '../core/park-state.ts';
import {validToken,type Stamp} from '../park/journal.ts';
import {actionText} from '../park/field-notes.ts';
import {safe,shape} from '../park/catalog.ts';

export const ALBUM_DATABASE='myzootwin-local-pictures';
export const ALBUM_LIMIT=12,MAX_BYTES=120*1024;
export interface Photograph {stamp:Stamp;image:Blob}
export type AlbumKey={slot:ParkSlot;album:string};
type Write={insert:Photograph}|{remove:string};
export type AlbumStatus='ready'|'full'|'unavailable';
export interface Gallery {status:AlbumStatus;items:Photograph[]}
const empty=():Gallery=>({status:'unavailable',items:[]});

function validPhoto(v:Photograph){
    if(!shape(v,'image,stamp')||!shape(v.stamp,'action,command,operation,picture,subject,tick'))return false;
    const {stamp:s,image}=v;
    return validToken(s.picture)&&safe(s.command,1)&&safe(s.operation,1)&&safe(s.tick)&&
        typeof s.subject==='string'&&s.subject.length<100&&typeof s.action==='string'&&Object.hasOwn(actionText,s.action)&&
        image instanceof Blob&&['image/jpeg','image/webp'].includes(image.type)&&image.size>0&&image.size<=MAX_BYTES;
}

/** Never upgrade or write the checkpoint database to store pictures.
 * Each roll is isolated by slot plus the first successful camera token.
 * Read capacity and append in one IndexedDB transaction across tabs. */
export function albumAccess(key:AlbumKey,write?:Write,factory?:IDBFactory):Promise<Gallery>{
    return new Promise(resolve=>{
        if(!isParkSlot(key.slot)||!validToken(key.album)||write&&(
            'insert'in write?!validPhoto(write.insert):!validToken(write.remove))){resolve(empty());return}
        let request:IDBOpenDBRequest,db:IDBDatabase|undefined,tx:IDBTransaction|undefined,finished=false;
        const cancel=setTimeout(()=>{
            try{tx?.abort()}catch{/* A completed transaction will issue oncomplete. */}
            finish(empty());
        },6000);
        function finish(result:Gallery){
            if(finished)return;
            finished=true;clearTimeout(cancel);db?.close();resolve(result);
        }
        const fail=()=>finish(empty());
        try{request=(factory??globalThis.indexedDB).open(ALBUM_DATABASE,1)}
        catch{fail();return}
        request.onblocked=fail;request.onerror=fail;
        request.onupgradeneeded=()=>{
            if(finished){request.transaction?.abort();return}
            request.result.createObjectStore('rolls');
        };
        request.onsuccess=()=>{
            db=request.result;
            if(finished){db.close();return}
            db.onversionchange=()=>db?.close();
            const id=key.slot+'/'+key.album;
            let pending:Gallery=empty();
            try{
                tx=db.transaction('rolls',write?'readwrite':'readonly');
                tx.oncomplete=()=>finish(pending);
                tx.onabort=fail;tx.onerror=fail;
                const store=tx.objectStore('rolls'),row=store.get(id);
                row.onsuccess=()=>{
                    try{
                        let items:Photograph[]=row.result??[];
                        if(!Array.isArray(items)||items.length>ALBUM_LIMIT||!items.every(validPhoto)){fail();return}
                        if(write){
                            if('remove'in write){
                                items=items.filter(i=>i.stamp.picture!==write.remove);
                                if(items.length)store.put(items,id);
                                else store.delete(id);
                            }else if(!items.some(i=>i.stamp.picture===write.insert.stamp.picture)){
                                if(items.length>=ALBUM_LIMIT){pending={status:'full',items};return}
                                items=[write.insert,...items];store.put(items,id);
                            }
                        }
                        pending={status:'ready',items};
                    }catch{fail()}
                };
            }catch{fail()}
        };
    });
}
