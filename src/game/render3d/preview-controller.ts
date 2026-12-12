import type {AnimalName} from '../core/park-state.ts';
import type {ElephantGuideFocus} from '../missions/elephant-onboarding.ts';
import type {ElephantPathReview} from '../economy/elephant-recovery.ts';
import type {ElephantMissionQuote} from '../missions/elephant-missions.ts';
import type {ElephantCareKind,ElephantCareRefillQuote} from '../animals/elephants/care-resources.ts';
import type {ElephantCareCommand} from './elephant-care-preview.ts';
import type {VisualSettings} from '../core/visual-settings.ts';
import type {StarterCommand} from '../missions/starter-view.ts';
import type {GuideCommand} from '../missions/onboarding.ts';
import type {MissionQuote} from '../missions/engine.ts';
import type {ConservationGrantQuote} from '../economy/conservation-grant.ts';
import type {RecoveryQuote} from '../economy/recovery.ts';
import type {PerchCommand} from '../animals/resting.ts';
import type {FoodCommand} from '../animals/feeding.ts';
import type {BirdCommand} from '../animals/autonomy.ts';
import type {StudioCommand} from './macaw/studio-contract.ts';
import type {EditTarget,RemovalQuote,EditView} from '../world/editing.ts';
import type { PlacementCommand } from '../world/placement-preview.ts';
import type { CameraCommand } from './camera-navigation.ts';
export type PreviewFailureKind = 'unsupported' | 'load' | 'init' | 'context-lost' | 'render';
export type PreviewState =
  | { status: 'closed' | 'loading' | 'ready' }
  | { status: 'unsupported' }
  | { status: 'error'; reason: Exclude<PreviewFailureKind, 'unsupported'> };

export class PreviewFailure extends Error {
  readonly kind: PreviewFailureKind;
  constructor(kind: PreviewFailureKind) { super(kind); this.name = 'PreviewFailure'; this.kind = kind; }
}

export interface PreviewSession {
  habitatFocus?(command:'enter'|'exit',habitatId?:string):void;
  claimZebraGrant?(quote:import('../economy/zebra-grant.ts').ZebraGrantQuote):void;
  beginZebraHabitat?():void;
  beginZebraPath?():void;
  focusZebraHabitat?():void;
  welcomeZebra?():void;
  beginElephantCare?(kind:ElephantCareKind):void;
  elephantCare?(command:ElephantCareCommand,revision?:number):void;
  refillElephantCare?(quote:ElephantCareRefillQuote):void;
  welcomeElephants?(command:number):void;
  beginElephantHabitat?():void;
  focusElephantGuide?(target:ElephantGuideFocus):void;
  claimConservationGrant?(quote:ConservationGrantQuote):void;
  claimElephantMission?(quote:ElephantMissionQuote):void;
  reviewElephantPath?(quote:ElephantPathReview):void;
  visualSettings?(value:VisualSettings):void;
  muted?(value:boolean):void;
  locale?(value:"en"|"id"):void;
  speed?(value:1|10):void;
  starter?(command:StarterCommand):void;
  guide?(command:GuideCommand,revision?:number):void;
  claimMission?(quote:MissionQuote):void;
  recoveryQuote?():RecoveryQuote|undefined;
  recover?(quote:RecoveryQuote):void;
  dispose(): void;
  visitors?(command:'open'|'close'|'focus'|'follow'):void;
  birds?(command:BirdCommand):void;
  renameMacaws?(names:AnimalName[]):boolean;
  food?(command:FoodCommand,revision?:number):void;
  water?(command:FoodCommand,revision?:number):void;
  perch?(command:PerchCommand,revision?:number):void;
  studio?(command:StudioCommand,value?:string):void;
  camera?(command:CameraCommand):void;
  clearSelection?():void;
  quoteRemoval?(target:EditTarget):{ok:true;quote:RemovalQuote}|{ok:false;reason:NonNullable<EditView['reason']>};
  edit?(command:'remove'|'undo',quote?:RemovalQuote):void;
  placement?(command:PlacementCommand,revision?:number):void;
  setPaused?(paused: boolean): void;
  cancelInput?(): void;
  inspect?(): Record<string, number | boolean>;
}

export type PreviewFactory = (onFailure: (kind: PreviewFailureKind) => void) => PreviewSession;
export type PreviewLoader = () => Promise<PreviewFactory>;

