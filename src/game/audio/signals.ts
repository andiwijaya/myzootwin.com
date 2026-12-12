import type {SimulationEvent} from '../core/events.ts';

export const SOUND_RATE=22050;
export const notes={
    wing:[.34,650,.9],paw:[.13,96,.27],hoof:[.15,240,.32],rustle:[.26,920,.84],
    bite:[.19,530,.7],drink:[.38,470,.13],splash:[.62,312,.86],roar:[1.28,79,.34],
    call:[.53,1490,.12],chirp:[.31,2230,.09],rumble:[.83,140,.28],
    whinny:[.62,594,.11],sale:[.39,876,.03],bell:[.91,643,.01],rain:[1.6,900,.98],
    cricket:[.71,3800,.02]
} as const;
export type Note=keyof typeof notes;
export type Signal={note:Note;id:string;actor:string;gain:number;name:string;detail?:string};
export function careSound(event:SimulationEvent):Note|undefined{
    switch(event.type){
        case 'animal-fed':return event.animalId.startsWith('giraffe-')||event.animalId.startsWith('zebra-')?'rustle':'bite';
        case 'animal-drank':return 'drink';
        case 'elephant-bathed':return 'splash';
        case 'lion-roared':return 'roar';
        case 'zebra-groomed':case 'giraffe-enriched':return 'rustle';
    }
}
const limit=(x:number)=>Math.max(0,Math.min(x,1));
export function heard(distance:number,inFocus:boolean,elsewhere:boolean){
    if(!Number.isFinite(distance)||distance<0||elsewhere)return 0;
    return (inFocus?1:.60)/(1+(distance/(inFocus?8:6))**2);
}

/** Short PCM buffers, synthesized once on first use. Changes neither the
 * simulation seed nor the user's device volume. */
export function soundBuffer(note:Note){
    const [duration,hz,noise]=notes[note];
    const samples=new Float32Array(Math.round(SOUND_RATE*duration));
    let phase=0,seed=8071,slow=0;
    const bell=note==='bell'||note==='sale',deep=note==='roar'||note==='rumble';
    const water=note==='drink'||note==='splash',voice=note==='whinny'||note==='call'||note==='chirp';
    const steps=note==='hoof'||note==='paw';
    for(let i=0;i<samples.length;i++){
        const t=i/SOUND_RATE,u=t/duration;
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        const white=(seed/2147483648)-1;
        slow+=(white-slow)*(deep?.045:.22);
        const sweep=water?.67+(u*3)%1:steps?1.26-.65*u:deep?1.15-.38*u+.08*Math.sin(t*35):
            voice?.89+.35*Math.sin(Math.PI*u)+.036*Math.sin(t*92):1;
        phase+=2*Math.PI*hz*sweep/SOUND_RATE;
        const envelope=Math.sin(Math.PI*u)**.63;
        const pulse=(speed:number)=>.5+.5*Math.sin(t*2*Math.PI*speed);
        let shape=bell?limit(t/.009)*Math.exp(-u*4)*limit((1-u)*16):steps?limit(t/.006)*Math.exp(-u*6)*limit((1-u)*12):envelope;
        if(note==='wing')shape*=pulse(6);
        if(note==='cricket')shape*=pulse(15)**4;
        if(voice)shape*=.28+.72*pulse(note==='call'?3.6:5);
        if(note==='bite'||note==='rustle')shape*=pulse(11)**2;
        if(note==='drink')shape*=Math.sin(Math.PI*((u*3)%1))**2;
        const body=.63*Math.sin(phase)+.24*Math.sin(phase*(bell?2.013:2))+.13*Math.sin(phase*(bell?2.94:3));
        const wind=deep?Math.tanh(slow*6):note==='bite'?white:slow;
        samples[i]=.67*shape*((1-noise)*body+noise*wind);
    }
    return samples;
}

/** Bound voices using the audio clock, even if 25 simulation ticks arrive
 * together. Gameplay/visual feedback does not depend on this limiter. */
export function createVoices(context:AudioContext,bus:GainNode){
    const cache=new Map<Note,AudioBuffer>(),playing=new Map<AudioBufferSourceNode,()=>void>();
    const when=new Map<Note,number>(),recent=new Set<string>();
    let last=-Infinity,total=0,dropped=0;
    function stop(){
        for(const [node,clear] of playing){try{node.stop();}catch{}clear();}
        playing.clear();when.clear();last=-Infinity;
    }
    function play(signal:Signal){
        const time=context.currentTime,{note,gain,id}=signal;
        if(!Object.hasOwn(notes,note)||!Number.isFinite(gain)||gain<=.04||recent.has(id))return false;
        recent.add(id);if(recent.size>96)recent.delete(recent.values().next().value!);
        const foot=note==='hoof'||note==='paw'||note==='wing';
        if(time-last<(foot?.17:.10)||time-(when.get(note)??-Infinity)<(foot?.32:.53)||playing.size>=4){
            dropped++;return false;
        }
        let b=cache.get(note);
        if(!b){
            const pcm=soundBuffer(note);
            b=context.createBuffer(1,pcm.length,SOUND_RATE);b.copyToChannel(pcm,0);cache.set(note,b);
        }
        const source=context.createBufferSource(),send=context.createGain();
        source.buffer=b;send.gain.value=limit(gain)*(foot?.47:.86);source.connect(send);send.connect(bus);
        const clear=()=>{
            if(playing.delete(source)){source.disconnect();send.disconnect();}
            source.onended=null;
        };
        playing.set(source,clear);source.onended=clear;
        try{source.start();}catch(error){clear();throw error;}
        total++;last=time;when.set(note,time);return true;
    }
    return {play,stop,inspect:()=>({voices:playing.size,played:total,limited:dropped,buffers:cache.size})};
}
