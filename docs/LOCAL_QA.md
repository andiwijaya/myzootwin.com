# Local QA — repeatable foundation workflow

Use Node 24, npm, and repository dependencies. This workflow checks all public routes, the build, and the documented browser cases. The full gameplay and physical-device checks have separate harnesses.

## Commands from the repository root

```powershell
npm test
npm run qa:local
npm run qa:verify
npm run qa:serve
```

`npm test` discovers the root `tests/*.test.mjs` files using native Node strip-types. `qa:local` creates a unique ignored `.qa/runs/<runId>/` directory and runs the full discovered suite with complete TAP, Astro check/build, and HTTP checks of the public routes, the direct `/play` URL, both sitemap XML responses, and the custom 404. It also validates the static SEO contract. The unit stage uses at most four workers and has a 20-minute timeout. It records the source and build fingerprints, Git HEAD, test counts, and complete bounded logs. A changed input, failed command, incomplete or capped log, timeout, or bad route is FAIL.

For an SEO-only check after building, run `npm run qa:seo`. It checks canonical URLs, unique metadata, hreflang, internal links, image metadata, structured data, noindex, sitemap coverage, and the 404 artifact. Unpublished sections in `src/seo.mjs` remain crawlable so Google can read their noindex directive. Check Google Search Console separately for actual indexing.

After the automatic stages succeed, the overall status is deliberately **UNRUN** because the browser steps have not happened. `qa:verify` before a browser receipt exits **2 (UNRUN)**, not zero. A complete verified workflow exits **0 (PASS)**; any failed consistency check exits **1 (FAIL)**. This explicit UNRUN exit is expected, not a request to bypass the browser stage.

`qa:serve` reads `.qa/latest.json` (or accepts an exact run ID after `--`), rejects a changed source/build and occupied ports, and owns only its two direct Node child processes: actual built `/play/` at **127.0.0.1:4321** and the labelled renderer fixture at **127.0.0.1:4322/tests/browser/.generated/preview-harness.html**. No alternate-port retry or unowned process kill. Leave this command running during the browser recipe. For agent execution, allocate an open PTY (`exec_command` with `tty:true`); a plain-pipe exec session may close stdin before the stop command. A normal foreground PowerShell terminal already provides interactive stdin. Type `stop` and Enter in this foreground command for graceful child shutdown and verified free ports. Ctrl+C also requests a stop when delivered normally; an external forced interruption may prevent its final receipt, so verify the ports separately in that case. Preview output is bounded; any overflow prevents final PASS. The generated fixture is ignored, contains the run/build/source IDs and is not an Astro product route.

## Supported browser recipe (manual via the approved runtime)

For loopback runs, use the documented isolated in-app browser or computer-use runtime. Browser `evaluate` is for read-only DOM and diagnostic observations. Use the actual buttons, selects, and navigation APIs. Screenshots must capture the actual canvas and be visually inspected. Dimensions describe browser viewports.

Start from the generated `browser-template.json`, preserving the exact run/build/source identities. Save the completed receipt as `browser-receipt.json` in that run directory. Set real UTC `startedAt`, `finishedAt`, per-case `observedAt`, `method: approved-cua-isolated-browser`, `physicalDevice: false`. Each case starts UNRUN; only record PASS after actual observation. A failed action records FAIL and its evidence; fix/retest rather than relabeling a failed/stale receipt. Record all eight cases below.

For all three native views, measure the map frame before and after hiding the controls. Record `bottomPanel` with `originalWidth`, `originalHeight`, `collapsedWidth`, `collapsedHeight`, `originalArea`, `collapsedArea` and `beside`. Areas are canvas rectangles clipped to the viewport in CSS pixels squared. At 1366×768 the panel sits to the right. Hiding it must widen the frame, increase visible area by at least 25% and retain at least 90% of the height. In portrait and landscape on phones the panel sits below. Require greater height and visible area with no loss of width. Check that the camera commands remain visible, the controls reopen and both menu states survive reload.

| Case | Actual actions and required `data` |
|---|---|
| `desktop-native` | Actual built `/play/`; set/verify **1366×768**, wait for the map to open, and inspect the canvas. Record `width,height,documentWidth,state:'ready',canvas:1,visualReviewed:true,entryScript` (pathname of the actual built PlayEntry script). Save `screens/desktop-native.jpg`. |
| `portrait-native-id` | Use working Settings to choose ID, close/Escape; set/verify **360×780**, inspect canvas and readable controls. Same data plus `lang:'id'`. Save `screens/portrait-native-id.jpg`. |
| `landscape-native-id` | Set/verify **780×360**, inspect actual canvas/UI with no page overflow. Same ID data. Save `screens/landscape-native-id.jpg`. |
| `native-lifecycle` | Open labelled fixture. Read visible `#qa-run-id`, `#qa-build-id`, `#qa-source-id` into `harnessRunId,harnessBuildId,harnessSourceId`. Record `samples` from the DOM `#qa-diagnostics`: `ready`, `paused`, `still-paused` after other UI actions, `resumed`, and `closed`. Each sample has `name` plus the diagnostic fields. Confirm time/tick/event/world visual time, one session/subscriber/RAF and zero resources after Close. |
| `injected-failure-retry` | With a native fixture canvas, use **Inject context loss** (WEBGL_lose_context). Record `source:'WEBGL_lose_context',failedState:'error',failedReason:'context-lost',failedCanvas:0,failedSubscribers:0`; press Retry and record `retryState:'ready',retryCanvas:1`. This is an injected test, never a physically unsupported-device claim. |
| `navigation-reload` | Start the mission with the keyboard, pause, and wait for Saved. Follow the journal link to `/animals/`, then go Back to `/play/` and reload. Record `journalPath,returnPath,returnCanvas:1,reloadCanvas:1,canonical:'https://myzootwin.com/play/'` and `checkpoints` with `{paused:true,tick,revision,currency}` from before navigation, after Back, and after reload. The three checkpoints must match. |
| `tutorial-home` | Follow the guide from the Indonesian home at 1366×768 and the English home at 360×780. For each entry in `pages`, record `lang,home,guide,width,height,chapters,chapterIds,mobileScreens,desktopScreens,play,canonical,homeOverflow,guideOverflow`. Compare all 13 chapter IDs in DOM order with `TUTORIAL_CHAPTERS` in `scripts/qa/tooling.mjs`. Match each heading and link to the contents list. Check search in both languages, including the shop, train, zones, night safari and modes. Verify six mobile and six desktop screenshots, then follow Play. |
| `animal-articles` | Open the article index from the home page at 1366×768 and 390×844. Each entry in `profiles` includes `width,height,index,overflow,articles`. Follow all five links in order, return to the index after each visit and record `path,photo,canonical,play,overflow` for each article. Check the distinct 1280×853 photos, alt text and links to the game, relevant guide and original source. |

