import {MAX_BYTES} from '../game/persistence/album.ts';

/** A synchronous copy immediately after rendering for a non-preserved
 * WebGL buffer. Only the game canvas is sampled, never the page or a device. */
export function takePhoto(source:HTMLCanvasElement,point:{x:number;y:number}){
    const w=source.width,h=source.height;
    if(!w||!h||!Number.isFinite(point.x+point.y))return null;
    const ratio=w>=h?4/3:3/4;
    const width=Math.min(h*ratio,w),height=width/ratio;
    const x=Math.max(0,Math.min(w-width,w*point.x-width/2));
    const y=Math.max(0,Math.min(h-height,h*(point.y+.13)-height/2));
    const copy=document.createElement('canvas');
    try{
        const ctx=copy.getContext('2d',{alpha:false});
        if(!ctx)return null;
        for(const edge of [720,512,336]){
            const scale=Math.min(1,edge/Math.max(width,height));
            copy.width=Math.round(width*scale);copy.height=Math.round(height*scale);
            ctx.imageSmoothingQuality='high';
            ctx.drawImage(source,x,y,width,height,0,0,copy.width,copy.height);
            const rgba=ctx.getImageData(0,0,copy.width,copy.height).data;
            let different=false;
            for(let k=4;k<rgba.length;k+=116){
                if(Math.abs(rgba[k]-rgba[0])+Math.abs(rgba[k+1]-rgba[1])+Math.abs(rgba[k+2]-rgba[2])>30){
                    different=true;break;
                }
            }
            if(!different)return null;
            let url=copy.toDataURL('image/webp',.85);
            if(!url.startsWith('data:image/webp;base64,'))url=copy.toDataURL('image/jpeg',.83);
            const [head,content]=url.split(',');
            if(!content||!/^data:image\/(jpeg|webp);base64$/.test(head))return null;
            const raw=atob(content);
            if(raw.length>MAX_BYTES)continue;
            const bytes=new Uint8Array(raw.length);
            for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
            const image=new Blob([bytes],{type:head.slice(5,-7)});
            const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
            return {image,id};
        }
    }catch{/* Readback or encoding unavailable. The field journal still works. */}
    finally{copy.width=copy.height=0}
    return null;
}
