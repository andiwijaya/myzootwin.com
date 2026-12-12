import type {EntryLocale} from './locale.ts';

/** A restock never swaps places with a destructive action when a row is full. */
export function separateEdit(button: HTMLButtonElement|null, locale:EntryLocale) {
    if(!button?.parentElement)return;
    let menu=button.closest<HTMLDetailsElement>('details[data-edit-tools]');
    if(!menu){
        menu=document.createElement('details');
        menu.dataset.editTools='';
        button.before(menu);
        menu.append(document.createElement('summary'),button);
    }
    const label=locale==='id'?'Edit fasilitas':'Edit facility';
    const summary=menu.querySelector('summary')!;
    if(summary.textContent!==label)summary.textContent=label;
    const action=button.getAttribute('aria-label')||button.textContent||'';
    if(summary.getAttribute('aria-label')!==label+' · '+action)summary.setAttribute('aria-label',label+' · '+action);
    if(menu.hidden!==button.hidden)menu.hidden=button.hidden;
}