Use the runtime's real native-product warn/error log read with limit **200**; save `console:{entries,limit:200,capped:false}`. If 200 entries are returned, mark capped and investigate; do not call capped history a clean console. This receipt is an operator-observed runtime capture window, not independent instrumentation of every browser event or a performance test. Fixture context-loss diagnostics are labelled separately from native-product console results.

Before finishing the receipt, close only owned tabs, reset the temporary viewport and set `ownedTabsClosed:true,viewportReset:true`. Do not leave PASS defaults in a template. The verifier checks method, timestamps, all eight cases, exact build/script/fixture identities, numeric viewport/core ownership observations, explicit pause/recovery, native console completeness, JPEG presence/hash/size/distinctness and current unchanged source/build. Browser interaction and visual judgment remain **manual through the approved runtime**; receipt consistency/HTTP/unit checks are automated. This is not an unattended browser-driver claim.

Save screenshots through the supported browser screenshot API. When the runtime can only write to its authorized workspace, save there first, then copy those exact own screenshot/receipt bytes into the run with an authorized file operation. Never fabricate a PNG/JPEG from DOM, fabricate missing observations, use placeholders or recover an earlier run's screenshots as new evidence.

Type `stop` and Enter in `qa:serve`, wait for its stopped/free-port receipt, then:

```powershell
npm run qa:verify
```

Optional exact-run selection: `npm run qa:verify -- 20261031T000000Z-12345678` (replace with the actual generated ID). Each verification attempt appends a status/hash record to `verification-attempts.jsonl`; failures and an initial UNRUN remain visible. `report.json` is the current result, not a production release approval.

## Offline QA for restricted hosts

If the host blocks loopback requests, use private local IPC for the same Astro preview HTTP handler and launch a temporary Chromium with Playwright. Install Playwright and its supported browser in the QA environment, or set `MYZOO_QA_PLAYWRIGHT_MODULE` and `MYZOO_QA_CHROME` to absolute paths for an existing installation. The browser receives the actual product responses through IPC and loads the separately bundled, run-labelled fixture. External requests are blocked for this test context.

```powershell
npm run qa:local -- --offline
npm run qa:browser
npm run qa:verify
```

`qa:browser` records all eight browser cases and saves three JPEGs. Inspect them and set `visualReviewed` only on reviewed screenshot cases in the generated receipt before running `qa:verify`. The verifier checks the method against the run's HTTP transport and applies the same viewport, identity, lifecycle, console, and screenshot requirements. Offline runs cover local build behavior. Production HTTP/CDN and physical-device checks remain separate.

## Artifact bounds and preservation

Generated runs are ignored. At five runs, a new run refuses to start until reviewed/archived. Each screenshot is at most 2MB; at most eight screenshots are accepted. The normal recipe captures three. Preserve only a bounded, selected report/log/receipt/screenshot set under `docs/qa/<feature>` for a local feature commit; never commit `dist`, dependencies, massive video or a whole unreviewed cache.

```powershell
npm run qa:prune
npm run qa:prune -- --apply
```

Prune defaults to a **dry run**, retains the newest three generated runs and only accepts directories marked by this tool's `qa-owner.json`. Apply verifies the resolved absolute path remains under this repository's literal `.qa/runs` root and refuses symlinks/unknown directories. It never prunes `docs/qa`, source, existing media, saves or Git rollback history. Archive any needed evidence before applying. No automatic deletion of historical receipts.

