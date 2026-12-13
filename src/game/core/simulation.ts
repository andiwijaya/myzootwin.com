import {stepWildlife,exhibits} from '../park/wildlife.ts';
import {habitatView} from '../park/zone-care.ts';
import {contractView} from '../park/contracts.ts';
import {journalView} from '../park/journal.ts';
import {familyView,nests,wildNests,stepFamily} from '../park/family.ts';
import {careLabels,residentView} from '../park/residents.ts';
import {careerView} from '../park/progress.ts';
import {findRideSite} from '../park/recommendation.ts';
import type {RideKind} from '../park/rides.ts';
import {driveView,animationFrame} from '../park/ride-operations.ts';
import {fieldNotes} from '../park/train.ts';
import {railQuote,type RailDraft} from '../park/rail-editor.ts';
import {dispatch,staffView} from '../park/work.ts';
import type {Profession} from '../park/roles.ts';
import { doorAvailable } from '../park/traffic.ts';
import { countVisitors,stepParkVisits,visitView } from '../park/guests.ts';
import { network } from '../park/paths.ts';
import type {ParkState} from './park-state.ts';
import {plan,type Draft} from '../park/planner.ts';
import {prepareCommand,type ParkCommand} from '../park/operations.ts';
import {recommend,marketView} from '../park/recommendation.ts';
import type {ShopKind} from '../park/menu.ts';
import {parkRuntime} from '../persistence/save-v6.ts';
import {validAnimalNames,type AnimalName} from './park-state.ts';
import {careOffer,prepareCareOffer,type CareChoice,type CareOffer} from '../economy/macaw-starter.ts';
import {zooOverview} from './zoo-overview.ts';
import{prepareZebraEdit,type ZebraEditRequest}from'../economy/zebra-editing.ts';
import{zebraWelfareExplanation}from'../animals/zebras/welfare.ts';
import {prepareZebraCarePlacement,prepareZebraRefill,defaultZebraCareCell,validateZebraCarePlacement,zebraServicePrice,type ZebraCareQuote,type ZebraRefillQuote} from '../animals/zebras/resources.ts';
import {zebraResources} from './zebra-state.ts';
import {zebras} from './zebra-state.ts';
import {stepZebraCare} from '../animals/zebras/care-simulation.ts';
import {prepareZebraWelcome,zebraResidentsView} from '../animals/zebras/residents.ts';
import {giraffeWelfareExplanation,reconcileGiraffeWelfare} from '../animals/giraffes/welfare.ts';
import {evaluateGiraffeMissions,giraffeMissionView,prepareGiraffeMission,type GiraffeMissionQuote} from '../missions/giraffe-missions.ts';
import {evaluateZebraMissions,zebraMissionView,prepareZebraMission,type ZebraMissionQuote} from '../missions/zebra-missions.ts';
import {ZEBRA_MISSION_RULES,ZEBRA_PRICES} from '../animals/zebras/rules.ts';
import {zebraRecoveryView} from '../economy/zebra-recovery.ts';
import {GIRAFFE_MISSION_RULES,GIRAFFE_PRICES} from '../animals/giraffes/rules.ts';
import {stepGiraffeCare} from '../animals/giraffes/care-simulation.ts';
import {giraffeGrantView,prepareGiraffeGrant,type GiraffeGrantQuote} from '../economy/giraffe-grant.ts';
import {describeLand,prepareLand,type Survey} from '../park/land.ts';
import {zebraGrantView,prepareZebraGrant,type ZebraGrantQuote} from '../economy/zebra-grant.ts';
import {giraffeHabitatView,prepareGiraffeConstruction} from '../economy/giraffe-construction.ts';
import {zebraHabitatView,prepareZebraConstruction} from '../economy/zebra-construction.ts';
import {giraffeResidentsView,prepareGiraffeWelcome} from '../animals/giraffes/residents.ts';
import {defaultGiraffeCareCell,validateGiraffeCarePlacement,prepareGiraffeCarePlacement,prepareGiraffeRefill,giraffeServicePrice,type GiraffeCareQuote,type GiraffeRefillQuote} from '../animals/giraffes/resources.ts';
import {giraffes,giraffeResources,type GiraffeResourceKind} from './giraffe-state.ts';
import {lionWelfareExplanation} from '../animals/lions/welfare.ts';
import {evaluateLionMissions,lionMissionView,prepareLionMission,LION_MISSION_RULES,type LionMissionQuote} from '../missions/lion-missions.ts';
import {stepLionCare} from '../animals/lions/care-simulation.ts';
import {lionGrantView,prepareLionGrant,type LionGrantQuote} from '../economy/lion-grant.ts';
import {lionHabitatView,prepareLionConstruction} from '../economy/lion-construction.ts';
import {lionResidentsView,prepareLionWelcome} from '../animals/lions/residents.ts';
import {lionResources,defaultLionCareCell,validateLionCarePlacement,prepareLionCarePlacement,prepareLionRefill,lionServicePrice,type LionCareQuote,type LionRefillQuote} from '../animals/lions/resources.ts';
import type {LionResourceKind} from './species.ts';
import {elephantOnboardingView} from '../missions/elephant-onboarding.ts';
import {elephantRecoveryView} from '../economy/elephant-recovery.ts';
import {evaluateElephantMissions,elephantMissionView,prepareElephantMission,ELEPHANT_MISSION_RULES,type ElephantMissionQuote} from '../missions/elephant-missions.ts';
import {reconcileElephantWelfare} from '../animals/elephants/welfare.ts';
import {stepElephantCare} from '../animals/elephants/care-simulation.ts';
import {elephantCareView,elephantCareSnapshot,defaultElephantCareCell,validateElephantCarePlacement,prepareElephantCarePlacement,prepareElephantCareRefill,type ElephantCareKind,type ElephantCareQuote,type ElephantCareRefillQuote} from '../animals/elephants/care-resources.ts';
import {elephantResidentsView,prepareElephantWelcome} from '../animals/elephants/residents.ts';
import {elephantHabitatView,prepareElephantConstruction} from '../economy/elephant-construction.ts';
import {isVisualSettings} from './visual-settings.ts';
import {quoteStarter,alternativeStarter,prepareStarter,type StarterQuote} from '../economy/starter.ts';
import {firstMissionGuide} from '../missions/onboarding.ts';
import {MISSION_RULES,evaluateMissions as evaluateMacawMissions,missionView,claimMission,type MissionQuote} from '../missions/engine.ts';
import {recoveryView,supportTransaction,type RecoveryQuote} from '../economy/recovery.ts';
import {attractionView} from '../visitors/attraction.ts';
import {compactFinance,retireClosedProofs,ledgerProof,totals} from '../economy/journal.ts';
import {PRICES,MONEY_RULES,moneyReason,debit,settleMaintenance,economyView} from '../economy/spending.ts';
import {ticketLimit,ticketView,TICKET_RULES} from '../economy/tickets.ts';
import {reconcileJourneys} from '../visitors/navigation.ts';
import {stepArrivals,arrivalsView} from '../visitors/arrivals.ts';
import {reconcileWelfare as reconcileMacawWelfare} from '../animals/welfare.ts';
import {perchTransaction,perchView,type PerchAction} from '../animals/resting.ts';
import {waterTransaction,waterView} from '../animals/watering.ts';
import {foodTransaction,foodView,type FoodAction} from '../animals/feeding.ts';
import {stepAnimals,welcomeBirds,reserveBird,birdsView,type BirdCommand} from '../animals/autonomy.ts';
import {editLedger,refundable} from '../economy/refunds.ts';
import {quoteRemoval,removedWorld,sameWorld,targetId,elephantRestorationBlocked,giraffeRestorationBlocked,elephantResourceUndoWorld,zebraResourceUndo,type EditTarget,type RemovalQuote,type EditorState} from '../world/editing.ts';
import {preparePath,reconcilePathAccess,accessSummary} from '../world/paths.ts';
import {prepareHabitat} from '../world/build-habitat.ts';
import {prepareSpeciesHabitat} from '../world/species-habitat.ts';
import {macawRuntimeView,commitMacawRuntimeView,type RuntimeState} from './runtime-state.ts';
import {isMacaw,elephants,lions} from './species.ts';
import type {ZooSave} from './zoo-state.ts';
import type {Point} from './state.ts';
import { createEventBus, type SimulationEvent } from './events.ts';
import { createFixedClock } from './fixed-clock.ts';
import { createInitialState } from './initial-state.ts';
import { nextRandom } from './random.ts';
import { MAX_TICK, TICK_MS, type ZooSaveV1 } from './state.ts';

