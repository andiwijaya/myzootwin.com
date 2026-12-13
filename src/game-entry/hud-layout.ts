import {formatNumber} from './i18n-format.ts';
import {mountBuildScrollStability} from './build-scroll-stability.ts';
import { HUD_TABS, isHudTab, nextHudTab, welfareSummary, coinSummary, type HudTab } from './hud-summary.ts';
import type { BirdsView } from '../game/animals/autonomy.ts';
import type { EconomyView } from '../game/economy/spending.ts';
import type { ArrivalView } from '../game/visitors/arrivals.ts';
import type { MissionView } from '../game/missions/engine.ts';
import type { SpeedView } from './speed-panel.ts';
import type { SceneIdentity } from '../game/render3d/scene-selection.ts';
const copy = { en: { actions: 'Game actions', missions: 'Missions', care: 'Care', visitors: 'Guests', build: 'Build', options: 'Options', saveDetails: 'Save details', saved: 'Saved on this device', dirty: 'Changes pending', saving: 'Saving…', error: 'Not saved', conflict: 'Game changed in another tab', unreadable: 'Save needs recovery', unavailable: 'Temporary progress', status: 'Sanctuary status', tools: 'Zoo tools', welfare: 'Macaws {n}%', welfareScope: 'Average welfare of placed macaws: {n}%. Inspect elephant welfare in Care.', noBirds: 'No macaws', guests: 'Guests {n}', speed: 'Simulation speed {n}×. Open options', done: 'All macaw missions complete', mission: 'Current macaw mission {id}', coins: 'Zoo Coins {n}' }, id: { actions: "Aksi permainan", missions: 'Misi', care: 'Rawat', visitors: 'Tamu', build: 'Bangun', options: 'Opsi', saveDetails: "Detail simpanan", saved: 'Tersimpan di perangkat', dirty: "Menunggu simpan otomatis", saving: 'Menyimpan…', error: 'Belum tersimpan', conflict: "Permainan berubah di tab lain", unreadable: "Simpanan perlu pemulihan", unavailable: 'Progres sementara', status: 'Status suaka', tools: 'Alat suaka', welfare: 'Makaw {n}%', welfareScope: 'Rata-rata kesejahteraan makaw di aviari: {n}%. Periksa kesejahteraan gajah di Rawat.', noBirds: 'Belum ada makaw', guests: 'Tamu {n}', speed: 'Kecepatan simulasi {n}×. Buka opsi', done: 'Semua misi makaw selesai', mission: 'Misi makaw saat ini {id}', coins: 'Zoo Coins {n}' } };
/** The existing HUD receives the macaw view; keep its visible and accessible scope honest in a shared zoo. */
export function presentMacawHud(welfare:number|null,mission:string|null,locale:'en'|'id'){
 const c=copy[locale],n=welfare===null?'':formatNumber(welfare,locale);return{welfare:welfare===null?c.noBirds:c.welfare.replace('{n}',n),welfareLabel:welfare===null?c.noBirds:c.welfareScope.replace('{n}',n),mission:mission??'✓',missionLabel:mission?c.mission.replace('{id}',mission):c.done};
}
/** Reveal before focus/scroll; no simulation state changes live in the HUD. */
export function revealHudTarget(target: Element | null) {
    const root = target?.closest<HTMLElement>('[data-play-entry]'), pane = target?.closest<HTMLElement>('[data-hud-pane]');
    if (root && pane)
        root.dispatchEvent(new CustomEvent('hud-reveal', { detail: pane.dataset.hudPane }));
}
/** Restore an action's logical focus without scrolling the document or changing tabs. */
export function restoreHudActionFocus(target:Element|null|undefined,fallback?:Element|null){
    const candidate=target instanceof HTMLElement&&target.isConnected&&target.checkVisibility()&&!target.matches(':disabled')?target:fallback instanceof HTMLElement&&fallback.isConnected&&fallback.checkVisibility()?fallback:null;
    if(!candidate)return;
    if(!candidate.matches('button,a[href],input,select,textarea,summary,[tabindex]'))candidate.tabIndex=-1;
    candidate.focus({preventScroll:true});
}
/** Scroll a tool inside its own viewport; avoid moving the world behind the sticky chrome. */
export function scrollHudTarget(target: Element | null | undefined, align: 'start' | 'nearest' = 'nearest') {
    if (!target)
        return;
    const root = target.closest<HTMLElement>('[data-play-entry]');
    if (root?.dataset.hudActive === 'true') {
        const scroller = target.closest<HTMLElement>('[data-hud-panels]');
        if (scroller) {
            if (getComputedStyle(scroller).overflowY === 'visible') {
                target.scrollIntoView({block:align==='start'?'start':'nearest',behavior:'instant'});
                return;
            }
            const r = target.getBoundingClientRect(), p = scroller.getBoundingClientRect();
            if (align === 'start' || r.top < p.top + 6)
                scroller.scrollTop += r.top - p.top - 6;
            else if (r.bottom > p.bottom - 6)
                scroller.scrollTop += Math.min(r.top - p.top - 6, r.bottom - p.bottom + 6);
        }
        else
            root.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    else
        target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}
const toolsOpenKey = 'myzootwin.hud.tools-open.v1';
const bottomOpenKey = 'myzootwin.hud.bottom-open.v1';

export function mountHudLayout(root: HTMLElement, storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    const events = new AbortController(), chrome = root.querySelector<HTMLElement>('[data-hud-chrome]'), options = root.querySelector<HTMLDetailsElement>('[data-hud-options]'), tabs = root.querySelector<HTMLElement>('[data-hud-tabs]'), stats = root.querySelector<HTMLElement>('[data-hud-stats]');
    const toolsToggle = root.dataset.mapFirst === 'true' ? root.querySelector<HTMLButtonElement>('[data-zoo-tools-toggle]') : null;
    const toolsRail = toolsToggle ? root.querySelector<HTMLElement>('.hud-rail') : null;
    const bottomToggle = toolsToggle ? root.querySelector<HTMLButtonElement>('[data-zoo-bottom-toggle]') : null;
    const bottomPanel = bottomToggle ? root.querySelector<HTMLElement>('[data-zoo-bottom-panel]') : null;
    mountBuildScrollStability(root,events.signal);
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let viewportWidth = window.innerWidth;
    let pointerDown = false;
    let active = false, selected: HudTab = 'missions', disposed = false, balance = 1500, welfare: number | null = null, guests = 0, mission: string | null = 'Q01', speed: 1 | 10 = 1, lastChrome = 0;
    function readPanelOpen(key: string, fallback: boolean) {
        try {
            const value = storage?.getItem(key);
            if (value === 'true' || value === 'false') return value === 'true';
        } catch { /* The browser can block access to local preferences. */ }
        return fallback;
    }
    function savePanelOpen(key: string, open: boolean) {
        try {
            storage?.setItem(key, String(open));
        } catch { /* Keep the panel usable when preferences cannot be saved. */ }
    }
    let toolsOpen = toolsToggle ? readPanelOpen(toolsOpenKey, false) : false;
    let bottomOpen = bottomToggle ? readPanelOpen(bottomOpenKey, true) : true;
    if (toolsRail) toolsRail.id = 'zoo-tool-panels';
    function renderToolsToggle() {
        if (!toolsToggle) return;
        const copy = root.lang === 'id'
            ? (toolsOpen ? 'Tutup menu' : 'Buka menu')
            : (toolsOpen ? 'Close menu' : 'Open menu');
        if (toolsToggle.textContent !== copy) toolsToggle.textContent = copy;
        toolsToggle.hidden = !active;
        if (toolsRail) toolsRail.hidden = active && !toolsOpen;
        toolsToggle.setAttribute('aria-expanded', String(toolsOpen));
        if (root.dataset.zooToolsOpen !== String(toolsOpen)) root.dataset.zooToolsOpen = String(toolsOpen);
    }
    function renderBottomToggle() {
        if (!bottomToggle || !bottomPanel) return;
        const label = root.lang === 'id'
            ? (bottomOpen ? 'Sembunyikan panel bawah' : 'Tampilkan panel bawah')
            : (bottomOpen ? 'Hide bottom panel' : 'Show bottom panel');
        if (bottomToggle.textContent !== label) bottomToggle.textContent = label;
        bottomToggle.hidden = !active;
        bottomPanel.hidden = !bottomOpen;
        bottomToggle.setAttribute('aria-expanded', String(bottomOpen));
        if (root.dataset.zooBottomOpen !== String(bottomOpen)) root.dataset.zooBottomOpen = String(bottomOpen);
    }
    const set = (selector: string, text: string) => {
        const el = root.querySelector(selector);
        if (el && el.textContent !== text)
            el.textContent = text;
    };
    function select(tab: HudTab, focus = false, manual = false) {
        if(root.dataset.parkMode==='explorer')tab='care';
        selected = tab;
        for (const name of HUD_TABS) {
            const button = root.querySelector<HTMLButtonElement>(`[data-hud-tab="${name}"]`), pane = root.querySelector<HTMLElement>(`[data-hud-pane="${name}"]`);
            if (button) {
                button.setAttribute('aria-selected', String(name === tab));
                button.tabIndex = name === tab ? 0 : -1;
            }
            if (pane) {
                pane.hidden = active && name !== tab;
                pane.tabIndex = name === tab ? 0 : -1;
            }
        }
        if (manual)
            root.dispatchEvent(new CustomEvent('hud-panel-change', { detail: tab }));
        if (focus)
            root.querySelector<HTMLButtonElement>(`[data-hud-tab="${tab}"]`)?.focus({ preventScroll: true });
        root.dataset.hudTab = tab;
    }
    function measure() {
        if (disposed || !chrome)
            return;
        const h = Math.ceil(chrome.getBoundingClientRect().height);
        if (h !== lastChrome) {
            lastChrome = h;
            root.style.setProperty('--hud-chrome-height', h + 'px');
        }
    }
    function render() {
        if (disposed)
            return;
        const locale = root.lang === 'id' ? 'id' : 'en', c = copy[locale];
        renderToolsToggle();
        renderBottomToggle();
        for (const el of root.querySelectorAll<HTMLElement>('[data-hud-text]')) {
            const key = el.dataset.hudText as keyof typeof c;
            if (key in c && el.textContent !== c[key])
                el.textContent = c[key];
        }
        const phase = root.querySelector<HTMLElement>('[data-save-panel]')?.dataset.savePhase;
        if (active && (phase === 'saved' || phase === 'dirty' || phase === 'saving' || phase === 'error' || phase === 'conflict' || phase === 'unreadable' || phase === 'unavailable'))
            set('[data-save-status]', c[phase]);
        set('[data-hud-coins]', coinSummary(balance, locale));
        root.querySelector('[data-hud-coins]')?.setAttribute('aria-label', c.coins.replace('{n}', new Intl.NumberFormat(locale).format(balance)));
        root.querySelector('[data-hud-coins]')?.setAttribute('title', new Intl.NumberFormat(locale).format(balance) + ' ZC');
        const macawStatus=presentMacawHud(welfare,mission,locale);
        set('[data-hud-welfare]',macawStatus.welfare);
        root.querySelector('[data-hud-welfare]')?.setAttribute('aria-label',macawStatus.welfareLabel);
        root.querySelector('[data-hud-welfare]')?.setAttribute('title',macawStatus.welfareLabel);
        set('[data-hud-guests]', root.querySelector('[data-zoo-navigation]')?formatNumber(guests,locale):c.guests.replace('{n}', formatNumber(guests,locale)));
        root.querySelector('[data-hud-guests]')?.setAttribute('aria-label',c.guests.replace('{n}',formatNumber(guests,locale)));
        set('[data-hud-mission]',macawStatus.mission);
        root.querySelector('[data-hud-mission]')?.setAttribute('aria-label', macawStatus.missionLabel);
        set('[data-hud-speed]', speed + '×');
        root.querySelector('[data-hud-speed]')?.setAttribute('aria-label', c.speed.replace('{n}', formatNumber(speed,locale)));
        stats?.setAttribute('aria-label', c.status);
        tabs?.setAttribute('aria-label', c.tools);
        root.querySelector<HTMLElement>('[data-pause-status]')?.setAttribute('id', 'hud-pause-status');
        root.querySelector('[data-pause-toggle]')?.setAttribute('aria-describedby', 'hud-pause-status');
        measure();
    }
    function sync() {
        if (disposed)
            return;
        const was = active, state = root.querySelector('[data-renderer-panel]')?.getAttribute('data-renderer-state');
        active = state === 'ready';
        if (root.dataset.hudActive !== String(active)) {
            root.dataset.hudActive = String(active);
            root.dispatchEvent(new Event('hud-layout-change'));
        }
        if (stats)
            stats.hidden = !active;
        if (tabs)
            tabs.hidden = !active;
        if (options) {
            const saved = root.querySelector<HTMLElement>('[data-save-panel]')?.dataset.hasSave === 'true';
            options.hidden = !active && !saved;
            if (was && !active)
                options.open = false;
        }
        if (was && !active && state === 'closed')
            root.dataset.guided = 'false';
        select(selected);
        render();
        if (active && !was)
            queueMicrotask(() => {
                if (!disposed && active)
                    root.scrollIntoView({ block: 'start', behavior: 'instant' });
            });
        const phase = root.querySelector<HTMLElement>('[data-save-panel]')?.dataset.savePhase;
        if (['error', 'conflict', 'unreadable', 'unavailable'].includes(phase ?? '')) {
            const detail = root.querySelector<HTMLDetailsElement>('[data-hud-save-details]');
            if (detail && !detail.open)
                detail.open = true;
        }
    }
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-renderer-state', 'lang', 'data-save-phase', 'data-has-save'] });
    const resize = new ResizeObserver(measure);
    if (chrome)
        resize.observe(chrome);
    root.addEventListener('scene-economy-change', e => { balance = (e as CustomEvent<EconomyView>).detail.balance; render(); }, { signal: events.signal, capture: true });
    root.addEventListener('scene-birds-change', e => { const v = (e as CustomEvent<BirdsView>).detail; welfare = welfareSummary(v.placed, v.birds); render(); }, { signal: events.signal, capture: true });
    root.addEventListener('scene-visitors-change', e => { guests = (e as CustomEvent<ArrivalView>).detail.active; render(); }, { signal: events.signal, capture: true });
    root.addEventListener('scene-missions-change', e => { mission = (e as CustomEvent<MissionView>).detail.currentId; render(); }, { signal: events.signal, capture: true });
    root.addEventListener('scene-speed-change', e => { speed = (e as CustomEvent<SpeedView>).detail.speed; render(); }, { signal: events.signal, capture: true });
    root.addEventListener('hud-reveal', e => {
        const tab = (e as CustomEvent<unknown>).detail;
        if (isHudTab(tab)) {
            // Reveal the requested tool without replacing the player's toggle preference.
            toolsOpen = true;
            renderToolsToggle();
            select(tab);
            if (options)
                options.open = false;
        }
    }, { signal: events.signal });
    toolsToggle?.addEventListener('click', () => {
        toolsOpen = !toolsOpen;
        savePanelOpen(toolsOpenKey, toolsOpen);
        renderToolsToggle();
        root.dispatchEvent(new Event('hud-input-cancel'));
    }, { signal: events.signal });
    bottomToggle?.addEventListener('click', () => {
        bottomOpen = !bottomOpen;
        savePanelOpen(bottomOpenKey, bottomOpen);
        root.dispatchEvent(new Event('hud-input-cancel'));
        renderBottomToggle();
        bottomToggle.scrollIntoView({block: 'nearest', inline: 'nearest', behavior: 'instant'});
    }, { signal: events.signal });
    tabs?.addEventListener('click', e => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-hud-tab]');
        if (b && isHudTab(b.dataset.hudTab))
            select(b.dataset.hudTab, false, true);
    }, { signal: events.signal });
    tabs?.addEventListener('keydown', e => {
        const target = (e.target as HTMLElement).closest('[data-hud-tab]');
        if (!target)
            return;
        const next = nextHudTab(selected, e.key);
        if (next) {
            e.preventDefault();
            e.stopPropagation();
            select(next, true, true);
        }
    }, { signal: events.signal });
    root.addEventListener('click', e => {
        // Focusing a sticky toolbar control can reveal the site's preceding header.
        // Re-align after the action, without trapping ordinary page scrolling.
        if ((e.target as HTMLElement).closest('[data-hud-chrome], [data-hud-tabs], [data-hud-pane], [data-camera-controls], [data-preview-stage]'))
            queueMicrotask(() => {
                if (!disposed && active && !root.querySelector('dialog[open]') && !(root.hasAttribute('data-zoo-scope')&&window.innerWidth<900))
                    root.scrollIntoView({ block: 'start', behavior: 'instant' });
            });
        if ((e.target as HTMLElement).closest('[data-onboarding-exit]')) {
            select('build', false, true);
            if (options)
                options.open = false;
        }
    }, { signal: events.signal, capture: true });
    root.addEventListener('focusin', e => {
        const target = e.target as HTMLElement;
        // Never move a native pointer target between its down and up events.
        // Pointer actions align after click; keyboard/programmatic focus aligns here.
        if (pointerDown || !target.closest('[data-hud-chrome], [data-hud-tabs], [data-hud-pane], [data-camera-controls], [data-preview-stage]'))
            return;
        queueMicrotask(() => {
            if (!disposed && active && !root.querySelector('dialog[open]')) {
                // Flowing phone panels already use the browser's native focus scrolling.
                // Respect preventScroll during async care updates and focus restoration.
                if (!(root.hasAttribute('data-zoo-scope')&&window.innerWidth<900)) {
                    root.scrollIntoView({ block: 'start', behavior: 'instant' });
                    if (target.closest('[data-hud-pane]'))
                        scrollHudTarget(target);
                }
            }
        });
    }, { signal: events.signal });
    root.querySelector<HTMLElement>('[data-hud-panels]')?.addEventListener('keydown', e => {
        const target = e.target as HTMLElement;
        if (e.altKey || e.ctrlKey || e.metaKey || target.closest('input, select, textarea, [contenteditable="true"]'))
            return;
        const pane = target.closest<HTMLElement>('[data-hud-pane]');
        if (!pane || !active)
            return;
        const scroller = pane.closest<HTMLElement>('[data-hud-panels]');
        if (!scroller)
            return;
        // Phone panels flow in the document; keep native page keys on that scroll owner.
        if (getComputedStyle(scroller).overflowY === 'visible')
            return;
        const key = e.key, page = Math.max(44, scroller.clientHeight - 44);
        const step = key === 'PageDown' ? page : key === 'PageUp' ? -page : target === pane && key === 'ArrowDown' ? 44 : target === pane && key === 'ArrowUp' ? -44 : null;
        if (step !== null || (target === pane && (key === 'Home' || key === 'End'))) {
            e.preventDefault();
            e.stopPropagation();
            scroller.scrollTop = key === 'Home' ? 0 : key === 'End' ? scroller.scrollHeight : scroller.scrollTop + (step ?? 0);
        }
    }, { signal: events.signal });
    root.addEventListener('keydown', e => {
        if (e.key === 'Escape' && options?.open && !root.querySelector('dialog[open]')) {
            options.open = false;
            // Outside the menu, let the focused tool handle Escape (for
            // example, cancel an unpaid preview and restore its Plan focus).
            if (options.contains(e.target as Node)) {
                e.preventDefault();
                e.stopPropagation();
                options.querySelector<HTMLElement>('summary')?.focus();
            }
        }
    }, { signal: events.signal, capture: true });
    root.addEventListener('pointerdown', e => {
        pointerDown = true;
        if (options?.open && !options.contains(e.target as Node) && !root.querySelector('dialog[open]')) {
            options.open = false;
            if ((e.target as HTMLElement).closest('[data-preview-stage]')) {
                e.preventDefault();
                e.stopPropagation();
            }
        }
    }, { signal: events.signal, capture: true });
    window.addEventListener('pointerup', () => { pointerDown = false; }, { signal: events.signal, capture: true });
    window.addEventListener('pointercancel', () => { pointerDown = false; }, { signal: events.signal, capture: true });
    window.addEventListener('blur', () => { pointerDown = false; }, { signal: events.signal });
    options?.addEventListener('toggle', () => {
        if (options.open)
            root.dispatchEvent(new Event('hud-input-cancel'));
    }, { signal: events.signal });
    let revealedSelection: string | null = null;
    root.addEventListener('scene-selection-change', e => {
        const identity=(e as CustomEvent<SceneIdentity|null>).detail,key=identity?identity.kind+':'+identity.id:null;
        if(key===revealedSelection)return;
        revealedSelection=key;
        // Live resident/facility refreshes must not steal the chosen tab or scroll the phone.
        // Farm navigation keeps inspection available in Build without leaving the world.
        if (identity&&!root.hasAttribute('data-zoo-scope')) {
            select('build');
            queueMicrotask(() => {
                if (!disposed) {
                    const panel = root.querySelector<HTMLElement>('[data-scene-selection]');
                    if (panel && !panel.hidden)
                        scrollHudTarget(panel);
                }
            });
        }
    }, { signal: events.signal, capture: true });
    window.addEventListener('resize', () => {
        const widthChanged = viewportWidth !== window.innerWidth;
        viewportWidth = window.innerWidth;
        if (!active || disposed)
            return;
        // Phone address bars and keyboards change height during normal page scrolling.
        // Keep document position; only a new width requires cancelling held input here.
        if (widthChanged || !root.hasAttribute('data-zoo-scope'))
            root.dispatchEvent(new Event('hud-input-cancel'));
        if (resizeTimer)
            clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            resizeTimer = undefined;
            if (!disposed && active) {
                measure();
                if (!root.hasAttribute('data-zoo-scope'))
                    root.scrollIntoView({ block: 'start', behavior: 'instant' });
            }
        }, 60);
    }, { signal: events.signal });
    sync();
    return { dispose() {
            if (disposed)
                return;
            disposed = true;
            if (options)
                options.open = false;
            if (stats)
                stats.hidden = true;
            if (tabs)
                tabs.hidden = true;
            events.abort();
            observer.disconnect();
            resize.disconnect();
            if (resizeTimer)
                clearTimeout(resizeTimer);
            root.style.removeProperty('--hud-chrome-height');
            delete root.dataset.hudActive;
            delete root.dataset.hudTab;
            delete root.dataset.zooToolsOpen;
            delete root.dataset.zooBottomOpen;
            for (const pane of root.querySelectorAll<HTMLElement>('[data-hud-pane]'))
                pane.hidden = false;
        } };
}