/** Owns exactly one session, including cancellation of late lazy-load results. */
export function createPreviewController(load: PreviewLoader, onState: (state: PreviewState) => void) {
  let state: PreviewState = { status: 'closed' };
  let session: PreviewSession | undefined;
  let generation = 0;
  let disposed = false;
  let paused = false;
  let externalPaused = false;
  const isPaused = () => paused || externalPaused;
  let locale:"en"|"id"="en";
  let visual:VisualSettings|null=null;
  let muted:boolean|null=null;

  function emit(next: PreviewState) { state = next; onState(next); }
  function release() { const old = session; session = undefined; old?.dispose(); }
  function fail(token: number, kind: PreviewFailureKind) {
    if (disposed || token !== generation) return;
    generation++;
    release();
    emit(kind === 'unsupported' ? { status: 'unsupported' } : { status: 'error', reason: kind });
  }

  function close() {
    generation++;
    release();
    emit({ status: 'closed' });
  }

  onState(state);
  return {
    async open() {
      if (disposed || state.status === 'loading' || state.status === 'ready') return;
      const token = ++generation;
      release();
      emit({ status: 'loading' });
      let factory: PreviewFactory;
      try { factory = await load(); }
      catch { fail(token, 'load'); return; }
      if (disposed || token !== generation) return;
      try {
        const created = factory((kind) => fail(token, kind));
        if (disposed || token !== generation) { created.dispose(); return; }
        session = created;
        session.setPaused?.(isPaused());
        session.locale?.(locale);
        if(visual)session.visualSettings?.(visual);
      if(muted!==null)session.muted?.(muted);
        emit({ status: 'ready' });
      } catch (error) {
        fail(token, error instanceof PreviewFailure ? error.kind : 'init');
      }
    },
    close,
    cancelInput() { if (!disposed) session?.cancelInput?.(); },
    setPaused(value: boolean) { paused = value; session?.setPaused?.(isPaused()); },
    setExternalPaused(value: boolean) { externalPaused = value; session?.setPaused?.(isPaused()); },
    dispose() { if (disposed) return; close(); disposed = true; },
    getState: () => state,
    inspectSession: () => session?.inspect?.(),
    muted(value:boolean){muted=value;session?.muted?.(value);},
    visualSettings(value:VisualSettings){visual={...value};session?.visualSettings?.(visual);},
    locale(value:"en"|"id"){locale=value;session?.locale?.(value);},
    speed(value:number){if(!isPaused()&&state.status==='ready'&&(value===1||value===10))session?.speed?.(value);},
    claimZebraGrant(quote:import('../economy/zebra-grant.ts').ZebraGrantQuote){if(!isPaused()&&state.status==='ready')session?.claimZebraGrant?.(quote);},
    beginZebraHabitat(){if(!isPaused()&&state.status==='ready')session?.beginZebraHabitat?.();},
    beginZebraPath(){if(!isPaused()&&state.status==='ready')session?.beginZebraPath?.();},
    welcomeZebra(){if(!isPaused()&&state.status==='ready')session?.welcomeZebra?.();},
    focusZebraHabitat(){if(!isPaused()&&state.status==='ready')session?.focusZebraHabitat?.();},
    perch(command:PerchCommand,revision?:number){if(!isPaused()&&state.status==='ready')session?.perch?.(command,revision);},
    water(command:FoodCommand,revision?:number){if(!isPaused()&&state.status==='ready')session?.water?.(command,revision);},
    food(command:FoodCommand,revision?:number){if(!isPaused()&&state.status==='ready')session?.food?.(command,revision);},
    renameMacaws(names:AnimalName[]){return !isPaused()&&state.status==='ready'&&session?.renameMacaws?.(names)===true;},
    birds(command:BirdCommand){if(!isPaused()&&state.status==='ready')session?.birds?.(command);},
    studio(command:StudioCommand,value?:string){if(!isPaused()&&state.status==='ready')session?.studio?.(command,value);},
    starter(command:StarterCommand){if(!isPaused()&&state.status==='ready')session?.starter?.(command);},
    guide(command:GuideCommand,revision?:number){if(!isPaused()&&state.status==='ready')session?.guide?.(command,revision);},
    claimMission(quote:MissionQuote){if(!isPaused()&&state.status==='ready')session?.claimMission?.(quote);},
    beginElephantCare(kind:ElephantCareKind){if(!isPaused()&&state.status==='ready')session?.beginElephantCare?.(kind);},
    elephantCare(command:ElephantCareCommand,revision?:number){if(!isPaused()&&state.status==='ready')session?.elephantCare?.(command,revision);},
    refillElephantCare(quote:ElephantCareRefillQuote){if(!isPaused()&&state.status==='ready')session?.refillElephantCare?.(quote);},
    welcomeElephants(command:number){if(!isPaused()&&state.status==='ready')session?.welcomeElephants?.(command);},
    focusElephantGuide(target:ElephantGuideFocus){if(!isPaused()&&state.status==='ready')session?.focusElephantGuide?.(target);},
    beginElephantHabitat(){if(!isPaused()&&state.status==='ready')session?.beginElephantHabitat?.();},
    reviewElephantPath(quote:ElephantPathReview){if(!isPaused()&&state.status==='ready')session?.reviewElephantPath?.(quote);},
    claimElephantMission(quote:ElephantMissionQuote){if(!isPaused()&&state.status==='ready')session?.claimElephantMission?.(quote);},
    claimConservationGrant(quote:ConservationGrantQuote){if(!isPaused()&&state.status==='ready')session?.claimConservationGrant?.(quote);},
    recoveryQuote:()=>!isPaused()&&state.status==='ready'?session?.recoveryQuote?.():undefined,
    recover(quote:RecoveryQuote){if(!isPaused()&&state.status==='ready')session?.recover?.(quote);},
    visitors(command:'open'|'close'|'focus'|'follow'){if(!isPaused()&&state.status==='ready')session?.visitors?.(command);},
    camera(command:CameraCommand) {if(state.status==='ready')session?.camera?.(command);},
    habitatFocus(command:'enter'|'exit',habitatId?:string) {if(state.status==='ready')session?.habitatFocus?.(command,habitatId);},
    clearSelection(){if(!isPaused()&&state.status==='ready')session?.clearSelection?.();},
    quoteRemoval:(target:EditTarget)=>!isPaused()&&state.status==='ready'?session?.quoteRemoval?.(target):undefined,
    edit(command:'remove'|'undo',quote?:RemovalQuote){if(!isPaused()&&state.status==='ready')session?.edit?.(command,quote);},
    placement(command:PlacementCommand,revision?:number){if(!isPaused()&&state.status==='ready')session?.placement?.(command,revision);},
  };
}