import {validateZooSave,serializeZooSave} from '../persistence/save.ts';
import {conservationGrantView,prepareConservationGrant,type ConservationGrantQuote} from '../economy/conservation-grant.ts';

const validateState=validateZooSave;
const reconcileWelfare=<S extends RuntimeState>(state:S):S=>{reconcileMacawWelfare(macawRuntimeView(state));return state;};
const evaluateMissions=(state:RuntimeState,advance=false)=>{evaluateMacawMissions(macawRuntimeView(state),advance);evaluateElephantMissions(state,advance);evaluateLionMissions(state,advance);evaluateGiraffeMissions(state,advance);evaluateZebraMissions(state,advance);};
const macawTransaction=<Result>(state:RuntimeState,run:(view:ZooSaveV1)=>Result):Result=>{const view=macawRuntimeView(state),result=run(view);commitMacawRuntimeView(state,view);return result;};

/** Fixed simulation time and validated atomic world, care and financial transactions. */
export function createSimulation(initial: ZooSave = createInitialState(), savedEditor?:EditorState, createClock: typeof createFixedClock = createFixedClock) {
  const checked=validateState(initial);
  if(!checked.ok)throw new Error(`Invalid initial state at ${checked.path}`);
  const reconciled=reconcilePathAccess(checked.value.world);
  const baseline:ZooSave=structuredClone(checked.value);baseline.world=reconciled.world;
  let topology=reconciled.topology;
  // Loading alone must preserve older V2 EH progress exactly; real commands/ticks capture lifetime action evidence.
  let state=reconcileWelfare(structuredClone(baseline));evaluateMacawMissions(macawRuntimeView(state));
  let editor:EditorState={revision:0,undo:null};
  if(savedEditor&&Number.isSafeInteger(savedEditor.revision)&&savedEditor.revision>=0&&savedEditor.revision<Number.MAX_SAFE_INTEGER){editor=structuredClone(savedEditor);if(editor.undo&&!sameWorld(editor.undo.after,state.world)&&!elephantResourceUndoWorld(state.world,editor.undo))editor.undo=null;}
  const invalidateEdit=()=>{editor={revision:editor.revision+1,undo:null};};
  const tour=(state as RuntimeState).park?.slot==='explorer';
  const authorized=(expected?:number)=>!tour&&Number.isSafeInteger(state.economy.nextCommand)&&state.economy.nextCommand<Number.MAX_SAFE_INTEGER&&(expected===state.economy.nextCommand||expected===undefined&&state.economy.checkpoint.entries===0);
  const compactNow=()=>{if(state.ledger.length<MONEY_RULES.journalEntries)return;const next=structuredClone(state);compactFinance(next,editor.undo?.refundIds??[]);const checked=validateState(next);if(!checked.ok)throw new Error(`Invalid financial checkpoint at ${checked.path}`);state=checked.value;};
  compactNow();
  let previousZebras=structuredClone(zebras(state.animals));
  let disposed=false;
  let lastFrame:number|null=null;
  const bus=createEventBus<SimulationEvent>();
  const publish=(event:SimulationEvent)=>{evaluateMissions(state,event.type==='tick');bus.emit(event);};
  const clock=createClock(()=>{
    if(state.tick>=MAX_TICK)throw new RangeError('Simulation tick limit reached');
    state.tick++;
    state.gameTimeMs=state.tick*TICK_MS;
    const maintenanceChanged=settleMaintenance(state);
    const oldSupplies=(state as RuntimeState).park?.accounts?.amounts.refills??0;
    const worked=dispatch(state);
    if(worked&&((state as RuntimeState).park?.accounts?.amounts.refills??0)!==oldSupplies)invalidateEdit();
    const random=nextRandom(state.randomState);
    state.randomState=random.state;
    const {fed,watered}=stepAnimals(macawRuntimeView(state)),bathed:(Extract<SimulationEvent,{type:'elephant-bathed'}>|Extract<SimulationEvent,{type:'elephant-enriched'}>|Extract<SimulationEvent,{type:'elephant-socialized'}>)[]=[];if(state.schemaVersion!==1){const care=stepElephantCare(state);fed.push(...care.fed);watered.push(...care.watered);for(const bath of care.bathed??[])bathed.push({type:'elephant-bathed',...bath,tick:state.tick,gameTimeMs:state.gameTimeMs});for(const event of care.enriched??[])bathed.push({type:'elephant-enriched',...event,tick:state.tick,gameTimeMs:state.gameTimeMs});for(const event of care.socialized??[])bathed.push({type:'elephant-socialized',...event,tick:state.tick,gameTimeMs:state.gameTimeMs});}const lionEvents=(state.schemaVersion===3||(state.schemaVersion===4||state.schemaVersion===5))?stepLionCare(state):null;if(lionEvents){fed.push(...lionEvents.fed);watered.push(...lionEvents.watered);}const giraffeEvents=(state.schemaVersion===4||state.schemaVersion===5)?stepGiraffeCare(state):null;if(giraffeEvents){fed.push(...giraffeEvents.fed);watered.push(...giraffeEvents.watered);}if(state.schemaVersion===5)previousZebras=structuredClone(zebras(state.animals));const zebraEvents=state.schemaVersion===5?stepZebraCare(state):null;if(zebraEvents){fed.push(...zebraEvents.fed);watered.push(...zebraEvents.watered);}reconcileWelfare(state);
    stepWildlife(state);
    stepFamily(state);
    const previousAdmissions=state.admissions.length,viewed=stepArrivals(state,doorAvailable);
    const admitted=state.admissions.slice(previousAdmissions).map(a=>({visitorId:a.visitorId,admissionId:a.id,amount:ledgerProof(state,a.ledgerEntryId)!.amount}));
    viewed.push(...stepParkVisits(state));evaluateMissions(state);retireClosedProofs(state);compactNow();
    // Observers and eager checkpoints must see the completed shared tick, including arrival positions.
    if(maintenanceChanged||worked)publish(Object.freeze({type:'economy-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const e of watered)publish(Object.freeze({type:'animal-drank',...e,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const e of fed)publish(Object.freeze({type:'animal-fed',...e,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const e of viewed)publish(Object.freeze({type:'visitor-viewed',...e,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const e of admitted)publish(Object.freeze({type:'visitor-admitted',...e,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    publish(Object.freeze({type:'tick',tick:state.tick,gameTimeMs:state.gameTimeMs,randomSample:random.value}));
    // Urgent bath autosave observes the complete world/visitor/economy/mission tick.
    for(const bath of bathed)publish(Object.freeze(bath));
    for(const event of zebraEvents?.socialEvents??[])publish(Object.freeze({...event,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const event of zebraEvents?.herdEvents??[])publish(Object.freeze({...event,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const event of zebraEvents?.events??[])publish(Object.freeze({...event,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const event of giraffeEvents?.events??[])publish(Object.freeze({...event,tick:state.tick,gameTimeMs:state.gameTimeMs}));
    for(const event of lionEvents?.events??[])publish(Object.freeze({...event,tick:state.tick,gameTimeMs:state.gameTimeMs}));
  },state.preferences.speed);
  const api={
    advance: (deltaMs:number)=>clock.advance(deltaMs),
    frame(timeMs:number) {
      if(!Number.isFinite(timeMs) || timeMs<0)throw new RangeError('Invalid frame timestamp');
      if(disposed || clock.inspect().paused || clock.isAdvancing())return 0;
      const previous=lastFrame;
      lastFrame=previous===null?timeMs:Math.max(previous,timeMs);
      return clock.advance(previous===null?0:Math.max(0,timeMs-previous));
    },
    /** A real rate change reanchors the browser frame adapter, so it cannot retroactively accelerate time before the input. Sub-tick simulation remainder is retained. */
    setSpeed(value:number){if(disposed||(value!==1&&value!==10)||clock.inspect().speed===value)return false;state.preferences.speed=value;clock.setSpeed(value);lastFrame=null;publish(Object.freeze({type:'speed-changed',speed:value,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    setMuted(value:unknown){if(disposed||typeof value!=='boolean'||state.preferences.muted===value)return false;state.preferences.muted=value;publish(Object.freeze({type:'preferences-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    visualSettings:()=>({graphics:state.preferences.graphics,reducedMotion:state.preferences.reducedMotion}),
    setVisualSettings(value:unknown){if(disposed||!isVisualSettings(value)||state.preferences.graphics===value.graphics&&state.preferences.reducedMotion===value.reducedMotion)return false;state.preferences.graphics=value.graphics;state.preferences.reducedMotion=value.reducedMotion;publish(Object.freeze({type:'preferences-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    setLocale(value:unknown){if(disposed||(value!=='en'&&value!=='id')||state.preferences.locale===value)return false;state.preferences.locale=value;publish(Object.freeze({type:'preferences-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    localeView:()=>state.preferences.locale,
    rideSite:(k:RideKind,parcel:number)=>findRideSite(state,k,parcel),
    driveView:(id:number)=>driveView(state,id),
    parkFamily:(mother:string,father:string,nursery:number)=>familyView(state,mother,father,nursery),
    parkNests:()=>nests(state),
    parkResidents:()=>residentView(state),
    parkJournal:()=>journalView(state),
    parkContracts:()=>contractView(state),
    parkHabitats:()=>habitatView(state),
    parkExhibits:()=>[...exhibits(state),...wildNests(state)],
    parkCareer:()=>careerView(state),
    parkRides:()=>animationFrame(state),
    railQuote:(d:RailDraft)=>railQuote(state,d),
    trainNotes:()=>fieldNotes(state),
    parkTrain:()=>structuredClone((state as RuntimeState).park?.train??null),
    parkStaff:(role:Profession)=>staffView(state,role),
    parkMarket:(kind:ShopKind)=>marketView(state,kind),
    parkCanopy:()=>!!(state as RuntimeState).park?.market?.claimed,
    shopSite:(kind:ShopKind,id:number)=>recommend(state,kind,id),
    parkVisitView:()=>visitView(state),
    parkRoads:()=>structuredClone(network(state)),
    parkLots:()=>structuredClone(('park' in state?(state.park as ParkState).layout?.lots:null)??[]),
    previewEdit:(draft:Draft)=>plan(state,draft),
    prepareParkEdit:(q:ParkCommand)=>{
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'paused' as const};
      const prepared=prepareCommand(state,q);
      if(prepared.ok&&!validateState(prepared.state).ok)return {ok:false as const,reason:'invalid' as const};
      return prepared;
    },
    acceptCommittedParkEdit(candidate:ZooSave,offer:ParkCommand){
      if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;
      const prepared=prepareCommand(state,offer);
      if(!prepared.ok)return false;
      const next=structuredClone(candidate);
      next.preferences={...state.preferences};
      if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;
      state=next;invalidateEdit();compactNow();
      publish(Object.freeze({type:'economy-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));
      return true;
    },
    landView:()=>describeLand(state),
    prepareLand:(q:Survey)=>disposed||clock.inspect().paused?{ok:false as const,reason:'paused' as const}:prepareLand(state,q),
    acceptCommittedLand(candidate:ZooSave,offer:Survey){
      if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;
      const prepared=prepareLand(state,offer);
      if(!prepared.ok)return false;
      const next=structuredClone(candidate);
      next.preferences={...state.preferences};
      if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;
      state=next;
      invalidateEdit();compactNow();
      publish(Object.freeze({type:'economy-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));
      return true;
    },
    worldSize:()=>({width:state.world.width,height:state.world.height}),
    zebraGrantView:()=>zebraGrantView(state),
    prepareZebraGrant:(q:ZebraGrantQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareZebraGrant(state,q),
    acceptCommittedZebraGrant(candidate:ZooSave,q:ZebraGrantQuote){
      if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;const prepared=prepareZebraGrant(state,q);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;invalidateEdit();compactNow();publish(Object.freeze({type:'zebra-grant-claimed',amount:ZEBRA_PRICES.grant,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    zebraHabitatView:()=>zebraHabitatView(state),
    zebraMissionView:()=>zebraMissionView(state),
    prepareZebraMission:(q:ZebraMissionQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareZebraMission(state,q),
    acceptCommittedZebraMission(candidate:ZooSave,q:ZebraMissionQuote){
      if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;
      const prepared=prepareZebraMission(state,q);if(!prepared.ok)return false;
      const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};
      if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;
      state=next;invalidateEdit();compactNow();publish(Object.freeze({type:'zebra-mission-claimed',missionId:q.id,amount:ZEBRA_MISSION_RULES[q.id].coins,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    zebraCareView:()=>careLabels(state,({recovery:zebraRecoveryView(state,editor.revision),exists:state.world.habitats.some(h=>'kind'in h&&h.kind==='zebra-grasslands'),qualified:zebraHabitatView(state).qualified,command:state.economy.nextCommand,balance:state.currency,editRevision:editor.revision,undoCost:zebraResourceUndo(editor.undo)?editor.undo!.refundIds.reduce((n,id)=>n+(ledgerProof(state,id)?.amount??0),0):null,residents:zebras(state.animals).map(a=>({id:a.id,name:a.name,welfare:zebraWelfareExplanation(state,a),hunger:Math.round(a.hunger),thirst:Math.round(a.thirst),foodEaten:a.foodEaten,waterDrunk:a.waterDrunk,energy:Math.round(a.energy),shadeRest:Math.round(a.shadeRest),enrichment:Math.round(a.enrichment),restedTicks:a.restedTicks,enrichedTicks:a.enrichedTicks,trots:a.trots,socialComfort:Math.round(a.socialComfort),groomings:a.groomings,partner:zebras(state.animals).find(b=>b.id===a.motion.partnerId)?.name??null,leader:zebras(state.animals).find(b=>b.id===a.motion.herdLeaderId)?.name??null,behavior:a.currentBehavior})),resources:zebraResources(state.world.resources).map(r=>({...structuredClone(r),refillPrice:zebraServicePrice(r.kind)}))})),
    prepareZebraEdit:(q:ZebraEditRequest)=>disposed||clock.inspect().paused?{ok:false as const,reason:'command' as const}:prepareZebraEdit(state,editor,q),
    acceptCommittedZebraEdit(candidate:ZooSave,q:ZebraEditRequest){if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;const prepared=prepareZebraEdit(state,editor,q);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;editor=prepared.editor;publish(Object.freeze({type:'world-edited',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    defaultZebraCareCell:(kind:import('./zebra-state.ts').ZebraResourceKind)=>defaultZebraCareCell(state,kind),
    validateZebraCarePlacement:(kind:import('./zebra-state.ts').ZebraResourceKind,cell:Point|null)=>validateZebraCarePlacement(state,kind,cell),
    prepareZebraCare:(q:ZebraCareQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareZebraCarePlacement(state,q),
    prepareZebraRefill:(q:ZebraRefillQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareZebraRefill(state,q),
    acceptCommittedZebraCare(candidate:ZooSave,q:ZebraCareQuote|ZebraRefillQuote){if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;const prepared='kind'in q?prepareZebraCarePlacement(state,q):prepareZebraRefill(state,q);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;invalidateEdit();publish(Object.freeze({type:'zebra-care-changed',resourceId:prepared.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    zebraSnapshot:()=>({animals:structuredClone(zebras(state.animals)),previous:structuredClone(previousZebras),width:state.world.width,height:state.world.height}),
    zebraResidentsView:()=>zebraResidentsView(state),
    prepareZebraWelcome:(command:number)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareZebraWelcome(state,command),
    acceptCommittedZebraWelcome(candidate:ZooSave,command:number){if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;const prepared=prepareZebraWelcome(state,command);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;previousZebras=structuredClone(zebras(state.animals));invalidateEdit();publish(Object.freeze({type:'zebras-welcomed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    prepareZebraHabitat:(anchor:Point,operationId:string,command:number)=>disposed||clock.inspect().paused?{ok:false as const,reason:'command' as const}:prepareZebraConstruction(state,anchor,operationId,command),
    acceptCommittedZebraHabitat(candidate:ZooSave,anchor:Point,operationId:string,command:number){
      if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;const prepared=prepareZebraConstruction(state,anchor,operationId,command);if(!prepared.ok)return false;
      const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;
      state=next;topology=reconcilePathAccess(state.world).topology;if(!prepared.duplicate){invalidateEdit();compactNow();publish(Object.freeze({type:'habitat-built',habitatId:prepared.habitatId,tick:state.tick,gameTimeMs:state.gameTimeMs}));}return true;
    },
    giraffeMissionView:()=>giraffeMissionView(state),
    giraffeGrantView:()=>giraffeGrantView(state),
    giraffeHabitatView:()=>giraffeHabitatView(state),
    giraffeResidentsView:()=>giraffeResidentsView(state),
    giraffeCareView:()=>careLabels(state,({command:state.economy.nextCommand,balance:state.currency,resources:giraffeResources(state.world.resources).map(r=>({...structuredClone(r),refillPrice:giraffeServicePrice(r.kind)})),residents:giraffes(state.animals).map(a=>({...structuredClone(a),welfareParts:giraffeWelfareExplanation(state,a)}))})),
    giraffeSnapshot:()=>({animals:structuredClone(giraffes(state.animals)),width:state.world.width,height:state.world.height}),
    defaultGiraffeCareCell:(kind:GiraffeResourceKind)=>defaultGiraffeCareCell(state,kind),
    validateGiraffeCarePlacement:(kind:GiraffeResourceKind,cell:Point|null)=>validateGiraffeCarePlacement(state,kind,cell),
    prepareGiraffeGrant:(quote:GiraffeGrantQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareGiraffeGrant(state,quote),
    acceptCommittedGiraffeGrant(candidate:ZooSave,quote:GiraffeGrantQuote){
      if(disposed||(candidate.schemaVersion!==4&&candidate.schemaVersion!==5)||!validateState(candidate).ok)return false;const prepared=prepareGiraffeGrant(state,quote);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;compactNow();publish(Object.freeze({type:'giraffe-grant-claimed',amount:GIRAFFE_PRICES.grant,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    prepareGiraffeMission:(quote:GiraffeMissionQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareGiraffeMission(state,quote),
    acceptCommittedGiraffeMission(candidate:ZooSave,quote:GiraffeMissionQuote){
      if(disposed||(candidate.schemaVersion!==4&&candidate.schemaVersion!==5)||!validateState(candidate).ok)return false;const prepared=prepareGiraffeMission(state,quote);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;compactNow();publish(Object.freeze({type:'giraffe-mission-claimed',missionId:quote.id,amount:GIRAFFE_MISSION_RULES[quote.id].coins,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    buildGiraffeHabitat(anchor:Point,operationId:string,command:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'command' as const};const result=prepareGiraffeConstruction(state,anchor,operationId,command);if(!result.ok)return result;state=result.state;topology=reconcilePathAccess(state.world).topology;invalidateEdit();compactNow();publish(Object.freeze({type:'habitat-built',habitatId:result.habitatId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,habitatId:result.habitatId,duplicate:result.duplicate};
    },
    welcomeGiraffes(command:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareGiraffeWelcome(state,command);if(!result.ok)return result;state=result.state;reconcileGiraffeWelfare(state);invalidateEdit();publish(Object.freeze({type:'giraffes-welcomed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};
    },
    placeGiraffeCare(quote:GiraffeCareQuote){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareGiraffeCarePlacement(state,quote);if(!result.ok)return result;state=result.state;reconcileGiraffeWelfare(state);invalidateEdit();compactNow();publish(Object.freeze({type:'giraffe-care-changed',resourceId:result.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,resourceId:result.resourceId};
    },
    refillGiraffeCare(quote:GiraffeRefillQuote){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareGiraffeRefill(state,quote);if(!result.ok)return result;state=result.state;reconcileGiraffeWelfare(state);invalidateEdit();compactNow();publish(Object.freeze({type:'giraffe-care-changed',resourceId:result.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,resourceId:result.resourceId};
    },
    lionMissionView:()=>lionMissionView(state),
    prepareLionMission:(quote:LionMissionQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareLionMission(state,quote),
    acceptCommittedLionMission(candidate:ZooSave,quote:LionMissionQuote){if(disposed||(candidate.schemaVersion!==3&&(candidate.schemaVersion!==4&&candidate.schemaVersion!==5))||!validateState(candidate).ok)return false;const prepared=prepareLionMission(state,quote);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;compactNow();publish(Object.freeze({type:'lion-mission-claimed',missionId:quote.id,amount:LION_MISSION_RULES[quote.id].coins,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    lionGrantView:()=>lionGrantView(state),
    lionHabitatView:()=>lionHabitatView(state),
    lionResidentsView:()=>lionResidentsView(state),
    lionCareView:()=>{const s=state;return careLabels(state,{command:s.economy.nextCommand,balance:s.currency,resources:(s.schemaVersion===3||(s.schemaVersion===4||s.schemaVersion===5))?lionResources(s).map(r=>({...structuredClone(r),refillPrice:lionServicePrice(r.kind)})):[],residents:(s.schemaVersion===3||(s.schemaVersion===4||s.schemaVersion===5))?lions(s.animals).map(a=>({...structuredClone(a),welfareParts:lionWelfareExplanation(s,a)})):[]});},
    defaultLionCareCell:(kind:LionResourceKind)=>defaultLionCareCell(state,kind),
    validateLionCarePlacement:(kind:LionResourceKind,cell:Point|null)=>validateLionCarePlacement(state,kind,cell),
    prepareLionGrant:(quote:LionGrantQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareLionGrant(state,quote),
    acceptCommittedLionGrant(candidate:ZooSave,quote:LionGrantQuote){
      if(disposed||(candidate.schemaVersion!==3&&(candidate.schemaVersion!==4&&candidate.schemaVersion!==5))||!validateState(candidate).ok)return false;const prepared=prepareLionGrant(state,quote);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;compactNow();publish(Object.freeze({type:'lion-grant-claimed',amount:1800,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    buildLionHabitat(anchor:Point,operationId:string,command:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'command' as const};const result=prepareLionConstruction(state,anchor,operationId,command);if(!result.ok)return result;state=result.state;topology=reconcilePathAccess(state.world).topology;invalidateEdit();compactNow();publish(Object.freeze({type:'habitat-built',habitatId:result.habitatId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,habitatId:result.habitatId,duplicate:result.duplicate};
    },
    welcomeLions(command:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareLionWelcome(state,command);if(!result.ok)return result;state=result.state;invalidateEdit();publish(Object.freeze({type:'lions-welcomed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};
    },
    placeLionCare(quote:LionCareQuote){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareLionCarePlacement(state,quote);if(!result.ok)return result;state=result.state;invalidateEdit();compactNow();publish(Object.freeze({type:'lion-care-changed',resourceId:result.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,resourceId:result.resourceId};
    },
    refillLionCare(quote:LionRefillQuote){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareLionRefill(state,quote);if(!result.ok)return result;state=result.state;invalidateEdit();compactNow();publish(Object.freeze({type:'lion-care-changed',resourceId:result.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,resourceId:result.resourceId};
    },
    onboardingView:()=>firstMissionGuide(macawRuntimeView(state)),
    careOffer:(choice:CareChoice)=>disposed?null:careOffer(state,editor.revision,choice),
    prepareCareOffer:(quote:CareOffer)=>disposed||clock.inspect().paused
      ?{ok:false as const,reason:'stale' as const}
      :prepareCareOffer(state,editor.revision,quote),
    acceptCommittedCareOffer(candidate:ZooSave,q:CareOffer){
      if(disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;
      const prepared=prepareCareOffer(state,editor.revision,q);
      if(!prepared.ok)return false;
      const next=structuredClone(candidate);
      next.preferences={...state.preferences};
      prepared.state.preferences={...state.preferences};
      if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;
      state=next;
      invalidateEdit();
      for(const kind of new Set(q.lines.map(line=>line.kind))){
        const type=kind==='food'?'food-changed':kind==='water'?'water-changed':'perch-changed';
        publish(Object.freeze({type,tick:state.tick,gameTimeMs:state.gameTimeMs}));
      }
      return true;
    },
    starterQuote:(anchor?:Point)=>tour||disposed?null:quoteStarter(state,editor.revision,anchor),
    starterAlternative:(q:StarterQuote)=>tour||disposed?null:alternativeStarter(state,editor.revision,q),
    prepareStarter:(q:StarterQuote)=>tour||disposed||clock.inspect().paused
      ?{ok:false as const,reason:'stale' as const}
      :prepareStarter(state,editor.revision,q),
    acceptCommittedStarter(candidate:ZooSave,q:StarterQuote){
      if(tour||disposed||candidate.schemaVersion!==5||!validateState(candidate).ok)return false;
      const plan=prepareStarter(state,editor.revision,q);
      if(!plan.ok)return false;
      const next=structuredClone(candidate);
      next.preferences={...state.preferences};
      plan.state.preferences={...state.preferences};
      if(serializeZooSave(next)!==serializeZooSave(plan.state))return false;
      state=next;
      topology=reconcilePathAccess(state.world).topology;
      invalidateEdit();
      if(q.habitatCost)publish(Object.freeze({type:'habitat-built',habitatId:q.habitatId,tick:state.tick,gameTimeMs:state.gameTimeMs}));
      for(const cell of q.missing)publish(Object.freeze({type:'path-built',cell:{...cell},tick:state.tick,gameTimeMs:state.gameTimeMs}));
      return true;
    },
    missionView:()=>missionView(macawRuntimeView(state)),
    conservationGrantView:()=>conservationGrantView(state),
    elephantMissionView:()=>elephantMissionView(state),
    prepareElephantMission:(quote:ElephantMissionQuote)=>disposed||clock.inspect().paused?{ok:false as const,reason:'stale' as const}:prepareElephantMission(state,quote),
    acceptCommittedElephantMission(candidate:ZooSave,quote:ElephantMissionQuote){
      if(disposed||candidate.schemaVersion===1)return false;const prepared=prepareElephantMission(state,quote);if(!prepared.ok)return false;const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;state=next;compactNow();publish(Object.freeze({type:'eh-mission-claimed',missionId:quote.id,amount:ELEPHANT_MISSION_RULES[quote.id].coins,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    prepareConservationGrant:(quote:ConservationGrantQuote)=>prepareConservationGrant(state,quote),
    acceptCommittedGrant(candidate:ZooSave,quote:ConservationGrantQuote){
      if(disposed||candidate.schemaVersion===1)return false;
      const prepared=prepareConservationGrant(state,quote);if(!prepared.ok)return false;
      const next=structuredClone(candidate);next.preferences={...state.preferences};prepared.state.preferences={...state.preferences};
      if(serializeZooSave(next)!==serializeZooSave(prepared.state))return false;
      state=next;publish(Object.freeze({type:'conservation-grant-claimed',amount:conservationGrantView(state).amount,tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    claimMission(quote:MissionQuote){
      if(disposed||clock.inspect().paused||!authorized(quote?.command))return {ok:false as const,reason:'stale' as const};
      const next=structuredClone(state),view=macawRuntimeView(next),reason=claimMission(view,quote);if(reason)return {ok:false as const,reason};commitMacawRuntimeView(next,view);
      const valid=validateState(next);if(!valid.ok)return {ok:false as const,reason:'stale' as const};
      state=valid.value;compactNow();publish(Object.freeze({type:'mission-claimed',missionId:quote.id,amount:MISSION_RULES[quote.id].coins,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};
    },
    elephantOnboardingView:()=>elephantOnboardingView(state),
    elephantRecoveryView:()=>elephantRecoveryView(state),
    recoveryView:()=>recoveryView(macawRuntimeView(state)),
    recover(quote:RecoveryQuote):boolean{
      if(disposed||clock.inspect().paused||!authorized(quote.command))return false;
      const v=recoveryView(macawRuntimeView(state));if(!v.low||!v.available||v.key!==quote.key)return false;
      if(v.kind==='reclaim'&&v.cell){const q=api.quoteRemoval({kind:'path',cell:v.cell});return q.ok&&api.remove(q.quote,`edit-${state.economy.nextCommand.toString(16).padStart(32,'0')}`).ok;}
      if(v.kind.startsWith('repair-')){const k=v.kind.slice(7)as'food'|'water'|'perch',r=state.world.resources.find(r=>r.kind===k);return Boolean(r&&api[k]('remove',r.revision,v.command).ok);}
      if(!v.gift&&v.kind!=='rations'&&v.kind!=='open'&&v.kind!=='welcome'){
        if(v.kind==='habitat'&&v.cell)return api.buildHabitat(v.cell,`habitat-guided-${v.command}`,v.command).ok;
        if(v.kind==='path'&&v.cell)return api.buildPath(v.cell,v.command).ok;
        if(v.kind==='food-refill'||v.kind==='water-refill'){const k=v.kind==='food-refill'?'food':'water';return api[k]('refill',api[k+'View' as'foodView'|'waterView']().revision,v.command).ok;}
        if(v.kind==='food'||v.kind==='water'||v.kind==='perch')return api[v.kind]('place',0,v.command).ok;
        return false;
      }
      const next=structuredClone(state);
      if(v.kind==='path'&&v.cell&&v.gift){const p=preparePath(next.world,v.cell);if(!p.ok||p.duplicate||refundable(next,`path-${v.cell.x}-${v.cell.z}`).length)return false;next.world=p.world;next.economy.nextCommand++;next.economy.recovery.equipmentGrants++;}
      else {const view=macawRuntimeView(next);if(!supportTransaction(view,v))return false;commitMacawRuntimeView(next,view);}
      const connected=reconcilePathAccess(next.world),valid=validateState(reconcileWelfare(reconcileJourneys({...next,world:connected.world})));if(!valid.ok)return false;
      state=valid.value;topology=connected.topology;invalidateEdit();compactNow();publish(Object.freeze({type:'recovery-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    commandRevision:()=>state.economy.nextCommand,
    elephantCareView:()=>careLabels(state,elephantCareView(state)),
    elephantCareSnapshot:()=>elephantCareSnapshot(state),
    defaultElephantCareCell:(kind:ElephantCareKind)=>defaultElephantCareCell(state,kind),
    elephantCarePlacementView:(kind:ElephantCareKind,cell:Point|null)=>validateElephantCarePlacement(state,kind,cell),
    placeElephantCare(quote:ElephantCareQuote){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareElephantCarePlacement(state,quote);if(!result.ok)return result;state=result.state;invalidateEdit();compactNow();publish(Object.freeze({type:'elephant-care-changed',resourceId:result.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,resourceId:result.resourceId};
    },
    refillElephantCare(quote:ElephantCareRefillQuote){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'stale' as const};const result=prepareElephantCareRefill(state,quote);if(!result.ok)return result;state=result.state;invalidateEdit();compactNow();publish(Object.freeze({type:'elephant-care-changed',resourceId:result.resourceId,tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const,resourceId:result.resourceId};
    },
    elephantResidentsView:()=>elephantResidentsView(state),
    elephantSnapshot:()=>({animals:structuredClone(elephants(state.animals)),width:state.world.width,height:state.world.height}),
    welcomeElephants(command:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'command' as const};
      const result=prepareElephantWelcome(state,command);if(!result.ok)return result;
      const checked=validateState(reconcileJourneys(result.state));if(!checked.ok)return {ok:false as const,reason:'command' as const};state=checked.value;invalidateEdit();compactNow();publish(Object.freeze({type:'elephants-welcomed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};
    },
    elephantHabitatView:()=>elephantHabitatView(state),
    buildElephantHabitat(anchor:Point,operationId:string,expectedCommand:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'command' as const};
      const result=prepareElephantConstruction(state,anchor,operationId,expectedCommand);if(!result.ok)return result;
      if(!result.duplicate){const connected=reconcilePathAccess(result.state.world),checked=validateState(reconcileJourneys({...result.state,world:connected.world}));if(!checked.ok)return {ok:false as const,reason:'command' as const};state=reconcileWelfare(checked.value);topology=connected.topology;invalidateEdit();compactNow();publish(Object.freeze({type:'habitat-built',habitatId:result.habitatId,tick:state.tick,gameTimeMs:state.gameTimeMs}));}
      return {ok:true as const,habitatId:result.habitatId,duplicate:result.duplicate};
    },
    buildHabitat(anchor:Point,operationId:string,expectedCommand?:number){
      if(disposed||clock.inspect().paused||!authorized(expectedCommand))return {ok:false as const,reason:'command' as const};
      const prepared=state.schemaVersion!==1?prepareSpeciesHabitat(state.world,anchor,operationId,'macaw-aviary'):prepareHabitat(state.world,anchor,operationId);
      if(!prepared.ok)return prepared;
      if(!prepared.duplicate){const paid=structuredClone(state),reason=debit(paid,PRICES.habitat,'build',`buy-${operationId.slice(8)}`,prepared.habitatId);if(reason)return {ok:false as const,reason:reason==='duplicate'?'command' as const:reason};paid.economy.nextCommand++;const connected=reconcilePathAccess(prepared.world);const next=validateState(reconcileJourneys({...paid,world:connected.world}));if(!next.ok)return {ok:false as const,reason:'command' as const};state=reconcileWelfare(next.value);topology=connected.topology;invalidateEdit();compactNow();publish(Object.freeze({type:'habitat-built',habitatId:prepared.habitatId,tick:state.tick,gameTimeMs:state.gameTimeMs}));}
      return {ok:true as const,habitatId:prepared.habitatId,duplicate:prepared.duplicate};
    },
    buildPath(cell:Point,expectedCommand?:number){
      if(disposed||clock.inspect().paused||!authorized(expectedCommand))return {ok:false as const,reason:'command' as const};
      const prepared=preparePath(state.world,cell);if(!prepared.ok)return prepared;
      if(!prepared.duplicate){const paid=structuredClone(state),reason=debit(paid,PRICES.path,'build',`buy-path-${cell.x}-${cell.z}-${state.ledger.length}`,`path-${cell.x}-${cell.z}`);if(reason)return {ok:false as const,reason:reason==='duplicate'?'command' as const:reason};paid.economy.nextCommand++;const connected=reconcilePathAccess(prepared.world);const next=validateState(reconcileJourneys({...paid,world:connected.world}));if(!next.ok)return {ok:false as const,reason:'command' as const};state=reconcileWelfare(next.value);topology=connected.topology;invalidateEdit();compactNow();publish(Object.freeze({type:'path-built',cell:{...cell},tick:state.tick,gameTimeMs:state.gameTimeMs}));}
      return {ok:true as const,duplicate:prepared.duplicate};
    },
    visitors(open:boolean){if(tour||disposed||clock.inspect().paused||typeof open!=='boolean'||state.visitorFlow.open===open||(open&&ticketLimit(state)!==null))return false;state.visitorFlow.open=open;state.visitorFlow.cooldownTicks=0;publish(Object.freeze({type:'visitor-entrance-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;},
    visitorView:()=>countVisitors(state,arrivalsView(state)),
    visitorInspect:()=>({...(()=>{const v=state.visitors.find(v=>v.journey?.startedTick!==null&&v.journey?.startedTick!==undefined);return {attractionWelfare:attractionView(state).welfare??-1,attractionInterval:attractionView(state).intervalTicks,attractionReady:attractionView(state).ready?1:0,visitorWalkerSerial:v?.arrival?.serial??0,visitorWalkerX:v?.position.x??-1,visitorWalkerZ:v?.position.z??-1,visitorWalkerHeading:v?.journey?.heading??0,visitorWalkerRouteIndex:v?.routeIndex??-1,visitorEvaluated:state.visitorFlow.feedback.evaluated,visitorScored:state.visitorFlow.feedback.scored,visitorScoreSum:state.visitorFlow.feedback.scoreSum,visitorPositive:state.visitorFlow.feedback.positive,visitorNegative:state.visitorFlow.feedback.negative,visitorInterrupted:state.visitorFlow.feedback.interrupted,visitorObservationSamples:v?.experience?.samples??0,visitorObservationOccupied:v?.experience?.occupiedSamples??0,visitorObservationSum:v?.experience?.welfareHundredths??0,ticketAdmissions:ticketView(state).admissions,ticketRevenue:ticketView(state).revenue,ticketLedgerEntries:totals(state).counts.ticket,ticketPrice:TICKET_RULES.price,ticketWalkerPaid:v?.entry?.status==='paid'?1:0,ticketWalkerEntryTick:v?.entry?.tick??-1};})(),...Object.fromEntries([0,1,2].flatMap(i=>{const v=state.visitors.find(v=>v.arrival?.slot===i),a=v?.arrival,k=`visitor${i+1}`;return [[`${k}Serial`,a?.serial??0],[`${k}Age`,a?state.tick-a.spawnTick:0],[`${k}X`,v?.position.x??-1],[`${k}Z`,v?.position.z??-1]];}))}),
    visitorFocus:()=>{const visitor=visitView(state).actors[0];if(visitor)return visitor.at;const v=state.visitors.find(v=>v.journey?.startedTick!==null&&v.journey?.startedTick!==undefined)??state.visitors[0];return v?{...v.position}:null;},
    visitorSnapshot:()=>({visitors:structuredClone(state.visitors),width:state.world.width,height:state.world.height,tick:state.tick,gate:{...state.world.gate}}),
    birdInspect:()=>Object.fromEntries(macawRuntimeView(state).animals.sort((a,b)=>a.id.localeCompare(b.id)).flatMap((a,i)=>{const key=`bird${i+1}`;return [[`${key}X`,a.position?.x??-1],[`${key}Z`,a.position?.z??-1],[`${key}Height`,a.motion.elevation],[`${key}Phase`,['idle','walk-out','look','walk-home','ascend','perch','descend','seek-food','eat','leave-food','seek-water','drink','water-back','water-hop','leave-water','water-home','water-abort','seek-rest','rest','enrich'].indexOf(a.motion.phase)],[`${key}Sequence`,a.motion.sequence],[`${key}Welfare`,a.welfare],[`${key}HabitatFit`,a.habitatFit],[`${key}WelfareLow`,a.care.low?1:0],[`${key}Hunger`,a.hunger],[`${key}FoodEaten`,a.foodEaten],[`${key}Thirst`,a.thirst],[`${key}WaterDrunk`,a.waterDrunk],[`${key}Energy`,a.energy],[`${key}Enrichment`,a.enrichment],[`${key}RestedTicks`,a.restedTicks],[`${key}EnrichedTicks`,a.enrichedTicks]];})),
    birdSnapshot:()=>({animals:structuredClone(macawRuntimeView(state).animals),habitats:structuredClone(macawRuntimeView(state).world.habitats),width:state.world.width,height:state.world.height}),
    perchView:()=>perchView(macawRuntimeView(state)),
    perch(action:PerchAction,revision:number,expectedCommand?:number){if(disposed||clock.inspect().paused||!authorized(expectedCommand)||!Number.isSafeInteger(revision)||revision<0)return {ok:false as const,reason:'invalid' as const};const next=structuredClone(state),reason=macawTransaction(next,view=>perchTransaction(view,action,revision,state.economy.nextCommand));if(reason!=='ok')return {ok:false as const,reason};const resource=action==='remove'?state.world.resources.find(r=>r.kind==='perch'):next.world.resources.find(r=>r.kind==='perch');if(!resource)return {ok:false as const,reason:'invalid' as const};
      if(action==='remove'){const items=refundable(state,resource.id).map(r=>({kind:'refund' as const,relatedId:r.paidId,amount:r.amount}));const transaction=editLedger(state,`care-remove-${resource.kind}-${state.ledger.length}`,items);if(!transaction)return {ok:false as const,reason:'invalid' as const};next.currency=transaction.currency;next.ledger=transaction.ledger;}
      else{const fee=PRICES.perch,failure=debit(next,fee,action==='place'?'build':'supplies',`care-perch-${state.ledger.length}-${action}`,resource.id);if(failure)return {ok:false as const,reason:failure==='duplicate'?'stale' as const:failure};}next.economy.nextCommand++;const checked=validateState(next);if(!checked.ok)return {ok:false as const,reason:'invalid' as const};state=reconcileWelfare(checked.value);invalidateEdit();compactNow();publish(Object.freeze({type:'perch-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};},
    waterView:()=>waterView(macawRuntimeView(state)),
    water(action:FoodAction,revision:number,expectedCommand?:number){if(disposed||clock.inspect().paused||!authorized(expectedCommand)||!Number.isSafeInteger(revision)||revision<0)return {ok:false as const,reason:'invalid' as const};const next=structuredClone(state),reason=macawTransaction(next,view=>waterTransaction(view,action,revision,state.economy.nextCommand));if(reason!=='ok')return {ok:false as const,reason};const resource=action==='remove'?state.world.resources.find(r=>r.kind==='water'):next.world.resources.find(r=>r.kind==='water');if(!resource)return {ok:false as const,reason:'invalid' as const};
      if(action==='remove'){const items=refundable(state,resource.id).map(r=>({kind:'refund' as const,relatedId:r.paidId,amount:r.amount}));const transaction=editLedger(state,`care-remove-${resource.kind}-${state.ledger.length}`,items);if(!transaction)return {ok:false as const,reason:'invalid' as const};next.currency=transaction.currency;next.ledger=transaction.ledger;}
      else{const fee=action==='place'?PRICES.water:PRICES.waterRefill,failure=debit(next,fee,action==='place'?'build':'supplies',`care-water-${state.ledger.length}-${action}`,resource.id);if(failure)return {ok:false as const,reason:failure==='duplicate'?'stale' as const:failure};}next.economy.nextCommand++;const checked=validateState(next);if(!checked.ok)return {ok:false as const,reason:'invalid' as const};state=reconcileWelfare(checked.value);invalidateEdit();compactNow();publish(Object.freeze({type:'water-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};},
    foodView:()=>foodView(macawRuntimeView(state)),
    food(action:FoodAction,revision:number,expectedCommand?:number){if(disposed||clock.inspect().paused||!authorized(expectedCommand)||!Number.isSafeInteger(revision)||revision<0)return {ok:false as const,reason:'invalid' as const};const next=structuredClone(state),reason=macawTransaction(next,view=>foodTransaction(view,action,revision,state.economy.nextCommand));if(reason!=='ok')return {ok:false as const,reason};const resource=action==='remove'?state.world.resources.find(r=>r.kind==='food'):next.world.resources.find(r=>r.kind==='food');if(!resource)return {ok:false as const,reason:'invalid' as const};
      if(action==='remove'){const items=refundable(state,resource.id).map(r=>({kind:'refund' as const,relatedId:r.paidId,amount:r.amount}));const transaction=editLedger(state,`care-remove-${resource.kind}-${state.ledger.length}`,items);if(!transaction)return {ok:false as const,reason:'invalid' as const};next.currency=transaction.currency;next.ledger=transaction.ledger;}
      else{const fee=action==='place'?PRICES.food:PRICES.foodRefill,failure=debit(next,fee,action==='place'?'build':'supplies',`care-food-${state.ledger.length}-${action}`,resource.id);if(failure)return {ok:false as const,reason:failure==='duplicate'?'stale' as const:failure};}next.economy.nextCommand++;const checked=validateState(next);if(!checked.ok)return {ok:false as const,reason:'invalid' as const};state=reconcileWelfare(checked.value);invalidateEdit();compactNow();publish(Object.freeze({type:'food-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};},
    birdsView:()=>{
      const view=birdsView(macawRuntimeView(state));
      if(state.schemaVersion===5&&parkRuntime(state)&&state.park.names){
        for(const bird of view.birds){
          const name=state.park.names.find(n=>n.id===bird.id);
          if(name)bird.nickname=name.label;
        }
      }
      return view;
    },
    renameMacaws(names:AnimalName[]){
      if(disposed||clock.inspect().paused||state.schemaVersion!==5||!parkRuntime(state)||!validAnimalNames(names))return false;
      const birds=macawRuntimeView(state).animals;
      if(birds.length!==2||birds.some(b=>!b.habitatId)||names.some(n=>!birds.some(b=>b.id===n.id)))return false;
      const kept=(state.park.names??[]).filter(n=>!birds.some(b=>b.id===n.id));
      const labels=[...kept,...structuredClone(names)];
      if(!validAnimalNames(labels))return false;
      if(JSON.stringify(state.park.names??[])===JSON.stringify(labels))return true;
      state.park.names=labels;
      publish(Object.freeze({type:'preferences-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));
      return true;
    },
    birds(command:BirdCommand){
      if(tour||disposed||clock.inspect().paused)return false;
      const next=structuredClone(state);
      const view=macawRuntimeView(next);if(command==='welcome'){if(!welcomeBirds(view))return false;}else if(command==='reserve'){if(!view.animals.some(a=>a.habitatId))return false;view.animals.forEach(reserveBird);}else return false;commitMacawRuntimeView(next,view);
      const checked=validateState(next);if(!checked.ok)return false;state=reconcileWelfare(checked.value);invalidateEdit();publish(Object.freeze({type:'birds-changed',tick:state.tick,gameTimeMs:state.gameTimeMs}));return true;
    },
    editorSnapshot:()=>structuredClone(editor),
    quoteRemoval:(target:EditTarget)=>quoteRemoval(state,target,editor.revision),
    remove(quote:RemovalQuote,operationId:string){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'command' as const};
      if(quote.revision!==editor.revision||!authorized(quote.command))return {ok:false as const,reason:'stale' as const};
      if(quote.target.kind==='zebra-resource'){if(!/^edit-[a-f0-9]{32}$/.test(operationId))return{ok:false as const,reason:'command' as const};const prepared=prepareZebraEdit(state,editor,{action:'remove',quote});if(!prepared.ok)return prepared;state=prepared.state;editor=prepared.editor;publish(Object.freeze({type:'world-edited',tick:state.tick,gameTimeMs:state.gameTimeMs}));return{ok:true as const};}
      const checked=quoteRemoval(state,quote.target,editor.revision);if(!checked.ok)return checked;
      const transaction=editLedger(state,operationId,refundable(state,targetId(quote.target)).map(r=>({kind:'refund' as const,relatedId:r.paidId,amount:r.amount})));
      if(!transaction)return {ok:false as const,reason:'funds' as const};
      const connected=reconcilePathAccess(removedWorld(state.world,quote.target));
      const next=validateState(reconcileJourneys({...structuredClone(state),world:connected.world,currency:transaction.currency,ledger:transaction.ledger,economy:{...structuredClone(state.economy),nextCommand:state.economy.nextCommand+1}}));
      if(!next.ok)return {ok:false as const,reason:'command' as const};
      editor={revision:editor.revision+1,undo:{before:structuredClone(state.world),after:structuredClone(connected.world),refundIds:transaction.entries.map(e=>e.id)}};
      state=reconcileWelfare(next.value);if(state.schemaVersion!==1&&quote.target.kind==='elephant-resource')reconcileElephantWelfare(state);if(quote.target.kind==='giraffe-resource')reconcileGiraffeWelfare(state);topology=connected.topology;compactNow();publish(Object.freeze({type:'world-edited',tick:state.tick,gameTimeMs:state.gameTimeMs}));
      return {ok:true as const};
    },
    undo(operationId:string,expectedCommand?:number){
      if(disposed||clock.inspect().paused)return {ok:false as const,reason:'command' as const};
      if(zebraResourceUndo(editor.undo)){if(!authorized(expectedCommand))return{ok:false as const,reason:'stale' as const};if(!/^edit-[a-f0-9]{32}$/.test(operationId))return{ok:false as const,reason:'command' as const};const prepared=prepareZebraEdit(state,editor,{action:'undo',command:expectedCommand??state.economy.nextCommand,revision:editor.revision});if(!prepared.ok)return prepared;state=prepared.state;editor=prepared.editor;publish(Object.freeze({type:'world-edited',tick:state.tick,gameTimeMs:state.gameTimeMs}));return{ok:true as const};}
      const undo=editor.undo;if(!authorized(expectedCommand)||!undo)return {ok:false as const,reason:'stale' as const};
      const elephantWorld=elephantResourceUndoWorld(state.world,undo);if(!elephantWorld&&!sameWorld(undo.after,state.world))return {ok:false as const,reason:'stale' as const};
      const refunds=undo.refundIds.map(id=>ledgerProof(state,id));
      if(refunds.some(e=>!e||e.kind!=='refund'))return {ok:false as const,reason:'command' as const};
      const transaction=editLedger(state,operationId,refunds.map(e=>({kind:'restore' as const,relatedId:e!.id,amount:-e!.amount})));
      if(!transaction)return {ok:false as const,reason:'funds' as const};
      const connected=reconcilePathAccess(elephantWorld??undo.before),restored=structuredClone(state);if(restored.economy.recovery.habitatGrant&&connected.world.habitats.some(h=>h.id===restored.economy.recovery.habitatGrant!.id))restored.economy.recovery.habitatGrant.tick=state.tick;const proposed=reconcileJourneys({...restored,world:connected.world,currency:transaction.currency,ledger:transaction.ledger,economy:{...restored.economy,nextCommand:state.economy.nextCommand+1}});if(giraffeRestorationBlocked(proposed))return {ok:false as const,reason:'giraffe-space' as const};const next=validateState(proposed);
      if(!next.ok)return {ok:false as const,reason:'command' as const};
      const restoresElephantCare=undo.before.resources.some(r=>r.kind.startsWith('elephant-')&&!undo.after.resources.some(a=>a.id===r.id));if(restoresElephantCare&&elephantRestorationBlocked(next.value))return {ok:false as const,reason:'elephant-space' as const};
      state=reconcileWelfare(next.value);if(state.schemaVersion!==1&&restoresElephantCare)reconcileElephantWelfare(state);if(undo.before.resources.some(r=>r.kind.startsWith('giraffe-')&&!undo.after.resources.some(a=>a.id===r.id)))reconcileGiraffeWelfare(state);topology=connected.topology;invalidateEdit();compactNow();publish(Object.freeze({type:'world-edited',tick:state.tick,gameTimeMs:state.gameTimeMs}));return {ok:true as const};
    },
    economyView:()=>economyView(state),
    purchaseReason:(kind:'habitat'|'path')=>moneyReason(state,PRICES[kind]),
    /** Renderer-owned copy: excludes ledger, missions and unrelated entity state. */
    worldSnapshot:()=>structuredClone(state.world),
    macawWorldSnapshot:()=>structuredClone(macawRuntimeView(state).world),
    pathTopology:()=>structuredClone(topology),
    access:()=>accessSummary(topology),
    macawAccess:()=>accessSummary({...topology,habitats:topology.habitats.filter(h=>state.world.habitats.some(w=>w.id===h.habitatId&&(!('kind'in w)||w.kind==='macaw-aviary')))}),
    subscribe: bus.subscribe,
    snapshot: ()=>structuredClone(state),
    setPaused(value:boolean) { if(clock.inspect().paused!==value) { lastFrame=null; clock.setPaused(value); } },
    reset() { if(disposed)return; state=reconcileWelfare(structuredClone(baseline));invalidateEdit();topology=reconcilePathAccess(state.world).topology; lastFrame=null; clock.setSpeed(state.preferences.speed);clock.reset();compactNow(); publish(Object.freeze({type:'reset',tick:state.tick,gameTimeMs:state.gameTimeMs})); },
    dispose() { if(disposed)return; disposed=true; lastFrame=null; clock.dispose(); bus.dispose(); },
    overviewView:()=>zooOverview(state),
    inspect: ()=>{const finance=economyView(state);return ({editorRevision:editor.revision,canUndo:Boolean(editor.undo),undoCost:editor.undo?.refundIds.reduce((n,id)=>n+(ledgerProof(state,id)?.amount??0),0)??0,tick:state.tick,gameTimeMs:state.gameTimeMs,randomState:state.randomState,currency:state.currency,maintenancePeriod:state.economy.maintenancePeriod,maintenanceDue:finance.maintenanceDue,economyGrants:finance.grants,economySpent:finance.spent,economyRefunds:finance.refunds,ledgerEntries:totals(state).entries,journalRetained:state.ledger.length,journalArchived:state.economy.checkpoint.entries,journalCompactions:state.economy.checkpoint.compactions,commandRevision:state.economy.nextCommand,retiredVisitorThrough:state.economy.checkpoint.visitorThrough,retiredOpenCount:state.economy.checkpoint.openSerials.length,recoveryHabitatTick:state.economy.recovery.habitatGrant?.tick??-1,recoveryHabitatNonce:Number(state.economy.recovery.habitatGrant?.id.split('-').at(-1)??0),recoveryGrants:state.economy.recovery.equipmentGrants,recoveryRations:state.economy.recovery.rationBatches,recoveryLastRation:state.economy.recovery.lastRationTick??-1,birdCount:state.animals.filter(isMacaw).length,pathTiles:topology.pathTiles,reachablePathTiles:topology.reachable.length,connectedHabitats:topology.habitats.filter(h=>h.connected).length,routeCells:accessSummary(topology).routeCells,habitatCount:state.world.habitats.length,occupiedTiles:state.world.tiles.filter(t=>t.occupantId!==null).length,...clock.inspect(),subscribers:bus.inspect().subscribers,listenerErrors:bus.inspect().listenerErrors});},
  };
  return api;
}
