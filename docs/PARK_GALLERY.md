# MyZooTwin park views

The Indonesian and English pages share a static tour, starting with one complete Sandbox example. Career begins with the first habitat mission. Sandbox provides the full building area and catalog. The five original habitats still require missions. The layout is one possible outcome, with no special starting bonus for visiting the page.

## Captures

- Source revision `46bffa156b9229e5396edd2e79d277d76c4cf2f8` in a local production build. The entry bundle has SHA-256 `d4153ec36567b62b77a56df075fb4cb87ac2e183235631a029c569119fcae72f`.
- Chromium 153.0.8010.12, WebGL, High. Two test parks have identical layouts on all 16 plots. Day at 10.28 and night at 23.06 on the park clock. All lots were built through simulation commands. The Sandbox codec validated the saves. The night view of Embun uses the in-game guide's camera. The HUD was hidden for the screenshots. Full frames were scaled and encoded without cropping or compositing.
- The layout contains 1,706 lots across 102 catalog entries, five core habitats, 14 original residents and 38 residents of nine expansion zones. The count of 33 refers to species. The 15 attractions include the mini railway. Safari Train has its own three-station circuit with bridge and tunnel. Five food outlets and four retail and photo services make up the nine shops.
- The capture record in [park-home-gallery.json](../tests/fixtures/park-home-gallery.json) includes SHA-256 digests of the source frames and layout, catalog counts and the complete list of delivered images with dimensions, sizes and hashes. The local QA runs retain the full source frames and test conditions. The public build contains only the web derivatives.
- Original MyZooTwin game art and gameplay captures. No external art was imported for this gallery. [Asset manifest](ASSET_MANIFEST.json), [scene asset audit](qa/glb/SCENE_ASSET_AUDIT.md) and [art specification](TROPICAL_CREEK_ART.md) document the source material. The procedural park meshes are registered in [the park inventory](../tests/fixtures/tropical-park-visual-extension.json). Software notices remain in [public/licenses](../public/licenses/third-party-notices.txt).

## Delivery

Each view has a 144 × 90 thumbnail and WebP sources at 640, 1024 and 1536 pixels wide. Only the currently selected view uses a responsive source set. The enlarged dialog uses the full 1536 × 960 frame. The social preview uses a separate camera framing at 1680 × 882 scaled to a 1200 × 630 JPEG. Both languages use the same images with localized text. Direct views without scripts can also request the browser's default icon. Its ICO container uses a 64 × 64 PNG rendered from the existing project macaw SVG.

All play links still point straight to `/play/`. A new visitor arriving from `/en/` or `/en/tutorial/` on the same origin sees English if the browser provides the referring path. Direct navigation, missing referrers and unrelated origins retain Indonesian by default. Existing saved choices take precedence. This hint never writes a language preference or shares the URL.

For a catalog or art change, compare the actual rendered scene with the views before publishing. Refresh affected captures and metadata together. The [gallery tests](../tests/park-home.test.mjs) check coverage, bilingual content, file integrity, image sizes and dimensions. Browser checks also cover keyboard and touch operation, full-frame viewing, native image links without scripts, transfer and save isolation.