Physical Android/iOS/Safari, FPS/network/soak tests, actual gameplay/save/mission E2E and live production tests remain separate UNRUN gates until those features/environment exist. See the living PRD and M0-01 external Cloudflare blocker. Reference for native test semantics: [official Node test runner](https://nodejs.org/docs/latest-v24.x/api/test.html); execution here is verified on the installed Node version, not an upgrade.

## M1-02 camera checks

After Open, zoom in before dragging: overview locks pan so the complete island stays framed. Native approved-runtime checks use actual canvas wheel and drag, verify unchanged page scroll inside the canvas, then verify page scrolling outside it preserves camera state. Focus the world for arrow keys, +/−, Home and Escape; toolbar/dialog interactions must not pan it. Capture both overview and a zoomed/panned view with the current build identity.

The labelled fixture's **Run injected camera checks** runs nine explicit DOM-event integration scenarios for tap/drag, two-finger pinch, pointercancel, lost capture, wheel bounds, UI isolation, keyboard/Escape and pause. Run at1366×768,360×780 and780×360; save actual result output. This is injected PointerEvent/WheelEvent/KeyboardEvent coverage, never physical touch or OS pinch evidence. Unit tests separately verify the ray through the real orthographic view center remains within the ground map under adversarial inputs.

For orientation interruption: use **Begin injected camera gesture**, record cameraPointers1, set/verify a new viewport through the approved capability, then confirm cameraPointers0 after ResizeObserver and actual layout. The diagnostic readout is throttled250ms; do not mistake a previous DOM snapshot for current dimensions. Read actual DOM innerWidth/innerHeight and use a subsequent fresh diagnostic update before accepting the result. Repeat portrait→landscape. Pause/remount/unmount/context loss must release pointers; disposed controls must have cameraControlsDisposed true with no RAF/subscriber/GPU ownership remaining.

Keep the six base receipt cases and the same final-source freshness checks. Record native versus injected method per additional evidence file. Performance probes remain callback/CPU-submit measurements on a small entry canvas, not true FPS or physical mobile benchmarks.

## M1-03 selection checks

On actual built /play, click visible grass and a visible tree/entrance. Check the 3D bounds/ground cue matches the object and the bilingual identity panel names it; labels use1-based map coordinates. Verify a canvas click does not shift page scroll, drag/wheel/Home keep selection, and the panel itself does not pick through. Empty canvas background, Dismiss and Escape clear the marker, identity dataset and hidden title/location/detail. Enter/Space with the world focused inspect its visible-center reticle; toolbar keys remain scoped to UI. Reopen/history/reload must begin with no selection. Capture actual selected object/tile pixels across the viewport matrix; do not substitute a successful DOM assertion for visual review.

The labelled fixture's **Select gate fixture** uses QA-projected coordinates and injected pointer events, explicitly not native/physical input. Let the actual marker render, then **Run injected selection checks** at1366x768,360x780 and780x360. Save12-case result output per size. It checks visible triangle ownership, repeat-tap idempotence, drag/pinch with/without prior selection, empty deselection, panel isolation/dismissal, locale, cancel/late release, pause, keyboard and bounded marker reuse. Run existing camera checks too.

For orientation: with the gate selected, Begin injected camera gesture, record one held pointer, resize via approved viewport, then verify pointer0 and the same gate ID/identity/marker after a fresh250ms readout. Repeat portrait to landscape. Lose context/remount/unmount with active selection; verify selectionDisposed/controlsDisposed true and all ownership counters0, then Retry has no identity/marker/title left over. The indicator owns two reusable geometries/materials. Once rendered, hidden indicator GPU resources/programs remain cached for reuse until session close; this is intentional bounded ownership, not a leak.

Performance evidence distinguishes unselected warmed idle frames from selected marker frames (actual selected gate adds three draws/four triangles with the current transparent double-sided fill). These remain callback/CPU-submit measurements, not presented FPS, touch latency, physical Android or a soak certificate.

## M3-01 entrance arrival checks

On a fresh fixture, **Run fresh sequential regression chain (QA only)** runs the existing suites in order, followed by arrival checks, without manual idle gaps. Wait for final PASS/FAIL; per-step outputs remain available. Manual individual suite buttons are still useful for diagnosis. After the existing camera, selection, placement, path, editing, macaw, animal, feeding, water, rest and welfare sequence finishes, run **Run real entrance-arrival checks** in the labelled fixture. Start only once and wait for terminal PASS/FAIL; macaw and visitor hooks now show RUNNING and disable overlapping starts. The eight new cases use actual fixed ticks and product commands (not accelerated state/time injection): closed state, blocked unconnected intake, real adjacent path construction, separated cap3, pause, ID/EN and entrance focus, safe closing/drain, and unique reopen with shared model buffers. Run at1366x768,360x780 and780x360. Preserve any failure before a fresh attempt.

Test the actual built product on4321 separately. Place a path beside the real gate (the baseline gate is1,8;1,7 is a legal neighbor), open the entrance, and press View entrance. Inspect actual people at normal game scale, native open/close and keyboard controls, stable IDs, the cap and no page overflow. These are viewport tests, not physical Android/touch proof. The existing native receipt cases and screenshot limits still apply.

With three active arrivals and two macaws, record the existing five-second callback probe and resource diagnostics. CallbackHz is not presentation FPS; CPU model buffer bytes are not GPU memory. Explicitly injected hidden/context-loss/remount scenarios must preserve visitor serials, age, cooldown, positions and intake state as well as animal/resource fields. Closed/unmounted sessions must have zero visitor models/geometries/materials and zero pending frames/subscribers. M3-01 is entrance-only and must not claim habitat navigation, satisfaction, paid admissions, durable save or a completed game.

The rest/enrichment browser recovery window is bounded by1,800 accepted simulation ticks and210 wall-clock seconds. Exhausted birds must finish urgent food/water and recover energy before exploration. Completion still requires real benefit ticks and observed enrichment gain (or a correctly capped100 score), not elapsed time alone. Failures retain the starting/current state and a bounded350-sample tail; the renderer is paused at the end. These are recovery-test budgets, not gameplay pacing or FPS claims.

## M3-02 path/view/return checks

Use the fresh sequential chain once per desktop1366x768, portrait360x780 and landscape780x360. It now ends with **Run real visitor path/view/return checks**: ten additional cases,152 total per viewport. The navigation cases use actual unaccelerated fixed ticks and native WebGL; DOM clicks and projected touch are explicitly fixture input. Existing welfare seeds remain labelled QA-only. Wait for final PASS/FAIL, preserve failures, and never rerun a RUNNING hook. This is approved in-page orchestration, not a standalone browser driver.

On the actual built4321 product, build the aviary at4,4, prepare the two macaws/care, and place actual path cells1,7 →2,7 →3,7 →3,6 →3,5 from gate1,8. Open the entrance. Observe a guest walking to the fence, turning to view it, then returning; two guests may wait in separate entrance bays. Find visitor targets the actual current walker. Close entrance via mouse or keyboard and confirm everyone leaves with no new admission/income. Try a broken route and a live return-bridge removal: it must give an actionable ID/EN reason without changing topology. Safe unused-branch cancellation must remain atomic. Native mouse/keyboard coverage and CSS sizes are distinct from injected touch and physical devices.

V1 traffic policy: one shared narrow corridor owner for the entire outward/view/return/exit trip, two FIFO waiting bays. The PRD requires bounded simple path visits, not simultaneous bidirectional walking. This avoids crossing bodies without teleport or fabricated waiting paths. Stable IDs and explicit queued/exiting state prove eventual service; the deterministic4200-tick fixture serves the first ten arrivals in order, completes14 views, and observes maximum550 waiting ticks. That is accelerated simulation evidence, not real-time soak or FPS. All21 legal habitat anchors have actual legal routes; gaps/diagonals/water/scenery/occupancy do not grant access. A center-bay guest already present before connectivity is enabled clears first, then side bays follow FIFO. Without a reachable habitat, gate greetings retain the bounded M3-01 cycle and do not count as a habitat view.

Pause/context-loss/retry/remount checks now compare63 actual animal/resource/journey fields, including heading, route index, queue counts and completed views. Repeat remounts in all viewports, including explicitly injected hidden interruption. Verify one RAF/subscriber, zero disposed resources and no changed serial/progress. Record callback/CPU-submit and nonstandard heap observations with their stated limits. Presented FPS/GPU memory/native background/physical Android/full-game15-minute soak remain unverified. Version1 is still unpublished page-session state; durable autosave and migrations remain M5. Current visitors create neither satisfaction scores nor ticket ledger entries; those are M3-03/04.

## M3-03 per-visit satisfaction

The fresh sequential fixture chain now includes **Run labelled visitor satisfaction checks** last:13 additional cases,165 per viewport,495 across1366x768/360x780/780x360. Starting snapshots are explicitly injected QA data produced by the real deterministic core at a pending view/access decision. They contain no completed feedback. Actual WebGL and unaccelerated observation/care/visit ticks produce the outcomes afterwards. The real refill recovery case completes a poor33 score then a new62 score after301 accepted ticks; old feedback remains immutable. These are labelled fixture results, not native physical-device or unaided-player claims. Preserve failures and await terminal PASS/FAIL once per hook; no standalone browser driver/Actions.

On the actual4321 product, build the real aviary/path/care loop, welcome the two birds and open the entrance. Pending guests must have no fabricated score. Keep food/water available to observe a satisfied completed visit. Remove care through the actual confirmation dialogs and observe later concerned guests with concrete welfare/care feedback; old visit scores remain historical. Rebuild/refill only when placement guards permit, and observe recovery on a later visit. Native proof includes66/80 satisfied visits,55/46/33 concerned visits, then later62/60 scores after real care restoration, plus a keyboard entrance close yielding two unscored interruptions. Individual numbers are measured examples, not promises of final balancing. Check the integer aggregate against its scored-visit count; interrupted visits are displayed separately and excluded. Switch ID/EN, resize portrait/landscape, inspect actual native pixels/console, original journal navigation and direct reload.

Scoring averages the actual target habitat's current per-animal welfare during30 facing/view ticks. Each tick contributes the mean welfare of animals present; empty periods contribute0 to the visit score. The UI separately reports welfare observed while animals were present and percentage of observation time with animals. Round the final visit mean to a whole0–100 score; starting satisfied threshold60. Entirely empty, no-habitat and unreachable experiences have distinct0-score explanations. Interrupted observations retain their genuine partial sample but have no final score. One immutable result per stable visitor ID updates integer totals and a bounded4-record recent list. No ticket, ledger, mission reward or money is created.

Queue wait has no hidden satisfaction penalty; preserve the documented narrow-corridor FIFO policy and550-tick measured wait as a pacing consideration. **PRD4.5 welfare/access attraction or spawn-rate curve remains an explicit M3-06 tuning requirement.** Scoring is not proof that this attraction curve or final pacing is implemented. Current fixed intake interval/cap remain unchanged.

Repeat pause/context/retry/remount including injected visibility with72 animal/resource/navigation/satisfaction fields and actual UI summary/history text unchanged. Confirm one tick/RAF/subscriber and complete resource release; snapshots/views must not mutate authoritative feedback. The unpublished version1 schema now validates experience samples, outcome reasons, scores, unique bounded history and summary totals. This is not M5 durable persistence/migration or a full-game soak. Physical Android/native touch/background, presented FPS/GPU timing and live production remain unverified. Existing long preview HUD, BASE-01/02 and lazy-chunk warning remain later work.

## M3-04 exactly-once gate tickets

The fresh chain now ends with **Run labelled ticket admission checks**:15 additional cases,180 per viewport,540 total at1366x768/360x780/780x360. Starting snapshots are whole serializable QA states prepared by the real core; paid seeds carry their actual admission, ledger and paid visitor decision together. They never inject an isolated balance or paid body. After each seed, actual unaccelerated ticks/WebGL and product commands establish the result. Preserve failures and wait once for terminal PASS/FAIL. No standalone browser driver or Actions.

Tickets currently cost10 fictional ZC (starting config, not final balancing). Only a real crossing from the gate to a legal connected path toward an inhabited habitat pays. Spawn, queue, promotion and cancelled entry before crossing pay0. An empty-habitat entry is permanently free for that ID; adding birds or completing a view cannot charge it later. Closing after an actual admission retains its genuine single receipt; this is distinct from charging a cancelled entry. Viewing, feedback, HUD clicks and repeated Open do not pay. Current building/care supplies remain free until M3-05.

On actual4321 product, build the aviary at4,4 with two macaws/care and actual path1,7 →2,7 →3,7 →3,6 →3,5. Open then immediately close before entry; verify1500 ZC/0 receipts after departure. Reopen and observe1510/1 at the real gate crossing while completed views are still0. Close by keyboard; verify no queued payments. Close/open the3D renderer in the same page and verify the complete financial state survives. A new unique admitted visitor may earn the next10 ZC. Switch ID/EN and inspect all three viewports, actual ledger-derived labels and unpaid/paid people. Navigate to Animals/back and fully reload: fresh preview must reset world, visitors, receipts and currency together to1500/0. This is explicitly a page-session boundary, NOT M5 autosave persistence.

The45 new browser cases cover the boundary, duplicate commands, view completion, pause/no redundant writes, interruption, new identity, bilingual copy, paid remount, complete serialized paid handoff, free-then-inhabited entry and whole reset. White-box tests additionally replay duplicate transactions100 times, exercise rejected/detached/forged entry, dropped/large frames, all21 legal inhabited anchors, both legal gate approaches, incomplete paid restores and financial-capacity/overflow cases. Atomic records commit before observational events; observers cannot mint money.

Lifecycle verification now compares79 animal/resource/journey/satisfaction/financial fields plus actual feedback, balance, last receipt, session note and each person's ticket UI. Six remounts, two injected context retries, three injected visibility checks and11 clean teardowns preserve complete paid state. Console on native product must remain empty/uncapped. Existing shader/context errors in explicitly injected failure tabs are labelled separately. Three5-second callback/CPU-submit probes with three visitors/two birds are not presentation FPS, GPU memory or physical Android evidence.

Financial history is bounded at1024 ledger entries/receipts without truncation; intake pauses with an explanatory message at capacity or unsafe-integer balance. This keeps a tested fully capped state within the existing1,000,000-character serialization limit. M3-05 must respect the shared ledger budget when adding debit transactions, and M5/M6 must review long-session save/compaction policy without discarding idempotence proof. Required welfare/access attraction curve and final FIFO pacing remain M3-06. Physical Android/native background/full-game15-minute soak/live production remain unverified; BASE-01/02, long preview scrolling and lazy-chunk warning remain recorded.

## M3-05 atomic paid construction, supplies and upkeep

The fresh sequential chain now ends with **Run labelled atomic spending checks**:12 new cases,192 per viewport,576 across1366x768/360x780/780x360. Wait once for terminal PASS/FAIL and preserve failures. Whole explicitly labelled QA seeds establish insufficient funds, due maintenance and history capacity; subsequent product controls and unaccelerated ticks produce results. No isolated balance/body/receipt injection, standalone browser driver or Actions. New browser financial conservation uses actual starter/reward grants, real spending/refunds and ticket receipts; old free-preview assertions now verify specific300/15/80/60 ZC debits and paid refunds, while cancellation/replay/failure invariants remain.

Starting prices in `game/economy/prices.ts`: habitat300, path tile15, feeder80, water bowls60, rest garden80, food refill service8, water refill service4 ZC. A refill service has the same disclosed fee even when only part of the stock is missing. Entirely full, stale, invalid, unaffordable, cancelled or paused actions spend nothing. Actual structure debits are fully refundable once; refill fees are never refunded. Undo repays the exact original refund and cannot overdraw. Resource refund dialogs and Undo labels show the actual amount. Existing geometry/animal safety rules still apply.

On actual4321 product, inspect prices at1500 ZC; preview/cancel stays1500; build habitat yields1200. Use keyboard Enter to select its visible center, open removal, cancel without change, then confirm actual300 refund and repay300 through Undo. The displayed amount must match. Cancel a feeder preview, then build80 and refill8; cancelling removal costs0 and the dialog quotes actual80 refund. Build water60, refill4, rest garden80 and the five real path cells15 each. At tick0 this complete starter loop costs607 and leaves893. Native elapsed time also incurs real2 ZC upkeep per habitat every600 accepted ticks: compare frozen dialog balances rather than incorrectly assuming no time has passed. Ticket admissions after spending still earn exactly10 once per ID. Inspect prices/balance/policy in EN/ID, desktop/portrait/landscape; click and keyboard controls remain separate from injected touch/physical device claims.

Upkeep settles whole due simulation periods atomically. Insufficient funds leave an explicit due amount and never produce a negative balance; subsequent funds settle once. No habitat has no upkeep; restoration after empty periods starts coverage from its actual restore payment rather than inventing charges for absent habitat time. Versioned state stores the settled period, with debit or new-build/restoration proof validated on load. Same-page renderer recovery keeps complete finances/world/paid bodies; actual full reload still starts a new whole preview at1500 with no expenses/refunds/receipts/bodies. Durable autosave/migration remains M5.

History policy (superseded by M3-06): the former896 warning/960 stop/1024 correction policy was a release blocker. Current code checkpoints128 entries, keeps exact lifetime totals and necessary authorization proof, and never freezes ordinary transactions because raw history fills. Use the M3-06 workflow below; historical M3-05 evidence remains preserved.

Final validation:281 tests (23 spending-specific),116 checked files/zero diagnostics,9 route regressions,576 fixture cases including36 spending/45 tickets, native priced commands/quotes,85-field plus financial/cost UI recovery, six remounts/two context losses/three injected visibility checks/11 zero-resource teardowns. Three5-second callback/CPU-submit/heap observations are not presentation FPS/GPU memory or a leak certificate. An accelerated9000-tick starter economy run proves affordable supplies/upkeep and conservation over15 simulation minutes; it is NOT a real-time browser or whole-game soak. Physical Android/native background/presented FPS/full-game15-minute soak/live production remain unverified.


## M3-06 cashflow and checkpoint verification

Run `npm run qa:local`, then owned `npm run qa:serve` and supported isolated browser. The fresh sequential16-suite chain has194 cases per1366×768/360×780/780×360 viewport (582 total), including14 spending cases. Whole labelled history seeds execute700 real build/refund cycles through the core; subsequent actual UI pays80 ZC once after1,400 operations. Gross construction/refund/net, explicit starter exclusion, ID/EN attraction and archive/nonce remount are checked. The final paid scene waits for3 real agents: it may legitimately contain more than one paid admission. Require exact10-per-admission and reconciled money, not a brittle assumption that waiting time creates no new admission. Preserve failed receipts before fixes. No driver/Actions or page-scope state/time mutation.

Inspect actual product controls for free cancel, exact refund/Undo and viable893-ZC starter, real subsequent care/ticket/upkeep, bilingual pause, same-page whole-state recovery and fully fresh reload. Capture untouched desktop/portrait/landscape pixels plus complete cashflow panel. Retry/remount compares94 explicitly present state fields and actual financial/cost/cashflow/attraction UI; visibility injection is not native background. Record uncapped warn/error logs at200 and attach `receipt.console={entries:[],limit:200,capped:false}` only from actual observations. Close all owned tabs, reset viewport, type `stop` in the owned server, verify ports free, then `npm run qa:verify`. A missing receipt field must fail the binder even when tests passed; preserve that failure and correct metadata from already captured evidence.

`tests/cashflow.test.mjs` exercises12,000 core build/refund operations,10,000 eligible raw admission transactions, active/retired visitor proof, nonce replay after codec, refund/Undo provenance, malformed checkpoints, attraction/recovery and equivalent fixed time delivery. Raw fixture admissions are not10,000 native visits. Ten-tick batch tests are not a shipped10x UI. Two accelerated9000-tick sessions are not real-time/full-game soak. Full M5 autosave/migrations remain absent. See M3-06_CASHFLOW.md for exact source/build identities, final288-test/582-case evidence and performance/physical-device limitations.


## M3-07 recovery workflow

Current `npm run qa:local` includes304 tests and122 checked files. `qa:serve` fresh17-suite chain yields206 cases per viewport/618 total,12 recovery each. Labelled zero/critical fixtures then run actual confirmation/care/gate and roughly100s unaccelerated recovery to3 admissions/12 coins/both welfare>=60. Native distress must use actual paid spending or be explicitly fixture-labelled; never edit budget/time in page evaluate. Verify cancellation, zero-refund free basics, duplicate/nonce/cooldown, actual path, paid reclaim/Undo, real care and eventual paid supplies. Test all21 legal habitats/zero-nearzero in deterministic core; preserve M3-06 long-journal regressions.

Read large diagnostic JSON through explicit small field projections: the approved transport can cap a large nested object at200 properties. Never treat absent equality as proof or copy a simulation value into a missing visual field. Keep99-field lifecycle comparisons explicitly present; capture clock/event/visual fields in a small separate observation. Every mandatory receipt case needs a genuine observedAt; navigation includes actual canonical. Preserve initial failed metadata and re-observe uncapped fields against unchanged source before `qa:verify`. Actual3-view screenshot, warn/error limits, close owned tabs/reset viewport/stop preview/ports free remain required. No physical Android/background/presentation-FPS/full-game-soak claim.

Native care is ongoing: unattended bowls can empty while QA runs elsewhere. Retain negative observations and report final actual needs, not a permanently healthy screenshot claim. M4 missions and M5 autosave/HUD/unaided testing remain incomplete. Future missions must count legitimate state changes emitted as recovery-changed. See M3-07_RECOVERY.md and docs/qa/m3-07.


## M4-01 mission QA

Current local gate318 tests/126 files. Fresh18-suite chain has218 cases/view (654 total),12 mission cases each. Use a NEW isolated tab, set its viewport, navigate, read actual dimensions, THEN start chain; the viewport capability applies to the last-created tab and does not preconfigure a future tab. Preserve aborted/mis-sized runs rather than labelling them a fixed device matrix.

Browser result transport can cap a string at200k or an object at200 properties. Use specific structured case snapshots (25 explicit fields here) and separate102-field mission/financial lifecycle reads; verify field presence. Save bounded batches after each phase so tool timeouts cannot erase the receipt. A failure to preset QA pause after Remount legitimately advances ticks: preset pause on the new controller before Open, compare exact fields/UI, and retain the failed attempt. Do not change product guards to satisfy a QA helper. Existing callback probe completion status is COMPLETE, not a performance PASS.

Verify forged UI-ready events cannot pay, actual connected/assisted habitat can claim20 once, stale/paused/repeated/future claims cannot, actual path removal revokes readiness, reward proof survives codec/checkpoint/remount and keyboard focus remains reachable. Native construction1125->1145 is separate from labelled history/budget fixtures. Q01 onboarding and Q02-Q04 are not accepted by this engine test. Complete real EN/ID pixels, warn/error observations, native same-page handoff versus entirely fresh reload, close all owned tabs/reset viewport/stop servers, then qa:verify. Physical Android/background/presentedFPS/full-game soak/durable saves remain UNRUN. See M4-01_MISSION_ENGINE.md for exact source/build/run and truthful resource/probe scopes.


## M4-02 guided Q01 - 2026-11-01

Current gate330 tests/130 checked files; fresh19-suite chain232/view,696 total with14 onboarding cases per viewport. Create tab, set size, navigate, verify actual dimensions, then run chain. Project34 explicit fields/case below transport limits;109-field lifecycle reads separately verify presence. Native guided all-three first-run completion is separate from labelled state/history fixtures and is not an external unaided participant study. Test cancel/invalid/preexisting/reordered/gap/support/partial handoff, exact prices and one reward. Context retry must drop stale ghost UI. Full reload is fresh until M5. Preserve failed selector assumptions; reobserve actual button/state before further action. See M4-02_Q01_ONBOARDING.md; implementation `fbb76d50f84404f04ae300733c2561eeb0cebc40`.


## M4-03 care qualification and noncash reward - 2026-11-01

Current gate344 tests/134 files and20-suite fresh chain246/view (738 total),14 Q02 cases each. Verify actual unused versus consumed resources, partial reset/pause/rehydration, earned qualification retained through reserve and delayed Claim, genuine recovery supplies, atomic noncash/no-money outcome, archive/remount and actual flower pixels. Native three-view fresh Q01-to-care sequence is separate from fixtures and human unaided testing. Save helpers must bind current receipt/tab objects after rebinding; reobserve uncertain outcomes before repeating construction. Recorder string validation must check text values, not JSON object braces. QA-only diagnostic outputs wrap to avoid contaminating narrow viewport layout. Source-bound final results exclude earlier preflights/aborted candidates. Full reload is fresh; physical device/background/presentationFPS/complete-game soak/live remain UNRUN. See M4-03_Q02_CARE.md, implementation `5e96e23b7b6485203c343031c0f67d96008b1d02`.


## M4-04 visitor objective and combined reward - 2026-11-01

Current final gate359 tests/139 checked files; fresh21-suite chain260/view,780 total with14 Q03 cases each. Separate native fresh Q01-Q02-Q03 runs, actual tickets and +40/badge from labelled prebuilt/archived/support/empty/free/gap fixtures. Check full occupied viewing, earlier admission retention/prerequisites, no duplicate/forged claim, atomic money+badge, bounded pinned receipts, malformed codec, UI reactive paint, partial/claimed handoff and119-field context/remount equality. Five exact clock phases, actual uncapped console reads, same-page versus wholly fresh1500 reload, loopback cleanup and CRC/SHA retention required. Probe COMPLETE is callback-only, not FPS. Physical/background/durable save/human-unaided/full-game soak/live remain UNRUN. See M4-04_Q03_VISITORS.md, implementation `fa2b78842d40237f398141803aa38abf5aaee3a8`.


## M4-05 sustained sanctuary and achievement - 2026-11-01

Current final gate370 tests/146 checked files;22-suite fresh chain272/view,816 total,12 Q04 cases per viewport. Separate ordinary native fresh Q01-Q04 from whole labelled partial/critical/gap/history/archive fixtures. Verify30s care/access/open streak plus20 actual new ticket ZC/two admissions, exclusion/reset/pause, no pre-Q03 credit, no cash reward, visible original banner/achievement/details, malformed/replayed proof and archive/codec.127-field context/remount and exact five clock phases, uncapped actual consoles/closed tabs/free previews. Full chains must stop on obsolete assumptions too; keep failed/aborted receipts, rerun final source, never relabel earlier evidence. Callback probe not FPS. Physical/background/durable save/human study/full-game soak/live remain UNRUN. See M4-05_Q04_THRIVING.md, implementation `b4039c84a89ea7b2151b90aaf55c745a83bb21e7`.

## M4-06 fixed simulation speed - 2026-11-01

Final381 tests/150 files/23 suites280 per view. Verify native fresh Q01-Q04 at1x and10x, real care recovery, keyboard/IDEN44px control, rapid switches, pause/dialog/injected visibility and128-field context/true-unmount remount stability. No fast-time injection or physicalFPS claims. Preserve preflight failures and current explicit receipt writer; verify source/build and original bytes. See M4-06_SIMULATION_SPEED.md, implementation `e959fbd0b25b7f338a5697de739bef09b2ad8963`.

## M4-07 native real-time QA - 2026-11-01

M4-07 uses actual native wall-clock UTC sessions (not simulated minutes) with complete product-action traces, cashflow invariants and genuine interruptions/recovery.381/check/build/routes pass without repeating the historical840 browser suite. Supported runtime has no recording: preserve timestamped original screenshots and keep exact recording acceptance UNAVAILABLE, feature unchecked. Label separate diagnostic fixtures and optional CPU/heap observations honestly. See M4-07_GAMEPLAY_QA.md.

## M5-01 durable local checkpoints - 2026-11-01

M5-01 adds tests/autosave.test.mjs and the generated autosave-harness.html (not a product route). Run the nine explicitly labelled actual-IDB scenarios via #qa-save-run in three viewport sizes and capture real quota-error visuals via #qa-save-error-view. Native product reload/Continue/tab reopening and two-tab conflicts use actual product controls; never replace them with fixture roundtrips. Preserve original source IDs for superseded candidate evidence; final-source404/check/build/9routes/27storage/280renderer plus real complete-save restore/care/settings/conflict all pass. No fake native injection, physical-device or process-restart claim. See M5-01_AUTOSAVE_CONTINUE.md and qa/m5-01.

## M5-02 protected migration and recovery - 2026-11-01

Final-source418/check159/9routes, recovery18x3=54 and prior storage9x3=27, native fresh four-mission exact reloads/cold-tab/legacy migration/two-tab and targeted lifecycle pass. Use recovery-harness #qa-recovery-run and #qa-recovery-review-view for explicitly labelled own-IDB data/errors; native product actions stay distinct. Routine QA must never invoke download waiters/buttons: owner cancelled the looping gate, final fixtures disable export before backend/Blob and assert0. Actual download is BLOCKED/UNRUN, no alternate route or permission expansion. See raw incident and candidate2 archive. Whole process restart/physical devices/background/FPS/production remain UNRUN. See M5-02_SAVE_RECOVERY.md and qa/m5-02.

## M5-03 pause ownership and recoverable restart - 2026-11-01

Final433/check163/9routes; restart16×3=48, recovery18×3=54, autosave9×3=27. New restart-harness uses only bounded own QA databases and labels injected visibility/pagehide/quota. Native fresh Q01–Q04/reset/restore/reload/cold-tab/conflict and three-viewport UI pass. Native background probe reports visible throughout: UNRUN, not a pass. All fixtures disable downloads; prior owner cancellation stays blocked/unrun. Evidence helper closure scope corrected by exact final entry-script/timestamps, raw log preserved and extraction independently checked; never reassign captured writer state for later runs. See writer-scope-provenance.json and M5-03_PAUSE_RESTART.md.


## M5-04 responsive HUD/input - 2026-11-01

Final438/check167/9routes plus19 HUD cases per viewport (57),16 size/language observations and129 storage regressions. Use the supported isolated runtime only; native fresh complete flows, keyboard/contained PageDown, reset/restore/reload and117-field cleanup are separate from labelled seeded/injected fixtures. Read actual viewport dimensions and settled geometry before acting. Keep per-run writer objects immutable, harvest before source edits/Vite hot refresh, never retry recovery download. Five JPEGs/bounded CRC-SHA archives and three generated runs; format WARN recorded separately. See M5-04_RESPONSIVE_HUD.md and qa/m5-04.


## M5-05 complete bilingual game UI - 2026-11-01

Final443/check170/9routes;13-case localization fixture x3=39 plus19 HUD x3=57 and129 storage regressions. Explicit injected ID/non-ID browser argument is not a changed native browser locale. Native actual settings/old-game precedence/Continue and full three-viewport Q01-Q04 flows are separate. Localized decimal UI must never be parsed as authoritative money/time; use raw data. All fixtures disable optional downloads; preserve exact bytes using the scoped Git attribute. See M5-05_BILINGUAL_UI.md and qa/m5-05.


## M6-05 scoped hygiene - 2026-11-02

Current isolated audit gate uses `MYZOO_QA_SCOPE=hygiene-m6-05` with `node scripts/qa/settings-isolated.mjs local` and `serve`; default `qa:local` still writesdist and must not replace an owner-served build.464tests/184checked files,9routes; M6-05 output bytes equal M6-04 so browser evidence is explicitly reused, not rerun. See M6-05_REPO_LICENSE_AUDIT.md.

Keep final milestone builds/ownerdist/investigation baselines, original media/saves and meaningful failures. Review redundant generated candidates before more than12loose isolated builds or100MB generated QA; this is a review threshold, not automatic permission to delete. Archive exact candidate bodies with CRC/every-file SHA, verify root/no-reparse/no-live-use, then remove only named copies. Committed receipts remain, local archive location/SHA/manifest must be stated; never pretend an ignored archive is in Git. Existing `qa:prune` acts only on its own `.qa/runs`, not every isolated build scope. Eight superseded copies are locally archived under `.qa/archives/m6-05`; no restore overdist/source. Legacy rights and13package-notice gaps remain for review; no license/physical/performance gate is cleared by hygiene.

## Common Engine 0.3.0 runtime

`/play/` uses Common Engine for fixed ticks. MyZooTwin handles care, IndexedDB checkpoints, and save migrations. The `/play/?engine=native` route opens the same save with the native clock. Cloudflare Pages can also roll back to the previous production deployment.

The private Common Engine workflow installs the pinned GitHub package with `packages: read`. Cloudflare Pages production uses `NPM_CONFIG_USERCONFIG=/opt/buildhome/repo/.npmrc.pages` and the `MYZOOTWIN_PAGES_PACKAGES_TOKEN` secret with GitHub classic PAT scope `read:packages`. The npm config contains the environment variable reference.

The full browser regression opens a synthetic V1 save in fresh desktop and touch-emulated Chromium profiles. It checks one Macaw refill, ticks after the refill, autosave, reload, and reopening the same checkpoint through the native runtime. A standard localhost build can run this regression using the normal route.

```bash
npm run build -- --outDir .qa/common-engine-release/default
npm run preview -- --host 127.0.0.1 --port 4762 --outDir .qa/common-engine-release/default
node tests/browser/common-engine-pilot.mjs http://127.0.0.1:4762 /path/to/playwright/index.mjs default
```

For a localhost build with an explicit QA database name, enable the pilot flag.

```bash
PUBLIC_MYZOOTWIN_COMMON_ENGINE_QA=1 npm run build -- --outDir .qa/common-engine-pilot/dist
npm run preview -- --host 127.0.0.1 --port 4762 --outDir .qa/common-engine-pilot/dist
```

Use `http://127.0.0.1:4762/play/?qa-session=desktop-qa` for a session in `myzootwin-qa-common-engine-v03-desktop-qa`. With Playwright 1.64.1 and Chromium installed, run the focused regression against that preview.

```bash
node tests/browser/common-engine-pilot.mjs http://127.0.0.1:4762 /path/to/playwright/index.mjs
```
