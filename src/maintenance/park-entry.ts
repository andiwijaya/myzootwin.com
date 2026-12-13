import {readParkMaintenance} from '../game/persistence/park-maintenance.ts';
import {mountZebraMaintenance} from './zebra-page.ts';

// The standalone incident bundle has no simulation, gameplay entry or writer.
mountZebraMaintenance(document.querySelector<HTMLElement>('[data-maintenance-page]')!,{
    read:()=>readParkMaintenance(indexedDB),
});
