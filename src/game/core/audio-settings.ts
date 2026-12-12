export const AUDIO_SETTINGS_KEY = 'myzootwin.audio.preference.v1';
export function readMutedPreference(storage:Pick<Storage,'getItem'>|undefined):boolean|null {
  try { const data=JSON.parse(storage?.getItem(AUDIO_SETTINGS_KEY)??'null');return data?.schemaVersion===1&&typeof data.muted==='boolean'?data.muted:null; } catch {return null;}
}
export function saveMutedPreference(storage:Pick<Storage,'setItem'>|undefined,muted:boolean):boolean {
  if(!storage||typeof muted!=='boolean')return false;
  try{storage.setItem(AUDIO_SETTINGS_KEY,JSON.stringify({schemaVersion:1,muted}));return true;}catch{return false;}
}

export const VOLUME_SETTINGS_KEY='myzootwin.audio.level.v1';
export const validVolume=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=100;
export function readVolume(storage:Pick<Storage,'getItem'>|undefined){
  try{
    const v=JSON.parse(storage?.getItem(VOLUME_SETTINGS_KEY)??'null');
    return validVolume(v)?v:100;
  }catch{return 100;}
}
export function saveVolume(storage:Pick<Storage,'setItem'>|undefined,value:number){
  if(!storage||!validVolume(value))return false;
  try{storage.setItem(VOLUME_SETTINGS_KEY,JSON.stringify(value));return true;}catch{return false;}
}
